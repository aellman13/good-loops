// ---- website only: "Ran it". A thumbs up or down, a note, and the parts to avoid. Kept on this phone like saved routes, never sent anywhere.
// saved.runs: id -> { t, up: 1 or -1, note, name, miles, region, map, E, s, laps, fin, line, id, bad: [{ n, d, p: [[lat, lon], ...] }] }. Places are kept as lat and lon so they hold on any map.
const LIKED = 'You liked this', NOPE = 'You didn’t like this', thumb = (up, w = 22) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"${up > 0 ? '' : ' style="transform:scale(1,-1)"'}><path d="M7 11v9H3v-9zM7 11l4-8c1.7 0 2.7 1.2 2.4 2.8L12.8 9H19c1.3 0 2.2 1.2 1.9 2.4l-1.7 7c-.2 1-1 1.6-2 1.6H7"/></svg>`;
const runDay = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
const thin5 = r => { const T = (r.cum ||= cumul(r.P)).at(-1), n = Math.max(2, Math.round(T / 40)); return Array.from({ length: n + 1 }, (_, i) => ll(...at(r, T * i / n)).map(v => Math.round(v * 1e5) / 1e5)); };
let runsV = 0; const runsAll = () => Object.entries(saved.runs || {}).sort((a, b) => b[1].t - a[1].t), putRun = (id, v) => { runsV++; store.put('runs', id, v); }, dropRun = id => { runsV++; store.del('runs', id); };
// ---- is this route one that was rated? The two sides of a road count as the same, and so does running it the other way round.
const cellsOf = P => { const s = new Set(); for (const [x, y] of P) s.add(Math.floor(x / 35) + '_' + Math.floor(y / 35)); return [...s]; }, spread = C => { const s = new Set(); for (const c of C) { const [a, b] = c.split('_').map(Number); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) s.add((a + i) + '_' + (b + j)); } return s; };
let runShapes = { v: -1, M: null, L: [] };
function shapes() {
  if (runShapes.v === runsV && runShapes.M === M) return runShapes.L;
  const L = runsAll().map(([id, q]) => { const P = (q.pts || []).map(p => toXY(...p)); if (!P.length || !G) return null; const c = cellsOf(P); return { id, q, c, near: spread(c), at: P[0] }; }).filter(Boolean); runShapes = { v: runsV, M, L }; return L;
}
function ranOf(r) {
  if (r.ranV === runsV && r.ranE === r.E) return r.ran; r.ranV = runsV; r.ranE = r.E; r.ran = null; if (!runsAll().length) return null;
  const T = (r.cum ||= cumul(r.P)).at(-1), c = cellsOf(Array.from({ length: Math.ceil(T / 25) }, (_, i) => at(r, i * 25))), near = spread(c), part = (a, b) => a.filter(z => b.has(z)).length / Math.max(1, a.length);
  for (const z of shapes()) if (Math.abs(z.q.miles - r.miles) < Math.max(1, r.miles * .25) && part(c, z.near) > .85 && part(z.c, near) > .85) return r.ran = { id: z.id, ...z.q }; return null; // the newest verdict wins
}
const ranTag = r => { const q = ranOf(r); return q ? [q.up > 0 ? 0 : 9, q.up > 0 ? LIKED : NOPE, q.up > 0 ? 'ok' : 'bad'] : null; };
const ranLine = r => { const q = ranOf(r); return q ? `<p class="ranl"><button data-sec="ran" class="${q.up > 0 ? 'ok' : 'bad'}">${thumb(q.up, 18)} ${q.up > 0 ? LIKED : NOPE}, ${runDay(q.t)}</button>${q.why?.length || q.note ? `<span class="dim">${[whySay(q.why), esc(q.note)].filter(Boolean).join('. ')}</span>` : ''}</p>` : ''; };
const badPts = () => runsAll().flatMap(([, q]) => (q.bad || []).flatMap(b => b.p.map(p => toXY(...p)))), badCount = () => runsAll().reduce((n, [, q]) => n + (q.bad?.length || 0), 0);
const forgetBad = () => { for (const [id, q] of runsAll()) if (q.bad?.length) putRun(id, { ...q, bad: [] }); };
// ---- rating the open route
let rating = null; // { id, r } of the run being rated on this screen
function runNow(r) { if (rating?.r === r && saved.runs[rating.id]) return saved.runs[rating.id]; const q = ranOf(r); rating = q ? { id: q.id, r } : null; return q ? saved.runs[q.id] : null; }
function rate1(r, x) { // a verdict on a run from more than two days ago is a new run
  let q = runNow(r); if (x.up && q && Date.now() - q.t > 1728e5) q = null;
  if (!q) { rating = { id: uid(), r }; q = { t: Date.now(), up: 1, note: '', name: r.name || label(r, sel), miles: r.miles, region: S.region, map: M.date, E: JSON.stringify(r.E), s: r.s, laps: r.laps || 1, lapName: r.lapName, fin: r.fin, spot: r.spot, trailOf: r.trailOf, ks: runNames(r), mins: r.mins, pts: thin5(r), line: lineOf(r), ...workPlace(r), why: [], bad: [], ...(r.id ? { id: r.id } : {}) }; }
  putRun(rating.id, { ...q, ...(x.up && x.up !== q.up ? { why: [] } : {}), ...x, ...(x.up > 0 ? { bad: [] } : {}) }); LS.set('asked', null); askShow();
}
const runNames = r => [...new Set(routeNames(r).map(tKey))]; // the trails this verdict holds for
function ranView(r) {
  const q = runNow(r), b = q?.bad || [];
  return `<div class="row two">${[[1, 'Liked it'], [-1, 'Didn’t like it']].map(([u, t]) => `<button class="alt" data-ru="${u}" aria-pressed="${q?.up === u}">${thumb(u)} ${t}</button>`).join('')}</div>
  ${q ? whyChips(q.up, q.why) + (q.why?.length && q.ks?.length ? `<p>This counts for the whole of ${esc(r.trailOf || pathsOf(r).names[0])}${q.up < 0 && q.why.every(k => WETWHY.has(k)) ? ', whenever the ground is wet' : ''}.</p>` : '') : ''}
  ${!q ? `<p class="dim">${r.wk ? 'How was the spot for your workout? Good ones come up first next time.' : 'Liked routes come back marked.'} Stays on this phone.</p>` : q.up < 0 ? `<p><b>Tap the parts to avoid on the map.</b> ${b.length ? 'New routes will go around them.' : r.wk ? 'With none tapped, this spot just ranks lower for workouts.' : q.why?.length && q.ks?.length ? '' : 'With none tapped, this route just ranks lower.'}</p>${b.length ? `<div class="chips">${b.map((z, i) => `<button data-rb="${i}" aria-label="Stop avoiding ${esc(z.n || 'this path')}">${esc(z.n || 'Path')}, mile ${(z.d / MI).toFixed(1)} ×</button>`).join('')}</div>` : ''}` : `<p>${r.wk ? 'Saved. This spot will rank higher for your next workout like this.' : 'Saved. It will come back marked, and rank a little higher.'}</p>`}
  ${q ? `<label for="rn">Note</label><input class="in" id="rn" value="${esc(q.note || '')}" placeholder="${q.up > 0 ? 'Great at 7am' : 'Too many strollers'}"><button class="txt" data-w="unran">Remove this rating</button>` : ''}`;
}
// The stretch around a tapped point: the same street, about 700 ft at most.
function ranTap(x, y) {
  const r = screen === 'detail' && sec === 'ran' && !pop && R(), q = r && runNow(r); if (!q || q.up > 0) return false; const h = onRoute(r, x, y); if (h.h > 26) return false;
  const c = r.cum, g = G.edges.n; let i = 0; while (i < r.E.length - 1 && c[r.at[i + 1]] < h.d) i++; let a = i, b = i + 1; const L = () => c[r.at[b]] - c[r.at[a]], n = g[r.E[i]]; while (a > 0 && g[r.E[a - 1]] === n && L() < 220) a--; while (b < r.E.length && g[r.E[b]] === n && L() < 220) b++;
  const p = []; for (let k = a; k < b; k++) p.push(ll(...at(r, (c[r.at[k]] + c[r.at[k + 1]]) / 2)).map(v => Math.round(v * 1e5) / 1e5)); const had = (q.bad || []).findIndex(z => z.p.some(u => p.some(v => u[0] === v[0] && u[1] === v[1])));
  rate1(r, { bad: had >= 0 ? q.bad.filter((_, k) => k !== had) : [...(q.bad || []), { n: G.names[n] || '', d: c[r.at[a]], p }] }); render(); draw(); return true;
}
function ranMarks() { // avoided parts of the route on screen, in black with white dashes
  const r = screen === 'detail' && R(), q = r && !edit && (sec === 'ran' ? runNow(r) : ranOf(r)); if (!q?.bad?.length) return; const B = q.bad.flatMap(z => z.p.map(p => toXY(...p))), c = r.cum;
  r.E.forEach((e, i) => { const a = c[r.at[i]], b = c[r.at[i + 1]], m = at(r, (a + b) / 2); if (!B.some(p => Math.hypot(p[0] - m[0], p[1] - m[1]) < 3)) return; const P = slice(r, a, b); line(P, 11, '#13201b'); line(P, 3, '#fff', 1, [5, 7]); });
}
// ---- liked routes come back when the start and distance fit. Drives count too when a drive is allowed.
async function likedBack(o, lim) {
  if (o.include?.length || o.area) return []; const seen = [], out = [];
  for (const z of shapes()) {
    const q = z.q; if (seen.some(s => z.c.filter(c => s.has(c)).length > z.c.length * .8)) continue; seen.push(z.near); if (q.up < 0 || q.fin || q.wkp || Math.abs(q.miles - o.miles) > 1) continue; // an older thumbs up doesn't outvote a newer thumbs down
    const d = Math.hypot(z.at[0] - o.start[0], z.at[1] - o.start[1]), m = d < 300 ? 0 : mins([0, ...z.at]); if (m > lim) continue; const r = await ranRoute(q); if (!r) continue;
    out.push(Object.assign(r, m ? { mins: m, spot: q.spot || q.name } : { mins: undefined, spot: undefined })); if (out.length === 2) break;
  }
  return out;
}
async function ranRoute(q) { // the rated route on the map that is loaded now, or null
  try { const r = await fitRoute(q); return r && Object.assign(r, { laps: q.laps, lapName: q.lapName, trailOf: q.trailOf, liked: 1 }); } catch { return null; }
}
// Adds liked routes to the list and lets verdicts move the order: a little up, or clearly down.
function mixRan(L) {
  const sig = r => r.E.join(); for (const q of L) if (!routes.some(r => sig(r) === sig(q))) { const r = take(q, q); r.sc = drivenCost(q); routes.push(r); }
  for (const r of routes) { const q = ranOf(r); if (q && !r.ranked) { r.ranked = 1; r.sc += q.up > 0 ? -.09 : q.why?.length && q.why.every(k => WETWHY.has(k)) ? 0 : .25; } if (!r.grounded) { r.grounded = 1; const c = groundCost(r); if (c) { r.sc += q && c > 0 && q.up < 0 ? Math.max(0, c - (r.ranked ? .25 : 0)) : c; r.ranked = 1; } } } if (routes.some(r => r.ranked)) routes.sort((a, b) => a.sc - b.sc); if (routes.length > 6) routes = routes.filter((r, i) => i < 6 || r.liked);
}
// ---- the Saved screen lists what was rated
const ranList = () => { const L = runsAll(); return L.length ? det('ran', `Runs you rated (${L.length})`, `<ul class="list">${L.map(([id, q]) => `<li><span class="${q.up > 0 ? 'ok' : 'bad'}">${thumb(q.up, 18)}</span> <b>${esc(q.name)}</b>, ${q.miles.toFixed(1)} mi, ${runDay(q.t)}${q.why?.length ? '<br>' + whySay(q.why) : ''}${q.note ? '<br>' + esc(q.note) : ''}${q.bad?.length ? `<br><span class="dim">Avoiding ${q.bad.map(b => esc(b.n || 'a path')).join(', ')}</span>` : ''}<br><button class="txt" data-ro2="${esc(id)}">Open</button><button class="txt" data-rx="${esc(id)}">Delete</button></li>`).join('')}</ul>`) : ''; };
async function openRun(q, id, then = '') {
  const was = R(); await openRoute({ ...q, note: '' }); const r = R(); if (!r || r === was || screen !== 'detail') return;
  Object.assign(r, { mins: q.mins, spot: q.spot, lapName: q.lapName, trailOf: q.trailOf }); if (saved.routes[q.id]) { r.id = q.id; r.note = saved.routes[q.id].note; } rating = { id, r }; if (then) sec = then; render(); draw();
}
// ---- after a route goes to the watch, the app asks once how it was, the next time it's opened
const askEl = document.createElement('div'); askEl.id = 'ranq'; askEl.hidden = true; askEl.setAttribute('role', 'dialog'); askEl.setAttribute('aria-label', 'How was your run?'); $('#app').append(askEl);
view.addEventListener('click', e => { const r = R(); if (e.target.closest('button')?.dataset.a !== 'gpx' || !r) return; LS.set('asked', { sent: Date.now(), name: r.name || label(r, sel), miles: r.miles, region: S.region, map: M.date, E: JSON.stringify(r.E), s: r.s, laps: r.laps || 1, lapName: r.lapName, fin: r.fin, spot: r.spot, trailOf: r.trailOf, ks: runNames(r), mins: r.mins, pts: thin5(r), line: lineOf(r), ...workPlace(r), id: r.id }); }, true);
const askDue = () => { const q = LS.get('asked', null), age = q ? Date.now() - q.sent : 0; return q && age > q.miles * S.pace * 6e4 * .8 && age < 10 * 864e5 ? q : null; }; // not before the run could be over, and not for ever
function askShow() {
  if (fb) return;   const q = askDue(); askEl.hidden = !q; if (!q) return; askEl.innerHTML = `<b>How was ${esc(q.name)}${q.wkp ? q.wk?.w?.kind === 'hill' ? ' for repeats' : ' for running fast' : ''}?</b><div class="row two">${[[1, 'Liked it'], [-1, 'Didn’t like it']].map(([u, t]) => `<button class="alt" data-rq="${u}">${thumb(u)} ${t}</button>`).join('')}</div><button class="txt" data-rq="x">Didn’t run it</button>`;
}
askEl.onclick = async e => {
  const b = e.target.closest('button')?.dataset; if (b && (b.why || b.fu)) return fbTap(b); const u = b?.rq, q = LS.get('asked', null); if (!u || !q) return; LS.set('asked', null); askShow(); if (u === 'x') return;
  const { sent, ...v } = q, id = uid(); putRun(id, { ...v, t: sent, up: +u, note: '', why: [], bad: [] }); if (screen !== 'detail') render();
  fb = { name: v.name, up: +u, why: [], set: x => putRun(id, { ...saved.runs[id], ...x, ...(x.up > 0 ? { bad: [] } : {}) }), spot: () => openRun(saved.runs[id], id, 'ran'), gone: () => { if (screen !== 'detail') render(); } }; fbShow();
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') askShow(); }); setTimeout(askShow, 0);
view.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset, r = R(); if (!d) return;
  if (d.why && runNow(r)) { rate1(r, { why: whyFlip(runNow(r).why, d.why) }); const y = $('#sheet').scrollTop; render(); $('#sheet').scrollTop = y; draw(); }
  if (d.ru) { rate1(r, { up: +d.ru }); render(); draw(); }
  if (d.rb) { rate1(r, { bad: runNow(r).bad.filter((_, i) => i !== +d.rb) }); render(); draw(); }
  if (d.w === 'unran' && runNow(r)) { dropRun(rating.id); rating = null; render(); draw(); }
  if (d.ro2) openRun(saved.runs[d.ro2], d.ro2);
  if (d.rx) { const q = saved.runs[d.rx]; dropRun(d.rx); render(); tip('Deleted.', 'Undo', () => { putRun(d.rx, q); render(); tip(''); }); }
});
view.addEventListener('change', e => { if (e.target.id === 'rn') rate1(R(), { note: e.target.value.trim() }); });
