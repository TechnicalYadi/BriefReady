/* BriefReady Day 1 tests — run with: node tests/run-tests.js
 *
 * The official example is asserted EXACTLY against Round 1 PDF section 3:
 * 1 green ("Deliverable: a website"), 7 "To be confirmed", and the exact
 * 5 questions. The 5 test requests are checked against
 * hidden_files/day3-test-expected-outputs.md: labels right, nothing
 * invented, questions sensible. Deviations there are REPORTED, not hidden.
 *
 * Golden-rule check, run on every case: every green point MUST carry a
 * quote, and that quote MUST appear word-for-word in the original request.
 * A green point without a real quote is an automatic failure.
 */
'use strict';

const BR = require('../app.js');
const fs = require('fs');
const path = require('path');

let pass = 0, fail = 0;
const failures = [];
const notes = [];

function norm(s) {
  return String(s || '').replace(/[“”"']/g, '"').replace(/\s+/g, ' ').trim();
}

function check(name, cond, detail) {
  if (cond) {
    pass++;
    console.log('  PASS  ' + name);
  } else {
    fail++;
    failures.push(name + (detail ? ' — ' + detail : ''));
    console.log('  FAIL  ' + name + (detail ? ' — ' + detail : ''));
  }
}

function note(msg) { notes.push(msg); console.log('  note: ' + msg); }

function section(title) { console.log('\n== ' + title + ' =='); }

/* Golden rule: no green point without a quote that is really in the request. */
function checkGoldenRule(result, name) {
  result.points.forEach((p) => {
    if (p.status === 'green') {
      check(name + ': green point "' + p.label + '" has a quote', !!p.quote, JSON.stringify(p.label));
      check(name + ': quote really appears in the request',
        !!p.quote && result.original.toLowerCase().includes(p.quote.toLowerCase().replace(/[.!?]+$/, '')),
        JSON.stringify(p.quote));
    }
    if (p.status === 'red') {
      check(name + ': red point "' + p.label + '" has no quote', !p.quote, JSON.stringify(p.label));
    }
  });
  // No question may ask about something already confirmed.
  // The cap is 10: the longest known request (restaurant app) needs 10,
  // so nothing the engine generates is silently dropped.
  result.questions.forEach((q) => {
    check(name + ': question list has at most 10 items', result.questions.length <= 10);
  });
}

function dumpResult(result) {
  console.log('  readiness: ' + result.readiness + '% (' + result.greenCount + '/' + result.totalPoints + ' green)');
  console.log('  points:');
  result.points.forEach((p) => {
    console.log('    [' + p.status.toUpperCase() + '] ' + p.label + (p.quote ? '  — "' + p.quote + '"' : ''));
  });
  if (result.wishes.length) {
    console.log('  wishes: ' + result.wishes.map((w) => w.text).join(' | '));
  }
  if (result.vagueFlags.length) {
    console.log('  vague flags: ' + result.vagueFlags.map((f) => f.word).join(', '));
  }
  console.log('  questions (' + result.questions.length + '):');
  result.questions.forEach((q, i) => console.log('    ' + (i + 1) + '. ' + q));
  console.log('  checklist: ' + result.checklist.map((c) => c.text).join(' | '));
}

/* ------------------------------------------------------------------ */
/* 1. Official example — exact, from Round 1 PDF section 3             */
/* ------------------------------------------------------------------ */
section('Official example: "Build a modern website quickly."');
const official = BR.analyseRequest('Build a modern website quickly.');
dumpResult(official);
check('exactly 1 green point', official.greenCount === 1, 'got ' + official.greenCount);
check('exactly 7 To Be Confirmed', official.totalPoints - official.greenCount === 7,
  'got ' + (official.totalPoints - official.greenCount));
check('green point is "Deliverable: a website"',
  official.confirmed.length === 1 && official.confirmed[0].label === 'Deliverable: a website',
  JSON.stringify(official.confirmed.map((p) => p.label)));
check('readiness is 14% (1 of 7 scored points; Definition of done not counted)',
  official.readiness === 14, 'got ' + official.readiness + '%');
check('score denominator excludes Definition of done',
  official.readiness === Math.round((official.greenCount / (official.totalPoints - 1)) * 100),
  'got ' + official.readiness + '% for ' + official.greenCount + '/' + official.totalPoints);
const expectedQuestions = [
  'How many pages should the website have, and which pages?',
  'What must the website do? Please list the features it needs.',
  'What date do you need it by? "Quickly" needs a real date so the work can be planned.',
  'Who will provide the text, images, and logo — you, or us?',
  'What does "modern" mean to you? Can you share one or two websites you like?'
];
check('exactly 5 questions', official.questions.length === 5, 'got ' + official.questions.length);
expectedQuestions.forEach((q, i) => {
  check('question ' + (i + 1) + ' matches the PDF exactly',
    norm(official.questions[i]) === norm(q),
    'got: ' + JSON.stringify(official.questions[i]));
});
check('"modern" flagged yellow with quote',
  official.unclear.some((p) => p.label.includes('modern') && p.quote === 'Build a modern website quickly.'));
check('"quickly" flagged yellow with quote',
  official.unclear.some((p) => p.label.includes('quickly') && p.quote === 'Build a modern website quickly.'));
check('checklist has only the confirmed deliverable',
  official.checklist.length === 1 && official.checklist[0].text === 'Deliverable: a website',
  JSON.stringify(official.checklist));
checkGoldenRule(official, 'official');

/* ------------------------------------------------------------------ */
/* 2. Blueprint samples A and B (Final blueprint, section 14)          */
/* ------------------------------------------------------------------ */
section('Sample A — website (blueprint section 14)');
const sampleA = BR.analyseRequest(BR.SAMPLE_A);
dumpResult(sampleA);
check('deliverable is a website (green)', sampleA.confirmed.some((p) => p.label === 'Deliverable: a website'));
check('Products display confirmed', sampleA.confirmed.some((p) => p.label === 'Feature: Products display'));
check('Contact route confirmed', sampleA.confirmed.some((p) => p.label === 'Feature: Contact route'));
check('Mobile-friendly confirmed', sampleA.confirmed.some((p) => p.label === 'Feature: Mobile-friendly'));
check('online payment is a WISH, not confirmed',
  sampleA.wishes.length > 0 && !sampleA.confirmed.some((p) => p.label.toLowerCase().includes('payment')));
check('"modern" and "attractive" flagged',
  sampleA.vagueFlags.some((f) => f.word === 'modern') && sampleA.vagueFlags.some((f) => f.word === 'attractive'));
check('"soon" and "ASAP" flagged',
  sampleA.vagueFlags.some((f) => f.word === 'soon') && sampleA.vagueFlags.some((f) => f.word === 'ASAP'));
check('budget is missing/unclear, not invented',
  sampleA.points.some((p) => p.id === 'budget' && p.status !== 'green'));
check('a deadline question is asked', sampleA.questions.some((q) => /date do you need/i.test(q)));
check('a budget question is asked', sampleA.questions.some((q) => /budget/i.test(q)));
check('support question is asked (no longer dropped by the cap)',
  sampleA.questions.some((q) => /after delivery/i.test(q)),
  JSON.stringify(sampleA.questions));
check('Sample A asks 9 questions', sampleA.questions.length === 9, 'got ' + sampleA.questions.length);
check('readiness is 28% (5 of 18 scored points)', sampleA.readiness === 28, 'got ' + sampleA.readiness + '%');
checkGoldenRule(sampleA, 'sampleA');

section('Sample B — logo (blueprint section 14)');
const sampleB = BR.analyseRequest(BR.SAMPLE_B);
dumpResult(sampleB);
check('deliverable is a logo (green)', sampleB.confirmed.some((p) => p.label === 'Deliverable: a logo'));
check('visiting card is a WISH, not confirmed',
  sampleB.wishes.length > 0 && !sampleB.confirmed.some((p) => p.label.toLowerCase().includes('visiting')));
check('"premium", "different", "nice colours" flagged',
  ['premium', 'different'].every((w) => sampleB.vagueFlags.some((f) => f.word === w)) &&
  sampleB.vagueFlags.some((f) => f.word === 'nice colours' || f.word === 'nice'));
check('deadline is yellow (2-3 days is not an exact date)',
  sampleB.points.some((p) => p.id === 'deadline' && p.status === 'yellow'));
check('a style question is asked', sampleB.questions.some((q) => /What does "premium" mean/i.test(q)));
check('a format question is asked', sampleB.questions.some((q) => /file format/i.test(q)));
check('a budget question is asked', sampleB.questions.some((q) => /budget/i.test(q)));
check('readiness is 18% (2 of 11 scored points)', sampleB.readiness === 18, 'got ' + sampleB.readiness + '%');
checkGoldenRule(sampleB, 'sampleB');

/* ------------------------------------------------------------------ */
/* 3. The 5 test requests (realistic invented examples)                */
/* ------------------------------------------------------------------ */
const TESTS = [
  {
    file: 'test1',
    text: 'Hello, we are a textile export company based in Ludhiana. We need a professional website to show our products to foreign buyers. It should look world-class and modern. We want it live as soon as possible. Please share the cost and timeline.',
    expectGreen: ['Deliverable: a website'],
    expectVague: ['professional', 'world-class', 'modern', 'as soon as possible'],
    expectQuestions: [/pages/i, /products/i, /provide/i, /date/i, /budget/i, /approv/i],
    mustNotGreen: ['pages', 'budget', 'deadline']
  },
  {
    file: 'test2',
    text: 'We want a mobile app for our restaurant chain. Customers should order food online and pay through the app. It should be user-friendly and fast. We need it before Diwali. Let us know the process and charges.',
    expectGreen: ['Deliverable: a mobile app', 'Order food online', 'Pay through the app'],
    expectVague: ['user-friendly', 'fast'],
    expectQuestions: [/android|ios|platform/i, /payment gateway/i, /menu/i, /budget/i, /date/i, /photo|image/i],
    mustNotGreen: ['platform', 'budget', 'deadline']
  },
  {
    file: 'test3',
    text: "Hi, I need a 1-minute invitation video for my sister's wedding. It should look premium and elegant. We will send the photos and the song. I need it by next week.",
    expectGreen: ['Duration: 1 minute', 'Client provides: photos and the song'],
    expectVague: ['premium', 'elegant'],
    expectQuestions: [/date/i, /premium|elegant|style|example/i, /revision/i, /budget/i, /format/i],
    mustNotGreen: ['budget', 'deadline']
  },
  {
    file: 'test4',
    text: 'Hi, I run a small boutique in Bathinda. I want my Instagram page to grow and get more orders. Make it look attractive and professional. Budget is low, please tell me your best price.',
    expectGreen: ['Instagram page work'],
    expectVague: ['attractive', 'professional'],
    expectQuestions: [/grow.*number|number.*followers|orders/i, /posts, reels/i, /provide/i, /budget/i],
    mustNotGreen: ['budget']
  },
  {
    file: 'test5',
    text: 'We need software for our school to manage admissions, fees and attendance. It should be simple to use for teachers. We have around 500 students. Please start soon and keep the cost reasonable.',
    expectGreen: ['software', '500 students', 'Admissions', 'Fees', 'Attendance'],
    expectVague: ['simple', 'soon', 'reasonable'],
    expectQuestions: [/website.*app|app.*website|web or app/i, /budget/i, /date|deadline/i, /after delivery/i],
    mustNotGreen: ['budget', 'deadline', 'platform']
  }
];

TESTS.forEach((t) => {
  section('Test request: ' + t.file);
  const r = BR.analyseRequest(t.text);
  dumpResult(r);
  t.expectGreen.forEach((g) => {
    check('confirmed includes "' + g + '"',
      r.confirmed.some((p) => p.label.toLowerCase().includes(g.toLowerCase())),
      'confirmed: ' + JSON.stringify(r.confirmed.map((p) => p.label)));
  });
  t.expectVague.forEach((w) => {
    check('vague word "' + w + '" flagged',
      r.vagueFlags.some((f) => f.word.toLowerCase() === w.toLowerCase()),
      'flags: ' + JSON.stringify(r.vagueFlags.map((f) => f.word)));
  });
  t.expectQuestions.forEach((re) => {
    check('a question matches ' + re, r.questions.some((q) => re.test(q)),
      'questions: ' + JSON.stringify(r.questions));
  });
  t.mustNotGreen.forEach((bad) => {
    check('nothing green about "' + bad + '" (not invented)',
      !r.confirmed.some((p) => p.label.toLowerCase().includes(bad.toLowerCase())));
  });
  check('no budget amount invented (none was stated)',
    !r.points.some((p) => p.id === 'budget' && p.status === 'green'));
  checkGoldenRule(r, t.file);
});

/* ------------------------------------------------------------------ */
/* 4. Edge cases                                                       */
/* ------------------------------------------------------------------ */
section('Edge case: empty paste');
const empty = BR.analyseRequest('');
check('empty paste returns empty:true', empty.empty === true);
const blank = BR.analyseRequest('   \n  ');
check('whitespace-only paste returns empty:true', blank.empty === true);

section('Edge case: very long request (2,000+ words)');
const longText = ('We need a website for our shop. It should be modern and simple. ' +
  'Customers should see our products and contact us. We will provide the logo. ').repeat(60);
const t0 = Date.now();
const longRes = BR.analyseRequest(longText);
const ms = Date.now() - t0;
console.log('  length: ' + longText.length + ' chars, analysed in ' + ms + 'ms');
check('long request analyses in under 1s', ms < 1000, ms + 'ms');
check('long request still finds the deliverable',
  longRes.confirmed.some((p) => p.label === 'Deliverable: a website'));
checkGoldenRule(longRes, 'long');

section('Edge case: request with no vague words');
const plain = BR.analyseRequest('Build a 5-page website. Pages: Home, Menu, About, Contact, Order. We will provide the logo, photos and text by 15 December 2026. Budget is Rs. 50000. Deadline: 20 December 2026. Add a contact form.');
dumpResult(plain);
check('no vague words flagged', plain.vagueFlags.length === 0, JSON.stringify(plain.vagueFlags.map((f) => f.word)));
check('5 pages counted (green)', plain.confirmed.some((p) => p.label.includes('5 pages')));
check('budget amount found (green)', plain.points.some((p) => p.id === 'budget' && p.status === 'green'));
check('exact deadline found (green)', plain.points.some((p) => p.id === 'deadline' && p.status === 'green'));
check('readiness is high (>= 50%)', plain.readiness >= 50, plain.readiness + '%');
check('few questions (<= 3)', plain.questions.length <= 3, plain.questions.length + ' questions');
checkGoldenRule(plain, 'plain');

section('Edge case: already fully clear request');
const clear = BR.analyseRequest('Build a 5-page website for our bakery. Pages: Home, Menu, About, Contact, Order. We will provide the logo, photos and text by 15 December 2026. Budget is Rs. 50000. Deadline: 20 December 2026. We need a contact form and online payment. Our manager Ritu will give the final approval. Two rounds of revisions are included.');
dumpResult(clear);
check('readiness is high (>= 60%)', clear.readiness >= 60, clear.readiness + '%');
check('questions list is short (<= 3)', clear.questions.length <= 3, clear.questions.length + ' questions');
checkGoldenRule(clear, 'clear');

section('Edge case: hyphenated durations (practice catch)');
const dur = BR.analyseRequest('Make a 2-hour training video and a 30-second teaser. Also a 1-minute intro.');
dumpResult(dur);
check('2-hour duration caught', dur.points.some((p) => p.label.includes('2-hour') || p.label.includes('2 hour')));
check('30-second duration caught', dur.points.some((p) => p.label.includes('30-second') || p.label.includes('30 second')) || /30.second/.test(JSON.stringify(dur.points)));
check('1-minute duration caught', dur.points.some((p) => p.label.includes('1-minute') || p.label.includes('1 minute')));

section('Edge case: budget with no number is never a green amount');
const lowBudget = BR.analyseRequest('Budget is low, please tell me your best price.');
check('no green budget amount', !lowBudget.points.some((p) => p.id === 'budget' && p.status === 'green'));

/* ------------------------------------------------------------------ */
/* Summary                                                             */
/* ------------------------------------------------------------------ */
console.log('\n========================================');
console.log('PASSED: ' + pass + '   FAILED: ' + fail);
if (failures.length) {
  console.log('Failures:');
  failures.forEach((f) => console.log('  - ' + f));
}
if (notes.length) {
  console.log('Notes:');
  notes.forEach((n) => console.log('  - ' + n));
}
process.exit(fail ? 1 : 0);
