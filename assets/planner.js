'use strict';
/* Automation configurator on the homepage. Turns the visitor's choices into a
   workflow definition and draws it with workflow-canvas.js. Nothing is stored
   or sent; visitors choose to open the brief in email, WhatsApp or a booking
   page. Stages must stay honest: 'prototype' only for what our solar prototype
   has demonstrated, 'unverified' for everything that still needs testing. */
(() => {
  const root = document.querySelector('[data-planner]');
  if (!root || !window.DHANJORO_CANVAS) return;

  const MAX_GOALS = 4;
  const INDUSTRY = {
    solar: { name: 'Solar', customer: 'customer', visit: 'site survey', demo: ['solar-automation.html', 'Try the solar simulations'] },
    healthcare: { name: 'Healthcare', customer: 'patient', visit: 'appointment', demo: ['interactive-demos.html?demo=healthcare#canvas', 'Try the healthcare concept'], note: 'Administrative tasks only. Medical questions always go to your staff.' },
    automotive: { name: 'Automotive', customer: 'customer', visit: 'visit' },
    realestate: { name: 'Real estate', customer: 'buyer', visit: 'viewing' },
    other: { name: 'Other services', customer: 'customer', visit: 'visit' },
  };
  const CHANNEL = {
    whatsapp: { name: 'WhatsApp', kind: 'message', stage: 'prototype', about: 'A {customer} messages you on WhatsApp.', capability: 'WhatsApp inquiries' },
    website: { name: 'Website', kind: 'web', stage: 'unverified', about: 'A {customer} sends an inquiry from your website.', capability: 'Website inquiries' },
    phone: { name: 'Phone calls', kind: 'phone', stage: 'unverified', about: 'Your team answers and logs the call. Automation handles the steps after it.', capability: 'Phone inquiries (AI calling is not verified)' },
    email: { name: 'Email', kind: 'email', stage: 'unverified', about: 'A {customer} writes to your business inbox.', capability: 'Email inquiries' },
  };
  const GOAL = {
    reply: { name: 'Reply faster', title: 'First reply', kind: 'ai', stage: 'prototype', about: 'Common questions get an AI reply using wording you approve.', capability: 'AI replies on WhatsApp', measure: 'Time to first reply', log: 'First reply prepared.' },
    qualify: { name: 'Qualify inquiries', title: 'Qualify inquiry', kind: 'check', stage: 'prototype', about: 'A few questions and your rules show which inquiries need attention first.', capability: 'Lead qualification', measure: 'Inquiries with complete details', log: 'Details checked against the rules.' },
    book: { name: 'Book more easily', title: 'Book {visit}', kind: 'calendar', stage: 'prototype', about: 'The {customer} picks an open slot. Changes and cancellations update the calendar.', capability: 'Google Calendar booking and rescheduling', measure: 'Time from inquiry to booking', log: 'Open slot chosen.' },
    missed: { name: 'Reduce no-shows', title: 'Send reminder', kind: 'followup', stage: 'unverified', about: 'The {customer} is reminded about the {visit}, with an easy way to change it.', capability: 'Reminder delivery', measure: 'Missed bookings', log: 'Reminder planned.' },
    followup: { name: 'Follow up on time', title: 'Send follow-up', kind: 'followup', stage: 'unverified', about: 'Quiet inquiries get a polite message, which stops when the {customer} replies.', capability: 'Follow-up delivery', measure: 'Inquiries left without a next step', log: 'Follow-up planned.' },
    report: { name: 'See what is happening', title: 'Owner dashboard', kind: 'view', stage: 'prototype', about: 'You see every inquiry and its status in a read-only dashboard.', capability: 'Read-only owner dashboard', measure: 'Inquiries waiting for action', log: 'Dashboard updated.' },
  };

  const form = root.querySelector('form');
  const brief = root.querySelector('[data-planner-result]');
  const summary = root.querySelector('[data-planner-summary]');
  const count = root.querySelector('[data-planner-count]');
  let canvas;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  const names = items => items.map(item => item.name).join(', ');

  function readChoices() {
    const data = new FormData(form);
    return {
      industry: INDUSTRY[data.get('industry')],
      channels: data.getAll('channel').map(id => ({ id, ...CHANNEL[id] })),
      goals: data.getAll('goal').map(id => {
        const goal = { id, ...GOAL[id] };
        // AI replies are only demonstrated on WhatsApp.
        if (id === 'reply' && !data.getAll('channel').includes('whatsapp')) {
          goal.stage = 'unverified';
          goal.capability = 'AI replies outside WhatsApp';
        }
        return goal;
      }),
    };
  }

  /* Workflow: channels → one record → objectives → your team */
  function buildWorkflow({ industry, channels, goals }) {
    const fill = text => text.replace('{customer}', industry.customer).replace('{visit}', industry.visit);
    const rows = Math.max(channels.length, goals.length, 1);
    const channelRows = Math.ceil(channels.length / 2);
    const tallRows = channelRows + Math.ceil(goals.length / 2) + 2;
    const column = (x, index, total) => [x, 0.5 + (index - (total - 1) / 2) / Math.max(rows - 1, 1)];
    // Two per row on narrow screens, either side of the central line.
    const pair = (firstRow, index) => [index % 2, (firstRow + Math.floor(index / 2)) / (tallRows - 1)];
    const steps = [
      ...channels.map((channel, index) => ({ id: channel.id, title: channel.name, kind: channel.kind, stage: channel.stage, about: fill(channel.about), wide: column(0, index, channels.length), tall: pair(0, index) })),
      { id: 'record', title: 'Save inquiry', kind: 'data', stage: 'prototype', about: 'Every selected channel feeds one list. Our prototype uses Google Sheets.', wide: [1 / 3, 0.5], tall: [0.5, channelRows / (tallRows - 1)] },
      ...goals.map((goal, index) => ({ id: goal.id, title: fill(goal.title), kind: goal.kind, stage: goal.stage, about: fill(goal.about), wide: column(2 / 3, index, goals.length), tall: pair(channelRows + 1, index) })),
      { id: 'team', title: 'Team decides', kind: 'person', stage: 'prototype', about: industry.note || 'Anything unusual is assigned to a team member for a callback.', wide: [1, 0.5], tall: [0.5, 1] },
    ];
    return {
      title: `${industry.name} automation`,
      label: industry === INDUSTRY.solar ? 'Simulation' : 'Conceptual simulation',
      trunk: true,
      steps,
      links: [
        ...channels.map(channel => [channel.id, 'record']),
        ...goals.flatMap(goal => [['record', goal.id], [goal.id, 'team']]),
        ...(goals.length ? [] : [['record', 'team']]),
      ],
      height: { wide: Math.max(230, 24 + rows * 104), tall: 24 + tallRows * 118 },
      scenarios: [{
        id: 'preview',
        name: 'Your workflow',
        outcome: 'One place for every inquiry, with a person in control.',
        run: [
          ...channels.map(channel => ({ step: channel.id, log: 'Sample inquiry arrives.' })),
          { step: 'record', log: 'Inquiry saved.' },
          ...goals.map(goal => ({ step: goal.id, log: goal.log })),
          { step: 'team', log: 'Passed to a person.', result: 'person' },
        ],
      }],
    };
  }

  /* Consultation links: only for contact details set in config.js. `contacts` comes from main.js. */
  function buildActions({ industry, channels, goals }, testing) {
    const request = [
      'Hello DHANJORO,', '', 'I would like a consultation about this automation:', '',
      `Industry: ${industry.name}`,
      `Channels: ${names(channels)}`,
      `Objectives: ${names(goals)}`,
      ...(testing.length ? [`To be tested first: ${testing.join(', ')}`] : []),
      '', 'About my business:', '',
    ].join('\n');
    const actions = element('div', 'plan-actions');
    const add = (className, text, href, external) => {
      const link = element('a', className, text);
      link.href = href;
      if (external) Object.assign(link, { target: '_blank', rel: 'noopener noreferrer' });
      actions.append(link);
    };
    if (contacts.email) add('button', 'Request a consultation', `${contacts.email}?subject=${encodeURIComponent(`Consultation request: ${industry.name} automation`)}&body=${encodeURIComponent(request)}`);
    if (contacts.whatsapp) add('plan-button', 'Send on WhatsApp', `${contacts.whatsapp.split('?')[0]}?text=${encodeURIComponent(request)}`, true);
    if (contacts.booking) add('plan-button', 'Book a time', contacts.booking, true);
    if (industry.demo) add('text-link', industry.demo[1], industry.demo[0]);
    return actions;
  }

  function buildBrief(choices) {
    const parts = [...choices.channels, ...choices.goals];
    const shown = parts.filter(part => part.stage === 'prototype').map(part => part.capability);
    const testing = parts.filter(part => part.stage === 'unverified').map(part => part.capability);
    if (choices.industry !== INDUSTRY.solar) testing.push(`Adapting our solar prototype to ${choices.industry === INDUSTRY.other ? 'your business' : choices.industry.name.toLowerCase()}`);
    const list = element('dl', 'plan-facts');
    const fact = (title, items, badge) => {
      if (!items.length) return;
      const term = element('dt');
      term.append(badge ? element('span', `badge ${badge}`, title) : title);
      list.append(term, element('dd', '', items.join(' · ')));
    };
    fact('Demonstrated in our solar prototype', shown, 'is-prototype');
    fact('Needs testing first', testing, 'is-optional');
    fact('What you could measure', choices.goals.map(goal => goal.measure));
    return [
      ...(choices.industry.note ? [element('p', 'plan-note', choices.industry.note)] : []),
      list,
      buildActions(choices, testing),
      element('p', 'plan-fine', 'Your choices are filled in for you. Nothing is sent until you send it.'),
    ];
  }

  function update() {
    const choices = readChoices();
    const { industry, channels, goals } = choices;
    const full = goals.length >= MAX_GOALS;
    for (const input of form.elements.goal) input.disabled = full && !input.checked;
    count.textContent = full ? `${goals.length} of ${MAX_GOALS} chosen. Remove one to swap.` : `${goals.length} of ${MAX_GOALS} chosen`;

    const workflow = buildWorkflow(choices);
    if (canvas) canvas.update(workflow);
    else canvas = window.DHANJORO_CANVAS.mount(root, { plan: workflow });

    const missing = [...(channels.length ? [] : ['a channel']), ...(goals.length ? [] : ['an objective'])];
    if (missing.length) {
      summary.textContent = `Choose at least ${missing.join(' and ')} to complete your brief.`;
      brief.replaceChildren();
      return;
    }
    summary.textContent = `${industry.name} · ${names(channels)} · ${names(goals)}`;
    brief.replaceChildren(...buildBrief(choices));
  }

  form.addEventListener('change', update);
  form.addEventListener('submit', event => event.preventDefault());
  update();
})();
