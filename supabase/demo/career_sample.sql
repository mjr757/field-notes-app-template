-- FAKE DATA ONLY. The person, companies, stories, numbers and quotes are all invented. Customers are descriptions, as they are everywhere in the app.
-- Dates are written as if today were December 22, 2026, then moved by whole weeks so the sample always ends about now.
create temp table t as select :'today'::date as today, ((:'today'::date - date '2026-12-22') / 7) * 7 as shift;
insert into private.profile (name, tagline, next_role, location, email, linkedin, education) values ('Jordan Sample', 'From stocking shelves to showing whole companies a better way to do it.', 'Lead Sales Engineer', 'City, State', 'sample@example.com', 'linkedin.com/in/example', 'B.A. Geography, Example University');
insert into private.role (id, company, title, start_date, end_date, summary, scope, grew) values
 ('00000000-0000-0000-0000-000000000011','Fernhollow Outfitters','Stockroom Lead','2016-02-01','2017-08-31','First job with keys to the building. Ran the back room of a busy outdoor store.','Team of 4','Learned that the count on the screen is only a guess until someone walks the aisle.'),
 ('00000000-0000-0000-0000-000000000012','Bluewick Delivery','Dispatch Coordinator','2017-09-01','2020-06-30','Planned the day for a fleet of local delivery vans, then planned how to plan it faster.','18 vans, two depots','Moved from fixing each bad day to fixing the reason for it.'),
 ('00000000-0000-0000-0000-000000000013','Quillmark Software','Implementation Specialist','2020-07-01','2022-12-31','Took warehouses from a signed order form to their first live day on the software.','21 warehouses','Learned the product well enough to show it without a script.'),
 ('00000000-0000-0000-0000-000000000014','Quillmark Software','Sales Engineer','2023-01-01',null,'Show warehouse teams what the software does with their own stock, before they buy it.','Retail and distribution customers','Went from answering questions to asking better ones.');
insert into private.person (name, relationship) values ('Dana Ruiz',null),('Omar Haddad',null),('Priya Shah',null),('Theo Marsh',null),('Sofia Reyes',null),('Lena Brandt',null),('Carl Nyberg',null),('Grace Lindholm',null),('Ben Castillo',null),('Ines Duarte',null),('Ruth Okafor',null);
insert into private.person_place (person_id, company, title, from_year, to_year, still)
select p.id, v.company, v.title, v.a, v.b, v.a is not null and v.b is null from (values
 ('Priya Shah','Quillmark Software','Director, sales engineering',2021,null),('Dana Ruiz','Quillmark Software','Sales engineer',2025,null),('Omar Haddad','Quillmark Software','Sales engineer',2025,null),
 ('Theo Marsh','Quillmark Software','Support lead',2022,null),('Sofia Reyes','Quillmark Software','Product manager',2023,null),('Lena Brandt','Quillmark Software','Account executive',2022,null),('Carl Nyberg','Quillmark Software','Account executive',null,null),
 ('Grace Lindholm','Bluewick Delivery','Depot manager',2017,2020),('Ben Castillo','Bluewick Delivery','Driver',2018,2020),('Ines Duarte','Bluewick Delivery','Route analyst',2018,2020),('Theo Marsh','Bluewick Delivery','Night dispatcher',2019,2020),
 ('Ruth Okafor','Fernhollow Outfitters','Store manager',2016,2017),('Ben Castillo','Fernhollow Outfitters','Stockroom associate',2017,2017)) as v(who, company, title, a, b) join private.person p on p.name = v.who;
-- Entries fall on recent weekdays, whatever today is.
with d as (select x::date as d, row_number() over (order by x desc) as n from t, generate_series(today - 60, today - 1, interval '1 day') x where extract(isodow from x) < 6)
insert into private.journal_entry (id, entry_date, raw_text, source)
select ('30000000-0000-0000-0000-0000000000' || e.k)::uuid, d.d, e.t, 'app' from (values
 (1,'11',E'Dana led the site walk today and I only carried the scanner. She spotted the blocked aisle before I did.\nOne fix: leave room for the quiet person to talk.'),
 (2,'12',E'Gave Sofia a list of five customers who all ask for the same label printer.\nNeed to send her the photos from the hardware chain.'),
 (3,'13','Priya wants the customer lab on the calendar every month next year.'),
 (5,'14','The short demo works. It was 50 minutes and now it is 15. Omar borrowed it for his afternoon call.'),
 (7,'15',E'Watched four recorded demos back to back. People lean in when they see their own shelf labels.\nRemember to ask Omar which opening he likes best.'),
 (8,'16','Omar handled the hard question about returns without looking at me once.'),
 (12,'17','Priya says my next step is strong on customers and light on product work. Fair.'),
 (16,'18','The hardware chain signed. Their manager said finding the missing pallets on day one settled it.'),
 (13,'23','Theo knew what was wrong with the night shift counts from one phone call. Same as at Bluewick.'),
 (18,'24','Asked Theo to join the online pharmacy review.'),
 (22,'19','Both interns got their offers today. Best news of the month.')) as e(n, k, t) join d using (n);
