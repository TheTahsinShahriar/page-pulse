// Opens every listed page of a site once (as a full page and as client-navigation data), so a CDN has them cached.
// SITE_URL: the site to visit. GROUP: which pages (from its sitemap.xml) to open, see GROUPS.
const BASE = (process.env.SITE_URL || '').replace(/\/$/, '');
if (!BASE) { console.error('SITE_URL is not set'); process.exit(1); }
const GROUPS = {
  browse: /^\/(?:bank|series|chapter|paper|cq-bank|subject)\//, // daily
  exams: /^\/exam\//, // weekly
};
const PATHS = GROUPS[process.env.GROUP || 'browse'];
if (!PATHS) { console.error(`GROUP must be one of: ${Object.keys(GROUPS).join(', ')}`); process.exit(1); }
const LANGS = (process.env.LANGS || 'bn').split(','); // the default language; others fill as people use them
const CONCURRENCY = 6;

const xml = await (await fetch(`${BASE}/sitemap.xml`)).text();
const listed = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname).filter((p) => PATHS.test(p));
const pages = new Set(listed);
// pages the sitemap leaves out but listing pages link to (a bank's sets open /series/<id>/chapters): one level down
for (const hub of listed.filter((p) => /^\/bank\//.test(p))) {
  try {
    const html = await (await fetch(BASE + hub, { signal: AbortSignal.timeout(60_000) })).text();
    for (const m of html.matchAll(/href="(\/[^"#?]+)"/g)) if (PATHS.test(m[1])) pages.add(m[1]);
  } catch { /* skip */ }
}
// only the data a tap in the app fetches (client navigation), in each language
const jobs = [...pages].flatMap((p) => LANGS.map((lang) => ({ p, headers: { cookie: `locale=${lang}`, RSC: '1' } })));

let done = 0, slow = 0, failed = 0;
const t0 = Date.now();
const queue = [...jobs];
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  while (queue.length) {
    const j = queue.shift(), t = Date.now();
    // a failed or timed-out request is tried again (up to 3 times, waiting a little longer each time)
    let ok = false;
    for (let attempt = 0; attempt < 3 && !ok; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, 5000 * attempt));
      try {
        const r = await fetch(BASE + j.p, { headers: j.headers, signal: AbortSignal.timeout(60_000) });
        await r.arrayBuffer();
        ok = r.ok || r.status === 404;
      } catch { /* retry */ }
    }
    if (!ok) failed++;
    if (Date.now() - t > 3000) slow++;
    if (++done % 200 === 0) console.log(`${done}/${jobs.length}`);
  }
}));
if (failed) process.exitCode = 1; // shows as a failed run (GitHub emails you)
console.log(`${pages.size} pages, ${jobs.length} requests in ${Math.round((Date.now() - t0) / 1000)}s: ${slow} slow (>3s), ${failed} failed`);
