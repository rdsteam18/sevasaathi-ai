(function () {
  'use strict';

  const cli = typeof module === 'object' && Boolean(module.exports);
  const api = cli ? require('./app.js') : window.SevaSaathi;
  const example = {
    detail: 'Need temporary shelter for a family tonight.',
    city: 'Ahmedabad',
    area: 'Paldi',
    people: 2,
  };
  const reply = {
    summary: 'Reported food need, not independently verified.',
    en: 'Please confirm a safe meal handoff.',
    hi: 'कृपया भोजन सहायता की पुष्टि करें।',
    category: 'Food',
    possibleImmediateDanger: false,
  };
  const fixture = (...bytes) => Uint8Array.from(bytes);
  const waveHeader = fixture(82, 73, 70, 70, 0, 0, 0, 0, 87, 65, 86, 69);
  const category = (text) => api.classify(text).rule[0];
  const local = (input) => api.makeAnalysis(input || example);
  const matches = (need, place) => api.matchResources(need, place || example);
  const urgency = (text, need = 'Food', people = 1, danger = false) =>
    api.priority(text, need, people, danger);

  function equal(actual, expected) {
    if (actual !== expected) throw new Error('Expected ' + expected + ', got ' + actual);
  }

  function ok(condition) {
    if (!condition) throw new Error('Expected a truthy result');
  }

  function includes(text, expected) {
    if (!text.includes(expected)) throw new Error('Missing expected text: ' + expected);
  }

  function pairTests(rows, fn) {
    return rows.map(([name, ...args]) => [name, () => fn(...args)]);
  }

  // All Gemini fixtures use an injected fetch; the suite never calls the network.
  const bodyResponse = (body) => ({ ok: true, json: async () => body });
  const textResponse = (text) =>
    bodyResponse({ candidates: [{ content: { parts: [{ text }] } }] });
  const apiResponse = (data = reply) => textResponse(JSON.stringify(data));
  function refine(fetcher, { input = example, signal } = {}) {
    return api.refineAnalysis(local(input), input, 'mock-test-key', null, signal, fetcher);
  }

  function expectOffline(result) {
    equal(result.mode, 'offline');
    equal(result.analysis.draft.en, local().draft.en);
  }

  const groups = [
    [
      'Category detection',
      [
        ...pairTests(
          [
            ['English food request', 'We need food for 50 residents.', 'Food'],
            ['Hindi shelter', 'आज रात आश्रय चाहिए', 'Shelter'],
            ['Hinglish medicine', 'Patient ko dawai chahiye', 'Medicine'],
            ['Flood is rescue', 'Flood and rising water near houses', 'Rescue'],
            ['Blood support', 'Blood donor may be needed', 'Blood'],
            ['Hinglish transport', 'Relief gaadi is needed', 'Transport'],
            ['English volunteer need', 'We need a volunteer team', 'Volunteers'],
            [
              'Hindi immediate medical cue',
              'एक व्यक्ति को सांस लेने में मुश्किल है',
              'Medicine',
            ],
            ['Mixed-script food request', 'Need खाना supplies today', 'Food'],
            ['Hinglish rising water', 'Pani chadh raha hai aur log fase hue hain', 'Rescue'],
            ['English keyword boundary', 'Bride needs assistance', 'Other'],
            ['Empty report', '', 'Other'],
          ],
          (text, expected) => equal(category(text), expected),
        ),
        [
          'Unknown report has zero confidence',
          () => equal(api.classify('Unclear').confidence, 0),
        ],
        [
          'Keyword confidence is bounded',
          () => {
            const score = api.classify('Rescue flood trapped stranded baadh बचाव').confidence;
            ok(score > 0 && score <= 96);
          },
        ],
        [
          'Explicit need overrides inferred need',
          () => {
            equal(local({ ...example, need: 'Transport' }).rule[0], 'Transport');
          },
        ],
        [
          'Explicit need does not claim keyword confidence',
          () => {
            equal(local({ ...example, need: 'Transport' }).confidence, 0);
          },
        ],
      ],
    ],

    [
      'Urgency and safety',
      [
        [
          'Manual danger takes precedence',
          () => equal(urgency('Quiet', 'Food', 1, true).score, 97),
        ],
        [
          'Manual danger says why',
          () => {
            includes(urgency('Quiet', 'Food', 1, true).reason, 'you marked');
          },
        ],
        [
          'An English trapped report is High',
          () => {
            equal(urgency('Children trapped by the flood', 'Rescue', 12).level, 'High');
          },
        ],
        ...pairTests(
          [
            ['Hindi plain सांस', 'एक व्यक्ति को सांस लेने में मुश्किल है'],
            ['Hindi nasalized साँस', 'व्यक्ति को साँस नहीं आ रही'],
            ['Hindi danger with nukta', 'जान को ख़तरा है'],
            ['Hindi unconscious', 'व्यक्ति बेहोश है'],
            ['Hinglish trapped phrase', 'log fase hue hain'],
            ['Hinglish rising water', 'paani chadh raha hai'],
            ['English fire cue', 'fire spreading'],
            ['Hindi fire ignition cue', 'घर में आग लग गई'],
            ['English drowning cue', 'someone is drowning'],
            ['English heart attack cue', 'someone may be having a heart attack'],
            ['English bleeding cue', 'one person is bleeding'],
            ['Hindi filled water cue', 'यहाँ पानी भर गया है'],
            ['Hindi rooftop cue', 'परिवार छत पर है'],
            ['English ambulance cue', 'we need an ambulance'],
          ],
          (text) => equal(urgency(text).danger, true),
        ),
        [
          'Fire danger cues work in English, Hinglish and Hindi',
          () => {
            for (const detail of [
              'Fire in my house',
              'ghar mein aag hai',
              'घर में आग है',
              'The building is burning',
              'There is smoke in my house',
            ]) {
              const result = urgency(detail, 'Other');
              equal(result.danger, true, detail);
              equal(result.level, 'High', detail);
            }
            equal(urgency('We are meeting near the fireplace').danger, false);
            equal(urgency('We need support near a campfire').danger, false);
            equal(urgency('कृपया आगे का रास्ता बताएं').danger, false);
          },
        ],
        [
          'A large food request can be High without a danger flag',
          () => {
            const result = urgency('Need food tonight, families have no food', 'Food', 50);
            equal(result.level, 'High');
            equal(result.danger, false);
          },
        ],
        [
          'Large groups add priority points',
          () => {
            ok(
              urgency('food today', 'Food', 50).score > urgency('food today', 'Food', 2).score,
            );
          },
        ],
        [
          'The word know does not trigger the now urgency bonus',
          () => {
            const ordinary = urgency('I know we need food', 'Food', 1);
            const urgent = urgency('We need food now', 'Food', 1);
            equal(ordinary.score, urgency('We need food', 'Food', 1).score);
            ok(urgent.score > ordinary.score);
          },
        ],
        [
          'Waiting period affects the reason',
          () => {
            includes(urgency('७ दिन से food की जरूरत').reason, '7 day(s)');
          },
        ],
        [
          'Hindi shelter recognizes older people',
          () => {
            includes(
              urgency('आज रात बुज़ुर्गों को आश्रय चाहिए', 'Shelter').reason,
              'older people',
            );
          },
        ],
        [
          'Unknown situation never asserts a safety clearance',
          () => {
            includes(urgency('unclear event', 'Other', null).reason, 'not a safety clearance');
          },
        ],
        [
          'Rescue advice includes India 112',
          () => {
            includes(api.steps('Rescue', true).join(' '), 'call 112');
          },
        ],
        [
          'Blood donation advice keeps hospital verification',
          () => {
            includes(api.steps('Blood', false).join(' '), 'licensed blood centre');
          },
        ],
      ],
    ],

    [
      'Resource matching',
      [
        ['Same-area shelter ranks first', () => equal(matches('Shelter')[0].zone, 'Paldi')],
        ['Exact location score is 100%', () => equal(matches('Shelter')[0].score, 100)],
        [
          'Match explains need and location',
          () => {
            const { why } = matches('Shelter')[0];
            includes(why, 'Need type');
            includes(why, 'same area');
          },
        ],
        [
          'City-wide sample outranks a different area',
          () => {
            const result = matches('Shelter', { ...example, area: 'Unknown area' });
            equal(result[0].zone, 'City-wide');
            ok(result[0].score > result[1].score);
          },
        ],
        [
          'Ahmedabad Hindi aliases match the same area',
          () => {
            equal(matches('Rescue', { city: 'अहमदाबाद', area: 'निकोल' })[0].zone, 'Nikol');
          },
        ],
        [
          'Ahmedabad Gujarati aliases match the same area',
          () => {
            equal(matches('Shelter', { city: 'અમદાવાદ', area: 'પાલડી' })[0].zone, 'Paldi');
          },
        ],
        [
          'Different city has no misleading matches',
          () => {
            equal(matches('Shelter', { city: 'Surat', area: 'Paldi' }).length, 0);
          },
        ],
        ['Unknown need has no invented matches', () => equal(matches('Other').length, 0)],
        [
          'All ranked entries support the requested need',
          () => {
            ok(matches('Shelter').every((result) => result.needs.includes('Shelter')));
          },
        ],
        ['Matches are capped at three results', () => equal(matches('Shelter').length, 3)],
      ],
    ],

    [
      'Bilingual drafts and SOS',
      [
        [
          'English draft includes the location',
          () => includes(local().draft.en, 'Paldi, Ahmedabad'),
        ],
        [
          'Hindi draft includes the location',
          () => includes(local().draft.hi, 'Paldi, Ahmedabad'),
        ],
        [
          'Hindi draft has a real Hindi heading',
          () => includes(local().draft.hi, 'सहायता अनुरोध'),
        ],
        [
          'English draft marks facts unverified',
          () => includes(local().draft.en, 'unverified'),
        ],
        [
          'Hindi draft marks facts unverified',
          () => includes(local().draft.hi, 'पुष्टि बाकी'),
        ],
        [
          'Known head count is preserved',
          () => includes(local().draft.en, 'People affected: 2'),
        ],
        [
          'Unknown head count is stated as unknown',
          () => {
            includes(local({ ...example, people: null }).draft.en, 'Not confirmed');
          },
        ],
        [
          'Media-only draft asks to confirm details',
          () => {
            includes(local({ ...example, detail: '' }).draft.en, 'details need confirmation');
          },
        ],
        [
          'SOS gives approximate location',
          () => {
            includes(api.sosText(example, 'Shelter'), 'Paldi, Ahmedabad');
          },
        ],
        [
          'SOS gives a qualified number',
          () => {
            includes(api.sosText(example, 'Shelter'), '2 people may be affected');
          },
        ],
        [
          'SOS says when count is missing',
          () => {
            includes(api.sosText({ ...example, people: null }, 'Shelter'), 'unconfirmed');
          },
        ],
      ],
    ],

    [
      'Input validation',
      [
        [
          'Empty input returns all three required errors',
          () => {
            equal(Object.keys(api.validate({}).errors).sort().join(','), 'area,city,detail');
          },
        ],
        ...pairTests(
          [
            ['Short detail rejected', { detail: 'short' }, 'detail'],
            ['Whitespace area rejected', { area: '  ' }, 'area'],
            ['Missing city rejected', { city: '' }, 'city'],
            ['Too-long detail rejected', { detail: 'x'.repeat(1501) }, 'detail'],
            ['Too-long city rejected', { city: 'x'.repeat(61) }, 'city'],
            ['Too-long area rejected', { area: 'x'.repeat(81) }, 'area'],
            ['A fractional count is rejected', { people: 1.5 }, 'people'],
            ['A negative count is rejected', { people: -2 }, 'people'],
            ['Zero count is rejected', { people: 0 }, 'people'],
            ['Count exponent rejected', { people: '1e3' }, 'people'],
            ['Count hex rejected', { people: '0x10' }, 'people'],
            ['Overflow count rejected', { people: '10001' }, 'people'],
          ],
          (input, key) => ok(api.validate({ ...example, ...input }).errors[key]),
        ),
        ...pairTests(
          [
            ['Hindi number accepted', '१७', 17],
            ['Gujarati number accepted', '૫૦', 50],
            ['Fullwidth number accepted', '２５', 25],
            ['Maximum number accepted', '10000', 10000],
            ['Blank number stays unknown', '  ', null],
          ],
          (people, expected) =>
            equal(api.validate({ ...example, people }).value.people, expected),
        ),
        [
          'Exact maximum detail length accepted',
          () => {
            equal(
              api.validate({ ...example, detail: 'x'.repeat(1500) }).errors.detail,
              undefined,
            );
          },
        ],
        [
          'Valid media permits blank detail',
          () => {
            equal(api.validate({ ...example, detail: '' }, true).errors.detail, undefined);
          },
        ],
        [
          'Optional media never excuses a missing area',
          () => {
            ok(api.validate({ ...example, detail: '', area: '' }, true).errors.area);
          },
        ],
        [
          'Outer whitespace is normalized',
          () => {
            equal(api.validate({ ...example, city: '  Ahmedabad  ' }).value.city, 'Ahmedabad');
          },
        ],
        [
          'An unsupported selected need falls back to automatic',
          () => {
            equal(api.validate({ ...example, need: 'Unsupported' }).value.need, '');
          },
        ],
      ],
    ],

    [
      'Defensive text, media and edge cases',
      [
        [
          'The real plain-text writer does not create markup',
          () => {
            const target = cli ? {} : document.createElement('div');
            const note = '<report>Families & volunteers</report>';
            equal(api.writePlainText(target, note), target);
            equal(target.textContent, note);
            if (!cli) equal(target.childElementCount, 0);
          },
        ],
        [
          'The plain-text writer keeps Unicode intact',
          () => {
            const target = cli ? {} : document.createElement('div');
            api.writePlainText(target, 'Nikol · राहत / સહાય');
            equal(target.textContent, 'Nikol · राहत / સહાય');
          },
        ],
        [
          'Drafts remove recognizable email addresses',
          () => {
            const result = local({
              ...example,
              detail: 'Need shelter. Email helper@example.test',
            });
            ok(!result.draft.en.includes('helper@example.test'));
          },
        ],
        [
          'Contact redaction handles email and URL',
          () => {
            equal(
              api.removeContacts('See https://demo.example helper@example.test'),
              'See [link omitted] [contact omitted]',
            );
          },
        ],
        [
          'The redactor handles Hindi phone digits',
          () => {
            includes(api.removeContacts('Call ९८७६५४३२१०'), '[number omitted]');
          },
        ],
        [
          'Tracking ID follows the public format',
          () => {
            ok(/^SS-[A-Z2-9]{8}$/.test(api.trackingId()));
          },
        ],
        [
          'All six fixture IDs are unique and labelled',
          () => {
            equal(new Set(api.sample.map((item) => item.id)).size, 6);
            ok(api.sample.every((item) => item.id.startsWith('SS-SAMPLE-')));
          },
        ],
        [
          'Every fixture has consistent category and urgency',
          () => {
            for (const item of api.sample) {
              const result = local(item);
              equal(result.rule[0], item.category);
              equal(result.urgency.level, item.level);
            }
          },
        ],
        ...pairTests(
          [
            [
              'PNG header accepted',
              'image/png',
              fixture(137, 80, 78, 71, 13, 10, 26, 10),
              true,
            ],
            ['JPEG header accepted', 'image/jpeg', fixture(255, 216, 255), true],
            ['PNG and JPEG mismatch rejected', 'image/png', fixture(255, 216, 255), false],
            ['Short WebP header rejected', 'image/webp', fixture(82, 73, 70, 70), false],
            ['WAV header accepted', 'audio/wav', waveHeader, true],
            ['WebM header accepted', 'audio/webm', fixture(26, 69, 223, 163), true],
            ['Unsupported media type denied', 'text/plain', fixture(65, 66, 67), false],
            ['Empty image header denied', 'image/jpeg', fixture(), false],
          ],
          (mime, bytes, expected) => equal(api.matchesMediaHeader(mime, bytes), expected),
        ),
      ],
    ],

    [
      'Gemini mocked integration and fallback',
      [
        [
          'Request uses Gemini with no cookies, referrer or redirect',
          async () => {
            const result = await refine(async (url, request) => {
              includes(url, 'https://generativelanguage.googleapis.com/v1beta/models/');
              includes(url, ':generateContent');
              equal(request.credentials, 'omit');
              equal(request.redirect, 'error');
              equal(request.referrerPolicy, 'no-referrer');
              const payload = JSON.parse(request.body);
              ok(
                payload.generationConfig.responseSchema.required.includes(
                  'possibleImmediateDanger',
                ),
              );
              return apiResponse();
            });
            equal(result.mode, 'gemini');
          },
        ],
        [
          'The key is a header and never in the body or URL',
          async () => {
            const result = await refine(async (url, request) => {
              equal(request.headers['x-goog-api-key'], 'mock-test-key');
              ok(!url.includes('mock-test-key') && !request.body.includes('mock-test-key'));
              return apiResponse();
            });
            equal(result.mode, 'gemini');
          },
        ],
        [
          'Contact details are removed before the model call',
          async () => {
            const input = { ...example, detail: 'Food needed: coordinator@example.test' };
            const result = await refine(
              async (_url, request) => {
                ok(!request.body.includes('coordinator@example.test'));
                return apiResponse();
              },
              { input },
            );
            equal(result.mode, 'gemini');
          },
        ],
        [
          'Rate limit keeps the offline draft',
          async () => {
            expectOffline(await refine(async () => ({ ok: false, status: 429 })));
          },
        ],
        [
          'Authentication failure keeps the offline draft',
          async () => {
            expectOffline(await refine(async () => ({ ok: false, status: 401 })));
          },
        ],
        [
          'Server failure keeps the offline draft',
          async () => {
            expectOffline(await refine(async () => ({ ok: false, status: 500 })));
          },
        ],
        [
          'Network rejection keeps the offline draft',
          async () => {
            expectOffline(
              await refine(async () => {
                throw new Error('Synthetic network error');
              }),
            );
          },
        ],
        [
          'Malformed JSON keeps the offline draft',
          async () => {
            expectOffline(await refine(async () => textResponse('invalid response')));
          },
        ],
        [
          'Empty candidates keep the offline draft',
          async () => {
            expectOffline(await refine(async () => bodyResponse({ candidates: [] })));
          },
        ],
        [
          'Missing model fields keep the offline draft',
          async () => {
            expectOffline(await refine(async () => apiResponse({ en: 'English only' })));
          },
        ],
        [
          'Unknown model category keeps the offline draft',
          async () => {
            expectOffline(
              await refine(async () => apiResponse({ ...reply, category: 'Unknown' })),
            );
          },
        ],
        [
          'Wrong danger type keeps the offline draft',
          async () => {
            const invalid = { ...reply, possibleImmediateDanger: 'yes' };
            const result = await refine(async () => apiResponse(invalid));
            expectOffline(result);
          },
        ],
        [
          'Cancellation never replaces the offline draft',
          async () => {
            const control = new AbortController();
            const result = await refine(
              async () => {
                control.abort();
                return apiResponse();
              },
              { signal: control.signal },
            );
            expectOffline(result);
          },
        ],
        [
          'Gemini never clears a local immediate-danger flag',
          async () => {
            const result = await refine(async () => apiResponse(), {
              input: { ...example, danger: true },
            });
            equal(result.mode, 'gemini');
            equal(result.analysis.urgency.danger, true);
            equal(result.analysis.urgency.score, 97);
          },
        ],
        [
          'Gemini can flag danger when uncertain',
          async () => {
            const result = await refine(async () =>
              apiResponse({
                ...reply,
                possibleImmediateDanger: true,
              }),
            );
            equal(result.analysis.urgency.danger, true);
          },
        ],
        [
          'Gemini respects an explicitly selected need',
          async () => {
            const result = await refine(async () => apiResponse(), {
              input: { ...example, need: 'Transport' },
            });
            equal(result.analysis.rule[0], 'Transport');
          },
        ],
        [
          'Gemini drafts retain unverified and review labels',
          async () => {
            const result = await refine(async () => apiResponse());
            includes(result.analysis.draft.en, 'unverified');
            includes(result.analysis.draft.en, 'review before sharing');
            includes(result.analysis.draft.hi, 'साझा करने से पहले समीक्षा करें');
          },
        ],
      ],
    ],
  ];

  // The panel is created only for ?test=1; normal app screens are unchanged.
  function buildPanel() {
    const section = document.createElement('section');
    section.id = 'automated-test-results';
    section.className = 'panel';
    section.setAttribute('aria-labelledby', 'automated-test-heading');
    const heading = document.createElement('h2');
    heading.id = 'automated-test-heading';
    heading.textContent = 'Automated test results';
    const summary = document.createElement('p');
    summary.setAttribute('role', 'status');
    summary.setAttribute('aria-live', 'polite');
    summary.setAttribute('aria-atomic', 'true');
    summary.textContent = 'Running local and mocked integration tests…';
    section.append(heading, summary);
    document.querySelector('main').prepend(section);
    return { section, summary };
  }

  function showResults(panel, rows, result) {
    if (!panel) return;
    const fragment = document.createDocumentFragment();
    for (const [group, tests] of rows) {
      const heading = document.createElement('h3');
      heading.textContent = group;
      const list = document.createElement('ol');
      for (const { name, error } of tests) {
        const item = document.createElement('li');
        item.textContent = error ? 'FAIL · ' + name + ': ' + error : 'PASS · ' + name;
        list.append(item);
      }
      fragment.append(heading, list);
    }
    panel.section.append(fragment);
    panel.summary.textContent =
      result.total + ' total · ' + result.pass + ' passed · ' + result.fail + ' failed';
  }

  async function run(panel) {
    const rows = [];
    let pass = 0;
    let total = 0;
    for (const [group, tests] of groups) {
      const results = [];
      for (const [name, test] of tests) {
        total++;
        let error = '';
        try {
          await test();
          pass++;
          console.log('PASS · ' + group + ' · ' + name);
        } catch (problem) {
          error = problem?.message || String(problem);
          console.error('FAIL · ' + group + ' · ' + name + ': ' + error);
        }
        results.push({ name, error });
      }
      rows.push([group, results]);
    }
    console.log(pass + '/' + total + ' tests passed');
    const result = { pass, total, fail: total - pass };
    showResults(panel, rows, result);
    return result;
  }

  if (cli) {
    run().then((result) => {
      if (result.fail) process.exitCode = 1;
    });
  } else {
    window.runSevaSaathiTests = () => run();
    const requested = new URLSearchParams(location.search).get('test') === '1';
    if (requested) run(buildPanel());
  }
})();
