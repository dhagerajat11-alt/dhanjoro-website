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
              outcome says what the run means for the business, without numbers.
   label:     badge text. note: one line on what is and is not real.
   measure:   what a business could track. Never state results.
   trunk, height: optional layout settings, used by planner.js.
   All people, times and messages must be invented sample data. */
window.DHANJORO_WORKFLOWS = {
  solar: {
    name: 'Solar',
    title: 'Solar inquiry to site survey',
    label: 'Simulation',
    note: 'A simplified version of our working solar prototype, which is undergoing live validation.',
    measure: ['Time to first reply', 'Inquiries with complete details', 'Time from inquiry to survey', 'Callbacks still open'],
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
        outcome: 'A qualified customer has a survey time, and nobody had to chase the details.',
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
        outcome: 'The old time is free for another customer and the visit is not lost.',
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
        outcome: 'The right consultant has the details before making the call.',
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
  healthcare: {
    name: 'Healthcare (concept)',
    title: 'Clinic inquiry to appointment',
    label: 'Conceptual simulation',
    note: 'An idea, not a tested product. Administrative tasks only: it gives no medical advice, and medical questions go to clinic staff.',
    measure: ['Calls reception has to return', 'Missed appointments', 'Appointments moved in time', 'Inquiries waiting for staff'],
    steps: [
      { id: 'inquiry', title: 'Patient inquiry', kind: 'message', stage: 'concept', wide: [0, 0.5], tall: [0, 0], about: 'A patient asks about timings, location or an appointment.' },
      { id: 'reply', title: 'First reply', kind: 'ai', stage: 'concept', wide: [0.25, 0.08], tall: [1, 0], about: 'Answers administrative questions with wording the clinic has approved, and says it is automated.' },
      { id: 'sort', title: 'Check the request', kind: 'branch', stage: 'concept', wide: [0.25, 0.92], tall: [1, 0.25], about: 'Appointment requests continue. Anything medical, urgent or unclear goes straight to reception.' },
      { id: 'reception', title: 'Reception takes over', kind: 'person', stage: 'concept', wide: [0.5, 0.08], tall: [0, 0.25], about: 'A staff member handles the patient directly, with the conversation so far.' },
      { id: 'booking', title: 'Book appointment', kind: 'calendar', stage: 'concept', wide: [0.5, 0.92], tall: [1, 0.5], about: 'The patient picks from times the clinic has opened.' },
      { id: 'reminder', title: 'Send a reminder', kind: 'followup', stage: 'concept', wide: [0.75, 0.92], tall: [1, 0.75], about: 'A reminder the day before, sent with consent and without medical details.' },
      { id: 'reschedule', title: 'Reschedule', kind: 'calendar', stage: 'concept', wide: [0.75, 0.08], tall: [0, 0.5], about: 'The patient moves the appointment and the old time opens again.' },
      { id: 'missed', title: 'Missed appointment', kind: 'check', stage: 'concept', wide: [1, 0.92], tall: [0, 0.75], about: 'Reception marks a no-show, and the patient is offered another time.' },
      { id: 'report', title: 'Admin report', kind: 'view', stage: 'concept', wide: [1, 0.08], tall: [1, 1], about: 'Counts of bookings, changes and missed visits. No medical information.' },
    ],
    links: [
      ['inquiry', 'reply'], ['reply', 'sort'], ['sort', 'reception'], ['sort', 'booking'], ['booking', 'reminder'],
      ['reminder', 'reschedule'], ['reminder', 'missed'], ['reminder', 'report'], ['missed', 'reschedule'],
      ['missed', 'report'], ['reschedule', 'reception'], ['reschedule', 'report'],
    ],
    scenarios: [
      {
        id: 'booked',
        name: 'Patient books and attends',
        outcome: 'The visit goes ahead and reception did not need to make a call.',
        run: [
          { step: 'inquiry', log: 'Neha asks for a morning appointment.' },
          { step: 'reply', log: 'Automated reply shares clinic timings.' },
          { step: 'sort', log: 'Appointment request. Nothing medical to answer.' },
          { step: 'booking', log: 'Booked for Thursday, 10:30.' },
          { step: 'reminder', log: 'Reminder the day before. Neha confirms.' },
          { step: 'report', log: 'One booked and attended visit added to the count.' },
        ],
      },
      {
        id: 'moved',
        name: 'Patient needs another time',
        outcome: 'The slot opens early enough for another patient to use it.',
        run: [
          { step: 'inquiry', log: 'Arjun asks for an appointment this week.' },
          { step: 'reply', log: 'Automated reply shares the open days.' },
          { step: 'sort', log: 'Appointment request. Nothing medical to answer.' },
          { step: 'booking', log: 'Booked for Tuesday, 17:00.' },
          { step: 'reminder', log: 'Reminder the day before. Arjun cannot come.' },
          { step: 'reschedule', log: 'Moved to Friday, 17:30. Tuesday is open again.' },
          { step: 'report', log: 'One rescheduled visit added to the count.' },
        ],
      },
      {
        id: 'missed',
        name: 'Patient misses the appointment',
        outcome: 'The missed visit is not forgotten, and a person decides what happens next.',
        run: [
          { step: 'inquiry', log: 'Farah asks for an evening appointment.' },
          { step: 'reply', log: 'Automated reply shares evening times.' },
          { step: 'sort', log: 'Appointment request. Nothing medical to answer.' },
          { step: 'booking', log: 'Booked for Wednesday, 18:00.' },
          { step: 'reminder', log: 'Reminder the day before. No reply.' },
          { step: 'missed', log: 'Reception marks the visit as missed.' },
          { step: 'reschedule', log: 'Another time is offered. No reply.' },
          { step: 'reception', log: 'Reception is asked to call Farah.', result: 'person' },
          { step: 'report', log: 'One missed visit and one open call added to the count.' },
        ],
      },
      {
        id: 'medical',
        name: 'Patient asks a medical question',
        outcome: 'The patient reaches a person quickly, and automation never answers a medical question.',
        run: [
          { step: 'inquiry', log: 'Vikram asks about a symptom.' },
          { step: 'reply', log: 'Automated reply explains that staff will answer this.' },
          { step: 'sort', log: 'Medical question. Automation stops here.' },
          { step: 'reception', log: 'Passed to reception straight away with the message.', result: 'person' },
        ],
      },
    ],
  },
};
