# InternPilot

Check an internship posting before you send your CV. Built for Egyptian students, no account needed.

**Live:** https://muradpasha2003.github.io/internpilot/

## What it does

1. **Verification.** Paste a link or the text of a posting. InternPilot checks what it can actually check, and says plainly what it could not check.
   - the posting domain: registered or not, how old (RDAP)
   - the contact email: free mailbox vs company domain, mail server present (DNS MX), domain age
   - the employer: website live, name mentioned, or no employer named at all
   - the posting age: JSON-LD `datePosted`, a "posted N days ago" line, or the earliest Wayback snapshot
   - wording: fees or deposits, chat-app-only application, urgency plus other flags, pay claims
   - the same text posted elsewhere: on demand, a seven-word window of the posting is searched through a small Cloudflare Worker that holds the search key server-side, and a page only counts when its snippet carries the wording word for word. See `docs/duplicate-check.md`
2. **Tracker.** Every application with its deadline and status, stored in the browser (`localStorage`), with JSON export and import.
3. **Odds.** One honest read on your chances, from the requirements in the posting against the profile you enter (year, major, skills, experience).

## Not in scope

- No auto-applying and no CV generation.
- No login. No backend. Nothing is sent to a server of ours.

## Known limits

- Wuzzuf, LinkedIn, Bayt and similar boards block automated readers, so a link to those gives domain-level checks only. Pasting the text unlocks the email and wording checks. The app says this rather than pretending it read the page.
- Cross-site duplicate detection only sees the first page of Google results and only the snippets, because most boards block automated readers. If the search proxy is down, the signal says "not checked" with the reason.
- `.eg` domains have no public RDAP, so their registration age cannot be read.
- When a direct fetch is blocked by CORS, the page is read through a public text reader (`r.jina.ai`), which means the URL you check is sent to that reader.

## Files

- `index.html`, `styles.css`, `app.js` — UI, storage, tracker
- `verify.js` — the verification engine (no dependencies; runs in the browser and in Node)
- `worker.js` — the Cloudflare Worker behind the duplicate search and the anonymous counters, kept here as the source of what is deployed. It is deployed by hand from the Cloudflare dashboard, not by CI, so the dashboard copy is the one that runs; its bindings (search key, stats KV namespace, stats token) are set there and not in the file.
- `tests/run.mjs` — runs the engine against real sources and sample postings

## Run locally

```bash
python3 -m http.server 8080   # then open http://localhost:8080
node tests/offline.mjs        # what CI runs: pure functions, no network
node tests/run.mjs            # live checks against real sources, prints what it found
```

`tests/offline.mjs` is the gate. It asserts the parsing, the wording signals, the odds arithmetic
and the domain helpers, with `fetch` replaced by something that throws, so a function that starts
reaching for the network fails the suite instead of going quiet. `tests/run.mjs` calls RDAP, DNS
and a public text reader, so it is not in CI: a check that goes red because somebody else's service
had a bad minute is worse than no check.
