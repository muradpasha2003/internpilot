/**
 * InternPilot — posting verification engine (v1)
 *
 * Everything here runs in the student's own browser. No accounts, no server,
 * no third-party API keys. Sources it reads:
 *   - RDAP (rdap.org) for domain registration dates
 *   - DNS-over-HTTPS (dns.google) for mail records
 *   - the posting page itself (direct fetch, then a public reader as fallback)
 *   - the Wayback Machine for a first-seen date
 *
 * Rule of the product: when a check cannot be done, say so. Never guess.
 */

const L = (en, ar) => ({ en, ar });

export const FREE_MAIL = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'hotmail.com', 'outlook.com',
  'live.com', 'msn.com', 'icloud.com', 'me.com', 'mac.com', 'proton.me',
  'protonmail.com', 'pm.me', 'aol.com', 'gmx.com', 'gmx.net', 'mail.com',
  'yandex.com', 'yandex.ru', 'zoho.com', 'tuta.com', 'tutanota.com',
  'windowslive.com', 'outlook.sa', 'mail.ru', 'inbox.com', 'fastmail.com',
]);

export function isFreeMail(domain) {
  if (!domain) return false;
  const d = domain.toLowerCase().replace(/^www\./, '');
  if (FREE_MAIL.has(d)) return true;
  return /^(yahoo|hotmail|outlook|live|gmx|yandex|proton)\./.test(d);
}

/** Job boards we recognise. `trust` is how much a posting there reassures us. */
export const BOARDS = {
  'wuzzuf.net': { name: 'Wuzzuf', trust: 'high' },
  'bayt.com': { name: 'Bayt', trust: 'high' },
  'linkedin.com': { name: 'LinkedIn', trust: 'high' },
  'indeed.com': { name: 'Indeed', trust: 'high' },
  'tanqeeb.com': { name: 'Tanqeeb', trust: 'medium' },
  'jobzella.com': { name: 'Jobzella', trust: 'medium' },
  'forasna.com': { name: 'Forasna', trust: 'medium' },
  'glassdoor.com': { name: 'Glassdoor', trust: 'high' },
  'akhtaboot.com': { name: 'Akhtaboot', trust: 'medium' },
  'olx.com.eg': { name: 'OLX', trust: 'low' },
  'dubizzle.com.eg': { name: 'Dubizzle', trust: 'low' },
  'facebook.com': { name: 'Facebook', trust: 'low' },
  't.me': { name: 'Telegram', trust: 'low' },
  'telegram.me': { name: 'Telegram', trust: 'low' },
};

const SKILL_WORDS = [
  'python', 'javascript', 'typescript', 'react', 'angular', 'vue', 'node.js', 'node',
  'express', 'sql', 'mysql', 'postgresql', 'mongodb', 'excel', 'power bi', 'tableau',
  'java', 'c++', 'c#', 'php', 'laravel', 'django', 'flask', 'fastapi', 'html', 'css',
  'machine learning', 'deep learning', 'nlp', 'data analysis', 'data science',
  'pandas', 'numpy', 'tensorflow', 'pytorch', 'scikit-learn', 'opencv', 'docker',
  'kubernetes', 'aws', 'azure', 'gcp', 'git', 'linux', 'figma', 'photoshop', 'canva',
  'seo', 'digital marketing', 'content writing', 'copywriting', 'sales', 'accounting',
  'bookkeeping', 'human resources', 'recruitment', 'customer service', 'communication',
  'autocad', 'matlab', 'embedded', 'arduino', 'esp32', 'mqtt', 'iot', 'cybersecurity',
  'networking', 'english', 'arabic', 'french', 'german', 'illustrator',
  'premiere', 'after effects', 'sap', 'erp', 'crm', 'salesforce', 'odoo', 'flutter',
  'dart', 'kotlin', 'swift', 'unity', 'blender', 'solidworks', 'revit', 'gis',
];

const SENIORITY = [
  { re: /\b(?:fresh\s*grad|fresh\s*graduate|entry\s*level|intern(?:ship)?|trainee|junior)\b/i, level: 'entry' },
  { re: /\b(?:senior|sr\.?|lead|principal|head of|manager)\b/i, level: 'senior' },
];

/* ------------------------------------------------------------------ */
/* small helpers                                                       */
/* ------------------------------------------------------------------ */

const norm = (s) => (s || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').trim();

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)),
  ]);
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function registrableDomain(host) {
  if (!host) return '';
  const parts = host.split('.');
  if (parts.length <= 2) return host;
  const twoLevel = ['co', 'com', 'net', 'org', 'gov', 'edu', 'ac', 'or', 'ne'];
  if (parts.length >= 3 && twoLevel.includes(parts[parts.length - 2])) {
    return parts.slice(-3).join('.');
  }
  return parts.slice(-2).join('.');
}

