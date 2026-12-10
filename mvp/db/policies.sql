-- SportSphere MVP — row level security.
-- Every table is closed by default: RLS is enabled and only the policies below
-- grant access. All policies apply to the `authenticated` role, which is the role
-- the API sets for the duration of a signed-in request. Nothing here trusts the UI.

alter table public.users                 enable row level security;
alter table public.athlete_profiles      enable row level security;
alter table public.club_profiles         enable row level security;
alter table public.season_stats          enable row level security;
alter table public.opportunities         enable row level security;
alter table public.interests             enable row level security;
alter table public.shortlist_entries     enable row level security;
alter table public.verification_requests enable row level security;
alter table public.audit_log             enable row level security;
alter table public.auth_sessions         enable row level security;

-- ------------------------------------------------------------------ users
create policy users_select_self on public.users for select to authenticated
  using (user_id = app.uid() or app.is_admin());

create policy users_update_self on public.users for update to authenticated
  using (user_id = app.uid()) with check (user_id = app.uid());

-- -------------------------------------------------------- athlete_profiles
-- Own profile always. Admins always. Organisations and coaches see every athlete
-- who has not chosen `private`. Other athletes see `public` profiles only.
create policy athlete_profiles_select on public.athlete_profiles for select to authenticated
  using (
    user_id = app.uid()
    or app.is_admin()
    or (app.role() = 'organisation' and app.applied_to_my_opportunity(user_id))
    or (app.role() in ('organisation', 'coach_scout') and app.visibility_of(user_id) <> 'private')
    or (app.role() = 'athlete' and app.visibility_of(user_id) = 'public')
  );

create policy athlete_profiles_update_self on public.athlete_profiles for update to authenticated
  using (user_id = app.uid() and app.role() = 'athlete')
  with check (user_id = app.uid());

-- ----------------------------------------------------------- club_profiles
-- A verified organisation is public: its name appears on every opportunity card.
create policy club_profiles_select on public.club_profiles for select to authenticated
  using (user_id = app.uid() or app.is_admin() or (verified and app.account_active()));

create policy club_profiles_update_self on public.club_profiles for update to authenticated
  using (user_id = app.uid() and app.role() = 'organisation')
  with check (user_id = app.uid());

-- ------------------------------------------------------------ season_stats
create policy season_stats_select on public.season_stats for select to authenticated
  using (
    athlete_user_id = app.uid()
    or app.is_admin()
    or (app.role() = 'organisation' and app.account_active() and app.applied_to_my_opportunity(athlete_user_id))
    or (app.role() in ('organisation', 'coach_scout') and app.account_active()
        and app.visibility_of(athlete_user_id) <> 'private')
  );

create policy season_stats_insert_own on public.season_stats for insert to authenticated
  with check (athlete_user_id = app.uid() and app.role() = 'athlete');

create policy season_stats_update_own on public.season_stats for update to authenticated
  using (athlete_user_id = app.uid() and app.role() = 'athlete')
  with check (athlete_user_id = app.uid());

create policy season_stats_delete_own on public.season_stats for delete to authenticated
  using (athlete_user_id = app.uid() and app.role() = 'athlete');

-- ---------------------------------------------------------- opportunities
-- Athletes and coaches see open opportunities that have not passed their deadline,
-- plus any opportunity they already applied to (so their history survives a close).
-- Organisations see their own in every state and other organisations' open ones.
create policy opportunities_select on public.opportunities for select to authenticated
  using (
    app.is_admin()
    or owner_user_id = app.uid()
    or (app.role() in ('athlete', 'coach_scout')
        and app.account_active()
        and ((status = 'open' and deadline >= current_date) or app.has_applied(opportunity_id)))
    or (app.role() = 'organisation' and status = 'open' and deadline >= current_date)
  );

-- Posting is an organisation action, and only a verified one.
create policy opportunities_insert on public.opportunities for insert to authenticated
  with check (
    owner_user_id = app.uid()
    and app.role() = 'organisation'
    and app.org_verified(app.uid())
    and app.account_active()
  );

-- The owner may edit or close it; the trigger keeps the owner immutable.
create policy opportunities_update on public.opportunities for update to authenticated
  using (owner_user_id = app.uid() and app.role() = 'organisation')
  with check (owner_user_id = app.uid() and app.role() = 'organisation');

-- -------------------------------------------------------------- interests
create policy interests_select on public.interests for select to authenticated
  using (
    athlete_user_id = app.uid()
    or app.is_admin()
    or app.owns_opportunity(opportunity_id)
  );

-- Applying is an athlete action, on an open opportunity, by an active account.
-- The unique constraint, not this policy, refuses the second application.
create policy interests_insert on public.interests for insert to authenticated
  with check (
    athlete_user_id = app.uid()
    and app.role() = 'athlete'
    and app.account_active()
    and app.opportunity_open(opportunity_id)
  );

create policy interests_update_owner on public.interests for update to authenticated
  using (app.owns_opportunity(opportunity_id))
  with check (app.owns_opportunity(opportunity_id));

-- ------------------------------------------------------ shortlist_entries
create policy shortlist_select on public.shortlist_entries for select to authenticated
  using (owner_user_id = app.uid() or athlete_user_id = app.uid() or app.is_admin());

create policy shortlist_insert on public.shortlist_entries for insert to authenticated
  with check (owner_user_id = app.uid() and app.role() in ('organisation', 'coach_scout'));

create policy shortlist_update on public.shortlist_entries for update to authenticated
  using (owner_user_id = app.uid()) with check (owner_user_id = app.uid());

create policy shortlist_delete on public.shortlist_entries for delete to authenticated
  using (owner_user_id = app.uid());

-- --------------------------------------------------- verification_requests
create policy verification_select on public.verification_requests for select to authenticated
  using (target_user_id = app.uid() or app.is_admin());

create policy verification_insert_own on public.verification_requests for insert to authenticated
  with check (target_user_id = app.uid() and app.role() = 'organisation');

-- No update policy: decisions go through app.decide_verification() only.

-- --------------------------------------------------------------- audit_log
create policy audit_select_admin on public.audit_log for select to authenticated
  using (app.is_admin());

-- No insert policy: rows are written by the security-definer functions only.
