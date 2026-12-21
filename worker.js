/**
 * InternPilot API worker.
 *
 * This is the source of the deployed worker. It runs at
 * https://internpilot-search.murad-pasha-2003.workers.dev on the Cloudflare
 * account, as the script `internpilot-search`, and it is deployed by hand from
 * the Cloudflare dashboard (Workers & Pages -> internpilot-search -> Edit
 * code). There is no wrangler config and no CI: the dashboard copy is what
 * actually runs, so edit here and in the dashboard together.
 *
 * Bindings it needs, all three set on the script and never in this file:
 *   SERPER_KEY   secret   the search API key
 *   STATS        KV       the internpilot-stats namespace
 *   STATS_TOKEN  secret   the token in the /stats/<token> URL
 *
 * Routes:
 *   GET  /search?q=<phrase>        -> { results: [{ url, title, snippet }] }
 *   POST /hit  { t: "load"|"focus"|"click"|"example"|"result"|"check"|"checkfail", vid: "<random id from the browser>" }
 *   GET  /stats/<token>            -> counters (JSON with ?format=json)
 *
 * Counters are anonymous: a random id the browser makes for itself, no IP,
 * no user agent, no posting content. They live in Workers KV and nowhere else.
 *
 * focus, click and result are the three funnel steps: the visitor reached the
 * input, they pressed check, they were shown a result. Each counts once per
 * browser, so they read against `visitors` instead of piling up on reloads.
 *
 * example is the visitor opening the worked example on the page: a stored
 * verdict, shown without them pasting anything. It has its own counter and is
 * deliberately not a `check` or a `result`, so a page that shows a sample can
 * never look like somebody ran a real check. It also counts once per browser.
 *
 * Every counter is its own key (a:<kind> for the total, d:<day>:<kind> for the
 * day). One shared JSON blob lost increments whenever two events arrived close
 * together, and check and result are sent milliseconds apart: the result was
 * being overwritten by the check it follows.
 */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json; charset=utf-8',
};

const KINDS = ['load', 'focus', 'click', 'example', 'result', 'check', 'checkfail'];
const STEP_FLAG = { focus: 'f', click: 'c', example: 'x', result: 'r' };
const COUNTERS = ['load', 'focus', 'click', 'example', 'result', 'check', 'checkfail'];

const today = () => new Date().toISOString().slice(0, 10);
const num = async (env, key) => parseInt((await env.STATS.get(key)) || '0', 10) || 0;
const bump = async (env, key, by) => {
  const next = (await num(env, key)) + (by || 1);
  await env.STATS.put(key, String(next));
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    if (url.pathname === '/search') return search(url, env);
    if (url.pathname === '/hit') return hit(request, env);
    if (url.pathname.startsWith('/stats/')) return stats(url, env);

    return new Response(JSON.stringify({ ok: true, service: 'internpilot' }), { headers: CORS });
  },
};

async function search(url, env) {
  const q = (url.searchParams.get('q') || '').trim();
  if (!q) return new Response(JSON.stringify({ error: 'missing q' }), { status: 400, headers: CORS });
  if (q.length > 220) return new Response(JSON.stringify({ error: 'query too long' }), { status: 400, headers: CORS });
  if (!env.SERPER_KEY) return new Response(JSON.stringify({ error: 'server not configured' }), { status: 500, headers: CORS });

  try {
    const upstream = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: { 'X-API-KEY': env.SERPER_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ q, gl: 'eg', hl: 'en', num: 10 }),
    });
    if (!upstream.ok) {
      return new Response(JSON.stringify({ error: 'search failed', status: upstream.status }), { status: 502, headers: CORS });
    }
    const data = await upstream.json();
    const results = (data.organic || []).map((x) => ({ url: x.link, title: x.title, snippet: x.snippet }));
    return new Response(JSON.stringify({ results }), {
      headers: { ...CORS, 'Cache-Control': 'public, max-age=900' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: 'search error' }), { status: 502, headers: CORS });
  }
}

/** The counters used to live in one JSON blob under `totals`. Move them into
 *  one key per counter, once. The old key is left untouched as a record. */
