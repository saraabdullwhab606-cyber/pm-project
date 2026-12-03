// @ts-check
/**
 * SportSphere: automated acceptance tests for the clickable prototype.
 *
 * Each test title starts with the manual test-case ID from
 * docs/testing/Test_Plan_and_Test_Cases.md. Locators use the real labels of the
 * live prototype (mapped in CI on 3 Dec 2026).
 *
 * `knownDefect('BUG-xx')` marks a test as an expected failure while a logged bug
 * is open. BUG-13 to BUG-19 were fixed on 3 Dec 2026, so no test uses it now;
 * the helper is kept for future defects.
 *
 * Every test gets a fresh browser context, so data the prototype keeps in
 * localStorage never leaks between tests.
 */
const { test, expect } = require('@playwright/test');

const knownDefect = (bug) => test.fail(true, `Known defect ${bug}: see docs/testing/Bug_Reports.md`);

// ---------- helpers ----------
async function demo(page, who) {
  await page.goto('/#/login', { waitUntil: 'load' });
  const account = page.getByRole('button', { name: new RegExp(who) });
  await account.waitFor({ timeout: 20_000 });
  await account.click();
  await page.waitForURL(/#\/(dashboard|admin|opportunities|discover|post-opportunity|edit-profile)/);
}
const bodyText = (page) => page.locator('body').innerText();
async function number(page, label) {
  const m = (await bodyText(page)).match(new RegExp(`(\\d+)\\s*\\n+\\s*${label}`));
  return m ? Number(m[1]) : NaN;
}
async function resultCount(page) {
  const m = (await bodyText(page)).match(/(\d+) results/);
  return m ? Number(m[1]) : NaN;
}

// ---------- T-00 Landing ----------
test.describe('T-00 Landing page', () => {
  test('TC-00-01 sample player card is shown', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.getByText('ATHLETE SPOTLIGHT')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Omar Hassan').first()).toBeVisible();
  });

  for (const role of ['Athletes', 'Coaches', 'Clubs', 'Scouts', 'Sponsors']) {
    test(`TC-00-02 role card "${role}" opens Sign up`, async ({ page }) => {
      await page.goto('/');
      await page.getByRole('link', { name: new RegExp(`^${role}`) }).click();
      await expect(page).toHaveURL(/#\/signup/);
      await expect(page.getByRole('button', { name: 'Create account' })).toBeVisible();
    });
  }

  test('TC-00-03 Log in link in the header opens Log in', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Log in', exact: true }).click({ timeout: 5000 });
    await expect(page).toHaveURL(/#\/login/);
  });

  test('TC-00-04 Explore athletes opens Discover athletes', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Explore athletes' }).click();
    await expect(page).toHaveURL(/#\/discover/);
  });
});

// ---------- T-01 Sign up / Log in ----------
test.describe('T-01 Sign up and Log in', () => {
  test('TC-01-01 choosing a role marks only that card selected', async ({ page }) => {
    await page.goto('/#/signup');
    await page.getByRole('button', { name: /^Club/ }).click();
    await expect(page.getByRole('button', { name: /^Club/ })).toHaveClass(/active/);
    await expect(page.getByRole('button', { name: /^Athlete/ })).not.toHaveClass(/active/);
  });

  test('TC-01-02 athlete under 18 is asked for a guardian email', async ({ page }) => {
    await page.goto('/#/signup');
    await page.getByRole('button', { name: /^Athlete/ }).click();
    await page.getByLabel('Date of birth').fill('2012-05-05');
    await expect(page.getByLabel('Parent / guardian email')).toBeVisible();
  });

  test('TC-01-03 club sign-up asks for an organisation name', async ({ page }) => {
    await page.goto('/#/signup');
    await page.getByRole('button', { name: /^Club/ }).click();
    await expect(page.getByLabel(/organi[sz]ation/i)).toBeVisible({ timeout: 3000 });
  });

  test('TC-01-08 invalid email is rejected and the user stays on Log in', async ({ page }) => {
    await page.goto('/#/login');
    await page.getByLabel('Email address').fill('omar-at-example');
    await page.getByLabel('Password').fill('abcdef1');
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(page).toHaveURL(/#\/login/);
    const msg = await page.getByLabel('Email address').evaluate((e) => /** @type {HTMLInputElement} */ (e).validationMessage);
    expect(msg.length).toBeGreaterThan(0); // browser explains the expected format (wording differs per browser)
  });

  test('TC-01-09 lockout rule (15 minutes after 5 attempts) is stated', async ({ page }) => {
    await page.goto('/#/login');
    await expect(page.getByText(/15 minutes/i)).toBeVisible({ timeout: 3000 });
  });

  test('TC-01-10a admin demo account opens Admin review', async ({ page }) => {
    await demo(page, 'Mona Ibrahim');
    await expect(page).toHaveURL(/#\/admin/);
  });

  test('TC-01-10b athlete demo account opens Opportunities', async ({ page }) => {
    await demo(page, 'Omar Hassan');
    await expect(page).toHaveURL(/#\/opportunities/, { timeout: 3000 });
  });
});

// ---------- T-02 / T-11 Build profile ----------
test.describe('T-02 Build athlete profile', () => {
  test('TC-02-03 Add season adds a season row', async ({ page }) => {
    await demo(page, 'Omar Hassan');
    await page.goto('/#/edit-profile');
    const rows = page.getByRole('button', { name: 'Remove season' });
    const before = await rows.count();
    await page.getByRole('button', { name: 'Add season' }).click();
    await expect(rows).toHaveCount(before + 1);
  });

  test('TC-11-01 profile visibility has one selected value', async ({ page }) => {
    await demo(page, 'Omar Hassan');
    await page.goto('/#/edit-profile');
    const vis = page.getByLabel('Profile visibility');
    await vis.selectOption({ label: 'Private' });
    await expect(vis).toHaveValue(/private/i);
  });
});

// ---------- T-03 Athlete profile ----------
test.describe('T-03 Athlete public profile', () => {
  test('TC-03-01 player card shows the key facts', async ({ page }) => {
    await demo(page, 'Karim Adel');
    await page.goto('/#/athlete-profile');
    for (const t of ['Omar Hassan', 'Right winger', '#7', '176 cm', 'Season statistics', 'Match footage']) {
      await expect(page.getByText(t).first()).toBeVisible();
    }
  });

  test('TC-03-02 clicking a video opens a preview that can be closed', async ({ page }) => {
    await demo(page, 'Karim Adel');
    await page.goto('/#/athlete-profile');
    await page.getByRole('button', { name: /Season highlights/ }).click();
    const close = page.getByRole('button', { name: /close/i }).first();
    await expect(close).toBeVisible();
    await close.click();
    await expect(close).toBeHidden();
  });

  test('TC-11-02 email and phone are not shown on the public profile', async ({ page }) => {
    await demo(page, 'Karim Adel');
    await page.goto('/#/athlete-profile');
    const text = await page.locator('main').innerText().catch(() => bodyText(page));
    expect(text).not.toMatch(/[a-z0-9._-]+@[a-z0-9-]+\.[a-z]{2,}/i); // email address
    expect(text).not.toMatch(/(\+20|\b0)1[0125][\s-]?\d{4}[\s-]?\d{4}/); // Egyptian mobile number
  });
});

// ---------- T-04 Discover / Shortlist ----------
test.describe('T-04 Discover, shortlist and compare', () => {
  test('TC-04-03 Goalkeeper filter shows only Adham Fathy', async ({ page }) => {
    await demo(page, 'Karim Adel');
    await page.goto('/#/discover');
    await page.getByRole('button', { name: 'Goalkeeper', exact: true }).click();
    await expect(page.getByText('1 results')).toBeVisible();
    await expect(page.getByText('Adham Fathy').first()).toBeVisible();
    await expect(page.getByText('Omar Hassan ✓')).toHaveCount(0);
  });

  test('TC-04-05a maximum age filter narrows the results', async ({ page }) => {
    await demo(page, 'Karim Adel');
    await page.goto('/#/discover');
    const all = await resultCount(page);
    await page.getByLabel('Maximum age').fill('18');
    await page.getByLabel('Maximum age').press('Tab');
    await expect.poll(() => resultCount(page)).toBeLessThan(all);
  });

  test('TC-04-05b location filter narrows the results', async ({ page }) => {
    await demo(page, 'Karim Adel');
    await page.goto('/#/discover');
    const all = await resultCount(page);
    await page.getByLabel('Location').selectOption({ label: 'Cairo' });
    await expect.poll(() => resultCount(page)).toBeLessThan(all);
  });

  test('TC-04-06 Reset filters brings back all results', async ({ page }) => {
    await demo(page, 'Karim Adel');
    await page.goto('/#/discover');
    const all = await resultCount(page);
    await page.getByRole('button', { name: 'Goalkeeper', exact: true }).click();
    await page.getByRole('button', { name: 'Reset filters' }).click();
    await expect.poll(() => resultCount(page)).toBe(all);
  });

  test('TC-04-07 Shortlist on a result card changes it to Saved', async ({ page }) => {
    await demo(page, 'Karim Adel');
    await page.goto('/#/discover');
    const saved = page.getByRole('button', { name: 'Saved', exact: true });
    const before = await saved.count();
    await page.getByRole('button', { name: 'Shortlist', exact: true }).first().click();
    await expect(saved).toHaveCount(before + 1);
  });

  test('TC-04-10 Remove takes an athlete off the shortlist', async ({ page }) => {
    await demo(page, 'Karim Adel');
    await page.goto('/#/shortlist');
    const removes = page.getByRole('button', { name: /^Remove / });
    const before = await removes.count();
    await removes.first().click();
    await expect(removes).toHaveCount(before - 1);
  });

  test('TC-04-13 shortlist survives a page reload (saved in this browser)', async ({ page }) => {
    await demo(page, 'Karim Adel');
    await page.goto('/#/discover');
    await page.getByRole('button', { name: 'Shortlist', exact: true }).first().click();
    const saved = await page.getByRole('button', { name: 'Saved', exact: true }).count();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Saved', exact: true })).toHaveCount(saved);
  });
});

// ---------- T-05 Opportunities ----------
test.describe('T-05 Opportunities', () => {
  test('TC-05-01 Trial filter hides other types', async ({ page }) => {
    await demo(page, 'Omar Hassan');
    await page.goto('/#/opportunities');
    await expect(page.getByText('Boot and kit deal for academy players')).toBeVisible();
    await page.getByRole('button', { name: 'Trial', exact: true }).click();
    await expect(page.getByText('Boot and kit deal for academy players')).toBeHidden();
    await expect(page.getByText('Open trial for U19 wingers and strikers')).toBeVisible();
  });

  test('TC-05-03 / TC-05-04 apply once, then the card reads Applied', async ({ page }) => {
    await demo(page, 'Omar Hassan');
    await page.goto('/#/opportunities');
    const applied = page.getByText('Applied', { exact: true });
    const before = await applied.count();
    await page.getByRole('button', { name: 'View and apply' }).first().click();
    const box = page.getByRole('checkbox').last();
    if (await box.isVisible()) await box.check();
    await page.getByRole('button', { name: 'Submit application' }).click();
    await expect(applied).toHaveCount(before + 1);
  });

  test('TC-05-09 application pop-up closes when leaving the page', async ({ page }) => {
    await demo(page, 'Omar Hassan');
    await page.goto('/#/opportunities');
    await page.getByRole('button', { name: 'View and apply' }).first().click();
    await page.goto('/#/dashboard');
    await expect(page.getByRole('button', { name: 'Submit application' })).toBeHidden({ timeout: 3000 });
  });

  test('TC-05-07 publishing an opportunity adds it to the list', async ({ page }) => {
    await demo(page, 'Smouha SC');
    await page.goto('/#/post-opportunity');
    const title = `U19 goalkeeper trial ${Date.now()}`;
    await page.getByLabel('Opportunity title').fill(title);
    await page.getByRole('textbox', { name: 'Organisation' }).fill('Smouha SC');
    await page.getByLabel('Opportunity type').selectOption({ label: 'Trial' });
    await page.getByRole('textbox', { name: 'Location' }).fill('Alexandria');
    await page.getByRole('spinbutton', { name: 'Minimum age' }).fill('17');
    await page.getByRole('spinbutton', { name: 'Maximum age' }).fill('19');
    await page.getByLabel('Positions / eligibility').fill('Goalkeeper');
    await page.getByLabel('Application deadline').fill('2026-12-30');
    await page.getByLabel('Description').fill('Open trial for U19 goalkeepers. Bring recent match footage.');
    for (const c of await page.getByRole('checkbox').all()) await c.check();
    await page.getByRole('button', { name: 'Publish opportunity' }).click();
    await page.goto('/#/opportunities');
    await expect(page.getByText(title)).toBeVisible();
  });
});

// ---------- T-09 Messaging ----------
test.describe('T-09 Messaging', () => {
  test('TC-09-03 a typed message appears in the thread', async ({ page }) => {
    await demo(page, 'Omar Hassan');
    await page.goto('/#/messages');
    const msg = `See you at the trial ${Date.now()}`;
    await page.getByPlaceholder('Write a message…').fill(msg);
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByText(msg).first()).toBeVisible();
  });

  test('TC-09-04 an empty message is not sent', async ({ page }) => {
    await demo(page, 'Omar Hassan');
    await page.goto('/#/messages');
    const thread = await bodyText(page);
    await page.getByPlaceholder('Write a message…').fill('   ');
    await page.getByRole('button', { name: 'Send', exact: true }).click({ timeout: 3000 }).catch(() => {});
    expect(await bodyText(page)).toBe(thread);
  });

  test('TC-09-08 athlete inbox shows only the athlete’s own conversations', async ({ page }) => {
    await demo(page, 'Omar Hassan');
    await page.goto('/#/messages');
    await expect(page.getByText('Hi Youssef, are you available for a trial')).toHaveCount(0, { timeout: 3000 });
  });
});

// ---------- T-10 Admin ----------
test.describe('T-10 Admin', () => {
  test('TC-10-02 Approve lowers the pending counter', async ({ page }) => {
    await demo(page, 'Mona Ibrahim');
    const before = await number(page, 'Pending verification requests');
    await page.getByRole('button', { name: 'Approve' }).first().click();
    await expect.poll(() => number(page, 'Pending verification requests')).toBe(before - 1);
    await expect.poll(() => number(page, 'Approved in this session')).toBe(1);
  });

  test('TC-10-05 an athlete cannot open Admin review', async ({ page }) => {
    await demo(page, 'Omar Hassan');
    await expect(page.getByRole('link', { name: 'Admin review' })).toHaveCount(0, { timeout: 3000 });
    await page.goto('/#/admin');
    await expect(page.getByRole('button', { name: 'Approve' })).toHaveCount(0, { timeout: 3000 });
  });
});

// ---------- T-12 Responsive ----------
test.describe('T-12 Responsive', () => {
  for (const route of ['#/home', '#/discover', '#/opportunities', '#/messages']) {
    test(`TC-12-01 no horizontal scrolling on ${route}`, async ({ page }) => {
      await demo(page, 'Karim Adel');
      await page.goto('/' + route);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }
});
