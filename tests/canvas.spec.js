const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');

const PATH = '/interactive-demos';
const card = (page, id) => page.locator(`[data-step="${id}"]`);
// Position inside the canvas, so page scrolling does not matter.
const position = (page, id) => card(page, id).evaluate(node => ({ x: node.offsetLeft, y: node.offsetTop }));
const path = (page, index) => page.locator('.wf-link').nth(index).getAttribute('d');

async function open(page, { motion = 'reduce', width = 1280, demo } = {}) {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ reducedMotion: motion });
  await page.goto(demo ? `${PATH}?demo=${demo}` : PATH);
}
async function runToEnd(page) {
  await page.getByRole('button', { name: 'Run simulation' }).click();
  await expect(page.getByRole('button', { name: 'Run again' })).toBeEnabled({ timeout: 20000 });
}
// Every arrow must start and end on the border of the cards it joins.
async function expectLinksAttached(page) {
  const gaps = await page.evaluate(() => {
    const title = document.querySelector('[data-wf="title"]').textContent;
    const workflow = Object.values(window.DHANJORO_WORKFLOWS).find(item => item.title === title);
    const plane = document.querySelector('.wf-plane');
    const origin = { x: plane.getBoundingClientRect().x + plane.clientLeft, y: plane.getBoundingClientRect().y + plane.clientTop };
    return [...document.querySelectorAll('.wf-link')].flatMap((link, index) => [0, link.getTotalLength()].map((at, end) => {
      const point = link.getPointAtLength(at);
      const box = document.querySelector(`[data-step="${workflow.links[index][end]}"]`).getBoundingClientRect();
      const x = point.x + origin.x;
      const y = point.y + origin.y;
      const outside = Math.max(box.left - x, x - box.right, box.top - y, y - box.bottom);
      const inside = Math.min(x - box.left, box.right - x, y - box.top, box.bottom - y);
      return Math.max(outside, inside);
    }));
  });
  for (const gap of gaps) expect(Math.abs(gap)).toBeLessThan(1.5);
}

test('workflow definitions are consistent', async ({ page }) => {
  await open(page);
  const problems = await page.evaluate(() => Object.entries(window.DHANJORO_WORKFLOWS).flatMap(([name, workflow]) => {
    const ids = workflow.steps.map(step => step.id);
    const found = [];
    if (new Set(ids).size !== ids.length) found.push(`${name}: duplicate step id`);
    for (const id of workflow.links.flat()) if (!ids.includes(id)) found.push(`${name}: link to unknown step ${id}`);
    for (const scenario of workflow.scenarios) {
      const visited = new Set();
      for (const { step } of scenario.run) {
        if (!ids.includes(step)) found.push(`${name}/${scenario.id}: unknown step ${step}`);
        if (visited.size && !visited.has(step) && !workflow.links.some(([from, to]) => to === step && visited.has(from))) {
          found.push(`${name}/${scenario.id}: ${step} is not reachable`);
        }
        visited.add(step);
      }
    }
    return found;
  }));
  expect(problems).toEqual([]);
});

test('dragging a card moves its arrows and Reset restores the layout', async ({ page }) => {
  await open(page);
  // Keep the whole drag inside the window; Firefox automation reports false positions outside it.
  await page.locator('.wf-plane').evaluate(node => node.scrollIntoView({ block: 'center' }));
  await expectLinksAttached(page);
  const before = await card(page, 'reply').boundingBox();
  const [joined, separate] = [await path(page, 0), await path(page, 6)];
  await page.mouse.move(before.x + 60, before.y + 60);
  await page.mouse.down();
  await page.mouse.move(before.x + 90, before.y + 160, { steps: 5 });
  await page.mouse.up();
  const after = await card(page, 'reply').boundingBox();
  expect(after.x - before.x).toBeCloseTo(30, 0);
  expect(after.y - before.y).toBeCloseTo(100, 0);
  expect(await path(page, 0)).not.toBe(joined);
  expect(await path(page, 6)).toBe(separate);
  await expectLinksAttached(page);

  await page.getByRole('button', { name: 'Reset' }).click();
  expect(await path(page, 0)).toBe(joined);
});

