-- SportSphere MVP — demo data.
-- Every account below uses the password:  SportSphere#2026
-- Re-runnable: it clears the demo accounts first.

delete from public.audit_log
 where admin_user_id in (select user_id from public.users where email like '%@sportsphere.demo');
delete from public.users where email like '%@sportsphere.demo';

-- ------------------------------------------------------------------ accounts
insert into public.users (user_id, email, password_hash, role, account_status, age_band, display_name, visibility, guardian_email, created_at) values
 ('11111111-1111-1111-1111-111111111101','omar.hassan@sportsphere.demo','scrypt$16384$8$1$2de9a601275a878c96f8c6219e8a4782$57be614c49d597bff4e11e89ac076afa13c9f1e1b116122644a112df585dfc2bb70725909e216618fbe15751c89353ae3812029a7715f6612eab8c9a782ca858','athlete','active','adult',null,'orgs_only',null, now() - interval '40 days'),
 ('11111111-1111-1111-1111-111111111102','youssef.samir@sportsphere.demo','scrypt$16384$8$1$2de9a601275a878c96f8c6219e8a4782$57be614c49d597bff4e11e89ac076afa13c9f1e1b116122644a112df585dfc2bb70725909e216618fbe15751c89353ae3812029a7715f6612eab8c9a782ca858','athlete','pending_guardian','under_18',null,'orgs_only','guardian.samir@example.com', now() - interval '30 days'),
 ('11111111-1111-1111-1111-111111111103','ali.mahmoud@sportsphere.demo','scrypt$16384$8$1$2de9a601275a878c96f8c6219e8a4782$57be614c49d597bff4e11e89ac076afa13c9f1e1b116122644a112df585dfc2bb70725909e216618fbe15751c89353ae3812029a7715f6612eab8c9a782ca858','athlete','active','adult',null,'public',null, now() - interval '25 days'),
 ('11111111-1111-1111-1111-111111111104','hassan.tarek@sportsphere.demo','scrypt$16384$8$1$2de9a601275a878c96f8c6219e8a4782$57be614c49d597bff4e11e89ac076afa13c9f1e1b116122644a112df585dfc2bb70725909e216618fbe15751c89353ae3812029a7715f6612eab8c9a782ca858','athlete','active','adult',null,'orgs_only',null, now() - interval '20 days'),
 ('11111111-1111-1111-1111-111111111105','adham.fathy@sportsphere.demo','scrypt$16384$8$1$2de9a601275a878c96f8c6219e8a4782$57be614c49d597bff4e11e89ac076afa13c9f1e1b116122644a112df585dfc2bb70725909e216618fbe15751c89353ae3812029a7715f6612eab8c9a782ca858','athlete','active','adult',null,'private',null, now() - interval '15 days'),
 ('22222222-2222-2222-2222-222222222201','club@smouha.sportsphere.demo','scrypt$16384$8$1$2de9a601275a878c96f8c6219e8a4782$57be614c49d597bff4e11e89ac076afa13c9f1e1b116122644a112df585dfc2bb70725909e216618fbe15751c89353ae3812029a7715f6612eab8c9a782ca858','organisation','active',null,null,'orgs_only',null, now() - interval '60 days'),
 ('22222222-2222-2222-2222-222222222202','partners@nilesportswear.sportsphere.demo','scrypt$16384$8$1$2de9a601275a878c96f8c6219e8a4782$57be614c49d597bff4e11e89ac076afa13c9f1e1b116122644a112df585dfc2bb70725909e216618fbe15751c89353ae3812029a7715f6612eab8c9a782ca858','organisation','active',null,null,'orgs_only',null, now() - interval '10 days'),
 ('33333333-3333-3333-3333-333333333301','karim.adel@sportsphere.demo','scrypt$16384$8$1$2de9a601275a878c96f8c6219e8a4782$57be614c49d597bff4e11e89ac076afa13c9f1e1b116122644a112df585dfc2bb70725909e216618fbe15751c89353ae3812029a7715f6612eab8c9a782ca858','coach_scout','active',null,'Karim Adel','orgs_only',null, now() - interval '50 days'),
 ('99999999-9999-9999-9999-999999999901','admin@sportsphere.demo','scrypt$16384$8$1$2de9a601275a878c96f8c6219e8a4782$57be614c49d597bff4e11e89ac076afa13c9f1e1b116122644a112df585dfc2bb70725909e216618fbe15751c89353ae3812029a7715f6612eab8c9a782ca858','admin','active',null,'Mona Ibrahim','orgs_only',null, now() - interval '90 days');

