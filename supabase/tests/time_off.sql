-- Time off: one mark per day, sensible dates, and private. Runs in a transaction and leaves nothing behind.
begin;
set local role app;
do $$ declare t uuid := '60000000-0000-0000-0000-0000000000b1'; begin
  insert into private.time_off (id, start_date, end_date, kind, label) values (t, '2020-02-03', '2020-02-07', 'vacation', 'Test week');
  begin insert into private.time_off (start_date, end_date, kind) values ('2020-02-07', '2020-02-10', 'other'); raise exception 'the same day was marked twice';
  exception when exclusion_violation then null; end;
  insert into private.time_off (start_date, end_date, kind) values ('2020-02-08', '2020-02-08', 'day_off'); -- the next day is fine
  insert into private.time_off (start_date, end_date, kind) values ('2020-02-05', '2020-02-05', 'holiday'); -- a holiday can fall inside a vacation
  begin insert into private.time_off (start_date, end_date, kind) values ('2020-02-05', '2020-02-05', 'holiday'); raise exception 'the same holiday was marked twice';
  exception when exclusion_violation then null; end;
  begin insert into private.time_off (start_date, end_date, kind) values ('2020-03-02', '2020-03-01', 'other'); raise exception 'ends before it starts';
  exception when check_violation then null; end;
  begin insert into private.time_off (start_date, end_date, kind) values ('2020-04-01', '2020-04-01', 'sick'); raise exception 'unknown reason allowed';
  exception when check_violation then null; end;
  update private.time_off set end_date = '2020-02-06' where id = t;
  assert (select end_date = '2020-02-06' from private.time_off where id = t), 'time off could not be changed';
  delete from private.time_off where id = t;
  assert not exists (select 1 from private.time_off where id = t), 'time off could not be removed';
end $$;
reset role;
set local role portfolio_reader;
do $$ begin
  begin perform 1 from private.time_off; raise exception 'LEAK: portfolio_reader sees time off';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
select 'TIME OFF PASSED' as result;