test('cards cannot be dragged out of the canvas', async ({ page }) => {
  await open(page);
  const box = await card(page, 'inquiry').boundingBox();
  await page.mouse.move(box.x + 60, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(-400, -400, { steps: 4 });
  await page.mouse.up();
  const plane = await page.locator('.wf-plane').boundingBox();
  const moved = await card(page, 'inquiry').boundingBox();
  expect(moved.x).toBeGreaterThanOrEqual(plane.x);
  expect(moved.y).toBeGreaterThanOrEqual(plane.y);
});

test('cards move with the keyboard and with the move buttons', async ({ page }) => {
  await open(page);
  const start = await position(page, 'record');
  await card(page, 'record').focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(card(page, 'record')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-wf="details-title"]')).toHaveText('Save to Google Sheets');
  await page.getByRole('button', { name: 'Move right' }).click();
  const end = await position(page, 'record');
  expect(end.y - start.y).toBeCloseTo(-16, -1);
  expect(end.x - start.x).toBeCloseTo(24, -1);
  await expectLinksAttached(page);
});

const outcomes = [
  ['solar', 'Homeowner, ready for a survey', { booking: 'done', followup: 'skipped', dashboard: 'done', callback: 'unused' }],
  ['solar', 'Homeowner who moves the visit', { booking: 'done', followup: 'unused', dashboard: 'done', callback: 'unused' }],
  ['solar', 'Business that needs a callback', { callback: 'person', booking: 'unused', dashboard: 'done' }],
  ['healthcare', 'Patient books and attends', { booking: 'done', reminder: 'done', report: 'done', missed: 'unused', reception: 'unused' }],
  ['healthcare', 'Patient needs another time', { reschedule: 'done', report: 'done', missed: 'unused' }],
  ['healthcare', 'Patient misses the appointment', { missed: 'done', reception: 'person', report: 'done' }],
  ['healthcare', 'Patient asks a medical question', { reception: 'person', booking: 'unused', reminder: 'unused' }],
];
for (const [demo, scenario, statuses] of outcomes) {
  test(`run ${demo}: ${scenario}`, async ({ page }) => {
    await open(page, { demo });
    const requests = [];
    // Browsers may fetch the tab icon late; that is not the demo sending anything.
    page.on('request', request => { if (!/favicon|apple-touch-icon/.test(request.url())) requests.push(request.url()); });
    await page.getByLabel('Sample customer').selectOption(scenario);
    await runToEnd(page);
    for (const [id, status] of Object.entries(statuses)) await expect(card(page, id)).toHaveAttribute('data-status', status);
    const steps = await page.evaluate(([id, name]) => window.DHANJORO_WORKFLOWS[id].scenarios.find(s => s.name === name).run.length, [demo, scenario]);
    await expect(page.locator('.wf-log p')).toHaveCount(steps + 3);
    await expect(page.locator('.wf-log .is-outcome')).toContainText('Business outcome');
    await expect(page.locator('.wf-log p').last()).toContainText('No real messages');
    expect(requests).toEqual([]);
  });
}

test('the sample customer menu keeps its dark style in every browser', async ({ page }) => {
  await open(page);
  const style = await page.getByLabel('Sample customer').evaluate(node => {
    const { appearance, backgroundColor, color } = getComputedStyle(node);
    return { appearance, backgroundColor, color };
  });
  expect(style).toEqual({ appearance: 'none', backgroundColor: 'rgb(16, 37, 59)', color: 'rgb(255, 255, 255)' });
});

test('healthcare is labelled as a concept throughout', async ({ page }) => {
  await open(page, { demo: 'healthcare' });
  await expect(page.locator('.wf-toolbar .badge')).toHaveText('Conceptual simulation');
  await expect(page.locator('[data-wf="note"]')).toContainText('no medical advice');
  for (const step of await page.locator('.wf-card').all()) {
    await step.click();
    await expect(page.locator('.wf-details .badge')).toHaveText('Concept only');
  }
  await page.getByRole('button', { name: 'Solar', exact: true }).click();
  await expect(page.locator('.wf-toolbar .badge')).toHaveText('Simulation');
});

test('the run is animated and arrows follow a card dragged during it', async ({ page }) => {
  await open(page, { motion: 'no-preference' });
  await page.getByRole('button', { name: 'Run simulation' }).click();
  await expect(card(page, 'inquiry')).toHaveAttribute('data-status', 'running');
  await expect(page.locator('.wf-token')).toHaveCount(1);
  const box = await card(page, 'qualify').boundingBox();
  await page.mouse.move(box.x + 60, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, box.y - 20, { steps: 5 });
  await page.mouse.up();
  await expectLinksAttached(page);
  await expect(page.getByRole('button', { name: 'Run again' })).toBeEnabled({ timeout: 20000 });
});

test('Reset during a run stops it cleanly', async ({ page }) => {
  await open(page, { motion: 'no-preference' });
  await page.getByRole('button', { name: 'Run simulation' }).click();
  await expect(card(page, 'reply')).toHaveAttribute('data-status', 'running');
  await page.getByRole('button', { name: 'Reset' }).click();
  await page.waitForTimeout(1500); // longer than one step
  await expect(page.locator('.wf-card[data-status="ready"]')).toHaveCount(9);
  await expect(page.locator('.wf-token')).toHaveCount(0);
  await expect(page.locator('.wf-log p')).toHaveText(['Press Run to see a sample log.']);
  await expect(page.getByRole('button', { name: 'Run simulation' })).toBeEnabled();
});

for (const [demo, width] of ['solar', 'healthcare'].flatMap(id => [320, 768, 960, 1024, 1160, 1440].map(size => [id, size]))) {
  test(`${demo} canvas at ${width}px: no overlaps, arrows attached, accessible after a run`, async ({ page }) => {
    await open(page, { width, demo });
    const overlaps = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll('.wf-card')].map(node => node.getBoundingClientRect());
      return boxes.flatMap((a, i) => boxes.slice(i + 1).filter(b => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)).length;
    });
    expect(overlaps).toBe(0);
    await expectLinksAttached(page);
    await runToEnd(page);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
  });
}

