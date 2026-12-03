/**
 * Κείμενα προς πελάτες σε ελληνικά (el) και αγγλικά (en) — ένας πίνακας για όλα (από 29/11/2026).
 *
 * Γλώσσα πελάτη: clients/<K>/config.json → "language": "el" | "en" (χωρίς τιμή = el). Το Apps Script κρατά αντίγραφο στην
 *   Ιδιότητα LANG_<K> (συγχρονίζεται σε κάθε κύκλο έγκρισης από το config, και αμέσως από το διαχειριστικό / τη σελίδα
 *   πελάτη). Πελάτης agency: τα email του πάνε στην agency, άρα μετρά η γλώσσα της agency (LANG_AG…, από τον χρήστη της
 *   στο διαχειριστικό). Οι αναρτήσεις έχουν δική τους γλώσσα (brand.language, studio)· εδώ μόνο η επικοινωνία.
 * Κανόνες:
 *   - Κάθε κείμενο προς πελάτη (email, σελίδα, μήνυμα της σελίδας πελάτη) μπαίνει εδώ, με el ΚΑΙ en.
 *   - Τα el είναι ΑΚΡΙΒΩΣ τα κείμενα που υπήρχαν (δοκιμή «ίδια ελληνικά»): πελάτης χωρίς "language" δεν βλέπει καμία αλλαγή.
 *   - Τα email προς το okpublisher (systemNotify_) και προς τους πωλητές μένουν ελληνικά και δεν είναι εδώ.
 *   - Τα πακέτα κρατούν το ελληνικό όνομα στα δεδομένα (BILLING_<K>.plan, config.package)· στα αγγλικά φαίνονται ως
 *     Basic / Standard / Daily (planName_), όπως στο site και στη φόρμα.
 * Χρήση: tx_(L, 'κλειδί', …τιμές) · L = lang_(K).
 */
const LANG_ = {
  PLANS_EN: { 'Βασικό': 'Basic', 'Μεσαίο': 'Standard', 'Καθημερινό': 'Daily' },
  MONTHS_EN: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  VIVA: { el: 'el-GR', en: 'en-GB' },
  MAIL: 'okpublisher.gr@gmail.com',
};

function langNorm_(v) { return String(v || '').trim().toLowerCase() === 'en' ? 'en' : 'el'; }
// Η γλώσσα των email του K ('el' αν δεν έχει οριστεί). Πελάτης agency → της agency.
function lang_(K) {
  if (!K) return 'el';
  const a = agencyOf_(K);
  return langNorm_(cprop_(a || K, 'LANG', ''));
}
// Από το config.json στην Ιδιότητα LANG_<K> (μόνο "en" γράφεται· αλλιώς σβήνεται = el).
function langSync_(K, cfg) {
  if (!K || !cfg) return;
  const want = langNorm_(cfg.language), has = cprop_(K, 'LANG', '');
  if (want === 'en' && has !== 'en') P_().setProperty('LANG_' + K, 'en');
  else if (want !== 'en' && has) P_().deleteProperty('LANG_' + K);
}
function tx_(L, key) {
  const e = TX_[key];
  if (!e) throw new Error('Λείπει κείμενο: ' + key);
  const f = e[L === 'en' ? 'en' : 'el'];
  return typeof f === 'function' ? f.apply(null, Array.prototype.slice.call(arguments, 2)) : f;
}

