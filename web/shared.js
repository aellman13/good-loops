// ---- trail feedback shared with everyone who uses the app. What leaves the phone: the trail's name, its place to about half a mile, and the words tapped.
// Never the run, where it started, the note, or a name. Ratings of streets have no trail name, so they stay on the phone.
const SHARE = '__SHARE__', crowdOf = LS.get('crowd', {}); let crowdV = 0, crowdN = 0; // { "41,-74": { t, L: [{ at, day, ks, up, say, was, why, off }] } }
const crowdAll = () => Object.values(crowdOf).flatMap(c => c.L); crowdN = SHARE ? crowdAll().length : 0;
// Squares of one degree within half a degree of a place, so a trail over the line is still found.
const crowdCells = (la, lo) => [...new Set([-.4, .4].flatMap(a => [-.4, .4].map(b => Math.floor(la + a) + ',' + Math.floor(lo + b))))];
async function crowdGet(la, lo) {
  if (!SHARE) return; const now = Date.now(), W = crowdCells(la, lo).filter(k => !(now - crowdOf[k]?.t < 36e5)); if (!W.length) return;
  await Promise.all(W.map(async k => { try { const a = await fetch(`${SHARE}/near?c=${k}`, { signal: AbortSignal.timeout(8000) }); if (a.ok) crowdOf[k] = { t: now, L: await a.json() }; } catch { } }));
  crowdV++; crowdN = crowdAll().length; const K = Object.entries(crowdOf).sort((a, b) => b[1].t - a[1].t); for (const [k] of K.slice(8)) delete crowdOf[k]; LS.set('crowd', crowdOf); return true;
}
const crowdSoon = (la, lo) => Promise.race([crowdGet(la, lo), new Promise(ok => setTimeout(ok, 1500))]); // never holds up a search
// What other runners said about a trail, boiled down to one opinion. A row counts when most of them say it; with several runners, at least two must.
const crowdMemo = new Map(); let crowdMemoV = -1;
function crowd(K, at) {
  if (!SHARE || !crowdN || !K.length) return null; if (crowdMemoV !== crowdV) { crowdMemoV = crowdV; crowdMemo.clear(); } const id = K.join('|') + at.map(v => v.toFixed(2)); if (crowdMemo.has(id)) return crowdMemo.get(id);
  const L = crowdAll().filter(z => z.ks.some(k => K.includes(k) && nearBy(k, z.at, at))), n = L.length; let o = null;
  if (n) {
    const need = n === 1 ? 1 : Math.max(2, n / 2), most = f => { const c = {}; for (const z of L) for (const v of f(z)) c[v] = (c[v] || 0) + 1; return Object.entries(c).filter(e => e[1] >= need).sort((a, b) => b[1] - a[1]).map(e => e[0]); }, avg = L.reduce((a, z) => a + z.up, 0) / n, say = {}, was = {};
    for (const k of ['foot', 'hill', 'cars', 'ppl']) { const v = most(z => z.say[k] ? [z.say[k]] : [])[0]; if (v) say[k] = v; } const s = most(z => z.say.surf || []); if (s.length) say.surf = s;
    const M = L.map(saidMud), y = M.filter(v => v === 1).length, d = M.filter(v => v === 0).length; if (y && y >= d) say.wet = 'muddy'; else if (d > 1) { say.wet = 'dry'; was.wet = 'muddy'; }
    o = { L, crowd: n, all: new Set(L.map(z => z.up)).size === 1, up: avg > .33 ? 1 : avg < -.33 ? -1 : 0, say, was, why: most(z => z.why).filter(k => k !== 'slip' || say.wet !== 'dry'), t: Math.max(...L.map(z => z.day)) * 864e5 + 432e5 };
  }
  crowdMemo.set(id, o); return o;
}
// ---- sending. One voice per trail per phone: saying it again replaces it. Kept in a queue until it gets through.
const shareId = ks => { const k = [...ks].sort()[0], m = LS.get('shareids', {}); if (!m[k]) { m[k] = Array.from(crypto.getRandomValues(new Uint8Array(12)), v => v.toString(16).padStart(2, '0')).join(''); LS.set('shareids', m); } return m[k]; };
function runSpot(r) { // a point on the named trail itself, never where the run started
  const N = new Set(pathsOf(r).names), I = r.E.map((e, i) => N.has(G.names[G.edges.n[e]]) ? i : -1).filter(i => i >= 0); if (!I.length) return null; return ll(...r.P[r.at[I[I.length >> 1]]]).map(v => Math.round(v * 100) / 100);
}
function shareIt(q, gone) {
  if (!SHARE || !q?.ks?.length) return; const at = q.tat || (q.pts ? null : q.at); if (!at) return; const id = shareId(q.ks), Q = LS.get('shareq', {});
  Q[id] = gone ? { id, gone: 1 } : { id, ks: q.ks, la: Math.round(at[0] * 100) / 100, lo: Math.round(at[1] * 100) / 100, up: q.up, say: q.say || {}, was: q.was || {}, why: q.why || [], off: q.off || [] }; LS.set('shareq', Q); shareSend();
}
let sending = false;
async function shareSend() {
  if (!SHARE || sending) return; sending = true;
  try {
    for (let n = 0; n < 20; n++) {
      const [id, z] = Object.entries(LS.get('shareq', {}))[0] || []; if (!id) break; const a = await fetch(SHARE + '/say', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(z), signal: AbortSignal.timeout(8000) });
      if (!a.ok && a.status !== 400) break; const Q = LS.get('shareq', {}); if (JSON.stringify(Q[id]) === JSON.stringify(z)) { delete Q[id]; LS.set('shareq', Q); } // changed meanwhile: send again
    }
  } catch { } sending = false;
}
if (SHARE) { addEventListener('online', shareSend); setTimeout(shareSend, 3000); }
