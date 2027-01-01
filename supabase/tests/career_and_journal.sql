-- Praise, people, loose ends and profile. Runs in a transaction and leaves nothing behind.
begin;
set local role app;
do $$ declare s jsonb; nid uuid := '30000000-0000-0000-0000-0000000000b1'; kid uuid := '50000000-0000-0000-0000-0000000000b1'; rid uuid := '00000000-0000-0000-0000-0000000000b1'; aid uuid := '40000000-0000-0000-0000-0000000000b1'; begin
  insert into private.role (id, company, title, start_date, grew) values (rid, 'Test Co', 'Tester', '2020-01-01', 'Learned');
  insert into private.accomplishment (id, role_id, title) values (aid, rid, 'Did a thing');
  insert into private.kudos (id, quote, from_name, from_role, accomplishment_id) values (kid, 'Great work', 'Someone', 'A colleague', aid);
  update private.kudos set permission = 'agreed' where id = kid;
  -- agreeing to be quoted is not the same as being shared
  begin update private.kudos set permission = 'role_only' where id = kid; raise exception 'LEAK: app can share praise';
  exception when insufficient_privilege or check_violation then null; end;
  begin insert into private.kudos (quote, from_name, permission) values ('x', 'y', 'named'); raise exception 'LEAK: app can add shared praise';
  exception when insufficient_privilege or check_violation then null; end;
  delete from private.accomplishment where id = aid;
  assert (select accomplishment_id is null from private.kudos where id = kid), 'praise lost with its bullet';

  insert into private.profile (name, next_role) values ('A', 'B') on conflict (id) do update set name = 'A', next_role = 'B';
  update private.profile set portfolio = '{"hook":"H"}'; assert private.app_state(current_date)->'profile'->'portfolio'->>'hook' = 'H', 'portfolio words are missing';
  begin update private.profile set portfolio = '[]'; raise exception 'portfolio words must be an object'; exception when check_violation then null; end;
  begin insert into private.profile (id, name) values (false, 'Second'); raise exception 'second profile allowed';
  exception when check_violation then null; end;
  assert (select done from private.v_completeness where area = 'career' and sort = 3), 'profile not counted';

  insert into private.journal_entry (id, entry_date, raw_text, source) values (nid, '2020-02-29', 'Need to call', 'app');
  insert into private.loose_end_done (journal_entry_id, line) values (nid, 'call');
  s := private.app_state('2020-02-01');
  assert s->'profile'->>'name' = 'A' and jsonb_array_length(s->'done') >= 1 and s->'praise'->0->>'permission' is not null, 'state is missing something';
  update private.journal_entry set hidden_at = now() where id = nid;
  assert private.purge_note(nid), 'purge failed';
  assert not exists (select 1 from private.loose_end_done where journal_entry_id = nid), 'words left behind after a permanent delete';
end $$;
reset role;
set local role portfolio_reader;
do $$ begin
  begin perform 1 from private.kudos; raise exception 'LEAK: live praise is visible';
  exception when insufficient_privilege then null; end;
  begin perform 1 from private.person; raise exception 'LEAK: portfolio_reader sees people';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
select 'CAREER AND JOURNAL PASSED' as result;
