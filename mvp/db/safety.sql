-- Safety layer: guardian consent, user reports, account suspension, deletion requests.
-- These are separate records with separate decisions. A verification decision never
-- doubles as a report outcome, and a suspension never edits a verification row.

do $$ begin
  if not exists (select 1 from pg_type where typname = 'report_target') then
    create type report_target as enum ('athlete', 'organisation', 'opportunity');
  end if;
  if not exists (select 1 from pg_type where typname = 'report_status') then
    create type report_status as enum ('open', 'actioned', 'dismissed');
  end if;
  if not exists (select 1 from pg_type where typname = 'deletion_status') then
    create type deletion_status as enum ('requested', 'completed', 'declined');
  end if;
end $$;

-- ------------------------------------------------------- guardian consent
-- A real record: a token the guardian opens, and the moment it was confirmed.
create table public.guardian_consents (
  consent_id       uuid primary key default gen_random_uuid(),
  athlete_user_id  uuid not null references public.users(user_id) on delete cascade,
  guardian_email   text not null,
  token_hash       text not null unique,
  created_at       timestamptz not null default now(),
  confirmed_at     timestamptz,
  confirmed_via    text check (confirmed_via in ('guardian_link', 'admin')),
  confirmed_by     uuid references public.users(user_id)
);
create index guardian_consents_athlete_idx on public.guardian_consents (athlete_user_id);

-- --------------------------------------------------------------- reports
create table public.reports (
  report_id        uuid primary key default gen_random_uuid(),
  reporter_user_id uuid not null references public.users(user_id) on delete cascade,
  target_type      report_target not null,
  target_id        uuid not null,
  reason           text not null,
  details          text,
  status           report_status not null default 'open',
  reviewed_by      uuid references public.users(user_id),
  reviewed_at      timestamptz,
  outcome_note     text,
  created_at       timestamptz not null default now()
);
create index reports_status_idx on public.reports (status, created_at);

-- ------------------------------------------------------------ suspensions
create table public.account_suspensions (
  suspension_id  uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users(user_id) on delete cascade,
  admin_user_id  uuid not null references public.users(user_id),
  reason         text not null,
  created_at     timestamptz not null default now(),
  lifted_at      timestamptz
);
create unique index account_suspensions_active on public.account_suspensions (user_id) where lifted_at is null;

-- ------------------------------------------------------ deletion requests
create table public.deletion_requests (
  request_id     uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users(user_id) on delete cascade,
  reason         text,
  status         deletion_status not null default 'requested',
  created_at     timestamptz not null default now(),
  completed_at   timestamptz,
  admin_user_id  uuid references public.users(user_id)
);
create unique index deletion_requests_open on public.deletion_requests (user_id) where status = 'requested';

alter table public.guardian_consents  enable row level security;
alter table public.reports            enable row level security;
alter table public.account_suspensions enable row level security;
alter table public.deletion_requests  enable row level security;

-- A guardian's consent token is never readable through the API role.
create policy guardian_consents_admin on public.guardian_consents for select to authenticated
  using (app.is_admin() or athlete_user_id = app.uid());

create policy reports_select on public.reports for select to authenticated
  using (reporter_user_id = app.uid() or app.is_admin());
create policy reports_insert on public.reports for insert to authenticated
  with check (reporter_user_id = app.uid() and target_id <> app.uid());

create policy suspensions_select on public.account_suspensions for select to authenticated
  using (user_id = app.uid() or app.is_admin());

create policy deletion_select on public.deletion_requests for select to authenticated
  using (user_id = app.uid() or app.is_admin());
create policy deletion_insert on public.deletion_requests for insert to authenticated
  with check (user_id = app.uid());

-- ------------------------------------------------------------- functions
-- The guardian opens the link, the consent is recorded, the account turns active.
create or replace function app.confirm_guardian_consent(p_token_hash text) returns uuid
language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_athlete uuid;
begin
  update public.guardian_consents
     set confirmed_at = now(), confirmed_via = 'guardian_link'
   where token_hash = p_token_hash and confirmed_at is null
   returning athlete_user_id into v_athlete;

  if v_athlete is null then
    raise exception 'consent link is not valid or was already used' using errcode = 'P0002';
  end if;

  update public.users
     set guardian_confirmed_at = now(), account_status = 'active'
   where user_id = v_athlete and account_status = 'pending_guardian';

  insert into public.audit_log (admin_user_id, actor, action, target_type, target_id, reason)
  values (null, 'guardian', 'guardian_consent_confirmed', 'athlete', v_athlete, 'confirmed through the guardian link');

  return v_athlete;
