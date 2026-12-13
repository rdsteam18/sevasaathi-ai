'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const APP_PATH = path.join(__dirname, 'app.js');
const SCRIPT = new vm.Script(fs.readFileSync(APP_PATH, 'utf8'), { filename: APP_PATH });
const HTML = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const STORAGE_KEY = 'sevasaathi-cases-v1';
const REPORT = {
  detail: 'Nikol flood: 12 people are trapped and water is rising.',
  city: 'Ahmedabad',
  area: 'Nikol',
  people: '12',
};

/** Provide only the DOM needed by the app; no browser or network is involved. */
function createElement(tag, document, hidden = false) {
  let text = '';
  const attributes = new Map();
  return {
    tagName: tag.toUpperCase(),
    value: '',
    checked: false,
    disabled: false,
    hidden,
    className: '',
    files: [],
    style: {},
    children: [],
    listeners: new Map(),
    set textContent(value) {
      text = value == null ? '' : String(value);
      this.children.length = 0;
    },
    get textContent() {
      return text + this.children.map((child) => child.textContent).join('');
    },
    set innerHTML(_value) {
      throw new Error('HTML writes are not allowed in this plain-text fixture');
    },
    get firstChild() {
      return this.children[0] ?? null;
    },
    get childElementCount() {
      return this.children.length;
    },
    get classList() {
      return {
        contains: (name) => this.className.split(/\s+/).includes(name),
        toggle: (name, enabled) => {
          const classes = new Set(this.className.split(/\s+/).filter(Boolean));
          if (enabled) classes.add(name);
          else classes.delete(name);
          this.className = [...classes].join(' ');
        },
      };
    },
    append(...nodes) {
      this.children.push(...nodes);
    },
    replaceChildren(...nodes) {
      this.textContent = '';
      this.append(...nodes);
    },
    getAttribute(name) {
      return attributes.get(name) ?? null;
    },
    setAttribute(name, value) {
      attributes.set(name, String(value));
    },
    removeAttribute(name) {
      attributes.delete(name);
    },
    focus() {
      document.activeElement = this;
    },
    addEventListener(name, listener) {
      this.listeners.set(name, listener);
    },
    requestSubmit(submitter) {
      let prevented = false;
      assert.equal(typeof this.listeners.get('submit'), 'function');
      this.listeners.get('submit')({
        submitter,
        preventDefault() {
          prevented = true;
        },
      });
      assert.equal(prevented, true, 'the handler must prevent navigation');
    },
    click() {
      assert.equal(typeof this.onclick, 'function');
      if (!this.disabled) return this.onclick();
    },
  };
}

/** Read markup IDs and initial hidden flags, then evaluate in an independent VM. */
function boot({ stored, fetchImpl } = {}) {
  const nodes = new Map();
  const storedValues = new Map();
  if (stored !== undefined) storedValues.set(STORAGE_KEY, stored);
  const requests = [];
  const clipboard = [];
  const document = {
    activeElement: null,
    getElementById(id) {
      return nodes.get(id) ?? null;
    },
    createElement(tag) {
      return createElement(tag, this);
    },
  };
  document.body = document.createElement('body');
  for (const [, tag, attrs] of HTML.matchAll(/<([a-z][a-z0-9-]*)\b([^<>]*)>/gi)) {
    const id = attrs.match(/(?:^|\s)id="([^"]+)"/)?.[1];
    if (!id) continue;
    assert.equal(nodes.has(id), false, 'duplicate ID: ' + id);
    const node = createElement(tag, document, /(?:^|\s)hidden(?=\s|\/|$)/.test(attrs));
    node.id = id;
    nodes.set(id, node);
  }
  SCRIPT.runInNewContext(
    {
      document,
      window: {},
      location: { search: '' },
      URLSearchParams,
      AbortController,
      navigator: { clipboard: { writeText: async (text) => clipboard.push(text) } },
      // The asserted UI updates are synchronous; leave animation timers inert.
      setTimeout: () => 1,
      clearTimeout: () => {},
      localStorage: {
        getItem: (key) => storedValues.get(key) ?? null,
        setItem: (key, value) => storedValues.set(key, String(value)),
      },
      fetch: async (...args) => {
        requests.push(args);
        if (fetchImpl) return fetchImpl(...args);
        throw new Error('Network disabled in the UI test fixture');
      },
    },
    { timeout: 1000 },
  );

  function element(id) {
    const node = nodes.get(id);
    assert.ok(node, 'missing element: ' + id);
    return node;
  }

  return {
    element,
    requests,
    clipboard,
    document,
    storedValues,
    fill(fields = REPORT) {
      for (const [id, value] of Object.entries(fields)) element(id).value = value;
    },
    submit() {
      element('reportForm').requestSubmit(element('analyzeBtn'));
    },
  };
}

