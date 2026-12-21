/**
 * InternPilot — UI, storage, tracker.
 * No framework, no build step. Everything is stored in this browser.
 */
import { checkPosting, computeOdds, searchDuplicates, duplicateSignal } from './verify.js?v=1797503000';
import { SEARCH_ENDPOINT, STATS_ENDPOINT } from './config.js?v=1797269939';
import { EXAMPLE } from './example.js?v=1797416000';

/* ------------------------------------------------------------------ */
/* language                                                            */
/* ------------------------------------------------------------------ */

const STR = {
  en: {
    tabCheck: 'Check', tabTrack: 'Tracker', tabProfile: 'You',
    checkH1: 'Is this posting real?',
    checkSub: 'Paste the posting you got: a link, or the text from WhatsApp or Facebook. We tell you whether anything looks suspicious, what we could check and what we could not.',
    inputPlaceholder: 'Paste the posting link, or the text as it reached you on WhatsApp or Facebook',
    inputHint: 'Got a screenshot? Copy the text out of it and paste that; we cannot read images yet.',
    inputImage: 'That was an image, and we cannot read images yet. Copy the text out of it and paste that instead.',
    exampleToggle: 'See what a result looks like on a sample posting',
    exampleHide: 'Hide the example',
    tryExample: 'Try an example', clear: 'Clear',
    checkBtn: 'Check this posting',
    progStart: 'Checking this posting…',
    progRead: 'Reading the posting…', progDomain: 'Checking the domain…',
    progMail: 'Checking the contact email…', progCompany: 'Looking at the company website…',
    progArchive: 'Checking the archive…',
    progScore: 'Putting it together…',
    verdictHigh: 'This looks like a harvesting ad',
    verdictUnclear: 'Treat this one with care',
    verdictThin: 'We could not check enough of this posting to call it safe',
    verdictThinCompany: 'We could not check who is hiring here',
    verdictUnreadable: 'We could not read enough of this posting to check it',
    verdictLow: 'Nothing suspicious in what we checked',
    verdictUnknown: 'Not enough to go on',
    checkFailed: 'The check could not finish',
    checkFailedBody: 'Something broke on our side while checking this posting, so nothing here was checked. Try another posting, or paste the text of this one instead.',
    techDetail: 'Technical detail',
    highBody: 'A strong signal below says this is not a real job posting. Do not send your CV, your ID, or money.',
    unclearBody: 'Nothing proves it is fake, but at least one thing below does not add up. Verify the employer before you send anything.',
    thinBody: 'Some checks could not run on this one, so silence here means "unknown", not "safe". What did not run is listed below, with what you can check by hand.',
    unreadableBody: 'This is an image, or there is too little text to work with: we found almost nothing to read, so nothing about the ad itself was checked. We cannot read a screenshot. Copy the text of the ad and paste it above, and the email, fee wording and age checks can run.',
    unreadableBodyBlocked: 'We could not read this posting: the page would not open for us. That happens with a screenshot post, and with sites that block automated readers. We cannot read a picture. Copy the text of the ad and paste it above instead, and the email, fee wording and age checks can run.',
    gapsTitle: 'What did not run, and what to do by hand',
    unclearBodyFlag: 'A red flag fired below. Read it before you send anything; the other checks did not all run on this one.',
    lowBody: 'Every check that could run came back clean. That is not a guarantee, only what these checks can see.',
    unknownBody: 'We could not read enough of this posting to say anything useful.',
    counts: '{done} of {total} checks ran',
    checksTitle: 'What we checked',
    oddsTitle: 'Your odds, honestly',
    oddsNeedProfile: 'Optional: the result above stands without it. Your profile only turns the odds line into a number.',
    goProfile: 'Add your profile (optional)',
    oddsIfReal: 'If this posting were real:',
    oddsGood: 'Good fit', oddsPlausible: 'Plausible', oddsStretch: 'A stretch', oddsLongshot: 'Long shot', oddsUnknown: 'Not enough to say',
    saveToTracker: 'Save to tracker', savedToTracker: 'Saved to your tracker',
    checkedAt: 'Checked just now',
    tracker: 'Tracker',
    trackH1: 'Your applications',
    trackSub: 'Every application with its deadline, saved in this browser only. Export it whenever you want — nothing is locked in.',
    addTitle: 'Add an application',
    fRole: 'Role', fCompany: 'Company', fDeadline: 'Deadline', fStatus: 'Status', fLink: 'Link (optional)',
    addBtn: 'Save it',
    stSaved: 'Saved', stApplied: 'Applied', stInterview: 'Interview', stOffer: 'Offer', stRejected: 'Rejected', stGhosted: 'No answer',
    export: 'Export (JSON)', import: 'Import',
    emptyApps: 'No applications yet. Check a posting, then save it here.',
    dueToday: 'Due today', dueTomorrow: 'Due tomorrow', dueIn: '{n} days left', overdue: 'Overdue by {n} days', noDeadline: 'No deadline',
    bannerSoon: '{n} deadline(s) within 3 days.', bannerOver: '{n} passed its deadline.',
    profileH1: 'About you', profileSub: 'This is what the odds line is based on. It never leaves your phone — it is stored in this browser only.',
    pYear: 'Year', pYearPick: '—', y1: '1st year', y2: '2nd year', y3: '3rd year', y4: '4th year', yGrad: 'Graduated',
    pMajor: 'Major', pExp: 'Experience', expNone: 'None yet', exp3: '~3 months', exp6: '~6 months', exp12: '~1 year', exp24: '~2 years', exp36: '3+ years',
    pEnglish: 'English', engBasic: 'Basic', engGood: 'Good', engFluent: 'Fluent',
    pSkills: 'Skills (comma separated)', saveProfile: 'Save', savedMsg: 'Saved',
    privacyNote: 'No account, and no posting text is stored: checks run from your browser to public registries (RDAP, DNS, the Wayback Machine) and, when a page cannot be read directly, to a public text reader. We count visits, checks run and how many browsers come back on another day, using a random number kept in this browser; no IP address, no device details and nothing about the posting is recorded.',
    footNote: 'Built for Egyptian students. No login.',
    chipOk: 'Checked', chipWarn: 'Careful', chipBad: 'Red flag', chipInfo: 'Note', chipUnknown: 'Not checked',
    importBad: 'That file could not be read as an InternPilot export.',
    exampleChip: 'Example',
    exampleNote: 'Example posting, checked {date}, sample profile — not live.',
    exampleCta: 'Check yours',
    exampleFlags: 'Red flags:',
    exampleUnchecked: 'Could not check:',
    exampleSeeFull: 'see all 8 checks',
    exampleHideFull: 'hide the checks',
    searchBtn: 'Search the wording',
    searching: 'Searching…',
    pasteTitle: 'Paste the text of the posting',
    pasteBody: 'We could not read the posting page itself, so only the domain checks ran. If the ad is a screenshot, we cannot read pictures at all. Copy the text of the ad and paste it above: the contact email, the fee wording and the age checks need the text.',
    pasteBtn: 'Paste the text',
    exampleText: `Summer Internship Opportunity — Cairo
We are hiring interns now for a big company. No experience needed.
Salary up to 15000 EGP per month.
To apply send your CV to hr.internships.egypt@gmail.com
Registration fee 100 EGP. Limited seats, apply now on WhatsApp 01012345678`,
  },
  ar: {
    tabCheck: 'افحص', tabTrack: 'متابعة', tabProfile: 'بياناتك',
    checkH1: 'الإعلان ده حقيقي؟',
    checkSub: 'الصق الإعلان اللي وصلك: لينك، أو النص من واتساب أو فيسبوك. هنقولك فيه حاجة مريبة ولا لأ، وإيه اللي قدرنا نفحصه وإيه اللي ما قدرناش.',
    inputPlaceholder: 'الصق لينك الإعلان، أو النص زي ما وصلتك على واتساب أو فيسبوك',
    inputHint: 'وصلتك صورة سكرين شوت؟ انسخ النص منها والصقه؛ إحنا لسه مش بنقرا الصور.',
    inputImage: 'اللي لصقته صورة، وإحنا لسه مش بنقرا الصور. انسخ النص منها والصقه.',
    exampleToggle: 'شوف شكل النتيجة على إعلان نموذجي',
    exampleHide: 'اخفي المثال',
    tryExample: 'جرّب مثال', clear: 'مسح',
    checkBtn: 'افحص الإعلان',
    progStart: 'بنفحص الإعلان…',
    progRead: 'بنقرأ الإعلان…', progDomain: 'بنفحص الدومين…',
    progMail: 'بنفحص إيميل التواصل…', progCompany: 'بنبص على موقع الشركة…',
    progArchive: 'بنبص على الأرشيف…',
    progScore: 'بنجمع النتيجة…',
    verdictHigh: 'ده شكله إعلان بيجمع سير ذاتية',
    verdictUnclear: 'خد بالك من الإعلان ده',
    verdictThin: 'ما قدرناش نفحص من الإعلان ده كفاية عشان نقول إنه آمن',
    verdictThinCompany: 'ما قدرناش نتأكد مين الشركة اللي بتوظف هنا',
    verdictUnreadable: 'ما قدرناش نقرأ من الإعلان ده كفاية عشان نفحصه',
    verdictLow: 'مفيش حاجة مريبة في اللي فحصناه',
    verdictUnknown: 'مش كفاية نحكم',
    checkFailed: 'الفحص ما قدرش يكمل',
    checkFailedBody: 'حصلت مشكلة عندنا وإحنا بنفحص الإعلان ده، فمفيش حاجة اتفحصت. جرّب إعلان تاني، أو الصق نص الإعلان ده بدالها.',
    techDetail: 'تفاصيل تقنية',
    highBody: 'فيه علامة قوية تحت بتقول إن ده مش إعلان وظيفة حقيقي. ما تبعتش السيرة الذاتية ولا البطاقة ولا فلوس.',
    unclearBody: 'مفيش دليل قاطع إنه وهمي، بس فيه حاجة تحت مش مظبوطة. اتأكد من الشركة قبل ما تبعت أي حاجة.',
    thinBody: 'فيه فحوصات ما اتنفذتش على الإعلان ده، فالسكوت هنا معناه "مش عارفين" مش "آمن". اللي ما اتنفذش مكتوب تحت، ومعاه اللي تقدر تتأكد منه بنفسك.',
    unreadableBody: 'ده صورة، أو النص قليل خالص: ملقيناش حاجة نقراها، فمفيش حاجة عن الإعلان نفسه اتفحصت. إحنا مش بنقرأ الصور. انسخ نص الإعلان والصقه فوق، وساعتها فحص الإيميل والرسوم والعمر يشتغل.',
    unreadableBodyBlocked: 'ما قدرناش نقرأ الإعلان: الصفحة مش بتفتح لنا. ده بيحصل مع إعلان صورة، ومع مواقع بتمنع القراءة الآلية. إحنا مش بنقرأ الصور. انسخ نص الإعلان والصقه فوق بدالها، وساعتها فحص الإيميل والرسوم والعمر يشتغل.',
    gapsTitle: 'اللي ما اتنفذش، واللي تعمله بنفسك',
    unclearBodyFlag: 'فيه علامة خطر تحت. اقراها قبل ما تبعت أي حاجة؛ وباقي الفحوصات ما اتنفذتش كلها على الإعلان ده.',
    lowBody: 'كل فحص قدر يشتغل طلع نضيف. ده مش ضمان، ده بس اللي الفحوصات دي بتشوفه.',
    unknownBody: 'ما قدرناش نقرأ من الإعلان حاجة تكفي.',
    counts: '{done} من {total} فحص اتنفذ',
    checksTitle: 'اللي فحصناه',
    oddsTitle: 'فرصك، بصراحة',
    oddsNeedProfile: 'اختياري: النتيجة اللي فوق كاملة من غيره. بياناتك بس بتحوّل سطر الفرص لرقم.',
    goProfile: 'اكتب بياناتك (اختياري)',
    oddsIfReal: 'لو الإعلان ده حقيقي:',
    oddsGood: 'مناسب', oddsPlausible: 'معقول', oddsStretch: 'صعب شوية', oddsLongshot: 'فرصة ضعيفة', oddsUnknown: 'مش كفاية نحكم',
    saveToTracker: 'احفظ في المتابعة', savedToTracker: 'اتحفظ في المتابعة',
    checkedAt: 'اتفحص دلوقتي',
    tracker: 'المتابعة',
    trackH1: 'تقديماتك',
    trackSub: 'كل تقديم ومعاده، محفوظ في المتصفح ده بس. تقدر تصدّره وقت ما تحب — مفيش حاجة مقفولة عليك.',
    addTitle: 'ضيف تقديم',
    fRole: 'الوظيفة', fCompany: 'الشركة', fDeadline: 'آخر موعد', fStatus: 'الحالة', fLink: 'اللينك (اختياري)',
    addBtn: 'احفظ',
    stSaved: 'محفوظ', stApplied: 'قدمت', stInterview: 'انترفيو', stOffer: 'عرض', stRejected: 'مرفوض', stGhosted: 'مفيش رد',
    export: 'تصدير (JSON)', import: 'استيراد',
    emptyApps: 'مفيش تقديمات لسه. افحص إعلان واحفظه هنا.',
    dueToday: 'آخره النهاردة', dueTomorrow: 'آخره بكرة', dueIn: 'فاضل {n} يوم', overdue: 'فات ميعاده بـ {n} يوم', noDeadline: 'مفيش موعد',
    bannerSoon: '{n} موعد خلال ٣ أيام.', bannerOver: '{n} عدّى ميعاده.',
    profileH1: 'عنك', profileSub: 'ده أساس سطر الفرص. البيانات دي ما بتسيبش تليفونك — محفوظة في المتصفح ده بس.',
    pYear: 'السنة', pYearPick: '—', y1: 'أولى', y2: 'تانية', y3: 'تالتة', y4: 'رابعة', yGrad: 'متخرج',
    pMajor: 'التخصص', pExp: 'الخبرة', expNone: 'مفيش', exp3: '~٣ شهور', exp6: '~٦ شهور', exp12: '~سنة', exp24: '~سنتين', exp36: '٣ سنين أو أكتر',
    pEnglish: 'الإنجليزي', engBasic: 'مبتدئ', engGood: 'كويس', engFluent: 'بطلاقة',
    pSkills: 'المهارات (بينهم فاصلة)', saveProfile: 'احفظ', savedMsg: 'اتحفظ',
    privacyNote: 'مفيش حساب، ونص الإعلان مش بيتخزن: الفحص بيتم من متصفحك لسجلات عامة (RDAP و DNS وأرشيف الويب)، ولو الصفحة مش بتتقرأ مباشرة بنستخدم قارئ نصوص عام. بنعدّ الزيارات وعدد الفحوصات وعدد المتصفحات اللي بترجع في يوم تاني، برقم عشوائي محفوظ في المتصفح ده؛ مفيش IP ولا بيانات جهاز ولا أي حاجة عن الإعلان بتتسجل.',
    footNote: 'معمول لطلبة مصر. من غير تسجيل.',
    chipOk: 'اتفحص', chipWarn: 'خد بالك', chipBad: 'علامة خطر', chipInfo: 'ملاحظة', chipUnknown: 'مااتفحصش',
    importBad: 'الملف ده مش تصدير من InternPilot.',
    exampleChip: 'مثال',
    exampleNote: 'إعلان نموذجي، اتفحص {date}، ببيانات تجريبية — مش لايف.',
    exampleCta: 'افحص إعلانك',
    exampleFlags: 'علامات خطر:',
    exampleUnchecked: 'ما اتنفذش:',
    exampleSeeFull: 'شوف الـ٨ فحوصات كلها',
    exampleHideFull: 'اخفي الفحوصات',
    searchBtn: 'ابحث عن الصياغة',
    searching: 'بندور…',
    pasteTitle: 'الصق نص الإعلان',
    pasteBody: 'ما قدرناش نقرأ صفحة الإعلان نفسها، فاتعملت فحوصات الدومين بس. لو الإعلان صورة، إحنا مش بنقرأ الصور خالص. انسخ نص الإعلان والصقه فوق: فحص الإيميل والرسوم والعمر محتاج النص.',
    pasteBtn: 'الصق النص',
    exampleText: `فرصة تدريب صيفي — القاهرة
بنوظف متدربين حالًا لشركة كبيرة. مش مطلوب خبرة.
المرتب لحد ١٥٠٠٠ جنيه في الشهر.
للتقديم ابعت السيرة الذاتية على hr.internships.egypt@gmail.com
رسوم تسجيل ١٠٠ جنيه. أماكن محدودة، قدم حالًا على واتساب 01012345678`,
  },
};

