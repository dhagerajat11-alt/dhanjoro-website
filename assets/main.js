'use strict';
/* Header: hover or click dropdowns on wide screens, a menu button below 861px.
   Panels are positioned over the page, so opening one never moves content. */
(() => {
  const bar = document.querySelector('.topbar');
  if (!bar) return;
  const menu = bar.querySelector('.top-links');
  const opener = bar.querySelector('.top-open');
  const groups = [...bar.querySelectorAll('.top-group')];
  const wide = window.matchMedia('(min-width: 861px)');
  const canHover = window.matchMedia('(any-hover: hover)');
  const trigger = group => group.querySelector('.top-trigger');
  const panel = group => group.querySelector('.top-panel');
  let current = null;
  let pinned = false; // opened by click or keyboard, so it stays when the pointer leaves
  let timer;

  function show(group, pin = false) {
    clearTimeout(timer);
    current = group;
    pinned = pin;
    for (const item of groups) {
      trigger(item).setAttribute('aria-expanded', String(item === group));
      panel(item).hidden = item !== group;
    }
  }
  function setMenu(open) {
    show(null);
    opener.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
    opener.querySelector('span').textContent = open ? 'Close' : 'Menu';
  }

  for (const group of groups) {
    const hovering = event => event.pointerType === 'mouse' && wide.matches && canHover.matches;
    group.addEventListener('pointerenter', event => {
      if (!hovering(event)) return;
      if (current === group) clearTimeout(timer);
      else show(group);
    });
    group.addEventListener('pointerleave', event => {
      if (!hovering(event) || current !== group || pinned || panel(group).contains(document.activeElement)) return;
      clearTimeout(timer);
      timer = setTimeout(() => show(null), 160);
    });
    trigger(group).addEventListener('click', () => show(current === group && pinned ? null : group, true));
    trigger(group).addEventListener('keydown', event => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      show(group, true);
      [...panel(group).children].at(event.key === 'ArrowDown' ? 0 : -1).focus();
    });
    panel(group).addEventListener('keydown', event => {
      const links = [...panel(group).children];
      const index = links.indexOf(event.target.closest('a'));
      const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: links.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      links[(next + links.length) % links.length].focus();
    });
  }
  opener.addEventListener('click', () => setMenu(opener.getAttribute('aria-expanded') !== 'true'));
  bar.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
  bar.addEventListener('focusout', event => {
    if (!event.relatedTarget) return;
    if (!bar.contains(event.relatedTarget)) setMenu(false);
    else if (wide.matches && current && !current.contains(event.relatedTarget)) show(null);
  });
  document.addEventListener('pointerdown', event => {
    if (!bar.contains(event.target)) setMenu(false);
    else if (wide.matches && current && !current.contains(event.target)) show(null);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (current) {
      const button = trigger(current);
      const hadFocus = current.contains(document.activeElement);
      show(null);
      if (hadFocus) button.focus();
    } else if (opener.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      opener.focus();
    }
  });
  wide.addEventListener('change', () => setMenu(false));
})();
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
  document.querySelectorAll(`[data-contact="${type}"]`).forEach(link => {
    link.hidden = !href;
    if (!href) return;
    link.href = href;
    // Keep the space before an arrow icon, but add none before punctuation.
    if (type === 'email') link.firstChild.textContent = link.children.length ? `${email} ` : email;
  });
  document.querySelectorAll(`[data-placeholder="${type}"]`).forEach(element => { element.hidden = Boolean(href); });
}
document.querySelectorAll('.wa-number').forEach(element => { element.hidden = !contacts.whatsapp; });
document.querySelectorAll('[data-year]').forEach(element => { element.textContent = new Date().getFullYear(); });
/* A link to a section can land early, while the planner and fonts above it are still
   changing the page height. Safari does not correct that, so line the section up again
   until the page settles or the visitor takes over. */
if (window.location.hash.length > 1) {
  const align = () => document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  const watcher = new ResizeObserver(align);
  const stop = () => watcher.disconnect();
  watcher.observe(document.body);
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    window.addEventListener(type, stop, { once: true, passive: true });
  }
  window.addEventListener('load', () => {
    requestAnimationFrame(align);
    setTimeout(stop, 2000);
  }, { once: true });
}

/* Homepage hero: six connected steps. WhatsApp flows into the hub, every other
   step flows out. Hovering previews a step; selecting one pauses on it. */
(() => {
  const root = document.querySelector('.journey');
  if (!root) return;
  const steps = [...root.querySelectorAll('.satellite')];
  const traces = [...root.querySelectorAll('.trace')];
  const control = root.querySelector('.control');
  const copy = root.querySelector('.event-now');
  const progress = root.querySelector('.progress');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let resumeAt = 0;
  let playing = !reduced.matches;
  let inspecting = false;
  let visible = true;
  let timer;

  function paint(index) {
    current = index;
    clearTimeout(timer);
    root.dataset.flow = index === 0 ? 'in' : 'out';
    steps.forEach((step, i) => {
      step.setAttribute('aria-pressed', String(i === index));
      traces[i].classList.toggle('active', i === index);
    });
    copy.querySelector('strong').textContent = steps[index].dataset.title;
    copy.querySelector('small').textContent = steps[index].dataset.note;
    root.querySelector('.step').textContent = `0${index + 1} / 06`;
    // Announce steps the visitor chooses, not the automatic ones.
    copy.setAttribute('aria-live', playing ? 'off' : 'polite');
    control.setAttribute('aria-label', playing ? 'Pause demo' : 'Play demo');
    const running = playing && visible && !document.hidden;
    root.classList.toggle('paused', !running);
    root.classList.toggle('inspect', inspecting);
    if (running && !inspecting) {
      progress.replaceChildren(document.createElement('i'));
      timer = setTimeout(() => paint((current + 1) % steps.length), 3800);
    }
  }
  function endInspect() {
    if (!inspecting) return;
    inspecting = false;
    paint(resumeAt);
  }
  steps.forEach((step, index) => {
    step.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || !playing || reduced.matches) return;
      resumeAt = current;
      inspecting = true;
      paint(index);
    });
    step.addEventListener('pointerleave', endInspect);
    step.addEventListener('pointercancel', endInspect);
    step.addEventListener('click', () => {
      inspecting = false;
      playing = false;
      paint(index);
    });
  });
  control.addEventListener('click', () => {
    playing = !playing;
    paint(current);
  });
  reduced.addEventListener('change', () => {
    playing = !reduced.matches;
    paint(current);
  });
  document.addEventListener('visibilitychange', () => paint(current));
  new IntersectionObserver(([entry]) => {
    if (visible === entry.isIntersecting) return;
    visible = entry.isIntersecting;
    paint(current);
  }).observe(root);
  paint(0);
})();
