# VAYLORA AI website

A dependency-free, responsive static website for an India-based AI automation agency. HTML, CSS, and vanilla JavaScript; no build step, third-party fonts, trackers, cookies, paid services, or backend.

## Preview

From `/workspace/vaylora-website` (or your local checkout):

```sh
python3 -m http.server 8000 --bind 0.0.0.0
```

Open port 8000 using your development environment's supported preview feature, or visit `http://localhost:8000` on your own computer. Stop with Ctrl+C. Python 3 is only a preview tool; production needs a static host. Do not use its development server as your public production server.

## Files and editing

- `index.html`: main page content, navigation, services, industries, and agency description.
- `terms.html`: editable website Terms of Service draft; review operator, effective date, law, and dispute handling before launch.
- `privacy.html`: editable privacy policy **draft**, intentionally marked `noindex, follow` until reviewed.
- `assets/config.js`: public contact settings. The supplied email is `dhagerajat11@gmail.com`; confirm you control it and can receive inquiries. Change `email` to your business inbox and `whatsapp` to your actual WhatsApp business number with country code, digits only (no plus sign or spaces). Edit `whatsappMessage` as desired. Blank or invalid settings retain honest “available soon” messages; they never create fake working links. Privacy email uses the same inbox, so ensure it handles privacy requests.
- `assets/styles.css`: colors (CSS variables at the top), desktop/mobile layouts, and motion preferences.
- `assets/main.js`: accessible mobile navigation, contact link activation, and current copyright year.
- `assets/favicon.svg`: editable vector brand mark.
- `robots.txt`: basic crawler access. It is not access control.

No contact form is present. Email opens the visitor's mail client; WhatsApp opens `wa.me`. Real message delivery depends on correctly configured, working accounts. Nothing is stored or submitted by this website. Contact details in JavaScript are public, never secret. With JavaScript disabled, all content and privacy text remain readable and contact availability messages remain visible; at mobile widths, use the footer section links.

## Required before publishing

1. Confirm access to the supplied Gmail inbox and supply a WhatsApp Business number in `assets/config.js`. Test both links with real accounts. Do not publish “available soon” messages if you need live business inquiries.
2. Operator details have been supplied: Rajat Dhananjay Dhage operates an Indian sole proprietorship trading as VAYLORA.AI, a Udyam-registered micro enterprise based in Nagpur, Maharashtra, India. Confirm any additional legally required business/contact disclosures. No registration, address, phone, client, or performance claims have been invented.
3. Have the Privacy Policy and Terms of Service reviewed and customized for actual practices and applicable Indian/other law: effective date, operator, privacy/grievance contact where applicable, hosting/email/messaging providers, lawful grounds, retention/deletion, rights handling, and international transfers. After review, remove the draft notice and the `noindex` meta tag. Do not leave unresolved draft text in the published policy.
4. Confirm actual service scope and delivery capability. WhatsApp work may require Meta account approval, consent, templates, and platform compliance. This website does not guarantee onboarding or imply Meta partnership. Healthcare examples refer to administrative routing, not medical advice.
5. Choose your host and connect a domain you control. `vaylora.ai` is the intended future domain; ownership and availability are not assumed. After the domain is active with HTTPS, add canonical links and `og:url` to each page using its real URL; create a sitemap and reference it in `robots.txt`. An optional real social preview image can then be added with an absolute `og:image` URL. No preview domain is hard-coded.
6. Recheck the deployed site on mobile/desktop, keyboard navigation, and actual contact links. Add consent/privacy handling before introducing any analytics, forms, or trackers.

## Deploy without a build

Choose one static host; upload the repository's website files as-is, with `index.html` at the publish root.

**Recommended: Cloudflare Pages Free**, because it supports a private GitHub source repository without making the source public. GitHub Pages for private repositories may require a paid GitHub plan; check your account before choosing it. A free `pages.dev` address is sufficient for a first launch; purchasing `vaylora.ai` is optional and separate.

When you explicitly decide to deploy (not performed by this review):

1. Sign in to Cloudflare → Workers & Pages → create a Pages project → connect GitHub. Grant access only to `vaylora-website`.
2. Choose `preview` as the production branch if you want to keep `main` unchanged. Future pushes to this branch will then deploy automatically; do not connect it until launch blockers are resolved.
3. Select framework **None**, leave the build command empty, and set build output directory to `.` (the repository root). No packages, secrets, or environment variables are needed.
4. Deploy, confirm HTTPS, and test all three pages, mobile navigation, and mailto links on the resulting `pages.dev` address. The website becomes public even though its repository stays private.
5. Later, connect a domain you control through Pages → Custom domains and follow the host's DNS instructions. Set canonical URLs, `og:url`, and a sitemap only after the final public URL is known. Do not imply ownership of `vaylora.ai` before confirming it.

A successful local preview does not mean anything has been pushed, deployed, or connected to a domain.

## Validation

```sh
node --check assets/config.js
node --check assets/main.js
python3 scripts/validate.py
```

The dependency-free validator checks local HTML links/assets, fragment targets, duplicate IDs, document metadata, and main landmarks. It does not claim to test browser layout, legal compliance, message delivery, or screen-reader behavior. Manually check widths around 375px, 768px, and 1440px, menu keyboard operation (including Escape), zoom, visible focus, and reduced motion. Re-run validation after edits.

### Implementation validation

