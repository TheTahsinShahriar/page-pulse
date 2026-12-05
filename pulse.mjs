// Opens every listed page of a site once (as a full page and as client-navigation data), so a CDN has them cached.
// SITE_URL: the site to visit. Pages come from its sitemap.xml, filtered by PATHS.
const BASE = (process.env.SITE_URL || '').replace(/\/$/, '');
if (!BASE) { console.error('SITE_URL is not set'); process.exit(1); }
const PATHS = /^\/(?:$|home|practice|question-bank|tiks|syllabus|leaderboard|bank\/|series\/|chapter\/|paper\/|cq-bank\/|subject\/)/;
const LANGS = ['bn', 'en'];
const CONCURRENCY = 6;

const xml = await (await fetch(`${BASE}/sitemap.xml`)).text();
const listed = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname).filter((p) => PATHS.test(p));
const pages = [...new Set(['/home', '/practice', '/question-bank', '/tiks', '/syllabus', ...listed])];
const jobs = pages.flatMap((p) => LANGS.flatMap((lang) => [
  { p, headers: { cookie: `locale=${lang}` } },
  { p, headers: { cookie: `locale=${lang}`, RSC: '1' } },
]));

let done = 0, slow = 0, failed = 0;
const t0 = Date.now();
const queue = [...jobs];
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  while (queue.length) {
    const j = queue.shift(), t = Date.now();
    try {
      const r = await fetch(BASE + j.p, { headers: j.headers, signal: AbortSignal.timeout(60_000) });
      await r.arrayBuffer();
      if (!r.ok) failed++;
    } catch { failed++; }
    if (Date.now() - t > 3000) slow++;
    if (++done % 200 === 0) console.log(`${done}/${jobs.length}`);
  }
}));
console.log(`${pages.length} pages, ${jobs.length} requests in ${Math.round((Date.now() - t0) / 1000)}s: ${slow} slow (>3s), ${failed} failed`);