// ------------------------------------------------------------------ μορφή (μήνες, πακέτα, ποσά)
function ordEn_(n) { n = Number(n); const t = n % 100; return n + (t >= 11 && t <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
function planName_(name, L) {
  name = String(name == null ? '' : name);
  if (L !== 'en') return name;
  const ag = /^Agency · (\d+) (πελάτης|πελάτες)$/.exec(name);
  if (ag) return 'Agency · ' + ag[1] + (Number(ag[1]) === 1 ? ' client' : ' clients');
  return LANG_.PLANS_EN[name] || name;
}
function siteUrl_(L) { return L === 'en' ? 'https://okpublisher.gr/#en' : 'https://okpublisher.gr'; }
function clientSiteUrl_(L) { return L === 'en' ? CLI_.SITE + '?lang=en' : CLI_.SITE; }

// ------------------------------------------------------------------ ο πίνακας
const TX_ = {
  // --- μορφή περιόδων (Billing.gs) · day1 = χρέωση την 1η (παλιές συνδρομές), αλλιώς περίοδοι από τη μέρα του πελάτη
  'month.label': { el: function (i, y) { return BILL_.MONTHS[i] + ' ' + y; }, en: function (i, y) { return LANG_.MONTHS_EN[i] + ' ' + y; } },
  'month.nom': { el: function (i, y) { return BILL_.MONTHS_NOM[i] + ' ' + y; }, en: function (i, y) { return LANG_.MONTHS_EN[i] + ' ' + y; } },
  'per.forB': { el: function (day1, month, range) { return day1 ? 'τον <b>' + esc_(month) + '</b>' : 'την περίοδο <b>' + esc_(range) + '</b>'; },
    en: function (day1, month, range) { return day1 ? '<b>' + esc_(month) + '</b>' : 'the period <b>' + esc_(range) + '</b>'; } },
  'per.for': { el: function (day1, month, range) { return day1 ? 'τον ' + month : 'την περίοδο ' + range; },
    en: function (day1, month, range) { return day1 ? month : 'the period ' + range; } },
  'per.nom': { el: function (day1, month, range) { return day1 ? 'Μήνας: ' + month : 'Περίοδος: ' + range; },
    en: function (day1, month, range) { return day1 ? 'Month: ' + month : 'Period: ' + range; } },
  'per.by': { el: function (day1, n, dm) { return day1 ? 'έως τις ' + n + ' του μήνα' : 'έως τις ' + dm; },
    en: function (day1, n, dm) { return day1 ? 'by the ' + ordEn_(n) + ' of the month' : 'by ' + dm; } },
  'stop.rule': { el: function (day1) { return day1 ? 'έως τις 15 του μήνα' : 'μέσα στις πρώτες 15 μέρες της περιόδου'; },
    en: function (day1) { return day1 ? 'by the 15th of the month' : 'within the first 15 days of the period'; } },
  'next.charge': { el: function (per, day1, dm) { return 'Η επόμενη χρέωση, για ' + per + ', γίνεται αυτόματα ' + (day1 ? 'την 1η του μήνα' : 'στις ' + dm) + '. '; },
    en: function (per, day1, dm) { return 'The next charge, for ' + per + ', is made automatically ' + (day1 ? 'on the 1st of the month' : 'on ' + dm) + '. '; } },
  'charge.day': { el: function (day1, d) { return day1 ? 'την 1η του μήνα' : 'στις ' + d + ' κάθε μήνα'; },
    en: function (day1, d) { return day1 ? 'on the 1st of the month' : 'on the ' + ordEn_(d) + ' of each month'; } },
  'first.month': { el: 'πρώτος μήνας', en: 'first month' },
  'paid.line': { el: function (pay, code, plan, nom) { return 'Κωδικός πληρωμής: ' + pay + (code ? ' · Πελάτης: ' + code : '') + ' · Πακέτο: ' + plan + ' · ' + nom + '.'; },
    en: function (pay, code, plan, nom) { return 'Payment code: ' + pay + (code ? ' · Client: ' + code : '') + ' · Plan: ' + plan + ' · ' + nom + '.'; } },
  'month.vat': { el: ' τον μήνα με ΦΠΑ', en: ' a month incl. VAT' },
  'per.week': { el: function (w) { return w + ' posts + ' + w + ' stories την εβδομάδα'; }, en: function (w) { return w + ' posts + ' + w + ' stories a week'; } },
  'chosen': { el: ' · αυτό που διαλέξατε', en: ' · the one you chose' },

  // --- αγγλική υπογραφή (Signature.gs, sigEn_): ελληνική φράση της υπογραφής του Gmail → αγγλικά (μόνο en)
  'sig.en': { el: {}, en: {
    'Ένα ΟΚ τον μήνα. Τα υπόλοιπα τα κάνουμε εμείς.': 'One monthly OK. We do the rest.',
    'Ένα ΟΚ τον μήνα.': 'One monthly OK.',
    'Ένα OK τον μήνα. Τα υπόλοιπα τα κάνουμε εμείς.': 'One monthly OK. We do the rest.',   // ίδιο, με λατινικά OK
    'Ένα OK τον μήνα.': 'One monthly OK.',
    'Τα υπόλοιπα τα κάνουμε εμείς.': 'We do the rest.',
    'Posts, reels και stories στο Instagram και στο Facebook, από τις δικές σας φωτογραφίες και βίντεο.': 'Posts, reels and stories on Instagram and Facebook, from your own photos and videos.',
    'Δείτε πώς δουλεύει →': 'See how it works →',
  } },

  // --- κλείσιμο κάθε email πληρωμής (billNotify_)
  'bn.breakdown': { el: 'Ανάλυση:', en: 'Breakdown:' },
  'bn.refdisc': { el: function (use, full) { return 'Έκπτωση σύστασης: −€' + use + ' (κανονικά €' + full + ').'; },
    en: function (use, full) { return 'Referral discount: −€' + use + ' (normally €' + full + ').'; } },
  'bn.account': { el: function (u) { return 'Ο λογαριασμός σας (στοιχεία, πακέτο, δημοσιεύσεις, πληρωμές): ' + u; },
    en: function (u) { return 'Your account (details, plan, posts, payments): ' + u; } },
  'bn.planlink': { el: 'Αλλαγή πακέτου: ', en: 'Change plan: ' },
  'bn.stoplink': { el: 'Διακοπή συνδρομής: ', en: 'Cancel subscription: ' },
  'bn.stopreply': { el: function (rule) { return 'Για διακοπή της συνδρομής, απαντήστε σε αυτό το email ' + rule + '.'; },
    en: function (rule) { return 'To cancel your subscription, reply to this email ' + rule + '.'; } },
  'btn.plan': { el: 'Αλλαγή πακέτου', en: 'Change plan' },
  'btn.stop': { el: 'Διακοπή συνδρομής', en: 'Cancel subscription' },
  'ref.line': { el: function (eur, link) { return 'Συστήστε μας: για κάθε επιχείρηση που ξεκινά από τον σύνδεσμό σας, €' + eur + ' (με ΦΠΑ) έκπτωση στην επόμενη χρέωσή σας: ' + link; },
    en: function (eur, link) { return 'Recommend us: for every business that starts from your link, you get €' + eur + ' (incl. VAT) off your next charge: ' + link; } },
  'plan.line': { el: function (u, day1, html) {
      return html ? '<p style="color:#4A4C66">Θέλετε άλλο πακέτο; <a href="' + esc_(u) + '">Αλλαγή πακέτου</a> (ισχύει από ' + (day1 ? 'τον επόμενο μήνα' : 'την επόμενη περίοδο') + ').</p>'
        : 'Θέλετε άλλο πακέτο; Αλλαγή πακέτου: ' + u; },
    en: function (u, day1, html) {
      return html ? '<p style="color:#4A4C66">Want a different plan? <a href="' + esc_(u) + '">Change plan</a> (applies from ' + (day1 ? 'next month' : 'the next period') + ').</p>'
        : 'Want a different plan? Change plan: ' + u; } },

  // --- σελίδες «Διακοπή συνδρομής» / «Αλλαγή πακέτου» (web app)
  'page.mail': { el: '<a href="mailto:okpublisher.gr@gmail.com">okpublisher.gr@gmail.com</a>', en: '<a href="mailto:okpublisher.gr@gmail.com">okpublisher.gr@gmail.com</a>' },
  'page.bad': { el: function (mail) { return '<p>Ο σύνδεσμος δεν ισχύει. Γράψτε μας στο ' + mail + '.</p>'; },
    en: function (mail) { return '<p>This link is not valid. Write to us at ' + mail + '.</p>'; } },
  'page.wait': { el: 'Μια στιγμή…', en: 'One moment…' },
  'page.close': { el: 'Αν αλλάξατε γνώμη, απλώς κλείστε αυτή τη σελίδα.', en: 'If you have changed your mind, just close this page.' },
  'page.fail': { el: 'Κάτι πήγε στραβά. Δοκιμάστε ξανά ή γράψτε μας στο okpublisher.gr@gmail.com.',
    en: 'Something went wrong. Please try again or write to us at okpublisher.gr@gmail.com.' },
  'page.footer': { el: '<p class="fine">okpublisher · <a href="https://okpublisher.gr">okpublisher.gr</a></p>',
    en: '<p class="fine">okpublisher · <a href="https://okpublisher.gr/#en">okpublisher.gr</a></p>' },
  'stop.title': { el: 'Διακοπή συνδρομής', en: 'Cancel subscription' },
  'stop.none': { el: function (mail) { return '<p>Δεν βρέθηκε ενεργή συνδρομή. Για οτιδήποτε, γράψτε μας στο ' + mail + '.</p>'; },
    en: function (mail) { return '<p>No active subscription was found. For anything, write to us at ' + mail + '.</p>'; } },
  'stop.already': { el: function (perB) { return '<p>Η συνδρομή σας σταματά ήδη μετά ' + perB + '. Δεν θα γίνει καμία άλλη χρέωση.</p>'; },
    en: function (perB) { return '<p>Your subscription already ends after ' + perB + '. There will be no further charges.</p>'; } },
  'stop.active': { el: function (plan, eur, perB) { return '<p>Συνδρομή: <b>' + esc_(plan) + '</b> · €' + eur + ' τον μήνα (με ΦΠΑ).</p>' +
      '<p>Αν τη διακόψετε σήμερα, οι δημοσιεύσεις συνεχίζονται ως και ' + perB + ' ' + 'και μετά δεν γίνεται καμία άλλη χρέωση.</p>'; },
    en: function (plan, eur, perB) { return '<p>Subscription: <b>' + esc_(plan) + '</b> · €' + eur + ' a month (incl. VAT).</p>' +
      '<p>If you cancel today, posting continues through ' + perB + ' and there are no further charges after that.</p>'; } },
  'stop.web.none': { el: '<p>Δεν βρέθηκε ενεργή συνδρομή. Γράψτε μας στο okpublisher.gr@gmail.com.</p>',
    en: '<p>No active subscription was found. Write to us at okpublisher.gr@gmail.com.</p>' },
  'stop.done': { el: function (perB, per) { return '<p><b>Έγινε.</b> Η συνδρομή σας σταματά μετά ' + perB + ': οι δημοσιεύσεις συνεχίζονται ' +
      'ως και ' + esc_(per) + ' και δεν θα γίνει καμία άλλη χρέωση. Σας στείλαμε και email επιβεβαίωσης.</p><p>Ευχαριστούμε για τη συνεργασία!</p>'; },
    en: function (perB, per) { return '<p><b>Done.</b> Your subscription ends after ' + perB + ': posting continues through ' + esc_(per) +
      ' and there will be no further charges. We have also sent you a confirmation email.</p><p>Thank you for working with us!</p>'; } },
  'plan.title': { el: 'Αλλαγή πακέτου', en: 'Change plan' },
  'plan.none': { el: function (mail) { return '<p>Δεν βρέθηκε ενεργή συνδρομή. Για αλλαγή πακέτου, γράψτε μας στο ' + mail + '.</p>'; },
    en: function (mail) { return '<p>No active subscription was found. To change your plan, write to us at ' + mail + '.</p>'; } },
  'plan.unpaid': { el: function (mail) { return '<p>Υπάρχει πληρωμή σε εκκρεμότητα. Μόλις γίνει, θα μπορείτε να αλλάξετε πακέτο από εδώ. Ή γράψτε μας στο ' + mail + '.</p>'; },
    en: function (mail) { return '<p>There is a payment pending. Once it is made, you can change your plan here. Or write to us at ' + mail + '.</p>'; } },
  'plan.ends': { el: function (perB, mail) { return '<p>Η συνδρομή σας σταματά μετά ' + perB + ', οπότε δεν αλλάζει πακέτο. ' + 'Αν θέλετε να συνεχίσουμε, γράψτε μας στο ' + mail + '.</p>'; },
    en: function (perB, mail) { return '<p>Your subscription ends after ' + perB + ', so the plan cannot be changed. If you would like to continue, write to us at ' + mail + '.</p>'; } },
  'plan.now': { el: function (plan, eur) { return '<p>Τώρα: <b>' + esc_(plan) + '</b> · €' + eur + ' τον μήνα (με ΦΠΑ).</p>'; },
    en: function (plan, eur) { return '<p>Now: <b>' + esc_(plan) + '</b> · €' + eur + ' a month (incl. VAT).</p>'; } },
  'plan.asked': { el: function (plan, per) { return '<p class="note">Έχετε ήδη ζητήσει <b>' + esc_(plan) + '</b> από ' + esc_(per) + '. Μπορείτε να διαλέξετε άλλο ή να μείνετε στο τρέχον.</p>'; },
    en: function (plan, per) { return '<p class="note">You have already asked for <b>' + esc_(plan) + '</b> from ' + esc_(per) + '. You can choose another one or stay on your current plan.</p>'; } },
  'plan.opt': { el: function (name, net, cur, week) { return '<b>' + esc_(name) + '</b> · €' + net + ' + ΦΠΑ τον μήνα' + (cur ? ' <i>(τρέχον)</i>' : '') + '<br>' + week + ' posts και ' + week + ' stories την εβδομάδα'; },
    en: function (name, net, cur, week) { return '<b>' + esc_(name) + '</b> · €' + net + ' + VAT a month' + (cur ? ' <i>(current)</i>' : '') + '<br>' + week + ' posts and ' + week + ' stories a week'; } },
  'plan.applies': { el: function (perB, day1) { return '<p>Η αλλαγή ισχύει από ' + perB + ': το πρόγραμμα και η χρέωσή ' + (day1 ? 'του (την 1η)' : 'της') + ' βγαίνουν με το νέο πακέτο. ' +
      'Ως τότε όλα μένουν ως έχουν. Χωρίς αναλογικές χρεώσεις ή επιστροφές.</p>'; },
    en: function (perB, day1) { return '<p>The change applies from ' + perB + ': its programme and charge' + (day1 ? ' (on the 1st)' : '') + ' use the new plan. ' +
      'Until then everything stays as it is. No pro-rata charges or refunds.</p>'; } },
  'plan.btn': { el: 'Επιβεβαίωση', en: 'Confirm' },
  'plan.web.no': { el: '<p>Δεν γίνεται αλλαγή πακέτου από εδώ. Γράψτε μας στο okpublisher.gr@gmail.com.</p>',
    en: '<p>The plan cannot be changed from here. Write to us at okpublisher.gr@gmail.com.</p>' },
  'plan.web.same': { el: '<p>Αυτό είναι ήδη το πακέτο σας: δεν αλλάζει τίποτα.</p>', en: '<p>This is already your plan: nothing changes.</p>' },
  'plan.web.cancelled': { el: function (plan) { return '<p><b>Έγινε.</b> Μένετε στο <b>' + esc_(plan) + '</b>. Σας στείλαμε email επιβεβαίωσης.</p>'; },
    en: function (plan) { return '<p><b>Done.</b> You stay on <b>' + esc_(plan) + '</b>. We have sent you a confirmation email.</p>'; } },
  'plan.web.set': { el: function (perB, plan, eur) { return '<p><b>Έγινε.</b> Από ' + perB + ' το πακέτο σας γίνεται <b>' + esc_(plan) + '</b> (€' + eur + ' τον μήνα με ΦΠΑ). Σας στείλαμε email επιβεβαίωσης.</p>'; },
    en: function (perB, plan, eur) { return '<p><b>Done.</b> From ' + perB + ' your plan becomes <b>' + esc_(plan) + '</b> (€' + eur + ' a month incl. VAT). We have sent you a confirmation email.</p>'; } },

  // --- email συνδρομής (Billing.gs)
  'stop.subj': { el: function (per) { return 'Η συνδρομή σας σταματά μετά ' + per; }, en: function (per) { return 'Your subscription ends after ' + per; } },
  'stop.body': { el: function (plan, per) { return 'Λάβαμε το αίτημά σας. Η συνδρομή σας (' + plan + ') σταματά μετά ' + per + ': ' +
      'οι δημοσιεύσεις συνεχίζονται έως το τέλος του μήνα και δεν θα γίνει καμία άλλη χρέωση. ' +
      'Μετά αφαιρούμε την πρόσβασή μας και σβήνουμε τα στοιχεία σας μέσα σε 30 ημέρες. Ό,τι έχει δημοσιευτεί μένει στη σελίδα σας.\n\n' +
      'Ευχαριστούμε για τη συνεργασία! Αν αλλάξετε γνώμη, απαντήστε σε αυτό το email.'; },
    en: function (plan, per) { return 'We have received your request. Your subscription (' + plan + ') ends after ' + per + ': ' +
      'posting continues until then and there will be no further charges. ' +
      'After that we remove our access and delete your data within 30 days. Everything already published stays on your page.\n\n' +
      'Thank you for working with us! If you change your mind, just reply to this email.'; } },
  'plan.stay.subj': { el: function (plan) { return 'Μένετε στο πακέτο ' + plan; }, en: function (plan) { return 'You stay on the ' + plan + ' plan'; } },
  'plan.stay.body': { el: function (old, plan, eur) { return 'Ακυρώσαμε την αλλαγή σε ' + old + '. Το πακέτο σας μένει ' + plan + ' (€' + eur + ' τον μήνα με ΦΠΑ).'; },
    en: function (old, plan, eur) { return 'We have cancelled the change to ' + old + '. Your plan stays ' + plan + ' (€' + eur + ' a month incl. VAT).'; } },
  'plan.set.subj': { el: function (plan, per) { return 'Αλλαγή πακέτου σε ' + plan + ' από ' + per; }, en: function (plan, per) { return 'Plan change to ' + plan + ' from ' + per; } },
  'plan.set.body': { el: function (per, plan, week, eur, chargeDay, cur) { return 'Από ' + per + ' το πακέτο σας γίνεται ' + plan + ' (' + week + ' posts και ' + week +
      ' stories την εβδομάδα), €' + eur + ' τον μήνα με ΦΠΑ, με αυτόματη χρέωση ' + chargeDay + '. ' + 'Ως τότε όλα μένουν ως έχουν (' + cur + ').'; },
    en: function (per, plan, week, eur, chargeDay, cur) { return 'From ' + per + ' your plan becomes ' + plan + ' (' + week + ' posts and ' + week +
      ' stories a week), €' + eur + ' a month incl. VAT, charged automatically ' + chargeDay + '. ' + 'Until then everything stays as it is (' + cur + ').'; } },
  'unpaid.cancel.subj': { el: 'Ο σύνδεσμος πληρωμής ακυρώθηκε', en: 'Payment link cancelled' },
  'unpaid.cancel.body': { el: function (pers) { return 'Ο σύνδεσμος πληρωμής για ' + pers + ' δεν χρειάζεται πια: δεν χρειάζεται να κάνετε τίποτα και δεν θα γίνει καμία χρέωση. Οι δημοσιεύσεις σας συνεχίζονται κανονικά.'; },
    en: function (pers) { return 'The payment link for ' + pers + ' is no longer needed: there is nothing you need to do and there will be no charge. Your posts continue as normal.'; } },
  // «Συνεχίζουμε;» μετά τη δωρεάν εβδομάδα (d…) και «Χρέωση» από το διαχειριστικό (c…): [θέμα, κείμενο]
  'offer': { el: function (kind, until) { return {
      d5: ['Πώς σας φάνηκε η δωρεάν εβδομάδα; Συνεχίζουμε;', 'Ελπίζουμε να σας αρέσουν οι δημοσιεύσεις της δωρεάν εβδομάδας!\n\n' +
        'Αν θέλετε να συνεχίσουμε, διαλέξτε πακέτο και πληρώστε με κάρτα: ξεκινάμε αμέσως. Ετοιμάζουμε το πρόγραμμα των επόμενων 30 ημερών ' +
        'και σας το στέλνουμε για ΟΚ μέσα σε 1–2 μέρες.'],
      d6: ['Συνεχίζουμε;', 'Μια μικρή υπενθύμιση: αν θέλετε να συνεχίσουμε μετά τη δωρεάν εβδομάδα, διαλέξτε πακέτο και πληρώστε με κάρτα. Ξεκινάμε αμέσως.'],
      d7: ['Σήμερα τελειώνει η δωρεάν εβδομάδα', 'Σήμερα είναι η τελευταία μέρα της δωρεάν εβδομάδας. Αν θέλετε να συνεχίσουμε, διαλέξτε πακέτο ' +
        'και πληρώστε με κάρτα (οι σύνδεσμοι ισχύουν ως τις ' + until + '). Ξεκινάμε αμέσως.'],
      d10: ['Τελευταία υπενθύμιση: συνεχίζουμε;', 'Οι σύνδεσμοι για να συνεχίσουμε ισχύουν ως τις ' + until + '. Μόλις πληρώσετε, ξεκινάμε αμέσως.'],
      c1: ['Πληρωμή συνδρομής: ξεκινάμε μόλις πληρώσετε', 'Για να ξεκινήσει η συνδρομή σας, πληρώστε με κάρτα με τον σύνδεσμο παρακάτω. ' +
        'Μόλις γίνει η πληρωμή, ετοιμάζουμε το πρόγραμμα των επόμενων 30 ημερών και σας το στέλνουμε για ΟΚ μέσα σε 1–2 μέρες. ' +
        'Ο σύνδεσμος ισχύει ως τις ' + until + '.'],
      c4: ['Υπενθύμιση πληρωμής', 'Μια μικρή υπενθύμιση: η συνδρομή σας ξεκινά μόλις πληρώσετε με τον σύνδεσμο παρακάτω (ισχύει ως τις ' + until + ').'],
      c8: ['Τελευταία υπενθύμιση πληρωμής', 'Ο σύνδεσμος πληρωμής ισχύει ως τις ' + until + '. Μόλις πληρώσετε, ξεκινάμε αμέσως.'],
    }[kind]; },
    en: function (kind, until) { return {
      d5: ['How was your free week? Shall we continue?', 'We hope you like the posts from your free week!\n\n' +
        'If you would like to continue, choose a plan and pay by card: we start right away. We prepare the programme for the next 30 days ' +
        'and send it to you for an OK within 1–2 days.'],
      d6: ['Shall we continue?', 'A quick reminder: if you would like to continue after the free week, choose a plan and pay by card. We start right away.'],
      d7: ['Your free week ends today', 'Today is the last day of your free week. If you would like to continue, choose a plan ' +
        'and pay by card (the links are valid until ' + until + '). We start right away.'],
      d10: ['Last reminder: shall we continue?', 'The links to continue are valid until ' + until + '. As soon as you pay, we start right away.'],
      c1: ['Subscription payment: we start as soon as you pay', 'To start your subscription, pay by card with the link below. ' +
        'As soon as the payment is made, we prepare the programme for the next 30 days and send it to you for an OK within 1–2 days. ' +
        'The link is valid until ' + until + '.'],
      c4: ['Payment reminder', 'A quick reminder: your subscription starts as soon as you pay with the link below (valid until ' + until + ').'],
      c8: ['Last payment reminder', 'The payment link is valid until ' + until + '. As soon as you pay, we start right away.'],
    }[kind]; } },
  'offer.rest': { el: function (charge, until) { return 'Η χρέωση γίνεται μετά αυτόματα κάθε μήνα, την ίδια μέρα με την πρώτη πληρωμή. Τα στοιχεία της κάρτας τα κρατά η Viva, όχι εμείς. ' +
      'Η συνδρομή σταματά όποτε θέλετε, με ένα κουμπί σε κάθε email πληρωμής.\n\n' + (charge
        ? 'Θέλετε άλλο πακέτο ή έχετε απορία; Απαντήστε σε αυτό το email.'
        : 'Αν δεν συνεχίσουμε, δεν χρειάζεται να κάνετε τίποτα: μετά τις ' + until + ' αφαιρούμε την πρόσβασή μας και σβήνουμε τα στοιχεία σας ' +
          'μέσα σε 30 ημέρες. Ό,τι δημοσιεύτηκε μένει στη σελίδα σας. Για οτιδήποτε, απαντήστε σε αυτό το email.'); },
    en: function (charge, until) { return 'After that the card is charged automatically each month, on the same day as the first payment. Your card details are kept by Viva, not by us. ' +
      'You can stop the subscription whenever you like, with one button in every payment email.\n\n' + (charge
        ? 'Want a different plan or have a question? Reply to this email.'
        : 'If we do not continue, you do not need to do anything: after ' + until + ' we remove our access and delete your data ' +
          'within 30 days. Everything published stays on your page. For anything, reply to this email.'); } },
  'offer.expired.subj': { el: 'Ο σύνδεσμος πληρωμής έληξε', en: 'Your payment link has expired' },
  'offer.expired.body': { el: 'Ο σύνδεσμος πληρωμής της συνδρομής σας έληξε χωρίς πληρωμή, οπότε η συνδρομή δεν ξεκίνησε και δεν χρωστάτε τίποτα. ' +
      'Αν θέλετε να ξεκινήσουμε, απαντήστε σε αυτό το email και σας στέλνουμε νέο σύνδεσμο.',
    en: 'The payment link for your subscription has expired without payment, so the subscription did not start and you owe nothing. ' +
      'If you would like to start, reply to this email and we will send you a new link.' },
  'offer.thanks.subj': { el: 'Ευχαριστούμε που δοκιμάσατε το okpublisher', en: 'Thank you for trying okpublisher' },
  'offer.thanks.body': { el: 'Ευχαριστούμε που δοκιμάσατε το okpublisher! Κλείσαμε τους συνδέσμους πληρωμής ' +
      'και δεν χρωστάτε τίποτα. Αφαιρούμε την πρόσβασή μας και σβήνουμε τα στοιχεία σας μέσα σε 30 ημέρες· ό,τι δημοσιεύτηκε μένει στη σελίδα σας.\n\n' +
      'Αν θέλετε να συνεχίσουμε κάποια στιγμή, απλώς απαντήστε σε αυτό το email.',
    en: 'Thank you for trying okpublisher! We have closed the payment links ' +
      'and you owe nothing. We are removing our access and deleting your data within 30 days; everything published stays on your page.\n\n' +
      'If you would like to continue at some point, just reply to this email.' },
  'start.subj': { el: 'Ξεκινάμε! Λάβαμε την πληρωμή', en: 'We are starting! Payment received' },
  'start.body': { el: function (plan, eur, range, next, payLine) { return 'Ευχαριστούμε! Λάβαμε την πληρωμή (' + plan + ', €' + eur + ' με ΦΠΑ) και ξεκινάμε. ' +
      'Ετοιμάζουμε τώρα το πρόγραμμα της πρώτης περιόδου (' + range + ') και σας το στέλνουμε για ΟΚ μέσα σε 1–2 μέρες. ' + next + '\n\n' + payLine; },
    en: function (plan, eur, range, next, payLine) { return 'Thank you! We have received your payment (' + plan + ', €' + eur + ' incl. VAT) and we are starting. ' +
      'We are now preparing the programme for the first period (' + range + ') and will send it to you for an OK within 1–2 days. ' + next + '\n\n' + payLine; } },
  'req.plan': { el: function (plan, eur, link) { return 'Πακέτο: ' + plan + ' · €' + eur + ' τον μήνα (με ΦΠΑ).\n' + 'Πληρωμή με κάρτα, με ασφάλεια μέσω Viva: ' + link + '\n\n'; },
    en: function (plan, eur, link) { return 'Plan: ' + plan + ' · €' + eur + ' a month (incl. VAT).\n' + 'Secure card payment via Viva: ' + link + '\n\n'; } },
  'req.card': { el: 'Τα στοιχεία της κάρτας τα κρατά η Viva, όχι εμείς. ', en: 'Your card details are kept by Viva, not by us. ' },
  // παλιές ροές (όροι v5/v6): billing_start με start και trial / free_month
  'req.trial.subj': { el: 'Πώς σας φάνηκε η δωρεάν εβδομάδα; Συνεχίζουμε;', en: 'How was your free week? Shall we continue?' },
  'req.trial.body': { el: function (per, plan, next, card, rule) { return 'Ελπίζουμε να σας άρεσαν οι δημοσιεύσεις της δωρεάν εβδομάδας!\n\n' +
      'Αν θέλετε να συνεχίσουμε, πληρώνετε ' + per + ' και ξεκινάμε την 1η του μήνα.\n\n' + plan +
      next + card + 'Η συνδρομή σταματά όποτε θέλετε, με ένα email ' + rule + '.\n\n' +
      'Θέλετε άλλο πακέτο; Απαντήστε σε αυτό το email. Αν δεν συνεχίσουμε, δεν χρειάζεται να κάνετε τίποτα: ' +
      'αφαιρούμε την πρόσβασή μας και σβήνουμε τα στοιχεία σας μέσα σε 30 ημέρες.'; },
    en: function (per, plan, next, card, rule) { return 'We hope you liked the posts from your free week!\n\n' +
      'If you would like to continue, you pay for ' + per + ' and we start on the 1st of the month.\n\n' + plan +
      next + card + 'You can stop the subscription whenever you like, with one email ' + rule + '.\n\n' +
      'Want a different plan? Reply to this email. If we do not continue, you do not need to do anything: ' +
      'we remove our access and delete your data within 30 days.'; } },
  'req.free.subj': { el: function (per) { return 'Καλώς ήρθατε: πληρωμή για ' + per; }, en: function (per) { return 'Welcome: payment for ' + per; } },
  'req.free.body': { el: function (freeNom, per, plan, perFree, next, card, rule) { return 'Καλώς ήρθατε στο okpublisher!\n\n' +
      'Ο ' + freeNom + ' είναι δώρο μας. Για να ξεκινήσει, πληρώνετε τώρα ' + per + ' (όροι, Α.4).\n\n' + plan +
      'Μόλις γίνει η πληρωμή, ξεκινάμε να ετοιμάζουμε ' + perFree + '. ' + next + card +
      'Μετά ' + per + ' η συνδρομή σταματά όποτε θέλετε, με ένα email ' + rule + '.'; },
    en: function (freeNom, per, plan, perFree, next, card, rule) { return 'Welcome to okpublisher!\n\n' +
      freeNom + ' is our gift to you. To get started, you pay now for ' + per + ' (terms, A.4).\n\n' + plan +
      'As soon as the payment is made, we start preparing ' + perFree + '. ' + next + card +
      'After ' + per + ' you can stop the subscription whenever you like, with one email ' + rule + '.'; } },
  'pay.subj': { el: function (per) { return 'Πληρωμή συνδρομής για ' + per; }, en: function (per) { return 'Subscription payment for ' + per; } },
  'req.pay.body': { el: function (plan, next, card, rule) { return 'Ευχαριστούμε που συνεχίζουμε μαζί!\n\n' + plan + next + card +
      'Η συνδρομή σταματά όποτε θέλετε, με ένα email ' + rule + '.'; },
    en: function (plan, next, card, rule) { return 'Thank you for continuing with us!\n\n' + plan + next + card +
      'You can stop the subscription whenever you like, with one email ' + rule + '.'; } },
  'paid.resume.subj': { el: 'Η πληρωμή έγινε: οι δημοσιεύσεις συνεχίζονται', en: 'Payment received: your posts continue' },
  'paid.resume.body': { el: function (per, eur, payLine) { return 'Λάβαμε την πληρωμή για ' + per + ' (€' + eur + ' με ΦΠΑ). Οι δημοσιεύσεις σας συνεχίζονται κανονικά. Ευχαριστούμε!\n\n' + payLine; },
    en: function (per, eur, payLine) { return 'We have received the payment for ' + per + ' (€' + eur + ' incl. VAT). Your posts continue as normal. Thank you!\n\n' + payLine; } },
  'paid.subj': { el: function (per) { return 'Λάβαμε την πληρωμή για ' + per; }, en: function (per) { return 'Payment received for ' + per; } },
  'paid.body': { el: function (per, plan, eur, freeNom, next, payLine) { return 'Λάβαμε την πληρωμή της συνδρομής σας για ' + per + ' (' + plan + ', €' + eur + ' με ΦΠΑ). ' +
      (freeNom ? 'Ο ' + freeNom + ' είναι δώρο μας: ξεκινάμε να τον ετοιμάζουμε. ' : '') + next + 'Ευχαριστούμε!\n\n' + payLine; },
    en: function (per, plan, eur, freeNom, next, payLine) { return 'We have received your subscription payment for ' + per + ' (' + plan + ', €' + eur + ' incl. VAT). ' +
      (freeNom ? freeNom + ' is our gift to you: we are starting to prepare it. ' : '') + next + 'Thank you!\n\n' + payLine; } },
  'charged.subj': { el: function (per) { return 'Χρεώθηκε η συνδρομή για ' + per; }, en: function (per) { return 'Subscription charged for ' + per; } },
  'charged.body': { el: function (per, plan, eur, payLine) { return 'Η συνδρομή σας για ' + per + ' (' + plan + ', €' + eur + ' με ΦΠΑ) χρεώθηκε στην κάρτα σας. Ευχαριστούμε!\n\n' + payLine; },
    en: function (per, plan, eur, payLine) { return 'Your subscription for ' + per + ' (' + plan + ', €' + eur + ' incl. VAT) has been charged to your card. Thank you!\n\n' + payLine; } },
  'chfail.subj': { el: function (per) { return 'Η χρέωση για ' + per + ' δεν πέρασε'; }, en: function (per) { return 'The charge for ' + per + ' did not go through'; } },
  'chfail.body': { el: function (per, eur, link, by) { return 'Η αυτόματη χρέωση της συνδρομής σας για ' + per + ' (€' + eur + ' με ΦΠΑ) δεν έγινε δεκτή από την κάρτα.\n\n' +
      'Μπορείτε να πληρώσετε εδώ, και με άλλη κάρτα: ' + link + '\n\n' +
      'Αν η πληρωμή δεν γίνει ' + by + ', οι δημοσιεύσεις σταματούν προσωρινά μέχρι να γίνει.'; },
    en: function (per, eur, link, by) { return 'The automatic charge of your subscription for ' + per + ' (€' + eur + ' incl. VAT) was declined by the card.\n\n' +
      'You can pay here, also with a different card: ' + link + '\n\n' +
      'If the payment is not made ' + by + ', posting pauses until it is.'; } },
  'link.body': { el: function (per, plan, eur, link) { return 'Η συνδρομή σας για ' + per + ' (' + plan + ', €' + eur + ' με ΦΠΑ). Πληρωμή με κάρτα μέσω Viva: ' + link; },
    en: function (per, plan, eur, link) { return 'Your subscription for ' + per + ' (' + plan + ', €' + eur + ' incl. VAT). Card payment via Viva: ' + link; } },
  'pause.subj': { el: 'Οι δημοσιεύσεις σταμάτησαν προσωρινά', en: 'Posting has paused' },
  'pause.body': { el: function (per, eur, link) { return 'Η συνδρομή σας για ' + per + ' (€' + eur + ' με ΦΠΑ) δεν έχει πληρωθεί, γι\' αυτό οι δημοσιεύσεις σταμάτησαν προσωρινά.\n\n' +
      'Μόλις γίνει η πληρωμή, ξαναρχίζουν αυτόματα: ' + link; },
    en: function (per, eur, link) { return 'Your subscription for ' + per + ' (€' + eur + ' incl. VAT) has not been paid, so posting has paused for now.\n\n' +
      'As soon as the payment is made, it restarts automatically: ' + link; } },
  'remind.subj': { el: function (per) { return 'Υπενθύμιση πληρωμής για ' + per; }, en: function (per) { return 'Payment reminder for ' + per; } },
  'remind.body': { el: function (per, eur, link, by) { return 'Η συνδρομή σας για ' + per + ' (€' + eur + ' με ΦΠΑ) δεν έχει πληρωθεί ακόμα.\n\n' +
      'Πληρωμή με κάρτα μέσω Viva: ' + link + '\n\n' +
      'Αν δεν γίνει ' + by + ', οι δημοσιεύσεις σταματούν προσωρινά μέχρι να γίνει.'; },
    en: function (per, eur, link, by) { return 'Your subscription for ' + per + ' (€' + eur + ' incl. VAT) has not been paid yet.\n\n' +
      'Card payment via Viva: ' + link + '\n\n' +
      'If it is not made ' + by + ', posting pauses until it is.'; } },

  // --- agency (Agency.gs, Admin.gs)
  'ag.label': { el: function (n) { return 'Agency · ' + n + (n === 1 ? ' πελάτης' : ' πελάτες'); }, en: function (n) { return 'Agency · ' + n + (n === 1 ? ' client' : ' clients'); } },
  'ag.offer': { el: function (kind, until) { return {
      c1: ['Πληρωμή συνεργασίας: ξεκινάμε μόλις πληρώσετε', 'Για να ξεκινήσουν οι πελάτες σας, πληρώστε με κάρτα με τον σύνδεσμο παρακάτω. ' +
        'Μόλις γίνει η πληρωμή, ετοιμάζουμε τα προγράμματα των επόμενων 30 ημερών και σας τα στέλνουμε για ΟΚ μέσα σε 1–2 μέρες. ' +
        'Ο σύνδεσμος ισχύει ως τις ' + until + '.'],
      c4: ['Υπενθύμιση πληρωμής', 'Μια μικρή υπενθύμιση: οι πελάτες σας ξεκινούν μόλις πληρώσετε με τον σύνδεσμο παρακάτω (ισχύει ως τις ' + until + ').'],
      c8: ['Τελευταία υπενθύμιση πληρωμής', 'Ο σύνδεσμος πληρωμής ισχύει ως τις ' + until + '. Μόλις πληρώσετε, ξεκινάμε αμέσως.'],
    }[kind] || ['Πληρωμή συνεργασίας', '']; },
    en: function (kind, until) { return {
      c1: ['Partnership payment: we start as soon as you pay', 'For your clients to start, pay by card with the link below. ' +
        'As soon as the payment is made, we prepare the programmes for the next 30 days and send them to you for an OK within 1–2 days. ' +
        'The link is valid until ' + until + '.'],
      c4: ['Payment reminder', 'A quick reminder: your clients start as soon as you pay with the link below (valid until ' + until + ').'],
      c8: ['Last payment reminder', 'The payment link is valid until ' + until + '. As soon as you pay, we start right away.'],
    }[kind] || ['Partnership payment', '']; } },
  'ag.rest': { el: function (lines, eur, terms) { return 'Ανάλυση:\n' + lines + '\nΣύνολο: €' + eur + ' τον μήνα με ΦΠΑ.\n\n' +
      'Η χρέωση γίνεται μετά αυτόματα κάθε μήνα, την ίδια μέρα με την πρώτη πληρωμή, για όσους πελάτες έχετε τότε. ' +
      'Νέος πελάτης ξεκινά αμέσως και χρεώνεται αναλογικά στην επόμενη χρέωση. Τα στοιχεία της κάρτας τα κρατά η Viva, όχι εμείς.\n\n' +
      'Όροι συνεργασίας: ' + terms + '\nΜε την πληρωμή αποδέχεστε τους όρους.'; },
    en: function (lines, eur, terms) { return 'Breakdown:\n' + lines + '\nTotal: €' + eur + ' a month incl. VAT.\n\n' +
      'After that the card is charged automatically each month, on the same day as the first payment, for the clients you have at that time. ' +
      'A new client starts right away and is charged pro rata in the next charge. Your card details are kept by Viva, not by us.\n\n' +
      'Partnership terms: ' + terms + '\nBy paying you accept the terms.'; } },
  'ag.pay': { el: 'Πληρωμή', en: 'Pay' },
  'ag.start.body': { el: function (eur, range, next, payLine) { return 'Ευχαριστούμε! Λάβαμε την πληρωμή (€' + eur + ' με ΦΠΑ) και ξεκινάμε. ' +
      'Ετοιμάζουμε τώρα τα προγράμματα της πρώτης περιόδου (' + range + ') και σας τα στέλνουμε για ΟΚ μέσα σε 1–2 μέρες. ' + next + '\n\n' + payLine; },
    en: function (eur, range, next, payLine) { return 'Thank you! We have received your payment (€' + eur + ' incl. VAT) and we are starting. ' +
      'We are now preparing the programmes for the first period (' + range + ') and will send them to you for an OK within 1–2 days. ' + next + '\n\n' + payLine; } },
  'ag.line': { el: function (name, K, plan, disc, eur) { return name + ' (' + K + '): ' + plan + ' −' + disc + '% · €' + eur; },
    en: function (name, K, plan, disc, eur) { return name + ' (' + K + '): ' + plan + ' −' + disc + '% · €' + eur; } },
  'ag.late': { el: function (name, K) { return name + ' (' + K + '): 1η περίοδος (μπήκε μετά τον σύνδεσμο πληρωμής)'; },
    en: function (name, K) { return name + ' (' + K + '): 1st period (joined after the payment link)'; } },
  'ag.prorate': { el: function (name, K, left, total, a, b) { return name + ' (' + K + '): ' + left + ' από ' + total + ' μέρες (' + a + '–' + b + ')'; },
    en: function (name, K, left, total, a, b) { return name + ' (' + K + '): ' + left + ' of ' + total + ' days (' + a + '–' + b + ')'; } },
  'ag.terms': { el: 'https://okpublisher.gr/agency-terms.html', en: 'https://okpublisher.gr/agency-terms.html#en' },
  'ag.disc.subj': { el: function (d) { return 'Αλλαγή έκπτωσης: ' + d + '%'; }, en: function (d) { return 'Discount change: ' + d + '%'; } },
  'ag.disc.body': { el: function (prev, d, later, from, days, terms) { return 'Η έκπτωσή σας στα πακέτα αλλάζει από ' + prev + '% σε ' + d + '%' +
      (later ? ' από τις ' + from + ' (' + days + ' μέρες από σήμερα, όροι συνεργασίας §4)' : ', από την επόμενη χρέωση') +
      '. Για οτιδήποτε, απαντήστε σε αυτό το email.\n\nΌροι συνεργασίας: ' + terms; },
    en: function (prev, d, later, from, days, terms) { return 'Your discount on our plans changes from ' + prev + '% to ' + d + '%' +
      (later ? ' from ' + from + ' (' + days + ' days from today, partnership terms §4)' : ', from the next charge') +
      '. For anything, reply to this email.\n\nPartnership terms: ' + terms; } },
  'ag.welcome.subj': { el: 'Καλώς ήρθατε στο okpublisher (agency)', en: 'Welcome to okpublisher (agency)' },
  'ag.welcome.body': { el: function (site, link, disc, terms) { return 'Καλώς ήρθατε! Το διαχειριστικό σας: ' + site + '\nΓράψτε το email σας και θα σας έρθει κωδικός.\n\n' +
      'Για κάθε νέο πελάτη σας, συμπληρώστε τη φόρμα σεταρίσματος από τον σύνδεσμό σας: ' + link + '\n' +
      'Με το email σας στη θέση του email εγκρίσεων: όλα τα email του πελάτη (πρόγραμμα για ΟΚ, αναφορές) έρχονται μόνο σε εσάς.\n\n' +
      'Υλικό: στο δικό σας Google Drive φτιάξτε έναν φάκελο για κάθε πελάτη, με το όνομά του, και μοιραστείτε τον με το ' + LANG_.MAIL +
      ' ως Επεξεργαστή. Εκεί ανεβάζετε τις φωτογραφίες και τα βίντεο του πελάτη, ακόμα και χύμα· τα υπόλοιπα τα κάνουμε εμείς. ' +
      'Ο φάκελος μένει δικός σας και δεν σβήνουμε ποτέ τίποτα.\n\n' +
      'Τιμή: τα πακέτα με έκπτωση ' + disc + '%, μία χρέωση τον μήνα για όλους τους πελάτες σας.\nΌροι συνεργασίας: ' + terms; },
    en: function (site, link, disc, terms) { return 'Welcome! Your partner dashboard: ' + site + '\nEnter your email and you will receive a code.\n\n' +
      'For each new client of yours, fill in the setup form from your link: ' + link + '\n' +
      'Put your own email as the approval email: all of the client\'s emails (programme for OK, reports) come only to you.\n\n' +
      'Material: in your own Google Drive, create one folder per client, named after the client, and share it with ' + LANG_.MAIL +
      ' as Editor. Upload the client\'s photos and videos there, even unsorted; we do the rest. ' +
      'The folder stays yours and we never delete anything.\n\n' +
      'Price: our plans with a ' + disc + '% discount, one charge a month for all your clients.\nPartnership terms: ' + terms; } },
  'adm.code.subj': { el: function (pin) { return 'Κωδικός ' + pin + ' για το διαχειριστικό okpublisher'; }, en: function (pin) { return 'Code ' + pin + ' for the okpublisher dashboard'; } },
  'adm.code.body': { el: function (pin, link) { return 'Ο κωδικός σας: ' + pin + '\n\nΓράψτε τον στη σελίδα του διαχειριστικού, ή ανοίξτε τον σύνδεσμο και πατήστε «Σύνδεση»:\n' + link +
      '\n\nΙσχύει 15 λεπτά και μία φορά. Αν δεν το ζητήσατε εσείς, αγνοήστε αυτό το email.'; },
    en: function (pin, link) { return 'Your code: ' + pin + '\n\nEnter it on the dashboard page, or open the link and tap “Sign in”:\n' + link +
      '\n\nValid for 15 minutes, once. If you did not ask for it, ignore this email.'; } },
  // Απαντήσεις του server στο διαχειριστικό όταν η σελίδα είναι στα αγγλικά (agency με "lang": "en", ή ?lang=en πριν από τη σύνδεση):
  // ό,τι είναι γνωστό μεταφράζεται, τα υπόλοιπα μένουν όπως είναι. Στα ελληνικά η απάντηση δεν αλλάζει.
  'adm.msg': { el: function (m) { return m; },
    en: function (m) {
      const M = {
        'Αν το email έχει πρόσβαση, σας στείλαμε κωδικό. Ισχύει 15 λεπτά.': 'If this email has access, we have sent you a code. It is valid for 15 minutes.',
        'Λάθος ή ληγμένος κωδικός. Ζητήστε νέο.': 'Wrong or expired code. Please request a new one.',
        'Ο σύνδεσμος δεν ισχύει πια. Ζητήστε νέο με το email σας.': 'This link is no longer valid. Request a new one with your email.',
        'Χρειάζεται ξανά σύνδεση.': 'Please sign in again.',
        'Άγνωστη ενέργεια.': 'Unknown action.',
        'Μόνο για διαχειριστές.': 'Administrators only.',
        'Μόνο για διαχειριστές ή για την agency του πελάτη.': 'Only for administrators or the client’s agency.',
        'Διάλεξε «Ναι» ή «Όχι».': 'Choose “Yes” or “No”.',
        'Δεν άλλαξε τίποτα.': 'Nothing changed.',
      };
      const s = String(m == null ? '' : m);
      if (M[s]) return M[s];
      const mu = /^Μουσική στα stories: (ναι|όχι)\. Από το επόμενο πρόγραμμα\.$/.exec(s);
      return mu ? 'Music in stories: ' + (mu[1] === 'ναι' ? 'yes' : 'no') + '. From the next programme.' : s;
    } },
  'adm.code.html': { el: function (pin, link) { return '<div style="font:15px/1.6 Arial,sans-serif;color:#14162E">Ο κωδικός σας για το διαχειριστικό του okpublisher:' +
      '<p style="font:bold 32px/1.2 Arial,sans-serif;letter-spacing:6px;color:#5B21D6;margin:18px 0">' + pin + '</p>' +
      '<p>Γράψτε τον στη σελίδα, ή <a href="' + esc_(link) + '">ανοίξτε τον σύνδεσμο</a> και πατήστε «Σύνδεση».</p>' +
      '<p style="color:#4A4C66">Ισχύει 15 λεπτά και μία φορά. Αν δεν το ζητήσατε εσείς, αγνοήστε αυτό το email.</p></div>'; },
    en: function (pin, link) { return '<div style="font:15px/1.6 Arial,sans-serif;color:#14162E">Your code for the okpublisher dashboard:' +
      '<p style="font:bold 32px/1.2 Arial,sans-serif;letter-spacing:6px;color:#5B21D6;margin:18px 0">' + pin + '</p>' +
      '<p>Enter it on the page, or <a href="' + esc_(link) + '">open the link</a> and tap “Sign in”.</p>' +
      '<p style="color:#4A4C66">Valid for 15 minutes, once. If you did not ask for it, ignore this email.</p></div>'; } },

  // --- συστάσεις (Referral.gs)
  'ref.thanks.subj': { el: 'Ευχαριστούμε για τη σύσταση!', en: 'Thank you for the recommendation!' },
  'ref.thanks.body': { el: function (eur, total, link) { return 'Μια επιχείρηση που ήρθε από τον σύνδεσμό σας ξεκίνησε συνεργασία μαζί μας. Ευχαριστούμε!\n\n' +
      'Σας χαρίζουμε €' + eur + ' (με ΦΠΑ): αφαιρούνται αυτόματα από την επόμενη χρέωσή σας' +
      (total ? ' (σύνολο σε αναμονή: €' + total + ')' : '') + '. Δεν χρειάζεται να κάνετε τίποτα.\n\n' +
      'Ο σύνδεσμός σας για κάθε επόμενη σύσταση: ' + link; },
    en: function (eur, total, link) { return 'A business that came from your link has started working with us. Thank you!\n\n' +
      'We are giving you €' + eur + ' (incl. VAT): it is taken off your next charge automatically' +
      (total ? ' (total waiting: €' + total + ')' : '') + '. You do not need to do anything.\n\n' +
      'Your link for every future recommendation: ' + link; } },
  'ref.free.subj': { el: 'Αυτόν τον μήνα δεν χρεώνεστε', en: 'No charge this month' },
  'ref.free.body': { el: function (per, plan, eur, left, next, payLine) { return 'Ευχαριστούμε για τη σύστασή σας! Η συνδρομή σας για ' + per + ' (' + plan + ', €' +
      eur + ' με ΦΠΑ) καλύπτεται από την έκπτωση σύστασης, οπότε δεν χρεώνουμε την κάρτα σας. Οι δημοσιεύσεις συνεχίζονται κανονικά.' +
      (left ? ' Σας μένουν €' + left + ' για την επόμενη χρέωση.' : '') + '\n\n' + next + '\n\n' + payLine; },
    en: function (per, plan, eur, left, next, payLine) { return 'Thank you for your recommendation! Your subscription for ' + per + ' (' + plan + ', €' +
      eur + ' incl. VAT) is covered by your referral discount, so we are not charging your card. Your posts continue as normal.' +
      (left ? ' You have €' + left + ' left for the next charge.' : '') + '\n\n' + next + '\n\n' + payLine; } },

  // --- δημοσίευση (Code.gs), υλικό (Tidy.gs, Upload.gs)
  'pub.trial.subj': { el: 'Trial reel δεν έγινε δεκτό', en: 'Trial reel not accepted' },
  'pub.trial.body': { el: function (id, err) { return 'Το Instagram δεν δέχτηκε το ' + id + ' ως δοκιμαστικό reel και δημοσιεύτηκε ως κανονικό.\n\n' + err; },
    en: function (id, err) { return 'Instagram did not accept ' + id + ' as a trial reel, so it was published as a normal reel.\n\n' + err; } },
  'pub.skip.subj': { el: function (id, label) { return 'Παραλείφθηκε ' + id + ' (' + label + ')'; }, en: function (id, label) { return 'Skipped ' + id + ' (' + label + ')'; } },
  'pub.skip.body': { el: function (id, label, min) { return 'Το ' + id + ' δεν δημοσιεύτηκε στο ' + label + ' γιατί πέρασαν ' + min + ' λεπτά από την ώρα του.'; },
    en: function (id, label, min) { return id + ' was not published on ' + label + ' because ' + min + ' minutes had passed since its time.'; } },
  'pub.fail.subj': { el: function (id, label) { return 'Απέτυχε ' + id + ' (' + label + ')'; }, en: function (id, label) { return 'Failed: ' + id + ' (' + label + ')'; } },
  'pub.fail.body': { el: function (id, n, label, err) { return 'Το ' + id + ' απέτυχε ' + n + ' φορές στο ' + label + ' και δεν θα ξαναδοκιμαστεί.\n\n' + err; },
    en: function (id, n, label, err) { return id + ' failed ' + n + ' times on ' + label + ' and will not be retried.\n\n' + err; } },
  'qend.subj': { el: function (dm) { return 'Η ουρά τελειώνει ' + (dm ? 'στις ' + dm : 'τώρα'); }, en: function (dm) { return 'Your queue ends ' + (dm ? 'on ' + dm : 'now'); } },
  'qend.body': { el: function (id, at) { return (id ? 'Η τελευταία προγραμματισμένη δημοσίευση είναι ' + id + ' (' + at + ').'
      : 'Δεν υπάρχει καμία επόμενη δημοσίευση στην ουρά.') + '\nΑν το πακέτο του επόμενου μήνα δεν έχει εγκριθεί ακόμα, δείτε το email έγκρισης.'; },
    en: function (id, at) { return (id ? 'The last scheduled post is ' + id + ' (' + at + ').'
      : 'There is no next post in the queue.') + '\nIf next month\'s programme has not been approved yet, please see the approval email.'; } },
  'dup.subj': { el: function (n) { return 'Διπλότυπα στο υλικό: ' + n; }, en: function (n) { return 'Duplicates in your material: ' + n; } },
  'dup.body': { el: function (n, lines, more, notDone) { return 'Βρέθηκαν και αφαιρέθηκαν από τον φάκελο υλικού ' + n + ' αρχεία που υπήρχαν ήδη (ίδιο ακριβώς περιεχόμενο):\n\n' +
      lines + (more ? '\n… και άλλα ' + more : '') +
      '\n\nΤίποτα δεν σβήστηκε: όσα είχατε ανεβάσει εσείς βγήκαν μόνο από τον φάκελο και μένουν στο Drive σας.' +
      (notDone ? '\n\nΚάποια δεν αφαιρέθηκαν (' + notDone + '), θα ξαναδοκιμάσει αύριο.' : ''); },
    en: function (n, lines, more, notDone) { return 'We found ' + n + ' files in your material folder that were already there (exactly the same content) and took them out:\n\n' +
      lines + (more ? '\n… and ' + more + ' more' : '') +
      '\n\nNothing was deleted: the files you uploaded were only moved out of the folder and stay in your Drive.' +
      (notDone ? '\n\nSome could not be moved (' + notDone + '); we will try again tomorrow.' : ''); } },
  'dup.same': { el: '  (ίδιο με: ', en: '  (same as: ' },
  'upload.subj': { el: 'Σύνδεσμος για τη συντόμευση «Στείλε στο ΥΛΙΚΟ»', en: 'Link for the “Send to ΥΛΙΚΟ” shortcut' },
  'upload.body': { el: function (link, dir) { return 'Αντιγράψτε από το κινητό αυτόν τον σύνδεσμο και επικολλήστε τον στη συντόμευση (στην πρώτη «Λήψη περιεχομένων URL»):\n\n' +
      link + '\n\nΓια έτοιμα reels (υποφάκελος «' + dir + '»):\n\n' + link + '&dir=reels' +
      '\n\nΜην τον μοιράζεστε εκτός ομάδας: όποιος τον έχει μπορεί να ανεβάσει αρχεία στον φάκελό σας.'; },
    en: function (link, dir) { return 'Copy this link on your phone and paste it into the shortcut (in the first “Get Contents of URL”):\n\n' +
      link + '\n\nFor ready-made reels (subfolder “' + dir + '”):\n\n' + link + '&dir=reels' +
      '\n\nDo not share it outside your team: anyone who has it can upload files to your folder.'; } },

  // --- μηνιαία αναφορά (Insights.gs)
  'rep.title': { el: function (i, y) { return 'Αναφορά ' + INS_.MONTHS_GEN[i] + ' ' + y; }, en: function (i, y) { return 'Report for ' + LANG_.MONTHS_EN[i] + ' ' + y; } },
  'rep.ask': { el: 'Για οποιαδήποτε ερώτηση, απαντήστε σε αυτό το email.', en: 'For any questions, just reply to this email.' },
  'rep.see': { el: 'δείτε το', en: 'see it' },
  'rep.names': { el: { REEL: ['reel', 'reels'], CAROUSEL: ['carousel', 'carousel'], IMAGE: ['εικόνα', 'εικόνες'], POST: ['post', 'posts'], STORY: ['story', 'stories'] },
    en: { REEL: ['reel', 'reels'], CAROUSEL: ['carousel', 'carousels'], IMAGE: ['image', 'images'], POST: ['post', 'posts'], STORY: ['story', 'stories'] } },
  'rep.type': { el: { REEL: 'Reel', CAROUSEL: 'Carousel', IMAGE: 'Εικόνα', STORY: 'Story' }, en: { REEL: 'Reel', CAROUSEL: 'Carousel', IMAGE: 'Image', STORY: 'Story' } },
  'rep.and': { el: ' και ', en: ' and ' },
  'rep.published': { el: 'Τι δημοσιεύτηκε', en: 'What was published' },
  'rep.reach': { el: function (n) { return n + ' λογαριασμοί είδαν το περιεχόμενό σας'; }, en: function (n) { return n + ' accounts saw your content'; } },
  'rep.views': { el: function (n) { return n + ' προβολές'; }, en: function (n) { return n + ' views'; } },
  'rep.inter': { el: function (n) { return n + ' αλληλεπιδράσεις (likes, σχόλια, αποθηκεύσεις, κοινοποιήσεις)'; }, en: function (n) { return n + ' interactions (likes, comments, saves, shares)'; } },
  'rep.inter.posts': { el: function (n) { return n + ' αλληλεπιδράσεις στα posts'; }, en: function (n) { return n + ' interactions on posts'; } },
  'rep.contacts': { el: function (n) { return n + ' πατήματα σε «Κλήση», «Οδηγίες», «Email» κ.λπ. στο προφίλ'; }, en: function (n) { return n + ' taps on “Call”, “Directions”, “Email” etc. on your profile'; } },
  'rep.results': { el: function (part, days) { return 'Αποτελέσματα στο Instagram' + (part ? ' (τελευταίες ' + days + ' ημέρες του μήνα)' : ''); },
    en: function (part, days) { return 'Results on Instagram' + (part ? ' (last ' + days + ' days of the month)' : ''); } },
  'rep.followers': { el: 'Ακόλουθοι', en: 'Followers' },
  'rep.top': { el: 'Τα posts με τη μεγαλύτερη εμβέλεια', en: 'Posts with the highest reach' },
  'rep.top.line': { el: function (i, date, type, reach, inter, link) { return (i + 1) + '. ' + date + ' ' + type + ': ' + reach + ' λογαριασμοί' +
      (inter !== '' ? ', ' + inter + ' αλληλεπιδράσεις' : '') + (link ? ' — ' + link : ''); },
    en: function (i, date, type, reach, inter, link) { return (i + 1) + '. ' + date + ' ' + type + ': ' + reach + ' accounts' +
      (inter !== '' ? ', ' + inter + ' interactions' : '') + (link ? ' — ' + link : ''); } },
  'rep.stories': { el: 'Stories', en: 'Stories' },
  'rep.stories.line': { el: function (count, avg) { return count + (avg !== null ? ', κατά μέσο όρο ' + avg + ' λογαριασμοί το καθένα' : '') + '.'; },
    en: function (count, avg) { return count + (avg !== null ? ', on average ' + avg + ' accounts each' : '') + '.'; } },
  'rep.times': { el: 'Ώρες δημοσίευσης', en: 'Posting times' },
  'rep.times.auto': { el: function (peak, post, story) { return 'Οι ακόλουθοί σας είναι πιο πολύ online γύρω στις ' + peak + '. Τα posts βγαίνουν στις ' + post +
      ' και τα stories στις ' + story + ', αυτόματα με βάση αυτό. Αν προτιμάτε δικές σας ώρες, απαντήστε σε αυτό το email.'; },
    en: function (peak, post, story) { return 'Your followers are most often online around ' + peak + '. Posts go out at ' + post +
      ' and stories at ' + story + ', automatically based on this. If you prefer your own times, reply to this email.'; } },
  'rep.times.few': { el: function (min) { return 'Μέχρι τους ' + min + ' ακόλουθους χρησιμοποιούμε σταθερές ώρες· μετά τις υπολογίζουμε αυτόματα από το πότε είναι online οι ακόλουθοί σας.'; },
    en: function (min) { return 'Until you have ' + min + ' followers we use fixed times; after that we work them out automatically from when your followers are online.'; } },
  'rep.times.manual': { el: function (post, story, peak) { return 'Οι δημοσιεύσεις βγαίνουν στις ώρες που έχουν οριστεί (posts ' + post + (story ? ', stories ' + story : '') + ').' +
      (peak ? ' Οι ακόλουθοί σας είναι πιο πολύ online γύρω στις ' + peak + '· αν θέλετε να περάσουμε σε αυτόματες ώρες, απαντήστε σε αυτό το email.' : ''); },
    en: function (post, story, peak) { return 'Your posts go out at the times that have been set (posts ' + post + (story ? ', stories ' + story : '') + ').' +
      (peak ? ' Your followers are most often online around ' + peak + '; if you would like us to switch to automatic times, reply to this email.' : ''); } },

  // --- σελίδα πελάτη «Ο λογαριασμός μου» (Client.gs): email
  'cli.login.msg': { el: 'Αν το email είναι email πελάτη μας, σας στείλαμε κωδικό. Ισχύει 15 λεπτά.', en: 'If this email belongs to one of our clients, we have sent you a code. It is valid for 15 minutes.' },
  'cli.pending.subj': { el: 'Ο λογαριασμός σας στο okpublisher ενεργοποιείται σύντομα', en: 'Your okpublisher account will be activated soon' },
  'cli.pending.body': { el: function (biz, site, e) { return 'Λάβαμε το σετάρισμα για «' + biz + '» και το ολοκληρώνουμε. Μόλις γίνει, μπαίνετε στο ' + site +
      ' με αυτό το email (' + e + ') και βλέπετε τα πάντα. Θα σας γράψουμε.\n\nΓια οτιδήποτε, απαντήστε σε αυτό το email.'; },
    en: function (biz, site, e) { return 'We have received the setup for “' + biz + '” and are completing it. Once it is done, you sign in at ' + site +
      ' with this email (' + e + ') and see everything. We will write to you.\n\nFor anything, reply to this email.'; } },
  'cli.code.subj': { el: function (pin) { return 'Κωδικός ' + pin + ' για τον λογαριασμό σας στο okpublisher'; }, en: function (pin) { return 'Code ' + pin + ' for your okpublisher account'; } },
  'cli.code.body': { el: function (pin, link) { return 'Ο κωδικός σας: ' + pin + '\n\nΓράψτε τον στη σελίδα «Ο λογαριασμός μου», ή ανοίξτε τον σύνδεσμο:\n' + link +
      '\n\nΙσχύει 15 λεπτά και μία φορά. Αν δεν το ζητήσατε εσείς, αγνοήστε αυτό το email.'; },
    en: function (pin, link) { return 'Your code: ' + pin + '\n\nEnter it on the “My account” page, or open the link:\n' + link +
      '\n\nValid for 15 minutes, once. If you did not ask for it, ignore this email.'; } },
  'cli.code.html': { el: function (pin, link) { return '<div style="font:15px/1.6 Arial,sans-serif;color:#14162E">Ο κωδικός σας για τον λογαριασμό σας στο okpublisher:' +
      '<p style="font:bold 32px/1.2 Arial,sans-serif;letter-spacing:6px;color:#5B21D6;margin:18px 0">' + pin + '</p>' +
      '<p>Γράψτε τον στη σελίδα, ή <a href="' + esc_(link) + '">ανοίξτε τον σύνδεσμο</a>.</p>' +
      '<p style="color:#4A4C66">Ισχύει 15 λεπτά και μία φορά. Αν δεν το ζητήσατε εσείς, αγνοήστε αυτό το email.</p></div>'; },
    en: function (pin, link) { return '<div style="font:15px/1.6 Arial,sans-serif;color:#14162E">Your code for your okpublisher account:' +
      '<p style="font:bold 32px/1.2 Arial,sans-serif;letter-spacing:6px;color:#5B21D6;margin:18px 0">' + pin + '</p>' +
      '<p>Enter it on the page, or <a href="' + esc_(link) + '">open the link</a>.</p>' +
      '<p style="color:#4A4C66">Valid for 15 minutes, once. If you did not ask for it, ignore this email.</p></div>'; } },
  'cli.changed.subj': { el: 'Αλλάξαμε τα στοιχεία σας', en: 'We have updated your details' },
  'cli.changed.when': { el: '\n\nΌσα αφορούν τις δημοσιεύσεις ισχύουν από το επόμενο πρόγραμμα που θα σας στείλουμε για έγκριση.',
    en: '\n\nAnything about your posts applies from the next programme we send you for approval.' },
  'cli.changed.body': { el: function (lines, when, site) { return 'Ενημερώσαμε τα στοιχεία σας όπως τα αλλάξατε στη σελίδα «Ο λογαριασμός μου»:\n\n' +
      lines + when + '\n\nΑν δεν το κάνατε εσείς, απαντήστε αμέσως σε αυτό το email.\n\n' + site; },
    en: function (lines, when, site) { return 'We have updated your details as you changed them on the “My account” page:\n\n' +
      lines + when + '\n\nIf this was not you, reply to this email right away.\n\n' + site; } },
  'cli.oldmail.subj': { el: function (name) { return '[' + name + '] Άλλαξε το email του λογαριασμού σας'; }, en: function (name) { return '[' + name + '] The email of your account has changed'; } },
  'cli.oldmail.body': { el: function (e) { return 'Το email εγκρίσεων και σύνδεσης του λογαριασμού σας στο okpublisher άλλαξε σε ' + e + '.\n\n' + 'Αν δεν το κάνατε εσείς, απαντήστε αμέσως σε αυτό το email.'; },
    en: function (e) { return 'The approval and sign-in email of your okpublisher account has changed to ' + e + '.\n\n' + 'If this was not you, reply to this email right away.'; } },
  'cli.req.subj': { el: function (title) { return 'Λάβαμε το αίτημά σας: ' + title; }, en: function (title) { return 'We have received your request: ' + title; } },
  'cli.req.body': { el: function (lines, page) { return 'Λάβαμε το αίτημά σας:\n\n' + lines + '\n\n' +
      (page ? 'Για να δημοσιεύουμε στη νέα σελίδα, δώστε μας πρόσβαση σε αυτήν όπως στο σετάρισμα (βήμα 2): ' +
        'https://okpublisher.gr/setup.html#form — Ως τότε οι δημοσιεύσεις συνεχίζουν στην τωρινή σελίδα.\n\n' : '') +
      'Θα σας γράψουμε μόλις γίνει. Για οτιδήποτε, απαντήστε σε αυτό το email.'; },
    en: function (lines, page) { return 'We have received your request:\n\n' + lines + '\n\n' +
      (page ? 'For us to post on the new page, give us access to it as in the setup (step 2): ' +
        'https://okpublisher.gr/setup.html?lang=en#form — Until then posting continues on your current page.\n\n' : '') +
      'We will write to you as soon as it is done. For anything, reply to this email.'; } },
  'cli.welcome.biz': { el: 'την επιχείρησή σας', en: 'your business' },
  'cli.welcome.subj': { el: 'Λάβαμε το σετάρισμά σας · ο λογαριασμός σας στο okpublisher', en: 'We have received your setup · your okpublisher account' },
  'cli.welcome': { el: function (biz, code, trial, help, e, sig) {
      const steps = ['Αν δεν το έχετε κάνει ήδη, δώστε μας πρόσβαση στη σελίδα σας και φτιάξτε τον φάκελο Google Drive με το πρώτο υλικό (βήματα 2–4): https://okpublisher.gr/setup.html',
        'Ολοκληρώνουμε το σετάρισμα και σας στέλνουμε ' + (trial ? 'τη δωρεάν εβδομάδα (3 posts και 3 stories)' : 'το πρώτο πρόγραμμα') + ' για ένα «ΟΚ».'];
      if (help) steps.splice(1, 0, 'Ζητήσατε να κάνουμε μαζί την πρόσβαση με απομακρυσμένη σύνδεση: θα σας γράψουμε για μέρα και ώρα.');
      return { hello: 'Γεια σας,', thanks: 'Ευχαριστούμε! Λάβαμε τη φόρμα σεταρίσματος για «', thanksB: 'Ευχαριστούμε! Λάβαμε τη φόρμα σεταρίσματος για ',
        q2: '»', code: code ? ' (κωδικός πελάτη ' + code + ')' : '', next: 'Τι ακολουθεί', steps: steps, acctT: 'Ο λογαριασμός σας: ', acctH: 'Ο λογαριασμός σας στο okpublisher',
        acct: ['Εκεί βλέπετε τα πάντα: τις επόμενες και τις δημοσιευμένες αναρτήσεις σας, το πακέτο, τις πληρωμές και τον σύνδεσμο σύστασης. ' +
          'Και αλλάζετε μόνοι σας, όποτε θέλετε: όνομα, email εγκρίσεων, τηλέφωνα, διεύθυνση, ώρες δημοσίευσης, μουσική, ακόμα και πακέτο.',
          'Μπαίνετε με αυτό το email (' + e + '), χωρίς κωδικό πρόσβασης: σας στέλνουμε κωδικό μίας χρήσης όποτε μπαίνετε. ' +
          'Ο λογαριασμός ενεργοποιείται μόλις ολοκληρωθεί το σετάρισμα.'],
        btn: 'Ο λογαριασμός μου', ask: 'Για οτιδήποτε, απαντήστε σε αυτό το email.', close: 'okpublisher · Ένα ΟΚ τον μήνα. Τα υπόλοιπα τα κάνουμε εμείς.' }; },
    en: function (biz, code, trial, help, e, sig) {
      const steps = ['If you have not done so already, give us access to your page and create the Google Drive folder with your first material (steps 2–4): https://okpublisher.gr/setup.html?lang=en',
        'We complete the setup and send you ' + (trial ? 'your free week (3 posts and 3 stories)' : 'your first programme') + ' for an “OK”.'];
      if (help) steps.splice(1, 0, 'You asked to set up access together with remote access: we will write to you about a day and time.');
      return { hello: 'Hello,', thanks: 'Thank you! We have received the setup form for “', thanksB: 'Thank you! We have received the setup form for ',
        q2: '”', code: code ? ' (client code ' + code + ')' : '', next: 'What happens next', steps: steps, acctT: 'Your account: ', acctH: 'Your okpublisher account',
        acct: ['There you see everything: your upcoming and published posts, your plan, your payments and your referral link. ' +
          'And you change things yourself, whenever you like: name, approval email, phone numbers, address, posting times, music, even your plan.',
          'You sign in with this email (' + e + '), without a password: we send you a one-time code whenever you sign in. ' +
          'The account is activated as soon as the setup is complete.'],
        btn: 'My account', ask: 'For anything, reply to this email.', close: 'okpublisher · One monthly OK. We do the rest.' }; } },

  // --- σελίδα πελάτη: μηνύματα της σελίδας (Client.gs)
  'cli.err.pin': { el: 'Λάθος ή ληγμένος κωδικός. Ζητήστε νέο.', en: 'Wrong or expired code. Please ask for a new one.' },
  'cli.err.link': { el: 'Ο σύνδεσμος δεν ισχύει πια. Ζητήστε νέο με το email σας.', en: 'This link is no longer valid. Ask for a new one with your email.' },
  'cli.err.act': { el: 'Άγνωστη ενέργεια.', en: 'Unknown action.' },
  'cli.relogin': { el: 'Χρειάζεται ξανά σύνδεση.', en: 'Please sign in again.' },
  'cli.err.site': { el: 'Η ιστοσελίδα δεν φαίνεται σωστή (π.χ. www.epixeirisi.gr).', en: 'The website does not look right (e.g. www.mybusiness.com).' },
  'cli.err.busy': { el: 'Μια στιγμή: γίνεται ήδη αλλαγή. Δοκιμάστε ξανά.', en: 'One moment: a change is already in progress. Please try again.' },
  'cli.err.name': { el: 'Γράψτε το όνομα της επιχείρησης.', en: 'Please enter the name of your business.' },
  'cli.err.email': { el: 'Το email εγκρίσεων δεν φαίνεται σωστό.', en: 'The approval email does not look right.' },
  'cli.err.bademail': { el: function (x) { return 'Δεν φαίνεται σωστό email: ' + x; }, en: function (x) { return 'This does not look like a valid email: ' + x; } },
  'cli.err.maxappr': { el: function (n) { return 'Το πολύ ' + n + ' άλλα email.'; }, en: function (n) { return 'At most ' + n + ' other emails.'; } },
  'cli.err.reviews': { el: 'Ο σύνδεσμος για τις κριτικές πρέπει να ξεκινά με https://', en: 'The reviews link must start with https://' },
  'cli.err.about': { el: 'Γράψτε λίγα λόγια για το τι κάνει η επιχείρηση.', en: 'Please write a few words about what your business does.' },
  'cli.err.yesno': { el: function (label) { return 'Διαλέξτε «Ναι» ή «Όχι» στο «' + label + '».'; }, en: function (label) { return 'Please choose “Yes” or “No” for “' + label + '”.'; } },
  'cli.err.times': { el: 'Γράψτε τις ώρες ως ΩΩ:ΛΛ (π.χ. 19:00).', en: 'Please enter the times as HH:MM (e.g. 19:00).' },
  'cli.err.reels': { el: 'Άγνωστη επιλογή για τα έτοιμα reels.', en: 'Unknown option for ready-made reels.' },
  'cli.nochange': { el: 'Δεν άλλαξε τίποτα.', en: 'Nothing changed.' },
  'cli.saved': { el: function (relogin, e) { return 'Αποθηκεύτηκε.' + (relogin ? ' Από εδώ και πέρα μπαίνετε με το ' + e + '.' : ''); },
    en: function (relogin, e) { return 'Saved.' + (relogin ? ' From now on you sign in with ' + e + '.' : ''); } },
  'cli.err.plan': { el: 'Άγνωστο πακέτο.', en: 'Unknown plan.' },
  'cli.err.unpaid': { el: 'Υπάρχει πληρωμή σε εκκρεμότητα: μόλις γίνει, μπορείτε να αλλάξετε πακέτο.', en: 'There is a payment pending: once it is made, you can change your plan.' },
  'cli.err.ends': { el: 'Η συνδρομή σας σταματά, οπότε δεν αλλάζει πακέτο. Γράψτε μας αν θέλετε να συνεχίσουμε.', en: 'Your subscription is ending, so the plan cannot be changed. Write to us if you would like to continue.' },
  'cli.err.noplan': { el: 'Δεν υπάρχει ενεργή συνδρομή για αλλαγή πακέτου. Γράψτε μας στο okpublisher.gr@gmail.com.', en: 'There is no active subscription to change. Write to us at okpublisher.gr@gmail.com.' },
  'cli.plan.same': { el: 'Αυτό είναι ήδη το πακέτο σας: δεν αλλάζει τίποτα.', en: 'This is already your plan: nothing changes.' },
  'cli.plan.stay': { el: function (plan) { return 'Έγινε: μένετε στο ' + plan + '. Σας στείλαμε email επιβεβαίωσης.'; }, en: function (plan) { return 'Done: you stay on ' + plan + '. We have sent you a confirmation email.'; } },
  'cli.plan.set': { el: function (lbl, plan, eur) { return 'Έγινε: από ' + lbl + ' το πακέτο σας γίνεται ' + plan + ' (€' + eur + ' τον μήνα με ΦΠΑ). Σας στείλαμε email επιβεβαίωσης.'; },
    en: function (lbl, plan, eur) { return 'Done: from ' + lbl + ' your plan becomes ' + plan + ' (€' + eur + ' a month incl. VAT). We have sent you a confirmation email.'; } },
  'cli.stop.already': { el: function (per) { return 'Η συνδρομή σας σταματά ήδη μετά ' + per + '.'; }, en: function (per) { return 'Your subscription already ends after ' + per + '.'; } },
  'cli.err.nosub': { el: 'Δεν βρέθηκε ενεργή συνδρομή. Γράψτε μας στο okpublisher.gr@gmail.com.', en: 'No active subscription was found. Write to us at okpublisher.gr@gmail.com.' },
  'cli.stop.done': { el: function (per) { return 'Έγινε: η συνδρομή σας σταματά μετά ' + per + '. Ως τότε οι δημοσιεύσεις συνεχίζονται ' +
      'και δεν θα γίνει καμία άλλη χρέωση. Σας στείλαμε email επιβεβαίωσης.'; },
    en: function (per) { return 'Done: your subscription ends after ' + per + '. Until then your posts continue as normal and there are no further charges. We have sent you a confirmation email.'; } },
  'cli.err.toomany': { el: 'Πολλά αιτήματα σήμερα. Γράψτε μας στο okpublisher.gr@gmail.com.', en: 'Too many requests today. Write to us at okpublisher.gr@gmail.com.' },
  'cli.err.page': { el: 'Γράψτε τη νέα σελίδα Facebook ή το νέο Instagram.', en: 'Please enter the new Facebook page or the new Instagram account.' },
  'cli.err.bill': { el: 'Συμπληρώστε επωνυμία, ΑΦΜ, ΔΟΥ και διεύθυνση.', en: 'Please fill in company name, VAT number (ΑΦΜ), tax office (ΔΟΥ) and address.' },
  'cli.err.afm': { el: 'Ο ΑΦΜ δεν φαίνεται σωστός (9 ψηφία).', en: 'The VAT number (ΑΦΜ) does not look right (9 digits).' },
  'cli.err.msg': { el: 'Γράψτε τι θέλετε να αλλάξουμε.', en: 'Please write what you would like us to change.' },
  'cli.err.req': { el: 'Άγνωστο αίτημα.', en: 'Unknown request.' },
  'cli.sent': { el: 'Στάλθηκε. Θα σας γράψουμε μόλις γίνει.', en: 'Sent. We will write to you as soon as it is done.' },
  'cli.part': { el: { data: 'Στοιχεία', billing: 'Συνδρομή', posts: 'Δημοσιεύσεις', payments: 'Πληρωμές' }, en: { data: 'Details', billing: 'Subscription', posts: 'Posts', payments: 'Payments' } },
  // ετικέτες και τιμές των αλλαγών (email «Αλλάξαμε τα στοιχεία σας», ιστορικό της σελίδας)· στα δεδομένα οι τιμές μένουν ελληνικές
  'cli.lbl': { el: function () {
      const L = { name: 'Όνομα', email: 'Email εγκρίσεων', approvers: 'Άλλα email εγκρίσεων', times: 'Ώρες', reels: 'Έτοιμα reels' };
      CLI_.PROFILE.forEach(function (p) { L[p[0]] = p[1]; });
      CLI_.MUSIC_YN.forEach(function (m) { L[m[0]] = m[1]; });
      return L; },
    en: function () { return { name: 'Name', email: 'Approval email', approvers: 'Other approval emails', times: 'Times', reels: 'Ready-made reels',
      phones: 'Phone numbers on posts', area: 'Area', shop_address: 'Shop address', website: 'Website', reviews: 'Google reviews',
      about: 'What the business does', avoid: 'What we DO NOT write', music: 'Music style', music_stories: 'Music on stories' }; } },
  'cli.val.auto': { el: 'αυτόματες', en: 'automatic' },
  'cli.reels': { el: function (k) { return CLI_.REELS[k]; },
    en: function (k) { return { fill_reel_slots_then_posts_then_next_month: 'In the place of our own reels; anything left over goes to next month',
      all_in_month: 'All in the same month, with more posts' }[k]; } },
  'cli.music': { el: function (v) { return v; },
    en: function (v) { return { 'αφήστε το σε εμάς': 'leave it to us', 'Ήρεμη': 'Calm', 'Ζωντανή': 'Lively', 'Κομψή': 'Elegant', 'Χαρούμενη': 'Cheerful',
      'Χωρίς μουσική': 'No music', 'Ναι': 'Yes', 'Όχι': 'No' }[v] || v; } },
  'cli.log.plancancel': { el: 'Ακύρωση αλλαγής πακέτου', en: 'Plan change cancelled' },
  'cli.log.planstay': { el: function (plan, prev) { return 'Μένει ' + plan + ' (είχε ζητηθεί ' + prev + ')'; }, en: function (plan, prev) { return 'Stays on ' + plan + ' (' + prev + ' had been requested)'; } },
  'cli.log.plan': { el: 'Αλλαγή πακέτου', en: 'Plan change' },
  'cli.log.planline': { el: function (a, b, lbl) { return a + ' → ' + b + ' από ' + lbl; }, en: function (a, b, lbl) { return a + ' → ' + b + ' from ' + lbl; } },
  'cli.log.stop': { el: 'Διακοπή συνδρομής', en: 'Subscription cancelled' },
  'cli.log.last': { el: function (p) { return 'Τελευταία περίοδος: ' + p; }, en: function (p) { return 'Last period: ' + p; } },
  'cli.log.change': { el: 'Αλλαγή στοιχείων', en: 'Details changed' },
  'cli.rq': { el: { page: 'Νέα σελίδα Facebook / Instagram', billing: 'Νέα στοιχεία τιμολόγησης', other: 'Άλλο αίτημα', note: 'Σημείωση: ',
      bname: 'Επωνυμία: ', afm: 'ΑΦΜ: ', doy: 'ΔΟΥ: ', addr: 'Διεύθυνση: ' },
    en: { page: 'New Facebook / Instagram page', billing: 'New invoicing details', other: 'Other request', note: 'Note: ',
      bname: 'Company name: ', afm: 'VAT number (ΑΦΜ): ', doy: 'Tax office (ΔΟΥ): ', addr: 'Address: ' } },
};
