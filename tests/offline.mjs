/* Offline checks for InternPilot: no network, no flakiness, no dependencies.
 *
 *   node tests/offline.mjs
 *
 * Everything asserted here is a pure function: parsing a posting, the wording signals, the odds
 * arithmetic, the domain helpers. The tests that call real sources live in tests/run.mjs and stay
 * a thing a person runs, because a badge that turns red when RDAP or a text reader hiccups teaches
 * people to ignore the badge.
 *
 * fetch is replaced before verify.js is imported, so if any function asserted below starts talking
 * to the network the suite fails instead of quietly reaching out.
 */

let pass = 0;
const failures = [];

function check(label, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    pass += 1;
  } else {
    failures.push(`${label}\n    expected ${e}\n    actual   ${a}`);
  }
}

function checkThat(label, condition, detail) {
  if (condition) {
    pass += 1;
  } else {
    failures.push(`${label}${detail ? '\n    ' + detail : ''}`);
  }
}

globalThis.fetch = async () => {
  throw new Error('offline suite: a function under test tried to use the network');
};

const v = await import('../verify.js');

// --- domain helpers -------------------------------------------------------------------------
check('hostOf drops the path and query', v.hostOf('https://wuzzuf.net/jobs/p/abc?x=1'), 'wuzzuf.net');
check('registrableDomain keeps the company domain', v.registrableDomain('careers.acme-analytics.com'), 'acme-analytics.com');
check('registrableDomain leaves a bare domain alone', v.registrableDomain('wuzzuf.net'), 'wuzzuf.net');
check('a free mailbox is free', v.isFreeMail('gmail.com'), true);
check('a company domain is not free', v.isFreeMail('acme-analytics.com'), false);

// --- extraction -----------------------------------------------------------------------------
const harvest = `Summer Internship Opportunity
We are hiring interns for a big company in Cairo. No experience needed.
Salary up to 15000 EGP per month.
To apply send your CV to hr.internships.egypt@gmail.com
Registration fee 100 EGP. Limited seats, apply now on WhatsApp 01012345678`;

const clean = `Data Analyst Intern
Company: Acme Analytics
Location: Cairo, Egypt
We are looking for a data analyst intern to join our team for 3 months.
Requirements: 0-1 years experience, good SQL and Excel, Python is a plus.
Deadline 20/01/2027
Send your CV to careers@acme-analytics.com`;

check('two emails found', v.findEmails(harvest), ['hr.internships.egypt@gmail.com']);
check('phone found', v.findPhones(harvest).length >= 1, true);
check('clean posting email', v.findEmails(clean), ['careers@acme-analytics.com']);

// --- the wording signals --------------------------------------------------------------------
const h = v.analyseText(harvest);
check('harvest asks for a fee', h.feeHit, true);
check('harvest is chat-only', h.whatsapp, true);
check('harvest is urgent', h.urgency, true);
check('harvest asks for no experience', h.noExp, true);
check('harvest claims a big number', h.bigMoney, true);

const c = v.analyseText(clean);
check('clean posting has no fee', c.feeHit, false);
check('clean posting is not chat-only', c.whatsapp, false);
check('clean posting is not urgent', c.urgency, false);
check('clean posting skills', c.skills, ['python', 'sql', 'excel']);
check('clean posting years', c.years, { min: 0, max: 1 });

const negated = v.analyseText('No fees at all. Do not pay anyone. This internship is free.');
check('a refused fee is not a fee', negated.feeHit, false);
check('a refused fee is recorded as refused', negated.feeNegated, true);

const arabic = v.analyseText('ادفع 200 جنيه للتقديم على الوظيفة');
check('a fee asked for in Arabic is a fee', arabic.feeHit, true);

// The way people actually write it: the fee word, the definite article, the amount. These all
// came back false before the patterns allowed the article, which is the most common shape in
// Egyptian Arabic and the single most important thing this tool is looking for.
for (const phrase of [
  'رسوم التسجيل 100 جنيه',
  'رسوم التسجيل ١٠٠ جنيه',
  'رسوم التقديم 150 جنيه',
  'مصاريف التدريب 300 جنيه',
  'الرسوم 100 جنيه',
]) {
  check('a fee stated as ' + JSON.stringify(phrase), v.analyseText(phrase).feeHit, true);
}

for (const phrase of ['بدون رسوم', 'التقديم مجانا', 'No fees at all']) {
  check('a refused fee stays refused: ' + JSON.stringify(phrase), v.analyseText(phrase).feeHit, false);
}

// The same fee words in sentences that are not asking for money. These are what the new patterns
// must not start catching.
for (const phrase of [
  'مصاريف الشهر زادت جدا',
  'الرسوم مجانا للطلبة',
  'دفعت مصاريف الجامعة امبارح',
  'رسوم الدراسة غالية',
]) {
  check('ordinary money talk is not a fee request: ' + JSON.stringify(phrase), v.analyseText(phrase).feeHit, false);
}

// --- identity documents ---------------------------------------------------------------------
check('a copy of an ID before any contract', v.idDocumentRequest('Send a copy of your national ID to apply.'), 'before_contract');
check('an ID brought in person is ordinary', v.idDocumentRequest('Bring your national ID on the first day.'), 'in_person');
check('no ID mentioned', v.idDocumentRequest('We need a data analyst.'), 'none');

// --- structured data and odds ---------------------------------------------------------------
const ld = v.parseJobPostingLd('<script type="application/ld+json">{"@type":"JobPosting","title":"Data Intern","hiringOrganization":{"name":"Acme"},"datePosted":"2026-12-01"}</script>');
check('JSON-LD title', ld && ld.title, 'Data Intern');
check('JSON-LD employer', ld && ld.hiringOrganization && ld.hiringOrganization.name, 'Acme');

const strong = { year: '3rd year', major: 'Data Science and AI', skills: ['python', 'sql', 'excel', 'machine learning'], experienceMonths: 3, english: 'good' };
const weak = { year: '1st year', major: 'Accounting', skills: [], experienceMonths: 0, english: 'weak' };
const posting = { skills: ['python', 'sql'], years: { min: 0, max: 1 }, seniority: 'intern' };
const good = v.computeOdds(posting, strong);
const poor = v.computeOdds(posting, weak);
check('matching profile is plausible', good.level, 'plausible');
check('missing skills are named', good.missingSkills, []);
check('a profile with none of the skills is a stretch', poor.level, 'stretch');
check('the missing skills are listed', poor.missingSkills, ['python', 'sql']);
checkThat('every odds reading carries a reason', good.reasons.length > 0 && poor.reasons.length > 0);

// --- report ---------------------------------------------------------------------------------
if (failures.length) {
  console.error(`\n${failures.length} failed, ${pass} passed\n`);
  for (const f of failures) console.error('FAIL ' + f + '\n');
  process.exit(1);
}
console.log(`${pass} checks passed, no network used`);