async function migrate(env) {
  if (await env.STATS.get('m:v3')) return;
  const t = await env.STATS.get('totals', 'json');
  if (t) {
    const map = { load: 'loads', check: 'checks', checkfail: 'checkfails', focus: 'focus', click: 'clicks', example: 'examples', result: 'results' };
    for (const k of COUNTERS) {
      const v = t[map[k]] || 0;
      if (v) await env.STATS.put('a:' + k, String(v));
    }
    for (const k of ['visits', 'visitors', 'returning']) {
      if (t[k]) await env.STATS.put('a:' + k, String(t[k]));
    }
    for (const d of Object.keys(t.days || {})) {
      const v = t.days[d];
      for (const k of COUNTERS) if (v[map[k]]) await env.STATS.put('d:' + d + ':' + k, String(v[map[k]]));
      if (v.visits) await env.STATS.put('d:' + d + ':visits', String(v.visits));
    }
    if (t.since) await env.STATS.put('a:since', t.since);
  }
  await env.STATS.put('m:v3', '1');
}

async function hit(request, env) {
  if (request.method !== 'POST') return new Response(JSON.stringify({ error: 'POST only' }), { status: 405, headers: CORS });
  if (!env.STATS) return new Response(JSON.stringify({ ok: false }), { headers: CORS });

  let body = {};
  try { body = await request.json(); } catch (e) { body = {}; }
  const kind = KINDS.indexOf(body.t) >= 0 ? body.t : 'load';
  const vid = typeof body.vid === 'string' && /^[a-z0-9]{8,32}$/.test(body.vid) ? body.vid : '';
  const day = today();
  const flag = STEP_FLAG[kind] || '';
  const key = vid ? 'v:' + vid : '';

  try {
    await migrate(env);
    if (!(await env.STATS.get('a:since'))) await env.STATS.put('a:since', new Date().toISOString());

    const seen = key ? await env.STATS.get(key, 'json') : null;

    // A step counts once per browser: the funnel asks whether a visitor got
    // that far, not how many times they touched the control.
    const counts = flag ? !(seen && seen[flag]) : true;

    if (counts) {
      await bump(env, 'a:' + kind);
      await bump(env, 'd:' + day + ':' + kind);
    }

    if (key) {
      if (!seen) {
        const rec = { first: day, last: day, days: 1, loads: 0, checks: 0, f: 0, c: 0, x: 0, r: 0 };
        if (kind === 'load') rec.loads = 1;
        if (kind === 'check') rec.checks = 1;
        if (flag && counts) rec[flag] = 1;
        await env.STATS.put(key, JSON.stringify(rec), { expirationTtl: 15552000 });
        await bump(env, 'a:visitors');
        if (kind === 'load') { await bump(env, 'a:visits'); await bump(env, 'd:' + day + ':visits'); }
      } else {
        if (kind === 'load') seen.loads = (seen.loads || 0) + 1;
        if (kind === 'check') seen.checks = (seen.checks || 0) + 1;
        if (flag && counts) seen[flag] = 1;
        if (seen.last !== day) {
          if (seen.days === 1) await bump(env, 'a:returning');
          seen.days = (seen.days || 1) + 1;
          seen.last = day;
          if (kind === 'load') { await bump(env, 'a:visits'); await bump(env, 'd:' + day + ':visits'); }
        }
        await env.STATS.put(key, JSON.stringify(seen), { expirationTtl: 15552000 });
      }
    }
  } catch (e) {
    return new Response(JSON.stringify({ ok: false }), { headers: CORS });
  }
  return new Response(JSON.stringify({ ok: true }), { headers: CORS });
}

