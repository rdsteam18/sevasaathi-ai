'use strict';

// Run: node benchmark.js — no network, browser, key, or dependencies required.
const { performance } = require('node:perf_hooks');
const { sample, validate, makeAnalysis, steps } = require('./app.js');

const fixtures = [
  {
    id: 'SS-SAMPLE-01',
    need: 'Rescue',
    areaCue: /Nikol/i,
    countCue: /\b12\s+log/i,
    needCue: /need rescue/i,
    urgencyCue: /rising water|roads are blocked/i,
    actionCue: /call 112/i,
  },
  {
    id: 'SS-SAMPLE-02',
    need: 'Food',
    areaCue: /Maninagar/i,
    countCue: /\b50\s+log/i,
    needCue: /khana chahiye|no food/i,
    urgencyCue: /aaj|tonight/i,
    actionCue: /verified relief group/i,
  },
  {
    id: 'SS-SAMPLE-03',
    need: 'Shelter',
    areaCue: /पालडी/u,
    countCue: /दो बुज़ुर्ग/u,
    needCue: /आश्रय चाहिए/u,
    urgencyCue: /आज रात/u,
    actionCue: /relief desk.*confirm/i,
  },
];

const checks = [
  'Need stated',
  'Area and city stated',
  'People affected stated',
  'Urgency clue or reason stated',
  'Verifiable next step stated',
  'Unverified status explicit',
];

function evaluate(fixture) {
  const input = sample.find((item) => item.id === fixture.id);
  if (!input) throw new Error('Missing fixture ' + fixture.id);

  // Put the same known city in the raw text; the baseline is never denied facts
  // that the form was given. Score meaning, not whether labels are present.
  const raw = input.detail + ' City: ' + input.city + '.';
  const fields = validate({
    detail: input.detail,
    city: input.city,
    area: input.area,
    people: input.people,
  });
  if (Object.keys(fields.errors).length) throw new Error('Fixture not valid: ' + fixture.id);
  const output = makeAnalysis(fields.value);
  const english = output.draft.en;
  const action = steps(output.rule[0], output.urgency.danger).join(' ');
  const unverified = /(?:\bunverified\b|\bnot verified\b|\bnot confirmed\b)/i;
  const rawChecks = [
    fixture.needCue.test(raw),
    fixture.areaCue.test(raw) && raw.includes(input.city),
    fixture.countCue.test(raw),
    fixture.urgencyCue.test(raw),
    fixture.actionCue.test(raw),
    unverified.test(raw),
  ];
  const structuredChecks = [
    output.rule[0] === fixture.need && english.includes('Need: ' + fixture.need),
    english.includes('Approximate area: ' + input.area + ', ' + input.city),
    english.includes('People affected: ' + input.people),
    /(?:immediate danger|time-sensitive|older people)/i.test(output.urgency.reason),
    fixture.actionCue.test(action),
    unverified.test(english),
  ];
  return { input, fields, output, rawChecks, structuredChecks };
}

function medianBatchMs(rows) {
  // Developer microbenchmark: validation and offline analysis only. No human,
  // browser rendering, network, model calls, or submission elapsed time.
  const processInput = (input) => makeAnalysis(validate(input).value);
  for (let i = 0; i < 300; i++) processInput(rows[i % rows.length].fields.value);
  const batches = [];
  let checksum = 0;
  for (let batch = 0; batch < 7; batch++) {
    const start = performance.now();
    for (let i = 0; i < 600; i++) {
      checksum += processInput(rows[i % rows.length].fields.value).urgency.score;
    }
    batches.push((performance.now() - start) / 600);
  }
  if (!checksum) throw new Error('Benchmark produced no scores');
  return batches.sort((a, b) => a - b)[3];
}

const passCount = (flags) => flags.filter(Boolean).length;
const rows = fixtures.map(evaluate);
console.table(
  rows.map((row) => ({
    Case: row.input.title,
    'Raw (out of 6)': passCount(row.rawChecks),
    'Structured (out of 6)': passCount(row.structuredChecks),
    Category: row.output.rule[0],
    'Urgency (heuristic)': row.output.urgency.level + ' ' + row.output.urgency.score + '/100',
    'Immediate danger flag': row.output.urgency.danger ? 'Yes' : 'No',
  })),
);
const rawTotal = rows.reduce((total, row) => total + passCount(row.rawChecks), 0);
const structuredTotal = rows.reduce(
  (total, row) => total + passCount(row.structuredChecks),
  0,
);
console.log('Checklist:', checks.join(' | '));
console.log(
  'Completeness: raw ' +
    rawTotal +
    '/' +
    rows.length * checks.length +
    ', structured ' +
    structuredTotal +
    '/' +
    rows.length * checks.length +
    '.',
);
console.log(
  'Developer benchmark only, ' +
    process.version +
    ' ' +
    process.platform +
    '/' +
    process.arch +
    ': ' +
    medianBatchMs(rows).toFixed(3) +
    ' ms/report (median of 7 batch averages, 600 reports each).',
);
if (structuredTotal !== rows.length * checks.length) process.exitCode = 1;