test('resizing between layouts keeps arrows attached and moved cards in place', async ({ page }) => {
  await open(page);
  await card(page, 'reply').focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown');
  const moved = await position(page, 'reply');
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(page.locator('[data-layout="tall"]')).toHaveCount(1);
  await page.waitForTimeout(100);
  await expectLinksAttached(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.locator('[data-layout="wide"]')).toHaveCount(1);
  await expect.poll(() => position(page, 'reply')).toEqual(moved);
  await expectLinksAttached(page);
});

test.describe('touch', () => {
  test.use({ hasTouch: true });
  test('only the grip drags, so swiping a card scrolls the page', async ({ page }) => {
    await open(page, { width: 375 });
    const target = card(page, 'route');
    const before = await target.boundingBox();
    const swipe = (selector, dy) => target.evaluate((node, [inner, distance]) => {
      const from = inner ? node.querySelector(inner) : node;
      node.setPointerCapture = () => {};
      const fire = (type, y) => from.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId: 1, button: 0, clientX: 50, clientY: y }));
      fire('pointerdown', 100);
      fire('pointermove', 100 + distance);
      fire('pointerup', 100 + distance);
    }, [selector, dy]);
    await swipe('.wf-title', 40);
    expect((await target.boundingBox()).y).toBeCloseTo(before.y, 0);
    await swipe('.wf-grip', 40);
    expect((await target.boundingBox()).y - before.y).toBeCloseTo(40, 0);
  });
});

test('another industry works from data alone', async ({ page }) => {
  await page.route('**/assets/workflows.js', async route => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: `${await response.text()}
        window.DHANJORO_WORKFLOWS.calls = { name: 'Test calls', title: 'Test call flow', label: 'Test', note: 'Test', measure: ['Test'],
          steps: [
            { id: 'a', title: 'Incoming call', kind: 'call', stage: 'concept', wide: [0, 0], tall: [0, 0], about: 'Test' },
            { id: 'b', title: 'Transfer', kind: 'person', stage: 'concept', wide: [1, 1], tall: [1, 1], about: 'Test' }],
          links: [['a', 'b']],
          scenarios: [{ id: 's', name: 'Test caller', outcome: 'Test', run: [{ step: 'a', log: 'Call' }, { step: 'b', log: 'Transferred', result: 'person' }] }] };`,
    });
  });
  await open(page);
  await page.getByRole('button', { name: 'Test calls' }).click();
  await expect(page.locator('.wf-card')).toHaveCount(2);
  await expect(page.locator('.wf-details .badge')).toHaveText('Concept only');
  await runToEnd(page);
  await expect(card(page, 'b')).toHaveAttribute('data-status', 'person');
});

test('the demo hub is labelled, multi-industry and linked from the navigation', async ({ page }) => {
  for (const from of ['/', '/solar-automation']) {
    await page.goto(from);
    const navigation = page.locator('#navigation');
    await expect(navigation.getByRole('link', { name: 'Solar', exact: true })).toHaveCount(0);
    await navigation.getByRole('button', { name: 'Demos' }).click();
    await navigation.getByRole('link', { name: 'Interactive demos' }).click();
    await expect(page).toHaveURL(/\/interactive-demos$/);
  }
  await expect(page.locator('.wf-notice')).toContainText('This is a simulation');
  await expect(page.locator('.wf-toolbar .badge')).toHaveText('Simulation');
  await expect(page.locator('.demo-list h3')).toHaveText([/^Solar\s+Simulation available$/, /^Healthcare\s+Conceptual simulation$/, /^Automotive\s+Planned$/, /^Real estate\s+Planned$/, /^AI calling\s+Planned$/]);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('a written summary replaces the canvas', async ({ page }) => {
    await page.goto(PATH);
    await expect(page.locator('.wf-fallback')).toHaveCount(2);
    await expect(page.locator('.wf-fallback').first()).toBeVisible();
    await expect(page.locator('.wf-app')).toBeHidden();
  });
});
