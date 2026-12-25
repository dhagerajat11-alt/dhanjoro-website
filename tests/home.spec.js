const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');

const option = (page, label) => page.locator('.plan-form').getByLabel(label, { exact: true });
// Selects exactly these channels and objectives.
const choose = async (page, industry, ...labels) => {
  await option(page, industry).check();
  await page.evaluate(() => document.querySelectorAll('.plan-form [type=checkbox]:checked').forEach(input => input.click()));
  await expect(page.locator('.plan-form [type=checkbox]:checked')).toHaveCount(0);
  for (const label of labels) await option(page, label).check();
};
const cardIds = page => page.locator('.planner .wf-card').evaluateAll(cards => cards.map(card => card.dataset.step));
const useConfig = (page, config) => page.route('**/assets/config.js', route => route.fulfill({
  contentType: 'application/javascript', body: `window.DHANJORO_CONFIG = ${JSON.stringify(config)};`,
}));

const activePacket = page => page.evaluate(() => {
  const animation = document.querySelector('.trace.active + .packet').getAnimations()[0];
  return animation && { name: animation.animationName, state: animation.playState };
});

test('hero cycles through six steps with mixed-direction flow', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  const steps = page.locator('.satellite');
  await expect(steps).toHaveText(['WhatsApp', 'AI Agent', 'CRM', 'Calendar', 'Follow-up', 'Dashboard']);
  await expect(page.locator('[data-mode], .preview-mode')).toHaveCount(0);
  const titles = new Set();
  for (let i = 0; i < 6; i += 1) {
    await expect(steps.nth(i)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.step')).toHaveText(`0${i + 1} / 06`);
    expect(await activePacket(page)).toEqual({ name: i === 0 ? 'flow-in' : 'flow-out', state: 'running' });
    titles.add(await page.locator('.event-now strong').textContent());
    await page.clock.runFor(3850);
  }
  expect(titles.size).toBe(6);
  await expect(steps.first()).toHaveAttribute('aria-pressed', 'true');
});

test('the moving dot travels towards the hub for WhatsApp and away from it otherwise', async ({ page }) => {
  await page.goto('/');
  for (const [index, inward] of [[0, true], [1, false], [3, false], [5, false]]) {
    await page.locator('.satellite').nth(index).click();
    const [early, late] = await page.evaluate(() => {
      const packet = document.querySelector('.trace.active + .packet');
      const animation = packet.getAnimations()[0];
      const hub = document.querySelector('.hub').getBoundingClientRect();
      return [500, 1300].map(time => {
        animation.currentTime = time;
        const dot = packet.getBoundingClientRect();
        return Math.hypot(dot.x + dot.width / 2 - hub.x - hub.width / 2, dot.y + dot.height / 2 - hub.y - hub.height / 2);
      });
    });
    expect(late < early, `step ${index + 1}`).toBe(inward);
  }
});

test('hero steps can be previewed, selected, paused and resumed', async ({ page }) => {
  await page.goto('/');
  const [whatsapp, crm] = [page.locator('.satellite').nth(0), page.locator('.satellite').nth(2)];
  await crm.hover();
  await expect(page.locator('.event-now strong')).toHaveText('Lead saved in the CRM');
  await page.mouse.move(5, 500);
  await expect(whatsapp).toHaveAttribute('aria-pressed', 'true');
  await crm.focus();
  await page.keyboard.press('Enter');
  await expect(crm).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.event-now')).toHaveAttribute('aria-live', 'polite');
  expect((await activePacket(page)).state).toBe('paused');
  await page.getByRole('button', { name: 'Play demo' }).click();
  expect((await activePacket(page)).state).toBe('running');
  await page.getByRole('button', { name: 'Pause demo' }).click();
  expect((await activePacket(page)).state).toBe('paused');
});

test('hero does not animate when reduced motion is requested', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Play demo' })).toBeVisible();
  expect(await page.evaluate(() => document.querySelector('.journey').getAnimations({ subtree: true }).length)).toBe(0);
});

