# The duplicate-wording check

**What it answers:** has this exact wording been posted somewhere else?

**How it runs:** on demand. The result screen shows a "Search the wording" button; nothing is
searched until the student presses it, because the search costs a request and about ten seconds.

**The chain:**

1. `pickPhrase()` in `verify.js` takes a seven-word window from the posting text, preferring words
   that are long and specific (a window full of "and the for" is worthless as a search query).
2. The window goes to the search proxy as `GET ?q=<phrase>`.
3. The proxy is a Cloudflare Worker at
   `https://internpilot-search.murad-pasha-2003.workers.dev/`, which holds the Serper API key as an
   encrypted secret and returns `{ results: [{ url, title, snippet }] }`. The key never reaches the
   browser.
4. `searchDuplicates()` keeps a result only when the result's own snippet carries at least five
   consecutive words of the phrase, word for word. Search engines match loosely, so without this
   step a generic HR sentence would "match" unrelated sites. Domains already in the posting (and
   the posting's own domain) are excluded.

**What it reports:** `ok` when nothing carried the wording, `info` for one to three other sites,
`warn` for four or more. The detail line always says the search only looks at the first page of
results, so it is evidence, not proof.

**Known limits:** only indexed pages are visible; the snippet is what is checked, not the whole
page, because most job boards block automated readers; a phrase that Google does not index verbatim
will come back as "not found" even when a copy exists.

**If the proxy is down:** the signal says "not checked" with the reason. It never guesses.
