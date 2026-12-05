// The newest successful production deploy of the watched repo (WATCH_REPO, read with WATCH_TOKEN): prints its id, or nothing.
const H = { Authorization: `Bearer ${process.env.WATCH_TOKEN}`, Accept: 'application/vnd.github+json' };
const api = (p) => fetch(`https://api.github.com/repos/${process.env.WATCH_REPO}${p}`, { headers: H }).then((r) => {
  if (!r.ok) throw new Error(`${r.status} ${p}`);
  return r.json();
});
for (const d of await api('/deployments?environment=Production&per_page=5')) {
  const [s] = await api(`/deployments/${d.id}/statuses?per_page=1`);
  if (s?.state === 'success') { console.log(d.id); break; }
}
