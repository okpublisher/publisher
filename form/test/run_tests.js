// Δοκιμές της φόρμας του okpublisher.gr (form/Form.gs) με ψεύτικες υπηρεσίες Google: node form/test/run_tests.js
// Τίποτα δεν βγαίνει στο internet. Ελέγχει και το appsscript.json: χωρίς σωστό "webapp" η νέα έκδοση θα έσπαγε το /exec.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const DIR = path.join(__dirname, '..');
const CODE = fs.readFileSync(path.join(DIR, 'Form.gs'), 'utf8');
const ME = 'form-owner@example.com';

function makeEnv() {
  const sheets = {}, mails = [], cache = {};
  function makeSheet(name) {
    const sh = { name: name, rows: [], head: null, frozen: 0, cols: 0 };
    sh.getRange = function (r, c, nr, nc) {
      return {
        setValues: function (v) { if (r === 1) { sh.head = v[0].slice(); sh.cols = Math.max(sh.cols, v[0].length); } return this; },
        // όπως το Sheets: το κείμενο με απόστροφο επιστρέφεται χωρίς αυτήν
        getValues: function () { return sh.rows.slice(r - 2, r - 2 + nr).map(function (row) { return row.slice(c - 1, c - 1 + nc).map(function (x) { return typeof x === 'string' ? x.replace(/^'/, '') : x; }); }); },
        setFontWeight: function () { return this; },
      };
    };
    sh.setFrozenRows = function (n) { sh.frozen = n; };
    sh.getLastColumn = function () { return sh.cols; };
    sh.getLastRow = function () { return sh.rows.length + (sh.head ? 1 : 0); };
    sh.appendRow = function (row) { sh.rows.push(row); sh.cols = Math.max(sh.cols, row.length); };
    return sh;
  }
  const ctx = {
    console: { log: function () {} },
    SpreadsheetApp: { getActive: function () { return {
      getSheetByName: function (n) { return sheets[n] || null; },
      insertSheet: function (n) { sheets[n] = makeSheet(n); return sheets[n]; },
    }; } },
    CacheService: { getScriptCache: function () { return {
      get: function (k) { return k in cache ? cache[k] : null; },
      put: function (k, v) { cache[k] = String(v); },
    }; } },
    LockService: { getScriptLock: function () { return { tryLock: function () { return true; }, releaseLock: function () {} }; } },
    Session: { getEffectiveUser: function () { return { getEmail: function () { return ME; } }; } },
    MailApp: { sendEmail: function (o) { if (process.env.GOLDEN_OUT) GOLD.push({ test: GOLD_TEST, kind: 'mail', o: JSON.parse(JSON.stringify(o)) }); mails.push(o); } },
    Utilities: { Charset: { UTF_8: 'UTF-8' },
      base64Encode: function (x) { return (typeof x === 'string' ? Buffer.from(x, 'utf8') : Buffer.from(x)).toString('base64'); } },
    ContentService: {
      MimeType: { JSON: 'JSON' },
      createTextOutput: function (s) { return { setMimeType: function () { return this; }, getContent: function () { return s; } }; },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(CODE, ctx, { filename: 'Form.gs' });
  return { ctx: ctx, sheets: sheets, mails: mails, cache: cache,
    post: function (obj) { return JSON.parse(ctx.doPost({ postData: { contents: typeof obj === 'string' ? obj : JSON.stringify(obj) } }).getContent()); } };
}

const BASE = { name: 'Δοκιμή', business: 'Φούρνος Δοκιμή', email: 'lead@example.com', phone: '6900000000', plan: 'Μεσαίο',
  social: '@test', message: 'Γεια', lang: 'el', source: 'ig / bio', news: 'ναι' };
const SETUP = { type: 'setup', business: 'Φούρνος Δοκιμή', name: 'Υπεύθυνος', email: 'owner@example.com', about: 'Ψωμί και γλυκά',
  plan: 'Βασικό · 2 posts + 2 stories την εβδομάδα', times: 'αυτόματες', reels: 'στις θέσεις των reels', terms: 'v1-2026-11-25',
  bill_name: 'Φούρνος Δοκιμή ΙΚΕ', bill_afm: '123456783', bill_doy: 'Δοκιμαστική ΔΟΥ', bill_address: 'Οδός Δοκιμής 1, 00000 Πόλη' };
const BILL_HEAD = ['Επωνυμία τιμολόγησης', 'ΑΦΜ', 'ΔΟΥ', 'Διεύθυνση τιμολόγησης', 'Έλεγχος τιμολόγησης'];
function billEnd(a) { const h = Array.from(a); const i = h.indexOf('Επωνυμία τιμολόγησης'); return h.slice(i, i + 5); }
function col(sh, h) { const i = Array.from(sh.head).indexOf(h); assert.ok(i >= 0, 'λείπει η στήλη ' + h); return i; }

function owner(e) { return e.mails.filter(function (m) { return m.to === ME; }); }
function replies(e) { return e.mails.filter(function (m) { return m.to !== ME; }); }

const tests = [];
// GOLDEN_OUT=<αρχείο>: γράφει κάθε email ανά δοκιμή, για σύγκριση πριν/μετά από μια αλλαγή κειμένων.
const GOLD = [];
let GOLD_TEST = '';
function test(name, fn) { tests.push([name, fn]); }

test('αίτηση: γραμμή «νέο» + email στον λογαριασμό της φόρμας + αυτόματη απάντηση μόνο στον ενδιαφερόμενο', function () {
  const e = makeEnv();
  assert.deepStrictEqual(e.post(BASE), { ok: true });
  const sh = e.sheets['Ενδιαφέροντα'];
  assert.ok(sh, 'καρτέλα Ενδιαφέροντα');
  assert.strictEqual(sh.head.length, 13);
  assert.strictEqual(sh.head[12], 'Σύσταση');
  assert.strictEqual(sh.rows.length, 1);
  const r = sh.rows[0];
  assert.ok(r[0] instanceof Date || Object.prototype.toString.call(r[0]) === '[object Date]');
  assert.deepStrictEqual(Array.from(r.slice(1)), ['Δοκιμή', 'Φούρνος Δοκιμή', 'lead@example.com', '6900000000', 'Μεσαίο', "'@test", 'Γεια', 'el', 'νέο', 'ig / bio', 'ναι', '']);
  assert.strictEqual(e.mails.length, 2);
  const o = owner(e)[0], a = replies(e)[0];
  assert.strictEqual(o.replyTo, 'lead@example.com');
  assert.ok(/Νέο ενδιαφέρον: Φούρνος Δοκιμή \(Μεσαίο\)/.test(o.subject));
  assert.ok(/Αυτόματη απάντηση: στάλθηκε \(Μεσαίο\)/.test(o.body));
  assert.strictEqual(a.to, 'lead@example.com');
  assert.strictEqual(a.replyTo, ME);
});

test('αίτηση agency: ίδια καρτέλα, ίδιες στήλες· Πακέτο «Agency», ιστοσελίδα, [είδος · πελάτες]· δικό της email και απάντηση', function () {
  const e = makeEnv();
  assert.deepStrictEqual(e.post({ type: 'agency', name: 'Μαρία', business: 'Studio X', email: 'hi@studio.example', phone: '210',
    site_url: 'studio.example', kind: 'freelancer', clients: '8', message: 'Θέλουμε να συνεργαστούμε', lang: 'el', source: 'agencies', news: 'όχι' }), { ok: true });
  const sh = e.sheets['Ενδιαφέροντα'];
  assert.strictEqual(sh.head.length, 13, 'καμία νέα στήλη');
  assert.deepStrictEqual(Array.from(sh.rows[0].slice(1)), ['Μαρία', 'Studio X', 'hi@studio.example', '210', 'Agency', 'https://studio.example',
    '[Freelancer · ~8 πελάτες στα social] Θέλουμε να συνεργαστούμε', 'el', 'νέο', 'agencies', 'όχι', '']);
  const o = owner(e)[0], a = replies(e)[0];
  assert.ok(/Νέα αίτηση agency: Studio X/.test(o.subject) && /Έγκριση ως agency/.test(o.body), o.subject);
  assert.ok(/συνεργασία για agencies/.test(a.subject) && /agency-terms\.html/.test(a.body) && !/€\d/.test(a.body), a.body);
  assert.ok(!/δωρεάν εβδομάδα/i.test(a.body));
  e.post({ type: 'agency', name: 'Anna', business: 'Agency Y', email: 'y@agency.example', lang: 'en' });
  const a2 = replies(e)[1];
  assert.ok(/partnership for agencies/.test(a2.subject) && /^Hello Anna,/.test(a2.body));
  assert.strictEqual(e.sheets['Ενδιαφέροντα'].rows[1][7], '[Agency]', 'χωρίς μήνυμα: μόνο το είδος');
});

test('χωρίς τετραγωνάκι νέων → «όχι»· χωρίς πηγή → «—»', function () {
  const e = makeEnv();
  const d = Object.assign({}, BASE); delete d.news; delete d.source;
  e.post(d);
  const r = e.sheets['Ενδιαφέροντα'].rows[0];
  assert.strictEqual(r[11], 'όχι');
  assert.strictEqual(r[10], '—');
  assert.ok(/Νέα\/προσφορές με email: όχι/.test(owner(e)[0].body));
});

test('αυτόματη απάντηση: ανάλογα με το πακέτο (τιμή, posts/stories, 1ος μήνας δώρο, σετάρισμα)', function () {
  [['Βασικό', '€150 + ΦΠΑ', '2 posts και 2 stories την εβδομάδα (περίπου 9 + 9'],
   ['Μεσαίο', '€250 + ΦΠΑ', '4 posts και 4 stories την εβδομάδα (περίπου 17 + 17'],
   ['Καθημερινό', '€400 + ΦΠΑ', '7 posts και 7 stories την εβδομάδα (περίπου 30 + 30']].forEach(function (c) {
    const e = makeEnv();
    e.post(Object.assign({}, BASE, { plan: c[0] }));
    const a = replies(e)[0];
    assert.strictEqual(a.subject, 'okpublisher: το πακέτο «' + c[0] + '» και τα επόμενα βήματα');
    assert.ok(a.body.indexOf('Γεια σας,\n') === 0, a.body);
    assert.ok(a.body.indexOf(c[0] + ' · ' + c[1] + ' τον μήνα') >= 0, c[0]);
    assert.ok(a.body.indexOf(c[2]) >= 0, c[0]);
    assert.ok(/Μια δωρεάν εβδομάδα στη σελίδα σας\n3 posts και 3 stories στο Instagram και στο Facebook σας, δωρεάν: χωρίς κάρτα/.test(a.body), a.body);
    assert.ok(/4\. Αν σας αρέσει, διαλέγετε πακέτο, πληρώνετε με κάρτα και ξεκινάμε αμέσως/.test(a.body) && !/την 1η|μέσα του μήνα/.test(a.body));
    assert.ok(a.body.indexOf('https://okpublisher.gr/setup.html') >= 0);
    assert.ok(!/Δεν είστε σίγουροι/.test(a.body));
  });
});

test('αυτόματη απάντηση: χωρίς πακέτο → όλα τα πακέτα + πρόταση· αγγλικά με lang=en· πρόσθετο reels', function () {
  let e = makeEnv();
  e.post(Object.assign({}, BASE, { plan: '' }));
  let a = replies(e)[0];
  assert.strictEqual(a.subject, 'okpublisher: τα πακέτα και τα επόμενα βήματα');
  ['• Βασικό · €150', '• Μεσαίο · €250', '• Καθημερινό · €400', 'Όλα περιλαμβάνουν:', 'Δεν είστε σίγουροι'].forEach(function (t) { assert.ok(a.body.indexOf(t) >= 0, t); });
  assert.ok(/Αυτόματη απάντηση: στάλθηκε \(όλα τα πακέτα\)/.test(owner(e)[0].body));
  e = makeEnv();
  e.post(Object.assign({}, BASE, { lang: 'en', plan: 'Καθημερινό', name: 'Anna Smith', message: '[Πρόσθετο: γύρισμα/μοντάζ reels] Hi' }));
  a = replies(e)[0];
  assert.strictEqual(a.subject, 'okpublisher: the Daily plan and next steps');
  assert.ok(a.body.indexOf('Hello Anna,') === 0);
  assert.ok(a.body.indexOf('Daily · €400 + VAT a month') >= 0 && a.body.indexOf('A free week on your page') >= 0);
  assert.ok(/separate quote/.test(a.body));
  assert.ok(!/[α-ω]{4,}/.test(a.body.replace('Πρόσθετο', '')), 'χωρίς ελληνικά στο αγγλικό');
});

test('αυτόματη απάντηση: μία ανά email κάθε 6 ώρες (όχι πολλά email στον ίδιο)', function () {
  const e = makeEnv();
  e.post(BASE); e.post(Object.assign({}, BASE, { email: 'LEAD@example.com' })); e.post(Object.assign({}, BASE, { message: 'Ξανά' }));
  assert.strictEqual(replies(e).length, 1);
  assert.strictEqual(owner(e).length, 3, 'ο λογαριασμός ενημερώνεται για κάθε αίτηση');
  assert.ok(/Αυτόματη απάντηση: όχι/.test(owner(e)[2].body));
  e.post(Object.assign({}, BASE, { email: 'other@example.com' }));
  assert.strictEqual(replies(e).length, 2);
});

test('bot (κρυφό πεδίο website) → τίποτα, σιωπηλά', function () {
  const e = makeEnv();
  assert.deepStrictEqual(e.post(Object.assign({ website: 'x' }, BASE)), { ok: true });
  assert.strictEqual(Object.keys(e.sheets).length, 0);
  assert.strictEqual(e.mails.length, 0);
});

test('λείπουν πεδία ή λάθος email → απόρριψη χωρίς γραμμή/email', function () {
  const e = makeEnv();
  assert.strictEqual(e.post(Object.assign({}, BASE, { email: 'όχι-email' })).ok, false);
  assert.strictEqual(e.post(Object.assign({}, BASE, { business: '' })).ok, false);
  assert.strictEqual(e.post('{χαλασμένο').ok, false);
  assert.strictEqual(e.mails.length, 0);
});

test('τύποι στα κελιά (= + - @) γράφονται ως κείμενο', function () {
  const e = makeEnv();
  e.post(Object.assign({}, BASE, { name: '=HYPERLINK("x")', message: '+30 210', social: '-x' }));
  const r = e.sheets['Ενδιαφέροντα'].rows[0];
  assert.strictEqual(r[1], '\'=HYPERLINK("x")');
  assert.strictEqual(r[7], "'+30 210");
  assert.strictEqual(r[6], "'-x");
});

test('όρια μήκους και χαρακτήρες ελέγχου', function () {
  const e = makeEnv();
  e.post(Object.assign({}, BASE, { message: 'α'.repeat(5000), name: 'Α\u0007Β' }));
  const r = e.sheets['Ενδιαφέροντα'].rows[0];
  assert.strictEqual(r[7].length, 3000);
  assert.strictEqual(r[1], 'ΑΒ');
});

test('το πολύ 30 αιτήματα την ώρα', function () {
  const e = makeEnv();
  for (let i = 0; i < 30; i++) assert.strictEqual(e.post(Object.assign({}, BASE, { message: 'm' + i })).ok, true);
  const before = owner(e).length;
  assert.deepStrictEqual(e.post(Object.assign({}, BASE, { message: 'm30' })), { ok: false, error: 'busy' });
  assert.strictEqual(e.sheets['Ενδιαφέροντα'].rows.length, 30);
  // ασφάλεια 2026-12: ένα email στο okpublisher όταν γεμίζει το όριο, όχι ένα ανά άρνηση
  assert.strictEqual(owner(e).filter(function (m) { return /γέμισε το όριο/.test(m.subject); }).length, 1);
  assert.deepStrictEqual(e.post(Object.assign({}, BASE, { message: 'm31' })), { ok: false, error: 'busy' });
  assert.strictEqual(owner(e).length, before + 1, 'όχι δεύτερο email μέσα στην ώρα');
});

test('σετάρισμα: καρτέλα «Σεταρίσματα» + email «Σετάρισμα:»', function () {
  const e = makeEnv();
  assert.deepStrictEqual(e.post(SETUP), { ok: true });
  const sh = e.sheets['Σεταρίσματα'];
  assert.ok(sh);
  assert.strictEqual(sh.head[0], 'Χρόνος');
  assert.strictEqual(col(sh, 'Όροι (έκδοση)'), col(sh, 'Κατάσταση') + 1);
  assert.deepStrictEqual(Array.from(sh.head).slice(col(sh, 'Όροι (έκδοση)') + 1, -8), BILL_HEAD, 'τα στοιχεία τιμολόγησης μετά τους όρους');
  assert.deepStrictEqual(Array.from(sh.head).slice(-8), ['Μουσική στα reels', 'Δωρεάν εβδομάδα', 'Κωδικός πελάτη', 'Σύσταση', 'Ιστοσελίδα', 'Διεύθυνση καταστήματος',
    'Μουσική στα stories', 'Γλώσσα'], 'νέες στήλες πάντα στο τέλος');
  assert.strictEqual(sh.rows[0].length, sh.head.length);
  assert.strictEqual(sh.rows[0][col(sh, 'Κατάσταση')], 'νέο');
  assert.strictEqual(sh.rows[0][col(sh, 'Όροι (έκδοση)')], 'v1-2026-11-25');
  assert.ok(/Όροι: αποδοχή στη φόρμα, έκδοση v1-2026-11-25/.test(e.mails[0].body));
  assert.ok(!e.sheets['Ενδιαφέροντα'], 'δεν γράφει στα Ενδιαφέροντα');
  assert.strictEqual(e.mails[0].to, ME);
  assert.strictEqual(e.mails[0].replyTo, 'owner@example.com');
  assert.strictEqual(e.mails[0].subject, '[okpublisher.gr] Σετάρισμα OK-0002: Φούρνος Δοκιμή (Βασικό)');
});

test('σετάρισμα χωρίς αποδοχή όρων (ή με άκυρη τιμή) → απόρριψη, τίποτα στο Sheet', function () {
  const e = makeEnv();
  const d = Object.assign({}, SETUP); delete d.terms;
  assert.deepStrictEqual(e.post(d), { ok: false, error: 'terms not accepted' });
  assert.deepStrictEqual(e.post(Object.assign({}, SETUP, { terms: 'ναι' })), { ok: false, error: 'terms not accepted' });
  assert.ok(!e.sheets['Σεταρίσματα']);
  assert.strictEqual(e.mails.length, 0);
});

test('παλιά καρτέλα «Σεταρίσματα»: η στήλη όρων μπαίνει στο τέλος, οι υπόλοιπες μένουν στη θέση τους', function () {
  const e = makeEnv();
  const ss = e.ctx.SpreadsheetApp.getActive();
  const old = ss.insertSheet('Σεταρίσματα');
  const oldHead = ['Χρόνος'].concat(Array.from(vm.runInContext('FORM_.SETUP', e.ctx)).map(function (f) { return f[1]; }), ['Κατάσταση']);
  old.getRange(1, 1, 1, oldHead.length).setValues([oldHead]);
  old.appendRow(['t'].concat(oldHead.slice(1, -1).map(function () { return 'x'; }), ['νέο']));
  e.post(SETUP);
  assert.deepStrictEqual(Array.from(old.head).slice(0, oldHead.length), oldHead);
  assert.strictEqual(old.head[oldHead.length], 'Όροι (έκδοση)');
  assert.strictEqual(old.rows[1][oldHead.length - 1], 'νέο');
  assert.strictEqual(old.rows[1][oldHead.length], 'v1-2026-11-25');
});

test('σετάρισμα: στοιχεία τιμολόγησης στο Sheet και στο email· ΑΦΜ ως κείμενο', function () {
  const e = makeEnv();
  e.post(Object.assign({}, SETUP, { bill_afm: 'EL 012-345.670' }));
  const sh = e.sheets['Σεταρίσματα'], r = sh.rows[0];
  assert.deepStrictEqual(Array.from(r.slice(-13, -8)), ['Φούρνος Δοκιμή ΙΚΕ', "'012345670", 'Δοκιμαστική ΔΟΥ', 'Οδός Δοκιμής 1, 00000 Πόλη', 'ΟΚ']);
  const body = e.mails[0].body;
  assert.ok(/Τιμολόγηση:\nΕπωνυμία τιμολόγησης: Φούρνος Δοκιμή ΙΚΕ\nΑΦΜ: 012345670\nΔΟΥ: Δοκιμαστική ΔΟΥ\nΔιεύθυνση τιμολόγησης: Οδός Δοκιμής 1/.test(body), body);
  assert.ok(!/⚠/.test(body));
});

test('σετάρισμα από παλιά σελίδα (χωρίς τιμολόγηση) → γράφεται κανονικά, με σημείωση τι λείπει', function () {
  const e = makeEnv();
  const d = Object.assign({}, SETUP); ['bill_name', 'bill_afm', 'bill_doy', 'bill_address'].forEach(function (k) { delete d[k]; });
  assert.deepStrictEqual(e.post(d), { ok: true });
  const sh = e.sheets['Σεταρίσματα'], r = sh.rows[0];
  assert.strictEqual(r.length, sh.head.length);
  assert.strictEqual(r[col(sh, 'ΑΦΜ')], '');
  assert.strictEqual(r[col(sh, 'Έλεγχος τιμολόγησης')], 'Λείπουν: Επωνυμία τιμολόγησης, ΑΦΜ, ΔΟΥ, Διεύθυνση τιμολόγησης');
  assert.ok(/⚠ Λείπουν: Επωνυμία τιμολόγησης/.test(e.mails[0].body));
});

test('ΑΦΜ που δεν περνά τον έλεγχο → γράφεται, με σημείωση (δεν χάνεται το σετάρισμα)', function () {
  ['123456789', '12345678', '000000000', 'abcdefghi'].forEach(function (afm) {
    const e = makeEnv();
    assert.deepStrictEqual(e.post(Object.assign({}, SETUP, { bill_afm: afm })), { ok: true });
    const sh = e.sheets['Σεταρίσματα'];
    assert.strictEqual(sh.rows[0][col(sh, 'Έλεγχος τιμολόγησης')], 'Ο ΑΦΜ δεν περνά τον έλεγχο', afm);
    assert.ok(/⚠ Ο ΑΦΜ δεν περνά τον έλεγχο/.test(e.mails[0].body));
  });
});

test('έλεγχος ΑΦΜ (ψηφίο ελέγχου)', function () {
  const e = makeEnv();
  const ok = function (a) { return e.ctx.afmOk_(e.ctx.normAfm_(a)); };
  assert.strictEqual(ok('123456783'), true);
  assert.strictEqual(ok('012345670'), true);
  assert.strictEqual(ok('EL123456783'), true);
  assert.strictEqual(ok('gr 123 456 783'), true);
  assert.strictEqual(ok('123456784'), false);
  assert.strictEqual(ok('1234567830'), false);
});

test('καρτέλα με στήλη «Όροι» στο τέλος: τα στοιχεία τιμολόγησης μπαίνουν μετά, οι παλιές μένουν στη θέση τους', function () {
  const e = makeEnv();
  const ss = e.ctx.SpreadsheetApp.getActive();
  const old = ss.insertSheet('Σεταρίσματα');
  const oldHead = ['Χρόνος'].concat(Array.from(vm.runInContext('FORM_.SETUP', e.ctx)).map(function (f) { return f[1]; }), ['Κατάσταση', 'Όροι (έκδοση)']);
  old.getRange(1, 1, 1, oldHead.length).setValues([oldHead]);
  old.appendRow(['t'].concat(oldHead.slice(1, -2).map(function () { return 'x'; }), ['νέο', 'v3-2026-11-25']));
  e.post(SETUP);
  assert.deepStrictEqual(Array.from(old.head).slice(0, oldHead.length), oldHead);
  assert.deepStrictEqual(Array.from(old.head).slice(oldHead.length), BILL_HEAD.concat(['Μουσική στα reels', 'Δωρεάν εβδομάδα', 'Κωδικός πελάτη', 'Σύσταση', 'Ιστοσελίδα', 'Διεύθυνση καταστήματος',
    'Μουσική στα stories', 'Γλώσσα']));
  assert.strictEqual(old.rows[1][oldHead.length - 1], 'v1-2026-11-25');
  assert.strictEqual(old.rows[1][oldHead.length], 'Φούρνος Δοκιμή ΙΚΕ');
});

test('μουσική στα reels: νέα στήλη στο τέλος, οι παλιές μένουν στη θέση τους· και στο email', function () {
  const e = makeEnv();
  const ss = e.ctx.SpreadsheetApp.getActive();
  const old = ss.insertSheet('Σεταρίσματα');
  const oldHead = ['Χρόνος'].concat(Array.from(vm.runInContext('FORM_.SETUP', e.ctx)).map(function (f) { return f[1]; }), ['Κατάσταση', 'Όροι (έκδοση)'], BILL_HEAD);
  old.getRange(1, 1, 1, oldHead.length).setValues([oldHead]);
  e.post(Object.assign({}, SETUP, { music: 'Ήρεμη' }));
  assert.deepStrictEqual(Array.from(old.head).slice(0, oldHead.length), oldHead);
  assert.strictEqual(old.head[oldHead.length], 'Μουσική στα reels');
  assert.strictEqual(old.rows[0][oldHead.length], 'Ήρεμη');
  assert.strictEqual(old.rows[0][oldHead.length - 1], 'ΟΚ');
  assert.ok(/Μουσική στα reels: Ήρεμη/.test(e.mails[0].body), e.mails[0].body);
  e.post(SETUP);                                                      // παλιά σελίδα χωρίς το πεδίο
  assert.strictEqual(old.rows[1][oldHead.length], '');
  assert.ok(/Μουσική στα reels: —/.test(e.mails[1].body));
});

test('δωρεάν εβδομάδα: μία ανά ΑΦΜ — ο ίδιος ΑΦΜ ξανά → «όχι» στη στήλη και ⚠ στο email (χωρίς απόρριψη)', function () {
  const e = makeEnv();
  e.post(SETUP);
  e.post(Object.assign({}, SETUP, { email: 'other@example.com', bill_afm: 'EL 123 456 783' }));
  e.post(Object.assign({}, SETUP, { bill_afm: '012345670' }));
  const sh = e.sheets['Σεταρίσματα'], c = col(sh, 'Δωρεάν εβδομάδα');
  assert.deepStrictEqual(sh.rows.map(function (r) { return r[c]; }), ['ναι', 'όχι: ο ίδιος ΑΦΜ έχει ήδη σετάρισμα (γραμμή 2)', 'ναι']);
  assert.ok(/Δωρεάν εβδομάδα: ναι/.test(e.mails[0].body));
  assert.ok(/Δωρεάν εβδομάδα: ⚠ όχι: ο ίδιος ΑΦΜ/.test(e.mails[1].body), e.mails[1].body);
  assert.strictEqual(sh.rows.length, 3, 'γράφονται όλα');
});

test('δωρεάν εβδομάδα: χωρίς ΑΦΜ (παλιά σελίδα) → «ναι»', function () {
  const e = makeEnv();
  const d = Object.assign({}, SETUP); delete d.bill_afm;
  e.post(d); e.post(Object.assign({}, d, { email: 'other@example.com' }));
  const sh = e.sheets['Σεταρίσματα'];
  assert.deepStrictEqual(sh.rows.map(function (r) { return r[col(sh, 'Δωρεάν εβδομάδα')]; }), ['ναι', 'ναι']);
});

test('σετάρισμα χωρίς «Τι κάνει» → απόρριψη', function () {
  const e = makeEnv();
  const d = Object.assign({}, SETUP); delete d.about;
  assert.strictEqual(e.post(d).ok, false);
  assert.strictEqual(e.mails.length, 0);
});

test('διπλό πάτημα: η ίδια αίτηση δύο φορές → μία γραμμή, ένα email σε εμάς, μία απάντηση', function () {
  const e = makeEnv();
  assert.deepStrictEqual(e.post(BASE), { ok: true });
  assert.deepStrictEqual(e.post(BASE), { ok: true }, 'η σελίδα βλέπει «ok» (no-cors)');
  assert.strictEqual(e.sheets['Ενδιαφέροντα'].rows.length, 1);
  assert.strictEqual(owner(e).length, 1);
  assert.strictEqual(replies(e).length, 1);
  e.post(Object.assign({}, BASE, { message: 'Ξέχασα κάτι' }));       // διαφορετικό μήνυμα → κανονικά
  assert.strictEqual(e.sheets['Ενδιαφέροντα'].rows.length, 2);
  assert.strictEqual(owner(e).length, 2);
});

test('διπλό πάτημα στο σετάρισμα → μία γραμμή, χωρίς ψεύτικο «όχι» στη δωρεάν εβδομάδα', function () {
  const e = makeEnv();
  e.post(SETUP); e.post(SETUP);
  const sh = e.sheets['Σεταρίσματα'];
  assert.strictEqual(sh.rows.length, 1);
  assert.strictEqual(sh.rows[0][col(sh, 'Δωρεάν εβδομάδα')], 'ναι');
  assert.strictEqual(e.mails.length, 1);
});

test('διπλό πάτημα: ξανά μετά από 10 λεπτά → γράφεται', function () {
  const e = makeEnv();
  e.post(BASE);
  Object.keys(e.cache).filter(function (k) { return /^d:/.test(k); }).forEach(function (k) { delete e.cache[k]; });   // έληξε
  e.post(BASE);
  assert.strictEqual(e.sheets['Ενδιαφέροντα'].rows.length, 2);
});

test('κωδικός πελάτη: OK-0002, OK-0003… με σειρά· ο ίδιος ΑΦΜ → ο ίδιος κωδικός· στο email', function () {
  const e = makeEnv();
  e.post(SETUP);
  e.post(Object.assign({}, SETUP, { email: 'b@example.com', bill_afm: '012345670' }));
  e.post(Object.assign({}, SETUP, { email: 'c@example.com', business: 'Ξανά ο ίδιος' }));   // ίδιος ΑΦΜ με τον 1ο
  const sh = e.sheets['Σεταρίσματα'], c = col(sh, 'Κωδικός πελάτη');
  assert.deepStrictEqual(sh.rows.map(function (r) { return r[c]; }), ['OK-0002', 'OK-0003', 'OK-0002']);
  assert.ok(/Σετάρισμα OK-0003: Φούρνος Δοκιμή/.test(e.mails[1].subject), e.mails[1].subject);
  assert.ok(/^Κωδικός πελάτη: OK-0003\n/.test(e.mails[1].body));
  sh.rows.push(sh.rows[0].map(function (v, i) { return i === c ? 'OK-0041' : (i === col(sh, 'ΑΦΜ') ? '' : v); }));   // π.χ. με το χέρι
  e.post(Object.assign({}, SETUP, { email: 'd@example.com', bill_afm: '094014201' }));
  assert.strictEqual(sh.rows[sh.rows.length - 1][c], 'OK-0042');
});

test('αντίγραφο (cc) από την καρτέλα «Ρυθμίσεις»: μόνο έγκυρα, όχι ο ίδιος λογαριασμός· χωρίς καρτέλα → χωρίς cc', function () {
  const e = makeEnv();
  e.post(SETUP); e.post(Object.assign({}, BASE, { message: 'πριν' }));
  assert.ok(!('cc' in e.mails[0]) && !('cc' in owner(e)[1]), 'χωρίς καρτέλα');
  const st = e.ctx.SpreadsheetApp.getActive().insertSheet('Ρυθμίσεις');
  st.getRange(1, 1, 1, 2).setValues([['Ρύθμιση', 'Τιμή']]);
  st.appendRow(['Αντίγραφο σεταρισμάτων', 'Boss@Example.com, όχι-email; ' + ME]);
  st.appendRow(['Αντίγραφο ενδιαφερόντων', '']);
  e.post(Object.assign({}, SETUP, { email: 'x@example.com' }));
  const m = e.mails[e.mails.length - 1];
  assert.ok(/Σετάρισμα/.test(m.subject));
  assert.strictEqual(m.cc, 'boss@example.com');
  e.post(Object.assign({}, BASE, { message: 'μετά' }));
  assert.ok(!('cc' in owner(e)[owner(e).length - 1]), 'κενή ρύθμιση ενδιαφερόντων → χωρίς cc');
  st.rows[1][1] = 'sales@example.com';
  e.post(Object.assign({}, BASE, { message: 'μετά 2' }));
  assert.strictEqual(owner(e)[owner(e).length - 1].cc, 'sales@example.com');
  assert.ok(replies(e).every(function (r) { return !('cc' in r); }), 'η αυτόματη απάντηση στον ενδιαφερόμενο ποτέ με cc');
});

test('σύσταση πωλητή (?p=): κρυφός κωδικός → στήλη «Σύσταση» (επαφή και σετάρισμα)· άκυρος → κενό· μπαίνει στον σύνδεσμο σεταρίσματος', function () {
  const e = makeEnv();
  e.post(Object.assign({}, BASE, { ref: 'K7M2X' }));
  const sh = e.sheets['Ενδιαφέροντα'];
  assert.strictEqual(sh.rows[0][col(sh, 'Σύσταση')], 'k7m2x');
  assert.ok(/σύσταση πωλητή \(κωδικός k7m2x\)/.test(e.mails.filter(function (m) { return /Νέο ενδιαφέρον/.test(m.subject); })[0].body));
  assert.ok(e.mails.some(function (m) { return /setup\.html\?p=k7m2x/.test(m.body); }), 'αυτόματη απάντηση με τον σύνδεσμο του πωλητή');
  e.post(Object.assign({}, BASE, { email: 'other@example.com', ref: '<script>' }));
  assert.strictEqual(sh.rows[1][col(sh, 'Σύσταση')], '');
  e.post(Object.assign({}, SETUP, { ref: 'k7m2x' }));
  const st = e.sheets['Σεταρίσματα'];
  assert.strictEqual(st.rows[0][col(st, 'Σύσταση')], 'k7m2x');
  assert.ok(e.mails.some(function (m) { return /Σετάρισμα/.test(m.subject) && /Σύσταση πωλητή: κωδικός k7m2x/.test(m.body); }));
});

test('ιστοσελίδα (site_url, όχι το κρυφό website): στήλη «Ιστοσελίδα» με https://· άκυρη → κενό· στο email', function () {
  const e = makeEnv();
  e.post(Object.assign({}, SETUP, { site_url: ' www.fournos-test.gr/ ' }));
  const st = e.sheets['Σεταρίσματα'];
  assert.strictEqual(st.rows[0][col(st, 'Ιστοσελίδα')], 'https://www.fournos-test.gr/');
  assert.ok(e.mails.some(function (m) { return /Ιστοσελίδα: https:\/\/www\.fournos-test\.gr\//.test(m.body); }));
  e.post(Object.assign({}, SETUP, { business: 'Άλλος', bill_afm: '094014298', site_url: 'όχι site' }));
  assert.strictEqual(st.rows[1][col(st, 'Ιστοσελίδα')], '');
  e.post(Object.assign({}, SETUP, { business: 'Τρίτος', bill_afm: '090000045', site_url: 'http://=cmd.example.com' }));
  assert.ok(!/^=/.test(String(st.rows[2][col(st, 'Ιστοσελίδα')])), 'ποτέ τύπος στο Sheet');
  assert.ok(e.post(Object.assign({}, SETUP, { business: 'Bot', website: 'spam.example.com' })).ok);
  assert.strictEqual(st.rows.length, 3, 'το κρυφό «website» μένει παγίδα για bots');
});

// Αποκωδικοποίηση όπως στο setup.html: '#d=' + base64url(JSON, UTF-8).
function prefillOf(body) {
  const m = /setup\.html[^\s#]*#d=([A-Za-z0-9_-]+)(\s|$)/.exec(body);
  return m ? JSON.parse(Buffer.from(m[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')) : null;
}

test('αυτόματη απάντηση: σύνδεσμος σεταρίσματος προσυμπληρωμένος (#d=…, χωρίς τηλέφωνο) και μετά το ?p= του πωλητή', function () {
  const e = makeEnv();
  e.post(Object.assign({}, BASE, { plan: 'Καθημερινό', ref: 'k7m2x', business: 'Φούρνος «Στάχυ» & Σία' }));
  const a = replies(e)[0];
  assert.ok(/https:\/\/okpublisher\.gr\/setup\.html\?p=k7m2x#d=[A-Za-z0-9_-]+\s/.test(a.body), a.body);
  assert.deepStrictEqual(prefillOf(a.body), { b: 'Φούρνος «Στάχυ» & Σία', n: 'Δοκιμή', e: 'lead@example.com', p: 'Καθημερινό', s: '@test' });
  assert.ok(a.body.indexOf('6900000000') < 0, 'το τηλέφωνο δεν μπαίνει');
  const e2 = makeEnv();
  e2.post(Object.assign({}, BASE, { plan: '', social: '', lang: 'en' }));
  assert.deepStrictEqual(prefillOf(replies(e2)[0].body), { b: 'Φούρνος Δοκιμή', n: 'Δοκιμή', e: 'lead@example.com' }, 'χωρίς πακέτο/σελίδα: μόνο ό,τι υπάρχει');
});

test('απομακρυσμένη βοήθεια: η αυτόματη απάντηση την προσφέρει (ελληνικά/αγγλικά, χωρίς όνομα προγράμματος)· τετραγωνάκι στο σετάρισμα → πρώτη γραμμή και θέμα', function () {
  const e = makeEnv();
  e.post(BASE);
  assert.ok(/πιο εύκολα από υπολογιστή\. Αν θέλετε, το κάνουμε μαζί με απομακρυσμένη σύνδεση στον υπολογιστή σας, χωρίς χρέωση/.test(replies(e)[0].body));
  assert.ok(!/AnyDesk/i.test(replies(e)[0].body));
  const e2 = makeEnv();
  e2.post(Object.assign({}, BASE, { lang: 'en' }));
  assert.ok(/together with remote access to your computer, free of charge/.test(replies(e2)[0].body) && !/AnyDesk/i.test(replies(e2)[0].body));
  const e3 = makeEnv();
  e3.post(Object.assign({}, SETUP, { message: '[Θέλει απομακρυσμένη βοήθεια] Απογεύματα' }));
  const m = owner(e3).filter(function (x) { return /Σετάρισμα/.test(x.subject); })[0];
  assert.ok(/ · θέλει απομακρυσμένη βοήθεια$/.test(m.subject), m.subject);
  assert.ok(/^⚠ Θέλει να κάνετε μαζί το σετάρισμα με απομακρυσμένη σύνδεση/.test(m.body));
  assert.ok(/Άλλα: \[Θέλει απομακρυσμένη βοήθεια\] Απογεύματα/.test(m.body));
  e3.post(Object.assign({}, SETUP, { business: 'Χωρίς βοήθεια', bill_afm: '094014298', message: 'Τίποτα' }));
  const m2 = owner(e3).filter(function (x) { return /Χωρίς βοήθεια/.test(x.subject); })[0];
  assert.ok(!/απομακρυσμένη/.test(m2.subject + m2.body));
});

test('διεύθυνση καταστήματος (shop_address): νέα στήλη ΣΤΟ ΤΕΛΟΣ (μετά την «Ιστοσελίδα»)· στο email· χωρίς τύπους', function () {
  const e = makeEnv();
  e.post(Object.assign({}, SETUP, { shop_address: 'Τσιμισκή 10, 54623 Θεσσαλονίκη', site_url: 'fournos.gr' }));
  const st = e.sheets['Σεταρίσματα'], h = Array.from(st.head);
  assert.deepStrictEqual(h.slice(-4, -2), ['Ιστοσελίδα', 'Διεύθυνση καταστήματος']);
  assert.strictEqual(st.rows[0][col(st, 'Διεύθυνση καταστήματος')], 'Τσιμισκή 10, 54623 Θεσσαλονίκη');
  assert.strictEqual(st.rows[0][col(st, 'Ιστοσελίδα')], 'https://fournos.gr');
  assert.ok(e.mails.some(function (m) { return /Διεύθυνση καταστήματος: Τσιμισκή 10, 54623 Θεσσαλονίκη/.test(m.body); }));
  e.post(Object.assign({}, SETUP, { business: 'Άλλος', bill_afm: '094014298', shop_address: '=HYPERLINK("x")' }));
  assert.ok(!/^=/.test(String(st.rows[1][col(st, 'Διεύθυνση καταστήματος')])));
});

test('μουσική στα stories: νέα στήλη ΣΤΟ ΤΕΛΟΣ (μετά τη «Διεύθυνση καταστήματος»)· «Ναι»/«Όχι»· στο email· όχι στήλη για posts', function () {
  const e = makeEnv();
  const ss = e.ctx.SpreadsheetApp.getActive();
  const old = ss.insertSheet('Σεταρίσματα');
  const oldHead = ['Χρόνος'].concat(Array.from(vm.runInContext('FORM_.SETUP', e.ctx)).map(function (f) { return f[1]; }), ['Κατάσταση', 'Όροι (έκδοση)'], BILL_HEAD,
    ['Μουσική στα reels', 'Δωρεάν εβδομάδα', 'Κωδικός πελάτη', 'Σύσταση', 'Ιστοσελίδα', 'Διεύθυνση καταστήματος']);
  old.getRange(1, 1, 1, oldHead.length).setValues([oldHead]);
  e.post(Object.assign({}, SETUP, { music_stories: 'Ναι', music_posts: 'Ναι', shop_address: 'Τσιμισκή 10' }));
  assert.deepStrictEqual(Array.from(old.head).slice(0, oldHead.length), oldHead, 'οι παλιές στήλες στη θέση τους');
  assert.deepStrictEqual(Array.from(old.head).slice(oldHead.length), ['Μουσική στα stories', 'Γλώσσα']);
  assert.strictEqual(old.rows[0][col(old, 'Διεύθυνση καταστήματος')], 'Τσιμισκή 10');
  assert.strictEqual(old.rows[0][col(old, 'Μουσική στα stories')], 'Ναι');
  assert.strictEqual(old.rows[0].length, old.head.length, 'τίποτα για posts');
  assert.ok(/Μουσική στα stories: Ναι/.test(e.mails[0].body) && !/Μουσική στα posts/.test(e.mails[0].body), e.mails[0].body);
  e.post(Object.assign({}, SETUP, { business: 'Β', bill_afm: '094014298', music_stories: 'όχι' }));
  assert.strictEqual(old.rows[1][col(old, 'Μουσική στα stories')], 'Όχι');
  e.post(Object.assign({}, SETUP, { business: 'Γ', bill_afm: '123456783', music_stories: '=1+1' }));
  assert.strictEqual(old.rows[2][col(old, 'Μουσική στα stories')], '', 'ό,τι δεν είναι ναι/όχι → κενό (και ποτέ τύπος)');
  e.post(Object.assign({}, SETUP, { business: 'Δ', bill_afm: '090000045' }));                    // παλιά σελίδα χωρίς την ερώτηση
  assert.strictEqual(old.rows[3][col(old, 'Μουσική στα stories')], '');
  assert.ok(/Μουσική στα stories: —/.test(e.mails[e.mails.length - 1].body), e.mails[e.mails.length - 1].body);
});

test('υπογραφή Gmail στις αυτόματες απαντήσεις (από την καρτέλα «Υπογραφή» του Sheet συστήματος)· χωρίς ρύθμιση → το παλιό κλείσιμο', function () {
  const SIG = '<div><b>okpublisher</b><br>Ένα ΟΚ τον μήνα.</div>';
  const e = makeEnv();
  const st = e.ctx.SpreadsheetApp.getActive().insertSheet('Ρυθμίσεις');
  st.head = ['Ρύθμιση', 'Τιμή']; st.rows.push(['Sheet συστήματος', 'MAINSHEETID0123456789abcdef']);
  const opened = [];
  e.ctx.SpreadsheetApp.openById = function (id) {
    opened.push(id);
    return { getSheetByName: function (n) { return n !== 'Υπογραφή' ? null : { getLastRow: function () { return 3; },
      getRange: function () { return { getValues: function () { return [[SIG], ['okpublisher\nΈνα ΟΚ τον μήνα.']]; } }; } }; } };
  };
  e.post(BASE);
  const a = replies(e)[0];
  assert.deepStrictEqual(opened, ['MAINSHEETID0123456789abcdef']);
  assert.ok(/απαντήστε σε αυτό το email\.\n\n-- \nokpublisher\nΈνα ΟΚ τον μήνα\.$/.test(a.body), a.body);
  assert.ok(a.body.indexOf('Τα υπόλοιπα τα κάνουμε εμείς') < 0, 'όχι διπλό κλείσιμο');
  assert.ok(a.htmlBody.indexOf(SIG) > 0 && /<a href="https:\/\/okpublisher\.gr\/setup\.html#d=/.test(a.htmlBody), a.htmlBody.slice(0, 300));
  e.post(Object.assign({}, BASE, { email: 'ag@example.com', type: 'agency', site_url: 'studio.gr', kind: 'agency' }));
  const g = replies(e).filter(function (m) { return m.to === 'ag@example.com'; })[0];
  assert.ok(/-- \nokpublisher/.test(g.body) && g.htmlBody.indexOf(SIG) > 0, 'και στην απάντηση agency');
  assert.ok(owner(e).every(function (m) { return !/-- \nokpublisher/.test(m.body); }), 'όχι στα email προς το okpublisher');
  const e2 = makeEnv();
  e2.post(BASE);
  const b = replies(e2)[0];
  assert.ok(/okpublisher · Ένα ΟΚ τον μήνα\. Τα υπόλοιπα τα κάνουμε εμείς\.\nhttps:\/\/okpublisher\.gr$/.test(b.body) && !b.htmlBody, 'χωρίς ρύθμιση: όπως πριν');
});

test('doGet: η απάντηση που ελέγχει το deploy', function () {
  const e = makeEnv();
  assert.deepStrictEqual(JSON.parse(e.ctx.doGet().getContent()), { ok: true, service: 'okpublisher form' });
});

test('appsscript.json: εφαρμογή ιστού, εκτέλεση ως ο ιδιοκτήτης, πρόσβαση οποιοσδήποτε', function () {
  const m = JSON.parse(fs.readFileSync(path.join(DIR, 'appsscript.json'), 'utf8'));
  assert.strictEqual(m.runtimeVersion, 'V8');
  assert.ok(m.webapp, 'λείπει το "webapp": η νέα έκδοση θα έσπαγε τη διεύθυνση /exec');
  assert.strictEqual(m.webapp.executeAs, 'USER_DEPLOYING');
  assert.strictEqual(m.webapp.access, 'ANYONE_ANONYMOUS');
});

// ------------------------------------------------------------------ γλώσσα el / en (από 29/11/2026)
test('γλώσσα en: αγγλική απάντηση → σύνδεσμος setup.html?lang=en (και ?p=), χωρίς «in Greek»· agency → όροι #en· αγγλική υπογραφή (γραμμές 4–5)', function () {
  const e = makeEnv();
  e.post(Object.assign({}, BASE, { lang: 'en', name: 'John Smith', ref: 'nik22' }));
  const a = replies(e)[0];
  assert.ok(/^okpublisher: the Standard plan and next steps$/.test(a.subject), a.subject);
  assert.ok(/1\. Fill in the setup form: https:\/\/okpublisher\.gr\/setup\.html\?p=nik22&lang=en#d=/.test(a.body), a.body);
  assert.ok(a.body.indexOf('in Greek') < 0 && /^Hello John,/.test(a.body));
  assert.ok(!/[Ͱ-Ͽ]/.test(a.body.replace(/#d=\S+/, '')), a.body);
  e.post(Object.assign({}, BASE, { lang: 'en', name: 'Anna', email: 'ag@example.com', type: 'agency', site_url: 'studio.com', kind: 'agency' }));
  const g = replies(e).filter(function (m) { return m.to === 'ag@example.com'; })[0];
  assert.ok(/agency-terms\.html#en/.test(g.body) && !/[Ͱ-Ͽ]/.test(g.body), g.body);
  // αγγλική υπογραφή από τις γραμμές 4–5 της καρτέλας «Υπογραφή»
  const e2 = makeEnv();
  const st = e2.ctx.SpreadsheetApp.getActive().insertSheet('Ρυθμίσεις');
  st.head = ['Ρύθμιση', 'Τιμή']; st.rows.push(['Sheet συστήματος', 'MAINSHEETID0123456789abcdef']);
  e2.ctx.SpreadsheetApp.openById = function () {
    return { getSheetByName: function (n) { return n !== 'Υπογραφή' ? null : { getLastRow: function () { return 5; },
      getRange: function (r) { return { getValues: function () { return r === 4 ? [['<div>One monthly OK.</div>'], ['okpublisher\nOne monthly OK.']] : [['<div>Ένα ΟΚ τον μήνα.</div>'], ['okpublisher\nΈνα ΟΚ τον μήνα.']]; } }; } }; } };
  };
  e2.post(Object.assign({}, BASE, { lang: 'en' }));
  e2.post(Object.assign({}, BASE, { email: 'gr@example.com' }));
  const en = replies(e2).filter(function (m) { return m.to === 'lead@example.com'; })[0], el = replies(e2).filter(function (m) { return m.to === 'gr@example.com'; })[0];
  assert.ok(/-- \nokpublisher\nOne monthly OK\.$/.test(en.body), en.body.slice(-120));
  assert.ok(/-- \nokpublisher\nΈνα ΟΚ τον μήνα\.$/.test(el.body), el.body.slice(-120));
  // χωρίς αγγλική υπογραφή (παλιά καρτέλα με 3 γραμμές): η ελληνική, όπως πριν
  const e3 = makeEnv();
  const st3 = e3.ctx.SpreadsheetApp.getActive().insertSheet('Ρυθμίσεις');
  st3.head = ['Ρύθμιση', 'Τιμή']; st3.rows.push(['Sheet συστήματος', 'MAINSHEETID0123456789abcdef']);
  e3.ctx.SpreadsheetApp.openById = function () {
    return { getSheetByName: function () { return { getLastRow: function () { return 3; }, getRange: function () { return { getValues: function () { return [['<div>Ένα ΟΚ</div>'], ['Ένα ΟΚ']]; } }; } }; } };
  };
  e3.post(Object.assign({}, BASE, { lang: 'en' }));
  assert.ok(/-- \nΈνα ΟΚ$/.test(replies(e3)[0].body));
});

test('γλώσσα: σετάρισμα από setup.html?lang=en → στήλη «Γλώσσα» = en (στο τέλος) και γραμμή στο email του okpublisher· χωρίς lang → el, email όπως πριν', function () {
  const e = makeEnv();
  e.post(Object.assign({}, SETUP, { lang: 'en' }));
  e.post(Object.assign({}, SETUP, { email: 'other@example.com', bill_afm: '094014201', lang: 'el' }));
  e.post(Object.assign({}, SETUP, { email: 'third@example.com', bill_afm: '094019245' }));
  const sh = e.sheets['Σεταρίσματα'];
  assert.strictEqual(sh.head[sh.head.length - 1], 'Γλώσσα');
  assert.deepStrictEqual(sh.rows.map(function (r) { return r[r.length - 1]; }), ['en', 'el', 'el']);
  const m = owner(e);
  assert.ok(/\nΓλώσσα: English \(en\) → "language": "en" στο config\.json/.test(m[0].body), m[0].body);
  assert.ok(m[1].body.indexOf('Γλώσσα:') < 0 && m[2].body.indexOf('Γλώσσα:') < 0);
});

let failed = 0;
tests.forEach(function (t) {
  GOLD_TEST = t[0];
  try { t[1](); console.log('✓ ' + t[0]); } catch (err) { failed++; console.log('✗ ' + t[0] + '\n   ' + err.message); }
});
console.log((tests.length - failed) + '/' + tests.length + ' δοκιμές OK');
if (process.env.GOLDEN_OUT) fs.writeFileSync(process.env.GOLDEN_OUT, JSON.stringify(GOLD));
process.exit(failed ? 1 : 0);