test('Neel appears once, in the planner, as a small image', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('img[src*="neel"]')).toHaveCount(1);
  const neel = page.locator('#planner .neel img');
  await neel.scrollIntoViewIfNeeded();
  expect(await neel.evaluate(image => image.complete && image.naturalWidth)).toBe(240);
  expect((await (await page.request.get('/assets/neel/neel-guide.webp')).body()).length).toBeLessThan(20000);
});

test('every planner combination gives a complete, honest brief', async ({ page }) => {
  test.slow(); // 4,200 combinations; WebKit needs more than 30 seconds on GitHub
  await page.goto('/');
  const outcome = await page.evaluate(() => {
    const form = document.querySelector('.plan-form');
    const brief = document.querySelector('.plan-brief');
    const inputs = name => [...form.elements[name]];
    const subsets = (items, max) => items.reduce((all, item) => all.concat(all.map(set => [...set, item])), [[]])
      .filter(set => set.length && set.length <= max);
    const found = [];
    let count = 0;
    let longest = 0;
    for (const industry of inputs('industry').map(input => input.value)) {
      for (const channels of subsets(inputs('channel').map(input => input.value), 4)) {
        for (const goals of subsets(inputs('goal').map(input => input.value), 4)) {
          form.elements.industry.value = industry;
          for (const input of inputs('channel')) input.checked = channels.includes(input.value);
          for (const input of inputs('goal')) {
            input.disabled = false;
            input.checked = goals.includes(input.value);
          }
          form.dispatchEvent(new Event('change'));
          count++;
          const id = [industry, channels, goals].join('/');
          const facts = [...brief.querySelectorAll('dt')].map(term => [term.textContent, term.nextSibling.textContent]);
          const testing = facts.find(([title]) => title === 'Needs testing first')?.[1] || '';
          const shown = facts.find(([title]) => title.startsWith('Demonstrated'))?.[1] || '';
          const cards = [...document.querySelectorAll('.planner .wf-card')].map(card => card.dataset.step);
          const expected = [...channels, 'record', ...goals, 'team'];
          const need = (condition, text) => { if (!condition) found.push(`${id}: ${text}`); };
          need(cards.join() === expected.join(), `cards ${cards}`);
          need(document.querySelectorAll('.planner .wf-link').length === channels.length + goals.length * 2, 'arrows');
          need(!/[{}]|undefined/.test(document.querySelector('.planner').textContent), 'unfilled text');
          need(!/\d+\s?%|₹|guarantee/i.test(brief.textContent), 'claims a result');
          need(industry === 'solar' || testing.includes('Adapting'), 'adaptation not disclosed');
          need(!channels.includes('phone') || testing.includes('AI calling'), 'AI calling not disclosed');
          need(!goals.includes('missed') || testing.includes('Reminder'), 'reminders not disclosed');
          need(!goals.includes('followup') || testing.includes('Follow-up'), 'follow-up not disclosed');
          need(!goals.includes('reply') || shown.includes('AI replies') === channels.includes('whatsapp'), 'AI reply status');
          need(!/website|email|phone|reminder|follow-up/i.test(shown), 'unverified item shown as demonstrated');
          const request = brief.querySelector('.button').href;
          longest = Math.max(longest, request.length);
          const names = [...form.querySelectorAll('input:checked + span')].map(node => node.textContent);
          need(names.every(name => decodeURIComponent(request).includes(name)), 'request misses a choice');
        }
      }
    }
    return { count, found: found.slice(0, 10), longest };
  });
  expect(outcome.found).toEqual([]);
  expect(outcome.count).toBe(5 * 15 * 56);
  expect(outcome.longest).toBeLessThan(1900); // some email apps cut longer links
});

