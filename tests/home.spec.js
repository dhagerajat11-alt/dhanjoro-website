const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');

const choose = async (page, ...labels) => {
  for (const label of labels) await page.locator('.planner').getByRole('radio', { name: label, exact: true }).check();
};

test('hero shows the four connected systems and can be paused', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.eco-nodes strong')).toHaveText(['WhatsApp', 'CRM', 'Calendar', 'Dashboard']);
  const states = () => page.evaluate(() => [...new Set(document.querySelector('.ecosystem').getAnimations({ subtree: true }).map(a => a.playState))]);
  expect(await states()).toEqual(['running']);
  await page.getByRole('button', { name: 'Pause animation' }).click();
  expect(await states()).toEqual(['paused']);
  await page.getByRole('button', { name: 'Play animation' }).click();
  expect(await states()).toEqual(['running']);
});

test('hero does not animate when reduced motion is requested', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.eco-toggle')).toBeHidden();
  expect(await page.evaluate(() => document.querySelector('.ecosystem').getAnimations({ subtree: true }).length)).toBe(0);
});

test('every planner combination gives a complete, honest plan', async ({ page }) => {
  await page.goto('/');
  const problems = await page.evaluate(() => {
    const form = document.querySelector('.planner form');
    const result = document.querySelector('.plan-result');
    const values = name => [...form.elements[name]].map(input => input.value);
    const found = [];
    let count = 0;
    for (const industry of values('industry')) for (const channel of values('channel')) for (const goal of values('goal')) {
      for (const [name, value] of Object.entries({ industry, channel, goal })) form.elements[name].value = value;
      form.dispatchEvent(new Event('change'));
      count++;
      const text = result.textContent;
      const id = `${industry}/${channel}/${goal}`;
      const testing = [...result.querySelectorAll('.plan-group')].find(group => group.textContent.startsWith('Needs testing first'))?.textContent || '';
      if (/[{}]|undefined/.test(text)) found.push(`${id}: unfilled text`);
      if (/\d+\s?%|₹|guarantee/i.test(text)) found.push(`${id}: claims a result`);
      if (result.querySelectorAll('ol li').length !== 3) found.push(`${id}: expected 3 steps`);
      if (industry !== 'solar' && !testing.includes('Adapting')) found.push(`${id}: adaptation not disclosed`);
      if (channel === 'phone' && !testing.includes('AI calling')) found.push(`${id}: AI calling not disclosed`);
      if (goal === 'missed' && !testing.includes('Reminder')) found.push(`${id}: reminders not disclosed`);
    }
    if (count !== 100) found.push(`checked ${count} combinations`);
    return found;
  });
  expect(problems).toEqual([]);
});

test('planner guides the visitor, then offers a demo and a ready-to-send email', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Plan your automation' }).click();
  const result = page.locator('.plan-result');
  await expect(result).toHaveText('Choose your industry, a channel and an objective to see a suggested first workflow.');
  const requests = [];
  page.on('request', request => requests.push(request.url()));
  await choose(page, 'Healthcare', 'WhatsApp');
  await expect(result).toHaveText('Choose an objective to see a suggested first workflow.');
  await choose(page, 'Reduce no-shows');
  await expect(result).toContainText('The patient is reminded about the appointment');
  await expect(result).toContainText('Medical questions always go to your staff');
  const href = decodeURIComponent(await result.getByRole('link', { name: 'Email this plan to us' }).getAttribute('href'));
  expect(href).toContain('mailto:hello@dhanjoro.com?subject=Automation plan: Healthcare · WhatsApp · Reduce no-shows');
  expect(requests).toEqual([]);
  await result.getByRole('link', { name: 'Try the healthcare concept' }).click();
  await expect(page.locator('[data-wf="title"]')).toHaveText('Clinic inquiry to appointment');
});

for (const width of [320, 768, 1280]) {
  test(`a finished plan is accessible and fits at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await choose(page, 'Real estate', 'Phone calls', 'Reduce no-shows');
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    // Hero cards and the centre circle must not collide.
    const collisions = await page.evaluate(() => {
      const hub = document.querySelector('.eco-hub').getBoundingClientRect();
      const [x, y, radius] = [hub.left + hub.width / 2, hub.top + hub.height / 2, hub.width / 2];
      return [...document.querySelectorAll('.eco-nodes li')].filter(node => {
        const box = node.getBoundingClientRect();
        return Math.hypot(x - Math.min(Math.max(x, box.left), box.right), y - Math.min(Math.max(y, box.top), box.bottom)) < radius;
      }).length;
    });
    expect(collisions).toBe(0);
  });
}
