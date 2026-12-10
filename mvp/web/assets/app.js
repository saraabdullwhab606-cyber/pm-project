/* SportSphere interface.
 * All data comes from the API; nothing is stored in the browser.
 * Every screen is plain markup plus the class names in assets/app.css, so the
 * look can be replaced without touching behaviour.
 */
(() => {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const esc = (v = '') => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const initials = (n) => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  const niceDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '-');
  const daysLeft = (d) => Math.ceil((new Date(d) - new Date()) / 86400000);

  const ICONS = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    briefcase: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/>',
    bookmark: '<path d="M6 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18l-6-4-6 4z"/>',
    flag: '<path d="M4 22V4"/><path d="M4 5h11l-1.5 3.5L15 12H4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    close: '<path d="m18 6-12 12M6 6l12 12"/>',
    filter: '<path d="M4 6h16M7 12h10m-7 6h4"/>',
    shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m9 12 2 2 4-4"/>',
    calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15m6-12v15"/>',
    award: '<circle cx="12" cy="8" r="6"/><path d="m8.2 13-1 9 4.8-3 4.8 3-1-9"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4m0-4h.01"/>',
    mail: '<rect x="3" height="14" width="18" y="5" rx="2"/><path d="m3 7 9 6 9-6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  };
  const svg = (name, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.info}</svg>`;

  // ------------------------------------------------------------------ api
  async function api(path, { method = 'GET', body } = {}) {
    const res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'content-type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = null; }
    if (!res.ok) {
      const err = new Error((data && data.error) || 'Something went wrong.');
      err.status = res.status;
      err.code = data && data.code;
      throw err;
    }
    return data;
  }

  const state = {
    me: null, route: 'home', parts: [], data: null, error: null, loading: false,
    // The build's switches, read from GET /api/config at boot. One place decides
    // whether the coach/scout role is offered and whether its screens appear.
    features: { coachScout: false },
  };
  const coachScoutOn = () => Boolean(state.features?.coachScout);

  // Build identity, published by /api/status so anyone can see which commit the
  // live site is running (AC-11 in the plan).
  function buildStamp(extraClass = '') {
    const b = state.build;
    if (!b) return `<span class="build-stamp ${extraClass}">build unknown</span>`;
    const when = b.builtAt === 'unknown' ? '' : ` · ${b.builtAt.replace('T', ' ').replace(/\..*$/, ' UTC')}`;
    return `<span class="build-stamp ${extraClass}" title="commit ${esc(b.commit)}">build ${esc(b.shortCommit)}${esc(when)}</span>`;
  }

  const toast = (message, tone = 'ok') => {
    const region = $('#toast-region');
    if (!region) return;
    const el = document.createElement('div');
    el.className = `toast toast-${tone}`;
    el.textContent = message;
    region.append(el);
    setTimeout(() => el.remove(), 4200);
  };

  const ROLE_LABEL = {
    athlete: 'Athlete', organisation: 'Organisation', coach_scout: 'Coach / scout', admin: 'Administrator',
  };

  const badge = (text, tone = 'gray') => `<span class="badge badge-${tone}">${esc(text)}</span>`;
  const avatar = (name, tone = '') => `<span class="avatar ${tone ? `avatar-${tone}` : ''}">${esc(initials(name))}</span>`;
  const pageHead = (eyebrow, title, subtitle, actions = '') =>
    `<div class="page-head"><div><span class="eyebrow">${eyebrow}</span><h1 class="page-title">${title}</h1><p class="page-subtitle">${subtitle}</p></div>${actions ? `<div class="page-head-actions">${actions}</div>` : ''}</div>`;

  const statusBadge = (s) => ({
    submitted: badge('Submitted', 'yellow'),
    reviewed: badge('Reviewed', 'blue'),
    shortlisted: badge('Shortlisted', 'green'),
    declined: badge('Not selected', 'red'),
    open: badge('Open', 'green'),
    closed: badge('Closed', 'gray'),
    draft: badge('Draft', 'gray'),
    pending: badge('Pending', 'yellow'),
    approved: badge('Approved', 'green'),
    rejected: badge('Rejected', 'red'),
  }[s] || badge(s, 'gray'));

  // --------------------------------------------------------------- routing
  const ROUTES = ['home', 'login', 'signup', 'consent', 'forgot', 'reset', 'dashboard', 'opportunities', 'opportunity', 'post-opportunity',
    'applicants', 'discover', 'athlete', 'profile', 'shortlist', 'admin', 'organisation'];

  function parseHash() {
    const raw = (location.hash || '#/home').replace(/^#\/?/, '');
    const [route, ...parts] = raw.split('/').filter(Boolean);
    return { route: ROUTES.includes(route) ? route : 'home', parts };
  }

  const go = (path) => { location.hash = `#/${path}`; };

  // ----------------------------------------------------------------- shell
  const NAV = {
    athlete: [
      ['dashboard', 'Overview', 'home'],
      ['opportunities', 'Opportunities', 'briefcase'],
      ['profile', 'My profile', 'user'],
    ],
    organisation: [
      ['dashboard', 'Overview', 'home'],
      ['opportunities', 'My opportunities', 'briefcase'],
      ['post-opportunity', 'Post an opportunity', 'plus'],
      ['discover', 'Discover athletes', 'search'],
      ['shortlist', 'Shortlist', 'bookmark'],
      ['organisation', 'Verification', 'shield'],
    ],
    // The coach/scout screens are kept and stay behind one switch
    // (config.features.coachScout, env FEATURE_COACH_SCOUT). With the switch off
    // the role is not offered at sign-up and none of its screens appear.
    coach_scout: [
      ['dashboard', 'Overview', 'home'],
      ['discover', 'Discover athletes', 'search'],
      ['shortlist', 'Shortlist', 'bookmark'],
    ],
    admin: [
      ['dashboard', 'Overview', 'home'],
      ['admin', 'Admin review', 'shield'],
    ],
  };

  const TITLES = {
    dashboard: 'Overview', opportunities: 'Opportunities', opportunity: 'Opportunity',
    'post-opportunity': 'Post an opportunity', applicants: 'Applicants', discover: 'Discover athletes',
    athlete: 'Athlete profile', profile: 'My profile', shortlist: 'Shortlist',
    admin: 'Admin review', organisation: 'Verification',
  };

  function sidebar(route) {
    const role = state.me?.user.role;
    // The coach/scout role is offered only while the switch is on.
    const items = (role === 'coach_scout' && !coachScoutOn()) ? [] : (NAV[role] || []);
    const name = state.me?.profile?.name || state.me?.user.name || state.me?.user.email;
    return `<aside class="sidebar">${brand('#/dashboard')}
      <div class="nav-caption">Workspace</div>
      <nav class="side-nav">${items.map(([r, label, icon]) => `
        <a href="#/${r}" class="${route === r ? 'active' : ''}"><span class="nav-icon">${svg(icon, 17)}</span>${label}</a>`).join('')}
      </nav>
      <div class="sidebar-spacer"></div>
      <div class="sidebar-foot"><div class="profile-switch">${avatar(name, state.me?.user.role === 'admin' ? 'purple' : 'orange')}
        <span class="avatar-copy"><strong>${esc(name)}</strong><span>${esc(ROLE_LABEL[state.me?.user.role] || '')}</span></span>
        <button class="icon-button" data-action="logout" aria-label="Sign out">${svg('logout', 15)}</button></div></div>
    </aside>`;
  }

  function shell(route, content) {
    const name = state.me?.profile?.name || state.me?.user.name || state.me?.user.email;
    return `<div class="app-shell">${sidebar(route)}
      <main class="app-main">
        <header class="app-topbar">
          <div class="breadcrumbs"><span>SportSphere</span>${svg('chevron', 12)}<strong>${TITLES[route] || 'Workspace'}</strong></div>
          <div class="topbar-tools"><div class="top-user">${avatar(name, state.me?.user.role === 'admin' ? 'purple' : 'dark')}
            <span class="top-user-copy"><strong>${esc(name)}</strong><small>${esc(ROLE_LABEL[state.me?.user.role] || '')}</small></span></div>
            <button class="icon-button mobile-signout" data-action="logout" aria-label="Sign out">${svg('logout', 16)}</button>
          </div>
        </header>
        <section class="page-wrap">${content}${buildStamp('build-stamp-app')}</section>
      </main>
    </div>`;
  }

  const logoMark = (size = 34) => `<svg class="logo-mark" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
    <ellipse cx="24" cy="25" rx="21" ry="8.5" transform="rotate(-22 24 25)" fill="none" stroke="#3D8BFF" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="24" cy="24" r="12.5" fill="none" stroke="#E4F2FF" stroke-width="2"/>
    <path d="M24 16.6l5 3.6-1.9 5.9h-6.2L19 20.2z" fill="#E4F2FF"/>
    <path d="M24 11.5v5.1M11.6 20.6l7.4 2.3M36.4 20.6l-7.4 2.3M17.2 34.4l2.9-6M30.8 34.4l-2.9-6" stroke="#E4F2FF" stroke-width="1.5" stroke-linecap="round" fill="none"/>
    <path d="M38.5 12.5c3.4 2.6 5.4 6.2 5.8 10" stroke="#6FB0FF" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".85"/>
  </svg>`;

  function brand(href = '#/home') {
    return `<a class="brand" href="${href}">${logoMark(34)}<span class="brand-word">Sport<em>Sphere</em></span></a>`;
  }

  // ------------------------------------------------------------ public pages
  function publicHome() {
    return `<div class="public-page">
      <header class="public-header">${brand()}
        <nav class="public-nav"><a href="#/opportunities">Opportunities</a></nav>
        <div class="public-actions"><a class="btn btn-secondary" href="#/login">Log in</a><a class="btn btn-primary" href="#/signup">Create an account ${svg('arrow', 15)}</a></div>
      </header>
      <section class="hero">
        <svg class="hero-orbit" viewBox="0 0 720 720" aria-hidden="true">
          <ellipse cx="360" cy="360" rx="330" ry="120" transform="rotate(-22 360 360)" stroke-width="1.4"/>
          <ellipse cx="360" cy="360" rx="270" ry="96" transform="rotate(-22 360 360)" stroke-width="1.2"/>
          <circle cx="360" cy="360" r="200" stroke-width="1.2"/>
          <circle cx="360" cy="360" r="120" stroke-width="1"/>
        </svg>
        <div class="hero-inner"><div>
        <span class="eyebrow">The next chapter starts here</span>
        <h1>Talent deserves<br>to be <span class="accent">seen.</span></h1>
        <p>SportSphere connects athletes with the clubs, academies and sponsors looking for their next signing. Every organisation is verified before it can post, and athletes apply once with a profile that shows their game.</p>
        <div class="hero-actions"><a class="btn btn-primary" href="#/signup">Build your athlete profile ${svg('arrow', 15)}</a><a class="btn btn-secondary" href="#/login">I already have an account</a></div>
        <div class="hero-proof"><div class="proof-dots"><span></span><span></span><span></span><span></span></div><span>Every organisation is verified before it can post</span></div>
      </div></div></section>
      <section class="public-section">
        <span class="eyebrow">Built around the game</span>
        <h2>One loop, done properly.</h2>
        <p class="section-intro">A verified club publishes an opportunity. An athlete finds it and applies once. The club reviews applicants and shortlists the one they want.</p>
        <div class="role-grid">
          <div class="role-card"><span class="role-symbol">${svg('user', 19)}</span><h3>Athletes</h3><p>Build a profile with your season statistics, then apply to opportunities that fit.</p></div>
          <div class="role-card"><span class="role-symbol">${svg('briefcase', 19)}</span><h3>Clubs, academies and sponsors</h3><p>Once verified, publish trials, contracts, camps and partnerships, and review every applicant.</p></div>
          <div class="role-card"><span class="role-symbol">${svg('shield', 19)}</span><h3>Administrators</h3><p>Verify each organisation, review reports, suspend an account when it is needed and complete deletion requests. Every decision is logged.</p></div>
        </div>
      </section>
      <footer class="public-footer">
        <span>SportSphere · every organisation is verified before it can post</span>
        ${buildStamp()}
      </footer>
    </div>`;
  }

  function authPage(mode) {
    const isLogin = mode === 'login';
    return `<div class="auth-page"><div class="auth-card">
      ${brand()}
      <h1>${isLogin ? 'Welcome back' : 'Create your account'}</h1>
      <p class="muted">${isLogin ? 'Sign in to your SportSphere workspace.' : 'Choose the account type that matches what you do.'}</p>
      <form data-form="${isLogin ? 'login' : 'signup'}" class="stack">
        ${isLogin ? '' : `<div class="field"><label for="s-role">Account type</label>
          <select class="select" id="s-role" name="role">
            <option value="athlete">Athlete</option>
            <option value="organisation">Club or sponsor</option>
            ${coachScoutOn() ? '<option value="coach_scout">Coach or scout</option>' : ''}
          </select></div>`}
        <div class="field"><label for="s-email">Email</label><input class="input" id="s-email" name="email" type="email" required autocomplete="email"></div>
        <div class="field"><label for="s-password">Password</label><input class="input" id="s-password" name="password" type="password" required autocomplete="${isLogin ? 'current-password' : 'new-password'}">
          ${isLogin ? '' : '<small>At least 8 characters.</small>'}</div>
        ${isLogin ? '' : `
          <div class="field"><label for="s-name">Full name</label><input class="input" id="s-name" name="displayName"></div>
          <div class="field" data-role-field="organisation" hidden><label for="s-org">Organisation name</label><input class="input" id="s-org" name="orgName"></div>
          <div class="field" data-role-field="organisation" hidden><label for="s-orgtype">Organisation type</label>
            <select class="select" id="s-orgtype" name="orgType"><option value="club">Club</option><option value="sponsor">Sponsor</option></select></div>
          <div class="field" data-role-field="athlete" hidden><label for="s-dob">Date of birth</label><input class="input" id="s-dob" name="dateOfBirth" type="date"></div>
          <div class="field" data-role-field="athlete" hidden><label for="s-guardian">Guardian email (required under 18)</label><input class="input" id="s-guardian" name="guardianEmail" type="email"><small>An athlete under 18 needs a guardian email before the account can apply.</small></div>
          <div class="field" data-role-field="athlete coach_scout" hidden><label for="s-position">Position</label><input class="input" id="s-position" name="position" placeholder="e.g. Right winger"></div>
          <div class="field" data-role-field="athlete coach_scout organisation" hidden><label for="s-city">City</label><input class="input" id="s-city" name="city"></div>`}
        <div class="form-error" data-form-error hidden></div>
        <button class="btn btn-primary" type="submit">${isLogin ? 'Sign in' : 'Create account'} ${svg('arrow', 14)}</button>
      </form>
      ${!isLogin && !coachScoutOn() ? '<p class="muted" style="font-size:11px;margin-top:10px">Coach and scout accounts are post-MVP and are not offered here.</p>' : ''}
      <p class="muted auth-alt">${isLogin ? `New here? <a class="text-link" href="#/signup">Create an account</a> · <a class="text-link" href="#/forgot">Forgot your password?</a>` : `Already registered? <a class="text-link" href="#/login">Log in</a>`}</p>
    </div></div>`;
  }

  // ------------------------------------------------------------- dashboard
  async function dashboard() {
    const role = state.me.user.role;
    const name = (state.me.profile?.name || state.me.user.name || '').split(' ')[0];

    if (role === 'athlete') {
      const [apps, opps] = await Promise.all([api('/api/applications/mine'), api('/api/opportunities')]);
      const shortlisted = apps.filter((a) => a.status === 'shortlisted').length;
      const stats = await api('/api/me/stats');
      return `${pageHead('Your workspace', `Good to see you, ${esc(name)}.`, 'Your applications, the opportunities closing soon, and what your profile says about you.',
        `<a class="btn btn-primary" href="#/opportunities">${svg('search', 15)} Find opportunities</a>`)}
        <div class="metric-grid">
          <div class="card metric-card"><div class="metric-label">Applications sent</div><div class="metric-value">${apps.length}</div><div class="metric-foot">One per opportunity, by rule</div></div>
          <div class="card metric-card"><div class="metric-label">Shortlisted</div><div class="metric-value">${shortlisted}</div><div class="metric-foot">Organisations that kept your profile</div></div>
          <div class="card metric-card"><div class="metric-label">Open opportunities</div><div class="metric-value">${opps.length}</div><div class="metric-foot">Visible to you right now</div></div>
          <div class="card metric-card"><div class="metric-label">Seasons on record</div><div class="metric-value">${stats.length}</div><div class="metric-foot">Shown to organisations reviewing you</div></div>
        </div>
        <div class="content-grid" style="margin-top:19px">
          <div class="stack">
            <section class="card"><div class="panel-head"><h3>Your applications</h3><a class="text-link" href="#/opportunities">Browse more</a></div>
              <div class="panel-body">${apps.length ? apps.map((a) => `<div class="application-row"><span class="org-mark">${esc(initials(a.org))}</span>
                <span class="grow"><strong>${esc(a.title)}</strong><span>${esc(a.org)} · applied ${niceDate(a.createdAt)}</span></span>${statusBadge(a.status)}</div>`).join('')
                : '<p class="muted" style="font-size:12px;margin:0">You have not applied to an opportunity yet.</p>'}</div></section>
            <section class="card"><div class="panel-head"><h3>Closing soon</h3><a class="text-link" href="#/opportunities">View all</a></div>
              <div class="panel-body"><div class="stack">${opps.slice(0, 3).map((o) => `<div class="application-row"><span class="org-mark">${esc(initials(o.org))}</span>
                <span class="grow"><strong>${esc(o.title)}</strong><span>${esc(o.org)} · ${esc(o.location)}</span></span>${badge(`${daysLeft(o.deadline)} days left`, 'orange')}</div>`).join('') || '<p class="muted" style="font-size:12px;margin:0">Nothing open right now.</p>'}</div></div></section>
          </div>
          <aside class="stack">
            <section class="card"><div class="panel-head"><h3>Profile visibility</h3>${badge(state.me.user.visibility === 'public' ? 'Public' : state.me.user.visibility === 'private' ? 'Private' : 'Organisations', 'gray')}</div>
              <div class="panel-body"><p class="muted" style="font-size:12px;margin:0">Who can find your profile is your choice, and it is enforced in the database.</p>
              <a class="btn btn-secondary" style="width:100%;margin-top:12px" href="#/profile">Edit profile ${svg('arrow', 14)}</a></div></section>
            <section class="card card-pad"><h3 style="font-size:14px;margin:0 0 6px">How applying works</h3>
              <p class="muted" style="font-size:11px;margin:0">One application per opportunity. The database refuses a second one, so no duplicate ever reaches an organisation.</p></section>
          </aside>
        </div>`;
    }

    if (role === 'organisation') {
      const [opps, org, shortlist] = await Promise.all([
        api('/api/opportunities?mine=1'), api('/api/organisation'), api('/api/shortlist')]);
      const counts = await Promise.all(opps.map((o) => api(`/api/opportunities/${o.id}/applications`).catch(() => [])));
      const applicants = counts.reduce((n, list) => n + list.length, 0);
      const verified = org.profile.verified;
      const orgName = (state.me.profile?.name || '').trim();
      const latestRequest = org.requests[0];
      const verificationState = verified ? 'Verified'
        : latestRequest ? (latestRequest.status === 'pending' ? 'Pending' : latestRequest.status === 'rejected' ? 'Rejected' : 'Submitted')
        : 'Not requested';
      const verificationNote = verified ? `Since ${niceDate(org.profile.verified_at)}`
        : latestRequest ? (latestRequest.status === 'pending' ? 'Waiting for an administrator'
          : latestRequest.status === 'rejected' ? 'You can submit again' : 'Reviewed by an administrator')
        : 'Nothing submitted yet';
      return `${pageHead('Your workspace', orgName ? `Welcome back, ${esc(orgName)}.` : 'Welcome back.', 'Your live opportunities, the applicants waiting for a decision, and your verification state.',
        verified ? `<a class="btn btn-primary" href="#/post-opportunity">${svg('plus', 15)} Post an opportunity</a>` : `<a class="btn btn-primary" href="#/organisation">${svg('shield', 15)} Get verified</a>`)}
        ${verified ? '' : `<section class="card card-pad" style="margin-bottom:18px"><div class="panel-head" style="padding:0"><h3>Verification needed before you can post</h3>${latestRequest ? statusBadge(latestRequest.status) : badge('Not requested', 'gray')}</div>
          <p class="muted" style="font-size:12px;margin:8px 0 12px">Only a verified organisation can publish an opportunity. That rule is enforced by the database, not the screen.</p>
          <a class="btn btn-secondary" href="#/organisation">Open verification</a></section>`}
        <div class="metric-grid">
          <div class="card metric-card"><div class="metric-label">Live opportunities</div><div class="metric-value">${opps.filter((o) => o.status === 'open').length}</div><div class="metric-foot">Visible to athletes</div></div>
          <div class="card metric-card"><div class="metric-label">Applicants</div><div class="metric-value">${applicants}</div><div class="metric-foot">Across all your opportunities</div></div>
          <div class="card metric-card"><div class="metric-label">Shortlisted</div><div class="metric-value">${shortlist.length}</div><div class="metric-foot">Players you saved</div></div>
          <div class="card metric-card"><div class="metric-label">Verification</div><div class="metric-value" style="font-size:22px">${verificationState}</div><div class="metric-foot">${verificationNote}</div></div>
        </div>
        <section class="card" style="margin-top:19px"><div class="panel-head"><h3>Your opportunities</h3><a class="text-link" href="#/opportunities">Manage all</a></div>
          <div class="panel-body"><div class="stack">${opps.length ? opps.map((o, i) => `<div class="application-row"><span class="org-mark">${esc(initials(o.org))}</span>
            <span class="grow"><strong>${esc(o.title)}</strong><span>${esc(o.category)} · ${esc(o.location)} · closes ${niceDate(o.deadline)}</span></span>
            ${badge(`${counts[i].length} applicant${counts[i].length === 1 ? '' : 's'}`, 'blue')}
            <a class="btn btn-secondary btn-small" href="#/applicants/${o.id}">Review</a></div>`).join('') : '<p class="muted" style="font-size:12px;margin:0">No opportunities yet.</p>'}</div></div></section>`;
    }

    if (role === 'coach_scout') {
      const [shortlist, athletes] = await Promise.all([api('/api/shortlist'), api('/api/athletes')]);
      return `${pageHead('Your workspace', `Good to see you, ${esc(name)}.`, 'The players you are watching and everyone you can currently see.',
        `<a class="btn btn-primary" href="#/discover">${svg('search', 15)} Discover athletes</a>`)}
        <div class="metric-grid">
          <div class="card metric-card"><div class="metric-label">Athletes you can see</div><div class="metric-value">${athletes.length}</div><div class="metric-foot">Private profiles are excluded by the database</div></div>
          <div class="card metric-card"><div class="metric-label">On your shortlist</div><div class="metric-value">${shortlist.length}</div><div class="metric-foot">Saved players</div></div>
          <div class="card metric-card"><div class="metric-label">Your access</div><div class="metric-value" style="font-size:20px">Browse + shortlist</div><div class="metric-foot">Coaches and scouts cannot post, apply or verify</div></div>
        </div>
        <section class="card" style="margin-top:19px"><div class="panel-head"><h3>Recently added athletes</h3><a class="text-link" href="#/discover">See all</a></div>
          <div class="panel-body"><div class="card-grid">${athletes.slice(0, 3).map(athleteCard).join('') || '<p class="muted">No athletes visible yet.</p>'}</div></div></section>`;
    }

    const [queue, audit, guardians] = await Promise.all([
      api('/api/admin/verifications'), api('/api/admin/audit'), api('/api/admin/guardians')]);
    return `${pageHead('Trust and safety', 'Keep the community credible.', 'Verification decisions, guardian consent and the audit trail behind every admin action.',
      `<span class="badge badge-green">Admin workspace</span>`)}
      <div class="admin-kpis">
        <div class="card admin-kpi"><strong>${queue.filter((v) => v.status === 'pending').length}</strong><span>Verification requests waiting</span></div>
        <div class="card admin-kpi"><strong>${guardians.length}</strong><span>Guardian consents to confirm</span></div>
        <div class="card admin-kpi"><strong>${audit.length}</strong><span>Audited decisions</span></div>
      </div>
      <section class="card" style="margin-top:18px"><div class="panel-head"><h3>Waiting for a decision</h3><a class="text-link" href="#/admin">Open the queue</a></div>
        <div class="panel-body"><div class="stack">${queue.filter((v) => v.status === 'pending').slice(0, 3).map((v) => `<div class="application-row">
          <span class="org-mark">${esc(initials(v.orgName))}</span><span class="grow"><strong>${esc(v.orgName)}</strong><span>${esc(v.orgType)} · ${esc(v.city || '')} · submitted ${niceDate(v.createdAt)}</span></span>
          ${statusBadge('pending')}</div>`).join('') || '<p class="muted" style="font-size:12px;margin:0">The queue is empty.</p>'}</div></div></section>`;
  }

  // --------------------------------------------------------- opportunities
  const CATEGORIES = ['all', 'trial', 'contract', 'camp', 'sponsorship'];
  const catLabel = (c) => (c === 'all' ? 'All' : c.charAt(0).toUpperCase() + c.slice(1));

  function opportunityCard(o, { manage = false } = {}) {
    const closed = o.status !== 'open' || daysLeft(o.deadline) < 0;
    return `<article class="card opportunity-card">
      <div class="opportunity-card-top"><span class="org-mark">${esc(initials(o.org))}</span>
        <div class="grow"><h3>${esc(o.title)}</h3><p>${esc(o.org)} · ${esc(o.location)}</p></div>
        ${o.orgVerified ? badge('Verified', 'green') : badge('Unverified', 'yellow')}</div>
      <p>${esc((o.description || '').slice(0, 180))}${(o.description || '').length > 180 ? '…' : ''}</p>
      <div class="opportunity-tags">${badge(catLabel(o.category), 'blue')}${badge(o.sport, 'gray')}${badge(`Ages ${o.minAge}–${o.maxAge}`, 'gray')}${o.eligibility ? badge(o.eligibility, 'gray') : ''}</div>
      <div class="opportunity-foot"><small>${svg('calendar', 13)} ${closed ? 'Closed' : `Apply by ${niceDate(o.deadline)}`}</small>
        ${manage ? `<a class="btn btn-secondary btn-small" href="#/applicants/${o.id}">Applicants</a>`
          : o.applied ? badge('Applied', 'green')
          : `<a class="btn btn-primary btn-small" href="#/opportunity/${o.id}">View and apply ${svg('arrow', 13)}</a>`}</div>
    </article>`;
  }

  async function opportunities() {
    const role = state.me.user.role;
    const manage = role === 'organisation';
    const filter = state.data?.filter || { category: 'all', q: '', sport: 'all', location: '', minAge: '', maxAge: '' };
    const qs = new URLSearchParams();
    if (filter.category !== 'all') qs.set('category', filter.category);
    if (filter.q) qs.set('q', filter.q);
    if (filter.sport && filter.sport !== 'all') qs.set('sport', filter.sport);
    if (filter.location) qs.set('location', filter.location);
    if (filter.minAge) qs.set('minAge', filter.minAge);
    if (filter.maxAge) qs.set('maxAge', filter.maxAge);
    if (manage) qs.set('mine', '1');
    const list = await api(`/api/opportunities?${qs}`);
    const apps = role === 'athlete' ? await api('/api/applications/mine') : [];

    return `${pageHead(manage ? 'Your recruitment' : 'The next step',
      manage ? 'Your opportunities.' : 'Opportunities worth showing up for.',
      manage ? 'Every opportunity you have posted, open or closed, with its applicants one click away.'
             : 'Trials, contracts, camps and partnerships from verified organisations.',
      manage ? `<a class="btn btn-primary" href="#/post-opportunity">${svg('plus', 15)} Post an opportunity</a>` : '')}
      <div class="section-heading"><div><h2>${manage ? 'Your posts' : 'Explore opportunities'}</h2>
        <p>${list.length} ${list.length === 1 ? 'opportunity' : 'opportunities'}</p></div>
        <div class="tabs">${CATEGORIES.map((c) => `<button class="tab ${filter.category === c ? 'active' : ''}" data-filter-category="${c}">${catLabel(c)}</button>`).join('')}</div></div>
      <div class="filter-bar">
        <input class="input" data-filter-query placeholder="Search title or description" value="${esc(filter.q)}">
        <select class="select" data-filter-field="sport">
          <option value="all">Any sport</option>
          ${['Football', 'Basketball', 'Handball', 'Any sport'].map((sp) => `<option value="${sp}" ${filter.sport === sp ? 'selected' : ''}>${sp}</option>`).join('')}
        </select>
        <input class="input" data-filter-field="location" placeholder="Any location" value="${esc(filter.location || '')}">
        <input class="input" data-filter-field="minAge" type="number" min="10" max="60" placeholder="Age from" value="${esc(filter.minAge || '')}">
        <input class="input" data-filter-field="maxAge" type="number" min="10" max="60" placeholder="Age to" value="${esc(filter.maxAge || '')}">
        <button class="btn btn-secondary" data-action="clear-opportunity-filters">Clear</button>
      </div>
      ${list.length ? `<div class="card-grid">${list.map((o) => opportunityCard(o, { manage })).join('')}</div>`
        : `<div class="card empty-state"><span class="empty-icon">${svg('briefcase', 22)}</span><h3>Nothing here yet</h3>
           <p>${manage ? 'Post your first opportunity to start receiving applications.' : 'Try another category or clear the search.'}</p></div>`}
      ${role === 'athlete' ? `<section class="card" style="margin-top:19px"><div class="panel-head"><h3>Your applications</h3>
        <span class="muted" style="font-size:11px">${apps.length} sent</span></div>
        <div class="panel-body">${apps.length ? apps.map((a) => `<div class="application-row"><span class="org-mark">${esc(initials(a.org))}</span>
          <span class="grow"><strong>${esc(a.title)}</strong><span>${esc(a.org)} · submitted ${niceDate(a.createdAt)}</span></span>${statusBadge(a.status)}</div>`).join('')
          : '<p class="muted" style="font-size:12px;margin:0">You have not applied to an opportunity yet.</p>'}</div></section>` : ''}`;
  }

  async function opportunityDetail(id) {
    const o = await api(`/api/opportunities/${id}`);
    const role = state.me.user.role;
    const isOwner = o.orgUserId === state.me.user.userId;
    const closed = o.status !== 'open' || daysLeft(o.deadline) < 0;
    return `${pageHead(catLabel(o.category), esc(o.title), `${esc(o.org)} · ${esc(o.location)}`,
      `<a class="btn btn-secondary" href="#/opportunities">Back to opportunities</a>`)}
      <div class="content-grid">
        <div class="stack">
          <section class="card card-pad"><div class="panel-head" style="padding:0"><h3>About this opportunity</h3>${statusBadge(o.status)}</div>
            <p class="body-copy">${esc(o.description)}</p>
            <div class="opportunity-tags" style="margin-top:14px">${badge(catLabel(o.category), 'blue')}${badge(o.sport, 'gray')}${badge(`Ages ${o.minAge}–${o.maxAge}`, 'gray')}${o.eligibility ? badge(o.eligibility, 'gray') : ''}</div>
          </section>
          ${role === 'athlete' ? `<section class="card card-pad"><h3 style="font-size:15px;margin:0 0 10px">Apply with your profile</h3>
            ${o.applied ? `<p class="muted" style="font-size:12px;margin:0">You have already applied to this opportunity. One application per opportunity is a database rule, so a second one is refused.</p>`
            : closed ? `<p class="muted" style="font-size:12px;margin:0">Applications are closed.</p>`
            : `<form data-form="apply" data-id="${o.id}" class="stack">
                 <div class="field"><label for="apply-message">Message to the organisation (optional)</label>
                 <textarea class="textarea" id="apply-message" name="message" maxlength="1000" placeholder="Say why you fit, and when you are available."></textarea></div>
                 <div class="form-error" data-form-error hidden></div>
                 <button class="btn btn-primary" type="submit">Submit application ${svg('arrow', 14)}</button></form>`}
            </section>` : ''}
        </div>
        <aside class="stack">
          <section class="card"><div class="panel-head"><h3>The organisation</h3></div><div class="panel-body">
            <div class="application-row" style="border:0;padding:0"><span class="org-mark">${esc(initials(o.org))}</span>
              <span class="grow"><strong>${esc(o.org)}</strong><span>${esc(o.orgType)} · ${esc(o.orgCity || o.location)}</span></span>
              ${o.orgVerified ? badge('Verified', 'green') : badge('Unverified', 'yellow')}</div>
            ${o.orgAbout ? `<p class="muted" style="font-size:12px;margin:12px 0 0">${esc(o.orgAbout)}</p>` : ''}</div></section>
          <section class="card"><div class="panel-head"><h3>Key facts</h3></div><div class="panel-body">
            ${[['Deadline', niceDate(o.deadline)], ['Age range', `${o.minAge} to ${o.maxAge}`], ['Location', o.location], ['Posted', niceDate(o.createdAt)]]
              .map(([k, v]) => `<div class="application-row" style="border:0;padding:7px 0"><span class="grow"><strong>${k}</strong><span>${esc(v)}</span></span></div>`).join('')}
            </div></section>
          ${isOwner ? `<section class="card card-pad"><h3 style="font-size:14px;margin:0 0 8px">Manage</h3>
            <a class="btn btn-secondary" style="width:100%" href="#/applicants/${o.id}">Review applicants</a>
            <a class="btn btn-secondary" style="width:100%;margin-top:8px" href="#/post-opportunity/${o.id}">Edit this opportunity</a>
            <button class="btn ${o.status === 'open' ? 'btn-danger' : 'btn-secondary'}" style="width:100%;margin-top:8px" data-action="toggle-status" data-id="${o.id}" data-status="${o.status === 'open' ? 'closed' : 'open'}">
              ${o.status === 'open' ? 'Close this opportunity' : 'Reopen'}</button></section>` : ''}
        </aside>
      </div>`;
  }

  async function postOpportunity(editId) {
    const org = await api('/api/organisation');
    const editing = editId ? await api(`/api/opportunities/${editId}`) : null;
    if (editing && editing.orgUserId !== state.me.user.userId) {
      return `${pageHead('For clubs and organisations', 'Not your opportunity.', 'Only the organisation that posted an opportunity can edit it. That rule lives in the database.', `<a class="btn btn-secondary" href="#/opportunities">Back to my opportunities</a>`)}`;
    }
    if (!org.profile.verified) {
      return `${pageHead('For clubs and organisations', 'Verification comes first.', 'Only a verified organisation can publish an opportunity. That rule lives in the database, so no screen can get around it.',
        `<a class="btn btn-secondary" href="#/organisation">Open verification</a>`)}
        <div class="card empty-state"><span class="empty-icon">${svg('shield', 22)}</span><h3>Your organisation is not verified yet</h3>
        <p>${org.requests.length ? `Your request from ${niceDate(org.requests[0].created_at)} is ${esc(org.requests[0].status)}.` : 'Send your registration documents to the SportSphere team to be reviewed.'}</p>
        <a class="btn btn-primary" href="#/organisation">Go to verification</a></div>`;
    }
    return `${pageHead('For clubs and organisations', editing ? 'Edit this opportunity.' : 'Put an opportunity on the map.',
      editing ? 'Changes are saved to the same posting. Closing it keeps it visible to the applicants who already applied.' : 'Share a clear brief so athletes know whether it is the right fit.',
      `<a class="btn btn-secondary" href="#/opportunities">My opportunities</a>`)}
      <form data-form="opportunity" data-id="${editing ? editing.id : ''}" class="stack"><section class="card card-pad">
        <div class="section-heading"><div><h2>Opportunity details</h2><p>Start with the information athletes need to decide.</p></div></div>
        <div class="form-grid">
          <div class="field full"><label for="o-title">Opportunity title</label><input class="input" id="o-title" name="title" required placeholder="e.g. U19 goalkeeper trial" value="${editing ? esc(editing.title) : ''}"></div>
          <div class="field"><label for="o-category">Opportunity type</label><select class="select" id="o-category" name="category"><option value="trial">Trial</option><option value="contract">Contract</option><option value="camp">Camp</option><option value="sponsorship">Sponsorship</option></select></div>
          <div class="field"><label for="o-sport">Sport</label><select class="select" id="o-sport" name="sport"><option>Football</option><option>Basketball</option><option>Handball</option><option>Any sport</option></select></div>
          <div class="field"><label for="o-location">Location</label><input class="input" id="o-location" name="location" required placeholder="City or Egypt-wide" value="${editing ? esc(editing.location) : ''}"></div>
          <div class="field"><label for="o-eligibility">Positions / eligibility</label><input class="input" id="o-eligibility" name="eligibility" placeholder="e.g. Winger, Striker" value="${editing ? esc(editing.eligibility || '') : ''}"></div>
          <div class="field"><label for="o-min">Minimum age</label><input class="input" id="o-min" name="minAge" type="number" min="10" max="60" value="${editing ? editing.minAge : 16}"></div>
          <div class="field"><label for="o-max">Maximum age</label><input class="input" id="o-max" name="maxAge" type="number" min="10" max="60" value="${editing ? editing.maxAge : 21}"></div>
          <div class="field"><label for="o-deadline">Application deadline</label><input class="input" id="o-deadline" name="deadline" type="date" required value="${editing ? String(editing.deadline).slice(0, 10) : ''}"></div>
          <div class="field full"><label for="o-description">Description</label><textarea class="textarea" id="o-description" name="description" placeholder="Explain what the opportunity involves, who should apply and what to prepare.">${editing ? esc(editing.description || '') : ''}</textarea></div>
        </div>
        <div class="form-error" data-form-error hidden></div>
        <div class="form-actions">${editing ? `<button class="btn btn-danger" type="button" data-action="toggle-status" data-id="${editing.id}" data-status="${editing.status === 'open' ? 'closed' : 'open'}">${editing.status === 'open' ? 'Close this opportunity' : 'Reopen'}</button>` : `<button class="btn btn-secondary" type="button" data-action="save-draft">Save as draft</button>`}
          <button class="btn btn-primary" type="submit">${editing ? 'Save changes' : 'Publish opportunity'} ${svg('arrow', 14)}</button></div>
      </section></form>`;
  }

  async function applicants(id) {
    const [o, list] = await Promise.all([api(`/api/opportunities/${id}`), api(`/api/opportunities/${id}/applications`)]);
    return `${pageHead('Applicants', esc(o.title), `${esc(o.org)} · closes ${niceDate(o.deadline)} · ${list.length} applicant${list.length === 1 ? '' : 's'}`,
      `<a class="btn btn-secondary" href="#/opportunities">Back to my opportunities</a>`)}
      ${list.length ? `<section class="card"><div class="table-wrap"><table>
        <thead><tr><th>Athlete</th><th>Position</th><th>Age</th><th>Latest season</th><th>Status</th><th></th></tr></thead>
        <tbody>${list.map((a) => `<tr>
          <td><div class="avatar-row">${avatar(a.athlete.name, 'orange')}<span class="avatar-copy"><strong>${esc(a.athlete.name)}</strong><span>${esc(a.athlete.city || '')}</span></span></div></td>
          <td>${esc(a.athlete.position || '-')}</td><td>${a.athlete.age ?? '-'}</td>
          <td>${a.athlete.stats ? `${a.athlete.stats.matches} matches · ${a.athlete.stats.goals} goals · ${a.athlete.stats.assists} assists` : '-'}</td>
          <td>${statusBadge(a.status)}</td>
          <td><div style="display:flex;gap:6px;justify-content:flex-end">
            <a class="btn btn-quiet btn-small" href="#/athlete/${a.athlete.userId}">Open profile</a>
            ${a.status !== 'shortlisted' ? `<button class="btn btn-secondary btn-small" data-action="application-status" data-id="${a.id}" data-status="shortlisted">Shortlist</button>`
              : `<button class="btn btn-quiet btn-small" data-action="application-status" data-id="${a.id}" data-status="reviewed">Remove from shortlist</button>`}
            ${a.status !== 'declined' ? `<button class="btn btn-quiet btn-small" data-action="application-status" data-id="${a.id}" data-status="declined">Decline</button>` : ''}
          </div></td></tr>`).join('')}</tbody></table></div></section>`
        : `<div class="card empty-state"><span class="empty-icon">${svg('users', 22)}</span><h3>No applications yet</h3><p>Applications to this opportunity will appear here.</p></div>`}`;
  }

  // ---------------------------------------------------------------- athletes
  function athleteCard(a) {
    const saved = Boolean(a.shortlisted);
    return `<article class="card athlete-card">
      <div class="athlete-card-head">${avatar(a.name, 'orange')}<div class="grow"><h3>${esc(a.name)}</h3>
        <div class="card-meta">${esc(a.position || 'Player')} · ${a.age ?? '-'} · ${esc(a.city || '')}</div></div>
        ${a.visibility === 'public' ? badge('Public', 'green') : badge('Organisations', 'gray')}</div>
      <div class="card-club">${esc(a.sport || '')}${a.skillLevel ? ` · ${esc(a.skillLevel)}` : ''}</div>
      <p class="muted" style="font-size:12px;margin:10px 0 0">${esc((a.bio || '').slice(0, 110))}${(a.bio || '').length > 110 ? '…' : ''}</p>
      <div class="athlete-card-actions">
        <a class="text-link" href="#/athlete/${a.userId}">View profile ${svg('arrow', 13)}</a>
        ${['organisation', 'coach_scout'].includes(state.me.user.role)
          ? `<button class="btn ${saved ? 'btn-secondary' : 'btn-quiet'} btn-small" data-action="shortlist" data-id="${a.userId}">${saved ? `${svg('check', 13)} Saved` : `${svg('plus', 13)} Shortlist`}</button>` : ''}
      </div></article>`;
  }

  async function discover() {
    const filter = state.data?.filter || { q: '', sport: 'all', city: '' };
    const qs = new URLSearchParams();
    if (filter.q) qs.set('q', filter.q);
    if (filter.sport !== 'all') qs.set('sport', filter.sport);
    if (filter.city) qs.set('city', filter.city);
    const list = await api(`/api/athletes?${qs}`);
    const saved = new Set((await api('/api/shortlist')).map((a) => a.userId));
    return `${pageHead('Talent discovery', 'Find your next standout.', 'Search athlete profiles and keep the players worth watching close.',
      `<button class="btn btn-secondary" data-action="clear-athlete-filters">${svg('filter', 14)} Reset filters</button>`)}
      <div class="filter-layout"><aside class="card filter-card">
        <div class="filter-title"><strong>Refine your search</strong>${badge(`${list.length} results`, 'gray')}</div>
        <div class="filter-group"><label class="group-label" for="d-query">Search</label>
          <input class="input" id="d-query" data-athlete-filter="q" value="${esc(filter.q)}" placeholder="Name, position or city"></div>
        <div class="filter-group"><label class="group-label" for="d-sport">Sport</label>
          <select class="select" id="d-sport" data-athlete-filter="sport">
            <option value="all" ${filter.sport === 'all' ? 'selected' : ''}>All sports</option>
            <option value="Football" ${filter.sport === 'Football' ? 'selected' : ''}>Football</option>
            <option value="Basketball" ${filter.sport === 'Basketball' ? 'selected' : ''}>Basketball</option>
            <option value="Handball" ${filter.sport === 'Handball' ? 'selected' : ''}>Handball</option></select></div>
        <div class="filter-group"><label class="group-label" for="d-city">City</label>
          <input class="input" id="d-city" data-athlete-filter="city" value="${esc(filter.city)}" placeholder="Any city"></div>
      </aside>
      <div><div class="section-heading"><div><h2>${list.length} athletes</h2><p>Profiles your role is allowed to see</p></div></div>
      ${list.length ? `<div class="card-grid">${list.map((a) => athleteCard({ ...a, shortlisted: saved.has(a.userId) })).join('')}</div>`
        : `<div class="card empty-state"><span class="empty-icon">${svg('search', 22)}</span><h3>No athletes match these filters</h3><p>Try widening the search.</p></div>`}</div></div>`;
  }

  async function athleteProfile(id) {
    const a = await api(`/api/athletes/${id}`);
    const canSave = ['organisation', 'coach_scout'].includes(state.me.user.role);
    const mine = a.userId === state.me.user.userId;
    return `${pageHead('Athlete profile', 'A closer look at the player.', 'Performance, experience and availability in one place.',
      mine ? `<a class="btn btn-secondary" href="#/profile">${svg('edit', 15)} Edit my profile</a>` : '')}
      <section class="profile-hero"><div class="profile-hero-content">${avatar(a.name, 'orange')}
        <div class="grow"><h2>${esc(a.name)} ${badge(a.visibility === 'public' ? 'Public profile' : 'Visible to organisations', 'gray')}</h2>
          <div class="profile-meta">${esc(a.position || 'Player')} · ${a.age ?? '-'} years · ${esc(a.city || '')} · ${esc(a.sport || '')}</div>
          <div>${a.skillLevel ? badge(a.skillLevel, 'orange') : ''}</div></div>
        ${canSave ? `<div class="profile-action"><button class="btn ${a.shortlisted ? 'btn-secondary' : 'btn-primary'} btn-small" data-action="shortlist" data-id="${a.userId}">
          ${a.shortlisted ? `${svg('check', 13)} Shortlisted` : `${svg('plus', 13)} Add to shortlist`}</button></div>` : ''}</div></section>
      <div class="content-grid" style="margin-top:18px"><div class="stack">
        <section class="card"><div class="panel-head"><h3>About ${esc((a.name || '').split(' ')[0])}</h3></div>
          <div class="panel-body"><p class="body-copy">${esc(a.bio || 'No description yet.')}</p></div></section>
        <section class="card"><div class="panel-head"><h3>Season statistics</h3><span class="muted" style="font-size:11px">Competitive matches</span></div>
          <div class="table-wrap"><table><thead><tr><th>Season</th><th>Matches</th><th>Goals</th><th>Assists</th><th>Minutes</th></tr></thead>
          <tbody>${a.stats.length ? a.stats.map((s) => `<tr><td><strong>${esc(s.season)}</strong></td><td>${s.matches}</td><td>${s.goals}</td><td>${s.assists}</td><td>${s.minutes}</td></tr>`).join('')
            : '<tr><td colspan="5" class="muted">No season statistics recorded yet.</td></tr>'}</tbody></table></div></section>
      </div><aside class="stack">
        <section class="card"><div class="panel-head"><h3>At a glance</h3></div><div class="panel-body">
          ${[['Sport', a.sport], ['Position', a.position], ['Age', a.age], ['City', a.city]]
            .map(([k, v]) => `<div class="application-row" style="border:0;padding:7px 0"><span class="grow"><strong>${k}</strong><span>${esc(v ?? '-')}</span></span></div>`).join('')}
          </div></section>
        ${mine ? '' : `<section class="card card-pad"><h3 style="font-size:var(--fs-lg);margin:0 0 6px">Something not right?</h3>
          <p class="muted" style="font-size:var(--fs-xs);margin:0 0 12px">Reports go to the trust and safety queue, separate from organisation verification.</p>
          <button class="btn btn-secondary btn-small" data-action="report" data-type="athlete" data-id="${a.userId}">${svg('flag', 13)} Report this profile</button></section>`}
        <section class="card card-pad"><h3 style="font-size:14px;margin:0 0 6px">Privacy</h3>
          <p class="muted" style="font-size:11px;margin:0">This athlete controls who can see this profile. A private profile is invisible to everyone except the athlete and administrators, enforced by row level security.</p></section>
      </aside></div>`;
  }

  async function myProfile() {
    const me = state.me;
    if (me.user.role !== 'athlete') {
      return `${pageHead('Your details', 'Your organisation.', 'These details appear on every opportunity you post.',
        `<a class="btn btn-secondary" href="#/organisation">Verification</a>`)}
        <form data-form="org-profile" class="stack"><section class="card card-pad"><div class="form-grid">
          <div class="field"><label for="p-name">Organisation name</label><input class="input" id="p-name" name="name" value="${esc(me.profile?.name || '')}" required></div>
          <div class="field"><label for="p-sport">Sport focus</label><input class="input" id="p-sport" name="sportFocus" value="${esc(me.profile?.sport || '')}"></div>
          <div class="field"><label for="p-city">City</label><input class="input" id="p-city" name="city" value="${esc(me.profile?.city || '')}"></div>
          <div class="field full"><label for="p-about">About</label><textarea class="textarea" id="p-about" name="about">${esc(me.profile?.bio || '')}</textarea></div>
        </div><div class="form-actions"><button class="btn btn-primary" type="submit">Save ${svg('arrow', 14)}</button></div></section></form>`;
    }
    const [stats, deletions] = await Promise.all([api('/api/me/stats'), api('/api/deletion-requests/mine')]);
    const consentBanner = me.user.status === 'pending_guardian'
      ? `<section class="card card-pad" style="margin-bottom:17px;border-color:rgba(255,196,107,.45)">
           <h3 style="font-size:var(--fs-lg);margin:0 0 8px">Guardian consent needed</h3>
           <p class="muted" style="font-size:var(--fs-sm);margin:0 0 10px">Your account is inactive until a guardian confirms. Send them this link, or open it yourself on their device.</p>
           ${state.consentUrl ? `<div class="review-evidence">${esc(location.origin + state.consentUrl)}</div>` : '<p class="muted" style="font-size:var(--fs-sm)">The consent link was created when you signed up.</p>'}
         </section>` : '';
    return `${consentBanner}${pageHead('Your details', 'Build a profile that speaks for you.', 'Keep your sporting history current so organisations can understand your game.',
      `<a class="btn btn-secondary" href="#/athlete/${me.user.userId}">Preview my profile ${svg('arrow', 14)}</a>`)}
      <form data-form="profile" class="stack">
        <section class="card card-pad"><div class="section-heading"><div><h2>Basic information</h2><p>These details help organisations identify you.</p></div></div>
          <div class="form-grid">
            <div class="field"><label for="p-name">Full name</label><input class="input" id="p-name" name="name" value="${esc(me.profile?.name || '')}" required></div>
            <div class="field"><label for="p-email">Email</label><input class="input" id="p-email" type="email" value="${esc(me.user.email)}" disabled><small>Contact support to change it.</small></div>
            <div class="field"><label for="p-city">City</label><input class="input" id="p-city" name="city" value="${esc(me.profile?.city || '')}"></div>
            <div class="field"><label for="p-dob">Date of birth</label><input class="input" id="p-dob" type="date" value="${esc(me.profile?.dateOfBirth ? String(me.profile.dateOfBirth).slice(0, 10) : '')}" disabled><small>Used for the under-18 guardian rule.</small></div>
            <div class="field"><label for="p-sport">Primary sport</label><select class="select" id="p-sport" name="sport">${['Football', 'Basketball', 'Handball', 'Volleyball', 'Swimming'].map((s) => `<option ${me.profile?.sport === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
            <div class="field"><label for="p-position">Position / event</label><input class="input" id="p-position" name="position" value="${esc(me.profile?.position || '')}"></div>
            <div class="field"><label for="p-level">Current level</label><select class="select" id="p-level" name="skillLevel">${['Academy (U19)', 'Academy (U21)', 'Club reserves', 'Senior squad', 'School / university', 'Independent'].map((x) => `<option ${me.profile?.skillLevel === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
            <div class="field"><label for="p-visibility">Profile visibility</label><select class="select" id="p-visibility" name="visibility">
              <option value="public" ${me.user.visibility === 'public' ? 'selected' : ''}>Public: any signed-in athlete can see it</option>
              <option value="orgs_only" ${me.user.visibility === 'orgs_only' ? 'selected' : ''}>Organisations and coaches only</option>
              <option value="private" ${me.user.visibility === 'private' ? 'selected' : ''}>Private: only me and administrators</option></select></div>
            <div class="field full"><label for="p-bio">About your game</label><textarea class="textarea" id="p-bio" name="bio" maxlength="500">${esc(me.profile?.bio || '')}</textarea><small>Up to 500 characters.</small></div>
          </div>
          <div class="form-error" data-form-error hidden></div>
          <div class="form-actions"><button class="btn btn-primary" type="submit">Save profile ${svg('arrow', 14)}</button></div>
        </section>
      </form>
      <section class="card card-pad" style="margin-top:17px"><div class="section-heading"><div><h2>Season statistics</h2><p>Keep your performances easy to compare.</p></div></div>
        <div class="table-wrap"><table><thead><tr><th>Season</th><th>Matches</th><th>Goals</th><th>Assists</th><th>Minutes</th><th></th></tr></thead>
        <tbody>${stats.map((s) => `<tr><td><strong>${esc(s.season)}</strong></td><td>${s.matches}</td><td>${s.goals}</td><td>${s.assists}</td><td>${s.minutes}</td>
          <td><button class="icon-button" data-action="delete-stat" data-id="${s.id}" aria-label="Remove season">${svg('close', 14)}</button></td></tr>`).join('')
          || '<tr><td colspan="6" class="muted">No seasons yet.</td></tr>'}</tbody></table></div>
        <form data-form="stat" class="inline-add" style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">
          <input class="input" name="season" placeholder="Season, e.g. 2026/27" required style="max-width:170px">
          <input class="input" name="matches" type="number" min="0" placeholder="Matches" style="max-width:110px">
          <input class="input" name="goals" type="number" min="0" placeholder="Goals" style="max-width:100px">
          <input class="input" name="assists" type="number" min="0" placeholder="Assists" style="max-width:100px">
          <input class="input" name="minutes" type="number" min="0" placeholder="Minutes" style="max-width:110px">
          <button class="btn btn-secondary" type="submit">${svg('plus', 14)} Save season</button>
        </form>
      </section>
      ${deletionCard(deletions)}`;
  }

  async function shortlist() {
    const list = await api('/api/shortlist');
    return `${pageHead('Your saved players', 'The talent you want to keep close.', 'Only you can see this list.',
      `<a class="btn btn-primary" href="#/discover">${svg('search', 15)} Discover athletes</a>`)}
      ${list.length ? `<section class="card"><div class="panel-head"><h3>${list.length} player${list.length === 1 ? '' : 's'} shortlisted</h3></div>
        <div class="table-wrap"><table><thead><tr><th>Athlete</th><th>Position</th><th>Age / City</th><th></th></tr></thead>
        <tbody>${list.map((a) => `<tr><td><div class="avatar-row">${avatar(a.name, 'orange')}<span class="avatar-copy"><strong>${esc(a.name)}</strong><span>${esc(a.sport || '')}</span></span></div></td>
          <td>${esc(a.position || '-')}</td><td>${a.age ?? '-'} · ${esc(a.city || '')}</td>
                    <td><div style="display:flex;gap:6px;justify-content:flex-end"><a class="btn btn-quiet btn-small" href="#/athlete/${a.userId}">Profile</a>
            <button class="icon-button" data-action="remove-shortlist" data-id="${a.userId}" aria-label="Remove ${esc(a.name)}">${svg('close', 15)}</button></div></td></tr>`).join('')}</tbody></table></div></section>`
        : `<div class="card empty-state"><span class="empty-icon">${svg('bookmark', 22)}</span><h3>Your shortlist is waiting</h3><p>Save athletes from discovery to build a list you can compare and revisit.</p>
           <a class="btn btn-primary" href="#/discover">Discover athletes ${svg('arrow', 14)}</a></div>`}`;
  }

  // ------------------------------------------------------------------ admin
  async function admin() {
    const tab = state.data?.adminTab || 'verification';
    const [queue, guardians, reports, suspensions, deletions, audit] = await Promise.all([
      api('/api/admin/verifications'), api('/api/admin/guardians'), api('/api/admin/reports'),
      api('/api/admin/suspensions'), api('/api/admin/deletions'), api('/api/admin/audit')]);

    const tabs = [['verification', 'Verification'], ['guardians', 'Guardians'], ['reports', 'Reports'],
      ['accounts', 'Accounts'], ['deletions', 'Deletions'], ['audit', 'Audit log']];

    const table = (head, rows, empty) => `<div class="table-wrap"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
      <tbody>${rows.length ? rows.join('') : `<tr><td colspan="${head.length}" class="muted">${empty}</td></tr>`}</tbody></table></div>`;

    let body = '';
    if (tab === 'verification') {
      body = queue.map((v) => `<div class="review-item">
        <div class="review-item-head">${avatar(v.orgName, 'blue')}
          <div class="grow"><strong>${esc(v.orgName)} ${badge(v.orgType, 'gray')}</strong>
            <span>${esc(v.city || '')} · ${esc(v.email)} · submitted ${niceDate(v.createdAt)}</span></div>
          ${statusBadge(v.status)}</div>
        <div class="review-evidence">${svg('info', 14)} ${esc(v.evidence || 'No evidence supplied')}</div>
        ${v.note ? `<div class="review-evidence muted">Decision note: ${esc(v.note)}${v.reviewer ? ` by ${esc(v.reviewer)}` : ''}</div>` : ''}
        <div class="review-actions">${v.status === 'pending' ? `
          <button class="btn btn-primary btn-small" data-action="decide" data-id="${v.id}" data-decision="approved">${svg('check', 13)} Approve</button>
          <button class="btn btn-danger btn-small" data-action="decide" data-id="${v.id}" data-decision="rejected">Reject</button>` : ''}
        </div></div>`).join('') || `<div class="empty-state"><span class="empty-icon">${svg('shield', 22)}</span><h3>The queue is empty</h3><p>No verification requests are waiting.</p></div>`;
    } else if (tab === 'guardians') {
      body = table(['Athlete', 'Guardian email', 'Consent record', 'Status', ''],
        guardians.map((g) => `<tr><td><strong>${esc(g.name)}</strong><br><span class="muted">${esc(g.email)}</span></td>
          <td>${esc(g.guardianEmail || '-')}</td>
          <td>${g.consentCreatedAt ? `sent ${niceDate(g.consentCreatedAt)}` : 'no record'}</td>
          <td>${statusBadge(g.status)}</td>
          <td><button class="btn btn-secondary btn-small" data-action="confirm-guardian" data-id="${g.userId}">Record consent</button></td></tr>`),
        'No under-18 accounts are waiting for consent.');
    } else if (tab === 'reports') {
      body = reports.map((r) => `<div class="review-item">
        <div class="review-item-head">${avatar(r.reporter, 'purple')}
          <div class="grow"><strong>${esc(r.reason)}</strong>
            <span>About ${esc(r.target || r.targetId)} · reported by ${esc(r.reporter)} · ${niceDate(r.createdAt)}</span></div>
          ${badge(r.targetType, 'gray')}
          ${statusBadge(r.status)}</div>
        ${r.details ? `<div class="review-evidence">${esc(r.details)}</div>` : ''}
        ${r.note ? `<div class="review-evidence muted">Outcome: ${esc(r.note)}</div>` : ''}
        <div class="review-actions">${r.status === 'open' ? `
          <button class="btn btn-primary btn-small" data-action="resolve-report" data-id="${r.id}" data-target="${r.targetId}" data-status="actioned">Action it</button>
          <button class="btn btn-danger btn-small" data-action="suspend-account" data-id="${r.targetId}" data-report="${r.id}">Suspend the account</button>
          <button class="btn btn-quiet btn-small" data-action="resolve-report" data-id="${r.id}" data-status="dismissed">Dismiss</button>` : ''}
        </div></div>`).join('') || `<div class="empty-state"><span class="empty-icon">${svg('flag', 22)}</span><h3>No reports</h3><p>Reports from users land here, separate from verification.</p></div>`;
    } else if (tab === 'accounts') {
      body = table(['Account', 'Role', 'State', 'Reason', ''],
        suspensions.map((x) => `<tr><td><strong>${esc(x.name)}</strong><br><span class="muted">${esc(x.email)}</span></td>
          <td>${esc(ROLE_LABEL[x.role] || x.role)}</td>
          <td>${x.liftedAt ? badge('Restored', 'gray') : statusBadge('suspended')}</td>
          <td class="muted">${esc(x.reason)}</td>
          <td>${x.liftedAt ? '' : `<button class="btn btn-secondary btn-small" data-action="restore-account" data-id="${x.userId}">Restore</button>`}</td></tr>`),
        'No account has been suspended.');
    } else if (tab === 'deletions') {
      body = table(['Account', 'Requested', 'Reason', 'Status', ''],
        deletions.map((d) => `<tr><td><strong>${esc(d.name)}</strong><br><span class="muted">${esc(d.email)}</span></td>
          <td>${niceDate(d.createdAt)}</td><td class="muted">${esc(d.reason || '-')}</td>
          <td>${statusBadge(d.status)}</td>
          <td>${d.status === 'requested' ? `<button class="btn btn-danger btn-small" data-action="complete-deletion" data-id="${d.id}">Delete the data</button>` : ''}</td></tr>`),
        'No deletion requests.');
    } else {
      body = table(['When', 'Actor', 'Action', 'Target', 'Reason'],
        audit.map((l) => `<tr><td>${niceDate(l.createdAt)}<br><span class="muted">${new Date(l.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span></td>
          <td><strong>${esc(l.admin)}</strong></td><td>${badge(l.action.replace(/_/g, ' '), 'blue')}</td>
          <td>${esc(l.target || l.targetId || '-')}</td><td class="muted">${esc(l.reason || '-')}</td></tr>`),
        'No decisions recorded yet.');
    }

    return `${pageHead('Trust and safety', 'Keep the community credible.', 'Verification, reports, account suspensions and deletions are separate decisions, each recorded on its own.',
      `<span class="badge badge-green">Admin workspace</span>`)}
      <div class="admin-kpis">
        <div class="card admin-kpi"><strong>${queue.filter((v) => v.status === 'pending').length}</strong><span>Verification requests</span></div>
        <div class="card admin-kpi"><strong>${reports.filter((r) => r.status === 'open').length}</strong><span>Open reports</span></div>
        <div class="card admin-kpi"><strong>${suspensions.filter((x) => !x.liftedAt).length}</strong><span>Suspended accounts</span></div>
        <div class="card admin-kpi"><strong>${deletions.filter((d) => d.status === 'requested').length}</strong><span>Deletion requests</span></div>
      </div>
      <section class="card" style="margin-top:18px">
        <div class="panel-head"><div><h3>Review queue</h3>
          <p class="muted" style="margin-top:3px">Every decision is recorded against your account with its reason and time.</p></div>
          <div class="tabs">${tabs.map(([id, label]) => `<button class="tab ${tab === id ? 'active' : ''}" data-admin-tab="${id}">${label}</button>`).join('')}</div></div>
        ${['verification', 'reports'].includes(tab) ? body : `<div class="panel-body">${body}</div>`}
      </section>`;
  }

  // ----------------------------------------------------------- organisation
  async function organisation() {
    const org = await api('/api/organisation');
    const latest = org.requests[0];
    const canRequest = !org.profile.verified && (!latest || latest.status === 'rejected');
    return `${pageHead('Verification', 'Get your organisation verified.', 'A verified organisation is the only kind that can post an opportunity. An administrator reviews the documents you submit.',
      `<a class="btn btn-secondary" href="#/dashboard">Back to overview</a>`)}
      <div class="content-grid"><div class="stack">
        <section class="card card-pad"><div class="panel-head" style="padding:0"><h3>Status</h3>
          ${org.profile.verified ? badge('Verified', 'green') : latest ? statusBadge(latest.status) : badge('Not requested', 'gray')}</div>
          <p class="muted" style="font-size:12px;margin:12px 0 0">${org.profile.verified
            ? `Verified on ${niceDate(org.profile.verified_at)}. You can publish opportunities.`
            : latest && latest.status === 'pending'
              ? `Submitted ${niceDate(latest.created_at)} and waiting for an administrator.`
              : latest && latest.status === 'rejected'
                ? `Your last request was rejected: ${esc(latest.review_note || 'no reason recorded')}. You can submit again with better evidence.`
                : 'Submit your registration documents to start the review.'}</p></section>
        ${canRequest ? `<section class="card card-pad"><h3 style="font-size:15px;margin:0 0 10px">Submit documents</h3>
          <form data-form="verification" class="stack"><div class="field"><label for="v-evidence">Describe the documents</label>
            <textarea class="textarea" id="v-evidence" name="evidence" required placeholder="e.g. Club registration certificate 2026/A-114, issued by the Egyptian Football Association."></textarea>
            <small>Text and a reference only. File upload is out of scope for this version.</small></div>
            <div class="form-error" data-form-error hidden></div>
            <button class="btn btn-primary" type="submit">Send for review ${svg('arrow', 14)}</button></form></section>` : ''}
        <section class="card"><div class="panel-head"><h3>History</h3></div><div class="panel-body">
          <div class="stack">${org.requests.length ? org.requests.map((r) => `<div class="application-row">
            <span class="grow"><strong>${esc((r.evidence || '').slice(0, 80))}</strong><span>Submitted ${niceDate(r.created_at)}${r.decided_at ? ` · decided ${niceDate(r.decided_at)}` : ''}</span></span>
            ${statusBadge(r.status)}</div>`).join('') : '<p class="muted" style="font-size:12px;margin:0">No requests yet.</p>'}</div></div></section>
      </div><aside class="stack">
        <section class="card card-pad"><h3 style="font-size:14px;margin:0 0 6px">Why it is enforced here</h3>
          <p class="muted" style="font-size:11px;margin:0">The posting rule is a row level security policy: an insert into opportunities is refused unless the organisation is verified. Disabling a button in the interface would not be enough.</p></section>
      </aside></div>`;
  }

  // --------------------------------------------------------- guardian consent
  function consentPage(token) {
    return `<div class="auth-page"><div class="auth-card">
      ${brand('#/home')}
      <h1>Guardian consent</h1>
      <p class="muted">A SportSphere athlete under 18 needs a guardian to confirm that they may use the platform. The account stays inactive until this is recorded.</p>
      <form data-form="consent" data-token="${esc(token || '')}" class="stack">
        <div class="field"><label class="check-row" style="align-items:flex-start">
          <input type="checkbox" name="agree" required>
          <span>I am the parent or guardian of this athlete and I consent to the account being created and to the athlete applying to opportunities on SportSphere.</span></label></div>
        <div class="form-error" data-form-error hidden></div>
        <button class="btn btn-primary" type="submit">Record my consent ${svg('arrow', 14)}</button>
      </form>
      <p class="muted auth-alt">The consent is stored with the date and the account it belongs to.</p>
    </div></div>`;
  }

  function forgotPage() {
    return `<div class="auth-page"><div class="auth-card">
      ${brand('#/home')}
      <h1>Reset your password</h1>
      <p class="muted">Enter the email on your account and we will create a reset link. The link works once and expires after an hour.</p>
      <form data-form="forgot" class="stack">
        <div class="field"><label for="f-email">Email</label><input class="input" id="f-email" name="email" type="email" required autocomplete="email"></div>
        <div class="form-error" data-form-error hidden></div>
        <button class="btn btn-primary" type="submit">Create a reset link ${svg('arrow', 14)}</button>
      </form>
      <div data-forgot-result></div>
      <p class="muted auth-alt"><a class="text-link" href="#/login">Back to sign in</a></p>
    </div></div>`;
  }

  function resetPage(token) {
    return `<div class="auth-page"><div class="auth-card">
      ${brand('#/home')}
      <h1>Choose a new password</h1>
      <p class="muted">This link works once. Setting a new password signs you out everywhere else.</p>
      <form data-form="reset" data-token="${esc(token || '')}" class="stack">
        <div class="field"><label for="r-password">New password</label><input class="input" id="r-password" name="password" type="password" required minlength="8" autocomplete="new-password"><small>At least 8 characters.</small></div>
        <div class="form-error" data-form-error hidden></div>
        <button class="btn btn-primary" type="submit">Save the new password ${svg('arrow', 14)}</button>
      </form>
      <p class="muted auth-alt"><a class="text-link" href="#/login">Back to sign in</a></p>
    </div></div>`;
  }

  function deletionCard(requests) {
    const open = requests.find((r) => r.status === 'requested');
    return `<section class="card card-pad" style="margin-top:17px">
      <h3 style="font-size:var(--fs-lg);margin:0 0 8px">Your data</h3>
      <p class="muted" style="font-size:var(--fs-sm);margin:0 0 14px">You can ask for your account and everything attached to it to be deleted. An administrator completes the request, and the deletion is recorded in the audit log.</p>
      ${open ? `<div class="review-evidence">${svg('info', 14)} Deletion requested on ${niceDate(open.createdAt)}. Waiting for an administrator.</div>`
        : `<button class="btn btn-danger" data-action="request-deletion">Request deletion of my data</button>`}
      ${requests.filter((r) => r.status === 'completed').length ? `<p class="muted" style="font-size:var(--fs-xs);margin-top:10px">${requests.filter((r) => r.status === 'completed').length} previous request completed.</p>` : ''}
    </section>`;
  }

  // ------------------------------------------------------------------ render
  async function render() {
    const { route, parts } = parseHash();
    state.route = route;
    state.parts = parts;
    const app = $('#app');
    const publicRoute = ['home', 'login', 'signup', 'consent', 'forgot', 'reset'].includes(route);

    if (!publicRoute && !state.me) return go('login');

    let content;
    try {
      if (route === 'home') content = publicHome();
      else if (route === 'login') content = authPage('login');
      else if (route === 'signup') content = authPage('signup');
      else if (route === 'consent') content = consentPage(parts[0]);
      else if (route === 'forgot') content = forgotPage();
      else if (route === 'reset') content = resetPage(parts[0]);
      else {
        const view = await ({
          dashboard, opportunities, opportunity: () => opportunityDetail(parts[0]),
          'post-opportunity': () => postOpportunity(parts[0]), applicants: () => applicants(parts[0]),
          discover, athlete: () => athleteProfile(parts[0]), profile: myProfile,
          shortlist, admin, organisation,
        })[route]();
        content = shell(route, view);
      }
    } catch (err) {
      if (err.status === 401) { state.me = null; return go('login'); }
      content = shell(route, `<div class="card empty-state"><span class="empty-icon">${svg('info', 22)}</span>
        <h3>${esc(err.message)}</h3><p>${err.status === 403 ? 'Your role is not allowed to see this, and the server refused the request.' : 'Please try again.'}</p>
        <a class="btn btn-secondary" href="#/dashboard">Back to overview</a></div>`);
    }
    app.innerHTML = content;
    if ($('#s-role')) syncRoleFields();
  }

  // ------------------------------------------------------------------ events
  document.addEventListener('click', async (e) => {
    const tab = e.target.closest('[data-admin-tab]');
    if (tab) { state.data = { ...(state.data || {}), adminTab: tab.dataset.adminTab }; return render(); }

    const cat = e.target.closest('[data-filter-category]');
    if (cat) { state.data = { ...(state.data || {}), filter: { ...(state.data?.filter || {}), category: cat.dataset.filterCategory } }; return render(); }

    const clearOpps = e.target.closest('[data-action="clear-opportunity-filters"]');
    if (clearOpps) { state.data = { ...(state.data || {}), filter: { category: 'all', q: '', sport: 'all', location: '', minAge: '', maxAge: '' } }; return render(); }

    const clearAthletes = e.target.closest('[data-action="clear-athlete-filters"]');
    if (clearAthletes) { state.data = { ...(state.data || {}), filter: { q: '', sport: 'all', city: '' } }; return render(); }

    const action = e.target.closest('[data-action]')?.dataset.action;
    const el = e.target.closest('[data-action]');
    if (!action) return;

    try {
      if (action === 'logout') {
        await api('/api/auth/logout', { method: 'POST' });
        state.me = null;
        return go('home');
      }
      if (action === 'shortlist') {
        await api('/api/shortlist', { method: 'POST', body: { athleteUserId: el.dataset.id } });
        toast('Saved to your shortlist.');
        return render();
      }
      if (action === 'remove-shortlist') {
        await api(`/api/shortlist/${el.dataset.id}`, { method: 'DELETE' });
        toast('Removed from your shortlist.');
        return render();
      }
      if (action === 'application-status') {
        await api(`/api/applications/${el.dataset.id}`, { method: 'PATCH', body: { status: el.dataset.status } });
        toast(el.dataset.status === 'shortlisted' ? 'Shortlisted.' : 'Marked as not selected.');
        return render();
      }
      if (action === 'delete-stat') {
        await api(`/api/me/stats/${el.dataset.id}`, { method: 'DELETE' });
        toast('Season removed.');
        return render();
      }
      if (action === 'toggle-status') {
        await api(`/api/opportunities/${el.dataset.id}`, { method: 'PATCH', body: { status: el.dataset.status } });
        toast(el.dataset.status === 'closed' ? 'Opportunity closed. It is now hidden from athletes.' : 'Opportunity reopened.');
        return render();
      }
      if (action === 'decide') {
        const note = prompt(`Reason for ${el.dataset.decision === 'approved' ? 'approving' : 'rejecting'} (recorded in the audit log):`, '') ?? '';
        await api(`/api/admin/verifications/${el.dataset.id}/decision`, {
          method: 'POST', body: { decision: el.dataset.decision, note },
        });
        toast(`Decision recorded: ${el.dataset.decision}.`);
        return render();
      }
      if (action === 'confirm-guardian') {
        await api(`/api/admin/guardians/${el.dataset.id}/confirm`, { method: 'POST' });
        toast('Guardian consent recorded.');
        return render();
      }
      if (action === 'resolve-report') {
        const note = prompt('What did you do about it? (recorded in the audit log)', '') ?? '';
        await api(`/api/admin/reports/${el.dataset.id}/resolve`, {
          method: 'POST', body: { status: el.dataset.status, note, targetId: el.dataset.target },
        });
        toast(el.dataset.status === 'actioned' ? 'Report actioned.' : 'Report dismissed.');
        return render();
      }
      if (action === 'suspend-account') {
        const reason = prompt('Reason for suspending this account:', '') ?? '';
        if (!reason.trim()) return;
        await api(`/api/admin/accounts/${el.dataset.id}/suspend`, { method: 'POST', body: { reason } });
        if (el.dataset.report) {
          await api(`/api/admin/reports/${el.dataset.report}/resolve`, {
            method: 'POST', body: { status: 'actioned', note: reason },
          });
        }
        toast('Account suspended and the report closed.');
        return render();
      }
      if (action === 'restore-account') {
        await api(`/api/admin/accounts/${el.dataset.id}/restore`, { method: 'POST', body: { reason: 'restored by an administrator' } });
        toast('Account restored.');
        return render();
      }
      if (action === 'complete-deletion') {
        if (!confirm('Delete this account and its data? This cannot be undone.')) return;
        await api(`/api/admin/deletions/${el.dataset.id}/complete`, { method: 'POST', body: { note: 'completed by an administrator' } });
        toast('Deletion completed and recorded.');
        return render();
      }
      if (action === 'report') {
        const reason = prompt('What is wrong with this profile?', '') ?? '';
        if (!reason.trim()) return;
        await api('/api/reports', { method: 'POST', body: { targetType: el.dataset.type, targetId: el.dataset.id, reason } });
        toast('Report sent to trust and safety.');
        return;
      }
      if (action === 'request-deletion') {
        if (!confirm('Ask for your account and data to be deleted?')) return;
        await api('/api/deletion-requests', { method: 'POST', body: {} });
        toast('Deletion requested. An administrator completes it.');
        return render();
      }
      if (action === 'save-draft') {
        const form = $('form[data-form="opportunity"]');
        return submitOpportunity(form, 'draft');
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  document.addEventListener('input', (e) => {
    const f = e.target.closest('[data-athlete-filter]');
    if (f) {
      state.data = { ...(state.data || {}), filter: { ...(state.data?.filter || { q: '', sport: 'all', city: '' }), [f.dataset.athleteFilter]: f.value } };
      clearTimeout(window.__filterTimer);
      window.__filterTimer = setTimeout(render, 350);
      return;
    }
    const field = e.target.closest('[data-filter-field]');
    if (field) {
      const current = state.data?.filter || { category: 'all', q: '', sport: 'all', location: '', minAge: '', maxAge: '' };
      state.data = { ...(state.data || {}), filter: { ...current, [field.dataset.filterField]: field.value } };
      clearTimeout(window.__filterTimer);
      window.__filterTimer = setTimeout(render, 350);
      return;
    }
    const q = e.target.closest('[data-filter-query]');
    if (q) {
      state.data = { ...(state.data || {}), filter: { ...(state.data?.filter || { category: 'all' }), q: q.value } };
      clearTimeout(window.__filterTimer);
      window.__filterTimer = setTimeout(render, 350);
    }
  });

  document.addEventListener('change', async (e) => {
    const roleSelect = e.target.closest('#s-role');
    if (roleSelect) syncRoleFields();
  });

  function syncRoleFields() {
    const role = $('#s-role')?.value;
    document.querySelectorAll('[data-role-field]').forEach((el) => {
      // A field may belong to more than one role; the attribute lists them.
      const show = el.dataset.roleField.split(/\s+/).includes(role);
      el.hidden = !show;
      // .field sets display, which beats the hidden attribute, so hide it here too.
      el.style.display = show ? '' : 'none';
    });
    const positionInput = document.querySelector('#s-position');
    if (positionInput) {
      positionInput.placeholder = role === 'coach_scout' ? 'e.g. Head coach' : 'e.g. Right winger';
    }
    const nameLabel = document.querySelector('label[for="s-name"]');
    if (nameLabel) {
      nameLabel.textContent = role === 'organisation' ? 'Contact name' : 'Full name';
    }
  }

  function formError(form, message) {
    const box = form.querySelector('[data-form-error]');
    if (box) { box.textContent = message; box.hidden = false; }
    else toast(message, 'error');
  }

  async function submitOpportunity(form, status) {
    const data = Object.fromEntries(new FormData(form).entries());
    const id = form.dataset.id;
    if (status !== 'draft') data.status = status;
    try {
      if (id) {
        await api(`/api/opportunities/${id}`, { method: 'PATCH', body: data });
        toast('Changes saved.');
        return go(`opportunity/${id}`);
      }
      const out = await api('/api/opportunities', { method: 'POST', body: data });
      toast(status === 'draft' ? 'Draft saved.' : 'Opportunity published.');
      go(`opportunity/${out.id}`);
    } catch (err) { formError(form, err.message); }
  }

  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('form[data-form]');
    if (!form) return;
    e.preventDefault();
    const kind = form.dataset.form;
    const data = Object.fromEntries(new FormData(form).entries());
    try {
      if (kind === 'login') {
        state.me = await api('/api/auth/login', { method: 'POST', body: data });
        toast('Signed in.');
        return go('dashboard');
      }
      if (kind === 'signup') {
        const created = await api('/api/auth/signup', { method: 'POST', body: data });
        state.consentUrl = created.consentUrl || null;
        state.me = created;
        toast(created.consentUrl ? 'Account created. Guardian consent is needed before it works.' : 'Account created.');
        return go(created.user.status === 'pending_guardian' ? 'profile' : 'dashboard');
      }
      if (kind === 'forgot') {
        const out = await api('/api/auth/forgot', { method: 'POST', body: data });
        const box = form.parentElement.querySelector('[data-forgot-result]');
        if (box) {
          box.innerHTML = out.resetUrl
            ? `<div class="review-evidence" style="margin-top:14px">${svg('info', 14)} <span>No email is sent in this build. <a class="text-link" href="#${out.resetUrl}">Open your reset link</a></span></div>`
            : `<div class="review-evidence" style="margin-top:14px">${svg('info', 14)} <span>If that email has an account, a reset link has been created.</span></div>`;
        }
        return;
      }
      if (kind === 'reset') {
        await api('/api/auth/reset', { method: 'POST', body: { token: form.dataset.token, password: data.password } });
        toast('Password changed. Sign in with the new one.');
        return go('login');
      }
      if (kind === 'consent') {
        await api(`/api/consent/${form.dataset.token}`, { method: 'POST', body: {} });
        toast('Consent recorded. The athlete can now use the account.');
        return go('login');
      }
      if (kind === 'apply') {
        await api(`/api/opportunities/${form.dataset.id}/applications`, { method: 'POST', body: data });
        toast('Application sent.');
        return render();
      }
      if (kind === 'opportunity') return submitOpportunity(form, 'open');
      if (kind === 'profile' || kind === 'org-profile') {
        state.me = await api('/api/me', { method: 'PATCH', body: data });
        toast('Profile saved.');
        return render();
      }
      if (kind === 'stat') {
        await api('/api/me/stats', { method: 'POST', body: data });
        toast('Season saved.');
        return render();
      }
      if (kind === 'verification') {
        await api('/api/organisation/verification', { method: 'POST', body: data });
        toast('Request sent for review.');
        return render();
      }
    } catch (err) {
      formError(form, err.message);
    }
  });

  window.addEventListener('hashchange', render);

  // ------------------------------------------------------------------- boot
  (async () => {
    try {
      const status = await api('/api/status');
      state.features = status.features || state.features;
      state.build = {
        commit: status.commit || 'unknown',
        shortCommit: status.shortCommit || 'unknown',
        builtAt: status.builtAt || 'unknown',
      };
    } catch { /* keep the defaults: the role stays off, the stamp shows unknown */ }
    try {
      state.me = await api('/api/me');
    } catch {
      state.me = null;
    }
    if (!location.hash) {
      location.hash = state.me ? '#/dashboard' : '#/home';
    }
    await render();
    syncRoleFields();
  })();
})();