let lang = 'en';
// The example is a line until the visitor asks for it: the first screen is
// for the posting in their hand, not for somebody else's verdict.
let exampleOpen = false;
const t = (k) => (STR[lang] && STR[lang][k]) || STR.en[k] || k;

function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.getElementById('langBtn').textContent = lang === 'ar' ? 'English' : 'العربية';
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    if (STR[lang][k]) el.textContent = STR[lang][k];
  });
  document.querySelectorAll('[data-i18n-ph]').forEach((el) => {
    const k = el.getAttribute('data-i18n-ph');
    if (STR[lang][k]) el.placeholder = STR[lang][k];
  });
  renderApps();
  if (lastResult) renderResult(lastResult, true);
  // The example card is built by hand, so language and open/closed state both
  // go through syncExample().
  syncExample();
}

/* ------------------------------------------------------------------ */
/* storage                                                             */
/* ------------------------------------------------------------------ */

const KEY = { apps: 'ip.v1.apps', profile: 'ip.v1.profile', lang: 'ip.v1.lang', vid: 'ip.v1.vid' };

/** A random id this browser makes for itself, so returning browsers can be
 *  counted without knowing anything about the person. */
function visitorId() {
  let id = load(KEY.vid, null);
  if (typeof id !== 'string' || !/^[a-z0-9]{8,32}$/.test(id)) {
    id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    save(KEY.vid, id);
  }
  return id;
}