test('missing required fields are explained and marked aria-invalid', () => {
  const ui = boot();
  ui.submit();
  for (const id of ['detail', 'city', 'area']) {
    assert.equal(ui.element(id).getAttribute('aria-invalid'), 'true');
    assert.ok(ui.element(id + 'Error').textContent.trim());
  }
  assert.equal(ui.element('people').getAttribute('aria-invalid'), null);
  assert.equal(ui.element('formState').classList.contains('error'), true);
  assert.equal(ui.document.activeElement, ui.element('detail'));
  assert.equal(ui.element('result').hidden, true);
  assert.equal(ui.requests.length, 0);
});

test('valid offline submit renders rescue category and high priority', () => {
  const ui = boot();
  ui.fill();
  ui.submit();
  assert.equal(ui.element('result').hidden, false);
  assert.match(ui.element('category').textContent, /^Rescue\b/);
  assert.match(ui.element('priority').textContent, /High priority.*97\/100/);
  assert.equal(ui.element('meter').value, 97);
  assert.equal(ui.element('urgentNotice').hidden, false);
  assert.match(ui.element('resultAnnounce').textContent, /Rescue.*High priority/);
  assert.equal(ui.requests.length, 0);
});

test('inert markup is rendered literally as draft text', () => {
  const ui = boot();
  const note = '<note>Families & volunteers</note>';
  ui.fill({ ...REPORT, detail: 'Help request. ' + note });
  ui.submit();
  const letter = ui.element('letter');
  assert.ok(letter.textContent.includes(note));
  assert.equal(letter.childElementCount, 0);
});

test('saving writes only case metadata to localStorage', () => {
  const ui = boot();
  const detail = REPORT.detail + ' Unique synthetic narrative.';
  const key = 'fake-key-not-a-credential';
  ui.fill({ ...REPORT, detail, key });
  ui.element('media').files = [{ name: 'synthetic-attachment.png' }];
  ui.submit();
  ui.element('save').click();
  assert.equal(ui.storedValues.size, 1);
  const raw = ui.storedValues.get(STORAGE_KEY);
  const saved = JSON.parse(raw);
  assert.equal(saved.length, 1);
  assert.deepEqual(Object.keys(saved[0]).sort(), [
    'area',
    'category',
    'city',
    'id',
    'level',
    'sample',
    'status',
  ]);
  assert.match(saved[0].id, /^SS-[A-Z2-9]{8}$/);
  assert.equal(saved[0].category, 'Rescue');
  assert.equal(saved[0].status, 'Pending');
  assert.equal(saved[0].sample, false);
  for (const privateFixture of [detail, key, 'synthetic-attachment.png']) {
    assert.equal(raw.includes(privateFixture), false);
  }
  assert.equal(ui.requests.length, 0);
});

test('corrupt localStorage shows a notice and a valid save recovers', () => {
  const ui = boot({ stored: '{not valid JSON' });
  assert.match(ui.element('formState').textContent, /storage is unavailable/i);
  assert.match(ui.element('caseList').textContent, /no saved cases/i);
  ui.fill();
  ui.submit();
  assert.equal(ui.element('result').hidden, false);
  ui.element('save').click();
  assert.equal(JSON.parse(ui.storedValues.get(STORAGE_KEY)).length, 1);
});

test('Gemini without a key shows an error and does not fetch', async () => {
  const ui = boot();
  ui.fill();
  ui.element('sendGemini').click();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(ui.element('key').getAttribute('aria-invalid'), 'true');
  assert.match(ui.element('keyError').textContent, /Gemini key/i);
  assert.equal(ui.element('formState').classList.contains('error'), true);
  assert.equal(ui.document.activeElement, ui.element('key'));
  assert.equal(ui.element('result').hidden, true);
  assert.equal(ui.requests.length, 0);
});

test('Hindi and English draft toggles update language and aria-pressed', () => {
  const ui = boot();
  ui.fill();
  ui.submit();
  ui.element('jumpHindi').click();
  assert.equal(ui.element('letter').lang, 'hi');
  assert.match(ui.element('letter').textContent, /सहायता अनुरोध/u);
  assert.equal(ui.element('hiBtn').getAttribute('aria-pressed'), 'true');
  assert.equal(ui.element('enBtn').getAttribute('aria-pressed'), 'false');
  assert.equal(ui.document.activeElement, ui.element('draftHeading'));
  ui.element('enBtn').click();
  assert.equal(ui.element('letter').lang, 'en');
  assert.equal(ui.element('hiBtn').getAttribute('aria-pressed'), 'false');
  assert.equal(ui.element('enBtn').getAttribute('aria-pressed'), 'true');
});

test('case resolution persists status and preserves the case ID on re-open', () => {
  const ui = boot();
  ui.fill();
  ui.submit();
  ui.element('save').click();
  const toggle = ui.element('caseList').children[0].children[1];
  const [initial] = JSON.parse(ui.storedValues.get(STORAGE_KEY));
  toggle.click();
  assert.match(toggle.getAttribute('aria-label'), new RegExp('Mark pending ' + initial.id));
  assert.deepEqual(JSON.parse(ui.storedValues.get(STORAGE_KEY)), [
    { ...initial, status: 'Resolved' },
  ]);
  toggle.click();
  assert.deepEqual(JSON.parse(ui.storedValues.get(STORAGE_KEY)), [initial]);
});

