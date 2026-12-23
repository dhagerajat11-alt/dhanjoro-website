'use strict';
const toggle = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#navigation');
function closeMenu() {
  toggle?.setAttribute('aria-expanded', 'false');
  navigation?.classList.remove('is-open');
}
toggle?.addEventListener('click', () => {
  const open = toggle.getAttribute('aria-expanded') !== 'true';
  toggle.setAttribute('aria-expanded', String(open));
  navigation.classList.toggle('is-open', open);
});
navigation?.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && toggle?.getAttribute('aria-expanded') === 'true') { closeMenu(); toggle.focus(); } });
window.matchMedia('(min-width: 1101px)').addEventListener('change', closeMenu);
const config = window.DHANJORO_CONFIG || {};
const email = typeof config.email === 'string' ? config.email.trim() : '';
const whatsapp = typeof config.whatsapp === 'string' ? config.whatsapp.trim() : '';
const booking = typeof config.bookingUrl === 'string' ? config.bookingUrl.trim() : '';
const contacts = {
  email: /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email) ? `mailto:${email}` : '',
  whatsapp: /^[1-9]\d{7,14}$/.test(whatsapp) ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(config.whatsappMessage || '')}` : '',
  booking: /^https:\/\/[^\s/]+\.[^\s]+$/.test(booking) ? booking : ''
};
// Keep the navigation CTA label while using the central email configuration.
if (contacts.email) {
  document.querySelectorAll('[data-email-action]').forEach(link => {
    link.href = contacts.email;
  });
}
for (const [type, href] of Object.entries(contacts)) {
  if (!href) continue;
  document.querySelectorAll(`[data-contact="${type}"]`).forEach(link => {
    link.href = href;
    link.hidden = false;
    // Keep the space before an arrow icon, but add none before punctuation.
    if (type === 'email') link.firstChild.textContent = link.children.length ? `${email} ` : email;
  });
  document.querySelectorAll(`[data-placeholder="${type}"]`).forEach(element => { element.hidden = true; });
}
document.querySelectorAll('[data-year]').forEach(element => { element.textContent = new Date().getFullYear(); });
// The hero animation only starts with JavaScript, so it can always be paused.
const ecosystem = document.querySelector('[data-ecosystem]');
if (ecosystem && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const pause = ecosystem.querySelector('.eco-toggle');
  ecosystem.classList.add('is-animated');
  pause.hidden = false;
  pause.addEventListener('click', () => {
    const paused = ecosystem.classList.toggle('is-paused');
    pause.textContent = paused ? 'Play animation' : 'Pause animation';
  });
}
