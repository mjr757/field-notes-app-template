-- Deals, portfolio links and promotion. Runs in a transaction and leaves nothing behind.
begin;
set local role app;
do $$ declare s jsonb; d jsonb; rid uuid := '00000000-0000-0000-0000-0000000000c1'; did uuid := '20000000-0000-0000-0000-0000000000c1'; aid uuid := '40000000-0000-0000-0000-0000000000c1'; cid uuid := '70000000-0000-0000-0000-0000000000c1'; begin
  insert into private.role (id, company, title, start_date) values (rid, 'Test Co', 'Tester', '2020-01-01');
  insert into private.opportunity (id, role_id, name, deal_type, net_acv_usd) values (did, rid, 'The test shop', 'new_logo', 420000);
  insert into private.stage_event (opportunity_id, stage, occurred_on) values (did, 'closed', '2020-04-09'), (did, 'demo', '2020-02-01'), (did, 'first_meeting', '2020-02-01');
  update private.opportunity set outcome = 'won', close_date = '2020-04-09' where id = did;
  insert into private.opportunity (role_id, name, deal_type) values (rid, 'the TEST shop', 'expansion'); -- one customer, two deals
  insert into private.accomplishment (id, role_id, title, private_text, opportunity_id) values (aid, rid, 'Won it', 'secret', did);
  assert (select not in_portfolio and in_resume from private.accomplishment where id = aid), 'a new bullet must start private';
  s := private.app_state('2020-01-01');
  select x into d from jsonb_array_elements(s->'deals') x where x->>'id' = did::text;
  assert d->'steps'->0->>'stage' = 'first_meeting' and d->'steps'->1->>'stage' = 'demo' and d->'steps'->2->>'stage' = 'won', 'steps out of order: ' || (d->'steps')::text;
  assert (select cycle_days from private.v_opportunity_funnel where id = did) = 68, 'a deal is missing from the numbers';
  update private.opportunity set start_date = '2020-01-22' where id = did;
  assert (select cycle_days from private.v_opportunity_funnel where id = did) = 78, 'deal length must run from the start date to the close date';
  assert (select x->>'start' from jsonb_array_elements(private.app_state('2020-01-01')->'deals') x where x->>'id' = did::text) = '2020-01-22', 'the start date did not come back';

  assert (select not starred from private.accomplishment where id = aid), 'a new bullet must start without a star';
  begin update private.accomplishment set by_year = '{}' where id = aid; raise exception 'by_year accepted a non-list'; exception when check_violation then null; end;

  update private.accomplishment set flag_text = 'My words' where id = aid;
  assert (select x->>'flag_text' = 'My words' from jsonb_array_elements(private.app_state('2020-01-01')->'accomplishments') x where x->>'id' = aid::text), 'flag words did not come back';

  -- a link is frozen: its page and expiry can't be changed, only turned off
  insert into private.share_link (audience, snapshot, token_hash) values ('Startup', '{"ok":1}', 'hash-c1');
  begin update private.share_link set snapshot = '{}'; raise exception 'LEAK: app changed a shared page'; exception when insufficient_privilege then null; end;
  begin update private.share_link set expires_at = now() + interval '9 years'; raise exception 'LEAK: app extended a link'; exception when insufficient_privilege then null; end;
  assert private.app_state('2020-01-01')::text not like '%hash-c1%', 'link secrets reach the browser';

  insert into private.resume_original (body) values ('Mine') on conflict (id) do update set body = 'Mine';
  begin insert into private.resume_original (id, body) values (false, 'x'); raise exception 'second original allowed'; exception when check_violation then null; end;
  insert into private.promo_criterion (id, target_title, criterion, self_rating) values (cid, 'T', 'C', 2);
  insert into private.promo_evidence (criterion_id, accomplishment_id) values (cid, aid);
  delete from private.opportunity where id = did;
  assert (select opportunity_id is null from private.accomplishment where id = aid), 'deleting a deal lost its bullet';
  delete from private.accomplishment where id = aid;
  assert exists (select 1 from private.promo_criterion where id = cid) and not exists (select 1 from private.promo_evidence where criterion_id = cid), 'evidence cleanup';
end $$;
reset role;
set local role portfolio_reader;
do $$ begin
  assert share.open_link('hash-c1') = '{"ok":1}', 'link should open';
  begin perform 1 from private.accomplishment; raise exception 'LEAK: public page can read live bullets'; exception when insufficient_privilege then null; end;
  begin perform 1 from private.kudos; raise exception 'LEAK: public page can read live praise'; exception when insufficient_privilege then null; end;
end $$;
reset role;
update private.share_link set revoked_at = now() where token_hash = 'hash-c1';
set local role portfolio_reader;
do $$ begin assert share.open_link('hash-c1') is null, 'turned-off link still opens'; end $$;
rollback;
select 'WHOLE APP PASSED' as result;
