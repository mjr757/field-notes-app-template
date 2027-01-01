-- Industry and size for the customer list. Runs in a transaction and leaves nothing behind.
begin;
set local role app;
do $$ begin
  insert into private.customer_detail (name, industry, fortune, revenue) values ('zz freight', 'Retail', 500, '$1B to $10B'), ('zz school', 'Retail', null, null);
  update private.customer_detail set revenue = 'Over $50B', fortune = 100 where name = 'zz freight';
  begin insert into private.customer_detail (name, industry) values ('ZZ Other', 'Retail'); raise exception 'untidy name accepted'; exception when check_violation then null; end;
  begin update private.customer_detail set revenue = '$7.7B' where name = 'zz freight'; raise exception 'an exact revenue was accepted'; exception when check_violation then null; end;
  begin update private.customer_detail set fortune = 61 where name = 'zz freight'; raise exception 'an exact rank was accepted'; exception when check_violation then null; end;
  begin update private.customer_detail set industry = ' ' where name = 'zz freight'; raise exception 'an empty industry was accepted'; exception when check_violation then null; end;
end $$;
reset role;
set local role portfolio_reader;
do $$ begin
  begin perform 1 from private.customer_detail; raise exception 'LEAK: public page can read customer details'; exception when insufficient_privilege then null; end;
end $$;
rollback;
select 'CUSTOMER DETAILS PASSED' as result;