Validated with Chromium at 375px, 768px, and 1440px: no horizontal overflow, working mobile menu links and Escape dismissal, and readable privacy page. Browser-only configuration overrides verified email and WhatsApp link generation without placing invented contact details in site files. JavaScript syntax and the structural validator passed. No browser runtime errors occurred during the final contact checks. Message delivery, legal review, hosting deployment, and domain setup remain outside these local checks.

## Business-readiness and Meta / WhatsApp checklist

The existing website design displays **VAYLORA AI**; the legal pages identify the proprietor-supplied trading name **VAYLORA.AI** and operator Rajat Dhananjay Dhage. The business is an Indian sole proprietorship, Udyam-registered as a micro enterprise, based in Nagpur, Maharashtra, India. These supplied details have not been independently checked against a registration document and do not imply Meta verification or WhatsApp approval. No platform account, verification request, DNS record, or deployment was created during this review.

Before launch, supply or confirm:

- Any additional legally required postal address or business disclosures beyond the supplied city/state/country. No registration number or street address has been supplied or added. Decide whether a grievance contact is required; none has been appointed by this website. Match authentic supporting documents and account details in Meta; do not invent a registration to qualify.
- Control of `dhagerajat11@gmail.com`, receipt of test messages, and whether this inbox will handle privacy requests. Link generation does not prove inbox ownership or email delivery.
- A WhatsApp Business number you control, in international digits-only format, plus the account/integration approach. Until supplied, WhatsApp correctly remains an availability notice rather than a working contact button.
- Hosting choice, actual public HTTPS URL/domain ownership, and completed legal review of both draft pages. Supply effective dates, actual providers (Gmail/Google is known; hosting and WhatsApp provider are not finalized), retention/deletion periods, lawful processing grounds, rights-request handling, applicable law, and dispute process. Remove draft notices and `noindex` only after review.
- For messaging: documented purpose-specific opt-in, an opt-out and human escalation process, privacy disclosures, and appropriate contracts/access controls. Follow current WhatsApp messaging, template, and service-window rules where applicable; confirm current requirements in your Meta account before implementing. Do not upload client/customer data without authorization.

For future onboarding, use the same accurate business identity in the website, Meta Business Portfolio, and WhatsApp business profile. Supply a reachable support email and real business number, public privacy/terms URLs, and domain verification or authentic business documents only when requested by the relevant product. Public Gmail is usable for site inquiries but does not prove domain ownership. Verification eligibility and approval are determined by Meta, not by this website.

Official starting points (requirements may change): [Meta Business Help](https://www.facebook.com/business/help), [WhatsApp Business Messaging Policy](https://business.whatsapp.com/policy), and [WhatsApp Business Terms](https://www.whatsapp.com/legal/business-terms).

No live contact form or messaging integration exists. The hero and footer contact links navigate to the contact section; “Let’s talk” and the displayed Gmail link open an email draft. WhatsApp intentionally remains unavailable pending a real number. Draft legal pages improve transparency but are not launch-ready legal advice.

### Business-readiness review validation

On 2026-10-30, Chromium checks passed on home, privacy, and terms pages at 320px, 375px, 768px, and 1440px: no horizontal overflow; Gmail mailto targets on all relevant links; mobile menu navigation and Escape dismissal; hero contact navigation; unavailable WhatsApp correctly hidden. Keyboard skip-link focus and reduced-motion behavior passed, with no JavaScript runtime errors. The three-page structural validator and both JavaScript syntax checks passed. CSS and the approved design were unchanged apart from adding the requested legal navigation link. This is a basic accessibility check, not a full WCAG audit or screen-reader certification. Email sending/inbox receipt and Meta/WhatsApp account approval were not tested or claimed.

## Remaining legal decisions — operator update

The proprietor supplied the operator identity, sole-proprietorship trading name VAYLORA.AI, Udyam micro-enterprise status, Nagpur location, and contact email. Only these facts were added to the policy identity blocks; this is not approval of either policy. Both remain drafts with `noindex` and an explicitly pending effective date. **30 October 2026 has not been used as a publication/effective date**, because publication approval has not been supplied.

Before approving the policies, decide and document:

- Actual hosting, email, messaging, and other processing providers; their logging/data practices, recipients, international transfers, and any required contractual safeguards.
- Retention periods, deletion procedures, and applicable retention obligations for inquiries and technical logs. No periods have been selected.
- Applicable lawful grounds and consent requirements for each processing purpose, including any future marketing or automation.
- Privacy-request verification and handling, applicable response deadlines, grievance arrangements where required, and whether the supplied Gmail inbox handles these requests. No officer or deadline is invented.
- Applicable law, mandatory rights, dispute procedure, and any jurisdiction provisions after legal review. The Nagpur location alone does not select a legal jurisdiction.
- Any required address/registration disclosures, age-related obligations, and actual operational security measures. Udyam status does not establish a separate incorporated company or a security guarantee.
- For future WhatsApp use: a controlled business number, provider/account setup, consent, opt-out/human escalation, and required platform permissions. No approval is assumed.
- Final policy approval and effective dates; remove draft notices and indexing restrictions only after approval. Project fees, cancellation, support, liability, and data-processing terms still require separate client agreements.

Existing styles, scripts, contact configuration, and navigation are unchanged by this operator-only update. Working email remains `dhagerajat11@gmail.com`. No deployment is authorized by this update.