insert into private.accomplishment (id, role_id, journal_entry_id, title, happened_on, date_is_approximate, situation, action, result, metric, skills)
select ('40000000-0000-0000-0000-0000000000' || k)::uuid, ('00000000-0000-0000-0000-0000000000' || r)::uuid, case when e is not null then ('30000000-0000-0000-0000-0000000000' || e)::uuid end, t,
  coalesce(d::date, (select entry_date from private.journal_entry where id = ('30000000-0000-0000-0000-0000000000' || e)::uuid)), g, s, a, z, m, sk::text[] from (values
 ('11','11',null,'Found 300 missing jackets before the holiday rush','2016-11-12',false,'The system said the winter jackets were sold out, and the floor had none.','Walked every aisle with a clipboard and found them shelved under last year''s code.','They were on the floor by the weekend.','300 jackets','{Operations sense}'),
 ('12','12',null,'Automated the daily route sheet','2018-11-05',true,'Someone came in at 4am to type the day''s stops into a spreadsheet.','Taught myself enough scripting to build it from the order file.','The early shift went away.','3 hours → 20 min','{Operations sense,Technical depth}'),
 ('13','12',null,'Redrew every delivery route in the county','2019-06-15',true,'Routes had grown by habit, and vans passed each other on the same street.','Mapped a month of stops and rebuilt the routes with the drivers in the room.','Drivers were home by five.','212 routes','{Operations sense,Technical depth}'),
 ('14','13',null,'Wrote the go-live checklist every new site uses','2021-10-04',false,'Each site made the same mistakes in its first week.','Kept a list of what went wrong and turned it into one page.','First-week support calls dropped.','31 → 9 calls','{Coaching,Building programs}'),
 ('15','13',null,'Got a stuck warehouse live','2022-05-16',false,null,null,'They opened on time for back to school.','5 weeks','{Technical depth}'),
 ('16','14',null,'Started a monthly customer lab','2025-06-18',false,'Customers only heard from us when something broke.','Invited six of them to try new features with our product team in the room.','It fills up every month.','40 guests','{Building programs,Coaching}'),
 ('17','14',null,'Won a grocery chain in 85 days','2026-04-09',false,'Store managers and the warehouse could not agree on whose count was right.','Counted one aisle together, three ways, and built the trial around the winner.','They signed 20 days after the trial ended.','85 days','{Proving value,Executive conversations}'),
 ('18','14','19','Mentored two interns into full-time jobs',null,false,'Two summer interns had no one assigned to them.','Gave each one a real customer question to own from start to finish.','Both were hired.','2 of 2','{Coaching}'),
 ('19','14','18','Found the missing pallets on day one',null,false,'A hardware chain had written off a truckload of stock.','Loaded their counts the night before, so the visit opened with a map of where to look.','They signed.','1 day','{Proving value,Technical depth}'),
 ('20','14','14','Cut the standard demo to 15 minutes',null,false,null,null,null,'50 → 15 min','{Technical depth,Building programs}')) as v(k, r, e, t, d, g, s, a, z, m, sk);
insert into private.accomplishment_person (accomplishment_id, person_id)
select ('40000000-0000-0000-0000-0000000000' || v.k)::uuid, p.id from (values ('15','Theo Marsh'),('13','Theo Marsh'),('13','Grace Lindholm'),('12','Ines Duarte'),('12','Ben Castillo'),('11','Ruth Okafor'),('18','Dana Ruiz'),('20','Omar Haddad'),('20','Priya Shah')) as v(k, who) join private.person p on p.name = v.who;
insert into private.kudos (quote, from_name, from_role, permission, accomplishment_id) values
 ('Jordan asks the question everyone else is too polite to ask, and then helps you answer it.','Dana Ruiz','Teammate','agreed','40000000-0000-0000-0000-000000000018'),
 ('If a customer is stuck, I call Jordan first.','Lena Brandt','Account executive','not_asked',null);