/** ?notrack on the URL keeps our own testing out of the counters. */
const NOTRACK = /[?&]notrack\b/.test(location.search);

function count(kind) {
  if (!STATS_ENDPOINT || NOTRACK) return;
  try {
    fetch(STATS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ t: kind, vid: visitorId() }),
      keepalive: true,
    }).catch(() => {});
  } catch { /* counting never blocks the app */ }
}

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
}

let apps = load(KEY.apps, []);
let profile = load(KEY.profile, null);
let lastResult = null;

/* ------------------------------------------------------------------ */
/* views                                                               */
/* ------------------------------------------------------------------ */

function showView(name) {
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== 'view-' + name; });
  document.querySelectorAll('.tab').forEach((b) => {
    const on = b.dataset.view === name;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  if (name === 'track') renderApps();
}

document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => showView(b.dataset.view)));

/* ------------------------------------------------------------------ */
/* check flow                                                          */
/* ------------------------------------------------------------------ */

// The wait shows what is being checked while it is checked: verify.js calls
// setStage() when a check actually starts, so a skipped check never appears.
function startProgress() {
  const box = document.getElementById('progress');
  const label = document.getElementById('progressText');
  box.hidden = false;
  label.textContent = t('progStart');
  return {
    setStage: (key) => { if (key && STR[lang][key]) label.textContent = t(key); },
    stop: () => { box.hidden = true; },
  };
}

