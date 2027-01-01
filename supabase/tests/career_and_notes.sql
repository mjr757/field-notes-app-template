-- The journal and the career record. Runs in a transaction and leaves nothing behind.
begin;
set local role app;
do $$ declare s jsonb; n int; rid uuid := '00000000-0000-0000-0000-0000000000a1'; nid uuid := '30000000-0000-0000-0000-0000000000a1'; begin
  insert into private.role (id, company, title, start_date) values (rid, 'Test Co', 'Tester', '2020-01-01');
  insert into private.journal_entry (id, entry_date, raw_text, source) values (nid, '2020-02-29', 'Original words', 'app');
  insert into private.accomplishment (role_id, journal_entry_id, title, metric, skills) values (rid, nid, 'Did a thing', '3 hours saved', '{Testing}');

  -- original words are locked, for the app and for the owner
  begin update private.journal_entry set raw_text = 'x' where id = nid; raise exception 'LEAK: app changed note text';
  exception when insufficient_privilege then null; end;
  -- notes cannot be deleted directly, or purged while visible
  begin delete from private.journal_entry where id = nid; raise exception 'LEAK: app deleted a note';
  exception when insufficient_privilege then null; end;
  assert not private.purge_note(nid), 'purged a visible note';

  s := private.app_state('2020-02-01');
  assert s->'notes'->-1->>'raw_text' = 'Original words', 'entry missing';
  select count(*) into n from private.v_completeness where role_id = rid; assert n = 1, 'checklist rows';
  assert (select have = 1 and not done from private.v_completeness where role_id = rid and sort = 1), 'bullets counted';

  -- remove, restore, purge
  update private.journal_entry set hidden_at = now() where id = nid;
  assert not exists (select 1 from private.v_completeness where area = 'notes' and have > 1), 'checklist counts wrongly';
  update private.journal_entry set hidden_at = null where id = nid;
  assert (select raw_text from private.journal_entry where id = nid) = 'Original words', 'restore changed text';
  update private.journal_entry set hidden_at = now() where id = nid;
  assert private.purge_note(nid), 'purge failed';
  assert (select journal_entry_id is null and title = 'Did a thing' from private.accomplishment where role_id = rid), 'purge lost the accomplishment';
end $$;
reset role;
do $$ begin
  begin update private.journal_entry set raw_text = 'changed'; raise exception 'owner changed note text';
  exception when raise_exception then assert sqlerrm like 'The original text%', sqlerrm; end;
end $$;
set local role portfolio_reader;
do $$ begin
  begin perform private.app_state(current_date); raise exception 'LEAK: portfolio_reader can read the app';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
select 'CAREER AND NOTES PASSED' as result;
