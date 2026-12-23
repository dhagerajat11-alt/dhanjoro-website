'use strict';
/* Workflow definitions for the interactive canvas (workflow-canvas.js).
   To add an industry demo, add one entry here; no engine changes are needed.
   With more than one entry the page shows a demo picker automatically.

   steps:     id, title, kind (picks the label and icon: message, ai, check, data,
              branch, person, calendar, view, followup, call), about, and
              stage: 'prototype' (demonstrated), 'unverified' (not fully verified)
              or 'concept' (illustration only). Only claim what is true.
   wide/tall: [x, y] start position from 0 to 1 on wide and narrow screens.
   links:     [from, to] step ids; each becomes an arrow.
   scenarios: ordered runs. result is 'done' (default), 'person' or 'skipped'.
   All people, times and messages must be invented sample data. */
window.DHANJORO_WORKFLOWS = {
  solar: {
    name: 'Solar',
    title: 'Solar inquiry to site survey',
    steps: [
      { id: 'inquiry', title: 'WhatsApp inquiry', kind: 'message', stage: 'prototype', wide: [0, 0.5], tall: [0, 0], about: 'A customer sends a message about solar. This starts the workflow.' },
      { id: 'reply', title: 'AI reply', kind: 'ai', stage: 'prototype', wide: [0.25, 0.08], tall: [1, 0], about: 'An AI assistant answers the first message and asks for the details your team needs.' },
      { id: 'qualify', title: 'Qualify the lead', kind: 'check', stage: 'prototype', wide: [0.25, 0.92], tall: [1, 0.25], about: 'The answers are checked against rules your business sets.' },
      { id: 'record', title: 'Save to Google Sheets', kind: 'data', stage: 'prototype', wide: [0.5, 0.92], tall: [0, 0.25], about: 'The lead is recorded in a Google Sheets CRM.' },
      { id: 'route', title: 'Choose the next step', kind: 'branch', stage: 'prototype', wide: [0.5, 0.08], tall: [0, 0.5], about: 'Clear rules decide between a callback and a survey booking.' },
      { id: 'callback', title: 'Assign a callback', kind: 'person', stage: 'prototype', wide: [0.75, 0.08], tall: [1, 0.5], about: 'A team member is assigned to call the customer.' },
      { id: 'booking', title: 'Book the survey', kind: 'calendar', stage: 'prototype', wide: [0.75, 0.92], tall: [0, 0.75], about: 'The visit is booked, cancelled or rescheduled in Google Calendar.' },
      { id: 'dashboard', title: 'Owner dashboard', kind: 'view', stage: 'prototype', wide: [1, 0.08], tall: [1, 0.75], about: 'The owner sees the result in a read-only dashboard.' },
      { id: 'followup', title: 'Send a follow-up', kind: 'followup', stage: 'unverified', wide: [1, 0.92], tall: [0, 1], about: 'An optional reminder or follow-up message. The simulation skips it because delivery is not fully verified yet.' },
    ],
    links: [
      ['inquiry', 'reply'], ['reply', 'qualify'], ['qualify', 'record'], ['record', 'route'],
      ['route', 'callback'], ['route', 'booking'], ['callback', 'dashboard'], ['booking', 'dashboard'], ['booking', 'followup'],
    ],
    scenarios: [
      {
        id: 'survey',
        name: 'Homeowner, ready for a survey',
        run: [
          { step: 'inquiry', log: 'Asha asks about rooftop solar for her home.' },
          { step: 'reply', log: 'Assistant replies and asks about the bill, roof and timing.' },
          { step: 'qualify', log: 'Owns the roof, wants to start within 3 months. Qualified.' },
          { step: 'record', log: 'New row added for Asha.' },
          { step: 'route', log: 'Rule matched: qualified home, offer a survey.' },
          { step: 'booking', log: 'Survey booked for Wednesday, 15:00.' },
          { step: 'followup', log: 'Optional step, not fully verified. No message sent.', result: 'skipped' },
          { step: 'dashboard', log: 'One new survey shown to the owner.' },
        ],
      },
      {
        id: 'reschedule',
        name: 'Homeowner who moves the visit',
        run: [
          { step: 'inquiry', log: 'Ravi asks about solar panels for his home.' },
          { step: 'reply', log: 'Assistant replies and collects the details.' },
          { step: 'qualify', log: 'Owns the roof and has a clear timeline. Qualified.' },
          { step: 'record', log: 'New row added for Ravi.' },
          { step: 'route', log: 'Rule matched: qualified home, offer a survey.' },
          { step: 'booking', log: 'Survey booked for Tuesday, 10:00.' },
          { step: 'booking', log: 'Ravi asks to move it. Tuesday released, Saturday 11:00 booked.' },
          { step: 'dashboard', log: 'Updated survey time shown to the owner.' },
        ],
      },
      {
        id: 'callback',
        name: 'Business that needs a callback',
        run: [
          { step: 'inquiry', log: 'Meera asks about solar for a small factory.' },
          { step: 'reply', log: 'Assistant replies and asks about the site and bill.' },
          { step: 'qualify', log: 'Commercial site. Needs a consultant.' },
          { step: 'record', log: 'New row added for Meera.' },
          { step: 'route', log: 'Rule matched: business inquiry, assign a callback.' },
          { step: 'callback', log: 'Callback assigned to a commercial consultant.', result: 'person' },
          { step: 'dashboard', log: 'One open callback shown to the owner.' },
        ],
      },
    ],
  },
};
