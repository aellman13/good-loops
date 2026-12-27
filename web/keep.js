// ---- website only: keeping what's saved. It all lives in this browser's storage for the site, which Safari may clear when the site goes unused,
// and which goes with the Home Screen icon if that is deleted. Two defences: ask the browser to protect the storage as soon as there is something
// to lose (Safari tends to agree for a Home Screen app), and remind about a copy when there are new things no copy holds. Nothing leaves the phone.
const keepN = () => ['routes', 'places'].reduce((n, c) => n + Object.keys(saved[c] || {}).length, 0), KEEP_NEW = 3, KEEP_GAP = 7 * 864e5;
let kept = null; // true once the browser has agreed not to clear the storage
async function keepAsk() { try { if (!keepN() || !navigator.storage?.persist) return; kept = await navigator.storage.persisted() || await navigator.storage.persist(); } catch {} }
const keepDue = () => { const b = LS.get('bak', {}), n = keepN() - (b.n || 0); return n >= KEEP_NEW && Date.now() - (b.ask || 0) > KEEP_GAP ? n : 0; };
const keepAgo = t => { const d = Math.floor((Date.now() - t) / 864e5); return d < 1 ? 'today' : d === 1 ? 'yesterday' : d < 60 ? `${d} days ago` : `${Math.round(d / 30)} months ago`; };
// one line for Settings: what protects the saved things, and how old the copy is
function keepSay() {
  const b = LS.get('bak', {}), n = keepN(), fresh = Math.max(0, n - (b.n || 0));
  const copy = !n ? '' : b.t ? ` Last copy: ${keepAgo(b.t)}${fresh ? `, ${fresh} new since` : ''}.` : ' No copy made yet.';
  return `Everything is saved on this phone only.${kept ? ` ${keepWho()} has agreed not to clear it.` : n ? ` ${keepWho()} can clear it if the app goes unused for weeks.` : ''}${n ? ' Deleting the app’s icon erases it.' : ''}${copy}`;
}
function keepNudge() { const n = keepDue(); if (!n) return; LS.set('bak', { ...LS.get('bak', {}), ask: Date.now() }); const c = k => Object.keys(saved[k] || {}).length, w = (k, t) => c(k) ? [`${c(k)} ${t}${c(k) > 1 ? 's' : ''}`] : [], L = [...w('routes', 'route'), ...w('places', 'place')]; if (!L.length) return; keepUp = true; tip(`${L.join(' and ')} ${L.length > 1 || c('routes') + c('places') > 1 ? 'are' : 'is'} saved on this phone only${(LS.get('bak', {}).n || 0) ? `, ${n} since your last copy` : ''}.`, 'Save a copy', () => { keepUp = false; tip(''); keepDone(); backup(); }, true); }
let keepUp = false; // the reminder belongs to the Saved screen: it goes when you leave
const keepDone = () => LS.set('bak', { t: Date.now(), n: keepN(), ask: Date.now() }), keepWho = () => iPhone ? 'Safari' : 'The browser';
{ const put = store.put.bind(store); store.put = (c, id, v) => { const first = !keepN(); put(c, id, v); if (first || kept === null) keepAsk(); }; }
view.addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (!d) return; if (keepUp && d.a !== 'saved') { keepUp = false; tip(''); } if (d.w === 'backup') keepDone(); if (d.a === 'saved' || d.w === 'settings' || d.w === 'backup') setTimeout(() => { if (d.a === 'saved') keepNudge(); const el = document.getElementById('keepsay'); if (el) el.textContent = keepSay(); }, 60); });
keepAsk().then(() => { const el = document.getElementById('keepsay'); if (el) el.textContent = keepSay(); });
