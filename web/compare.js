// ---- website only: the short comparison table. A few columns, the best in green and the worst in amber,
// and a note only where a route stands out from the others. The full table opens below it.
const outOf10 = (r, n) => rate(r).find(z => z[0] === n)[1], stopsPer = r => (r.lights + r.crossings) / r.miles;
// What you run on, in the colors of the map: path, sidewalk, street with no sidewalk recorded either way, street without one.
const WAYS = [['Path', '#2e9b46', [0, 2, 3, 6]], ['Sidewalk', '#2b78d0', [1]], ['Sidewalk unknown', '#8b6fc0', [5]], ['In the street', '#d22a20', [4]]], wayOf = z => WAYS.findIndex(w => w[2].includes(z));
const wayLen = (r, i) => WAYS[i][2].reduce((a, z) => a + und(r, z), 0), pct = v => v > 0 && v < .01 ? '<1%' : v < 1 && v > .99 ? '99%' : pc(v);
const waysIn = r => WAYS.map((_, i) => [i, wayLen(r, i)]).filter(z => z[1] > 25), wayPct = (r, l) => pct(l / r.cum.at(-1));
// Stretches of one kind, start to finish. Short breaks, like a road being crossed, are bridged.
function spans(L, gap = 60) { const o = []; for (const [a, b] of L) { const z = o[o.length - 1]; z && a - z[1] <= gap ? z[1] = Math.max(b, z[1]) : o.push([a, b]); } return o; }
const waySpans = (r, i) => spans(r.under.filter(z => wayOf(z[0]) === i).map(z => [z[1], z[2]]));
// Where walkers are likely: at least five cafes, shops or sights within about 400 ft. An estimate, there are no live counts.
function crowds(r) {
  if (r.crowdOf !== r.E) { r.crowdOf = r.E; const c = r.cum, q = G.edges.q; r.crowd = spans(r.E.map((e, i) => q[e] % 4 >= 2 ? [c[r.at[i]], c[r.at[i + 1]]] : null).filter(Boolean), 150).filter(z => z[1] - z[0] > 100); } return r.crowd;
}
const crowdLen = r => crowds(r).reduce((a, z) => a + z[1] - z[0], 0);
const strip = r => { const T = r.cum.at(-1), at = d => (d / T * 100).toFixed(2); return `<svg class="strip" viewBox="0 0 100 14" preserveAspectRatio="none" shape-rendering="crispEdges" role="img" aria-label="${waysIn(r).map(([i, l]) => `${WAYS[i][0]} ${wayPct(r, l)}`).join(', ')}">${r.under.map(z => `<rect x="${at(z[1])}" width="${at(z[2] - z[1])}" height="10" fill="${WAYS[wayOf(z[0])][1]}"/>`).join('')}${crowds(r).map(([a, b]) => `<rect x="${at(a)}" y="11.5" width="${at(b - a)}" height="2.5" fill="${CROWD}"/>`).join('')}</svg>`; };
const CROWD = '#e09a00', sq = c => `<i class="sq" style="background:${c}"></i>`;
// Street running and crossings of big roads with no light are one kind of trouble, so they share one note.
function carNote(r) {
  const o = [], road = und(r, 4), X = [...new Map(r.xings.filter(z => z.risk === 2).map(z => [Math.round(z.x / 30) + ',' + Math.round(z.y / 30), z])).values()];
  if (road > 25) o.push(mi(road) + ' in the street'); if (X.length) o.push(X.length > 1 ? `${X.length} risky crossings` : `crosses ${X[0].name.replace(/^The /, 'the ')}, no light`); return cap(o.join(', ') || ' ').trim();
}
// v: the number, t: how far from the middle of the group stands out, g: which way is better, hi and lo: how to say it.
const NOTES = [
  { v: r => outOf10(r, 'Scenery'), t: 2.5, g: 1, hi: () => 'Best scenery', lo: () => 'Plain views' },
  { v: r => r.loud * 100, t: 20, g: -1, hi: r => pc(r.loud) + ' beside a highway' },
  { v: r => outOf10(r, 'Good footing'), t: 2, g: 1, lo: () => 'Rougher footing' },
  { v: r => r.turns.length, t: 12, g: -1, hi: r => r.turns.length + ' turns' }
];
const middle = L => { const a = [...L].sort((x, y) => x - y), k = a.length >> 1; return a.length % 2 ? a[k] : (a[k - 1] + a[k]) / 2; };
function standout(r) {
  let b = null; for (const f of NOTES) { const V = routes.map(f.v), v = f.v(r), d = (v - middle(V)) / f.t, say = d > 0 ? f.hi : f.lo; if (!say || Math.abs(d) < 1 || say === NOTES[0].hi && V.some((z, i) => routes[i] !== r && z >= v)) continue; if (!b || Math.abs(d) > b[0]) b = [Math.abs(d), say(r), d * f.g > 0 ? 'ok' : 'bad']; } return b;
}
function shortTable() {
  const C = [['Match', r => match(r) ?? 0, 1, 5, r => match(r) ?? '–'], byTime() ? ['Time', r => r.miles, 0, 0, r => dur(r.miles * S.pace)] : ['Miles', r => r.miles, 0, 0, r => r.miles.toFixed(1)], ...(routes.some(r => r.mins) ? [['Drive', r => r.mins || 0, 0, 0, r => r.mins ? r.mins + ' min' : 'On foot']] : []), ['Climb', r => r.climb, 0, 0, r => Math.round(r.climb) + ' ft'], ['Stops a mile', stopsPer, -1, 1, r => stopsPer(r) < .05 ? '0' : stopsPer(r).toFixed(1)]];
  // green and amber only where the routes really differ
  const tone = ([n, v, g, t], r) => { const V = routes.map(v), hi = Math.max(...V), lo = Math.min(...V), d = (g > 0 ? hi - v(r) : v(r) - lo) / (hi - lo); return !g || hi - lo < t ? '' : d <= .12 ? 'ok' : d >= .88 ? 'bad' : ''; };
  const seen = WAYS.filter((_, i) => routes.some(r => wayLen(r, i) > 25)); return `<p class="wkey">${seen.map(w => `<span>${sq(w[1])}${{ 'Sidewalk unknown': 'Unknown', 'In the street': 'Street' }[w[0]] || w[0]}</span>`).join('')}${routes.some(r => crowds(r).length) ? `<span><i class="sq thin" style="background:${CROWD}"></i>Likely crowded</span>` : ''}</p><table class="cmp"><thead><tr>${C.map(c => `<th scope="col">${c[0]}</th>`).join('')}</tr></thead>${routes.map((r, i) => { const c = carNote(r), w = crowdLen(r), rv = ranTag(r), s = [...(rv ? [rv] : []), ...(shutDark(r) ? [[0, 'Closes at sunset', 'bad']] : []), ...(c ? [[0, c, 'bad']] : []), ...(w > 250 ? [[0, `Likely crowded for ${mi(w)}`, 'bad']] : [])]; const known = r.trail > .3 && short(r.trailName)?.[3]; if (w <= 250 && known && known !== 'Crowds unknown') s.push([0, known, 'bad']); const low = lowWhy(r); if (low) s.splice((shutDark(r) ? 1 : 0) + (rv ? 1 : 0), 0, [0, low, 'bad']); if (s.length < 2 && !low) { const z = standout(r); if (z) s.push(z); } s.length = Math.min(2, s.length); const on = i === sel ? 'on' : ''; return `<tbody class="${on}"><tr><td colspan="${C.length}" data-r="${i}"><button class="cn" data-ro="${i}" aria-label="Open route ${i + 1}, ${esc(label(r, i))}${PICK[r.pick] ? ', recommended by runners' : ''}${s.map(z => ', ' + esc(z[1])).join('')}"><i>${i + 1}</i><span><b>${esc(label(r, i))}</b>${recIcon(r)}${s.map(z => `<small class="${z[2]}">${esc(z[1])}</small>`).join('')}</span></button></td></tr><tr>${C.map(c => `<td data-r="${i}" class="${tone(c, r)}">${c[4](r)}</td>`).join('')}</tr><tr><td colspan="${C.length}" data-r="${i}"><div class="ways">${strip(r)}<span>${waysIn(r).map(([k, l]) => `<span>${sq(WAYS[k][1])}${wayPct(r, l)}</span>`).join('')}</span></div></td></tr></tbody>`; }).join('')}</table>`;
}
