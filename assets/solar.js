'use strict';
/* Scripted solar workflow simulations. Runs entirely in the browser: no network
   requests, no storage, sample data only. Without JavaScript the page shows a
   written summary of each workflow instead. */
(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  /* Runs one script. A script is an async function that talks through `api`.
     Restarting abandons the old run: its pending steps never continue. */
  function createSimulation(root, script) {
    const log = root.querySelector('.sim-log');
    const options = root.querySelector('.sim-options');
    const panel = root.querySelector('.sim-panel');
    const activity = root.querySelector('.sim-activity');
    let run = 0;

    function start() {
      const current = ++run;
      let messages = 0;
      log.replaceChildren();
      options.replaceChildren();
      panel.replaceChildren();
      activity.replaceChildren();

      const live = value => (current === run ? value : new Promise(() => {}));
      const add = node => {
        log.append(node);
        log.scrollTop = log.scrollHeight;
      };
      const message = (who, text) => {
        const bubble = element('p', `sim-message is-${who}`);
        const names = { bot: 'Simulated assistant', customer: 'You, as the customer' };
        bubble.append(element('span', 'sim-sender', names[who]), text);
        add(bubble);
      };

      const api = {
        async bot(text) {
          // Show the opening message at once; pause briefly before later ones.
          if (messages++ > 0 && !reducedMotion.matches) {
            const typing = element('p', 'sim-typing');
            typing.setAttribute('aria-hidden', 'true');
            typing.append(element('i'), element('i'), element('i'));
            add(typing);
            await live(await new Promise(resolve => setTimeout(resolve, 650)));
            typing.remove();
          }
          message('bot', text);
        },
        customer: text => message('customer', text),
        note: text => add(element('p', 'sim-note', text)),
        did: (text, byPerson) => activity.append(element('li', byPerson ? 'is-human' : '', byPerson ? `Your team: ${text}` : text)),
        show: node => panel.replaceChildren(node),
        ask(label, choices) {
          options.setAttribute('aria-label', label);
          options.replaceChildren(element('span', 'sim-options-label', label));
          return new Promise(resolve => {
            for (const choice of choices) {
              const button = element('button', choice.quiet ? 'is-quiet' : '', choice.label);
              button.type = 'button';
              button.addEventListener('click', () => {
                options.replaceChildren();
                options.focus({ preventScroll: true });
                if (!choice.silent) message('customer', choice.says || choice.label);
                resolve(choice.value);
              });
              options.append(button);
            }
            // Keep keyboard users in place, but never steal focus on page load.
            if (document.activeElement === options) options.querySelector('button').focus({ preventScroll: true });
          }).then(live);
        },
        finish(result, text, next) {
          const box = element('div', 'sim-result');
          box.append(element('strong', '', result), element('p', '', text));
          options.setAttribute('aria-label', 'Result');
          const again = element('button', next ? 'is-quiet' : '', 'Try different choices');
          again.type = 'button';
          again.addEventListener('click', restart);
          options.replaceChildren(box);
          if (next) {
            const button = element('button', '', next.label);
            button.type = 'button';
            button.addEventListener('click', next.go);
            options.append(button);
          }
          options.append(again);
          add(element('p', 'sim-note', `Outcome: ${result}`));
          if (document.activeElement === options) options.querySelector('button').focus({ preventScroll: true });
        },
      };
      script(api);
    }

    function restart() {
      options.focus({ preventScroll: true });
      start();
    }

    root.querySelector('.sim-restart').addEventListener('click', restart);
    root.querySelector('.sim-summary').hidden = true;
    root.querySelector('.sim-stage').hidden = false;
    start();
  }

  function record(rows) {
    const list = element('dl', 'sim-record');
    for (const [name, value] of rows) {
      const row = element('div', value ? 'is-filled' : '');
      row.append(element('dt', '', name), element('dd', '', value || 'Not asked yet'));
      list.append(row);
    }
    return list;
  }

  /* 1. Qualify an inquiry */
  const HOME = 'Home';
  const questions = {
    property: {
      ask: () => 'Is this for a home, a business or a housing society?',
      label: 'Choose the property type',
      choices: () => [HOME, 'Business', 'Housing society'],
    },
    bill: {
      ask: () => 'Roughly how much is the monthly electricity bill?',
      label: 'Choose the monthly bill',
      choices: lead => (lead.property === HOME
        ? ['Under ₹2,000', '₹2,000 to ₹5,000', 'Over ₹5,000']
        : ['Under ₹25,000', '₹25,000 to ₹1 lakh', 'Over ₹1 lakh']),
    },
    roof: {
      ask: lead => (lead.property === 'Housing society'
        ? 'Has the managing committee approved using the roof?'
        : 'Do you own the roof where the panels would go?'),
      label: 'Choose the roof permission',
      choices: lead => (lead.property === 'Housing society'
        ? ['Approved', 'Still being discussed', 'Not sure']
        : ['Yes, we own it', 'No, it is rented', 'Not sure']),
    },
    timing: {
      ask: () => 'When would you like to have it installed?',
      label: 'Choose the timing',
      choices: () => ['Within 3 months', 'Later this year', 'Just exploring'],
    },
  };

  // The first matching rule wins, and its reason is shown to the visitor.
  function routeFor(lead) {
    if (lead.roof !== 'Approved' && lead.roof !== 'Yes, we own it') {
      return ['Team checks roof permission', 'Roof permission is not clear, so a person confirms it before anyone books a visit.'];
    }
    if (lead.timing === 'Just exploring') {
      return ['Send a guide, no sales call', 'The customer is only exploring, so they get useful information and can ask for a call when ready.'];
    }
    if (lead.property !== HOME) {
      return ['Commercial consultant', `${lead.property} projects need a tailored assessment, so a specialist takes over.`];
    }
    if (lead.bill === 'Under ₹2,000') {
      return ['Consultant reviews fit first', 'With a smaller bill, a consultant checks that solar makes sense before a visit.'];
    }
    return ['Offer a site survey', 'Home, roof owned, meaningful bill and a clear timeline: ready for a survey.'];
  }

  async function qualify(api) {
    const lead = { contact: 'Asha (sample customer)' };
    const show = () => api.show(record([
      ['Contact', lead.contact], ['Property', lead.property], ['Monthly bill', lead.bill],
      ['Roof permission', lead.roof], ['Timing', lead.timing], ['Next step', lead.route],
    ]));
    show();
    api.customer('Hi, I’m interested in rooftop solar.');
    api.did('Created a lead record');
    let greeting = 'Thanks for your message! I’m an automated assistant. Four quick questions will help us point you to the right person. ';
    for (const [key, question] of Object.entries(questions)) {
      await api.bot(greeting + question.ask(lead));
      greeting = '';
      const answer = await api.ask(question.label, [
        ...question.choices(lead).map(label => ({ label, value: label })),
        { label: 'Talk to a person', says: 'Can I talk to a person?', value: null, quiet: true },
      ]);
      if (answer === null) {
        lead.route = 'Person requested';
        show();
        await api.bot('Of course. I’m passing this to a team member with what you’ve told me so far.');
        api.did('Stopped asking questions');
        api.did('takes over with the conversation so far', true);
        api.finish('Handed to a person', 'A request for a person always comes first, whatever stage the conversation is at.');
        return;
      }
      lead[key] = answer;
      show();
      api.did(`Saved: ${answer}`);
    }
    const [route, reason] = routeFor(lead);
    const survey = route === 'Offer a site survey';
    lead.route = route;
    show();
    await api.bot({
      'Offer a site survey': 'Thank you. You look ready for a site survey. Would you like to choose a time?',
      'Send a guide, no sales call': 'Thank you. I’ll share a short guide to rooftop solar. Message us whenever you would like to talk.',
    }[route] || 'Thank you. A team member will review this and contact you about the next step.');
    api.did(`Applied your routing rules: ${route.toLowerCase()}`);
    if (survey) api.did('Offered the survey team’s open times');
    else if (lead.timing !== 'Just exploring' || route.startsWith('Team')) api.did('follows up with full context', true);
    api.finish(route, reason, survey ? { label: 'Next: book the survey', go: () => selectTab('sim-survey', true) } : null);
  }

  /* 2. Book a site survey */
  async function survey(api) {
    const slots = { 'Tue 10:00': 'Open', 'Wed 15:00': 'Open', 'Sat 11:00': 'Open' };
    const show = () => {
      const list = element('ul', 'sim-slots');
      for (const [time, status] of Object.entries(slots)) {
        const item = element('li', `is-${status.toLowerCase().replace(/ /g, '-')}`);
        item.append(element('strong', '', time), element('span', '', status));
        list.append(item);
      }
      api.show(list);
    };
    const pick = async text => {
      await api.bot(text);
      const time = await api.ask('Choose a survey time', Object.keys(slots)
        .filter(slot => slots[slot] === 'Open').map(slot => ({ label: slot, value: slot })));
      slots[time] = 'Held';
      show();
      api.did(`Held ${time} for this customer`);
      await api.bot(`Booked for ${time}. We’ll send a reminder the day before.`);
      api.did('Sent the confirmation');
      return time;
    };
    show();
    let time = await pick('These survey times are open. Which one suits you?');
    let moved = false;
    for (;;) {
      api.note('The day before the visit');
      await api.bot(`Reminder: your site survey is tomorrow, ${time}. Does that still work?`);
      const reply = await api.ask('Choose what the customer does', [
        { label: 'Confirm the visit', says: 'Yes, that works.', value: 'yes' },
        ...(moved ? [] : [{ label: 'Ask to reschedule', says: 'Sorry, can we move it?', value: 'move' }]),
        { label: 'Do not reply', silent: true, value: 'silent' },
      ]);
      if (reply === 'move') {
        slots[time] = 'Released';
        show();
        api.did(`Released ${time} so the team can use it`);
        moved = true;
        time = await pick('No problem. Here are the other open times.');
        continue;
      }
      if (reply === 'yes') {
        slots[time] = 'Confirmed';
        show();
        await api.bot('Great, see you then. Please keep a recent electricity bill handy.');
        api.did('Sent the surveyor the address, roof and bill details');
        api.did('surveyor visits the site', true);
        api.finish('Survey confirmed', 'The surveyor arrives with the details already collected, and the customer knows what to expect.',
          { label: 'Next: follow up the quote', go: () => selectTab('sim-quote', true) });
        return;
      }
      slots[time] = 'Needs a call';
      show();
      api.note('No reply by the evening');
      api.did('Asked a coordinator to call the customer');
      api.did('coordinator calls and decides whether to keep the visit', true);
      api.finish('Coordinator asked to call', 'Silence is not a cancellation. The visit stays on the calendar until a person decides.');
      return;
    }
  }

  /* 3. Follow up on a quote */
  async function quote(api) {
    const steps = [
      { day: 'Day 0', name: 'Quote sent', status: 'Sent' },
      { day: 'Day 2', name: 'Check it arrived', status: 'Scheduled', text: 'Hi Asha, did the quote reach you? I can pass any questions to your consultant.' },
      { day: 'Day 5', name: 'Offer help', status: 'Scheduled', text: 'Many customers ask about warranty, payment stages or installation time. Would a quick call with your consultant help?' },
      { day: 'Day 10', name: 'Last message', status: 'Scheduled', text: 'This is my last message about the quote. Reply here any time and your consultant will pick it up.' },
    ];
    const show = () => {
      const list = element('ol', 'sim-schedule');
      for (const step of steps) {
        const item = element('li', `is-${step.status.toLowerCase()}`);
        item.append(element('span', '', step.day), element('strong', '', step.name), element('em', '', step.status));
        list.append(item);
      }
      api.show(list);
    };
    const cancelRest = () => {
      for (const step of steps) if (step.status === 'Scheduled') step.status = 'Cancelled';
      show();
    };
    show();
    api.did('consultant approves the quote', true);
    api.did('Sent the quote and scheduled three follow-ups');
    api.note('Day 0: your consultant’s quote is sent');
    for (const step of steps.slice(1)) {
      api.note(step.day);
      await api.bot(step.text);
      step.status = 'Sent';
      show();
      api.did(`${step.day}: sent “${step.name}”`);
      const last = step === steps[steps.length - 1];
      const reply = await api.ask('Choose what the customer does', [
        { label: 'Ask about the price', says: 'Can the price come down a little?', value: 'price' },
        { label: 'Go ahead', says: 'Looks good. How do we go ahead?', value: 'accept' },
        { label: 'Do not reply', silent: true, value: 'silent' },
        { label: 'Stop messages', says: 'Please stop messaging me.', value: 'stop', quiet: true },
      ]);
      if (reply === 'silent') {
        if (!last) continue;
        api.did('Ended the sequence');
        api.finish('Sequence finished', 'Three messages, then it stops. The quote stays on record and the consultant can decide whether to call.');
        return;
      }
      cancelRest();
      if (reply === 'stop') {
        await api.bot('Understood. You won’t receive any more messages about this.');
        api.did('Recorded the opt-out on the customer record');
        if (!last) api.did('Cancelled the remaining messages');
        api.finish('Opted out', 'The opt-out applies straight away and is visible to the whole team.');
      } else if (reply === 'price') {
        await api.bot('Good question. Your consultant decides on pricing, so I’m passing this to them now.');
        api.did(last ? 'Passed the question on with the quote attached' : 'Cancelled the remaining messages and passed the question on');
        api.did('consultant replies about the price', true);
        api.finish('Consultant takes over', 'The automation never negotiates. It passes on the question with the quote and conversation attached.');
      } else {
        await api.bot('Wonderful. Your consultant will contact you to confirm the details and paperwork.');
        api.did(last ? 'Alerted the consultant' : 'Cancelled the remaining messages and alerted the consultant');
        api.did('consultant confirms scope and paperwork', true);
        api.finish('Ready to go ahead', 'A person confirms the final scope, price and agreement. The automation only makes sure nobody misses the reply.');
      }
      return;
    }
  }

  /* Tabs */
  const tablist = document.querySelector('.sim-tabs');
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  function selectTab(panelId, moveFocus) {
    for (const tab of tabs) {
      const id = tab.getAttribute('aria-controls');
      const selected = id === panelId;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      document.getElementById(id).hidden = !selected;
      if (selected && moveFocus) tab.focus();
    }
  }
  tabs.forEach((tab, index) => {
    const panel = document.getElementById(tab.getAttribute('aria-controls'));
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    tab.addEventListener('click', () => selectTab(panel.id, false));
    tab.addEventListener('keydown', event => {
      const target = {
        ArrowRight: (index + 1) % tabs.length,
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }[event.key];
      if (target === undefined) return;
      event.preventDefault();
      selectTab(tabs[target].getAttribute('aria-controls'), true);
    });
  });

  createSimulation(document.getElementById('sim-qualify'), qualify);
  createSimulation(document.getElementById('sim-survey'), survey);
  createSimulation(document.getElementById('sim-quote'), quote);
  tablist.hidden = false;
  selectTab('sim-qualify', false);
})();
