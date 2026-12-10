// Screenshot pass: 1280x800 desktop and 390x844 phone.
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const BASE = process.env.BASE || 'http://localhost:3000';
const OUT = '/downloads/ss';
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });

async function session(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('  page error:', e.message));
  return page;
}

const shot = async (page, name, fullPage = true) => {
  await page.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage });
  console.log('  shot', name);
};

async function login(page, email) {
  await page.goto(`${BASE}/#/login`);
  await page.waitForSelector('form[data-form="login"]');
  await page.fill('#s-email', email);
  await page.fill('#s-password', 'SportSphere#2026');
  await page.click('form[data-form="login"] button[type="submit"]');
  await page.waitForSelector('.app-shell', { timeout: 10000 });
  await page.waitForTimeout(500);
}
const logout = async (page) => { await page.locator('[data-action="logout"]:visible').first().click(); await page.waitForTimeout(700); };

// ---------------------------------------------------------------- desktop
const d = await session(1280, 800);
await d.goto(BASE);
await d.waitForSelector('.public-page');
await shot(d, '01-home');
await d.goto(`${BASE}/#/forgot`);
await d.waitForSelector('form[data-form="forgot"]');
await shot(d, '01c-forgot-password');
await d.goto(`${BASE}/#/consent/demo-guardian-consent-token`);
await d.waitForSelector('form[data-form="consent"]');
await shot(d, '01b-guardian-consent');

await login(d, 'admin@sportsphere.demo');
await shot(d, '02-admin-dashboard');
await d.goto(`${BASE}/#/admin`);
await d.waitForSelector('.review-item, .empty-state');
await shot(d, '03-admin-queue');
await d.click('[data-admin-tab="reports"]');
await d.waitForSelector('.review-item');
await shot(d, '03b-admin-reports');
await d.click('[data-admin-tab="guardians"]');
await d.waitForSelector('table');
await shot(d, '03c-admin-guardians');
await d.click('[data-admin-tab="verification"]');
await d.click('[data-admin-tab="audit"]');
await d.waitForTimeout(500);
await shot(d, '04-admin-audit');
await logout(d);

await login(d, 'partners@nilesportswear.sportsphere.demo');
await shot(d, '05-org-dashboard');
await d.goto(`${BASE}/#/opportunities`);
await d.waitForSelector('.opportunity-card, .empty-state');
await shot(d, '06-org-opportunities');
await d.goto(`${BASE}/#/post-opportunity`);
await d.waitForSelector('form[data-form="opportunity"], .empty-state');
await shot(d, '07-post-opportunity');
await d.goto(`${BASE}/#/organisation`);
await d.waitForSelector('.card');
await shot(d, '08-verification');
await logout(d);

await login(d, 'club@smouha.sportsphere.demo');
await shot(d, '09-club-dashboard');
await d.goto(`${BASE}/#/post-opportunity/55555555-5555-5555-5555-555555555501`);
await d.waitForSelector('form[data-form="opportunity"]');
await shot(d, '07b-edit-opportunity');
await d.goto(`${BASE}/#/opportunities`);
await d.waitForSelector('.opportunity-card');
await d.click('a[href^="#/applicants/"]');
await d.waitForSelector('table');
await shot(d, '10-applicants');
await d.goto(`${BASE}/#/discover`);
await d.waitForSelector('.athlete-card');
await shot(d, '11-discover');
await d.click('.athlete-card a[href^="#/athlete/"]');
await d.waitForSelector('.profile-hero');
await shot(d, '11b-athlete-report');
await d.goto(`${BASE}/#/shortlist`);
await d.waitForSelector('.table-wrap, .empty-state');
await shot(d, '12-shortlist');
await d.goto(`${BASE}/#/post-opportunity`);
await d.waitForSelector('form[data-form="opportunity"]');
await shot(d, '13-post-opportunity');
await logout(d);

await login(d, 'omar.hassan@sportsphere.demo');
await shot(d, '14-athlete-dashboard');
await d.goto(`${BASE}/#/opportunities`);
await d.waitForSelector('.opportunity-card');
await shot(d, '15-athlete-opportunities');
await d.click('.opportunity-card a[href^="#/opportunity/"]');
await d.waitForSelector('form[data-form="apply"], .panel-head');
await shot(d, '16-opportunity-detail');
await d.goto(`${BASE}/#/profile`);
await d.waitForSelector('form[data-form="profile"]');
await shot(d, '17-my-profile');
const me = await (await d.request.get(`${BASE}/api/me`)).json();
await d.goto(`${BASE}/#/athlete/${me.user.userId}`);
await d.waitForSelector('.profile-hero');
await shot(d, '18-athlete-profile');

await d.goto(`${BASE}/#/admin`);
await d.waitForTimeout(900);
await shot(d, '19-athlete-blocked', false);

// the coach/scout role, offered again by decision D-01
await logout(d);
await login(d, 'karim.adel@sportsphere.demo');
await d.waitForSelector('.app-shell');
await shot(d, '20-coach-dashboard');
await d.goto(`${BASE}/#/discover`);
await d.waitForSelector('.athlete-card');
await shot(d, '21-coach-discover');
await d.goto(`${BASE}/#/shortlist`);
await d.waitForTimeout(900);
await shot(d, '22-coach-shortlist');

// ------------------------------------------------------------------ phone
const m = await session(390, 844);
await m.goto(BASE);
await m.waitForSelector('.public-page');
await shot(m, 'p01-home');
await login(m, 'omar.hassan@sportsphere.demo');
await shot(m, 'p02-dashboard');
await m.goto(`${BASE}/#/opportunities`);
await m.waitForSelector('.opportunity-card');
await shot(m, 'p03-opportunities');
await m.goto(`${BASE}/#/profile`);
await m.waitForSelector('form[data-form="profile"]');
await shot(m, 'p04-profile');
await logout(m);
await login(m, 'club@smouha.sportsphere.demo');
await m.goto(`${BASE}/#/discover`);
await m.waitForSelector('.athlete-card');
await shot(m, 'p05-discover');
await m.goto(`${BASE}/#/opportunities`);
await m.waitForSelector('.opportunity-card');
await m.click('a[href^="#/applicants/"]');
await m.waitForSelector('table');
await shot(m, 'p06-applicants');
await logout(m);
await login(m, 'admin@sportsphere.demo');
await m.goto(`${BASE}/#/admin`);
await m.waitForSelector('.review-item, .empty-state');
await shot(m, 'p07-admin');

await browser.close();
console.log('screenshots in', OUT);