async function runCheck() {
  const raw = document.getElementById('input').value.trim();
  if (!raw) { document.getElementById('input').focus(); return; }

  const btn = document.getElementById('checkBtn');
  btn.disabled = true;
  document.getElementById('result').hidden = true;
  const prog = startProgress();
  // The example line goes away for the duration of the check, so the progress
  // and then the result sit directly under the button.
  const exampleWrap = document.getElementById('exampleWrap');
  if (exampleWrap) exampleWrap.hidden = true;

  try {
    const isUrl = /^https?:\/\/\S+$/i.test(raw);
    const result = await checkPosting({
      url: isUrl ? raw : '',
      text: isUrl ? '' : raw,
      profile,
      searchEndpoint: SEARCH_ENDPOINT,
      onStage: prog.setStage,
    });
    lastResult = result;
    exampleOpen = false;
    const wrap = document.getElementById('exampleWrap');
    if (wrap) wrap.hidden = true;
    syncExample();
    count('check');
    renderResult(result);
    count('result');
    // On a phone the result lands below the fold, so bring it up: the student
    // just pressed the button and should see the verdict. scroll-margin-top on
    // #result keeps the headline clear of the sticky tab bar.
    const resBox = document.getElementById('result');
    if (resBox.getBoundingClientRect().top > window.innerHeight - 120) {
      resBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  } catch (err) {
    // A check that throws is not a check that ran: count it separately so a
    // break never looks like a success in the counters.
    count('checkfail');
    lastResult = null;
    const box = document.getElementById('result');
    box.hidden = false;
    box.innerHTML = '';
    const card = el('div', 'verdict unknown');
    const detail = String(err && err.message ? err.message : err);
    card.appendChild(el('div', 'tag', t('verdictUnknown')));
    card.appendChild(el('h2', '', t('checkFailed')));
    card.appendChild(el('p', '', t('checkFailedBody')));
    // The technical detail is kept for us, not shown as the answer: a student
    // reading a stack-trace message has been told nothing. Folded away here,
    // and in the console too.
    const tech = document.createElement('details');
    tech.className = 'tech';
    const summary = document.createElement('summary');
    summary.textContent = t('techDetail');
    tech.appendChild(summary);
    tech.appendChild(document.createTextNode(detail));
    card.appendChild(tech);
    console.error('InternPilot check failed:', detail);
    box.appendChild(card);
  } finally {
    prog.stop();
    btn.disabled = false;
  }
}

// The three funnel steps are counted where they happen, so drop-off is
// measured rather than guessed: reaching the input, pressing check, being
// shown a result. Each step counts once per browser in the stats worker.
let inputReached = false;
document.getElementById('input').addEventListener('focus', () => {
  if (inputReached) return;
  inputReached = true;
  count('focus');
});

document.getElementById('checkBtn').addEventListener('click', () => {
  count('click');
  runCheck();
});
// Opening the worked example is its own event: a visitor who arrived with
// nothing to paste got the product to show them a verdict. It is counted as
// `example`, never as a check or a result, so a sample can never make the
// funnel read like somebody ran a real one.
let exampleCounted = false;
document.getElementById('exampleToggle').addEventListener('click', () => {
  exampleOpen = !exampleOpen;
  syncExample();
  if (exampleOpen) {
    if (!exampleCounted) { exampleCounted = true; count('example'); }
    const card = document.getElementById('exampleCard');
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
});

// A pasted screenshot cannot be read yet. Say so instead of silently dropping
// the paste, which is what a student holding a WhatsApp image will try first.
document.getElementById('input').addEventListener('paste', (e) => {
  const items = (e.clipboardData && e.clipboardData.items) || [];
  const hasImage = Array.from(items).some((it) => it.type && it.type.indexOf('image/') === 0);
  if (!hasImage) return;
  e.preventDefault();
  const hint = document.getElementById('inputHint');
  if (hint) hint.textContent = t('inputImage');
});
document.getElementById('input').addEventListener('input', () => {
  const hint = document.getElementById('inputHint');
  if (hint && hint.textContent !== t('inputHint')) hint.textContent = t('inputHint');
});
document.getElementById('clearBtn').addEventListener('click', () => {
  document.getElementById('input').value = '';
  document.getElementById('result').hidden = true;
  lastResult = null;
  exampleOpen = false;
  const wrap = document.getElementById('exampleWrap');
  if (wrap) wrap.hidden = false;
  syncExample();
});

/* ------------------------------------------------------------------ */
/* result rendering                                                    */
/* ------------------------------------------------------------------ */

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

const pick = (obj) => (obj && (obj[lang] || obj.en)) || '';

function syncExample() {
  const toggle = document.getElementById('exampleToggle');
  const card = document.getElementById('exampleCard');
  if (!toggle || !card) return;
  toggle.textContent = t(exampleOpen ? 'exampleHide' : 'exampleToggle');
  toggle.setAttribute('aria-expanded', exampleOpen ? 'true' : 'false');
  if (exampleOpen) renderExample();
  else { card.hidden = true; card.innerHTML = ''; }
}

function renderExample() {
  const box = document.getElementById('exampleCard');
  if (!box) return;
  const r = EXAMPLE.result;
  box.innerHTML = '';
  box.hidden = false;

  const top = el('div', 'example-top');
  top.appendChild(el('span', 'example-chip', t('exampleChip')));
  const d = new Date(EXAMPLE.checkedAt + 'T00:00:00');
  const niceDate = isNaN(d) ? EXAMPLE.checkedAt : d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  top.appendChild(el('span', 'example-note', t('exampleNote').replace('{date}', niceDate)));
  box.appendChild(top);

  const verdictKey = { high: 'verdictHigh', unclear: 'verdictUnclear', thin: 'verdictThin', low: 'verdictLow', unreadable: 'verdictUnreadable', unknown: 'verdictUnknown' }[r.verdict];
  box.appendChild(el('h2', 'example-verdict', t(verdictKey)));

  const bad = r.signals.filter((s) => s.status === 'bad');
  // Everything the checks could not do, said out loud: the stored gaps first,
  // then any row left unknown. A row that reads as a Note can still be a check
  // that never ran (an employer we could not identify, a site we could not
  // load), and leaving it off this line would let the card over-claim.
  const unchecked = [];
  const seenGap = new Set();
  for (const g of (r.gaps || [])) {
    const name = pick(g.label);
    if (name && !seenGap.has(name)) { seenGap.add(name); unchecked.push(name); }
  }
  for (const s of r.signals.filter((x) => x.status === 'unknown' || x.ran === false)) {
    const name = pick(s.label);
    if (name && !seenGap.has(name)) { seenGap.add(name); unchecked.push(name); }
  }
  if (bad.length) {
    const line = el('p', 'example-flags');
    line.appendChild(el('strong', '', t('exampleFlags') + ' '));
    line.appendChild(document.createTextNode(bad.map((s) => pick(s.label)).join(' · ')));
    box.appendChild(line);
  }
  if (unchecked.length) {
    const line = el('p', 'example-unchecked');
    line.appendChild(el('strong', '', t('exampleUnchecked') + ' '));
    line.appendChild(document.createTextNode(unchecked.join(' · ')));
    box.appendChild(line);
  }
  if (r.odds) {
    const levelKey = { good: 'oddsGood', plausible: 'oddsPlausible', stretch: 'oddsStretch', longshot: 'oddsLongshot', unknown: 'oddsUnknown' }[r.odds.level];
    const line = el('p', 'example-odds');
    line.appendChild(el('strong', '', t('oddsTitle') + ' '));
    line.appendChild(el('span', 'level ' + r.odds.level, t(levelKey)));
    if (r.odds.reasons && r.odds.reasons.length) {
      const reason = pick(r.odds.reasons[0]);
      line.appendChild(document.createTextNode(' — ' + (reason.length > 62 ? reason.slice(0, 60) + '…' : reason)));
    }
    box.appendChild(line);
  }

  const actions = el('div', 'example-actions');
  const cta = el('button', 'primary small', t('exampleCta'));
  cta.type = 'button';
  cta.addEventListener('click', () => {
    const ta = document.getElementById('input');
    ta.focus();
    ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  actions.appendChild(cta);

  const more = el('button', 'link', t('exampleSeeFull'));
  more.type = 'button';
  more.addEventListener('click', () => {
    const detail = box.querySelector('.example-detail');
    if (!detail) return;
    detail.hidden = !detail.hidden;
    more.textContent = detail.hidden ? t('exampleSeeFull') : t('exampleHideFull');
  });
  actions.appendChild(more);
  box.appendChild(actions);

  const detail = el('div', 'example-detail');
  detail.hidden = true;
  const ul = el('ul', 'example-signals');
  const chipKey = { ok: 'chipOk', warn: 'chipWarn', bad: 'chipBad', info: 'chipInfo', unknown: 'chipUnknown' };
  r.signals.forEach((s) => {
    const li = el('li');
    li.appendChild(el('span', 'chip ' + s.status, t(chipKey[s.status])));
    const body = el('div', 'example-signal-body');
    body.appendChild(el('span', 'example-signal-label', pick(s.label) + ': '));
    body.appendChild(el('span', 'example-signal-detail', pick(s.detail)));
    li.appendChild(body);
    ul.appendChild(li);
  });
  detail.appendChild(ul);
  box.appendChild(detail);
}

function renderResult(r, keepScroll) {
  const box = document.getElementById('result');
  const y = window.scrollY;
  box.innerHTML = '';
  box.hidden = false;

  /* verdict */
  const verdictMap = {
    high: ['verdictHigh', 'highBody', 'bad'],
    unclear: ['verdictUnclear', 'unclearBody', 'warn'],
    thin: ['verdictThin', 'thinBody', 'info'],
    unreadable: ['verdictUnreadable', 'unreadableBody', 'unknown'],
    low: ['verdictLow', 'lowBody', 'ok'],
    unknown: ['verdictUnknown', 'unknownBody', 'unknown'],
  };
  let [headKey, bodyKey] = verdictMap[r.verdict] || verdictMap.unknown;
  // A "could not check enough" headline that names the one missing check is
  // harder to misread as a pass than a generic one.
  const soleGap = (r.gaps && r.gaps.length === 1) ? r.gaps[0].id : '';
  if (r.verdict === 'thin' && soleGap === 'company_site') headKey = 'verdictThinCompany';
  const firedBad = r.signals.some((s) => s.status === 'bad');
  const v = el('div', 'verdict ' + r.verdict);
  v.appendChild(el('div', 'tag', t('checkedAt')));
  v.appendChild(el('h2', '', t(headKey)));
  const unreadableKey = r.read && !r.read.page && r.read.error ? 'unreadableBodyBlocked' : 'unreadableBody';
  const shownBody = r.verdict === 'unclear' && firedBad ? 'unclearBodyFlag'
    : (r.verdict === 'unreadable' ? unreadableKey : bodyKey);
  v.appendChild(el('p', '', t(shownBody)));
  const counts = el('div', 'counts', t('counts').replace('{done}', r.checked.done).replace('{total}', r.checked.total));
  v.appendChild(counts);

  /* the checks that did not run, with what to do by hand */
  if (r.gaps && r.gaps.length) {
    const g = el('div', 'gaps');
    g.appendChild(el('div', 'counts', t('gapsTitle')));
    const gul = el('ul', 'gap-list');
    r.gaps.forEach((gap) => {
      const li = el('li');
      li.appendChild(el('strong', '', pick(gap.label)));
      li.appendChild(document.createTextNode(': ' + (gap.byHand ? pick(gap.byHand) : '')));
      gul.appendChild(li);
    });
    g.appendChild(gul);
    v.appendChild(g);
  }

  const p = r.posting;
  if (p.title || p.company || p.host) {
    const line = [p.title, p.company, p.host].filter(Boolean).join(' · ');
    v.appendChild(el('div', 'counts', line));
  }
  box.appendChild(v);

  /* the page could not be read: ask for the text */
  if (!r.read.page && (r.posting.url || r.posting.host)) {
    const prompt = el('div', 'card prompt');
    prompt.appendChild(el('h2', 'card-title', t('pasteTitle')));
    prompt.appendChild(el('p', 'signal-detail', t('pasteBody')));
    const b = el('button', 'ghost small', t('pasteBtn'));
    b.type = 'button';
    b.addEventListener('click', () => {
      const ta = document.getElementById('input');
      ta.focus();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    prompt.appendChild(b);
    box.appendChild(prompt);
  }

  /* odds */
  if (r.odds) {
    const o = el('div', 'odds');
    o.appendChild(el('div', 'tag', t('oddsTitle')));
    if (r.verdict === 'high') o.appendChild(el('div', 'odds-caveat', t('oddsIfReal')));
    const levelKey = { good: 'oddsGood', plausible: 'oddsPlausible', stretch: 'oddsStretch', longshot: 'oddsLongshot', unknown: 'oddsUnknown' }[r.odds.level] || 'oddsUnknown';
    o.appendChild(el('div', 'level ' + r.odds.level, t(levelKey)));
    if (r.odds.reasons.length) {
      const ul = el('ul');
      r.odds.reasons.forEach((reason) => ul.appendChild(el('li', '', pick(reason))));
      o.appendChild(ul);
    }
    box.appendChild(o);
  } else {
    const o = el('div', 'odds');
    o.appendChild(el('div', 'tag', t('oddsTitle')));
    o.appendChild(el('p', '', t('oddsNeedProfile')));
    const b = el('button', 'ghost small', t('goProfile'));
    b.type = 'button';
    b.addEventListener('click', () => showView('profile'));
    o.appendChild(b);
    box.appendChild(o);
  }

  /* signals */
  const card = el('div', 'card');
  card.appendChild(el('h2', 'card-title', t('checksTitle')));
  const ul = el('ul', 'signals');
  const chipKey = { ok: 'chipOk', warn: 'chipWarn', bad: 'chipBad', info: 'chipInfo', unknown: 'chipUnknown' };
  r.signals.forEach((s) => {
    const li = el('li', 'signal');
    const head = el('div', 'signal-head');
    head.appendChild(el('span', 'chip ' + s.status, t(chipKey[s.status] || 'chipInfo')));
    const body = el('div');
    body.appendChild(el('div', 'signal-label', pick(s.label)));
    body.appendChild(el('div', 'signal-detail', pick(s.detail)));
    head.appendChild(body);
    li.appendChild(head);
    ul.appendChild(li);
  });
  card.appendChild(ul);

  const dupSignal = r.signals.find((s) => s.id === 'duplicates');
  if (r.canSearch && dupSignal && dupSignal.evidence && dupSignal.evidence.pending) {
    const searchBtn = el('button', 'ghost small', t('searchBtn'));
    searchBtn.type = 'button';
    searchBtn.style.marginTop = '10px';
    searchBtn.addEventListener('click', async () => {
      searchBtn.disabled = true;
      searchBtn.textContent = t('searching');
      const dup = await searchDuplicates(r.searchText || '', SEARCH_ENDPOINT, [r.posting.host]);
      const sig = duplicateSignal(dup);
      dupSignal.status = sig.status;
      dupSignal.detail = sig.detail;
      dupSignal.evidence = { domains: dup.domains, unverified: dup.unverified };
      renderResult(r, true);
    });
    card.appendChild(searchBtn);
  }

  box.appendChild(card);

  /* actions */
  const actions = el('div', 'row between');
  const saveBtn = el('button', 'primary', t('saveToTracker'));
  saveBtn.type = 'button';
  saveBtn.addEventListener('click', () => {
    addApp({
      role: r.posting.title || '',
      company: r.posting.company || '',
      link: r.posting.url || '',
      deadline: r.posting.deadline || '',
      status: 'saved',
      note: 'risk:' + r.verdict,
    });
    saveBtn.textContent = t('savedToTracker');
    saveBtn.disabled = true;
    showView('track');
  });
  actions.appendChild(saveBtn);
  box.appendChild(actions);

  if (keepScroll) window.scrollTo(0, y);
}

/* ------------------------------------------------------------------ */
/* tracker                                                             */
/* ------------------------------------------------------------------ */

const STATUSES = ['saved', 'applied', 'interview', 'offer', 'rejected', 'ghosted'];
const statusLabel = (s) => t('st' + s.charAt(0).toUpperCase() + s.slice(1));

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(dateStr + 'T00:00:00');
  if (isNaN(d)) return null;
  return Math.round((d - today) / 86400000);
}

function dueText(days) {
  if (days === null) return { text: t('noDeadline'), cls: '' };
  if (days < 0) return { text: t('overdue').replace('{n}', Math.abs(days)), cls: 'over' };
  if (days === 0) return { text: t('dueToday'), cls: 'soon' };
  if (days === 1) return { text: t('dueTomorrow'), cls: 'soon' };
  return { text: t('dueIn').replace('{n}', days), cls: days <= 3 ? 'soon' : '' };
}

function addApp(data) {
  apps.push({
    id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    role: data.role || '',
    company: data.company || '',
    link: data.link || '',
    deadline: data.deadline || '',
    status: STATUSES.includes(data.status) ? data.status : 'saved',
    note: data.note || '',
    added: new Date().toISOString(),
  });
  save(KEY.apps, apps);
  renderApps();
}

function renderApps() {
  const list = document.getElementById('appList');
  const count = document.getElementById('trackCount');
  if (count) {
    count.textContent = String(apps.length);
    count.hidden = apps.length === 0;
  }
  if (!list) return;

  list.innerHTML = '';
  const sorted = [...apps].sort((a, b) => {
    const da = a.deadline ? new Date(a.deadline).getTime() : Infinity;
    const db = b.deadline ? new Date(b.deadline).getTime() : Infinity;
    return da - db;
  });

  if (!sorted.length) {
    list.appendChild(el('div', 'empty', t('emptyApps')));
  }

  sorted.forEach((app) => {
    const days = daysUntil(app.deadline);
    const due = dueText(days);
    const card = el('div', 'app' + (due.cls === 'over' ? ' over' : due.cls === 'soon' ? ' soon' : ''));
    const top = el('div', 'app-top');

    const left = el('div');
    left.appendChild(el('div', 'app-role', app.role || '—'));
    if (app.company) left.appendChild(el('div', 'app-company', app.company));
    top.appendChild(left);

    const actions = el('div', 'app-actions');
    const sel = el('select', 'status-select');
    STATUSES.forEach((s) => {
      const opt = document.createElement('option');
      opt.value = s;
      opt.textContent = statusLabel(s);
      if (s === app.status) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', () => {
      app.status = sel.value;
      save(KEY.apps, apps);
      renderApps();
    });
    actions.appendChild(sel);

    const del = el('button', 'icon-btn', '×');
    del.type = 'button';
    del.setAttribute('aria-label', 'Delete');
    del.addEventListener('click', () => {
      apps = apps.filter((x) => x.id !== app.id);
      save(KEY.apps, apps);
      renderApps();
    });
    actions.appendChild(del);
    top.appendChild(actions);
    card.appendChild(top);

    const meta = el('div', 'app-meta');
    const dueSpan = el('span', 'due ' + due.cls, due.text);
    meta.appendChild(dueSpan);
    if (app.deadline) meta.appendChild(el('span', '', app.deadline));
    if (app.link) {
      const a = document.createElement('a');
      a.href = app.link;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'link';
      a.textContent = 'link';
      meta.appendChild(a);
    }
    card.appendChild(meta);
    list.appendChild(card);
  });

  /* deadline banner */
  const banner = document.getElementById('deadlineBanner');
  if (!banner) return;
  const open = apps.filter((a) => ['saved', 'applied', 'interview'].includes(a.status));
  const soon = open.filter((a) => { const d = daysUntil(a.deadline); return d !== null && d >= 0 && d <= 3; });
  const over = open.filter((a) => { const d = daysUntil(a.deadline); return d !== null && d < 0; });
  if (soon.length || over.length) {
    banner.hidden = false;
    banner.innerHTML = '';
    if (soon.length) banner.appendChild(el('div', '', t('bannerSoon').replace('{n}', soon.length)));
    if (over.length) banner.appendChild(el('div', '', t('bannerOver').replace('{n}', over.length)));
  } else {
    banner.hidden = true;
  }
}

document.getElementById('appForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const role = document.getElementById('fRole').value.trim();
  if (!role) return;
  addApp({
    role,
    company: document.getElementById('fCompany').value.trim(),
    deadline: document.getElementById('fDeadline').value,
    status: document.getElementById('fStatus').value,
    link: document.getElementById('fLink').value.trim(),
  });
  e.target.reset();
  document.getElementById('fRole').focus();
});

document.getElementById('exportBtn').addEventListener('click', () => {
  const payload = { app: 'internpilot', version: 1, exported: new Date().toISOString(), profile, applications: apps };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'internpilot-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
});

document.getElementById('importInput').addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      const incoming = Array.isArray(data) ? data : (data.applications || []);
      if (!Array.isArray(incoming)) throw new Error('bad');
      const ids = new Set(apps.map((a) => a.id));
      incoming.forEach((a) => {
        if (!a || !a.id || ids.has(a.id)) return;
        apps.push(a);
        ids.add(a.id);
      });
      if (data && data.profile && !profile) profile = data.profile;
      save(KEY.apps, apps);
      save(KEY.profile, profile);
      renderApps();
      fillProfileForm();
    } catch {
      alert(t('importBad'));
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

/* ------------------------------------------------------------------ */
/* profile                                                             */
/* ------------------------------------------------------------------ */

function fillProfileForm() {
  const p = profile || {};
  document.getElementById('pYear').value = p.year || '';
  document.getElementById('pMajor').value = p.major || '';
  document.getElementById('pExp').value = String(p.experienceMonths || 0);
  document.getElementById('pEnglish').value = p.english || 'good';
  document.getElementById('pSkills').value = (p.skills || []).join(', ');
}

document.getElementById('profileForm').addEventListener('submit', (e) => {
  e.preventDefault();
  profile = {
    year: document.getElementById('pYear').value,
    major: document.getElementById('pMajor').value.trim(),
    experienceMonths: Number(document.getElementById('pExp').value) || 0,
    english: document.getElementById('pEnglish').value,
    skills: document.getElementById('pSkills').value
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  };
  save(KEY.profile, profile);
  const saved = document.getElementById('profileSaved');
  saved.hidden = false;
  setTimeout(() => { saved.hidden = true; }, 1800);
  if (lastResult) {
    lastResult = { ...lastResult, odds: computeOdds(lastResult.posting, profile) };
    renderResult(lastResult);
  }
});

/* ------------------------------------------------------------------ */
/* boot                                                                */
/* ------------------------------------------------------------------ */

document.getElementById('langBtn').addEventListener('click', () => {
  lang = lang === 'ar' ? 'en' : 'ar';
  save(KEY.lang, lang);
  applyLang();
});

// Arabic is the default for this audience; English is one tap away and the
// choice is remembered.
lang = load(KEY.lang, 'ar') === 'en' ? 'en' : 'ar';
count('load');
fillProfileForm();
renderApps();
applyLang();
syncExample();

