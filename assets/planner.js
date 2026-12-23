'use strict';
/* Automation Planner on the homepage. Suggests a first workflow from three
   choices using the rules below. Nothing is stored or sent; the visitor can
   choose to open the plan as an email. Keep statuses honest: `shown` means
   demonstrated in our solar prototype, `test` means it still needs testing. */
(() => {
  const root = document.querySelector('[data-planner]');
  if (!root) return;

  const INDUSTRY = {
    solar: { name: 'Solar', customer: 'customer', visit: 'site survey', demo: ['solar-automation.html', 'Try the solar simulations'] },
    healthcare: { name: 'Healthcare', customer: 'patient', visit: 'appointment', demo: ['interactive-demos.html?demo=healthcare#canvas', 'Try the healthcare concept'], note: 'Administrative tasks only. Medical questions always go to your staff.' },
    automotive: { name: 'Automotive', customer: 'customer', visit: 'service or test drive' },
    realestate: { name: 'Real estate', customer: 'buyer', visit: 'property viewing' },
    other: { name: 'Service business', customer: 'customer', visit: 'appointment' },
  };
  const CHANNEL = {
    whatsapp: { name: 'WhatsApp', start: 'A {customer} messages you on WhatsApp and gets a first reply.', shown: 'AI replies to WhatsApp inquiries' },
    website: { name: 'Website', start: 'A {customer} sends a website inquiry and the details are captured.', test: 'Connecting your website inquiries' },
    phone: { name: 'Phone calls', start: 'A call comes in, and your team logs it as an inquiry.', test: 'AI calling. We suggest starting with people answering and automation handling the steps after the call' },
    email: { name: 'Email', start: 'A {customer} emails you and the inquiry is captured.', test: 'Connecting your email inbox' },
  };
  const GOAL = {
    reply: {
      name: 'Reply faster', title: 'Give every inquiry a quick first response',
      steps: ['Common questions are answered with wording you approve.', 'Anything unusual is assigned to a team member for a callback.'],
      measure: ['Time to first reply', 'Inquiries with no reply'], shown: ['Callback assignment'], test: [],
    },
    qualify: {
      name: 'Find the best leads', title: 'Know which inquiries need attention first',
      steps: ['A few questions collect what your team needs to know.', 'Your rules sort each inquiry, and the lead is recorded in one place.'],
      measure: ['Inquiries with complete details', 'Time spent on poor-fit leads'], shown: ['Lead qualification', 'Google Sheets CRM'], test: [],
    },
    book: {
      name: 'Book more easily', title: 'Turn inquiries into booked visits with fewer calls',
      steps: ['The {customer} chooses a time for a {visit} from your open slots.', 'Changes and cancellations update the calendar.'],
      measure: ['Time from inquiry to booking', 'Calls needed for each booking'], shown: ['Google Calendar booking, cancellation and rescheduling'], test: [],
    },
    missed: {
      name: 'Reduce no-shows', title: 'Catch missed visits before they happen',
      steps: ['The {customer} is reminded about the {visit}, with an easy way to change it.', 'If nobody replies, your team is asked to call.'],
      measure: ['Missed visits each week', 'Visits rescheduled in time'], shown: ['Google Calendar rescheduling', 'Callback assignment'], test: ['Reminder and follow-up delivery'],
    },
    report: {
      name: 'See what is happening', title: 'See every inquiry and its next step in one place',
      steps: ['Each inquiry is recorded with its status and owner.', 'You check a read-only dashboard instead of asking the team.'],
      measure: ['Inquiries waiting for action', 'Time spent preparing updates'], shown: ['Google Sheets CRM', 'Read-only owner dashboard'], test: [],
    },
  };

  const form = root.querySelector('form');
  const result = root.querySelector('[data-planner-result]');
  const email = (window.DHANJORO_CONFIG || {}).email || 'hello@dhanjoro.com';

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function list(tag, items) {
    const node = element(tag);
    node.append(...items.map(item => element('li', '', item)));
    return node;
  }
  function group(title, node, badgeClass) {
    const box = element('div', 'plan-group');
    const heading = element('h4');
    if (badgeClass) heading.append(element('span', `badge ${badgeClass}`, title));
    else heading.textContent = title;
    box.append(heading, node);
    return box;
  }

  function buildPlan(industry, channel, goal) {
    const fill = text => text.replace('{customer}', industry.customer).replace('{visit}', industry.visit);
    const shown = [...(channel.shown ? [channel.shown] : []), ...goal.shown];
    const test = [...(channel.test ? [channel.test] : []), ...goal.test];
    if (industry !== INDUSTRY.solar) test.push(`Adapting our solar prototype to ${industry === INDUSTRY.other ? 'your business' : industry.name.toLowerCase()}`);
    return { title: goal.title, steps: [channel.start, ...goal.steps].map(fill), measure: goal.measure, shown, test };
  }

  function update() {
    const data = new FormData(form);
    const industry = INDUSTRY[data.get('industry')];
    const channel = CHANNEL[data.get('channel')];
    const goal = GOAL[data.get('goal')];
    const missing = [[industry, 'your industry'], [channel, 'a channel'], [goal, 'an objective']].filter(([value]) => !value).map(([, label]) => label);
    if (missing.length) {
      result.replaceChildren(element('p', 'plan-empty', `Choose ${missing.join(' and ').replace(' and ', missing.length === 3 ? ', ' : ' and ')} to see a suggested first workflow.`));
      return;
    }
    const plan = buildPlan(industry, channel, goal);
    const label = `${industry.name} · ${channel.name} · ${goal.name}`;
    const body = ['Hello DHANJORO,', '', `I used your Automation Planner: ${label}.`, '', `Suggested first workflow: ${plan.title}`,
      ...plan.steps.map((step, index) => `${index + 1}. ${step}`), '', 'About my business:', ''].join('\n');
    const actions = element('div', 'plan-actions');
    const send = element('a', 'button', 'Email this plan to us');
    send.href = `mailto:${email}?subject=${encodeURIComponent(`Automation plan: ${label}`)}&body=${encodeURIComponent(body)}`;
    actions.append(send);
    if (industry.demo) {
      const demo = element('a', 'text-link', industry.demo[1]);
      demo.href = industry.demo[0];
      actions.append(demo);
    }
    result.replaceChildren(
      element('p', 'plan-label', label),
      element('h3', '', plan.title),
      list('ol', plan.steps),
      ...(industry.note ? [element('p', 'plan-note', industry.note)] : []),
      group('What you could measure', list('ul', plan.measure)),
      group('Demonstrated in our solar prototype', list('ul', plan.shown), 'is-prototype'),
      ...(plan.test.length ? [group('Needs testing first', list('ul', plan.test), 'is-optional')] : []),
      actions,
    );
  }

  form.hidden = false;
  result.hidden = false;
  form.addEventListener('change', update);
  form.addEventListener('submit', event => event.preventDefault());
  update();
})();