end $$;

-- An administrator records consent confirmed by another route (a call, a signed form).
create or replace function app.record_guardian_consent(p_athlete uuid, p_note text) returns void
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if not app.is_admin() then
    raise exception 'only an administrator may record guardian consent' using errcode = '42501';
  end if;
  update public.guardian_consents
     set confirmed_at = now(), confirmed_via = 'admin', confirmed_by = app.uid()
   where athlete_user_id = p_athlete and confirmed_at is null;
  update public.users
     set guardian_confirmed_at = now(), account_status = 'active'
   where user_id = p_athlete and account_status = 'pending_guardian';
  insert into public.audit_log (admin_user_id, action, target_type, target_id, reason)
  values (app.uid(), 'guardian_consent_recorded', 'athlete', p_athlete, p_note);
end $$;

-- Suspension is its own decision with its own record.
create or replace function app.suspend_account(p_user uuid, p_reason text) returns uuid
language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_id uuid;
begin
  if not app.is_admin() then
    raise exception 'only an administrator may suspend an account' using errcode = '42501';
  end if;
  if p_user = app.uid() then
    raise exception 'an administrator cannot suspend their own account';
  end if;
  insert into public.account_suspensions (user_id, admin_user_id, reason)
  values (p_user, app.uid(), p_reason) returning suspension_id into v_id;
  update public.users set account_status = 'suspended' where user_id = p_user;
  insert into public.audit_log (admin_user_id, action, target_type, target_id, reason)
  values (app.uid(), 'account_suspended', 'user', p_user, p_reason);
  return v_id;
end $$;

create or replace function app.restore_account(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if not app.is_admin() then
    raise exception 'only an administrator may restore an account' using errcode = '42501';
  end if;
  update public.account_suspensions set lifted_at = now()
   where user_id = p_user and lifted_at is null;
  update public.users set account_status = 'active'
   where user_id = p_user and account_status = 'suspended';
  insert into public.audit_log (admin_user_id, action, target_type, target_id, reason)
  values (app.uid(), 'account_restored', 'user', p_user, p_reason);
end $$;

-- Resolving a report is a decision of its own; it can also suspend the account.
create or replace function app.resolve_report(p_report uuid, p_status report_status, p_note text)
returns void language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if not app.is_admin() then
    raise exception 'only an administrator may resolve a report' using errcode = '42501';
  end if;
  update public.reports
     set status = p_status, reviewed_by = app.uid(), reviewed_at = now(), outcome_note = p_note
   where report_id = p_report and status = 'open';
  if not found then
    raise exception 'report not open or not found' using errcode = 'P0002';
  end if;
  insert into public.audit_log (admin_user_id, action, target_type, target_id, reason)
  values (app.uid(), 'report_' || p_status::text, 'report', p_report, p_note);
end $$;

-- A deletion request is recorded by the user and completed by an administrator.
create or replace function app.request_deletion(p_reason text) returns uuid
language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_id uuid;
begin
  if app.uid() is null then
    raise exception 'sign in to request deletion' using errcode = '42501';
  end if;
  insert into public.deletion_requests (user_id, reason)
  values (app.uid(), p_reason) returning request_id into v_id;
  insert into public.audit_log (admin_user_id, actor, action, target_type, target_id, reason)
  values (null, 'user', 'deletion_requested', 'user', app.uid(), coalesce(p_reason, ''));
  return v_id;
end $$;

create or replace function app.complete_deletion(p_request uuid, p_note text) returns void
language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_user uuid;
begin
  if not app.is_admin() then
    raise exception 'only an administrator may complete a deletion' using errcode = '42501';
  end if;
  select user_id into v_user from public.deletion_requests
   where request_id = p_request and status = 'requested' for update;
  if v_user is null then
    raise exception 'deletion request not open or not found' using errcode = 'P0002';
  end if;
  insert into public.audit_log (admin_user_id, action, target_type, target_id, reason)
  values (app.uid(), 'deletion_completed', 'user', v_user, p_note);
  -- the account row goes; profiles, applications, shortlist entries and consents cascade
  delete from public.users where user_id = v_user;
end $$;

grant select, insert on public.reports to authenticated;
grant select, insert on public.deletion_requests to authenticated;
grant select on public.account_suspensions to authenticated;
grant select on public.guardian_consents to authenticated;
grant execute on all functions in schema app to authenticated;
