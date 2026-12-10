-- SportSphere MVP — helper functions, column guards, and the two multi-table operations.

-- ---------------------------------------------------------------- identity
-- Reads the claim the API sets on every authenticated transaction. Works with the
-- single-key form used locally and the JSON form Supabase/PostgREST sets.
create or replace function app.uid() returns uuid
language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(nullif(current_setting('request.jwt.claims', true), ''), '')::jsonb ->> 'sub'
  )::uuid
$$;

-- Role, status and visibility come from the database, never from a client claim,
-- so a tampered token cannot promote itself.
create or replace function app.role() returns text
language sql stable security definer set search_path = pg_catalog, public as $$
  select u.role::text from public.users u where u.user_id = app.uid()
$$;

create or replace function app.account_status() returns text
language sql stable security definer set search_path = pg_catalog, public as $$
  select u.account_status::text from public.users u where u.user_id = app.uid()
$$;

create or replace function app.is_admin() returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select coalesce((select u.role = 'admin' from public.users u where u.user_id = app.uid()), false)
$$;

create or replace function app.account_active() returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select coalesce((select u.account_status = 'active' from public.users u where u.user_id = app.uid()), false)
$$;

create or replace function app.visibility_of(p_user uuid) returns text
language sql stable security definer set search_path = pg_catalog, public as $$
  select u.visibility::text from public.users u where u.user_id = p_user
$$;