async function readCounters(env) {
  const all = {};
  for (const k of COUNTERS.concat(['visits', 'visitors', 'returning'])) all[k] = await num(env, 'a:' + k);
  const days = {};
  let cursor;
  do {
    const page = await env.STATS.list({ prefix: 'd:', cursor });
    for (const k of page.keys) {
      const parts = k.name.split(':');
      const d = parts[1];
      const kind = parts.slice(2).join(':');
      if (!d) continue;
      if (!days[d]) days[d] = {};
      days[d][kind] = await num(env, k.name);
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return { all, days, since: (await env.STATS.get('a:since')) || '' };
}

async function stats(url, env) {
  const token = url.pathname.replace('/stats/', '');
  if (!env.STATS_TOKEN || token !== env.STATS_TOKEN) {
    return new Response('not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
  }
  await migrate(env);
  const { all, days, since } = await readCounters(env);

  if (url.searchParams.get('visitors') === '1') {
    const list = [];
    let cursor;
    do {
      const page = await env.STATS.list({ prefix: 'v:', cursor });
      for (const k of page.keys) {
        const v = await env.STATS.get(k.name, 'json');
        if (v) list.push({ id: k.name.slice(2, 8), first: v.first, last: v.last, days: v.days, loads: v.loads || 0, checks: v.checks || 0, focus: v.f || 0, click: v.c || 0, example: v.x || 0, result: v.r || 0 });
      }
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor);
    list.sort((a, b) => b.loads - a.loads);
    return new Response(JSON.stringify(list, null, 2), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }

  const out = {
    loads: all.load,
    checks: all.check,
    visits: all.visits,
    visitors: all.visitors,
    returning: all.returning,
    checkfails: all.checkfail,
    focus: all.focus,
    clicks: all.click,
    examples: all.example,
    results: all.result,
    days: {},
    since,
  };
  const dayKeys = Object.keys(days).sort();
  for (const d of dayKeys) {
    const v = days[d];
    out.days[d] = {
      loads: v.load || 0,
      checks: v.check || 0,
      checkfails: v.checkfail || 0,
      visits: v.visits || 0,
      focus: v.focus || 0,
      clicks: v.click || 0,
      examples: v.example || 0,
      results: v.result || 0,
    };
  }

  if (url.searchParams.get('format') === 'json') {
    return new Response(JSON.stringify(out, null, 2), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }
  const rows = dayKeys.slice().reverse().slice(0, 14)
    .map((d) => `<tr><td>${d}</td><td>${out.days[d].visits}</td><td>${out.days[d].loads}</td><td>${out.days[d].examples}</td><td>${out.days[d].focus}</td><td>${out.days[d].clicks}</td><td>${out.days[d].results}</td><td>${out.days[d].checks}</td></tr>`).join('');
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>InternPilot counts</title>
<style>body{font:16px/1.5 system-ui,sans-serif;margin:0;padding:24px;max-width:640px}
h1{font-size:20px;margin:0 0 16px}h2{font-size:15px;margin:24px 0 8px}.n{display:flex;gap:24px;flex-wrap:wrap;margin-bottom:24px}
.b{border:1px solid #e5e7eb;border-radius:12px;padding:12px 16px;min-width:120px}
.b b{display:block;font-size:26px}table{border-collapse:collapse;width:100%;font-size:14px}
th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #eee}small{color:#6b7280}</style>
<h1>InternPilot</h1>
<div class="n">
<div class="b">Daily visits<b>${out.visits}</b></div>
<div class="b">Page renders<b>${out.loads}</b></div>
<div class="b">Checks run<b>${out.checks}</b></div>
<div class="b">Browsers<b>${out.visitors}</b></div>
<div class="b">Came back another day<b>${out.returning}</b></div>
</div>
<h2>Where they fall out</h2>
<div class="n">
<div class="b">Opened the example<b>${out.examples}</b></div>
<div class="b">Reached the input<b>${out.focus}</b></div>
<div class="b">Pressed check<b>${out.clicks}</b></div>
<div class="b">Shown a result<b>${out.results}</b></div>
</div>
<table><tr><th>Day</th><th>Visits</th><th>Renders</th><th>Opened example</th><th>Reached input</th><th>Pressed check</th><th>Saw result</th><th>Checks</th></tr>${rows}</table>
<p><small>Counted since ${since ? since.slice(0, 16).replace('T', ' ') + ' UTC' : 'the start'}. A visit is a browser's first page render of the day; renders count every reload, including a phone restoring a background tab. The funnel steps, including opening the example, count a browser once each, the first time it gets there. The example is its own counter: it is not a check and not a result. Anonymous counts only: no IP address, no device details, no posting content.</small></p>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