export function findUrls(text) {
  const out = [];
  const re = /https?:\/\/[^\s<>"'()]+/gi;
  let m;
  while ((m = re.exec(text || ''))) out.push(m[0].replace(/[.,;:]+$/, ''));
  return out;
}

export function findEmails(text) {
  const re = /[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g;
  const out = [];
  let m;
  while ((m = re.exec(text || ''))) {
    const e = m[0].toLowerCase();
    if (!out.includes(e) && !/\.(png|jpg|jpeg|gif|webp)$/.test(e)) out.push(e);
  }
  return out;
}

/** Addresses that are template placeholders, not a real employer contact. */
const PLACEHOLDER_MAIL = /^(?:yourname|your\.name|hr|careers|jobs|info|contact|name|email)@(?:company|yourcompany|example|domain)\.(?:com|net|org)$/i;

/**
 * Emails a page actually publishes: mailto links first, then plain addresses,
 * minus template placeholders and image filenames.
 */
export function findEmailsInHtml(html) {
  const out = [];
  const push = (raw) => {
    let e = String(raw || '').toLowerCase().trim().replace(/^mailto:/, '').split('?')[0];
    try { e = decodeURIComponent(e); } catch { /* keep as-is */ }
    if (!/^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/.test(e)) return;
    if (PLACEHOLDER_MAIL.test(e)) return;
    if (/\.(png|jpe?g|gif|webp|svg)$/.test(e)) return;
    if (/^(no-?reply|donotreply)@/.test(e)) return;
    if (!out.includes(e)) out.push(e);
  };
  for (const m of String(html || '').matchAll(/mailto:([^"'<>\s]+)/gi)) push(m[1]);
  for (const m of String(html || '').matchAll(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g)) push(m[0]);
  return out;
}

export function findPhones(text) {
  const re = /(?:\+?20|0)\s?1[0125]\d{8}\b/g;
  return [...new Set((text || '').match(re) || [])].map((p) => p.replace(/\s/g, ''));
}

/* ------------------------------------------------------------------ */
/* network sources                                                     */
/* ------------------------------------------------------------------ */

export async function rdapLookup(domain, timeoutMs = 12000) {
  const out = { domain, ok: false, registered: null, created: null, expires: null, registrar: null, error: null };
  if (!domain) { out.error = 'no domain'; return out; }
  const endpoints = [];
  const tld = domain.split('.').pop();
  if (tld === 'com' || tld === 'net') endpoints.push(`https://rdap.verisign.com/${tld}/v1/domain/${domain}`);
  if (tld === 'org') endpoints.push(`https://rdap.publicinterestregistry.org/rdap/domain/${domain}`);
  endpoints.push('https://rdap.org/domain/' + encodeURIComponent(domain));
  try {
    let r = null;
    let lastStatus = 0;
    for (const ep of endpoints) {
      try {
        const rr = await withTimeout(fetch(ep, { headers: { Accept: 'application/rdap+json' } }), timeoutMs);
        lastStatus = rr.status;
        if (rr.ok || rr.status === 404) { r = rr; break; }
      } catch { /* try the next endpoint */ }
    }
    if (!r) { out.error = 'RDAP answered ' + (lastStatus || 'no response'); return out; }
    // A 404 from RDAP means this registry publishes no record we can read. It
    // does NOT mean the domain is unregistered: .me, .io, .sa and many others
    // answer 404 for domains that exist. Only DNS can say a domain is absent.
    if (r.status === 404) { out.error = 'no RDAP record for this domain'; return out; }
    if (!r.ok) { out.error = 'RDAP answered ' + r.status; return out; }
    const j = await r.json();
    out.ok = true;
    out.registered = true;
    const events = j.events || [];
    const get = (names) => {
      for (const e of events) {
        const act = (e.eventAction || e.action || '').toLowerCase();
        if (names.includes(act) && (e.eventDate || e.date)) return e.eventDate || e.date;
      }
      return null;
    };
    out.created = get(['registration']);
    out.expires = get(['expiration']);
    const ents = j.entities || [];
    const reg = ents.find((e) => (e.roles || []).includes('registrar'));
    if (reg) out.registrar = (reg.vcardArray?.[1] || []).find((v) => v[0] === 'fn')?.[3] || reg.handle || null;
    return out;
  } catch (e) {
    out.error = e.message || 'RDAP failed';
    return out;
  }
}

export async function dnsLookup(domain, type = 'MX', timeoutMs = 10000) {
  const out = { domain, type, records: [], error: null };
  if (!domain) { out.error = 'no domain'; return out; }
  try {
    const r = await withTimeout(
      fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${type}`),
      timeoutMs,
    );
    if (!r.ok) { out.error = 'DNS answered ' + r.status; return out; }
    const j = await r.json();
    if (j.Status !== 0) {
      out.status = j.Status;
      out.error = j.Status === 3 ? 'domain does not exist' : 'DNS status ' + j.Status;
      return out;
    }
    out.records = (j.Answer || []).map((x) => x.data);
    return out;
  } catch (e) {
    out.error = e.message || 'DNS failed';
    return out;
  }
}

const BLOCK_MARKERS = [
  'just a moment', 'performing security verification', 'enable javascript and cookies',
  'attention required', 'access denied', 'are you a robot', 'verify you are human',
  'cf-browser-verification',
  // A public reader that is itself blocked still answers 200 with the block
  // page inside it, so the block page has to be recognised by its own words.
  'blocked by network security', "you've been blocked", 'you\u2019ve been blocked',
  'returned error 403', 'returned error 401', 'returned error 429',
  'to continue, log in',
];

function looksBlocked(text) {
  const t = (text || '').toLowerCase().slice(0, 4000);
  return BLOCK_MARKERS.some((m) => t.includes(m));
}

function htmlToText(html) {
  return norm(
    (html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&quot;/g, '"'),
  );
}

function pageTitle(html) {
  const m = /<title[^>]*>([\s\S]{0,300}?)<\/title>/i.exec(html || '');
  const t = m ? htmlToText(m[1]) : '';
  if (t) return t;
  const og = /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']{1,120})["']/i.exec(html || '');
  return og ? og[1].trim() : '';
}

/* Domains that are never the employer's own site. */
const NOT_EMPLOYER_SITE = /(^|\.)(linkedin|facebook|fb|twitter|x|instagram|youtube|tiktok|telegram|whatsapp|wa|apple|google|play|gstatic|googleapis|cloudflare|cloudflareinsights|w3|schema|bit\.ly|linktr|t\.me|wuzzuf|wuzzuf-data|bayt|indeed|tanqeeb|jobzella|forasna|akhtaboot|glassdoor|olx|dubizzle|facebookmail|mailchi|forms\.gle|docs\.google|drive\.google)\./i;

/**
 * A job board's own company page often lists the employer's website. Read that
 * page and return the domain that looks like this company's own site, or ''.
 * A candidate is only accepted when its domain carries the company name, so a
 * partner or advertising link on the page is never mistaken for the employer.
 */
export async function companySiteFromProfile(profileUrl, boardDomain, companyName) {
  const out = { domain: '', profileUrl: profileUrl || '', error: null };
  if (!profileUrl || !companyName) return out;
  const page = await readPostingPage(profileUrl, 15000);
  if (!page.ok || !page.html) { out.error = page.error || 'company page not read'; return out; }
  const key = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const target = key(companyName);
  if (!target) return out;
  const hosts = new Set();
  for (const m of page.html.matchAll(/https?:\/\/([A-Za-z0-9.\-]+\.[A-Za-z]{2,})/g)) {
    hosts.add(m[1].toLowerCase().replace(/^www\./, ''));
  }
  const ok = [...hosts].filter((h) => {
    if (!h || (boardDomain && (h === boardDomain || h.endsWith('.' + boardDomain)))) return false;
    if (NOT_EMPLOYER_SITE.test(h + '.')) return false;
    const flat = key(h);
    return flat.includes(target) || (flat.length >= 4 && target.includes(flat.split('.')[0]));
  });
  ok.sort((a, b) => a.length - b.length);
  out.domain = ok[0] || '';
  return out;
}

export function parseJobPostingLd(html) {
  const out = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html || ''))) {
    try {
      const j = JSON.parse(m[1].trim());
      const items = Array.isArray(j) ? j : (j['@graph'] || [j]);
      for (const it of items) {
        const t = it && it['@type'];
        if (t === 'JobPosting' || (Array.isArray(t) && t.includes('JobPosting'))) out.push(it);
      }
    } catch { /* ignore malformed blocks */ }
  }
  return out[0] || null;
}

/**
 * Read a page. Direct fetch first (works when the site allows it), then a
 * public text reader. Returns { ok, text, html, ld, source, error }.
 */
export async function readPostingPage(url, timeoutMs = 20000) {
  const out = { ok: false, text: '', html: '', title: '', ld: null, source: null, error: null };
  if (!url) { out.error = 'no url'; return out; }

  // A single Telegram post is a JavaScript embed: its text lives in a script
  // blob and never reaches the readable page, so reading it would mean judging
  // the channel's chrome instead of the ad. Say we could not read it.
  if (/^https?:\/\/t\.me\/[^/]+\/\d+/i.test(url)) {
    out.error = 'a single Telegram post only loads its text in a browser';
    return out;
  }

  try {
    const r = await withTimeout(fetch(url, { mode: 'cors', redirect: 'follow' }), timeoutMs);
    if (r.ok) {
      const html = await r.text();
      if (!looksBlocked(html) && html.length > 600) {
        out.ok = true;
        out.html = html;
        out.text = htmlToText(html);
        out.title = pageTitle(html);
        out.ld = parseJobPostingLd(html);
        out.source = 'direct';
        return out;
      }
    }
  } catch { /* CORS or network: fall through */ }

  try {
    const r = await withTimeout(
      fetch('https://r.jina.ai/' + url, { headers: { Accept: 'text/plain' } }),
      timeoutMs + 10000,
    );
    if (r.ok) {
      const text = await r.text();
      if (!looksBlocked(text) && text.length > 200) {
        out.ok = true;
        out.text = norm(text);
        out.source = 'reader';
        return out;
      }
      out.error = 'page is behind a bot check';
      return out;
    }
    out.error = 'page answered ' + r.status;
    return out;
  } catch (e) {
    out.error = e.message || 'could not read page';
    return out;
  }
}

export async function waybackFirstSeen(url, timeoutMs = 12000) {
  const out = { ok: false, firstSeen: null, error: null };
  if (!url) { out.error = 'no url'; return out; }
  try {
    const api = 'https://archive.org/wayback/available?url=' + encodeURIComponent(url);
    const r = await withTimeout(fetch(api), timeoutMs);
    if (!r.ok) { out.error = 'archive answered ' + r.status; return out; }
    const j = await r.json();
    const snap = j.archived_snapshots && j.archived_snapshots.closest;
    out.ok = true;
    if (snap && snap.timestamp) {
      const ts = snap.timestamp;
      out.firstSeen = `${ts.slice(0, 4)}-${ts.slice(4, 6)}-${ts.slice(6, 8)}`;
    }
    return out;
  } catch (e) {
    out.error = e.message || 'archive failed';
    return out;
  }
}

/* ------------------------------------------------------------------ */
/* text reading                                                        */
/* ------------------------------------------------------------------ */

const FEE_PATTERNS = [
  /\b(?:registration|application|training|processing|admin(?:istration)?|interview|reservation|seat)\s*fee\b/i,
  /\bpay\s+(?:a\s+|the\s+)?(?:fee|deposit|amount)\b/i,
  /\b(?:fee|deposit)\s+of\s+\d/i,
  /\b(?:refundable|non-refundable)\s+deposit\b/i,
  // «رسوم التسجيل 100 جنيه» is how people actually write it: the definite article sits between
  // the fee word and the kind of fee, and the patterns without it missed the most common shape
  // in Egyptian Arabic. «مصاريف» and «تكاليف» are the same ask in different words.
  /(?:رسوم|مصاريف|تكاليف|تكلف[هة])\s*ال?\s*(?:تقديم|تسجيل|تدريب|اشتراك)/,
  // A bare «الرسوم» only counts when an amount follows it, so «الرسوم مجانا» stays clean.
  /(?:ال)?رسوم[\s:：،,-]{0,4}\d/,
  /(?:تدفع|دفع)\s*(?:مبلغ|رسوم|مقابل)/,
  /مقابل\s*مادي/,
  /كفال[هة]\s*مالي[هة]/,
];

const NEGATED_FEE = /\b(?:no|never|without)\s+(?:any\s+)?(?:fee|fees|charge|payment)\b|بدون\s*(?:رسوم|مقابل)|مجان(?:ا|اً)/i;

/* Money asked from the candidate without the word "fee" or "deposit": the
   amount itself is the ask ("250 EGP to apply", "200 EGP at the interview").
   A salary claim ("we pay 5000", "salary up to 15000 EGP") must never fire, so
   the payment verb is checked against the words just before it. */
const AR_DIGITS = (x) => x.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));

export function moneyRequest(raw) {
  const t = AR_DIGITS(raw || '');
  const payVerb = /\b(pay|send|transfer|deposit|wire)\s+(?:us\s+|me\s+|to\s+us\s+)?(\d[\d,.]*)/gi;
  let m;
  while ((m = payVerb.exec(t))) {
    const before = t.slice(Math.max(0, m.index - 28), m.index).toLowerCase();
    if (/\b(we|we'll|we will|they|will|salary|earn|earns|paid)\b/.test(before)) continue;
    return true;
  }
  if (/\b\d[\d,.]*\s*(?:egp|le|pounds?)\b[^.\n]{0,30}\b(?:to\s+apply|for\s+(?:the\s+)?(?:application|interview|training|registration)|at\s+the\s+interview|in\s+the\s+interview)\b/i.test(t)) return true;
  if (/(?:ادفع|دفع|تحويل|حول)\s*(?:مبلغ\s*)?\d/.test(t)) return true;
  if (/\d[\d,.]*\s*(?:جنيه|جنية|ج\.م)\s*(?:للتقديم|للتسجيل|للمقابلة|في\s*المقابلة|مقابل)/.test(t)) return true;
  return false;
}

/* An identity document asked for before any contract. Sending a photo or copy
   of an ID at application time is how identity details get harvested; being
   asked to bring it in person is ordinary and must not fire. */
const ID_DOC = /national\s*id|id\s*card|\bid\b|passport|البطاق[هة]|الرقم\s*القومي|جواز\s*السفر/i;
const ID_SEND = /\b(?:photo|picture|image|copy|scan|send|attach|upload|email)\b|صور[هة]|كوبي|سكان|ارسل|ابعت/i;
const ID_IN_PERSON = /\b(?:bring|in\s*person|first\s*day|on\s*arrival|at\s+the\s+office)\b|هات|معاك|اول\s*يوم|بشخصك/i;
const CONTRACT_WORDS = /\b(?:contract|offer|signing|signed|after\s+(?:you\s+)?sign)\b|العقد|التعاقد|بعد\s*التوقيع|امضاء/i;

export function idDocumentRequest(raw) {
  const t = raw || '';
  if (!ID_DOC.test(t)) return 'none';
  if (CONTRACT_WORDS.test(t)) return 'after_contract';
  if (ID_SEND.test(t)) return 'before_contract';
  if (ID_IN_PERSON.test(t)) return 'in_person';
  return 'mentioned';
}

const stripArabic = (x) => (x || '')
  .replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g, '')
  .replace(/\u0640/g, '')
  .replace(/[\u0623\u0625\u0622]/g, '\u0627')
  .replace(/\u0649/g, '\u064A')
  .replace(/\u0629/g, '\u0647');

export function analyseText(text) {
  const t = stripArabic(text || '');
  const lower = t.toLowerCase();
  const feeHit = FEE_PATTERNS.some((re) => re.test(t)) || moneyRequest(t);
  const feeNegated = NEGATED_FEE.test(t);
  const whatsapp = /\bwhats\s?app\b|واتس|واتساب|wa\.me\//i.test(t);
  const telegram = /\btelegram\b|تلجرام|تليجرام|t\.me\//i.test(t);
  const dmOnly = /(?:send|drop)\s+(?:me\s+)?(?:a\s+)?(?:dm|message)\b|\bd\.?\s?m\.?\s+(?:me|us)\b|\binbox\s+(?:me|us)\b|\bmessage\s+(?:me|us)\s+(?:privately|directly|in\s+private)\b|\b(?:text|ping)\s+me\s+(?:privately|directly|on\s+private)\b|كلمني\s*(?:خاص|على الخاص|برايفت)|ابعتلى\s*(?:خاص|رسالة|مسج|برايفت)|(?:خاص|برايفت)\s+بس/i.test(t);
  // A link to a real application form means the ad is not chat-only, even when
  // it also says "DM me".
  const applyLinks = findUrls(t).filter((u) => !/wa\.me|api\.whatsapp|t\.me|telegram|whatsapp|chat\.whatsapp|m\.me\//i.test(u));
  const urgency = /\b(?:urgent(?:ly)?|asap|immediately|apply now|limited seats|hiring now)\b|مطلوب\s*فور|بسرعه|عدد\s*محدود|اماكن\s*محدوده|قدم\s*حالا|سارع/i.test(t);
  const noExp = /\bno\s+(?:previous\s+)?experience\s+(?:needed|required|necessary)\b|بدون\s*خبر[هة]|لا\s*يشترط\s*الخبر[هة]/i.test(t);
  const bigMoney = /\b(?:earn|salary|up\s*to)\b[^.\n]{0,40}\b\d{2,3}[,.]?\d{0,3}\s*(?:egp|le|k)\b|ربح\s*\d+/i.test(t);

  const skills = SKILL_WORDS.filter((s) => {
    const esc = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`, 'i').test(lower);
  });

  let years = null;
  const m1 = t.match(/(\d{1,2})\s*(?:to|-|–|—)\s*(\d{1,2})\s*(?:\+)?\s*years?/i);
  const m2 = t.match(/(?:minimum|at\s*least|min\.?)\s*(?:of\s*)?(\d{1,2})\s*\+?\s*years?/i);
  const m3 = t.match(/(\d{1,2})\s*\+?\s*years?\s*(?:of\s+)?(?:experience|exp)/i);
  if (m1) years = { min: +m1[1], max: +m1[2] };
  else if (m2) years = { min: +m2[1], max: null };
  else if (m3) years = { min: +m3[1], max: null };

  let ageDays = null;
  const d1 = t.match(/posted\s+(\d{1,3})\s*(day|days|hour|hours|week|weeks|month|months)\s+ago/i);
  const d2 = t.match(/نشر(?:ت)?\s*(?:منذ)?\s*(\d{1,3})\s*(يوم|ايام|ساعه|ساعات|اسبوع|اسابيع|شهر|شهور)/);
  const unit = (u) => {
    u = u.toLowerCase();
    if (u.startsWith('hour') || u.startsWith('ساعة')) return 1 / 24;
    if (u.startsWith('day') || u.startsWith('يوم') || u.startsWith('ايام')) return 1;
    if (u.startsWith('week') || u.startsWith('أسبوع') || u.startsWith('اسبوع')) return 7;
    return 30;
  };
  if (d1) ageDays = Math.round(+d1[1] * unit(d1[2]));
  else if (d2) ageDays = Math.round(+d2[1] * unit(d2[2]));

  const seniority = SENIORITY.find((s) => s.re.test(t))?.level || null;

  return {
    feeHit: feeHit && !feeNegated,
    feeNegated,
    whatsapp,
    telegram,
    dmOnly,
    applyLinks,
    urgency,
    noExp,
    bigMoney,
    skills,
    years,
    ageDays,
    seniority,
  };
}

/* ------------------------------------------------------------------ */
/* odds                                                                */
/* ------------------------------------------------------------------ */

/**
 * One honest read on the student's odds for this posting.
 * Returns { level, reasons:[{en,ar}], missingSkills, matchedSkills }.
 */
export function computeOdds(posting, profile) {
  const p = profile || {};
  const profileSkills = (p.skills || []).map((s) => s.toLowerCase());
  const profileYears = (Number(p.experienceMonths) || 0) / 12;
  const req = posting.skills || [];
  const matched = req.filter((s) => profileSkills.some((ps) => ps.includes(s) || s.includes(ps)));
  const missing = req.filter((s) => !matched.includes(s));
  const years = posting.years;
  const reasons = [];

  if (!p.major && !profileSkills.length && !profileYears) {
    return {
      level: 'unknown',
      reasons: [L('Add your profile so this can be an actual read, not a guess.', 'اكتب بياناتك الأول عشان الكلام يبقى حقيقي مش تخمين.')],
      missingSkills: [],
      matchedSkills: [],
    };
  }

  let score = 0;

  if (years && years.min) {
    if (years.min > profileYears + 1.5) {
      score -= 3;
      reasons.push(L(
        `They ask for ${years.min}${years.max ? '–' + years.max : '+'} years of experience; your profile shows ${profileYears < 1 ? 'none' : profileYears.toFixed(1) + ' years'}.`,
        `بيطلبوا ${years.min}${years.max ? '–' + years.max : '+'} سنة خبرة، وإنت عندك ${profileYears < 1 ? 'صفر' : profileYears.toFixed(1) + ' سنة'}.`,
      ));
    } else if (years.min > profileYears + 0.5) {
      score -= 1;
      reasons.push(L(
        `They want ${years.min}${years.max ? '–' + years.max : '+'} years; you are close but under.`,
        `بيطلبوا ${years.min}${years.max ? '–' + years.max : '+'} سنة، وإنت قريب بس أقل.`,
      ));
    } else {
      score += 1;
      reasons.push(L(
        `Experience asked for (${years.min}${years.max ? '–' + years.max : '+'} years) is within what you have.`,
        `الخبرة المطلوبة (${years.min}${years.max ? '–' + years.max : '+'} سنة) في حدود اللي عندك.`,
      ));
    }
  } else if (posting.seniority === 'entry' || posting.noExp) {
    score += 1;
    reasons.push(L('Entry level or no experience needed, which matches where you are.', 'المستوى مبتدئ أو مش بيطلبوا خبرة، وده مناسب لمستواك.'));
  }

  if (req.length) {
    if (matched.length >= 2) score += 2;
    else if (matched.length === 1) score += 1;
    else score -= 1;
    if (missing.length >= 3) score -= 1;
    if (matched.length) {
      reasons.push(L(
        `You can show ${matched.slice(0, 4).join(', ')}.`,
        `عندك ${matched.slice(0, 4).join('، ')}.`,
      ));
    }
    if (missing.length) {
      reasons.push(L(
        `Missing from your profile: ${missing.slice(0, 5).join(', ')}.`,
        `ناقص في بياناتك: ${missing.slice(0, 5).join('، ')}.`,
      ));
    }
  } else {
    reasons.push(L(
      'The posting does not list the skills it needs, so skill fit cannot be judged.',
      'الإعلان مش ذاكر المهارات المطلوبة، فمش ممكن نحكم على مدى تطابق مهاراتك.',
    ));
  }

  if (posting.seniority === 'senior') {
    score -= 2;
    reasons.push(L('The title reads senior; that is not a student role.', 'المسمى وظيفة senior، ودي مش وظيفة لطالب.'));
  }

  let level;
  if (score >= 3) level = 'good';
  else if (score >= 1) level = 'plausible';
  else if (score >= -2) level = 'stretch';
  else level = 'longshot';

  return { level, reasons, missingSkills: missing, matchedSkills: matched };
}

/* ------------------------------------------------------------------ */
/* duplicate wording (needs a search proxy; see docs/duplicate-check.md) */
/* ------------------------------------------------------------------ */

export function pickPhrase(text, windowWords = 7) {
  const cleaned = (text || '')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\S+@\S+/g, ' ')
    .replace(/\b\d{8,}\b/g, ' ')
    .replace(/\b(requirements?|job description|responsibilities|about us|about the role|description|skills?|qualifications?)\b\s*[:\-]/gi, ' ');
  const bare = cleaned.replace(/[^\p{L}\p{N}\s]/gu, ' ');
  const words = bare.split(/\s+/).filter((w) => /[A-Za-z\u0600-\u06FF]{2,}/.test(w));
  if (words.length < 8) return '';
  const size = Math.min(windowWords, words.length);
  let best = '';
  let bestScore = -1;
  for (let i = 0; i + size <= words.length; i++) {
    const win = words.slice(i, i + size);
    const distinctive = win.filter((w) => w.replace(/[^A-Za-z\u0600-\u06FF]/g, '').length >= 6).length;
    const score = distinctive * 2 - win.filter((w) => w.length <= 3).length;
    if (score > bestScore) { bestScore = score; best = win.join(' '); }
  }
  return best.trim();
}

/**
 * Ask the search proxy whether this exact wording appears elsewhere.
 * Returns { ok, domains, matches, error }.
 */
export async function searchDuplicates(text, endpoint, excludeDomains = [], timeoutMs = 15000) {
  const out = { ok: false, domains: [], matches: [], unverified: 0, phrase: '', error: null };
  const phrase = pickPhrase(text);
  out.phrase = phrase;
  if (!endpoint) { out.error = 'no search endpoint configured'; return out; }
  if (!phrase) { out.error = 'no usable phrase in the text'; return out; }
  let results = [];
  try {
    const r = await withTimeout(fetch(endpoint + '?q=' + encodeURIComponent(phrase)), timeoutMs);
    if (!r.ok) { out.error = 'search answered ' + r.status; return out; }
    const j = await r.json();
    results = Array.isArray(j.results) ? j.results : [];
    out.ok = true;
  } catch (e) {
    out.error = e.message || 'search failed';
    return out;
  }

  // The search engine matches loosely, so a page only counts when the result
  // snippet itself carries most of the phrase, word for word.
  const norm = (x) => (x || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  const words = norm(phrase).split(' ').filter(Boolean);
  const need = Math.max(5, Math.min(words.length, 6));
  const skip = new Set(excludeDomains.filter(Boolean));
  const seen = new Set();
  for (const item of results) {
    const host = registrableDomain(hostOf(item.url || ''));
    if (!host || skip.has(host) || seen.has(host)) continue;
    const hay = ' ' + norm((item.snippet || '') + ' ' + (item.title || '')) + ' ';
    let hit = false;
    for (let i = 0; i + need <= words.length && !hit; i++) {
      if (hay.includes(' ' + words.slice(i, i + need).join(' ') + ' ')) hit = true;
    }
    if (hit) {
      seen.add(host);
      out.matches.push({ domain: host, url: item.url || '', title: item.title || '' });
    }
  }
  out.domains = out.matches.map((m) => m.domain);
  return out;
}

/**
 * Turn a searchDuplicates result into a signal row, so the wording lives in
 * one place and the UI only renders it.
 */
export function duplicateSignal(dup) {
  if (!dup || !dup.ok) {
    const why = (dup && dup.error) || 'no answer';
    return {
      status: 'unknown',
      detail: L(`The wording search could not run (${why}), so this is unchecked.`, `بحث الصياغة ما اشتغلش (${why})، فالحاجة دي مااتفحصتش.`),
    };
  }
  if (!dup.domains.length) {
    return {
      status: 'ok',
      detail: L(
        'We searched for this exact wording and found no other page carrying it. Only the first page of search results is looked at, so this is evidence, not proof.',
        'بحثنا عن الصياغة دي بالظبط وملقيناش صفحة تانية شايلاها. بنبص على أول صفحة نتائج بس، فالده دليل مش برهان.',
      ),
    };
  }
  if (dup.domains.length <= 3) {
    return {
      status: 'info',
      detail: L(
        `The same wording also appears on ${dup.domains.join(', ')}. Cross-posting is normal for real employers, so check whether it is the same company.`,
        `نفس الصياغة موجودة كمان على ${dup.domains.join('، ')}. إعادة النشر عادية عند أصحاب العمل الحقيقيين، فشوف إذا كان نفس الشركة.`,
      ),
    };
  }
  return {
    status: 'warn',
    detail: L(
      `The identical wording appears on ${dup.domains.length} other sites (${dup.domains.slice(0, 4).join(', ')}). One ad copied everywhere is a common harvesting pattern.`,
      `نفس الصياغة موجودة على ${dup.domains.length} مواقع تانية (${dup.domains.slice(0, 4).join('، ')}). إعلان واحد منسوخ في كل حتة نمط شائع لجمع البيانات.`,
    ),
  };
}

/* ------------------------------------------------------------------ */
/* the check                                                           */
/* ------------------------------------------------------------------ */

const daysBetween = (a, b) => Math.round((a - b) / 86400000);
const yearsBetween = (later, iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d)) return null;
  return (later - d) / (365.25 * 86400000);
};

/**
 * checkPosting({ input, profile })
 *   input: { url?, text? }  — either, or both
 *   profile: { year, major, skills[], experienceMonths, english }
 */
export async function checkPosting({ url = '', text = '', profile = null, now = new Date(), searchEndpoint = '', onStage = null } = {}) {
  // onStage(key) fires when a check actually starts, never on a timer: the
  // progress line may only name work that is really happening.
  const stage = (key) => { if (typeof onStage === 'function') { try { onStage(key); } catch (e) { /* never let the UI break a check */ } } };
  const cleanUrl = url && /^https?:\/\//i.test(url.trim()) ? url.trim() : (findUrls(text)[0] || '');
  let body = (text || '').trim();
  const signals = [];
  // What each check actually did. `ran: false` means it could not run on this
  // posting (no employer named, no email found, page not read), whatever colour
  // the row is shown in. `material` marks the checks that decide the headline:
  // the wording search runs on demand, so it never does.
  const add = (id, status, label, detail, evidence, opts = {}) => signals.push({
    id, status, label, detail, evidence,
    ran: opts.ran !== undefined ? opts.ran : status !== 'unknown',
    material: opts.material !== undefined ? opts.material : true,
    byHand: opts.byHand || null,
  });

  /* --- read the page ------------------------------------------------ */
  let page = { ok: false, text: '', ld: null, source: null, error: null };
  if (cleanUrl) { stage('progRead'); page = await readPostingPage(cleanUrl); }

  const pageText = page.ok ? page.text : '';
  const ld = page.ld || null;
  const fullText = norm([body, pageText].filter(Boolean).join('\n'));
  const ldText = ld ? htmlToText(ld.description || '') : '';
  const analysisText = norm([fullText, ldText, ld ? [ld.title, ld.hiringOrganization?.name].filter(Boolean).join(' ') : ''].join('\n'));

  const postingHost = cleanUrl ? hostOf(cleanUrl) : '';
  const postingDomain = registrableDomain(postingHost);
  const board = BOARDS[postingDomain] || null;

  const pageEmails = findEmailsInHtml(page.html || '').filter((e) => {
    const d = registrableDomain(e.split('@')[1] || '');
    return !(board && d === postingDomain);
  });
  const emails = [...new Set([...findEmails(analysisText), ...pageEmails])];
  const phones = findPhones(analysisText);
  const a = analyseText(analysisText);

  const companyInAd = (ld && ld.hiringOrganization && (ld.hiringOrganization.name || ld.hiringOrganization)) || guessCompanyInText(analysisText) || '';
  const company = companyInAd || guessCompanyFromEmail(emails) || '';
  const companyClean = typeof company === 'string' ? company.trim() : '';
  // Did the posting itself say who is hiring? A name taken from the contact
  // address is not the ad naming the employer, and the verdict must not read
  // as if the company behind the ad was known when the ad never said.
  const employerNamedInAd = Boolean(companyInAd);

  const datePosted = ld && ld.datePosted ? ld.datePosted : null;
  const validThrough = ld && ld.validThrough ? ld.validThrough : null;

  /* --- what we could and could not read ----------------------------- */
  if (cleanUrl) {
    if (page.ok) {
      add('page', 'ok',
        L('Posting page', 'صفحة الإعلان'),
        L(`Read the page (${page.source === 'direct' ? 'directly' : 'through a public text reader'}).`, `تم قراءة الصفحة (${page.source === 'direct' ? 'مباشرة' : 'عن طريق قارئ نصوص عام'}).`),
        { chars: pageText.length });
    } else if (board && board.trust !== 'low') {
      add('page', 'unknown',
        L('Posting page', 'صفحة الإعلان'),
        L(`${board.name} blocks automated readers, so the page text was not read. Paste the posting text to check the contact email and the wording.`, `${board.name} بيمنع القراءة الآلية، فمش قرأنا نص الإعلان. الصق نص الإعلان عشان نفحص الإيميل والصياغة.`),
        { error: page.error });
    } else {
      add('page', 'unknown',
        L('Posting page', 'صفحة الإعلان'),
        L(`Could not read the page (${page.error || 'unknown reason'}). Paste the posting text to check the email and the wording.`, `مش قادرين نقرأ الصفحة (${page.error || 'سبب غير معروف'}). الصق نص الإعلان عشان نفحص الإيميل والصياغة.`),
        { error: page.error });
    }
  }

  /* --- where it is posted ------------------------------------------- */
  if (postingDomain) {
    if (board) {
      add('board', board.trust === 'low' ? 'warn' : 'ok',
        L('Where it is posted', 'مكان نشر الإعلان'),
        L(`${board.name} (${postingDomain}). ${board.trust === 'low' ? 'Anyone can post there, so the board itself proves nothing about the employer.' : 'A known job board, which removes some of the anonymous-blast risk.'}`,
          `${board.name} (${postingDomain}). ${board.trust === 'low' ? 'أي حد يقدر ينشر عليه، فالمكان لوحده مش دليل على صاحب العمل.' : 'موقع وظائف معروف، وده بيقلل خطر الإعلانات المجهولة.'}`),
        { board: board.name, trust: board.trust });
    } else {
      add('board', 'info',
        L('Where it is posted', 'مكان نشر الإعلان'),
        L(`Posted on ${postingDomain}, not a well-known job board.`, `المنشور على ${postingDomain}، مش موقع وظائف معروف.`),
        { host: postingDomain });
    }
  }

  /* --- the domain behind the posting -------------------------------- */
  let postingRdap = null;
  if (postingDomain) {
    stage('progDomain');
    postingRdap = await rdapLookup(postingDomain);
    const ageYears = postingRdap.created ? yearsBetween(now, postingRdap.created) : null;
    if (postingRdap.registered === false) {
      add('posting_domain', 'bad',
        L('Posting domain', 'دومين الإعلان'),
        L(`${postingDomain} is not a registered domain. A link to a domain that does not exist is a strong sign of a fake posting.`, `${postingDomain} مش دومين مسجل. لينك لدومين مش موجود علامة قوية إن الإعلان وهمي.`),
        { rdap: postingRdap });
    } else if (postingRdap.registered && ageYears !== null) {
      const months = Math.max(1, Math.round(ageYears * 12));
      if (ageYears < 0.5) {
        add('posting_domain', 'bad',
          L('Posting domain', 'دومين الإعلان'),
          L(`${postingDomain} was registered ${months} month(s) ago. Companies hiring through a brand-new domain are rare; scammers are not.`, `${postingDomain} متسجل من ${months} شهر. نادرًا شركة بتوظف من دومين جديد خالص، والنصابين بيعملوا كده كتير.`),
          { created: postingRdap.created });
      } else if (ageYears < 2) {
        add('posting_domain', 'warn',
          L('Posting domain', 'دومين الإعلان'),
          L(`${postingDomain} is about ${months} months old.`, `${postingDomain} عمره حوالي ${months} شهر.`),
          { created: postingRdap.created });
      } else {
        add('posting_domain', 'ok',
          L('Posting domain', 'دومين الإعلان'),
          L(`${postingDomain} has been registered since ${String(postingRdap.created).slice(0, 10)}.`, `${postingDomain} مسجل من ${String(postingRdap.created).slice(0, 10)}.`),
          { created: postingRdap.created });
      }
    } else {
      // No registration record: ask DNS whether the domain exists at all, so a
      // registry we cannot read never becomes an accusation of being fake.
      const exists = await dnsLookup(postingDomain, 'A');
      const absent = exists.status === 3 || /does not exist/i.test(exists.error || '');
      if (absent) {
        add('posting_domain', 'bad',
          L('Posting domain', 'دومين الإعلان'),
          L(`${postingDomain} does not exist: the domain has no DNS record at all. A link to a domain that does not exist is a strong sign of a fake posting.`, `${postingDomain} مش موجود: الدومين ملوش أي سجل في DNS. لينك لدومين مش موجود علامة قوية إن الإعلان وهمي.`),
          { dns: exists.error });
      } else if (exists.records.length) {
        add('posting_domain', 'info',
          L('Posting domain', 'دومين الإعلان'),
          L(`${postingDomain} exists and answers in DNS, but its registration record could not be read${postingRdap.error ? ' (' + postingRdap.error + ')' : ''}, so its age is unknown.`, `${postingDomain} موجود وبيرد في DNS، بس سجل تسجيله مااتقراش${postingRdap.error ? ' (' + postingRdap.error + ')' : ''}، فالعمر مجهول.`),
          { error: postingRdap.error, dns: exists.records.slice(0, 2) });
      } else {
        add('posting_domain', 'unknown',
          L('Posting domain', 'دومين الإعلان'),
          L(`Could not check ${postingDomain}: no registration record${postingRdap.error ? ' (' + postingRdap.error + ')' : ''} and DNS gave no clear answer.`, `مش قدرنا نفحص ${postingDomain}: مفيش سجل تسجيل${postingRdap.error ? ' (' + postingRdap.error + ')' : ''} و DNS ما اداش رد واضح.`),
          { error: postingRdap.error },
          { ran: false });
      }
    }
  }

  /* --- contact email ----------------------------------------------- */
  let emailDomain = '';
  if (emails.length) {
    emailDomain = registrableDomain(emails[0].split('@')[1]);
    const free = isFreeMail(emailDomain);
    if (free) {
      add('contact_email', 'bad',
        L('Contact email', 'إيميل التواصل'),
        L(`The contact is ${emails[0]}, a free mailbox. Real employers hiring for a role usually write from a company address.`, `التواصل على ${emails[0]}، إيميل مجاني. الشركات اللي بتوظف عادة بتبعت من إيميل الشركة.`),
        { email: emails[0] });
    } else {
      stage('progMail');
      const emailMx = await dnsLookup(emailDomain, 'MX');
      const emailRdap = await rdapLookup(emailDomain);
      const emailAge = emailRdap.created ? yearsBetween(now, emailRdap.created) : null;
      // Zero MX records never means the address is dead: a domain with an A
      // record still receives mail through that record (implicit MX). So this
      // is a note about what is published, never a flag, and it must not move
      // the verdict off clean.
      const noPublishedMx = !emailMx.records.length && !emailMx.error;
      if (emailAge !== null && emailAge < 0.5) {
        add('contact_email', 'bad',
          L('Contact email', 'إيميل التواصل'),
          L(`${emails[0]} sits on ${emailDomain}, registered ${Math.max(1, Math.round(emailAge * 12))} month(s) ago.`, `${emails[0]} على دومين ${emailDomain} متسجل من ${Math.max(1, Math.round(emailAge * 12))} شهر.`),
          { email: emails[0], created: emailRdap.created });
      } else if (noPublishedMx) {
        add('contact_email', 'info',
          L('Contact email', 'إيميل التواصل'),
          L(`${emailDomain} publishes no mail-server record (MX). That is unusual for a company, but it does not mean ${emails[0]} is dead: mail can still reach the domain's address record. Worth confirming the address with the employer.`, `دومين ${emailDomain} مش ناشر سجل سيرفر بريد (MX). ده غريب على شركة، بس مش معناه إن ${emails[0]} ميت: البريد ممكن يوصل على سجل العنوان بتاع الدومين. يستاهل تتأكد من الإيميل مع صاحب العمل.`),
          { email: emails[0], noPublishedMx: true });
      } else if (emailAge !== null) {
        add('contact_email', 'ok',
          L('Contact email', 'إيميل التواصل'),
          L(`${emails[0]} is on ${emailDomain}, a company-style domain registered ${Math.round(emailAge)} year(s) ago.`, `${emails[0]} على دومين ${emailDomain}، دومين شركة مسجل من ${Math.round(emailAge)} سنة.`),
          { email: emails[0], created: emailRdap.created });
      } else {
        add('contact_email', 'info',
          L('Contact email', 'إيميل التواصل'),
          L(`${emails[0]} uses ${emailDomain}, not a free mailbox. Its registration age could not be read.`, `${emails[0]} على ${emailDomain}، مش إيميل مجاني. بس مش قادرين نعرف تاريخ تسجيل الدومين.`),
          { email: emails[0] });
      }
    }

    if (postingDomain && emailDomain && !isFreeMail(emailDomain) && emailDomain !== postingDomain && !board) {
      add('email_match', 'warn',
        L('Email vs. posting site', 'الإيميل مقابل موقع الإعلان'),
        L(`The posting lives on ${postingDomain} but the contact email is on ${emailDomain}. That can be normal (an HR agency), but it is worth checking both belong to the same company.`, `الإعلان على ${postingDomain} لكن الإيميل على ${emailDomain}. ممكن يكون طبيعي (شركة توظيف)، بس يستاهل تتأكد إن الاتنين لنفس الشركة.`),
        { postingDomain, emailDomain });
    } else if (postingDomain && emailDomain && emailDomain === postingDomain) {
      add('email_match', 'ok',
        L('Email vs. posting site', 'الإيميل مقابل موقع الإعلان'),
        L('The contact email is on the same domain as the posting.', 'إيميل التواصل على نفس دومين الإعلان.'),
        { postingDomain });
    }
  } else if (board && board.trust !== 'low') {
    add('contact_email', 'info',
      L('Contact email', 'إيميل التواصل'),
      L(`No contact email is published in what we read. ${board.name} takes the application itself, so there is no free-mailbox signal to check here; the employer is checked through the board and its website instead.`,
        `مفيش إيميل تواصل منشور في اللي قرأناه. ${board.name} بيستقبل التقديم بنفسه، فمفيش إشارة إيميل مجاني نفحصها هنا؛ الشركة بتتفحص عن طريق الموقع وموقعها.`),
      null);
  } else {
    add('contact_email', 'unknown',
      L('Contact email', 'إيميل التواصل'),
      L('No contact email in what we could read, so this check did not run.', 'مفيش إيميل تواصل في اللي قرأناه، فالفحص ده ما اتنفذش.'),
      null,
      { byHand: L('Look for a contact address in the ad. With no email we cannot tell a company address from a free mailbox.', 'دوّر على إيميل تواصل في الإعلان. من غير إيميل مش نقدر نفرق بين إيميل شركة وإيميل مجاني.') });
  }

  /* --- company presence -------------------------------------------- */
  if (companyClean && !/confidential/i.test(companyClean)) {
    const unnamed = !employerNamedInAd;
    const UNNAMED_BY_HAND = L('The ad does not name the employer. Ask which company it is before you send anything, then search that name and open its website or LinkedIn page.',
      'الإعلان مش بيذكر الشركة. اسأل عن اسم الشركة قبل ما تبعت أي حاجة، وبعدين دوّر على الاسم وافتح موقعها أو صفحتها على لينكدإن.');
    let companyDomainGuess = guessCompanyDomain(companyClean, emails, cleanUrl);
    let siteVia = '';
    if (!companyDomainGuess && board && postingDomain) {
      // The board's own company page usually lists the employer's website.
      const profileUrl = (ld && ld.hiringOrganization && ld.hiringOrganization.sameAs) || '';
      if (profileUrl && registrableDomain(hostOf(profileUrl)) === postingDomain) {
        const found = await companySiteFromProfile(profileUrl, postingDomain, companyClean);
        if (found.domain) { companyDomainGuess = found.domain; siteVia = board.name; }
      }
    }
    if (companyDomainGuess) {
      stage('progCompany');
      const site = await readPostingPage('https://' + companyDomainGuess, 15000);
      const companyRdap = await rdapLookup(companyDomainGuess);
      const ageYears = companyRdap.created ? yearsBetween(now, companyRdap.created) : null;
      if (site.ok) {
        const mentions = companyClean.split(/\s+/).filter((w) => w.length > 3)
          .some((w) => site.text.toLowerCase().includes(w.toLowerCase()));
        add('company_site', unnamed ? 'info' : (mentions ? 'ok' : 'info'),
          L('Company website', 'موقع الشركة'),
          unnamed
            ? L(`The ad does not name the employer; the contact email is on ${companyDomainGuess}. That site is live${mentions ? ' and mentions ' + companyClean : ' but does not mention the name'}, which is a lead, not a confirmation.`,
                `الإعلان مش بيذكر الشركة؛ إيميل التواصل على ${companyDomainGuess}. الموقع شغال${mentions ? ' وفيه ذكر لـ ' + companyClean : ' بس مفيهوش ذكر للاسم'}، وده دليل مش تأكيد.`)
            : L(`${companyDomainGuess} is live${mentions ? ' and mentions ' + companyClean : ''}${siteVia ? ` (website listed on the ${siteVia} company page)` : ''}.`,
                `${companyDomainGuess} شغال${mentions ? ' وفيه ذكر لـ ' + companyClean : ''}${siteVia ? ` (الموقع مذكور في صفحة الشركة على ${siteVia})` : ''}.`),
          { domain: companyDomainGuess, mentions, via: siteVia || null },
          unnamed ? { ran: false, byHand: UNNAMED_BY_HAND } : {});
      } else {
        // A site we could not load is a check that did not run, not a check
        // that passed: the employer is unverified, and the headline must say
        // so rather than call the posting clean on a page we never saw.
        add('company_site', ageYears !== null && ageYears > 3 ? 'info' : 'warn',
          L('Company website', 'موقع الشركة'),
          unnamed
            ? L(`The ad does not name the employer; the contact email is on ${companyDomainGuess}, and that site did not load (${site.error || 'no answer'}).`,
                `الإعلان مش بيذكر الشركة؛ إيميل التواصل على ${companyDomainGuess}، والموقع ده مش بيفتح (${site.error || 'مفيش رد'}).`)
            : L(`${companyDomainGuess} did not load (${site.error || 'no answer'}).`, `${companyDomainGuess} مش بيفتح (${site.error || 'مفيش رد'}).`),
          { domain: companyDomainGuess, error: site.error },
          { ran: false, byHand: unnamed ? UNNAMED_BY_HAND : L(`Open ${companyDomainGuess} yourself, or search the company name and look for its website or LinkedIn page; we could not load it.`, `افتح ${companyDomainGuess} بنفسك، أو دوّر على اسم الشركة وشوف موقعها أو صفحتها على لينكدإن؛ إحنا ما قدرناش نفتحه.`) });
      }
    } else {
      add('company_site', 'unknown',
        L('Company website', 'موقع الشركة'),
        unnamed
          ? L(`The ad does not name the employer; the contact email is on ${companyDomainGuess}, but no website could be matched to it.`,
              `الإعلان مش بيذكر الشركة؛ إيميل التواصل على ${companyDomainGuess}، بس مفيش موقع اتطابق معاه.`)
          : L(`The ad names ${companyClean}, but no website could be matched to it, so its existence outside the posting was not checked.`, `الإعلان بيذكر ${companyClean}، بس مفيش موقع اتطابق معاها، فمش فحصنا وجودها خارج الإعلان.`),
        null,
        { ran: false, byHand: unnamed ? UNNAMED_BY_HAND : L(`Search "${companyClean}" yourself and open its website or LinkedIn page; we could not match a website to the name.`, `دوّر على "${companyClean}" بنفسك وافتح موقعها أو صفحتها على لينكدإن؛ إحنا ما قدرناش نطابق موقع بالاسم.`) });
    }
  } else {
    add('company_site', 'info',
      L('Company website', 'موقع الشركة'),
      L('The posting does not name the employer ("Confidential Company" or nothing), so the company cannot be checked at all. Very common on Egyptian boards, but it is also how a harvesting ad hides.', 'الإعلان مش بيذكر اسم الشركة ("شركة سرية" أو مفيش)، فمش ممكن نفحص الشركة. ده شائع جدًا على المواقع المصرية، بس كمان ده اللي بيخلي إعلان جمع البيانات مخفي.'),
      null,
      { ran: false, byHand: L('The ad does not name the employer, so ask which company it is before you send anything, then search that name and open its website or LinkedIn page.', 'الإعلان مش بيذكر الشركة، فاسأل عن اسم الشركة قبل ما تبعت أي حاجة، وبعدين دوّر على الاسم وافتح موقعها أو صفحتها على لينكدإن.') });
  }

  /* --- how old is it ------------------------------------------------ */
  const postedIso = datePosted || null;
  const ageFromPosting = a.ageDays;
  let firstSeen = null;
  if (cleanUrl) {
    stage('progArchive');
    const wb = await waybackFirstSeen(cleanUrl);
    if (wb.ok && wb.firstSeen) firstSeen = wb.firstSeen;
  }
  const ageDays = postedIso
    ? daysBetween(now, new Date(postedIso))
    : (ageFromPosting !== null ? ageFromPosting : (firstSeen ? daysBetween(now, new Date(firstSeen)) : null));

  if (ageDays !== null) {
    const src = postedIso ? L('the posting date', 'تاريخ النشر') : (ageFromPosting !== null ? L('the "posted N days ago" line', 'جملة "نُشر منذ كام يوم"') : L('the earliest archive snapshot', 'أقدم نسخة محفوظة في الأرشيف'));
    if (ageDays > 60) {
      add('age', 'warn',
        L('Posting age', 'عمر الإعلان'),
        L(`About ${ageDays} days old, from ${src.en}. Old postings are often still open, but some are kept up just to collect CVs.`, `عمره حوالي ${ageDays} يوم، حسب ${src.ar}. الإعلانات القديمة ممكن تكون شغالة فعلًا، بس بعضها بيفضل مفتوح لجمع السير الذاتية.`),
        { ageDays, source: src.en });
    } else {
      add('age', 'ok',
        L('Posting age', 'عمر الإعلان'),
        L(`About ${ageDays} day(s) old, from ${src.en}.`, `عمره حوالي ${ageDays} يوم، حسب ${src.ar}.`),
        { ageDays, source: src.en });
    }
  } else {
    add('age', 'unknown',
      L('Posting age', 'عمر الإعلان'),
      L('No posting date found and no archive copy, so the age is unknown.', 'مفيش تاريخ نشر ولا نسخة محفوظة، فالعمر غير معروف.'),
      null);
  }

  /* --- deadline ----------------------------------------------------- */
  let deadline = validThrough ? String(validThrough).slice(0, 10) : null;
  if (!deadline) {
    const m = analysisText.match(/(?:deadline|apply before|closing date|آخر موعد|التقديم حتى)[^\d]{0,20}(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/i);
    if (m) {
      const d = +m[1], mo = +m[2], y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
      if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) {
        deadline = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      }
    }
  }

  /* --- wording red flags ------------------------------------------- */
  if (a.feeHit) {
    add('fee', 'bad',
      L('Money asked from you', 'فلوس مطلوبة منك'),
      L('The text asks for a fee or a deposit. A real internship never charges the candidate; this is the most common paid-scam pattern in Egypt.', 'النص بيطلب رسوم أو تأمين. التدريب الحقيقي مش بياخد فلوس من المتقدم، وده أشهر شكل للنصب في مصر.'),
      null);
  } else if (a.feeNegated) {
    add('fee', 'ok',
      L('Money asked from you', 'فلوس مطلوبة منك'),
      L('The text explicitly says there is no fee.', 'النص بيقول صراحة إن مفيش رسوم.'),
      null);
  } else {
    add('fee', 'info',
      L('Money asked from you', 'فلوس مطلوبة منك'),
      L('No fee mentioned in what we read. If anyone asks you to pay later, stop.', 'مفيش رسوم مذكورة في اللي قرأناه. لو حد طلب منك فلوس بعدين، قف.'),
      null,
      { ran: analysisText.length > 0 });
  }

  /* --- identity document before a contract -------------------------- */
  const idAsk = idDocumentRequest(analysisText);
  if (idAsk === 'before_contract') {
    add('id_document', 'warn',
      L('ID document asked for', 'صورة البطاقة مطلوبة'),
      L('The ad asks you to send a photo or a copy of an identity document before any contract. A real employer can wait until you have an offer; sending it early is how identity details get collected.', 'الإعلان بيطلب منك تبعت صورة أو كوبي من البطاقة قبل أي تعاقد. صاحب العمل الحقيقي يقدر يستنى لحد ما يبقى فيه عرض، وإرسالها بدري هو اللي بيخلي بيانات الهوية تتجمع.'),
      null);
  } else if (idAsk !== 'none') {
    add('id_document', 'info',
      L('ID document asked for', 'صورة البطاقة مطلوبة'),
      L('The ad mentions an identity document, but only to bring in person or after a contract. That is ordinary.', 'الإعلان بيذكر البطاقة، بس عشان تجيبها بنفسك أو بعد التعاقد. ده طبيعي.'),
      null);
  }

  // On a chat platform the platform's own name is page chrome, not the ad's
  // call to action, so chat wording there proves nothing about how to apply.
  const chatPlatform = /^(t\.me|telegram\.me|wa\.me|whatsapp\.com|chat\.whatsapp\.com|m\.me)$/i.test(postingDomain);
  const onlyMessaging = !chatPlatform && (a.whatsapp || a.telegram || a.dmOnly) && !emails.length && !a.applyLinks.length;
  if (chatPlatform) {
    add('contact_channel', 'unknown',
      L('How to apply', 'طريقة التقديم'),
      L('The ad is on a chat platform itself, so how it asks you to apply cannot be read from the page.', 'الإعلان على منصة شات بنفسها، فطريقة التطبيق ما تتقراش من الصفحة.'),
      null,
      { ran: false, byHand: L('Open the post and look at how it asks you to apply, and keep to that route.', 'افتح البوست وشوف بيطلب منك تتواصل إزاي، والتزم بالطريق ده.') });
  } else if (onlyMessaging) {
    add('contact_channel', 'bad',
      L('How to apply', 'طريقة التقديم'),
      L('The only way to apply is a chat app (WhatsApp/Telegram/DM), with no company email and no application form. Legitimate employers almost always have one of the two.', 'الطريقة الوحيدة للتقديم شات (واتساب/تليجرام/رسالة خاصة)، بدون إيميل شركة ولا فورم. أصحاب العمل الجادين غالبًا عندهم واحدة من الاتنين.'),
      { whatsapp: a.whatsapp, telegram: a.telegram });
  } else if (a.whatsapp || a.telegram || a.dmOnly) {
    add('contact_channel', 'warn',
      L('How to apply', 'طريقة التقديم'),
      L('A chat app is one of the contact routes. Normal for small Egyptian employers, but keep the conversation there only if the employer checks out.', 'الشات واحد من طرق التواصل. ده طبيعي عند شركات صغيرة في مصر، بس كمّل فيه لو صاحب العمل اتأكد إنه حقيقي.'),
      { whatsapp: a.whatsapp, telegram: a.telegram });
  } else if (emails.length || board) {
    add('contact_channel', 'ok',
      L('How to apply', 'طريقة التقديم'),
      L('Application goes through a form, an email, or the board itself.', 'التقديم عن طريق فورم أو إيميل أو الموقع نفسه.'),
      null);
  } else {
    add('contact_channel', 'unknown',
      L('How to apply', 'طريقة التقديم'),
      L('No email, form or chat route in what we could read, so how to apply was not checked.', 'مفيش إيميل ولا فورم ولا شات في اللي قرأناه، فطريقة التقديم مااتفحصتش.'),
      null,
      { ran: false });
  }

  if (a.urgency && (a.feeHit || onlyMessaging || a.noExp)) {
    add('pressure', 'warn',
      L('Pressure tactics', 'أسلوب ضغط'),
      L('Urgent wording ("apply now", "limited seats") combined with the signals above is how rushed decisions get made.', 'كلام مستعجل ("قدم حالًا"، "أماكن محدودة") مع العلامات اللي فوق هو اللي بيخلي الناس تقرر بسرعة.'),
      null);
  }

  if (a.bigMoney) {
    add('pay', 'warn',
      L('Pay claims', 'كلام عن المرتب'),
      L('A specific big number appears in the text. Check it against the market before you believe it; inflated pay is a hook.', 'فيه رقم كبير مذكور. قارنه بالسوق قبل ما تصدقه؛ الأرقام المبالغ فيها بتبقى طُعم.'),
      null);
  }

  /* --- same wording elsewhere (on demand; see searchDuplicates) ------ */
  const canSearch = Boolean(searchEndpoint) && analysisText.length > 200;
  add('duplicates', 'unknown',
    L('Same text posted elsewhere', 'نفس النص في أماكن تانية'),
    canSearch
      ? L('Not checked yet. Press "Search the wording" to look for the exact phrase on other sites.', 'مااتفحصش لسه. اضغط "ابحث عن الصياغة" عشان تدور على نفس الجملة في مواقع تانية.')
      : L('Not checked: this version has no search index to match the text against other sites, and it says so instead of pretending.', 'مش بيتفحص: النسخة دي مفيهاش محرك بحث يطابق النص مع مواقع تانية، وبنقول كده بدل ما نخمّن.'),
    { pending: canSearch },
    { material: false });

  /* --- score -------------------------------------------------------- */
  stage('progScore');
  const weights = { bad: 3, warn: 1.25, ok: -0.75, info: 0, unknown: 0 };
  let risk = 0;
  for (const s of signals) risk += weights[s.status] || 0;
  if (board && board.trust === 'high') risk -= 0.75;
  if (risk < 0) risk = 0;

  // How much of the posting did we actually get to read? A page that hands us
  // its own UI chrome, or a single line of text, is not a posting we can check.
  const contentText = analysisText
    .split(/\n+/)
    .filter((line) => !/^\s*</.test(line) && !/^https?:\/\//i.test(line.trim()))
    .join('\n');
  const contentWords = (contentText.match(/[A-Za-z\u0600-\u06FF]{2,}/g) || []).length;
  const tooThin = contentWords < 20;

  const ranCount = signals.filter((s) => s.ran).length;
  const unknownCount = signals.filter((s) => !s.ran).length;
  const material = signals.filter((s) => s.material);
  const materialRan = material.filter((s) => s.ran).length;
  const fired = signals.filter((s) => s.status === 'bad').length;
  const warned = signals.filter((s) => s.status === 'warn').length;

  // Every check that did not run, said out loud with what the student can do
  // about it by hand. This is the body of any verdict that is not allowed to
  // call the posting safe.
  const BY_HAND = {
    page: L('Open the posting yourself and read it; we could not read the page.', 'افتح الإعلان بنفسك واقرأه؛ إحنا ما قدرناش نقرأ الصفحة.'),
    contact_email: L('Look for a contact address in the ad. With no email we cannot tell a company address from a free mailbox.', 'دوّر على إيميل تواصل في الإعلان. من غير إيميل مش نقدر نفرق بين إيميل شركة وإيميل مجاني.'),
    company_site: L('Search the employer\'s name yourself and open its website or LinkedIn page. The ad does not name the employer, so nothing about the company was checked.', 'دوّر على اسم صاحب العمل بنفسك وافتح موقعه أو صفحته على لينكدإن. الإعلان مش بيذكر الشركة، فمفيش حاجة عن الشركة اتفحصت.'),
    age: L('Look for a posting date on the ad. With no date and no archive copy, its age is unknown.', 'دوّر على تاريخ نشر في الإعلان. من غير تاريخ ولا نسخة محفوظة، العمر مجهول.'),
    posting_domain: L('Check who registered the site the ad links to (a domain lookup or whois).', 'اتأكد مين سجل الموقع اللي الإعلان بيوصل ليه (بحث دومين أو whois).'),
    fee: L('Read the ad for any fee or deposit. We had no text to search.', 'اقرأ الإعلان وشوف لو فيه رسوم أو تأمين. مكنش عندنا نص نبحث فيه.'),
    contact_channel: L('Look at how the ad asks you to apply, and keep to that route.', 'بص الإعلان بيطلب منك تتواصل إزاي، والتزم بالطريق ده.'),
  };
  const gaps = material.filter((s) => !s.ran).map((s) => ({
    id: s.id, label: s.label, byHand: s.byHand || BY_HAND[s.id] || null,
  }));

  // The verdict is a function of what actually ran, never of what came back
  // empty. "Nothing suspicious" is only allowed when every material check ran
  // and none fired; a check that could not run is said out loud instead.
  let verdict;
  if (risk >= 4.5) verdict = 'high';
  else if (fired) verdict = 'unclear';
  else if (tooThin) verdict = 'unreadable';
  else if (warned) verdict = 'unclear';
  else if (materialRan < material.length) verdict = 'thin';
  else verdict = 'low';

  const posting = {
    title: (ld && ld.title) || guessTitle(analysisText) || titleFromUrl(cleanUrl) || '',
    company: companyClean,
    url: cleanUrl || '',
    host: postingDomain,
    deadline,
    posted: postedIso || null,
    ageDays,
    location: (ld && (ld.jobLocation?.address?.addressLocality || ld.jobLocation?.address?.addressRegion)) || '',
    skills: a.skills,
    years: a.years,
    seniority: a.seniority,
    noExp: a.noExp,
    contactEmails: emails,
    contactPhones: phones,
    textLength: analysisText.length,
  };

  const odds = profile ? computeOdds(posting, profile) : null;

  return {
    posting,
    signals,
    risk: Math.round(risk * 10) / 10,
    verdict,
    checked: { done: ranCount, total: signals.length, unknown: unknownCount, words: contentWords },
    gaps,
    odds,
    searchText: analysisText,
    canSearch,
    read: { page: page.ok, source: page.source, error: page.error },
  };
}

export function titleFromUrl(url) {
  try {
    const parts = new URL(url).pathname.split('/').filter(Boolean);
    const last = parts[parts.length - 1] || '';
    const tokens = last.split('-').filter(Boolean);
    if (!tokens.length) return '';
    if (/[0-9]/.test(tokens[0]) || tokens[0].length > 12) tokens.shift();
    const places = ['cairo', 'egypt', 'giza', 'alexandria', 'alex', 'remote', 'onsite', 'hybrid', 'new', 'nasr', 'city', 'maadi', 'dokki', 'zamalek', 'smouha', 'mansoura', 'tanta', 'aswan', 'luxor', 'hurghada', 'sharm', 'el', 'sheikh', 'zayed', 'october', 'giza', 'qalubia', 'sharqia', 'menoufia', 'suez', 'ismailia', 'port', 'said', 'damietta', 'fayoum', 'beni', 'suef', 'minya', 'asyut', 'sohag', 'qena', 'red', 'sea'];
    while (tokens.length && places.includes(tokens[tokens.length - 1].toLowerCase())) tokens.pop();
    if (!tokens.length) return '';
    return tokens.map((w) => (w.length <= 3 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
  } catch { return ''; }
}

function guessTitle(text) {
  const line = (text || '').split('\n').map((x) => x.trim()).filter(Boolean)[0] || '';
  return line.length > 3 && line.length < 90 ? line : '';
}

function guessCompany(text, emails) {
  return guessCompanyInText(text) || guessCompanyFromEmail(emails);
}

// A name the posting itself gives. Only this counts as the ad naming the
// employer; a domain taken from a contact address is a lead, not a name.
function guessCompanyInText(text) {
  const cleaned = (text || '').replace(/confidential\s+(company|employer)/gi, ' ');
  const m = cleaned.match(/(?:company|الشركة|employer)\s*[:\-]\s*([A-Za-z0-9\u0600-\u06FF][^\n,.]{2,60})/i);
  if (m) return m[1].trim();
  const at = cleaned.match(/\bat\s+([A-Z][A-Za-z0-9&.\- ]{2,40}?)(?:\s*[-–|,(]|$)/);
  if (at) return at[1].trim();
  return '';
}

function guessCompanyFromEmail(emails) {
  if (emails.length && !isFreeMail(emails[0].split('@')[1])) {
    return registrableDomain(emails[0].split('@')[1]).split('.')[0];
  }
  return '';
}

function guessCompanyDomain(company, emails, postingUrl) {
  if (postingUrl) {
    const h = registrableDomain(hostOf(postingUrl));
    if (h && !BOARDS[h] && !isFreeMail(h)) return h;
  }
  for (const e of emails) {
    const d = registrableDomain(e.split('@')[1]);
    if (d && !isFreeMail(d)) return d;
  }
  return '';
}
