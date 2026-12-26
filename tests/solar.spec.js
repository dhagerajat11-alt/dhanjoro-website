const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');

const PATH = '/solar-automation';

async function open(page, tab) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(PATH);
  if (tab) await page.getByRole('tab', { name: tab }).click();
  return page.getByRole('tabpanel');
}
async function play(sim, replies) {
  for (const reply of replies) await sim.locator('.sim-options').getByRole('button', { name: reply, exact: true }).click();
}

const inquiries = [
  [['Home', 'Over ₹5,000', 'Yes, we own it', 'Within 3 months'], 'Offer a site survey'],
  [['Home', 'Under ₹2,000', 'Yes, we own it', 'Later this year'], 'Consultant reviews fit first'],
  [['Home', '₹2,000 to ₹5,000', 'No, it is rented', 'Within 3 months'], 'Team checks roof permission'],
  [['Home', 'Over ₹5,000', 'Yes, we own it', 'Just exploring'], 'Send a guide, no sales call'],
  [['Business', 'Over ₹1 lakh', 'Yes, we own it', 'Within 3 months'], 'Commercial consultant'],
  [['Housing society', '₹25,000 to ₹1 lakh', 'Approved', 'Later this year'], 'Commercial consultant'],
  [['Housing society', 'Over ₹1 lakh', 'Still being discussed', 'Just exploring'], 'Team checks roof permission'],
  [['Business', 'Talk to a person'], 'Handed to a person'],
];
for (const [replies, outcome] of inquiries) {
  test(`inquiry: ${replies.join(' > ')} gives "${outcome}"`, async ({ page }) => {
    const sim = await open(page);
    await play(sim, replies);
    await expect(sim.locator('.sim-result strong')).toHaveText(outcome);
    for (const reply of replies.slice(0, -1)) await expect(sim.locator('.sim-record')).toContainText(reply);
  });
}

test('survey: confirm, reschedule and no reply are handled differently', async ({ page }) => {
  const sim = await open(page, 'Book a survey');
  const slot = name => sim.locator('.sim-slots li', { hasText: name });
  await play(sim, ['Tue 10:00', 'Confirm the visit']);
  await expect(slot('Tue 10:00')).toContainText('Confirmed');

  await play(sim, ['Try different choices', 'Tue 10:00', 'Ask to reschedule']);
  await expect(slot('Tue 10:00')).toContainText('Released');
  await expect(sim.locator('.sim-options button', { hasText: 'Tue 10:00' })).toHaveCount(0);
  await play(sim, ['Sat 11:00', 'Do not reply']);
  await expect(slot('Sat 11:00')).toContainText('Needs a call');
  await expect(sim.locator('.sim-result')).toContainText('not a cancellation');
});

test('quote: any reply or opt-out cancels the remaining messages', async ({ page }) => {
  const sim = await open(page, 'Follow up a quote');
  const statuses = sim.locator('.sim-schedule em');
  for (const [reply, result] of [['Ask about the price', 'Consultant takes over'], ['Go ahead', 'Ready to go ahead'], ['Stop messages', 'Opted out']]) {
    await play(sim, [reply]);
    await expect(sim.locator('.sim-result strong')).toHaveText(result);
    await expect(statuses).toHaveText(['Sent', 'Sent', 'Cancelled', 'Cancelled']);
    await play(sim, ['Try different choices']);
  }
  await play(sim, ['Do not reply', 'Do not reply', 'Do not reply']);
  await expect(sim.locator('.sim-result strong')).toHaveText('Sequence finished');
  await expect(statuses).toHaveText(['Sent', 'Sent', 'Sent', 'Sent']);
});

test('results lead from inquiry to survey to quote', async ({ page }) => {
  let sim = await open(page);
  await play(sim, ['Home', 'Over ₹5,000', 'Yes, we own it', 'Within 3 months', 'Next: book the survey']);
  await expect(page.getByRole('tab', { name: 'Book a survey' })).toBeFocused();
  await play(sim, ['Wed 15:00', 'Confirm the visit', 'Next: follow up the quote']);
  await expect(page.getByRole('tab', { name: 'Follow up a quote' })).toHaveAttribute('aria-selected', 'true');
});

