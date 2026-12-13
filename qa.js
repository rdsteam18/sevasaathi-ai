'use strict';

const variants = [
  { width: 320, label: '320px phone' },
  { width: 390, label: '390px phone' },
  { width: 768, label: '768px tablet' },
  { width: 1024, label: '1024px desktop' },
  { width: 640, label: '640px with 200% text', large: true },
];

const checks = document.getElementById('qa-checks');
const previews = document.getElementById('qa-previews');
const report = document.getElementById('qa-result');
let total = 0,
  passed = 0;

/** Write each result as text; a failed case cannot suppress later cases. */
function check(name, ok, extra = '') {
  total++;
  if (ok) passed++;
  const row = document.createElement('li');
  row.className = ok ? 'pass' : 'fail';
  row.textContent = (ok ? 'PASS' : 'FAIL') + ' · ' + name + (extra ? ' · ' + extra : '');
  checks.append(row);
}

function realBoxes(doc, selector) {
  return [...doc.querySelectorAll(selector)].filter((el) => el.getClientRects().length > 0);
}

/** Inspect actual element widths, not only root scrollWidth (which CSS can mask). */
function clipping(doc) {
  const root = doc.documentElement;
  const view = root.clientWidth;
  const overflowing = realBoxes(
    doc,
    'nav a, main h1, main h2, main h3, .hero a, .hero button, .panel a, .panel button, .panel legend, .panel summary, .panel .check, .panel input, .panel textarea, .panel select, #category, #authority, #reason, #priority, #summary, #letter, #sos, .match, .case, .fieldError, #formState, .barRow, .quickActions, .letterActions',
  ).filter((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.left < -1 || rect.right > view + 1) return true;
    if (el.matches('input, textarea, select')) return false;
    return el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2;
  });
  return {
    view,
    width: root.scrollWidth,
    labels: overflowing.slice(0, 5).map((el) => el.id || el.className || el.tagName),
  };
}

/** Validate exactly the explicit labels and ID references used by this app. */
function names(doc) {
  const controls = [
    ...doc.querySelectorAll('input:not([type="hidden"]),textarea,select,meter'),
  ];
  const unlabeled = controls
    .filter((el) => !el.labels?.length && !el.getAttribute('aria-label'))
    .map((el) => el.id || el.tagName);
  const missingRefs = [
    ...doc.querySelectorAll('[aria-describedby],[aria-labelledby]'),
  ].flatMap((el) =>
    ['aria-describedby', 'aria-labelledby'].flatMap((attr) =>
      (el.getAttribute(attr) || '').split(/\s+/).filter((id) => id && !doc.getElementById(id)),
    ),
  );
  const allIds = [...doc.querySelectorAll('[id]')].map((el) => el.id);
  return { unlabeled, missingRefs, duplicate: allIds.length !== new Set(allIds).size };
}

const settle = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

function waitForFrame(frame) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error('App did not load; serve both pages on the same origin.')),
      9000,
    );
    frame.addEventListener(
      'load',
      () => {
        clearTimeout(timer);
        try {
          const doc = frame.contentDocument;
          if (!doc?.getElementById('heroSample') || !doc.querySelector('#sampleList button'))
            throw Error('App controls are not ready; serve both pages on the same origin.');
          resolve(doc);
        } catch (error) {
          reject(error);
        }
      },
      { once: true },
    );
  });
}