create or replace function app.org_verified(p_user uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select coalesce((select c.verified from public.club_profiles c where c.user_id = p_user), false)
$$;

create or replace function app.owns_opportunity(p_opportunity uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select coalesce((select o.owner_user_id = app.uid() from public.opportunities o
                   where o.opportunity_id = p_opportunity), false)
$$;

create or replace function app.opportunity_open(p_opportunity uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select coalesce((select o.status = 'open' and o.deadline >= current_date
                   from public.opportunities o where o.opportunity_id = p_opportunity), false)
$$;

create or replace function app.has_applied(p_opportunity uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (select 1 from public.interests i
                 where i.opportunity_id = p_opportunity and i.athlete_user_id = app.uid())
$$;

-- True when this athlete applied to an opportunity the caller owns. Applying is
-- the athlete sharing their profile with that organisation, so it opens the
-- profile view for the organisation that received the application.
create or replace function app.applied_to_my_opportunity(p_athlete uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (
    select 1
      from public.interests i
      join public.opportunities o on o.opportunity_id = i.opportunity_id
     where i.athlete_user_id = p_athlete and o.owner_user_id = app.uid())
$$;

-- ------------------------------------------------------- column guards
-- RLS decides which rows a role may write; these triggers decide which columns.
-- They fire for the `authenticated` role only, so the security-definer functions
-- below (which run as the owner) remain able to change these columns.
create or replace function app.guard_user_columns() returns trigger
language plpgsql as $$
begin
  if current_user = 'authenticated' then
    if new.role is distinct from old.role
       or new.account_status is distinct from old.account_status
       or new.email is distinct from old.email
       or new.password_hash is distinct from old.password_hash
       or new.guardian_confirmed_at is distinct from old.guardian_confirmed_at
       or new.age_band is distinct from old.age_band then
      raise exception 'not allowed to change protected account columns'
        using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create or replace function app.guard_club_verified() returns trigger
language plpgsql as $$
begin
  if current_user = 'authenticated' and new.verified is distinct from old.verified then
    raise exception 'only an administrator decision can change verification'
      using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function app.guard_opportunity_owner() returns trigger
language plpgsql as $$
begin
  if new.owner_user_id is distinct from old.owner_user_id then
    raise exception 'an opportunity cannot change owner' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists users_guard on public.users;
create trigger users_guard before update on public.users
  for each row execute function app.guard_user_columns();

drop trigger if exists club_profiles_guard on public.club_profiles;
create trigger club_profiles_guard before update on public.club_profiles
  for each row execute function app.guard_club_verified();

drop trigger if exists opportunities_guard on public.opportunities;
create trigger opportunities_guard before update on public.opportunities
  for each row execute function app.guard_opportunity_owner();

-- ------------------------------------------------------- account creation
-- Called by the API with the hashed password. Keeps user + profile creation in one
-- statement and refuses self-service admin accounts.
create or replace function app.create_account(p jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_role   user_role := (p ->> 'role')::user_role;
  v_id     uuid;
  v_band   age_band := nullif(p ->> 'age_band', '')::age_band;
  v_status account_status;
begin
  if v_role not in ('athlete', 'organisation', 'coach_scout') then
    raise exception 'role % cannot self-register', v_role using errcode = '42501';
  end if;

  v_status := case when v_band = 'under_18' then 'pending_guardian'::account_status
                   else 'active'::account_status end;

  insert into public.users (email, password_hash, role, account_status, age_band,
                            display_name, guardian_email, visibility)
  values (lower(trim(p ->> 'email')), p ->> 'password_hash', v_role, v_status, v_band,
          -- an organisation is identified by its club profile, never by a display
          -- name; the users_org_has_no_display_name constraint enforces it.
          case when v_role = 'organisation' then null else p ->> 'display_name' end,
          nullif(p ->> 'guardian_email', ''),
          coalesce(nullif(p ->> 'visibility', '')::visibility_level, 'orgs_only'))
  returning user_id into v_id;

  if v_role = 'athlete' then
    insert into public.athlete_profiles (user_id, display_name, sport, position, skill_level, city, date_of_birth)
    values (v_id, p ->> 'display_name', coalesce(nullif(p ->> 'sport', ''), 'Football'),
            nullif(p ->> 'position', ''), nullif(p ->> 'skill_level', ''),
            nullif(p ->> 'city', ''), nullif(p ->> 'date_of_birth', '')::date);
  elsif v_role = 'organisation' then
    insert into public.club_profiles (user_id, org_name, org_type, sport_focus, city, about)
    values (v_id, p ->> 'org_name', coalesce(nullif(p ->> 'org_type', ''), 'club')::org_type,
            nullif(p ->> 'sport_focus', ''), nullif(p ->> 'city', ''), nullif(p ->> 'about', ''));
  end if;

  return v_id;
end $$;

-- --------------------------------------------------- verification decision
-- One transaction: the request, the organisation's verified flag, and the audit row.
create or replace function app.decide_verification(
  p_request_id uuid,
  p_decision   verification_status,
  p_note       text default null
) returns void
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_admin   uuid := app.uid();
  v_target  uuid;
  v_status  verification_status;
begin
  if not app.is_admin() then
    raise exception 'only an administrator may decide a verification request'
      using errcode = '42501';
  end if;
  if p_decision not in ('approved', 'rejected') then
    raise exception 'decision must be approved or rejected';
  end if;

  select target_user_id, status into v_target, v_status
  from public.verification_requests where verification_id = p_request_id for update;

  if v_target is null then
    raise exception 'verification request % not found', p_request_id using errcode = 'P0002';
  end if;
  if v_status <> 'pending' then
    raise exception 'verification request already decided' using errcode = '23505';
  end if;

  update public.verification_requests
     set status = p_decision, reviewer_admin_id = v_admin, review_note = p_note, decided_at = now()
   where verification_id = p_request_id;

  update public.club_profiles
     set verified = (p_decision = 'approved'),
         verified_at = case when p_decision = 'approved' then now() else null end
   where user_id = v_target;

  insert into public.audit_log (admin_user_id, action, target_type, target_id, reason)
  values (v_admin, 'verification_' || p_decision::text, 'organisation', v_target, p_note);
end $$;

-- ------------------------------------------------------- guardian consent
create or replace function app.confirm_guardian(p_athlete uuid) returns void
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if not app.is_admin() then
    raise exception 'only an administrator may confirm guardian consent' using errcode = '42501';
  end if;
  update public.users
     set guardian_confirmed_at = now(), account_status = 'active'
   where user_id = p_athlete and age_band = 'under_18';
  if not found then
    raise exception 'no under-18 account % awaiting consent', p_athlete using errcode = 'P0002';
  end if;
  insert into public.audit_log (admin_user_id, action, target_type, target_id, reason)
  values (app.uid(), 'guardian_confirmed', 'athlete', p_athlete, 'guardian consent recorded');
end $$;

-- ------------------------------------------------- organisation verification
create or replace function app.request_verification(p_evidence text) returns uuid
language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_id uuid;
begin
  if app.role() <> 'organisation' then
    raise exception 'only an organisation can request verification' using errcode = '42501';
  end if;
  insert into public.verification_requests (target_user_id, evidence)
  values (app.uid(), p_evidence)
  returning verification_id into v_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------- grants
grant usage on schema public to authenticated;
grant usage on schema app to authenticated;
grant execute on all functions in schema app to authenticated;

grant select, insert, update, delete on
  public.users, public.athlete_profiles, public.club_profiles, public.season_stats,
  public.opportunities, public.interests, public.shortlist_entries,
  public.verification_requests, public.audit_log
  to authenticated;
grant usage, select on sequence public.audit_log_log_id_seq to authenticated;
-- sessions are server-only
revoke all on public.auth_sessions from authenticated;