test('mismatched media bytes are rejected and the offline draft remains', async () => {
  const ui = boot();
  ui.fill({ ...REPORT, key: 'synthetic-gemini-key' });
  ui.element('media').files = [
    {
      type: 'image/png',
      size: 3,
      slice: () => new Blob([Uint8Array.from([255, 216, 255])]),
    },
  ];
  ui.element('sendGemini').click();
  await new Promise((resolve) => setImmediate(resolve));
  assert.match(ui.element('mediaError').textContent, /does not match its format/i);
  assert.match(ui.element('resultMode').textContent, /Offline analysis/);
  assert.equal(ui.document.activeElement, ui.element('media'));
  assert.equal(ui.requests.length, 0);
});

test('Gemini fetch failure preserves the offline draft and clears the key', async () => {
  const ui = boot();
  ui.fill({ ...REPORT, key: 'synthetic-gemini-key' });
  ui.element('sendGemini').click();
  const original = ui.element('letter').textContent;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(ui.requests.length, 1);
  assert.match(ui.element('formState').textContent, /offline draft is unchanged/i);
  assert.equal(ui.element('letter').textContent, original);
  assert.ok(original.length > 0);
  assert.equal(ui.element('key').value, '');
  assert.equal(ui.element('sendGemini').disabled, false);
});

test('editing an analyzed request hides the stale draft until it is re-analyzed', () => {
  const ui = boot();
  ui.fill();
  ui.submit();
  assert.equal(ui.element('result').hidden, false);
  ui.element('detail').value = 'We need food donations for the community tonight.';
  ui.element('detail').listeners.get('input')();
  assert.equal(ui.element('result').hidden, true);
  assert.match(ui.element('resultAnnounce').textContent, /analyze again/i);
  ui.submit();
  assert.match(ui.element('category').textContent, /^Food\b/);
});

test('rewriting a legacy case stores only allowed metadata and skips invalid duplicates', () => {
  const prior = {
    id: 'SS-ABCDEFGH',
    area: 'Nikol',
    city: 'Ahmedabad',
    category: 'Rescue',
    level: 'High',
    status: 'Pending',
    sample: false,
  };
  const ui = boot({
    stored: JSON.stringify([
      { ...prior, key: 'synthetic-secret', detail: 'synthetic narrative', media: 'fixture' },
      { ...prior, id: ['SS-ABCDEFGH'] },
      { ...prior, status: 'Resolved' },
      { ...prior, id: 'SS-IJKLMNOP', category: 'Unknown' },
    ]),
  });
  const cases = ui.element('caseList');
  assert.equal(cases.children.length, 1);
  cases.children[0].children[1].click();
  assert.deepEqual(JSON.parse(ui.storedValues.get(STORAGE_KEY)), [
    { ...prior, status: 'Resolved' },
  ]);
});

test('hero sample routes offline and keeps fictional provenance', () => {
  const ui = boot();
  ui.element('heroSample').click();
  assert.equal(ui.element('sampleNotice').hidden, false);
  assert.match(ui.element('resultMode').textContent, /Sample input/);
  assert.match(ui.element('priority').textContent, /97\/100/);
  assert.equal(ui.document.activeElement, ui.element('resultTitle'));
  assert.equal(ui.requests.length, 0);
});

test('copy writes only the language currently shown and sends no request', async () => {
  const ui = boot();
  ui.fill();
  ui.submit();
  ui.element('jumpHindi').click();
  await ui.element('copy').click();
  assert.deepEqual(ui.clipboard, [ui.element('letter').textContent]);
  assert.match(ui.element('toastAnnounce').textContent, /copied/i);
  assert.equal(ui.requests.length, 0);
});

test('editing a pending Gemini result aborts it and ignores a late reply', async () => {
  let complete;
  const inProgress = new Promise((resolve) => {
    complete = resolve;
  });
  const ui = boot({ fetchImpl: () => inProgress });
  ui.fill({ ...REPORT, key: 'synthetic-key' });
  ui.element('sendGemini').click();
  const [, options] = ui.requests[0];
  ui.element('detail').value = 'Another food request for nearby residents.';
  ui.element('detail').listeners.get('input')();
  assert.equal(options.signal.aborted, true);
  complete({ ok: false });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(ui.element('result').hidden, true);
  assert.equal(ui.element('sendGemini').disabled, false);
  assert.match(ui.element('resultAnnounce').textContent, /analyze again/i);
});

test('skip link and language controls expose focus and language metadata', () => {
  assert.match(HTML, /<a\b[^>]*class="skip"[^>]*href="#main"/s);
  assert.match(HTML, /<main\b[^>]*id="main"[^>]*tabindex="-1"/s);
  assert.match(HTML, /<button\b[^>]*id="hiBtn"[^>]*lang="hi"[^>]*aria-controls="letter"/s);
  assert.match(HTML, /<button\b[^>]*id="enBtn"[^>]*aria-controls="letter"/s);
  assert.match(HTML, /<button\b[^>]*id="jumpSos"[^>]*aria-controls="sosBox"/s);
});