update private.audience set pitch = 'I help customers see what software will do with their own stock before they buy it.', strengths = '{Proving value,Executive conversations,Technical depth}' where sort = 1;
update private.audience set pitch = 'I build the demos, checklists and habits that make a whole team better.', strengths = '{Coaching,Building programs}' where sort = 2;
update private.accomplishment set in_portfolio = metric not in ('300 jackets', '5 weeks', '1 day');
update private.accomplishment set starred = right(id::text, 2) in ('11','13','14','16','17','18');
update private.accomplishment a set position = x.n from (select id, row_number() over (partition by role_id order by happened_on desc nulls last, id) n from private.accomplishment) x where x.id = a.id;
insert into private.quota_period (label, start_date, end_date, target_usd) select y::text, make_date(y, 1, 1), make_date(y, 12, 31), 1600000 from t, generate_series(extract(year from today)::int - 1, extract(year from today)::int) y;
insert into private.uplift_rate (year, contract_years, pct) select y, n, case n when 2 then 10 else 25 end from t, generate_series(extract(year from today)::int - 1, extract(year from today)::int) y, generate_series(2, 5) n; -- made-up rates
-- Deals the owner tracked step by step.
with v(k, name, type, size, outcome, learned, steps) as (values
 ('01','The bike maker','expansion',140000,'won','The parts room wanted what the main floor had.','first_meeting:02-03 demo:02-17 closed:03-17'),
 ('02','The grocery chain','new_logo',420000,'won','One count that everyone trusts.','first_meeting:01-14 demo:01-27 workshop:02-10 pov_start:02-24 pov_end:03-20 technical_validation:03-24 closed:04-09'),
 ('03','The furniture retailer','expansion',210000,'won','The value assessment did the selling.','first_meeting:04-02 demo:04-14 value_assessment:04-28 closed:05-12'),
 ('04','The school district','new_logo',260000,'lost','The trial went well, but nobody owned the budget.','first_meeting:02-09 demo:02-25 workshop:03-18 pov_start:04-06 pov_end:04-27 technical_validation:05-04 closed:05-20'),
 ('05','The hospital group','new_logo',150000,'lost','Our contact left and no one else knew us.','first_meeting:04-14 demo:04-29 closed:06-24'),
 ('06','The bakery supplier','renewal',100000,'won','Simple renewal. They use it every morning.','first_meeting:06-10 closed:07-08'),
 ('07','The drugstore chain','new_logo',360000,'won','The store managers asked for it by name.','first_meeting:05-06 demo:05-20 value_assessment:06-04 pov_start:06-22 pov_end:07-15 technical_validation:07-20 closed:08-14'),
 ('08','The paper mill','expansion',120000,'won','The first site talked the second one into it.','first_meeting:07-22 demo:08-05 closed:09-10'),
 ('09','The hardware chain','new_logo',290000,'won','Found their missing pallets on day one.','first_meeting:08-17 demo:08-31 workshop:09-15 pov_start:10-05 pov_end:10-26 technical_validation:10-30 closed:11-19'),
 ('10','The transit agency','new_logo',280000,'open',null,'first_meeting:10-08 demo:10-27 workshop:12-18'),
 ('11','The online pharmacy','new_logo',330000,'open',null,'first_meeting:10-26 demo:11-05 pov_start:11-16 pov_end:12-07 technical_validation:12-10'),
 ('12','The bookseller','expansion',190000,'open',null,'first_meeting:11-09 demo:11-25')),
 o as (insert into private.opportunity (id, role_id, name, deal_type, net_acv_usd, outcome, close_date, learned)
  select ('20000000-0000-4000-8000-0000000000' || k)::uuid, '00000000-0000-0000-0000-000000000014', name, type, size, outcome, case when outcome <> 'open' then ('2026-' || right(steps, 5))::date + shift end, learned from v, t returning id)
insert into private.stage_event (opportunity_id, stage, occurred_on) select ('20000000-0000-4000-8000-0000000000' || k)::uuid, split_part(x, ':', 1), ('2026-' || split_part(x, ':', 2))::date + shift from v, t, unnest(string_to_array(steps, ' ')) x;
-- Older wins, kept without steps. One has no close date.
insert into private.opportunity (id, role_id, name, products, net_acv_usd, close_date, outcome, is_past)
select v.id::uuid, '00000000-0000-0000-0000-000000000014', name, products::text[], size, d::date + shift, 'won', true from t, (values
 ('20000000-0000-4000-8000-000000000091','The trucking company','{"Stock counter"}',1200000,'2024-03-29'),
 ('20000000-0000-4000-8000-000000000092','The trucking company','{"Dock planner"}',310000,'2025-06-27'),
 ('20000000-0000-4000-8000-000000000093','The snack maker','{"Stock counter","Shelf reports"}',420000,null),
 ('20000000-0000-4000-8000-000000000094','The toy maker','{}',560000,'2024-09-30'),
 ('20000000-0000-4000-8000-000000000095','The snack maker','{}',640000,'2025-12-19')) as v(id, name, products, size, d);
