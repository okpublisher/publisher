// Έλεγχος γλώσσας (από 29/11/2026): ξανατρέχει ΟΛΕΣ τις δοκιμές με κάθε πελάτη στα αγγλικά (LANG_SWEEP=en) και ελέγχει ότι
// κανένα email / σελίδα προς πελάτη δεν έχει ελληνικά, εκτός από δεδομένα των δοκιμών (ονόματα, φάκελοι Drive, κείμενα που
// έγραψε ο Claude στο outbox). Τα email προς το okpublisher (systemNotify_) και προς πωλητές μένουν ελληνικά.
// Χρήση: node publisher/test/lang_sweep.js   (οι ελληνικές δοκιμές: node publisher/test/run_tests.js)
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');

const OUT = path.join(os.tmpdir(), 'okp_lang_sweep.json');
cp.spawnSync(process.execPath, [path.join(__dirname, 'run_tests.js')], { env: Object.assign({}, process.env, { LANG_SWEEP: 'en', GOLDEN_OUT: OUT }), stdio: 'ignore' });
const d = JSON.parse(fs.readFileSync(OUT, 'utf8'));

// Ελληνικά που είναι ΔΕΔΟΜΕΝΑ των δοκιμών (όχι κείμενα του κώδικα).
const DATA = ['Ωραιόκαστρο', 'Καφέ Γωνία', 'Καφέ', 'Ξανά', 'Δοκιμή', 'Νέα Καφετέρια', 'Φούρνος', 'Σελίδα', 'Θέμα', 'κείμενο', 'Γεια σας',
  'δεν πέρασε τον έλεγχο', 'Δεν δημοσιεύεται', 'ΧΡΗΣΙΜΟΠΟΙΗΜΕΝΑ', 'ΥΛΙΚΟ', 'Καρουζέλ', 'Εικόνα', 'ξανά', 'Λεζάντα', 'Νέος', 'Φίλος', 'Γωνία', 'Αλλού', 'Με HTML'];
// Όχι προς πελάτη: διαχειριστικό (διαχειριστές/πωλητές) και email πωλητών.
const NOT_CLIENT = [/από τον σύνδεσμό σου/, /^Πρόσβαση στο διαχειριστικό/];
const GR = /[Ͱ-Ͽἀ-῿]+/g;

const bad = {};
let checked = 0;
d.forEach(function (e) {
  let t = '';
  if (e.o && (e.o.outbox || e.o.system)) return;   // κείμενο του Claude από το outbox / email προς το okpublisher (βλ. run_tests.js)
  if (e.kind === 'mail') {
    if (NOT_CLIENT.some(function (r) { return r.test(String(e.o.subject || '')); })) return;
    t = [e.o.subject, e.o.body, e.o.htmlBody].join(' ');
  } else if (e.kind === 'gmail') t = e.o.payload.replace(/=\?UTF-8\?B\?([A-Za-z0-9+/=]+)\?=/g, function (m, b) { return Buffer.from(b, 'base64').toString('utf8'); });
  else if (e.kind === 'html' || e.kind === 'title') {
    if (/Διαχείριση|μεταφέρθηκε/.test(e.o.html || e.o.title || '')) return;   // η παλιά σελίδα του διαχειριστικού
    t = e.o.html || e.o.title;
  } else return;
  if (e.kind === 'gmail') {   // MIME: τα μέρη σε base64
    t = t.replace(/\r\n\r\n([A-Za-z0-9+/=\r\n]{40,})/g, function (m, b) { try { return '\n' + Buffer.from(b.replace(/\s/g, ''), 'base64').toString('utf8'); } catch (x) { return m; } });
  }
  checked++;
  t = t.replace(/value="[^"]*"/g, '');   // τιμές φόρμας (π.χ. πακέτο «Βασικό»): δεδομένα, δεν φαίνονται
  DATA.forEach(function (w) { t = t.split(w).join(''); });
  (t.match(GR) || []).forEach(function (w) { (bad[w] = bad[w] || new Set()).add(e.test.slice(0, 70)); });
});
const words = Object.keys(bad);
if (words.length) {
  console.log('✗ Ελληνικά σε αγγλικά email/σελίδες προς πελάτη:');
  words.forEach(function (w) { console.log('  «' + w + '» σε: ' + Array.from(bad[w]).slice(0, 3).join(' | ')); });
  process.exit(1);
}
console.log('✓ ' + checked + ' αγγλικά email/σελίδες προς πελάτη χωρίς ελληνικά κείμενα του κώδικα');
