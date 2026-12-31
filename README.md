# DHANJORO website

Static website for DHANJORO, an India-based AI automation agency: plain HTML, CSS and JavaScript with no build step or runtime dependencies.

> This repository is public. Never commit secrets, client data or private contact details.

## Files

- `index.html`, `privacy.html`, `terms.html`, `404.html`: pages. When the privacy policy or terms change, update the effective date on the page.
- `solar-automation.html`, `assets/solar.js`, `assets/solar.css`: solar page and its scripted simulations. They use sample data only and send or store nothing; keep the on-page disclaimer accurate if that changes. Routing rules are in `routeFor`.
- `interactive-demos.html`, `assets/workflow-canvas.js`, `assets/workflow-canvas.css`: the demo hub and its reusable canvas.
- `assets/workflows.js`: one data entry per industry demo. Add an entry here to add a demo; the format is documented at the top of the file, and tests check every entry. Also update the industry list on the page.
- `assets/planner.js`: the homepage Automation Planner. It turns choices into a workflow for `workflow-canvas.js`. Its rules mark each capability as demonstrated or needing testing; keep them true.
- `assets/config.js`: public contact settings. `whatsapp` takes the country code and number, digits only. While it is blank, the site shows an availability message instead of a broken link. The email address and WhatsApp number are also written in the HTML for visitors without JavaScript, so change both.
- Social links: in the footer of every page and in `sameAs` in `index.html`; change both. Icons are from Simple Icons (CC0).
- `assets/brand/`, `assets/fonts/`, `assets/neel/`: official logo files, a Latin subset of Inter (SIL Open Font License) and the Neel illustration. Colours are variables at the top of `assets/styles.css`; use mint on navy only, never on white.
- `assets/styles.css`, `assets/main.js`: styles, mobile menu, contact links and copyright year.
- `_headers`, `_redirects`: Cloudflare Pages response headers, and rules that keep project files off the public site.
- `scripts/`, `tests/`: development checks only.

Email links are wrapped in `<!--email_off-->` so that Cloudflare's email obfuscation does not break them for visitors without JavaScript.

## Preview locally

```sh
python3 -m http.server 8000
```

This simple server ignores `_headers` and `_redirects`. The browser tests use Cloudflare's local emulator, which applies them.

## Checks

```sh
for file in assets/*.js; do node --check "$file"; done
python3 scripts/validate.py
cd tests && npm ci && npx playwright install chromium && npm test
```

GitHub Actions runs the same checks on pull requests and on pushes to `preview` and `claude/**`.

## Deployment

Cloudflare Pages publishes the repository root of `preview` to <https://dhanjoro.com>. **Treat every push to `preview` as a production release**: work on another branch and merge only after review.

When adding a page, add it to `sitemap.xml` if it should be indexed, and set its canonical URL without `.html`, because Cloudflare redirects `/name.html` to `/name`. Any new top-level file or folder that is not part of the site must be blocked in `_redirects`; the validator enforces this.

Loading anything from another domain (analytics, booking widgets, fonts) needs a matching change to the Content-Security-Policy in `_headers` and a review of the privacy policy.

## Outstanding decisions

- Solar is labelled a working prototype undergoing live validation. Change that wording only when the validation is finished.
- Privacy policy and terms: in effect since 26 December 2026. Keep the stated 12-month retention and 30-day reply times true.
- Whether Cloudflare Web Analytics should stay enabled. The policy discloses it.
- WhatsApp: the number is configured. Before sending automated messages, set up opt-in, opt-out and human handoff in line with current Meta rules.
