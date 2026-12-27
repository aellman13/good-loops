// ---- website only: the layers button. Trails, tracks, water, bathrooms, parking and hills as switches on the map instead of lists.
const LAYERS = [['trails', 'Trails'], ['tracks', 'Tracks'], ['water', 'Water'], ['toilets', 'Bathrooms'], ['parking', 'Parking'], ['hills', 'Hills']];
const LC = { tracks: '#c8501e', water: '#0b7fab', toilets: '#6b4fa0', parking: '#2b5fb8' }, STEEP = ['#f0a53a', '#e0561f', '#8e1b4d'], STEEPN = ['4 to 6%', '6 to 9%', '9% and up'];
const lay = LS.get('layers', {}), layEl = $('#lay');
// Trailhead parking shows while planning unless it was switched off. Everything else waits to be asked for.
// Trails switched on while planning stay off the route screens, where they would bury the route. They can be switched on there too.
const onRoutes = () => screen === 'results' || screen === 'detail';
const layOn = k => k === 'trails' && onTrails() ? false : lay[k] === 'plan' ? !onRoutes() : lay[k] ?? (k === 'parking' && screen === 'plan' && !!S.drive); // no drive set, no parking signs
const layIco = k => `<svg viewBox="0 0 28 22" width="28" height="22" aria-hidden="true">${k === 'trails' ? `<path d="M4 19c0-9 9-4 10-9s4-7 10-7" fill="none" stroke="${UNDER[0][1]}" stroke-width="4" stroke-linecap="round"/>` : k === 'tracks' ? `<rect x="3" y="4" width="22" height="14" rx="7" fill="none" stroke="${LC.tracks}" stroke-width="5"/>` : k === 'hills' ? `<path d="M2 19 11 5l5 8 3-4 7 10z" fill="${STEEP[1]}"/>` : `<${k === 'parking' ? 'rect x="5" y="2" width="18" height="18" rx="4"' : 'circle cx="14" cy="11" r="9"'} fill="${LC[k]}"/><text x="14" y="15.2" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${{ water: 'W', toilets: 'B', parking: 'P' }[k]}</text>`}</svg>`;
function layPanel() {
  if (layEl.hidden) return;
  layEl.innerHTML = `<div class="seg" role="group" aria-label="Map style">${[['', 'Simple'], ['streets', 'Streets'], ['photo', 'Aerial']].map(([k, n]) => `<button data-sty="${k}" aria-pressed="${k === styWant}">${n}</button>`).join('')}</div><div class="lays" role="group" aria-label="Show on the map">${LAYERS.map(([k, n]) => `<button data-lay="${k}" aria-pressed="${!!layOn(k)}">${layIco(k)}${n}</button>`).join('')}</div>${layOn('trails') ? `<p>${trailKinds().map(i => `<span><i style="background:${TC[i][1]}"></i>${TC[i][0]}</span>`).join('')}</p>` : ''}${layOn('hills') ? `<p>${STEEP.map((c, i) => `<span><i style="background:${c}"></i>${STEEPN[i]}</span>`).join('')}</p>` : ''}<button class="keyrow" data-key="1">What the map colors and marks mean</button>`;
}
function layOpen(on) { layEl.hidden = !on; mapBtn.setAttribute('aria-pressed', on); if (on) { $('#key').hidden = true; $('#keyb').setAttribute('aria-pressed', false); layPanel(); } }
mapBtn.onclick = () => { if (G) layOpen(layEl.hidden); };
cv.addEventListener('pointerdown', () => layOpen(false)); $('#keyb').addEventListener('click', () => layOpen(false));
layEl.onclick = async e => {
  const d = e.target.closest('button')?.dataset; if (!d || d.key) return;
  if (d.sty != null) { const p = setStyle(d.sty); layPanel(); await p; return layPanel(); }
  const on = !layOn(d.lay); lay[d.lay] = on && d.lay === 'trails' && !onRoutes() ? 'plan' : on; LS.set('layers', lay); if (!on && xsel?.lay === d.lay) xcard(null); layPanel(); draw(); if (on) showNear(d.lay);
};
// ---- what there is to show
const trackAt = t => { const o = t[4]; if (!o?.ring) return null; let x = 0, y = 0; return Array.from({ length: 64 }, (_, i) => [(x += o.ring[i * 2]) / 2, (y += o.ring[i * 2 + 1]) / 2]); };
let layC = {};
function layItems(k) { // [x, y, thing], best first
  if (layC.M !== M) layC = { M }; return layC[k] ||= k === 'tracks' ? (M.tracks || []).map((t, i) => [t[1], t[2], { i, t, P: trackAt(t) }]).sort((a, b) => !!b[2].P - !!a[2].P).filter((z, i, L) => L.findIndex(q => Math.hypot(q[0] - z[0], q[1] - z[1]) < 60) === i)
    : k === 'parking' ? [...(M.trails || []).flatMap(t => t.starts.map(z => [z[1], z[2], { z, n: t.n }])), ...M.places.filter(p => p[0] === 4).map(p => [p[2], p[3], { z: [p[1] || 'Parking', p[2], p[3], p[5], 0, p[4]] }])]
    : M.places.filter(p => p[0] === (k === 'water' ? 0 : 1)).map(p => [p[2], p[3], { t: p[0], n: p[1], x: p[2], y: p[3], q: p[4] }]);
}
let layP = [], layKey = '';
// Markers with room between them. Worked out for the whole map, so nothing flickers while you move it.
function layPts() {
  const on = ['tracks', 'parking', 'toilets', 'water'].filter(k => layOn(k) && (k !== 'parking' || lay.parking || scale > .045)), key = on + '|' + scale; if (layC.M === M && key === layKey) return layP;
  const c = 32 / scale, cells = new Map(); layP = []; for (const k of on) for (const [x, y, v] of layItems(k)) { const a = Math.floor(x / c), b = Math.floor(y / c); let hit = false; for (let i = -1; i < 2 && !hit; i++) for (let j = -1; j < 2 && !hit; j++) hit = (cells.get((a + i) + ',' + (b + j)) || []).some(q => Math.hypot(q.x - x, q.y - y) < c * .8); if (hit && k !== 'tracks') continue; const p = { k, x, y, v }, id = a + ',' + b; layP.push(p); cells.has(id) ? cells.get(id).push(p) : cells.set(id, [p]); }
  layKey = key; return layP;
}
// ---- hills: streets and paths by how steep they are, averaged over about 150 m so one bumpy block doesn't count
function steep() {
  if (layC.M !== M) layC = { M }; if (layC.hills) return layC.hills;
  const n = G.nodes, e = G.edges, N = G.trk ?? e.a.length, el = i => n.e[i] / 2, adj = new Map(), ok = i => { const k = e.k[i], f = e.f[i]; return k < 7 && !(k >= 3 && (f & 3) === 2) && !(f >> 11 & 1); };
  for (let i = 0; i < N; i++) if (ok(i)) for (const v of [e.a[i], e.b[i]]) adj.has(v) ? adj.get(v).push(i) : adj.set(v, [i]);
  const dir = (i, u) => { const v = e.a[i] === u ? e.b[i] : e.a[i]; return [Math.atan2(n.y[v] - n.y[u], n.x[v] - n.x[u]), v]; };
  // the straightest way on from u after edge i, still climbing (s = 1) or still falling (s = -1)
  const on = (i, u, s, same) => { const [back] = dir(i, u); let b = null, bt = 1; for (const j of adj.get(u) || []) { if (j === i || same && !same(j)) continue; const [t, v] = dir(j, u); if ((el(v) - el(u)) * s <= 0) continue; let q = Math.abs(t - back) % (2 * Math.PI); if (q > Math.PI) q = 2 * Math.PI - q; if (Math.PI - q < bt) { bt = Math.PI - q; b = [j, v]; } } return b; };
  const lv = new Map(), box = new Map();
  for (let i = 0; i < N; i++) {
    if (!ok(i)) continue; const up = el(e.a[i]) < el(e.b[i]), lo = up ? e.a[i] : e.b[i], hi = up ? e.b[i] : e.a[i], dz = el(hi) - el(lo); if (dz / Math.max(25, e.l[i]) < .025) continue;
    let L = e.l[i], z = dz, A = [i, hi], B = [i, lo]; while (L < 150 && (A || B)) { const a = A && on(A[0], A[1], 1); if (a) { L += e.l[a[0]]; z += el(a[1]) - el(A[1]); } A = a; if (L >= 150) break; const b = B && on(B[0], B[1], -1); if (b) { L += e.l[b[0]]; z += el(B[1]) - el(b[1]); } B = b; }
    const g = z / L; if (L < 100 || g < .04) continue; const s = g < .06 ? 0 : g < .09 ? 1 : 2; lv.set(i, s);
    const X = n.x[e.a[i]] / 2, Y = n.y[e.a[i]] / 2, id = Math.floor(X / CELL) + ',' + Math.floor(Y / CELL); let c = box.get(id); if (!c) box.set(id, c = { x: Math.floor(X / CELL) * CELL, y: Math.floor(Y / CELL) * CELL, p: STEEP.map(() => new Path2D), e: [] }); const P = edgeLine(i); P.forEach((q, k) => k ? c.p[s].lineTo(q[0], q[1]) : c.p[s].moveTo(q[0], q[1])); c.e.push(i);
  }
  return layC.hills = { lv, box, on, el };
}
const edgeLine = i => { const n = G.nodes, e = G.edges; let x = n.x[e.a[i]] / 2, y = n.y[e.a[i]] / 2; const P = [[x, y]], g = e.g[i]; if (g) for (let j = 0; j < g.length; j += 2) P.push([x += g[j] / 2, y += g[j + 1] / 2]); P.push([n.x[e.b[i]] / 2, n.y[e.b[i]] / 2]); return P; };
// The whole climb a tapped stretch belongs to: up and down from it while the street stays the same and stays steep.
function climb(i) {
  const { lv, on, el } = steep(), e = G.edges, same = j => lv.has(j) && e.n[j] === e.n[i], up = el(e.a[i]) < el(e.b[i]); let L = e.l[i], E = [i], hi = up ? e.b[i] : e.a[i], lo = up ? e.a[i] : e.b[i];
  for (const s of [1, -1]) { let c = [i, s > 0 ? hi : lo]; while (E.length < 80 && (c = on(c[0], c[1], s, same))) { E.push(c[0]); L += e.l[c[0]]; s > 0 ? hi = c[1] : lo = c[1]; } }
  const n = G.nodes; return { L, rise: el(hi) - el(lo), n: G.names[e.n[i]] || '', foot: [n.x[lo] / 2, n.y[lo] / 2], E };
}
// ---- trails: every named trail on this map as a line in the color of its surface, and marked routes in blue
const TC = { 0: ['Paved', UNDER[0][1]], 2: ['Gravel', UNDER[2][1]], 3: ['Dirt', UNDER[3][1]], 6: ['Not recorded', UNDER[6][1]], 7: ['Packed dirt', UNDER[2][1]], 9: ['Marked route', UNDER[1][1]] };
// In the Brooklyn map some places go by another name than the path through them.
const ALSO = { 'east drive': 'Prospect Park loop', 'west drive': 'Prospect Park loop', 'riegelmann boardwalk': 'Coney Island Boardwalk', 'ocean parkway bike path': 'Ocean Parkway path' };
function trailSet() {
  if (layC.M !== M) layC = { M }; if (layC.trails) return layC.trails;
  const e = G.edges, n = G.nodes, N = G.trk ?? e.a.length, by = new Map(), T = [], flat = P => { const o = []; for (let i = 0; i < P.length; i += 2) o.push([P[i], P[i + 1]]); return o; };
  for (let i = 0; i < N; i++) { if (!(e.f[i] >> 12 & 1) || e.k[i] === 8) continue; const nm = G.names[e.n[i]]; if (!nm || /\b(avenue|street)$/i.test(nm)) continue; const name = S.region === 'brooklyn' && ALSO[nm.toLowerCase()] || nm, k = trailKey(name), z = e.k[i] ? 0 : e.f[i] >> 14 & 1 ? 6 : e.f[i] >> 15 & 1 ? 7 : [0, 3, 3, 2][e.f[i] >> 4 & 3]; let t = by.get(k); if (!t) by.set(k, t = { n: name, L: 0, z: {}, P: [] }); t.L += e.l[i]; t.z[z] = (t.z[z] || 0) + e.l[i]; t.P.push([z, edgeLine(i)]); }
  for (const [k, t] of by) if (t.L > 1300) T.push(Object.assign(t, { t: (M.trails || []).find(q => trailKey(q.n) === k) }));
  for (const q of M.runs || []) { if (by.get(trailKey(q.n.replace(/ [-–] (hiking|walking|foot)$/i, '')))?.L > 1300) continue; T.push({ n: q.n, L: q.mi * MI, z: { 9: 1 }, run: 1, mark: q.run ? 'Marked running route' : 'Marked walking route', at: [q.x, q.y], P: (q.g || []).map(g => [9, flat(g)]) }); }
  T.sort((a, b) => b.L - a.L); const path = {};
  for (const t of T) { t.pts = t.at ? [t.at] : []; let d = 0; for (const [z, P] of t.P) { const p = path[z] ||= new Path2D; P.forEach((q, i) => { if (!i) return p.moveTo(...q); p.lineTo(...q); d += Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]); if (d > 250) { d = 0; t.pts.push(q); } }); } if (!t.pts.length) t.pts.push(t.P[0][1][0]); }
  return layC.trails = { T, path };
}
const trailKinds = () => Object.keys(trailSet().path).map(Number);
let trailTags = [];
function drawTrails(C, T, U) {
  const { T: L, path } = trailSet(), w = Math.max(3, Math.min(8, scale * 30)), z = Object.keys(path).sort((a, b) => b - a); T(); cx.strokeStyle = C.halo; cx.lineWidth = (w + 3) / scale; for (const k of z) cx.stroke(path[k]); cx.lineWidth = w / scale; for (const k of z) { cx.strokeStyle = TC[k][1]; cx.stroke(path[k]); } U();
  if (xsel?.trail) for (const [, P] of xsel.trail.P) line(P, 2, C.ink);
}
// A name on each line that is long enough on the screen to carry one.
function drawTrailNames(C) {
  trailTags = []; const taken = layPts().filter(p => inView(p.x, p.y)).map(p => [sx(p.x), sy(p.y), p.k === 'tracks' ? 70 : 22, 22]); cx.font = '600 12.5px Barlow,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  for (const t of trailSet().T) { if (trailTags.length > 8) break; if (t.L * scale < 45 && !t.at) continue; const n = t.n.length > 26 ? t.n.slice(0, 25).trim() + '…' : t.n, w = cx.measureText(n).width + 14; let b = null, bd = 1e9; for (const [x, y] of t.pts) for (const up of [0, -21, 21]) { const X = sx(x), Y = sy(y) + up; if (X < w / 2 + 4 || X > vw - w / 2 - 4 || Y < 76 || Y > vh - 14 || (X + w / 2 > vw - 84 && Y < 270) || taken.some(q => Math.abs(q[0] - X) < (q[2] + w) / 2 + 4 && Math.abs(q[1] - Y) < (q[3] + 20) / 2 + 4)) continue; const d = Math.hypot(X - vw / 2, Y - vh / 2) + (up ? 60 : 0); if (d < bd) { bd = d; b = [X, Y]; } }
    if (!b) continue; taken.push([b[0], b[1], w, 20]); trailTags.push([b[0], b[1], w, t]); cx.beginPath(); cx.roundRect(b[0] - w / 2, b[1] - 10, w, 20, 10); cx.fillStyle = C.bg; cx.globalAlpha = .94; cx.fill(); cx.globalAlpha = 1; cx.lineWidth = 1.5; cx.strokeStyle = xsel?.trail === t ? C.ink : TC[Object.entries(t.z).sort((a, c) => c[1] - a[1])[0][0]][1]; cx.stroke(); cx.fillStyle = C.ink; cx.fillText(n, b[0], b[1] + .5); }
}
const fromStart = p => Math.hypot(p[0] - S.start[0], p[1] - S.start[1]);
const closest = t => t.pts.reduce((a, p) => fromStart(p) < fromStart(a) ? p : a);
// Hills in the same word the Trails list uses, and from its figure when that trail is in the list. The map's own figure adds the ups and the downs,
// so it is halved, and a railway's banks fool it, as they do the list's (see rise() in builder.js).
const hillWord = (t, q) => { const m = (tl.L || []).find(z => !z.park && tKey(z.n) === tKey(t.n)), ft = m?.ft ?? (q.ft == null ? null : /rail[ -]?trail/i.test(t.n) ? Math.min(20, q.ft / 2) : q.ft / 2); return hilly({ ft }); };
function trailCard(t, x, y) {
  const q = t.t, near = closest(t), d = fromStart(near) * 1.3, lots = (q?.starts || []).map(z => [z[1], z[2], z[0]]).sort((a, b) => fromStart(a) - fromStart(b)), at = lots[0] || near, want = S.miles * MI, g = guide(t.n);
  const ground = t.run ? t.mark : cap(Object.entries(t.z).filter(z => z[1] > t.L * .15).sort((a, b) => b[1] - a[1]).map(z => +z[0] === 6 ? 'surface not recorded' : TC[z[0]][0].toLowerCase()).join(' and ')), via = t.pts.reduce((a, p) => Math.abs(fromStart(p) - want * .28) < Math.abs(fromStart(a) - want * .28) ? p : a);
  const extra = q ? [q.w ? `${q.w[0] === q.w[1] ? q.w[0] : q.w.join(' to ')} ft wide` : '', q.lit != null ? q.lit > .8 ? 'lit' : q.lit < .2 ? 'no lights' : 'partly lit' : '', hillWord(t, q)] : [];
  mcard(esc(t.n), `${[ground, (t.L / MI).toFixed(1) + ' mi on this map' + (m => m && m.mi > t.L / MI + .3 ? `, ${m.mi} mi in all` : '')((tl.L || []).find(z => !z.park && tKey(z.osm || z.n) === tKey(t.n))), ...extra, d < 160 ? 'at your start' : mi(d) + ' away'].filter(Boolean).join(', ')}.${g ? '<br>' + esc(g.t) : ''}`, `${d < want * .4 ? lbtn('run', 'Run it') : ''}${lbtn('start', lots.length ? 'Start at the parking' : 'Start there')}${g ? lk(g.u, esc(g.s)) : ''}`, { card: 1, lay: 'trails', trail: t, x: at[0], y: at[1], n: at[2] || t.n, via: { x: via[0], y: via[1], n: t.n } }); clearCard(x, y);
}
function trailTap(x, y) {
  const X = sx(x), Y = sy(y), tag = trailTags.find(q => Math.abs(q[0] - X) < q[2] / 2 + 4 && Math.abs(q[1] - Y) < 15); if (tag) { trailCard(tag[3], x, y); return true; }
  let b = null, bh = 14; for (const t of trailSet().T) for (const [, P] of t.P) { const h = onRoute({ P }, x, y).h; if (h < bh) { bh = h; b = t; } } if (b) trailCard(b, x, y); return !!b;
}
function fitTrails() { const L = trailSet().T.map(closest).sort((a, b) => fromStart(a) - fromStart(b)); fit([S.start, ...L.slice(0, 5).filter((p, i) => !i || fromStart(p) < Math.max(3000, fromStart(L[0]) * 2))]); if (scale > .12) { zoom(.12); draw(); } }
// ---- drawing, under the routes. T and U switch between map and screen units.
const inView = (x, y, m = 20) => { const X = sx(x), Y = sy(y); return X > -m && Y > -m && X < vw + m && Y < vh + m; };
function drawLayers(C, T, U) {
  cx.lineCap = cx.lineJoin = 'round';
  if (layOn('trails')) drawTrails(C, T, U);
  if (layOn('hills')) { const { box } = steep(), x0 = wx([0, 0]) - 2 * CELL, x1 = wx([vw, 0]) + CELL, y1 = wy([0, 0]) + CELL, y0 = wy([0, vh]) - 2 * CELL, w = Math.max(1.6, Math.min(7, scale * 26)); T(); for (const c of box.values()) if (c.x > x0 && c.x < x1 && c.y > y0 && c.y < y1) c.p.forEach((p, s) => { cx.strokeStyle = STEEP[s]; cx.lineWidth = w * (1 + s * .2) / scale; cx.globalAlpha = .9; cx.stroke(p); }); cx.globalAlpha = 1; U(); if (xsel?.hill) for (const i of xsel.hill.E) line(edgeLine(i), w + 4, C.ink, .55); }
  if (layOn('tracks')) for (const [x, y, { P, i }] of layItems('tracks')) { if (!P || !inView(x, y, 200 * scale + 20)) continue; const w = Math.max(2, Math.min(16, 9 * scale)); line([...P, P[0]], w + 3, '#fff'); line([...P, P[0]], w, LC.tracks); if (w > 6) line([...P, P[0]], 1.2, '#fff', .8); if (xsel?.trk === i) line([...P, P[0]], 2.5, C.ink); }
  for (const p of layPts()) {
    if (!inView(p.x, p.y)) continue; const X = sx(p.x), Y = sy(p.y), on = xsel?.lay === p.k && xsel.x === p.x && xsel.y === p.y; cx.strokeStyle = on ? C.ink : '#fff'; cx.lineWidth = on ? 3 : 2; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    if (p.k === 'tracks') { const o = p.v.t[4], t = o && scale > .03 ? lapLen(p.v.t).replace('About ', '~') : ''; cx.font = '700 12px Barlow,sans-serif'; const w = 30 + (t ? cx.measureText(t).width + 5 : 0); cx.beginPath(); cx.roundRect(X - w / 2, Y - 10, w, 20, 10); cx.fillStyle = LC.tracks; cx.fill(); cx.stroke(); cx.beginPath(); cx.roundRect(X - w / 2 + 7, Y - 4.5, 16, 9, 4.5); cx.lineWidth = 2; cx.strokeStyle = '#fff'; cx.stroke(); if (t) { cx.fillStyle = '#fff'; cx.fillText(t, X + 12, Y + .5); } continue; }
    cx.beginPath(); p.k === 'parking' ? cx.roundRect(X - 9, Y - 9, 18, 18, 4) : cx.arc(X, Y, 9, 0, 7); cx.fillStyle = p.k === 'toilets' && shut(p.v) ? '#8b938f' : LC[p.k]; cx.fill(); cx.stroke(); cx.fillStyle = '#fff'; cx.font = '700 11.5px Barlow,sans-serif'; cx.fillText({ parking: 'P', toilets: 'B', water: 'W' }[p.k], X, Y + .5);
  }
  if (layOn('trails')) drawTrailNames(C); else trailTags = [];
}
// Switched on with none in sight: while planning, move out to the nearest few. On a route the view stays put.
function showNear(k) {
  if (k === 'trails') { const { T } = trailSet(); if (!T.length) return tip('No named trails on this map.'); if (screen === 'plan' && !T.some(t => t.pts.some(p => inView(...p, -24)))) fitTrails(); return; }
  if (k === 'hills') { if (!steep().lv.size) return tip('No steep streets on this map.'); if (screen === 'plan' && scale < .04) { off = [...S.start]; zoom(.07); draw(); } return; }
  const L = layItems(k); if (!L.length) return tip({ tracks: 'No tracks on this map.', water: 'No water fountains recorded on this map.', toilets: 'No bathrooms recorded on this map.', parking: 'No trail parking recorded on this map.' }[k]);
  if (L.some(z => inView(z[0], z[1], -24))) return; const d = z => Math.hypot(z[0] - S.start[0], z[1] - S.start[1]), N = [...L].sort((a, b) => d(a) - d(b));
  if (screen !== 'plan') return tip('None in view. Zoom out to see more.'); fit([S.start, ...N.slice(0, 3).filter((z, i) => !i || d(z) < d(N[0]) * 1.6)]);
}
// ---- tapping. Returns true when a layer took the tap.
const lbtn = (a, t) => `<button data-l="${a}">${t}</button>`;
const homeTown = (x, y) => { const z = (M.towns || []).filter(t => t[3] < 3).map(t => [Math.hypot(t[1] - x, t[2] - y), t[0]]).sort((a, b) => a[0] - b[0])[0]; return z ? z[1] : REG[S.region].n; };
function trackCard(i) {
  const t = M.tracks[i], o = t[4], at = t[5] || '', town = (t[6] || homeTown(t[1], t[2])) + (REG[S.region].dyn ? '' : ' NY'), priv = ['no', 'private'].includes(t[3]), where = /^track (at|near) /i.test(t[0]) ? t[0].replace(/^track /i, '') : /^running track$/i.test(t[0]) ? '' : (/track$/i.test(t[0]) ? 'called ' : 'at ') + t[0];
  const facts = [o ? lapLen(t) + ' lap' : 'Lap length not known', o?.surf && { tartan: 'rubber', rubber: 'rubber', artificial_turf: 'turf', compacted: 'packed gravel' }[o.surf] || (o?.surf || '').replace(/_/g, ' '), { yes: 'lit', no: 'not lit' }[o?.lit], mi(Math.hypot(t[1] - S.start[0], t[2] - S.start[1]) * 1.3) + ' away'].filter(Boolean).map(esc).join(', ');
  const access = priv ? '<b class="w">Marked private.</b>' : t[3] === 'unconfirmed' ? 'May not be a running track.' : /^(yes|public|permissive)$/.test(t[3]) ? 'Marked open to the public.' : t[3] ? `Access: ${esc(t[3])}.` : at === 's' ? 'On school grounds. Public access isn’t recorded.' : at === 'p' ? 'In a park. Hours aren’t recorded.' : 'Public access isn’t recorded.';
  mcard(esc(t[0]), `${facts}.<br>${access} <a href="https://www.google.com/search?${esc(new URLSearchParams({ q: `is the running track ${where} in ${town} open to the public and what hours`.replace(/  +/g, ' ') }))}" target="_blank" rel="noopener">Is it open? Ask Google</a>`, `${priv ? '' : lbtn('run', 'Run there') + (t.v != null ? lbtn('work', 'Workout') : '') + lbtn('start', 'Start here')}`, { card: 1, lay: 'tracks', trk: i, x: t[1], y: t[2], n: t[0] }); clearCard(t[1], t[2]);
}
function hillCard(i, x, y) {
  const h = climb(i), n = h.n || 'Unnamed path'; mcard(esc(n), `${(h.rise / h.L * 100).toFixed(1)}% average, ${Math.round(h.rise * 3.281)} ft up in ${mi(h.L)}.`, `<a href="${sv(x, y)}" target="_blank" rel="noopener">Street photo</a>` + lbtn('run', 'Run there') + lbtn('start', 'Start here'), { card: 1, lay: 'hills', hill: h, x: h.foot[0], y: h.foot[1], n: h.n ? 'the hill on ' + h.n : 'the hill' }); clearCard(x, y);
}
// Slide the map up when the card would cover the thing it's about.
function clearCard(x, y) { const top = $('#xc').offsetTop, Y = sy(y); if (Y > top - 16) { off[1] -= (Y - Math.max(30, top / 2)) / scale; draw(); } }
function layTap(x, y) {
  let b = null, bd = 20; for (const p of layPts()) { const d = Math.max(0, Math.hypot(p.x - x, p.y - y) * scale - (p.k === 'tracks' ? 12 : 0)); if (d < bd) { bd = d; b = p; } }
  if (!b && layOn('tracks')) { const z = layItems('tracks').find(z => z[2].P && inside(z[2].P, x, y)); if (z) b = { k: 'tracks', v: z[2] }; }
  if (b) { if (b.k === 'tracks') trackCard(b.v.i); else if (b.k === 'parking') { pkcard(b.v.z, b.v.n, screen === 'plan'); Object.assign(xsel, { lay: 'parking', x: b.x, y: b.y }); clearCard(b.x, b.y); draw(); } else { scard({ ...b.v, lay: b.k }); clearCard(b.x, b.y); } return true; }
  if (layOn('trails') && trailTap(x, y)) return true;
  if (layOn('hills') && scale > .025) { let hit = -1, h = 13; for (const c of steep().box.values()) if (x > c.x - 600 && x < c.x + CELL + 600 && y > c.y - 600 && y < c.y + CELL + 600) for (const i of c.e) { const d = onRoute({ P: edgeLine(i) }, x, y).h; if (d < h) { h = d; hit = i; } } if (hit >= 0) { hillCard(hit, x, y); return true; } }
  return false;
}
$('#xc').addEventListener('click', e => {
  const a = e.target.dataset.l, z = xsel; if (!a || !z || z.x == null) return; if (busy) return tip('Still looking for routes.'); xcard(null);
  if (a === 'start') { driveOff(); off = [z.x, z.y]; setStart(z.x, z.y, z.n); tip('Start set.'); }
  if (a === 'work') { icu.track = z.trk; icu.msg = ''; go('work'); if (Date.now() - icu.at > 6e5) icuLoad(); }
  if (a === 'run') { const v = z.via || z, d = fromStart([v.x, v.y]) * 2.6 / MI; S.way = 'loop'; S.include = [{ x: v.x, y: v.y, n: v.n }]; S.miles = Math.max(3, S.miles, Math.min(20, Math.round(d))); S.drive = false; keep(); draw(); runThere(); }
});
// Roads can make it farther than it looks, so the run grows to reach the place. If that doesn't help, the distance goes back.
async function runThere() {
  const was = S.miles; for (let n = 0; n < 3; n++) { await findLoops(); const need = msg.match(/takes about ([\d.]+) miles/); if (!need && !/stretch that/.test(msg)) return; if (n === 2 || S.miles > 22) break; S.miles = need ? Math.ceil(+need[1] + .5) : S.miles + 2; keep(); }
  S.miles = was; keep(); if (screen === 'plan') render();
}