/** Constrain the real app, then exercise sample, Hindi focus and long-text states. */
async function probe(variant) {
  const { width, label, large } = variant;
  const section = document.createElement('section');
  const title = document.createElement('h3');
  title.textContent = label;
  const frame = document.createElement('iframe');
  frame.width = String(width);
  frame.height = '440';
  frame.title = label + ' layout preview';
  const loaded = waitForFrame(frame);
  frame.src = 'index.html';
  section.append(title, frame);
  previews.append(section);
  const doc = await loaded;
  const win = frame.contentWindow;
  const $ = (id) => doc.getElementById(id);
  const bodyBase = parseFloat(win.getComputedStyle(doc.body).fontSize);
  const rootBase = parseFloat(win.getComputedStyle(doc.documentElement).fontSize);
  if (large) {
    doc.documentElement.style.fontSize = 2 * rootBase + 'px';
    doc.body.style.fontSize = 2 * bodyBase + 'px';
  }
  await settle();
  const actual = doc.documentElement.clientWidth;
  check(
    label + ' viewport',
    Math.abs(win.innerWidth - width) <= 1,
    'viewport ' + win.innerWidth + 'px; usable width ' + actual + 'px',
  );
  if (large) {
    const bodyScale = parseFloat(win.getComputedStyle(doc.body).fontSize) / bodyBase;
    const rootScale =
      parseFloat(win.getComputedStyle(doc.documentElement).fontSize) / rootBase;
    check(
      label + ' text sizing',
      bodyScale === 2 && rootScale === 2,
      'root ' + rootScale + '×; body ' + bodyScale + '×',
    );
  }

  const accessibility = names(doc);
  check(
    label + ' labels and references',
    !accessibility.unlabeled.length &&
      !accessibility.missingRefs.length &&
      !accessibility.duplicate,
    [
      ...accessibility.unlabeled,
      ...accessibility.missingRefs,
      accessibility.duplicate ? 'duplicate IDs' : '',
    ]
      .filter(Boolean)
      .join(', '),
  );
  let attemptedRequests = 0;
  win.fetch = async () => {
    attemptedRequests++;
    throw Error('Network deliberately disabled in QA.');
  };

  const trigger = $('heroSample');
  trigger.focus();
  const triggerFocused = doc.activeElement === trigger;
  trigger.click();
  await settle();
  check(
    label + ' one-click demo',
    !$('result').hidden &&
      !$('sampleNotice').hidden &&
      $('priority').textContent.includes('97/100') &&
      attemptedRequests === 0,
  );
  check(
    label + ' demo focus transfer',
    triggerFocused && doc.activeElement === $('resultTitle'),
    'focus → ' + (doc.activeElement?.id || 'unnamed'),
  );

  const hindi = $('jumpHindi');
  hindi.focus();
  const hindiFocused = doc.activeElement === hindi;
  hindi.click();
  await settle();
  check(
    label + ' Hindi shortcut and focus',
    hindiFocused &&
      doc.activeElement === $('draftHeading') &&
      $('letter').lang === 'hi' &&
      $('hiBtn').getAttribute('aria-pressed') === 'true' &&
      $('letter').textContent.includes('सहायता अनुरोध'),
    'focus → ' + (doc.activeElement?.id || 'unnamed'),
  );
  const demo = clipping(doc);
  check(
    label + ' demo has no horizontal clipping',
    demo.width <= demo.view + 1 && !demo.labels.length,
    demo.width +
      '/' +
      demo.view +
      'px' +
      (demo.labels.length ? ' · ' + demo.labels.join(', ') : ''),
  );

  $('clearSample').click();
  $('detail').value =
    'Synthetic shelter request with a long unbroken reference. ' +
    'न'.repeat(180) +
    ' ' +
    'X'.repeat(650);
  $('need').value = 'Shelter';
  $('people').value = '2';
  $('city').value = 'C'.repeat(60);
  $('area').value = 'A'.repeat(80);
  $('reportForm').requestSubmit($('analyzeBtn'));
  await settle();
  const stress = clipping(doc);
  check(
    label + ' long synthetic request has no horizontal clipping',
    !$('result').hidden && stress.width <= stress.view + 1 && !stress.labels.length,
    stress.width +
      '/' +
      stress.view +
      'px' +
      (stress.labels.length ? ' · ' + stress.labels.join(', ') : ''),
  );

  $('area').value = '';
  $('reportForm').requestSubmit($('analyzeBtn'));
  await settle();
  check(
    label + ' missing area is explained and focused',
    doc.activeElement === $('area') &&
      $('area').getAttribute('aria-invalid') === 'true' &&
      Boolean($('areaError').textContent.trim()),
  );
}

async function run() {
  if (location.protocol === 'file:') {
    report.dataset.state = 'fail';
    report.textContent =
      'Serve these local files over HTTP and open qa.html, or open qa.html on GitHub Pages. The harness needs same-origin frames.';
    return;
  }
  for (const variant of variants) {
    try {
      await probe(variant);
    } catch (error) {
      check(variant.label + ' setup', false, error.message);
    }
  }
  report.dataset.state = passed === total ? 'pass' : 'fail';
  report.textContent =
    passed +
    '/' +
    total +
    ' responsive and accessibility checks passed. Focus transfers use scripted activation of native buttons; repeat with Tab and Enter using the manual steps below.';
}
run();