test('the workflow updates with every choice', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.planner [data-wf="title"]')).toHaveText('Solar automation');
  expect(await cardIds(page)).toEqual(['whatsapp', 'website', 'record', 'reply', 'book', 'team']);
  const requests = [];
  // Browsers may fetch the tab icon late; that is not the demo sending anything.
  page.on('request', request => { if (!/favicon|apple-touch-icon/.test(request.url())) requests.push(request.url()); });
  await option(page, 'Healthcare').check();
  await option(page, 'Email').check();
  await option(page, 'Website').uncheck();
  await option(page, 'Reduce no-shows').check();
  await expect(page.locator('.planner [data-wf="title"]')).toHaveText('Healthcare automation');
  expect(await cardIds(page)).toEqual(['whatsapp', 'email', 'record', 'reply', 'book', 'missed', 'team']);
  await expect(page.locator('.planner [data-step="book"]')).toContainText('Book appointment');
  await expect(page.locator('.plan-summary')).toHaveText('Healthcare · WhatsApp, Email · Reply faster, Book more easily, Reduce no-shows');
  await expect(page.locator('.plan-brief')).toContainText('Medical questions always go to your staff');
  await expect(page.locator('.planner .wf-toolbar .badge')).toHaveText('Conceptual simulation');
  expect(requests).toEqual([]);
  await page.getByRole('link', { name: 'Try the healthcare concept' }).click();
  await expect(page.locator('[data-wf="title"]')).toHaveText('Clinic inquiry to appointment');
});

test('no more than four objectives can be chosen', async ({ page }) => {
  await page.goto('/');
  await choose(page, 'Solar', 'WhatsApp', 'Reply faster', 'Qualify inquiries', 'Book more easily', 'Reduce no-shows');
  await expect(page.locator('[data-planner-count]')).toHaveText('4 of 4 chosen. Remove one to swap.');
  await expect(option(page, 'Follow up on time')).toBeDisabled();
  await expect(option(page, 'See what is happening')).toBeDisabled();
  await option(page, 'Reply faster').uncheck();
  await option(page, 'See what is happening').check();
  await expect(option(page, 'Reply faster')).toBeDisabled();
});

test('an incomplete choice asks for the missing part and hides the request', async ({ page }) => {
  await page.goto('/');
  await choose(page, 'Solar');
  await expect(page.locator('.plan-summary')).toHaveText('Choose at least a channel and an objective to complete your brief.');
  await expect(page.locator('.plan-brief a')).toHaveCount(0);
  expect(await cardIds(page)).toEqual(['record', 'team']);
  await option(page, 'Email').check();
  await expect(page.locator('.plan-summary')).toHaveText('Choose at least an objective to complete your brief.');
});

test('the planner canvas runs, drags and resets', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const status = id => page.locator(`.planner [data-step="${id}"]`);
  await page.getByRole('button', { name: 'Run simulation' }).click();
  await expect(page.getByRole('button', { name: 'Run again' })).toBeVisible();
  for (const id of ['whatsapp', 'website', 'record', 'reply', 'book']) await expect(status(id)).toHaveAttribute('data-status', 'done');
  await expect(status('team')).toHaveAttribute('data-status', 'person');
  const left = () => status('record').evaluate(node => node.offsetLeft);
  const before = await left();
  await status('record').focus();
  await page.keyboard.press('ArrowRight');
  expect(await left()).toBeGreaterThan(before);
  await page.locator('.planner [data-wf="reset"]').click();
  expect(await left()).toBe(before);
  await expect(status('record')).toHaveAttribute('data-status', 'ready');
  // Changing a choice during a run stops that run.
  await page.getByRole('button', { name: 'Run simulation' }).click();
  await option(page, 'Email').check();
  await page.waitForTimeout(400);
  await expect(page.locator('.planner [data-status="ready"]')).toHaveCount(7);
});

