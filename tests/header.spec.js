const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');

const pages = ['/', '/interactive-demos', '/solar-automation', '/privacy', '/terms', '/no-such-page'];
const trigger = (page, name) => page.locator('.top-trigger', { hasText: name });
const panel = (page, name) => trigger(page, name).locator('xpath=following-sibling::div');

test('dropdowns open on hover, cross the gap, and close after leaving', async ({ page }) => {
  await page.goto('/');
  await trigger(page, 'Services').hover();
  await expect(panel(page, 'Services')).toBeVisible();
  await expect(panel(page, 'Services').locator('a')).toHaveCount(7);
  const box = await panel(page, 'Services').boundingBox();
  await page.mouse.move(box.x + 60, box.y + 30, { steps: 12 });
  await page.waitForTimeout(300);
  await expect(panel(page, 'Services')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include('.topbar').analyze();
  expect(violations.map(v => v.id)).toEqual([]);
  await trigger(page, 'Demos').hover();
  await expect(panel(page, 'Demos')).toBeVisible();
  await expect(panel(page, 'Services')).toBeHidden();
  await page.mouse.move(20, 600);
  await expect(panel(page, 'Demos')).toBeHidden();
});

test('dropdowns work by click and keyboard', async ({ page }) => {
  await page.goto('/privacy');
  const services = trigger(page, 'Services');
  await services.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('link', { name: 'All services' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('link', { name: 'Business Workflow Automation' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(services).toBeFocused();
  await expect(panel(page, 'Services')).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(panel(page, 'Services')).toBeVisible();
  await page.locator('main').click({ position: { x: 5, y: 400 } });
  await expect(panel(page, 'Services')).toBeHidden();
  await services.click();
  await page.getByRole('link', { name: 'CRM Automation' }).click();
  await expect(page).toHaveURL(/#service-crm$/);
  await expect(page.locator('#service-crm')).toBeInViewport();
});

test('every header link leads to a real page and section, on every page', async ({ page }) => {
  for (const path of pages) {
    await page.goto(path);
    const links = await page.locator('.topbar a[href]:not([href^="mailto"])').evaluateAll(list => [...new Set(list.map(a => a.href))]);
    expect(links.length, path).toBe(14);
    for (const link of links) {
      const response = await page.request.get(link);
      expect(response.status(), link).toBe(200);
      const { hash } = new URL(link);
      if (hash) expect(await response.text(), link).toContain(`id="${hash.slice(1)}"`);
    }
  }
});

test('the header stays at the top while scrolling and does not cover a linked section', async ({ page }) => {
  for (const width of [375, 960, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('about:blank');
    await page.goto('/#approach');
    await expect(page.locator('#approach')).toBeInViewport();
    await expect.poll(() => page.evaluate(() => {
      const bar = document.querySelector('.topbar').getBoundingClientRect();
      const heading = document.querySelector('#approach h2').getBoundingClientRect();
      return bar.top === 0 && heading.top > bar.bottom && heading.top - bar.bottom < 200;
    }), `${width}px`).toBe(true);
  }
});

test('the header fits on one line at every width from phone to wide screen', async ({ page }) => {
  await page.goto('/');
  for (let width = 320; width <= 1600; width += width < 1100 ? 20 : 100) {
    await page.setViewportSize({ width, height: 800 });
    const { height, gaps, overflow } = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.top-inner > *')].map(node => node.getBoundingClientRect()).filter(box => box.width);
      return {
        height: document.querySelector('.topbar').offsetHeight,
        gaps: items.slice(1).map((box, index) => box.left - items[index].right),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(height, `${width}px`).toBeLessThanOrEqual(81);
    expect(Math.min(...gaps), `${width}px`).toBeGreaterThanOrEqual(12);
    expect(overflow, `${width}px`).toBe(0);
  }
});

test('resizing with a menu open leaves nothing stuck open', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 800 });
  await page.goto('/');
  await page.locator('.top-open').click();
  await trigger(page, 'Demos').click();
  await page.setViewportSize({ width: 1200, height: 800 });
  await expect(panel(page, 'Demos')).toBeHidden();
  await page.setViewportSize({ width: 700, height: 800 });
  await expect(page.locator('#navigation')).toBeHidden();
  await expect(page.locator('.top-open')).toHaveText('Menu');
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 1024, height: 768 } });
  test('one tap opens a dropdown and a second tap closes it', async ({ page }) => {
    await page.goto('/');
    await trigger(page, 'Services').tap();
    await expect(panel(page, 'Services')).toBeVisible();
    await trigger(page, 'Services').tap();
    await expect(panel(page, 'Services')).toBeHidden();
  });
});

// Nothing outside the hovered element may move, and the page may not change height.
for (const width of [375, 640, 768, 960, 1280, 1440]) {
  test(`hovering and changing descriptions moves nothing at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/interactive-demos', '/interactive-demos?demo=healthcare', '/solar-automation']) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const layout = () => page.evaluate(() => [document.documentElement.scrollHeight, document.documentElement.scrollWidth,
        ...[...document.querySelectorAll('main section, main h2, main h3, .service-card, .event, .plan-form, .wf-app, .sim-panel, footer')]
          .map(node => node.offsetTop * 1e5 + node.offsetHeight)].join());
      const before = await layout();
      const targets = page.locator('.top-item:visible, .top-trigger:visible, .top-cta:visible, .button:visible, .service-card, .satellite, .wf-card:visible, .plan-options label, .text-link:visible, footer a, .contact-link:visible');
      for (const target of await targets.all()) {
        await target.hover({ force: true });
        expect(await layout(), `${path} hover`).toBe(before);
      }
      for (const target of await page.locator('.satellite, .wf-card:visible').all()) {
        await target.evaluate(node => node.click());
        expect(await layout(), `${path} select ${await target.textContent()}`).toBe(before);
      }
    }
  });
}

test('brand colours: mint text never sits on a light background', async ({ page }) => {
  for (const path of pages) {
    await page.goto(path);
    const wrong = await page.evaluate(() => {
      const rgb = value => value.match(/[\d.]+/g).map(Number);
      const background = node => {
        for (let current = node; current; current = current.parentElement) {
          const style = getComputedStyle(current);
          const gradient = style.backgroundImage.match(/linear-gradient\([^r]*(rgb\([^)]*\))/);
          if (gradient) return rgb(gradient[1]);
          const colour = rgb(style.backgroundColor);
          if (colour.length === 3 || colour[3] > 0.9) return colour;
        }
        return [255, 255, 255];
      };
      return [...document.body.querySelectorAll('*')].filter(node => node.getClientRects().length && getComputedStyle(node).color === 'rgb(31, 199, 154)'
        && [...node.childNodes].some(child => child.nodeType === 3 && child.textContent.trim())
        && background(node).slice(0, 3).reduce((sum, part) => sum + part) > 400).map(node => node.textContent);
    });
    expect(wrong, path).toEqual([]);
    expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily), path).toMatch(/^Inter/);
    expect(await page.evaluate(() => document.fonts.check('16px Inter')), path).toBe(true);
  }
});