-- ------------------------------------------------------------ athlete profiles
insert into public.athlete_profiles (user_id, display_name, sport, position, skill_level, city, bio, date_of_birth) values
 ('11111111-1111-1111-1111-111111111101','Omar Hassan','Football','Right winger','Academy (U19)','Alexandria',
  'Fast, left-footed winger who likes to cut inside and shoot. Top assist-maker in my academy league last season.','2007-04-18'),
 ('11111111-1111-1111-1111-111111111102','Youssef Samir','Football','Left winger','Academy (U19)','Cairo',
  'Creative wide player with a strong final ball and a good engine. Comfortable on either side.','2009-02-11'),
 ('11111111-1111-1111-1111-111111111103','Ali Mahmoud','Football','Striker','Academy (U19)','Port Said',
  'Penalty-box striker with sharp movement and a consistent scoring record at academy level.','2008-01-09'),
 ('11111111-1111-1111-1111-111111111104','Hassan Tarek','Football','Central midfielder','Senior squad','Mansoura',
  'A high-energy central midfielder who connects play and covers ground in both directions.','2005-06-30'),
 ('11111111-1111-1111-1111-111111111105','Adham Fathy','Football','Goalkeeper','Academy (U19)','Giza',
  'Confident goalkeeper with good command of the box and 11 clean sheets this season.','2007-09-02');

insert into public.season_stats (athlete_user_id, season, matches, goals, assists, minutes) values
 ('11111111-1111-1111-1111-111111111101','2025/26',26,14,9,1980),
 ('11111111-1111-1111-1111-111111111101','2024/25',22,8,11,1610),
 ('11111111-1111-1111-1111-111111111102','2025/26',24,10,12,1850),
 ('11111111-1111-1111-1111-111111111103','2025/26',25,19,4,2010),
 ('11111111-1111-1111-1111-111111111104','2025/26',28,5,10,2320),
 ('11111111-1111-1111-1111-111111111105','2025/26',23,0,0,2070);

-- --------------------------------------------------------------- organisations
insert into public.club_profiles (user_id, org_name, org_type, sport_focus, city, about, verified, verified_at) values
 ('22222222-2222-2222-2222-222222222201','Smouha SC','club','Football','Alexandria',
  'Alexandria-based club running U17, U19 and U21 squads with a full academy pathway.', true, now() - interval '45 days'),
 ('22222222-2222-2222-2222-222222222202','Nile Sportswear','sponsor','Football','Cairo',
  'Egyptian sportswear brand supporting emerging athletes with kit and boot partnerships.', false, null);

-- a verification request already waiting in the admin queue
insert into public.verification_requests (verification_id, target_user_id, status, evidence, created_at) values
 ('44444444-4444-4444-4444-444444444401','22222222-2222-2222-2222-222222222202','pending',
  'Commercial register 2024/1188 and tax card, submitted by the partnerships team.', now() - interval '3 days');

-- the approved decision behind the verified club, with its audit row
insert into public.verification_requests (verification_id, target_user_id, reviewer_admin_id, status, evidence, review_note, created_at, decided_at) values
 ('44444444-4444-4444-4444-444444444402','22222222-2222-2222-2222-222222222201','99999999-9999-9999-9999-999999999901','approved',
  'Club registration certificate 2025/A-332.', 'Registration certificate matched the Egyptian Football Association register.',
  now() - interval '46 days', now() - interval '45 days');
insert into public.audit_log (admin_user_id, action, target_type, target_id, reason, created_at) values
 ('99999999-9999-9999-9999-999999999901','verification_approved','organisation','22222222-2222-2222-2222-222222222201',
  'Registration certificate matched the Egyptian Football Association register.', now() - interval '45 days');

