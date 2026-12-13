/**
 * Runtime configuration.
 *
 * The page never holds an API key: both URLs below point at the same small
 * Cloudflare Worker, which keeps the search key as an encrypted secret.
 *
 *   SEARCH_ENDPOINT  GET  ?q=<phrase>  ->  { results: [{ url, title, snippet }] }
 *   STATS_ENDPOINT   POST { t: 'load' | 'check', vid: '<random id>' }
 *
 * The stats endpoint counts page loads, checks run and returning browsers with
 * an anonymous random id kept in the browser. No IP address, no device details
 * and no posting content is stored. Counts live in Workers KV and nowhere else.
 */
export const SEARCH_ENDPOINT = 'https://internpilot-search.murad-pasha-2003.workers.dev/search';
export const STATS_ENDPOINT = 'https://internpilot-search.murad-pasha-2003.workers.dev/hit';
