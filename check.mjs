// Is a new version of the site live? Prints a fingerprint of its build files (they change with every deploy).
const BASE = (process.env.SITE_URL || '').replace(/\/$/, '');
const html = await (await fetch(`${BASE}/question-bank`, { signal: AbortSignal.timeout(60_000) })).text();
const files = [...new Set([...html.matchAll(/\/_next\/static\/[^"'\s]+\.(?:js|css)/g)].map((m) => m[0]))].sort();
const { createHash } = await import('node:crypto');
console.log(createHash('sha1').update(files.join('\n')).digest('hex').slice(0, 16));
