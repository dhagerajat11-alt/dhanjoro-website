'use strict';
/* Reusable workflow canvas. Draws any definition from workflows.js inside an
   element with [data-workflow-canvas]. Other scripts can use
   DHANJORO_CANVAS.mount(root, workflows), then update(workflow) on the result.
   Runs in the browser only: no network requests and no storage. */
(() => {
  const SVG = 'http://www.w3.org/2000/svg';
  const EDGE = 12; // clear space inside the canvas border, in pixels
  const NARROW = 900; // below this width, cards use their `tall` positions
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const KINDS = {
    message: ['Trigger', 'M3 4h14v9H8l-4 3v-3H3Z'],
    ai: ['AI', 'M10 2l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z'],
    check: ['Rules', 'M3 5l2 2 3-3M3 13l2 2 3-3M11 6h6M11 14h6'],
    data: ['Data', 'M3 4h14v12H3ZM3 8h14M3 12h14M8 4v12'],
    branch: ['Decision', 'M4 10h4l4-5h4M8 10l4 5h4'],
    web: ['Trigger', 'M3 4h14v12H3ZM3 8h14M6 6h.01'],
    phone: ['Trigger', 'M5 3l3 1 1 4-2 1a9 9 0 0 0 4 4l1-2 4 1 1 3c-6 5-17-6-12-12Z'],
    email: ['Trigger', 'M3 5h14v10H3ZM3 6l7 5 7-5'],
    person: ['Your team', 'M10 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM4 17c0-3 3-5 6-5s6 2 6 5'],
    calendar: ['Calendar', 'M3 5h14v12H3ZM3 9h14M7 3v4M13 3v4'],
    view: ['View', 'M3 17V3M3 17h14M7 14v-4M11 14V6M15 14V9'],
    followup: ['Message', 'M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM10 6v4l3 2'],
    call: ['AI call', 'M5 3l3 1 1 4-2 1a9 9 0 0 0 4 4l1-2 4 1 1 3c-6 5-17-6-12-12Z'],
  };
  const STATUS = {
    ready: ['Ready', '○'],
    running: ['Running', '●'],
    done: ['Done', '✓'],
    person: ['With your team', '✓'],
    skipped: ['Skipped', '–'],
    unused: ['Not needed', '–'],
  };
  const STAGE = {
    prototype: ['is-prototype', 'Demonstrated in prototype'],
    unverified: ['is-optional', 'Optional, not fully verified'],
    concept: ['is-optional', 'Concept only'],
  };

  function html(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function svg(tag, attributes) {
    const node = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }
  const clamp = value => Math.min(1, Math.max(0, value));

  function mount(root, workflows) {
    // Every part except the plane is optional. A missing part gets a stand-in that is never shown.
    const spare = {};
    const find = name => root.querySelector(`[data-wf="${name}"]`) || (spare[name] ??= html('div'));
    const plane = find('plane');
    const log = find('log');
    const details = find('details');
    const scenarioSelect = find('scenario');
    const runButton = find('run');
    const progress = find('progress');
    let workflow;
    let cards; // step id -> { step, button, status, x, y }
    let links; // { from, to, path }
    let lines;
    let selected;
    let run = 0;
    let layout;

    /* Layout: positions are fractions of the free space, so they survive resizing. */
    function place(card) {
      const width = plane.clientWidth - card.button.offsetWidth - EDGE * 2;
      const height = plane.clientHeight - card.button.offsetHeight - EDGE * 2;
      card.left = EDGE + card.x * width;
      card.top = EDGE + card.y * height;
      card.button.style.left = `${card.left}px`;
      card.button.style.top = `${card.top}px`;
    }
    // Narrow layouts with `trunk: true` join side cards to a line down the middle,
    // so no arrow runs behind another card. Returns nothing if a card was dragged into the way.
    function trunkPath(a, b) {
      const middle = plane.clientWidth / 2;
      const isSide = box => box.x + box.w < middle - 8 || box.x > middle + 8;
      const inner = box => (box.x < middle ? box.x + box.w : box.x);
      const [aMid, bMid] = [a.y + a.h / 2, b.y + b.h / 2];
      if (isSide(a) && !isSide(b) && b.y > aMid + 20) {
        return `M${inner(a)},${aMid}Q${middle},${aMid} ${middle},${aMid + 16}L${middle},${b.y}`;
      }
      if (!isSide(a) && isSide(b) && bMid > a.y + a.h + 20) {
        return `M${middle},${a.y + a.h}L${middle},${bMid - 8}Q${middle},${bMid} ${inner(b)},${bMid}`;
      }
      return null;
    }
    function drawLink(link) {
      const box = card => ({ x: card.left, y: card.top, w: card.button.offsetWidth, h: card.button.offsetHeight });
      const a = box(cards.get(link.from));
      const b = box(cards.get(link.to));
      const trunk = workflow.trunk && layout === 'tall' && trunkPath(a, b);
      if (trunk) {
        link.path.setAttribute('d', trunk);
        return;
      }
      const dx = b.x + b.w / 2 - (a.x + a.w / 2);
      const dy = b.y + b.h / 2 - (a.y + a.h / 2);
      let start;
      let end;
      let bend;
      // Join the facing sides: left/right when there is a gap for it, else top/bottom.
      if (Math.abs(dx) - (a.w + b.w) / 2 >= 16 || Math.abs(dy) < (a.h + b.h) / 2) {
        const side = dx < 0 ? -1 : 1;
        start = [a.x + (side > 0 ? a.w : 0), a.y + a.h / 2];
        end = [b.x + (side > 0 ? 0 : b.w), b.y + b.h / 2];
        const pull = side * Math.max(12, Math.abs(end[0] - start[0]) / 2);
        bend = [start[0] + pull, start[1], end[0] - pull, end[1]];
      } else {
        const side = dy < 0 ? -1 : 1;
        start = [a.x + a.w / 2, a.y + (side > 0 ? a.h : 0)];
        end = [b.x + b.w / 2, b.y + (side > 0 ? 0 : b.h)];
        const pull = side * Math.max(12, Math.abs(end[1] - start[1]) / 2);
        bend = [start[0], start[1] + pull, end[0], end[1] - pull];
      }
      link.path.setAttribute('d', `M${start}C${bend} ${end}`);
    }
    function drawAll() {
      for (const card of cards.values()) place(card);
      links.forEach(drawLink);
    }
    function moveCard(card, x, y) {
      card.spots[layout] = [card.x, card.y] = [clamp(x), clamp(y)];
      place(card);
      links.filter(link => link.from === card.step.id || link.to === card.step.id).forEach(drawLink);
    }
    function nudge(card, dx, dy) {
      const width = plane.clientWidth - card.button.offsetWidth - EDGE * 2;
      const height = plane.clientHeight - card.button.offsetHeight - EDGE * 2;
      moveCard(card, card.x + dx / width, card.y + dy / height);
    }
    // Each layout keeps its own positions, so rotating a tablet and back loses nothing.
    function applyLayout() {
      plane.style.height = workflow.height ? `${workflow.height[layout]}px` : '';
      for (const card of cards.values()) [card.x, card.y] = card.spots[layout];
      drawAll();
    }
    function resetPositions() {
      for (const card of cards.values()) card.spots = { wide: card.step.wide, tall: card.step.tall };
      applyLayout();
    }

    /* Status, details and log */
    function setStatus(card, name) {
      const [label, icon] = STATUS[name];
      card.button.dataset.status = name;
      card.status.replaceChildren(html('span', 'wf-status-icon', icon), label);
      card.status.firstChild.setAttribute('aria-hidden', 'true');
    }
    function setLink(link, state) {
      link.path.dataset.state = state;
      link.path.setAttribute('marker-end', `url(#wf-arrow${state === 'idle' ? '' : '-active'})`);
    }
    function select(card) {
      selected = card;
      for (const other of cards.values()) other.button.setAttribute('aria-pressed', String(other === card));
      const [stageClass, stageText] = STAGE[card.step.stage];
      find('details-title').textContent = card.step.title;
      details.replaceChildren(html('span', `badge ${stageClass}`, stageText), html('p', '', card.step.about));
    }
    function addLog(time, text, title, result) {
      const item = html('p', result ? `is-${result}` : '');
      item.append(html('time', '', time));
      const body = html('span');
      if (title) body.append(html('strong', '', `${title}: `));
      body.append(text);
      item.append(body);
      log.append(item);
      log.scrollTop = log.scrollHeight;
    }

    /* Running */
    function clearRun() {
      run++;
      for (const card of cards.values()) setStatus(card, 'ready');
      for (const link of links) setLink(link, 'idle');
      lines.querySelectorAll('.wf-token').forEach(token => token.remove());
      log.replaceChildren(html('p', 'is-empty', 'Press Run to see a sample log.'));
      runButton.disabled = false;
      runButton.textContent = 'Run simulation';
      progress.textContent = 'Ready to run';
    }
    // Moves a dot along the arrow. Reads the path live, so it follows dragged cards.
    function travel(link, current) {
      if (reducedMotion.matches) return Promise.resolve();
      const token = svg('circle', { class: 'wf-token', r: 6 });
      lines.append(token);
      return new Promise(resolve => {
        const began = performance.now();
        const frame = now => {
          if (current !== run) return; // Reset or a new run removed this dot.
          const part = Math.min(1, Math.max(0, (now - began) / 550));
          const point = link.path.getPointAtLength(link.path.getTotalLength() * part);
          token.setAttribute('cx', point.x);
          token.setAttribute('cy', point.y);
          if (part < 1) requestAnimationFrame(frame);
          else {
            token.remove();
            resolve();
          }
        };
        requestAnimationFrame(frame);
      });
    }
    async function start() {
      clearRun();
      const current = run;
      const scenario = workflow.scenarios.find(item => item.id === scenarioSelect.value) || workflow.scenarios[0];
      const wait = time => new Promise(resolve => setTimeout(resolve, reducedMotion.matches ? 120 : time));
      const visited = new Set();
      let seconds = 0;
      const clock = () => `10:00:${String(seconds).padStart(2, '0')}`;
      runButton.disabled = true;
      runButton.textContent = 'Running…';
      log.replaceChildren();
      addLog(clock(), `Simulation started: ${scenario.name}.`);
      for (const [index, item] of scenario.run.entries()) {
        const card = cards.get(item.step);
        const incoming = visited.has(item.step) ? [] : links.filter(link => link.to === item.step && visited.has(link.from));
        for (const link of incoming) setLink(link, 'active');
        await Promise.all(incoming.map(link => travel(link, current)));
        if (current !== run) return;
        setStatus(card, 'running');
        select(card);
        progress.textContent = `Step ${index + 1} of ${scenario.run.length}: ${card.step.title}`;
        await wait(750);
        if (current !== run) return;
        const result = item.result || 'done';
        seconds += 2;
        setStatus(card, result);
        addLog(clock(), item.log, card.step.title, result);
        // Nothing continues from a skipped step.
        if (result !== 'skipped') visited.add(item.step);
      }
      for (const card of cards.values()) if (card.button.dataset.status === 'ready') setStatus(card, 'unused');
      addLog(clock(), scenario.outcome, 'Business outcome', 'outcome');
      addLog(clock(), 'Simulation finished. No real messages, bookings or records were created.');
      progress.textContent = 'Simulation finished';
      runButton.disabled = false;
      runButton.textContent = 'Run again';
    }

    /* Cards */
    function createCard(step) {
      const [label, icon] = KINDS[step.kind];
      const button = html('button', 'wf-card');
      button.type = 'button';
      button.dataset.step = step.id;
      if (step.stage === 'unverified') button.classList.add('is-tentative');
      button.setAttribute('aria-describedby', 'wf-help');
      const top = html('span', 'wf-card-top');
      const image = svg('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true', focusable: 'false' });
      image.append(svg('path', { d: icon }));
      const grip = html('span', 'wf-grip');
      grip.setAttribute('aria-hidden', 'true');
      top.append(image, html('span', 'wf-kind', label), grip);
      const status = html('span', 'wf-status');
      button.append(top, html('span', 'wf-title', step.title), status);
      const card = { step, button, status, spots: {}, x: 0, y: 0 };

      button.addEventListener('click', () => select(card));
      button.addEventListener('keydown', event => {
        const move = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[event.key];
        if (!move) return;
        event.preventDefault();
        nudge(card, ...move);
      });
      button.addEventListener('pointerdown', event => {
        // On touch screens only the grip drags, so swiping a card still scrolls the page.
        if (event.button !== 0 || (event.pointerType === 'touch' && !grip.contains(event.target))) return;
        let last = [event.clientX, event.clientY];
        button.setPointerCapture(event.pointerId);
        const drag = moved => {
          if (moved.clientX === last[0] && moved.clientY === last[1]) return;
          button.classList.add('is-dragging');
          nudge(card, moved.clientX - last[0], moved.clientY - last[1]);
          last = [moved.clientX, moved.clientY];
        };
        const stop = ended => {
          if (ended.type === 'pointerup') drag(ended); // the release point may be the only move reported
          button.classList.remove('is-dragging');
          button.removeEventListener('pointermove', drag);
          button.removeEventListener('pointerup', stop);
          button.removeEventListener('pointercancel', stop);
        };
        button.addEventListener('pointermove', drag);
        button.addEventListener('pointerup', stop);
        button.addEventListener('pointercancel', stop);
      });
      return card;
    }

    function load(next) {
      workflow = next;
      find('title').textContent = workflow.title;
      if (workflow.label) find('label').textContent = workflow.label;
      find('note').textContent = workflow.note || '';
      find('measure').replaceChildren(...(workflow.measure || []).map(item => html('li', '', item)));
      plane.setAttribute('aria-label', `Simulated workflow: ${workflow.title}`);
      lines = svg('svg', { class: 'wf-lines', 'aria-hidden': 'true', focusable: 'false' });
      const defs = svg('defs', {});
      for (const name of ['wf-arrow', 'wf-arrow-active']) {
        const marker = svg('marker', { id: name, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' });
        marker.append(svg('path', { d: 'M0 0L10 5L0 10Z' }));
        defs.append(marker);
      }
      lines.append(defs);
      cards = new Map(workflow.steps.map(step => [step.id, createCard(step)]));
      links = workflow.links.map(([from, to]) => {
        const path = svg('path', { class: 'wf-link' });
        if (cards.get(to).step.stage === 'unverified') path.classList.add('is-tentative');
        lines.append(path);
        return { from, to, path };
      });
      plane.replaceChildren(lines, ...[...cards.values()].map(card => card.button));
      scenarioSelect.replaceChildren(...workflow.scenarios.map(item => new Option(item.name, item.id)));
      clearRun();
      select(cards.values().next().value);
      resetPositions();
    }

    function updateLayout() {
      const next = root.clientWidth < NARROW ? 'tall' : 'wide';
      const changed = next !== layout;
      layout = next;
      root.dataset.layout = next;
      return changed;
    }

    find('fallback').hidden = true;
    find('app').hidden = false;
    updateLayout();

    const picker = find('picker');
    const ids = Object.keys(workflows);
    // Links can open a demo directly, for example ?demo=healthcare
    const wanted = new URLSearchParams(window.location.search).get('demo');
    const first = ids.includes(wanted) ? wanted : ids[0];
    if (ids.length > 1) {
      picker.hidden = false;
      for (const id of ids) {
        const button = html('button', '', workflows[id].name);
        button.type = 'button';
        button.setAttribute('aria-pressed', String(id === first));
        button.addEventListener('click', () => {
          for (const other of picker.children) other.setAttribute('aria-pressed', String(other === button));
          load(workflows[id]);
        });
        picker.append(button);
      }
    }
    runButton.addEventListener('click', start);
    find('reset').addEventListener('click', () => {
      clearRun();
      resetPositions();
      select(cards.values().next().value);
    });
    scenarioSelect.addEventListener('change', clearRun);
    for (const button of root.querySelectorAll('[data-move]')) {
      button.addEventListener('click', () => nudge(selected, ...button.dataset.move.split(',').map(Number)));
    }
    load(workflows[first]);
    // Also runs when text size changes, so arrows always meet the cards.
    new ResizeObserver(() => (updateLayout() ? applyLayout() : drawAll())).observe(plane);

    // Swap in a changed workflow: new cards fade in and the selected card stays selected.
    function update(next) {
      const before = new Set(cards.keys());
      const current = selected.step.id;
      load(next);
      for (const [id, card] of cards) if (!before.has(id)) card.button.classList.add('is-new');
      if (cards.has(current)) select(cards.get(current));
    }
    return { update };
  }

  window.DHANJORO_CANVAS = { mount };

  const root = document.querySelector('[data-workflow-canvas]');
  if (root && window.DHANJORO_WORKFLOWS) mount(root, window.DHANJORO_WORKFLOWS);
})();
