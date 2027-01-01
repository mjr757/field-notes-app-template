-- People, where they worked with the owner, and shared bullets. Runs in a transaction and leaves nothing behind.
begin;
set local role app;
do $$ declare a uuid := '70000000-0000-0000-0000-0000000000b1'; b uuid := '70000000-0000-0000-0000-0000000000b2'; r1 uuid := '00000000-0000-0000-0000-0000000000c1'; r2 uuid := '00000000-0000-0000-0000-0000000000c2'; w uuid := '40000000-0000-0000-0000-0000000000c1'; o uuid := '20000000-0000-0000-0000-0000000000c1'; o2 uuid := '20000000-0000-0000-0000-0000000000c2'; begin
  insert into private.role (id, company, title, start_date) values (r1, 'Old Name', 'One', '2020-01-01'), (r2, 'Old Name', 'Two', '2021-01-01');
  insert into private.accomplishment (id, role_id, title) values (w, r1, 'Did a thing');
  insert into private.person (id, name) values (a, 'Same Name'), (b, 'Same Name'); -- two people can share a name
  insert into private.person_place (person_id, company, title, from_year, still) values (a, 'Old Name', 'Engineer', 2020, true);
  insert into private.person_place (person_id, company, from_year, to_year) values (a, 'Elsewhere', 2018, 2019), (b, 'old name', null, null);
  begin insert into private.person_place (person_id, company) values (a, ' old name '); raise exception 'the same company was added twice';
  exception when unique_violation then null; end;
  begin insert into private.person_place (person_id, company, from_year, to_year) values (b, 'X', 2020, 2019); raise exception 'ends before it starts';
  exception when check_violation then null; end;
  begin insert into private.person_place (person_id, company, to_year, still) values (b, 'X', 2020, true); raise exception 'both ended and still there';
  exception when check_violation then null; end;
  begin insert into private.person_place (person_id, company) values (b, ' '); raise exception 'blank company allowed';
  exception when check_violation then null; end;

  -- a renamed company takes its people along, but only when no role still uses the old name
  update private.role set company = 'New Name' where id = r1;
  assert (select count(*) from private.person_place where lower(company) = 'old name') = 2, 'moved too early';
  update private.role set company = 'New Name' where id = r2;
  assert (select count(*) from private.person_place where company = 'New Name') = 2, 'people did not follow the rename';
  assert (select count(*) from private.person_place where company = 'Elsewhere') = 1, 'another company was changed';

  insert into private.accomplishment_person values (w, a), (w, b);
  insert into private.opportunity (id, role_id, name, net_acv_usd, outcome, is_past) values (o, r1, 'The sample customer', 1, 'won', true), (o2, r1, 'The sample customer', 1, 'won', true);
  insert into private.opportunity_person values (o, a), (o, b), (o2, a);
  begin insert into private.opportunity_person values (o, a); raise exception 'the same person is on a deal twice';
  exception when unique_violation then null; end;
  delete from private.person where id = b;
  assert (select count(*) from private.opportunity_person where opportunity_id = o) = 1, 'a removed person is still on a deal';
  assert exists (select 1 from private.opportunity where id = o), 'removing a person removed the deal';
  delete from private.opportunity where id = o;
  assert (select count(*) from private.opportunity_person where person_id = a) = 1, 'link outlived its deal';
  assert exists (select 1 from private.person where id = a), 'deleting a deal removed a person';
  assert (select count(*) from private.accomplishment_person where accomplishment_id = w) = 1, 'a removed person is still on a bullet';
  assert exists (select 1 from private.accomplishment where id = w), 'removing a person removed the bullet';
  delete from private.accomplishment where id = w;
  assert not exists (select 1 from private.accomplishment_person where person_id = a), 'link outlived its bullet';
  assert exists (select 1 from private.person where id = a), 'deleting a bullet removed a person';
  delete from private.person where id = a;
  assert not exists (select 1 from private.opportunity_person where person_id = a), 'deal links outlived the person';
  assert not exists (select 1 from private.person_place where person_id = a), 'places outlived the person';
end $$;
reset role;
set local role portfolio_reader;
do $$ begin
  begin perform 1 from private.person_place; raise exception 'LEAK: portfolio_reader sees where people worked';
  exception when insufficient_privilege then null; end;
  begin perform 1 from private.accomplishment_person; raise exception 'LEAK: portfolio_reader sees who did a bullet';
  exception when insufficient_privilege then null; end;
  begin perform 1 from private.opportunity_person; raise exception 'LEAK: portfolio_reader sees who worked on a deal';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
select 'PEOPLE PASSED' as result;
