-- Past deals. Runs in a transaction and leaves nothing behind.
begin;
set local role app;
do $$ declare s jsonb; before jsonb; rid uuid := '00000000-0000-0000-0000-0000000000d1'; did uuid := '20000000-0000-0000-0000-0000000000d1'; lid uuid := '20000000-0000-0000-0000-0000000000d2'; begin
  select jsonb_agg(to_jsonb(k) order by k.year) into before from private.v_kpis k;
  insert into private.role (id, company, title, start_date) values (rid, 'Test Co', 'Tester', '2020-01-01');
  insert into private.opportunity (id, role_id, name, products, net_acv_usd, close_date, outcome, is_past) values (did, rid, 'ZZ trucking company', '{A,B}', 420000, '2020-05-01', 'won', true);
  s := private.app_state('2026-01-01');
  assert not exists (select 1 from jsonb_array_elements(s->'deals') x where x->>'id' = did::text), 'a past deal is mixed in with tracked deals';
  assert (select x->>'product' from jsonb_array_elements(s->'past') x where x->>'id' = did::text) = 'A, B', 'past deal missing';
  assert (select x->>'on' from jsonb_array_elements(s->'past') x where x->>'id' = did::text) = '2020-05-01', 'a past deal lost its close date';
  update private.opportunity set close_date = null where id = did; update private.opportunity set close_date = '2020-05-01' where id = did; -- the date is optional
  begin update private.opportunity set start_date = '2020-05-02' where id = did; raise exception 'a deal started after it closed'; exception when check_violation then null; end;
  assert not exists (select 1 from private.v_opportunity_funnel where id = did), 'a past deal reached the numbers';
  assert (select jsonb_agg(to_jsonb(k) order by k.year) from private.v_kpis k) = before, 'a win from before 2026 changed the rates';

  -- a past loss keeps its reason, stays out of the wins and the rates, and never carries a contract value
  insert into private.opportunity (id, role_id, name, net_acv_usd, close_date, outcome, is_past, lost_reason, learned) values (lid, rid, 'ZZ airline', 987654, '2020-06-01', 'lost', true, 'Budget or price', 'Too much.');
  s := private.app_state('2026-01-01');
  assert (select x->>'lost_reason' from jsonb_array_elements(s->'lost') x where x->>'id' = lid::text) = 'Budget or price', 'past loss missing';
  assert not exists (select 1 from jsonb_array_elements((s->'past') || (s->'deals')) x where x->>'id' = lid::text), 'a past loss is mixed in with the wins';
  assert s::text not like '%987654%', 'the contract value of a loss left the database';
  assert (select jsonb_agg(to_jsonb(k) order by k.year) from private.v_kpis k) = before, 'a loss from before 2026 changed the rates';

  -- from 2026 a past win and a past loss both count in the win rate, and in nothing about how deals move
  declare was private.v_kpis; now_is private.v_kpis; begin
    select * into was from private.v_kpis where year = 2026;
    update private.opportunity set close_date = '2026-03-26' where id in (did, lid);
    select * into now_is from private.v_kpis where year = 2026;
    assert now_is.won = coalesce(was.won, 0) + 1 and now_is.closed = coalesce(was.closed, 0) + 2, 'past deals are missing from the win rate';
    assert now_is.first_demo_decided = coalesce(was.first_demo_decided, 0) and now_is.pov_closed = coalesce(was.pov_closed, 0) and now_is.avg_won_cycle_days is not distinct from was.avg_won_cycle_days, 'a past deal changed how deals move';
  end;
  begin update private.opportunity set close_date = null where id = lid; raise exception 'a past loss without a date'; exception when check_violation then null; end;
  begin update private.opportunity set lost_reason = 'x' where id = did; raise exception 'a win has a lost reason'; exception when check_violation then null; end;

  -- whether a past deal had a POV: unsaid at first, and never on a tracked deal, whose steps say it
  assert (select x->'pov' from jsonb_array_elements(s->'lost') x where x->>'id' = lid::text) = 'null', 'a past loss answered for the owner';
  update private.opportunity set ran_pov = true where id in (did, lid); s := private.app_state('2026-01-01');
  assert (select count(*) from jsonb_array_elements((s->'past') || (s->'lost')) x where x->>'id' in (did::text, lid::text) and (x->>'pov')::boolean) = 2, 'the POV answer is missing';
  begin insert into private.opportunity (role_id, name, deal_type, ran_pov) values (rid, 'x', 'new_logo', true); raise exception 'a tracked deal has a POV answer'; exception when check_violation then null; end;

  -- what kind of deal a past win was: unsaid at first, then whatever the owner picks
  assert (select x->'type' from jsonb_array_elements(s->'past') x where x->>'id' = did::text) = 'null', 'a past win has a type the owner never gave';
  update private.opportunity set deal_type = 'renewal' where id = did; s := private.app_state('2026-01-01');
  assert (select x->>'type' from jsonb_array_elements(s->'past') x where x->>'id' = did::text) = 'renewal', 'the type of a past win is missing';

  -- contract length: unsaid at first, whole years only, and it never changes an amount
  assert (select x->'years' from jsonb_array_elements(s->'past') x where x->>'id' = did::text) = 'null', 'a deal has a contract length the owner never gave';
  update private.opportunity set contract_years = 3 where id = did; s := private.app_state('2026-01-01');
  assert (select x->>'years' || ' ' || (x->>'size') from jsonb_array_elements(s->'past') x where x->>'id' = did::text) = '3 420000', 'the contract length is missing or changed the amount';
  begin update private.opportunity set contract_years = 0 where id = did; raise exception 'a contract of no years'; exception when check_violation then null; end;

  -- the uplift: unsettled at first, adds up when settled, only on a multi-year win, and untouched when the year's rate changes
  assert (select x->'uplift' from jsonb_array_elements(s->'past') x where x->>'id' = did::text) = 'null', 'a deal has an uplift nobody settled';
  insert into private.uplift_rate values (1999, 3, 25);
  update private.opportunity set annual_usd = 420000, uplift_pct = 25, net_acv_usd = 525000 where id = did;
  update private.uplift_rate set pct = 40 where year = 1999; s := private.app_state('2026-01-01');
  assert (select (x->>'size') || ' ' || (x->>'annual') || ' ' || (x->>'uplift')::numeric::int from jsonb_array_elements(s->'past') x where x->>'id' = did::text) = '525000 420000 25', 'a new rate changed an old deal';
  assert exists (select 1 from jsonb_array_elements(s->'uplifts') x where (x->>'year')::int = 1999 and (x->>'pct')::numeric = 40), 'the rates are missing';
  begin update private.opportunity set net_acv_usd = 1 where id = did; raise exception 'the uplift does not add up'; exception when check_violation then null; end;
  begin update private.opportunity set contract_years = 1 where id = did; raise exception 'a one-year deal has an uplift'; exception when check_violation then null; end;
  begin update private.opportunity set annual_usd = null where id = did; raise exception 'an uplift with no yearly amount'; exception when check_violation then null; end;
  begin update private.opportunity set contract_years = 3, annual_usd = 987654, uplift_pct = 0 where id = lid; raise exception 'a loss has an uplift'; exception when check_violation then null; end;

  -- a tracked deal still needs its date and type, and a past deal is closed
  begin insert into private.opportunity (role_id, name, deal_type, outcome) values (rid, 'x', 'new_logo', 'won'); raise exception 'closed without a date'; exception when check_violation then null; end;
  begin insert into private.opportunity (role_id, name) values (rid, 'x'); raise exception 'tracked without a type'; exception when check_violation then null; end;
  begin insert into private.opportunity (role_id, name, outcome, is_past) values (rid, 'x', 'open', true); raise exception 'open past deal'; exception when check_violation then null; end;
  begin update private.opportunity set is_past = false where id = did; raise exception 'app changed a past deal into a tracked one'; exception when insufficient_privilege then null; end;

end $$;
reset role;
set local role portfolio_reader;
do $$ begin
  begin perform 1 from private.opportunity; raise exception 'LEAK: public page can read deals'; exception when insufficient_privilege then null; end;
  begin perform 1 from private.uplift_rate; raise exception 'LEAK: public page can read comp plan rates'; exception when insufficient_privilege then null; end;
end $$;
rollback;
select 'PAST DEALS PASSED' as result;