test('works by keyboard and does not steal focus on load', async ({ page }) => {
  const sim = await open(page);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  const home = sim.getByRole('button', { name: 'Home', exact: true });
  await home.focus();
  await page.keyboard.press('Enter');
  await expect(sim.getByRole('button', { name: 'Under ₹2,000' })).toBeFocused();
  await page.getByRole('tab', { name: 'Qualify an inquiry' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Book a survey' })).toBeFocused();
  await expect(page.locator('#sim-survey')).toBeVisible();
  await expect(page.locator('#sim-qualify')).toBeHidden();
});

test('restarting while the assistant is typing leaves one clean conversation', async ({ page }) => {
  await page.goto(PATH); // normal motion, so typing delays apply
  const sim = page.getByRole('tabpanel');
  await sim.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(sim.locator('.sim-typing')).toBeVisible();
  await sim.getByRole('button', { name: 'Restart' }).click();
  await page.waitForTimeout(1000); // longer than the abandoned reply's delay
  await expect(sim.locator('.sim-message')).toHaveCount(2);
  await expect(sim.locator('.sim-options button')).toHaveCount(4);
});

test('simulations send and store nothing', async ({ page }) => {
  const sim = await open(page);
  const requests = [];
  page.on('request', request => requests.push(request.url()));
  await play(sim, ['Home', 'Over ₹5,000', 'Yes, we own it', 'Within 3 months']);
  await expect(sim.locator('.sim-result')).toBeVisible();
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, '']);
});

for (const width of [320, 1280]) {
  test(`finished simulations are accessible and fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const sim = await open(page);
    for (const [tab, replies] of [
      ['Qualify an inquiry', ['Housing society', '₹25,000 to ₹1 lakh', 'Still being discussed', 'Within 3 months']],
      ['Book a survey', ['Tue 10:00', 'Ask to reschedule', 'Sat 11:00', 'Do not reply']],
      ['Follow up a quote', ['Do not reply', 'Stop messages']],
    ]) {
      await page.getByRole('tab', { name: tab }).click();
      await play(sim, replies);
      await expect(sim.locator('.sim-result')).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    }
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('written summaries replace the simulations', async ({ page }) => {
    await page.goto(PATH);
    await expect(page.locator('.sim-summary')).toHaveCount(3);
    for (const summary of await page.locator('.sim-summary').all()) await expect(summary).toBeVisible();
    await expect(page.locator('.sim-tabs')).toBeHidden();
    await expect(page.locator('.sim-stage').first()).toBeHidden();
  });
});

test('homepage links to the solar page, and search engines can index it', async ({ page, request }) => {
  await page.goto('/');
  await page.locator('.industry-link').first().click();
  await expect(page).toHaveURL(/\/solar-automation$/);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  expect(await (await request.get('/sitemap.xml')).text()).toContain('https://dhanjoro.com/solar-automation<');
});

test('demos are labelled as simulations with an honest status', async ({ page }) => {
  await open(page);
  for (const [index, [tab, badges]] of [
    ['Qualify an inquiry', ['Simulation 1 of 3', 'Demonstrated in prototype']],
    ['Book a survey', ['Simulation 2 of 3', 'Booking demonstrated in prototype', 'Reminders not fully verified']],
    ['Follow up a quote', ['Simulation 3 of 3', 'Optional, not fully verified']],
  ].entries()) {
    const button = page.getByRole('tab', { name: tab });
    await expect(button).toContainText(`Simulation ${index + 1}`);
    await button.click();
    const sim = page.getByRole('tabpanel');
    await expect(sim.locator('.badge')).toHaveText(badges);
    await expect(sim.locator('.sim-bar')).toContainText('Simulation. No messages are sent.');
  }
});

test('capabilities are split into demonstrated and not fully verified', async ({ page }) => {
  await open(page);
  const prototype = page.locator('#prototype');
  await expect(prototype).toContainText('not a production guarantee');
  await expect(page.locator('.solar-hero .badge')).toHaveText('Working prototype, undergoing live validation');
  await expect(prototype).toContainText('undergoing live validation');
  await expect(prototype.getByRole('heading', { level: 3 })).toHaveText(['WhatsApp AI inquiries', 'Lead qualification',
    'Google Sheets CRM', 'Callback assignment', 'Google Calendar booking', 'Owner dashboard']);
  const unverified = page.locator('.offer-grid > div').filter({ hasText: 'Optional, not fully verified' });
  await expect(unverified.getByRole('heading', { level: 4 })).toHaveText(['Follow-up delivery', 'Quote automation', 'AI calling', 'After-sales support']);

  await page.goto('/');
  await expect(page.locator('#services')).toContainText('not a production guarantee');
  await expect(page.locator('#services')).toContainText('undergoing live validation');
  for (const card of await page.locator('.service-card').all()) {
    const followUps = (await card.locator('h3').textContent()) === 'Automated Follow-ups';
    await expect(card.locator('.badge')).toHaveText(followUps ? 'Optional, not fully verified' : 'Demonstrated in prototype');
  }
});
