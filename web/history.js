// ---- website only: the phone's back button goes back one screen, and reopening returns to the route you had open.
// `path` mirrors the browser's own history, one entry per screen. Every change of screen ends in placeSync, which adds an
// entry for a new screen, or steps back when the screen is one you came through. An entry is added at the tap, as a
// "wait" that becomes the results later, because Safari's back button skips entries that no tap made.
const PLACE_FOR = 12 * 36e5; // how long a route is remembered after you leave
let path = [], pathAt = 0, pathTok = uid(), pathMove = false, pathSelf = false, pathOwed = 0, pathLater = 0, waits = 0, waitCut = false, placeOld = null, placeT = 0;
const placeKey = () => waits > 0 && !waitCut || making || busy ? 'wait' : (opening && screen === 'plan' ? 'open' : screen + (screen === 'trail' ? '|' + (tIt ? trailId(tIt) : '') : screen !== 'detail' ? '' : edit ? '|edit' : pop ? '|pop' : sec ? '|' + sec : '')) + ($('#sv').hidden ? '' : '|photo');
const placeSnap = () => ({ screen, sec, sel, opening, routes, undo, lost, hint, searched, region: S.region, tIt, tPar });
const placeState = i => ({ tok: pathTok, i });
function placeWait() { waits++; placeSync(); }
function placeDone() { waits = Math.max(0, waits - 1); if (!waits) waitCut = false; placeSync(); }
// Entries for a reopened route are added at the first tap, for the same reason.
function placeOwed() { while (pathOwed) { history.pushState(placeState(path.length - pathOwed), ''); pathOwed--; } }
function placeSync() {
  if (!path.length || pathMove || pathSelf) return; clearTimeout(pathLater); const k = placeKey(), cur = path[pathAt], j = path.slice(0, pathAt).findLastIndex(p => p.k === k);
  if (k === cur.k) { cur.s = placeSnap(); return placeKeep(); }
  if (cur.k === 'wait' && j >= 0) { pathLater = setTimeout(() => { if (path[pathAt].k === 'wait' && placeKey() === k) placeJump(j); }, 300); return; } // it may be about to wait again
  if (cur.k !== 'wait' && j >= 0 && k !== 'wait') return placeJump(j);
  placeOwed(); if (cur.k === 'wait') { path[pathAt] = { k, s: placeSnap() }; path.length = pathAt + 1; history.replaceState(placeState(pathAt), ''); }
  else { path.length = pathAt + 1; path.push({ k, s: placeSnap() }); history.pushState(placeState(++pathAt), ''); }
  placeKeep();
}
function placeJump(j) { placeOwed(); const n = j - pathAt; pathAt = j; path[j] = { k: path[j].k, s: placeSnap() }; pathSelf = true; history.go(n); placeKeep(); }
addEventListener('popstate', async e => {
  if (!path.length) return; if (pathSelf) { pathSelf = false; return placeSync(); } clearTimeout(pathLater);
  if (path[pathAt].k === 'wait') { waitCut = waits > 0; going++; hintTok++; busy = false; trip.busy = ''; making?.stop(); tip(''); }
  const i = e.state?.tok === pathTok ? e.state.i : -1; if (!path[i]) { path = [{ k: 'open', s: { ...placeSnap(), screen: 'plan', opening: true } }]; pathAt = 0; history.replaceState(placeState(0), ''); } else pathAt = i;
  await placeShow(path[pathAt].s); placeSync();
});
async function placeShow(s) {
  pathMove = true; const was = screen, step = sec === 'work'; try {
    if (!$('#sv').hidden) { $('#sv').hidden = true; $('#sv').innerHTML = ''; } if (xsel) xcard(null); if (mode || edit) setMode(''); pop = null; edit = false;
    if (s.region !== S.region && REG[s.region]) await load(s.region);
    ({ screen, sel, opening, lost, hint, searched } = s); tIt = s.tIt || null; tPar = s.tPar || null; if (screen === 'trail' && !tIt) screen = 'trails'; if (screen === 'trails' && !tl.L) trailsFind().catch(() => {}); routes = s.routes; undo = s.undo; if ((screen === 'results' || screen === 'detail') && !R()) { screen = 'plan'; opening = !S.start; }
    sec = screen === 'detail' ? s.sec : ''; $('#sheet').classList.remove('min'); render(); if (sec === 'work') stepShow(); $('#sheet').scrollTop = 0; draw();
    if (was !== screen || step) requestAnimationFrame(() => { size(); if (screen === 'detail') fit(R().P); else if (screen === 'results') fitAll(); else if (screen === 'trail') trailFit(); else if (screen === 'trails') trailsFit(); });
  } finally { pathMove = false; }
}
// What is kept: the routes on show and the screens behind them. Only a list of routes or an open route counts as a place.
const PLACE_SKIP = new Set(['sx', 'cum', 'badge', 'gm', 'pts', 'parts', 'ran', 'ranE', 'ranV', 'waysNo']);
function placeKeep() { clearTimeout(placeT); placeT = setTimeout(placeWrite, 400); }
function placeWrite() {
  clearTimeout(placeT); placeT = 0; if (!path.length) return; const c = path[pathAt]; if (c.k === 'wait') return;
  if ((screen !== 'results' && screen !== 'detail') || !R()) { try { localStorage.removeItem('gl:place'); } catch {} return; }
  const light = path.slice(0, pathAt + 1).map(({ k, s }) => ({ k, s: { screen: s.screen, sec: s.sec, sel: s.sel, opening: s.opening, own: s.routes === routes } }));
  try { localStorage.setItem('gl:place', JSON.stringify({ t: Date.now(), v: myCode, tok: pathTok, region: S.region, n: G.edges.a.length, sel, routes, lost, searched, hint: hint || [], path: light }, (k, v) => PLACE_SKIP.has(k) ? undefined : v)); } catch {}
}
addEventListener('pagehide', placeWrite); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') placeWrite(); });
// Called once, when the first map is ready. True when it put a route back on the screen.
function placeBack() {
  if (path.length) return false; history.scrollRestoration = 'manual'; const p = placeOld; placeOld = null; placeStale = false;
  const fresh = () => { path = [{ k: 'open', s: placeSnap() }]; pathAt = 0; history.replaceState(placeState(0), ''); return false; };
  if (!p || p.region !== S.region || p.n !== G.edges.a.length || !(Date.now() - p.t < PLACE_FOR)) return fresh();
  try {
    routes = p.routes; placeStale = p.v !== myCode; for (const r of routes) { r.cum = cumul(r.P); if (!r.ways?.L) r.ways = undefined; } lost = p.lost; searched = p.searched; hint = p.hint; undo = []; sel = p.sel; const last = p.path.at(-1), same = history.state?.tok === p.tok && history.state.i < p.path.length;
    // Same tab reloaded: its history is still there, so entries keep their numbers. Otherwise the way back is laid again.
    const L = p.path.map(({ k, s }) => ({ k: k.replace(/\|(photo|pop|edit)/g, ''), s: { ...placeSnap(), ...s, ...(s.own || !/^(results|detail)$/.test(s.screen) ? {} : { screen: 'plan', opening: true }) } })).filter((z, i, a) => same || !i || z.k !== 'wait' && z.k !== a[i - 1].k);
    path = L; pathAt = L.length - 1; if (same) { pathTok = p.tok; const d = pathAt - history.state.i; if (d > 0) { path.splice(history.state.i, d); pathAt = history.state.i; } } else { history.replaceState(placeState(0), ''); pathOwed = pathAt; }
    screen = last.s.screen; opening = false; sec = screen === 'detail' && SECS[last.s.sec] ? last.s.sec : ''; render(); if (sec === 'work') stepShow(); requestAnimationFrame(() => { size(); fit(screen === 'detail' ? R().P : routes.flatMap(q => q.P)); }); return true;
  } catch { placeStale = false; path = []; routes = []; sel = -1; sec = ''; screen = 'plan'; opening = true; pathOwed = 0; return fresh(); }
}
// Routes that an older copy of the app planned are planned again once the map is ready, and the one on screen is found among the new ones.
// A route that is saved, named, edited, or made for a workout is left as it is.
let placeStale = false;
async function placeFresh() {
  if (!placeStale || busy) return; placeStale = false; const r = R(), on = screen; if (!r || on !== 'results' && on !== 'detail' || r.id || r.name || r.note || r.wk || !(r.want || r.pick) || !!r.fin !== oneWay()) return;
  const keepR = { routes, sel, lost, searched, hint }, miles = S.miles, i = r.ways?.i || 0, car = i ? r.ways.L[0] : r, was = sec; if (car.want) S.miles = car.want; sec = ''; let ok = false;
  try { await findLoops(); ok = screen === 'results' && routes.length > 0; } catch { } S.miles = miles; keep();
  if (!ok) { busy = false; ({ routes, sel, lost, searched, hint } = keepR); msg = ''; go(on); sec = was; render(); requestAnimationFrame(() => fit(on === 'detail' ? R().P : routes.flatMap(q => q.P))); return tip('This route was planned by an older version of the app. Find routes again for a fresh one.'); }
  if (car.mins && car.spot) for (const q of routes) if (!q.mins && hyp2(...q.P[0], ...car.P[0]) < 250) Object.assign(q, { mins: car.mins, spot: car.spot, spotSoft: car.spotSoft, spotInfo: car.spotInfo, from: car.from, fromN: car.fromN, ways: undefined }); // planned from the lot: still a drive
  const same = q => (trailKey(q.trailOf || q.trailName) === trailKey(car.trailOf || car.trailName) ? 2 : 0) + (!q.mins === !car.mins ? 1 : 0) + (q.pick === car.pick ? .5 : 0) + (hyp2(...q.P[0], ...car.P[0]) < 250 ? 1 : 0) - Math.abs(q.miles - car.miles) / 10, L = routes.map((q, j) => [same(q), j]).sort((a, b) => b[0] - a[0]);
  if (on === 'detail' && L[0][0] >= 2.5) { sel = L[0][1]; go('detail'); if (i) { await waysAsk(); const w = R().ways; if (w?.L) wayTo(Math.min(i, w.L.length - 1)); } requestAnimationFrame(() => fit(R().P)); }
  tip('The app was updated, so this was planned again.');
}
function mapReady(id) { if (id !== S.region) return; placeFresh(); waysAsk(); }
// The route screen's own Back: to the list it came from.
function placeFrom(r) { const L = path.slice(0, pathAt + 1).map(p => p.k), a = L.lastIndexOf('saved'), b = L.lastIndexOf('results'); return a > b || b < 0 && r.id ? 'saved' : b >= 0 ? 'results' : 'plan'; }
addEventListener('click', placeOwed, true);
new MutationObserver(placeSync).observe(view, { childList: true }); new MutationObserver(placeSync).observe($('#sv'), { attributes: true, attributeFilter: ['hidden'] });
