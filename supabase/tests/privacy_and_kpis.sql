-- Run after migration + seed. Any failure raises and stops.
do $$ declare k record; q record; n int; begin
  select sum(won) won, sum(closed) closed, sum(past_first_demo) past, sum(first_demo_decided) decided, sum(pov_won) pov_won, sum(pov_closed) pov_closed, max(avg_won_cycle_days) avg_won_cycle_days into k from private.v_kpis;
  assert k.won = 3 and k.closed = 4, 'won of closed';
  assert k.past = 4 and k.decided = 4, 'first demo: a win counts, and a deal still waiting does not';
  assert k.pov_won = 1 and k.pov_closed = 2, 'POVs that led to a win';
  assert not exists (select 1 from private.stage where key = 'technical_win') and (select sort from private.stage where key = 'technical_validation') between 81 and 99, 'technical validation sits between the POV and the result';
  assert k.avg_won_cycle_days = 71, 'cycle days: ' || k.avg_won_cycle_days;
  select * into q from private.v_quota;
  assert q.computed_usd = 1000000 and q.attainment_pct = 80.0, 'quota';
  select count(*) into n from information_schema.columns c where c.table_schema = 'private' and c.column_name ~ '(account|alias|company)' and c.table_name not in ('role', 'person_place'); assert n = 0, 'a table has a place for a customer''s company name';
end $$;
set role portfolio_reader;
do $$ begin
  begin perform 1 from private.opportunity; raise exception 'LEAK: portfolio_reader can read private';
  exception when insufficient_privilege then raise notice 'ok: private is blocked'; end;
end $$;
reset role;
set role private_reader;
do $$ begin
  assert (select count(*) from private.v_opportunity_funnel) = 6, 'private_reader cannot read deals';
  begin update private.opportunity set name = name; raise exception 'LEAK: private_reader can write';
  exception when insufficient_privilege then raise notice 'ok: private_reader is read-only'; end;
end $$;
reset role;
select 'ALL PASSED' as result;