test('only configured contact options are offered', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.plan-actions a')).toHaveText(['Request a consultation', 'Send on WhatsApp', 'Try the solar simulations']);
  await expect(page.getByRole('link', { name: 'Send on WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/919316246575\?text=/);
  await expect(page.locator('.plan-actions .button')).toHaveAttribute('href', /^mailto:hello@dhanjoro\.com\?subject=Consultation%20request/);
  await expect(page.locator('[data-contact="booking"]')).toBeHidden();
});

test('configured WhatsApp and booking links appear with the choices', async ({ page }) => {
  await useConfig(page, { email: 'test@example.com', whatsapp: '10000000000', bookingUrl: 'https://booking.example.com/consult' });
  await page.goto('/');
  const text = decodeURIComponent(await page.getByRole('link', { name: 'Send on WhatsApp' }).getAttribute('href'));
  expect(text).toContain('https://wa.me/10000000000?text=Hello DHANJORO');
  expect(text).toContain('Channels: WhatsApp, Website');
  expect(text).toContain('Objectives: Reply faster, Book more easily');
  await expect(page.getByRole('link', { name: 'Book a time' })).toHaveAttribute('href', 'https://booking.example.com/consult');
  await expect(page.locator('[data-contact="booking"]')).toHaveAttribute('href', 'https://booking.example.com/consult');
});

test('unsafe or invalid contact settings are ignored', async ({ page }) => {
  await useConfig(page, { email: 'test@example.com', whatsapp: 'call me', bookingUrl: 'javascript:alert(1)' });
  await page.goto('/');
  await expect(page.locator('.plan-actions a')).toHaveText(['Request a consultation', 'Try the solar simulations']);
  await expect(page.locator('[data-contact="booking"]')).toBeHidden();
});

for (const [path, width] of ['/', '/interactive-demos', '/solar-automation'].flatMap(p => [320, 700, 1024, 1280].map(w => [p, w]))) {
  test(`header CTA opens the planner from ${path} at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(path);
    if (width === 320) await page.locator('.top-open').click();
    const cta = page.locator('.topbar').getByRole('link', { name: 'Plan your automation' });
    await expect(cta).toHaveCount(1);
    expect((await cta.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await cta.click();
    await expect(page).toHaveURL(/#planner$/);
    await expect(page.locator('.plan-form')).toBeInViewport();
  });
}

for (const width of [320, 768, 960, 1024, 1280]) {
  test(`a full configuration is accessible and fits at ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await choose(page, 'Healthcare', 'WhatsApp', 'Website', 'Phone calls', 'Email', 'Reply faster', 'Qualify inquiries', 'Book more easily', 'Reduce no-shows');
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    const problems = await page.evaluate(() => {
      const box = node => node.getBoundingClientRect();
      const cards = [...document.querySelectorAll('.planner .wf-card')];
      const plane = box(document.querySelector('.planner .wf-plane'));
      const found = [];
      cards.forEach((card, index) => {
        const a = box(card);
        if (a.left < plane.left || a.right > plane.right || a.top < plane.top || a.bottom > plane.bottom) found.push(`${card.dataset.step} outside`);
        if (card.scrollWidth > card.clientWidth + 1) found.push(`${card.dataset.step} text cut`);
        for (const other of cards.slice(index + 1)) {
          const b = box(other);
          if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) found.push(`${card.dataset.step} overlaps ${other.dataset.step}`);
        }
      });
      // No arrow may pass behind a card it does not belong to.
      const record = cards.findIndex(card => card.dataset.step === 'record');
      const ends = [...cards.slice(0, record).map(card => [card, cards[record]]),
        ...cards.slice(record + 1, -1).flatMap(card => [[cards[record], card], [card, cards.at(-1)]])];
      [...document.querySelectorAll('.planner .wf-link')].forEach((path, index) => {
        for (let part = 0; part <= 1; part += 0.02) {
          const point = path.getPointAtLength(path.getTotalLength() * part);
          const [px, py] = [plane.left + point.x, plane.top + point.y];
          const hit = cards.find(card => !ends[index].includes(card) && px > box(card).left && px < box(card).right && py > box(card).top && py < box(card).bottom);
          if (hit) { found.push(`arrow ${index} crosses ${hit.dataset.step}`); break; }
        }
      });
      // Hero steps must not collide with each other or the hub, and labels must fit.
      const nodes = [...document.querySelectorAll('.hub, .satellite')];
      nodes.forEach((node, index) => {
        const a = box(node);
        if (node.scrollWidth > node.clientWidth + 1) found.push(`${node.textContent} text cut`);
        for (const other of nodes.slice(index + 1)) {
          const b = box(other);
          if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) found.push('hero collision');
        }
      });
      return found;
    });
    expect(problems).toEqual([]);
  });
}
