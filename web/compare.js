// ---- website only: the short comparison table. A few columns, the best in green and the worst in amber,
// and a note only where a route stands out from the others. The full table opens below it.
const outOf10 = (r, n) => rate(r).find(z => z[0] === n)[1], stopsPer = r => (r.lights + r.crossings) / r.miles, carFree = r => (und(r, 0) + und(r, 2) + und(r, 3) + und(r, 6)) / r.cum.at(-1);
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
  const C = [['Match', r => match(r) ?? 0, 1, 5, r => match(r) ?? '–'], ['Miles', r => r.miles, 0, 0, r => r.miles.toFixed(1)], ...(routes.some(r => r.mins) ? [['Drive', r => r.mins || 0, 0, 0, r => r.mins ? r.mins + ' min' : 'On foot']] : []), ['Climb', r => r.climb, 0, 0, r => Math.round(r.climb) + ' ft'], ['Stops a mile', stopsPer, -1, 1, r => stopsPer(r) < .05 ? '0' : stopsPer(r).toFixed(1)], ['Car-free', carFree, 1, .15, r => pc(carFree(r))]];
  // green and amber only where the routes really differ
  const tone = ([n, v, g, t], r) => { if (n === 'Car-free' && carNote(r)) return 'bad'; const V = routes.map(v), hi = Math.max(...V), lo = Math.min(...V), d = (g > 0 ? hi - v(r) : v(r) - lo) / (hi - lo); return !g || hi - lo < t ? '' : d <= .12 ? 'ok' : d >= .88 ? 'bad' : ''; };
  return `<table class="cmp"><thead><tr>${C.map(c => `<th scope="col">${c[0]}</th>`).join('')}</tr></thead>${routes.map((r, i) => { const c = carNote(r), s = c ? [0, c, 'bad'] : standout(r), on = i === sel ? 'on' : ''; return `<tbody class="${on}"><tr><td colspan="${C.length}" data-r="${i}"><button class="cn" data-ro="${i}" aria-label="Open route ${i + 1}, ${esc(label(r, i))}${PICK[r.pick] ? ', recommended by runners' : ''}${s ? ', ' + esc(s[1]) : ''}"><i>${i + 1}</i><span><b>${esc(label(r, i))}</b>${recIcon(r)}${s ? `<small class="${s[2]}">${esc(s[1])}</small>` : ''}</span></button></td></tr><tr>${C.map(c => `<td data-r="${i}" class="${tone(c, r)}">${c[4](r)}</td>`).join('')}</tr></tbody>`; }).join('')}</table>`;
}