-- --------------------------------------------------------------- opportunities
insert into public.opportunities (opportunity_id, owner_user_id, title, description, sport, category, eligibility, location_text, min_age, max_age, deadline, status, created_at) values
 ('55555555-5555-5555-5555-555555555501','22222222-2222-2222-2222-222222222201',
  'Open trial for U19 wingers and strikers',
  'Smouha SC is inviting eligible players to an open trial for its U19 squad. Bring your player ID and recent match footage.',
  'Football','trial','Winger or striker','Alexandria',17,19, current_date + 12,'open', now() - interval '9 days'),
 ('55555555-5555-5555-5555-555555555502','22222222-2222-2222-2222-222222222201',
  'Youth contract: right winger',
  'Seeking an energetic right winger for the youth squad. Players should be available for an in-person assessment.',
  'Football','contract','Right winger','Tanta',18,20, current_date + 20,'open', now() - interval '7 days'),
 ('55555555-5555-5555-5555-555555555503','22222222-2222-2222-2222-222222222201',
  'Goalkeeper cover for the U21 squad',
  'Short-term goalkeeper cover for the second half of the season, with a view to a permanent place in the squad.',
  'Football','contract','Goalkeeper','Alexandria',18,23, current_date + 30,'open', now() - interval '5 days'),
 ('55555555-5555-5555-5555-555555555504','22222222-2222-2222-2222-222222222201',
  'Five-day scouting camp with match analysis',
  'A structured training and scouting camp with daily sessions, match play and individual feedback.',
  'Football','camp','All positions','Mansoura',15,19, current_date + 40,'open', now() - interval '3 days'),
 ('55555555-5555-5555-5555-555555555505','22222222-2222-2222-2222-222222222201',
  'Winter trials: first-team reserves (closed)',
  'Winter evaluation sessions for the reserve side. Applications are now closed.',
  'Football','trial','All outfield','Alexandria',18,21, current_date - 2,'closed', now() - interval '30 days');

-- ---------------------------------------------------------------- applications
insert into public.interests (interest_id, opportunity_id, athlete_user_id, message, status, created_at, reviewed_at) values
 ('66666666-6666-6666-6666-666666666601','55555555-5555-5555-5555-555555555501','11111111-1111-1111-1111-111111111101',
  'I play right wing for my academy and led the league in assists last season. I can attend any trial date in December.','shortlisted', now() - interval '6 days', now() - interval '5 days'),
 ('66666666-6666-6666-6666-666666666602','55555555-5555-5555-5555-555555555501','11111111-1111-1111-1111-111111111103',
  'Top scorer in my academy league this season. Available for an assessment any week.','reviewed', now() - interval '4 days', now() - interval '3 days'),
 ('66666666-6666-6666-6666-666666666603','55555555-5555-5555-5555-555555555502','11111111-1111-1111-1111-111111111104',
  'I can play on the right and have two seasons at senior level. Happy to travel to Tanta.','submitted', now() - interval '2 days', null);

insert into public.shortlist_entries (owner_user_id, athlete_user_id, note, created_at) values
 ('22222222-2222-2222-2222-222222222201','11111111-1111-1111-1111-111111111101','Quick left foot, cuts inside. Watch the Saturday session.', now() - interval '5 days'),
 ('33333333-3333-3333-3333-333333333301','11111111-1111-1111-1111-111111111103','Strong finisher, good movement in the box.', now() - interval '2 days');


-- ------------------------------------------------------------ safety demo data
-- A consent record for the under-18 athlete: the link a guardian was sent, still
-- unconfirmed, so the account stays inactive until an administrator sees it.
insert into guardian_consents (athlete_user_id, guardian_email, token_hash)
values ('11111111-1111-1111-1111-111111111102', 'guardian.samir@example.com',
        '4b3b89e1692980756b8b6f3b2767f01e997282cd28303657ec88fcbc719065ce');

-- One open report from an athlete about a club, so the safety queue is not empty.
insert into reports (reporter_user_id, target_type, target_id, reason, details)
values ('11111111-1111-1111-1111-111111111103', 'organisation',
        '22222222-2222-2222-2222-222222222202',
        'Profile looks incomplete', 'The club page has no address or contact details listed.');
