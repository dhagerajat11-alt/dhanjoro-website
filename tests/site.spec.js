const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');

const EMAIL = 'hello@dhanjoro.com';
const pages = ['/', '/interactive-demos', '/solar-automation', '/privacy', '/terms', '/no-such-page'];

test.describe('hosting behaviour', () => {
  test('existing URLs keep working', async ({ request }) => {
    for (const path of ['/', '/index.html', '/privacy.html', '/privacy', '/terms.html', '/terms',
      '/interactive-demos.html', '/interactive-demos', '/solar-automation.html', '/solar-automation',
      '/robots.txt', '/sitemap.xml', '/assets/config.js', '/assets/dhanjoro-favicon.svg', '/assets/brand/favicon.ico',
      '/assets/brand/apple-touch-icon.png', '/assets/fonts/inter-latin.woff2']) {
      expect((await request.get(path)).status(), path).toBe(200);
    }
  });

  test('unknown URLs return a real 404 page', async ({ request }) => {
    for (const path of ['/no-such-page', '/deep/missing/page']) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(404);
      expect(await response.text()).toContain('Page not found');
    }
  });

  test('project files are not public', async ({ request }) => {
    for (const path of ['/README.md', '/scripts/validate.py', '/tests/package.json',
      '/.github/workflows/checks.yml', '/.gitignore']) {
      expect((await request.get(path)).status(), path).toBe(404);
    }
  });

  test('security headers are sent', async ({ request }) => {
    const headers = (await request.get('/')).headers();
    expect(headers['content-security-policy']).toContain("default-src 'none'");
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['strict-transport-security']).toContain('max-age=');
    expect((await request.get('/assets/brand/share.jpg')).headers()['content-type']).toBe('image/jpeg');
  });
});

for (const path of pages) {
  for (const width of [320, 375, 480, 640, 768, 861, 960, 1024, 1280, 1440, 1920]) {
    test(`${path} at ${width}px: layout, readability, accessibility`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {
        // The browser logs the expected 404 status as an error.
        if (message.type() === 'error' && !message.text().includes('status of 404')) errors.push(message.text());
      });
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' }); // measure final colours, not a fade
      await page.goto(path);

      const layout = await page.evaluate(() => {
        const visible = element => element.getClientRects().length > 0;
        const text = [...document.body.querySelectorAll('*')].filter(element => visible(element)
          && [...element.childNodes].some(node => node.nodeType === 3 && node.textContent.trim()));
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          clipped: text.filter(element => {
            const box = element.getBoundingClientRect();
            return !element.closest('.skip-link') && (box.left < -1 || box.right > innerWidth + 1);
          }).map(element => element.textContent.trim()),
          small: text.filter(element => parseFloat(getComputedStyle(element).fontSize) < 12)
            .map(element => element.textContent.trim()),
        };
      });
      expect(layout).toEqual({ overflow: 0, clipped: [], small: [] });

      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
      expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}

