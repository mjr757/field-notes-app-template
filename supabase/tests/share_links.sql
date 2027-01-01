insert into private.share_link (audience,snapshot,token_hash,expires_at,revoked_at) values
 ('recruiter','{"ok":1}','a',now()+interval '1 day',null),
 ('recruiter','{"ok":1}','b',now()-interval '1 day',null),
 ('recruiter','{"ok":1}','c',now()+interval '1 day',now());
set role portfolio_reader;
do $$ begin
  assert share.open_link('a') is not null, 'live link should open';
  assert share.open_link('b') is null, 'expired link opened';
  assert share.open_link('c') is null, 'revoked link opened';
  assert share.open_link('zzz') is null, 'unknown link opened';
  begin perform 1 from private.share_link; raise exception 'LEAK: links are listable';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
begin;
set local role app;
do $$ begin
  begin delete from private.share_link; raise exception 'app can delete every link'; exception when insufficient_privilege then null; end;
  assert private.app_state('2020-01-01')->'links' @> '[{"audience":"recruiter"}]', 'links list';
  perform private.clear_ended_links();
  assert (select count(*) from private.share_link where token_hash in ('b','c')) = 0, 'ended links are still stored';
  assert (select count(*) from private.share_link where token_hash = 'a') = 1, 'a working link was cleared';
  perform private.end_link((select id from private.share_link where token_hash = 'a'));
  assert (select count(*) from private.share_link where token_hash = 'a') = 0, 'a turned-off link is still stored';
end $$;
rollback;
delete from private.share_link where token_hash in ('a','b','c');
select 'SHARE LINKS PASSED' as result;
