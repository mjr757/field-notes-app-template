-- Deals that went quiet, link visits and the reminder. Leaves nothing behind.
begin;
insert into private.share_link (audience, snapshot, token_hash, expires_at) values ('recruiter', '{"ok":1}', 'live', now() + interval '1 day'), ('recruiter', '{"ok":1}', 'over', now() - interval '1 day');
set local role portfolio_reader;
do $$ begin
  perform share.note_link('live', 'open'); perform share.note_link('live', 'open'); perform share.note_link('live', 'download');
  perform share.note_link('live', 'anything'); perform share.note_link('over', 'open'); perform share.note_link('unknown', 'open');
  begin perform 1 from private.link_event; raise exception 'LEAK: the public page can read visits'; exception when insufficient_privilege then null; end;
  begin insert into private.link_event (link_id, kind) values (gen_random_uuid(), 'open'); raise exception 'LEAK: the public page can write visits freely'; exception when insufficient_privilege then null; end;
  begin perform private.changed_since('2020-01-01', 'UTC'); raise exception 'LEAK: the public page can see activity'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  assert (select array_agg(kind order by kind) from private.link_event) = '{download,open}', 'one open and one download: repeats, ended and unknown links do not count';
  assert (select count(*) from information_schema.columns where table_schema = 'private' and table_name = 'link_event') = 4, 'a visit stores only its time';
end $$;
set local role app;
do $$ declare rid uuid := '00000000-0000-0000-0000-0000000000e1'; did uuid := '20000000-0000-0000-0000-0000000000e1'; begin
  assert jsonb_array_length((select x->'events' from jsonb_array_elements(private.app_state('2026-01-01')->'links') x where jsonb_array_length(x->'events') > 0)) = 2, 'visits missing from the app';
  begin delete from private.link_event; raise exception 'app can rewrite visits'; exception when insufficient_privilege then null; end;
  perform private.end_link((select id from private.share_link where token_hash = 'live'));
  assert (select count(*) from private.link_event) = 0, 'visits outlive their link';

  insert into private.role (id, company, title, start_date) values (rid, 'Test Co', 'Tester', '2020-01-01');
  insert into private.opportunity (id, role_id, name, deal_type) values (did, rid, 'ZZ', 'new_logo');
  begin update private.opportunity set went_quiet = true where id = did; raise exception 'an open deal went quiet'; exception when check_violation then null; end;
  begin update private.opportunity set outcome = 'no_decision', close_date = '2026-01-01' where id = did; raise exception 'no decision still exists'; exception when check_violation then null; end;
  update private.opportunity set outcome = 'lost', close_date = '2026-01-01', went_quiet = true where id = did;
  assert (select (x->>'went_quiet')::boolean from jsonb_array_elements(private.app_state('2026-01-01')->'deals') x where x->>'id' = did::text), 'went quiet missing from the app';

  assert private.changed_since(current_date, 'America/Chicago'), 'a changed deal counts as activity';
  insert into private.reminder (enabled) values (false);
  begin insert into private.reminder (enabled) values (true); raise exception 'two reminders'; exception when unique_violation then null; end;
  assert (select days from private.reminder) = '{1,2,3,4,5}', 'the reminder starts on weekdays';
  begin update private.reminder set days = '{}'; raise exception 'a reminder with no days'; exception when check_violation then null; end;
  begin update private.reminder set days = '{1,7}'; raise exception 'a day that does not exist'; exception when check_violation then null; end;
end $$;
reset role;
-- nothing since a day in the future
do $$ begin assert not private.changed_since(current_date + 2, 'America/Chicago'), 'activity found where there is none'; end $$;
rollback;
select 'QUIET, LINKS AND REMINDER PASSED' as result;
