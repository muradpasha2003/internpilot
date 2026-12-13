/**
 * Runtime configuration.
 *
 * SEARCH_ENDPOINT is the URL of a small server-side proxy that holds a search
 * API key and returns { results: [{ url, title, snippet }] }. A static page
 * cannot hold a key, so this stays empty until such a proxy exists. While it is
 * empty, the duplicate-text check does not run and the app says "not checked"
 * rather than guessing. The contract is in docs/duplicate-check.md.
 */
export const SEARCH_ENDPOINT = 'https://internpilot-search.murad-pasha-2003.workers.dev/';