test('mobile menu opens, navigates and closes with Escape', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/');
  const toggle = page.locator('.top-open');
  const navigation = page.locator('#navigation');
  await expect(navigation).toBeHidden();
  await toggle.click();
  await expect(navigation).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const services = navigation.getByRole('button', { name: 'Services' });
  await services.click();
  await expect(services).toHaveAttribute('aria-expanded', 'true');
  for (const link of await navigation.locator('a:visible, button:visible').all()) {
    expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  await page.keyboard.press('Escape');
  await expect(services).toHaveAttribute('aria-expanded', 'false');
  await expect(services).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(navigation).toBeHidden();
  await expect(toggle).toBeFocused();
  await toggle.click();
  await services.click();
  await navigation.getByRole('link', { name: 'All services' }).click();
  await expect(page).toHaveURL(/#services$/);
  await expect(navigation).toBeHidden();
});

test('contact links use the configured email and WhatsApp number', async ({ page }) => {
  for (const path of ['/', '/interactive-demos', '/solar-automation', '/privacy', '/terms']) {
    await page.goto(path);
    const links = page.locator('[data-contact="email"], [data-email-action]');
    expect(await links.count()).toBeGreaterThan(0);
    for (const link of await links.all()) await expect(link).toHaveAttribute('href', `mailto:${EMAIL}`);
  }
  await expect(page.getByText(`email ${EMAIL}. This website`)).toBeVisible();
  await page.goto('/');
  for (const path of ['/', '/interactive-demos', '/solar-automation']) {
    await page.goto(path);
    const link = page.locator('[data-contact="whatsapp"]');
    await expect(link).toHaveAttribute('href', /^https:\/\/wa\.me\/919316246575\?text=Hello%20DHANJORO/);
    await expect(link).toHaveAttribute('rel', /noopener/);
    await expect(page.getByText('+91 93162 46575')).toBeVisible();
    await expect(page.locator('[data-placeholder="whatsapp"]')).toBeHidden();
  }
});

test('without a WhatsApp number the site says so instead of linking', async ({ page }) => {
  await page.route('**/assets/config.js', route => route.fulfill({
    contentType: 'application/javascript', body: "window.DHANJORO_CONFIG = { email: 'test@example.com', whatsapp: '' };",
  }));
  await page.goto('/');
  await expect(page.locator('[data-contact="whatsapp"]')).toBeHidden();
  await expect(page.locator('.wa-number')).toBeHidden();
  await expect(page.locator('[data-placeholder="whatsapp"]')).toBeVisible();
});

test('a configured WhatsApp number activates the link', async ({ page }) => {
  await page.route('**/assets/config.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: "window.DHANJORO_CONFIG = { email: 'test@example.com', whatsapp: '10000000000', whatsappMessage: 'Hi there' };",
  }));
  await page.goto('/');
  await expect(page.locator('[data-contact="whatsapp"]')).toHaveAttribute('href', 'https://wa.me/10000000000?text=Hi%20there');
  await expect(page.locator('[data-placeholder="whatsapp"]')).toBeHidden();
  await expect(page.locator('[data-contact="email"]')).toHaveText('test@example.com');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 375, height: 800 } });
  test('navigation and email remain usable', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.top-open')).toBeHidden();
    await expect(page.locator('.control')).toBeHidden();
    for (const link of await page.locator('#navigation a').all()) await expect(link).toBeVisible();
    await expect(page.locator('[data-contact="email"]')).toHaveAttribute('href', `mailto:${EMAIL}`);
    await expect(page.locator('[data-contact="whatsapp"]')).toHaveAttribute('href', 'https://wa.me/919316246575');
  });
});

test('legal pages contain no drafting notes', async ({ page }) => {
  for (const path of ['/privacy', '/terms']) {
    await page.goto(path);
    await expect(page.locator('main')).not.toContainText(/draft|before launch|must be (reviewed|confirmed)|pending|before this policy/i);
  }
  await page.goto('/privacy');
  for (const text of ['Zoho Mail', '12 months', '30 days', 'Automation Planner']) await expect(page.locator('main')).toContainText(text);
  await page.goto('/terms');
  await expect(page.locator('main')).toContainText('laws of India');
});

const SOCIAL = {
  Instagram: 'https://www.instagram.com/dhanjoro/',
  LinkedIn: 'https://www.linkedin.com/company/dhanjoro/',
  Facebook: 'https://www.facebook.com/people/Dhanjoro/61598442530318/',
};
test('every footer links to the official social profiles', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const path of ['/', '/interactive-demos', '/solar-automation', '/privacy', '/terms', '/no-such-page']) {
    await page.goto(path);
    await expect(page.locator('footer .social-links a')).toHaveCount(3);
    for (const [name, url] of Object.entries(SOCIAL)) {
      const link = page.getByRole('link', { name: `DHANJORO on ${name} (opens in a new tab)` });
      await expect(link).toHaveAttribute('href', url);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      const box = await link.boundingBox();
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    }
  }
  await page.goto('/');
  const data = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  expect(data.sameAs).toEqual(Object.values(SOCIAL));
});