insert into private.opportunity (id, role_id, name, products, close_date, outcome, is_past, lost_reason, learned)
select ('20000000-0000-4000-8000-0000000001' || k)::uuid, '00000000-0000-0000-0000-000000000014', n, string_to_array(p, ','), ('2026-' || d)::date + shift, 'lost', true, r, l from t, (values
 ('01','The airline','Stock counter','01-14','Kept existing solution','They already had a tool and never went past one demo.'),
 ('02','The ski resort','Shelf reports','02-10','Kept existing solution','The team liked it, but nobody wanted to learn a new tool in the middle of the season. We ran two workshops and a full review of their current counts, and they still kept the clipboard.'),
 ('03','The law firm','Stock counter','02-26','Homegrown solution','They built their own.'),
 ('04','The publisher','Shelf reports','05-21','Budget or price','They wanted it, but the budget went to another project.'),
 ('05','The phone company','Stock counter','06-11','No decision, went quiet','Stopped answering after the POV.'),
 ('06','The snack maker','Dock planner','09-25','Lost to a competitor','A close one. We won the technical review.')) as v(k, n, p, d, r, l);
update private.opportunity set ran_pov = name in ('The trucking company', 'The phone company', 'The snack maker') where is_past and name <> 'The law firm'; -- one is left unsaid
-- Industry and size for the customer list. Two are left out on purpose.
insert into private.customer_detail (name, industry, fortune, revenue) values
 ('the trucking company','Transportation and utilities',500,'$1B to $10B'),('the snack maker','Consumer brands and travel',500,'$10B to $50B'),
 ('the bike maker','Manufacturing',null,'Under $1B'),('the grocery chain','Retail',100,'Over $50B'),('the furniture retailer','Retail',null,'$1B to $10B'),
 ('the bakery supplier','Consumer brands and travel',null,null),('the drugstore chain','Retail',500,'$10B to $50B'),('the paper mill','Manufacturing',500,'$1B to $10B');
update private.accomplishment set opportunity_id = '20000000-0000-4000-8000-000000000002' where title = 'Won a grocery chain in 85 days';
insert into private.promo_criterion (id, target_title, criterion, question, gap, uses_deals, sort, self_rating) values
 ('70000000-0000-4000-8000-000000000001','Next role','Handles hard customers alone','What did you do that nobody else could?',null,false,0,3),
 ('70000000-0000-4000-8000-000000000002','Next role','Makes the team better','Would they have got there without you?',null,false,1,3),
 ('70000000-0000-4000-8000-000000000003','Next role','Delivers the number','Why did you lose the ones you lost?',null,true,2,2),
 ('70000000-0000-4000-8000-000000000004','Next role','Shapes the product','What shipped because of you?','Nothing finished yet. Send the photos, then ask what gets built.',false,3,1);
insert into private.promo_evidence (criterion_id, accomplishment_id) select '70000000-0000-4000-8000-000000000001'::uuid, id from private.accomplishment where 'Proving value' = any(skills) union all select '70000000-0000-4000-8000-000000000002'::uuid, id from private.accomplishment where 'Coaching' = any(skills);
insert into private.accomplishment (id, role_id, title, short, by_year, starred, in_portfolio, position) values ('40000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000014', 'Quota results: 104% in 2026, 112% in 2025 and 97% in 2024, with new and returning customers', 'Quota results with new and returning customers',
  '[{"year":"2026","value":"104%","note":"of quota"},{"year":"2025","value":"112%","note":"of quota, best on the team"},{"year":"2024","value":"97%","note":"of quota, first full year"}]', true, true, 0);
insert into private.opportunity_person (opportunity_id, person_id)
select o.id, p.id from (values ('The trucking company','Carl Nyberg'),('The trucking company','Dana Ruiz'),('The transit agency','Lena Brandt')) as v(deal, who) join private.opportunity o on o.name = v.deal join private.person p on p.name = v.who;
