-- SportSphere MVP — schema
-- Nine tables from the MVP scope document (eight + audit log), plus auth_sessions
-- for real sessions. Postgres 13+; no extensions required.

create schema if not exists app;

-- ---------------------------------------------------------------- roles
-- `authenticated` is the only role a request ever runs as; RLS is written for it.
-- On Supabase both roles already exist, so this block is a no-op there.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'create role authenticated nologin';
  end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'create role anon nologin';
  end if;
end $$;

-- ---------------------------------------------------------------- enums
do $$ begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type user_role as enum ('athlete', 'organisation', 'coach_scout', 'admin');
  end if;
  if not exists (select 1 from pg_type where typname = 'account_status') then
    create type account_status as enum ('active', 'pending_guardian', 'suspended');
  end if;
  if not exists (select 1 from pg_type where typname = 'age_band') then
    create type age_band as enum ('under_18', 'adult');
  end if;
  if not exists (select 1 from pg_type where typname = 'org_type') then
    create type org_type as enum ('club', 'sponsor');
  end if;
  if not exists (select 1 from pg_type where typname = 'visibility_level') then
    create type visibility_level as enum ('public', 'orgs_only', 'private');
  end if;
  if not exists (select 1 from pg_type where typname = 'opportunity_status') then
    create type opportunity_status as enum ('draft', 'open', 'closed');
  end if;
  if not exists (select 1 from pg_type where typname = 'opportunity_category') then
    create type opportunity_category as enum ('trial', 'contract', 'camp', 'sponsorship');
  end if;
  if not exists (select 1 from pg_type where typname = 'application_status') then
    create type application_status as enum ('submitted', 'reviewed', 'shortlisted', 'declined');
  end if;
  if not exists (select 1 from pg_type where typname = 'verification_status') then
    create type verification_status as enum ('pending', 'approved', 'rejected');
  end if;
end $$;

-- ---------------------------------------------------------------- 1. users
create table public.users (
  user_id          uuid primary key default gen_random_uuid(),
  email            text not null,
  password_hash    text not null,
  role             user_role not null,
  account_status   account_status not null default 'active',
  age_band         age_band,
  display_name     text,                      -- used by coach/scout/admin accounts
  guardian_email   text,
  guardian_confirmed_at timestamptz,
  visibility       visibility_level not null default 'orgs_only',
  created_at       timestamptz not null default now(),
  -- NFR-03: an under-18 account cannot exist without a guardian contact
  constraint users_guardian_required check (age_band <> 'under_18' or guardian_email is not null),
  -- an organisation account is identified by its club profile, never by display_name
  constraint users_org_has_no_display_name check (role <> 'organisation' or display_name is null)
);
create unique index users_email_key on public.users (lower(email));

-- ------------------------------------------------------- 2. athlete_profiles
create table public.athlete_profiles (
  user_id        uuid primary key references public.users(user_id) on delete cascade,
  display_name   text not null,
  sport          text not null default 'Football',
  position       text,
  skill_level    text,
  city           text,
  bio            text,
  date_of_birth  date,
  created_at     timestamptz not null default now()
);

-- ---------------------------------------------------------- 3. club_profiles
create table public.club_profiles (
  user_id      uuid primary key references public.users(user_id) on delete cascade,
  org_name     text not null,
  org_type     org_type not null,
  sport_focus  text,
  city         text,
  about        text,
  verified     boolean not null default false,
  verified_at  timestamptz,
  created_at   timestamptz not null default now()
);

-- ------------------------------------------------------------ 4. season_stats
create table public.season_stats (
  stat_id          uuid primary key default gen_random_uuid(),
  athlete_user_id  uuid not null references public.athlete_profiles(user_id) on delete cascade,
  season           text not null,
  matches          integer not null default 0 check (matches >= 0),
  goals            integer not null default 0 check (goals >= 0),
  assists          integer not null default 0 check (assists >= 0),
  minutes          integer not null default 0 check (minutes >= 0),
  created_at       timestamptz not null default now(),
  unique (athlete_user_id, season)
);

-- ---------------------------------------------------------- 5. opportunities
create table public.opportunities (
  opportunity_id uuid primary key default gen_random_uuid(),
  -- the owner must be an organisation: the foreign key is to club_profiles
  owner_user_id  uuid not null references public.club_profiles(user_id) on delete cascade,
  title          text not null check (length(trim(title)) > 3),
  description    text not null default '',
  sport          text not null default 'Football',
  category       opportunity_category not null default 'trial',
  eligibility    text,
  location_text  text not null,
  min_age        integer not null default 16 check (min_age between 10 and 60),
  max_age        integer not null default 21 check (max_age between 10 and 60),
  deadline       date not null,
  status         opportunity_status not null default 'draft',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint opportunities_age_range check (min_age <= max_age)
);
create index opportunities_open_idx on public.opportunities (status, deadline);

-- -------------------------------------------------------------- 6. interests
create table public.interests (
  interest_id      uuid primary key default gen_random_uuid(),
  opportunity_id   uuid not null references public.opportunities(opportunity_id) on delete cascade,
  -- the applicant must be an athlete: the foreign key is to athlete_profiles
  athlete_user_id  uuid not null references public.athlete_profiles(user_id) on delete cascade,
  message          text,
  status           application_status not null default 'submitted',
  created_at       timestamptz not null default now(),
  reviewed_at      timestamptz,
  -- one application per athlete per opportunity, refused by the database
  constraint interests_one_per_opportunity unique (opportunity_id, athlete_user_id)
);

-- ------------------------------------------------------ 7. shortlist_entries
create table public.shortlist_entries (
  owner_user_id    uuid not null references public.users(user_id) on delete cascade,
  athlete_user_id  uuid not null references public.athlete_profiles(user_id) on delete cascade,
  note             text,
  created_at       timestamptz not null default now(),
  primary key (owner_user_id, athlete_user_id)
);

-- --------------------------------------------------- 8. verification_requests
create table public.verification_requests (
  verification_id   uuid primary key default gen_random_uuid(),
  target_user_id    uuid not null references public.club_profiles(user_id) on delete cascade,
  reviewer_admin_id uuid references public.users(user_id),
  status            verification_status not null default 'pending',
  evidence          text,
  review_note       text,
  created_at        timestamptz not null default now(),
  decided_at        timestamptz
);
-- one open request per organisation at a time
create unique index verification_one_pending
  on public.verification_requests (target_user_id) where status = 'pending';

-- --------------------------------------------------------------- 9. audit_log
create table public.audit_log (
  log_id        bigserial primary key,
  admin_user_id uuid references public.users(user_id),
  actor         text not null default 'admin',
  action        text not null,
  target_type   text not null,
  target_id     uuid,
  reason        text,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------- auth_sessions
-- Infrastructure for real sessions. Never exposed through the API role.
create table public.auth_sessions (
  session_id  uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users(user_id) on delete cascade,
  token_hash  text not null unique,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  last_seen_at timestamptz not null default now()
);
create index auth_sessions_user_idx on public.auth_sessions (user_id);

-- ------------------------------------------------------- password_resets
-- Single-use, time-limited tokens for password recovery. Infrastructure, like
-- auth_sessions: no policies, so the API role can never read or write them.
create table public.password_resets (
  reset_id    uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users(user_id) on delete cascade,
  token_hash  text not null unique,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz
);
create index password_resets_user_idx on public.password_resets (user_id);
alter table public.password_resets enable row level security;
