// ---- website only: what you need in a place you don't know. Where the run starts, where to park, the road in, and the stretches that could hurt.
const HZ = '#d22a20', hyp2 = (a, b, c, d) => Math.hypot(a - c, b - d);
// Stretches that could hurt: rough ground, road with no sidewalk, and rough ground that is also steep (over 10%). An out and back counts one way.
function hazards(r) {
  const T = r.cum.at(-1), far = r.ob ? T / 2 : T, n = r.prof.length - 1, step = T / n, o = [];
  for (const [z, a, b] of r.under) if ((z === 3 || z === 4) && a < far - 20 && Math.min(b, far) - a > 40) o.push({ k: z === 3 ? 'rough' : 'road', a, b: Math.min(b, far) });
  let run = null; for (let i = 0; i < n; i++) { const d = (i + .5) * step, g = Math.abs(r.prof[i + 1] - r.prof[i]) / 3.281 / step, z = r.under.find(u => u[1] <= d && u[2] >= d)?.[0]; if (g > .1 && z === 3 && d < far) { if (run) run.b = d + step / 2; else o.push(run = { k: 'steep', a: d - step / 2, b: d + step / 2 }); } else run = null; }
  return o;
}
const milesAt = (a, b) => { const f = d => (d / MI).toFixed(1); return f(a) === f(b) ? 'mi ' + f(a) : `mi ${f(a)} to ${f(b)}`; };
const worst = r => hazards(r).filter(h => h.k !== 'steep').sort((p, q) => (q.b - q.a) - (p.b - p.a))[0];
// The one thing to know about the ground, shortest first: rough or on the road if any of it is, else what the old sentence warned about.
function footFact(r) {
  const H = hazards(r), two = r.ob ? 2 : 1, len = k => H.filter(h => h.k === k).reduce((s, h) => s + h.b - h.a, 0) * two, ro = len('rough'), st = len('road'), g = gist(r);
  if (ro > 40 || st > 40) return { bad: 1, t: [ro > 40 ? `${mi(ro)} rough` : '', st > 40 ? `${mi(st)} road` : '', ro > 40 && st <= 40 && H.some(h => h.k === 'steep') ? 'steep' : ''].filter(Boolean).join(', ') };
  const fl = !shutDark(r) && !r.xings.some(z => !z.light) && r.flags[0]; // a flagged stretch: its short name fits the cell, the sentence doesn't
  return g.but && g.t?.light == null ? { bad: 1, t: fl ? fl.why.split(',')[0] : /crowded$/.test(g.but) ? `Crowds, ${mi(crowdLen(r))}` : cap(g.but) } : { t: '' }; // nothing to warn about: the cell shows traffic lights instead
}
// Places to begin a trail: lots beside it first, then where a road reaches it. A fourth value marks a road start with no lot recorded.
const startsOf = n => (M.trails || []).filter(z => trailKey(z.n) === trailKey(n)).flatMap(z => z.starts);
const namesOf = n => along.keys.has(trailKey(n)) ? [...along.keys] : [n]; // one trail can go by several spellings
const startBy = r => (M.trails || []).flatMap(t => t.starts).map(z => [hyp2(z[1], z[2], ...r.P[0]), z]).filter(z => z[0] < 200).sort((a, b) => a[0] - b[0])[0]?.[1];
const softStart = r => r.spot ? startBy(r)?.[3] ?? r.spotSoft ?? 0 : 0; // 1 a road with no lot recorded, .5 an official trailhead with none listed
const infoAt = r => startBy(r)?.[5] || r.spotInfo || '';
const trailFor = r => r.trailOf || (r.trail > .3 ? r.trailName : '') || (along.lots.some(z => hyp2(...toXY(z[1], z[2]), ...r.P[0]) < 260) ? along.n : '');
// Other places to start this route's trail, nearest first, with the closest lots on the map when the trail itself has none.
function otherStarts(r) {
  const [x, y] = r.P[0], n = trailFor(r), T = n ? namesOf(n).flatMap(startsOf) : [], lots = T.some(z => !z[3]) ? [] : [...M.places.filter(p => p[0] === 4).map(p => p.slice(1)), ...(M.lots || [])].map(p => [p[0], p[1], p[2], 0, 1, p[3]]).filter(z => hyp2(z[1], z[2], x, y) < 5000 && !T.some(q => hyp2(q[1], q[2], z[1], z[2]) < 200));
  // lots farther along the same trail, off this map
  const E = along.keys.has(trailKey(n)) ? along.lots.map(z => [z[0], ...toXY(z[1], z[2]), z[3], 0, z[5], 1]).filter(z => !T.some(q => hyp2(q[1], q[2], z[1], z[2]) < 260)) : []; T.push(...E); if (E.some(z => !z[3])) lots.length = 0;
  const d = z => hyp2(z[1], z[2], x, y); return [...T, ...lots.sort((a, b) => d(a) - d(b)).slice(0, 2)].sort((a, b) => d(a) - d(b)).slice(0, 8);
}
const kindOfStart = z => z[3] === .5 ? 'An official trailhead. The lists don’t describe its parking, so look at the satellite view first.' : z[3] ? z[5] || 'Where the trail meets this road. Parking isn’t confirmed, so look at the satellite view first.' : `${z[4] ? 'A lot away from this trail' : 'A lot beside the trail'}${z[5] ? ': ' + esc(z[5]) : ', with no details listed'}.`;
function startView(r) {
  const [x, y] = r.P[0], L = otherStarts(r);
  return `<ul class="list">${L.map((z, i) => { const d = hyp2(z[1], z[2], x, y), here = d < 200; return `<li><b>${esc(z[3] === 1 ? 'By ' + z[0] : z[0])}</b>${here ? ' <span class="dim">(this route)</span>' : `, ${mi(d)} away`}<br>${kindOfStart(z)}<br>${here ? '' : `<button class="txt" data-st="${i}">Start here</button>`}<button class="txt" data-sat="${z[1]},${z[2]}" data-nm="${esc(z[0])}">Satellite</button>${lk(gdir(z[1], z[2]), 'Directions')}</li>`; }).join('') || '<li class="dim">No other starts are on the map for this route.</li>'}</ul>`;
}
// Plan again from another start, and open the route that stays on the same trail.
async function startAt(z, r0) {
  const n = trailFor(r0), [la, lo] = ll(z[1], z[2]), m = r0.mins && along.from && along.keys.has(trailKey(n)) ? minsFrom(along.from, la, lo) : r0.mins; driveOff(); sec = '';
  if (z[6]) { if (!await arrive(la, lo, z[0])) return; z = [z[0], ...S.start, z[3], 0, z[5]]; } else { off = [z[1], z[2]]; setStart(z[1], z[2], z[0]); } await findLoops(); if (screen !== 'results' || !routes.length) return;
  tagSpot(z, m, r0.from || (r0.mins ? along.from : null)); sel = Math.max(0, routes.findIndex(r => n && namesOf(n).some(k => trailKey(k) === trailKey(r.trailName)))); go('detail'); requestAnimationFrame(() => fit(R().P));
}
const tagSpot = (z, m, from, fromN = S.base?.n) => { for (const r of routes) if (hyp2(z[1], z[2], ...r.P[0]) < 250) Object.assign(r, { spot: z[0], mins: m, spotSoft: z[3] || 0, spotInfo: z[5] || '', from, fromN }); };
// The road a car arrives on: the nearest one open to cars, named if there is one close, drawn for half a mile each way.
const roadIns = new WeakMap();
function roadIn(r) {
  if (roadIns.has(r)) return roadIns.get(r); const e = G.edges, n = G.nodes, [x, y] = r.P[0], car = k => k === 1 || (k >= 3 && k <= 6); let b = -1, bd = 250;
  const pts = i => { const P = [[n.x[e.a[i]], n.y[e.a[i]]]], g = e.g[i] || []; for (let j = 0; j < g.length; j += 2) P.push([P.at(-1)[0] + g[j], P.at(-1)[1] + g[j + 1]]); P.push([n.x[e.b[i]], n.y[e.b[i]]]); return P.map(p => [p[0] / 2, p[1] / 2]); };
  const dist = P => { let m = 1e9, at = P[0]; for (let j = 1; j < P.length; j++) { const [ax, ay] = P[j - 1], dx = P[j][0] - ax, dy = P[j][1] - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0, d = Math.hypot(x - ax - t * dx, y - ay - t * dy); if (d < m) { m = d; at = [ax + t * dx, ay + t * dy]; } } return [m, at]; };
  const near = i => Math.min(hyp2(n.x[e.a[i]] / 2, n.y[e.a[i]] / 2, x, y), hyp2(n.x[e.b[i]] / 2, n.y[e.b[i]] / 2, x, y));
  let at = null; for (let i = 0; i < e.a.length; i++) { if (!car(e.k[i]) || near(i) > 900) continue; const [d, p] = dist(pts(i)), c = d + (e.n[i] ? 0 : 80); if (c < bd) { bd = c; b = i; at = p; } }
  const o = b < 0 ? null : { name: G.names[e.n[b]] || '', at, lines: [] };
  if (o) for (let i = 0; i < e.a.length; i++) if (i === b || (e.n[b] && e.n[i] === e.n[b] && car(e.k[i]) && near(i) < 800)) o.lines.push(pts(i));
  roadIns.set(r, o); return o;
}
// Three facts in place of a sentence: the drive (or where it starts), the parking (or the crossings), and the footing. Each opens what it names.
function facts(r) {
  const f = footFact(r), soft = softStart(r), busy = xFacts(r).busy, cell = (cap_, v, d, w) => `<button ${d}${w ? ' class="w"' : ''}><span>${cap_}</span><b>${esc(v)}</b></button>`;
  return `<div class="fx3"><a href="${gdir(...r.P[0])}" target="_blank" rel="noopener" aria-label="Directions to ${r.spot ? 'the parking' : 'the start'} in Google Maps"><span>${r.spot ? r.mins ? `${r.mins} min drive` : 'Drive' : 'To the start'}</span><b>Google Maps</b></a>${r.spot ? cell(soft === 1 ? 'Parking unsure' : soft ? 'Parking likely' : 'Parking' + (/^\d+ spaces?/.exec(infoAt(r)) || []).map(t => ', ' + t).join(''), soft === 1 ? 'By ' + r.spot : r.spot, 'data-sec="start"', soft) : cell('Crossings', busyCell(r), 'data-sec="cross"', busy)}${mudSay(r) ? cell('Likely muddy', f.bad ? f.t : cap(wetOf(r)), f.bad ? 'data-f="haz"' : 'data-sec="trail"', 1) : f.t ? cell('Watch for', f.t, 'data-f="haz"', f.bad) : cell('Traffic lights', lightCell(r), 'data-sec="cross"')}</div>`;
}
// Satellite close-ups, always first in the photo row: the start, and the roughest stretch or the far end. Photos of a trail are often of the road beside it.
const SAT = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/16/';
function satSpots(r) { const T = r.cum.at(-1), h = worst(r), o = [[r.P[0], r.spot ? 'Parking' : 'Start']]; if (h) o.push([at(r, (h.a + h.b) / 2), h.k === 'rough' ? 'Rough part' : 'On the road']); else if (r.ob) o.push([at(r, T / 2), 'Far end']); return o; }
function satTiles(r) {
  if (!navigator.onLine) return '';
  return satSpots(r).map(([[x, y], t]) => { const [la, lo] = ll(x, y), n = 65536, fx = (lo + 180) / 360 * n, q = la * Math.PI / 180, fy = (1 - Math.asinh(Math.tan(q)) / Math.PI) / 2 * n, tx = Math.floor(fx - .5), ty = Math.floor(fy - .5);
    return `<button class="sat" data-sat="${x.toFixed(0)},${y.toFixed(0)}" data-nm="${esc(t)}" aria-label="Satellite view, ${esc(t.toLowerCase())}">${[0, 1, 2, 3].map(i => `<img alt="" src="${SAT}${ty + (i >> 1)}/${tx + (i & 1)}" style="left:calc(50% + ${((tx + (i & 1) - fx) * 128).toFixed(0)}px);top:calc(50% + ${((ty + (i >> 1) - fy) * 128).toFixed(0)}px)">`).join('')}<i></i><span>${esc(t)}</span></button>`; }).join('');
}
// The close-up itself: a five by five block of aerial tiles with the route drawn over it, scrolled to the spot. Plain images, so it works without the live map.
function openSat(x, y, t) {
  const r = R(), [la, lo] = ll(x, y), n = 65536, K = 320, fxy = (a, b) => [(b + 180) / 360 * n, (1 - Math.asinh(Math.tan(a * Math.PI / 180)) / Math.PI) / 2 * n], [fx, fy] = fxy(la, lo), tx = Math.floor(fx) - 2, ty = Math.floor(fy) - 2, px = (X, Y) => { const [a, b] = fxy(...ll(X, Y)); return [((a - tx) * K).toFixed(1), ((b - ty) * K).toFixed(1)]; }, [cx_, cy_] = px(x, y), W = 5 * K;
  const pts = r ? r.P.map(p => px(...p)).filter(p => p[0] > -K && p[1] > -K && p[0] < W + K && p[1] < W + K).map(p => p.join(',')).join(' ') : '', el = $('#sv');
  el.innerHTML = `<div class="svbar"><b>${esc(t || 'Satellite')}</b><a data-out="1" href="https://www.google.com/maps/@?api=1&map_action=map&center=${la.toFixed(6)},${lo.toFixed(6)}&zoom=19&basemap=satellite" target="_blank" rel="noopener">Google Maps</a><button class="x" aria-label="Close">×</button></div><div class="satv"><div style="width:${W}px;height:${W}px">${Array.from({ length: 25 }, (_, i) => `<img alt="" loading="eager" src="${SAT}${ty + Math.floor(i / 5)}/${tx + i % 5}" style="left:${i % 5 * K}px;top:${Math.floor(i / 5) * K}px;width:${K}px;height:${K}px">`).join('')}<svg width="${W}" height="${W}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="#fff" stroke-width="7" stroke-opacity=".55" stroke-linejoin="round"/><polyline points="${pts}" fill="none" stroke="${HZ}" stroke-width="2.5" stroke-dasharray="10 7" stroke-linejoin="round"/><circle cx="${cx_}" cy="${cy_}" r="16" fill="none" stroke="#fff" stroke-width="4"/><circle cx="${cx_}" cy="${cy_}" r="16" fill="none" stroke="#13201b" stroke-width="1.5"/></svg></div></div><p class="satc">Aerial photo: USGS. The dashed line is the route.</p>`;
  el.hidden = false; el.querySelector('.x').onclick = () => { el.hidden = true; el.innerHTML = ''; }; const v = el.querySelector('.satv'); v.scrollLeft = cx_ - v.clientWidth / 2; v.scrollTop = cy_ - v.clientHeight / 2;
}
view.addEventListener('error', e => { e.target.closest?.('.sat')?.remove(); }, true);
view.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset, r = R(); if (!d || !r) return;
  if (d.sat) { const [x, y] = d.sat.split(',').map(Number); return openSat(x, y, d.nm); }
  if (d.st) return startAt(otherStarts(r)[+d.st], r);
  if (d.f === 'haz') { const h = worst(r) || hazards(r)[0], t = gist(r).t; if (h) { focus(...at(r, (h.a + h.b) / 2), .25); tip(`${h.k === 'rough' ? 'Rough dirt' : h.k === 'road' ? 'On the road, no sidewalk' : 'Steep and rough'}, ${milesAt(h.a, h.b)}${r.ob ? ', and again on the way back' : ''}.`); } else if (t) { focus(t.x, t.y); if (t.light != null) xcard(t); else tip(`Mile ${(t.d / MI).toFixed(1)}: ${t.why}.`); } }
});
// ---- on the map
// Under the route line: the road in, in yellow, and a red edge along each stretch that could hurt.
function startPaint(r) {
  if (screen !== 'detail') return; const rd = roadIn(r);
  if (rd) for (const P of rd.lines) { line(P, 9, '#13201b', .55); line(P, 6, '#f5c84c'); }
  for (const h of hazards(r)) if (h.k !== 'steep') line(slice(r, h.a, h.b), 17, HZ, .85);
}
const pill = (t, a, b, w, fill, ink, edge) => { cx.beginPath(); cx.roundRect(a, b, w, 22, 11); cx.fillStyle = fill; cx.shadowColor = 'rgba(0,0,0,.25)'; cx.shadowBlur = 4; cx.fill(); cx.shadowBlur = 0; if (edge) { cx.lineWidth = 2; cx.strokeStyle = edge; cx.stroke(); } cx.fillStyle = ink; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(t, a + 9, b + 11.5); };
const hitPill = (a, b, w) => { for (let x = a + 11; x < a + w; x += 20) pinHits.push([Math.min(x, a + w - 11), b + 11, 12, null]); };
const freeAt = (a, b, w) => a > 4 && b > 40 && a + w < vw - 62 && b + 22 < vh - 4 && !pinHits.some(h => h[0] + h[2] > a - 4 && h[0] - h[2] < a + w + 4 && h[1] + h[2] > b - 4 && h[1] - h[2] < b + 26);
// The start, named for what it is, then the road's name and a small number at each mile.
function startMarks(r) {
  const [x, y] = r.P[0], X = sx(x), Y = sy(y), soft = softStart(r), t = r.spot ? soft ? 'Start, parking not confirmed' : 'Park and start here' : 'Start', rd = roadIn(r), T = r.cum.at(-1), far = r.ob ? T / 2 : T;
  cx.beginPath(); cx.arc(X, Y, 13, 0, 7); cx.fillStyle = r.spot ? HZ : '#13201b'; cx.fill(); cx.lineWidth = 3; cx.strokeStyle = '#fff'; cx.stroke(); cx.fillStyle = '#fff'; cx.font = '700 14px Barlow,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(r.spot ? 'P' : 'S', X, Y + .5); pinHits.push([X, Y, 14, null]);
  cx.font = '700 12.5px Barlow,sans-serif'; const w = cx.measureText(t).width + 18, a = X + 18 + w > vw - 62 ? X - 18 - w : X + 18; pill(t, a, Y - 11, w, r.spot ? HZ : '#13201b', '#fff'); hitPill(a, Y - 11, w);
  if (rd?.name) { // the road's name, a little way from the start so the two don't sit on each other
    cx.font = '600 12.5px Barlow,sans-serif'; const w2 = cx.measureText(rd.name).width + 18, c = rd.lines.flat().map(p => [Math.abs(hyp2(p[0], p[1], x, y) * scale - 70), p]).filter(z => z[0] < 200).sort((p, q) => p[0] - q[0]).filter((_, i) => i % 3 === 0).slice(0, 14).map(z => z[1]);
    for (const p of c) { const s = [[sx(p[0]) + 8, sy(p[1]) - 26], [sx(p[0]) - w2 - 8, sy(p[1]) + 6], [sx(p[0]) + 8, sy(p[1]) + 6], [sx(p[0]) - w2 - 8, sy(p[1]) - 26], [sx(p[0]) - w2 / 2, sy(p[1]) + 10], [sx(p[0]) - w2 / 2, sy(p[1]) - 32]].find(([a2, b2]) => a2 > 4 && b2 > 8 && freeAt(a2, Math.max(41, b2), w2)); if (!s) continue; pill(rd.name, s[0], s[1], w2, '#f5c84c', '#13201b'); hitPill(s[0], s[1], w2); break; }
  }
  joinMark(r); cx.font = '700 11px Barlow,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  for (let m = 1; m * MI < far - 120; m++) { const [px, py] = at(r, m * MI), A = sx(px), B = sy(py); if (pinHits.some(h => Math.hypot(h[0] - A, h[1] - B) < h[2] + 11)) continue; pinHits.push([A, B, 9, null]); cx.beginPath(); cx.arc(A, B, 9, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = '#13201b'; cx.stroke(); cx.fillStyle = '#13201b'; cx.fillText(String(m), A, B + .5); }
}
// A red-edged note on the longest steep and rough stretch.
function steepMarks(r) {
  cx.font = '700 12.5px Barlow,sans-serif'; const t = 'Steep and rough', w = cx.measureText(t).width + 18;
  for (const h of hazards(r).filter(h => h.k === 'steep').sort((p, q) => (q.b - q.a) - (p.b - p.a)).slice(0, 1)) { const [x, y] = at(r, (h.a + h.b) / 2), s = [[sx(x) + 14, sy(y) - 11], [sx(x) - w - 14, sy(y) - 11], [sx(x) - w / 2, sy(y) - 36], [sx(x) - w / 2, sy(y) + 14]].find(([a, b]) => freeAt(a, b, w)); if (!s) continue; pill(t, s[0], s[1], w, '#fff', '#8a1c14', HZ); hitPill(s[0], s[1], w); }
}
