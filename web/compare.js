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
// The thin bar in the list: no crowd marks, rounded ends, and stretches with nothing recorded left out unless they add up.
const unk = r => wayLen(r, 2) / r.cum.at(-1) > .03, PALE = '#b9a6dc';
const bar = r => { const T = r.cum.at(-1), un = unk(r), main = WAYS[waysIn(r).filter(z => z[0] !== 2).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 2][1], at = d => (d / T * 100).toFixed(2); return `<svg class="bar" viewBox="0 0 100 10" preserveAspectRatio="none" shape-rendering="crispEdges" role="img" aria-label="${waysIn(r).map(([i, l]) => `${WAYS[i][0]} ${wayPct(r, l)}`).join(', ')}">${r.under.map(z => { const w = wayOf(z[0]); return `<rect x="${at(z[1])}" width="${at(z[2] - z[1])}" height="10" fill="${w === 2 ? un ? PALE : main : WAYS[w][1]}"/>`; }).join('')}</svg>`; };
// What to watch for, worst first, in a few words. One per route; the route's own page has the rest.
const BRIEF = { 'Busy on nice weekends': 'Busy weekends', 'Popular with walkers': 'Many walkers', 'Steady local use': 'Some walkers' };
const NOTES = [
  { v: r => r.loud * 100, t: 20, say: r => pc(r.loud) + ' by a highway' },
  { v: r => 10 - outOf10(r, 'Good footing'), t: 2, say: () => 'Rougher footing' },
  { v: r => r.turns.length, t: 12, say: r => r.turns.length + ' turns' }
];
const middle = L => { const a = [...L].sort((x, y) => x - y), k = a.length >> 1; return a.length % 2 ? a[k] : (a[k - 1] + a[k]) / 2; };
function watchFor(r) {
  const rv = ranTag(r), road = und(r, 4), X = new Set(r.xings.filter(z => z.risk === 2).map(z => Math.round(z.x / 30) + ',' + Math.round(z.y / 30))).size, w = crowdLen(r), known = r.trail > .3 && short(r.trailName)?.[3];
  if (rv?.[2] === 'bad') return 'You didn’t like it'; if (shutDark(r)) return 'Closes at sunset'; if (mudSay(r)) return routeMud(r) > .5 * r.cum.at(-1) ? 'Likely muddy' : 'Muddy in places'; if (saidCost(routeSaid(r), wetHere()) > .1) return 'You didn’t like it'; if (road > 25) return mi(road) + ' in the street'; if (X) return X > 1 ? X + ' risky crossings' : 'Risky crossing';
  const low = lowWhy(r).replace('beside', 'by'); if (low) return low; if (w > 250) return `Crowds for ${mi(w)}`; if (known && known !== 'Crowds unknown') return BRIEF[known] || known;
  const far = NOTES.map(f => [(f.v(r) - middle(routes.map(f.v))) / f.t, f]).sort((a, b) => b[0] - a[0])[0]; return far[0] >= 1 ? far[1].say(r) : stopsPer(r) >= 4 ? `${Math.round(stopsPer(r))} stops a mile` : '';
}
// ---- weak matches fold away, on the map too: 30 or more below the best. Two routes always show, with any that score close to the second, and so does one you liked.
function weakOf() {
  if (screen !== 'results' && screen !== 'detail' || R()?.wk || routes.length < 3) return []; const m = r => match(r) ?? 0, by = routes.map((r, i) => i).sort((a, b) => m(routes[b]) - m(routes[a]) || a - b), top = m(routes[by[0]]);
  let n = 2; while (n < by.length && (top - m(routes[by[n]]) < 30 || m(routes[by[n - 1]]) - m(routes[by[n]]) < 8 && top - m(routes[by[n - 1]]) >= 30)) n++; // no fold between near equals
  return by.slice(n).filter(i => ranTag(routes[i])?.[2] !== 'ok').sort((a, b) => a - b);
}
const weakShut = () => { const w = weakOf(); return w.length && !openSec.has('weak') && !w.includes(sel) ? w : []; };
const fitAll = () => { const w = weakShut(); fit(routes.filter((_, i) => !w.includes(i)).flatMap(q => q.P)); };
// Each route has its own color on the map and around its number. The picked one is black, over its path, sidewalk and street colors.
const LINES = [['#5b3fc4', '#a893ff'], ['#d97706', '#ffab40'], ['#c7168c', '#ff74cb'], ['#0e8a86', '#43cfc9'], ['#7d4a26', '#d09a72'], ['#3558d6', '#86a2ff'], ['#6b7a00', '#c3d23c'], ['#a3123a', '#ff7f9d']], lineCol = i => LINES[i % LINES.length][+dark()];
const badge = (p, i) => { const on = i === sel, C = COL(); dot(p[0], p[1], on ? 12 : 11, on ? C.ink : C.bg, on ? C.bg : lineCol(i)); cx.fillStyle = on ? C.bg : C.ink; cx.font = '700 12px Barlow,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(String(i + 1), sx(p[0]), sy(p[1]) + .5); };
// "out and back" is left off a name unless two routes would then read the same. One you drive to and one on foot are told apart by wayTag.
function shortName(r, i) { const cut = q => label(q, routes.indexOf(q)).replace(/,? out and back/, ''), n = cut(r); return (routes.some(q => q !== r && !q.mins === !r.mins && cut(q) === n) ? label(r, i) : n) + wayTag(r); }
const topLine = () => { const t = searched.replace(/^(On foot|Driving)\b.*$/, ''); return `${t ? `<p class="dim top1">${esc(t)}</p>` : ''}${litSaid ? `<p class="top1"><span class="tag1">${litSaid}</span></p>` : ''}`; };
// One line saying what the bar colors mean, with only the colors that are on screen.
const barKey = L => `<p class="bkey">${[['Path', 0], ['Sidewalk', 1], ['Street', 3], ['Unknown', 2]].filter(([, i]) => L.some(r => i === 2 ? unk(r) : wayLen(r, i) > 25)).map(([n, i]) => `<span>${sq(i === 2 ? PALE : WAYS[i][1])}${n}</span>`).join('')}</p>`;
function shortTable() {
  const n1 = v => v < .05 ? '0' : v.toFixed(1), C = [byTime() ? ['Time', r => dur(r.miles * S.pace)] : ['Miles', r => r.miles.toFixed(1)], ...(routes.some(r => r.mins) ? [['Drive min', r => r.mins || '–']] : []), ['Climb ft', r => Math.round(r.climb)], ['Stops/mi', r => n1(stopsPer(r))]], weak = weakOf(), open = weak.length && !weakShut().length;
  const cols = `<colgroup><col style="width:38px">${C.map(() => `<col style="width:${C.length > 3 ? 15 : 18}%">`).join('')}<col></colgroup>`, row = i => { const r = routes[i], w = watchFor(r), rv = ranTag(r), nm = shortName(r, i), low = weak.includes(i);
    return `<tbody class="${i === sel ? 'on' : ''}${low ? ' low' : ''}"><tr><td colspan="${C.length + 2}" data-r="${i}"><button class="cn" data-ro="${i}" aria-label="Open route ${i + 1}, ${esc(nm)}, ${match(r) ?? 'no'} match${PICK[r.pick] ? ', recommended by runners' : ''}${w ? ', ' + esc(w) : ''}"><i style="border-color:${i === sel ? 'var(--ink)' : lineCol(i)}">${i + 1}</i><span><b>${esc(nm)}</b>${recIcon(r)}${rv?.[2] === 'ok' ? `<small class="ok">${rv[1]}</small>` : ''}</span><em class="${low ? 'bad' : 'ok'}"><small>match</small>${match(r) ?? '–'}</em></button></td></tr><tr class="nums"><td data-r="${i}"></td>${C.map(c => `<td data-r="${i}">${c[1](r)}</td>`).join('')}<td data-r="${i}" class="watch"><span>${esc(w)}</span></td></tr><tr><td data-r="${i}"></td><td colspan="${C.length + 1}" data-r="${i}">${bar(r)}</td></tr></tbody>`; };
  const strong = routes.map((_, i) => i).filter(i => !weak.includes(i)), hi = Math.max(...weak.map(i => match(routes[i]) ?? 0)), n = weak.length;
  return `${barKey(routes.filter((_, i) => open || !weak.includes(i)))}<table class="cmp">${cols}<thead><tr><th></th>${C.map(c => `<th scope="col">${c[0]}</th>`).join('')}<th scope="col" class="watch">Watch for</th></tr></thead>${strong.map(row).join('')}</table>${n ? `<details class="weak" ${open ? 'open' : ''}><summary><span class="shut1">${n} more, match ${hi}${n > 1 ? ' and under' : ''}</span><span class="open1">${n} weaker match${n > 1 ? 'es' : ''}</span></summary><table class="cmp">${cols}${weak.map(row).join('')}</table></details>` : ''}`;
}
view.addEventListener('click', e => {
  if (!e.target.closest('.weak>summary')) return; e.preventDefault(); const auto = panelAuto(), w = weakOf(); if (weakShut().length) openSec.add('weak'); else { openSec.delete('weak'); if (w.includes(sel)) sel = routes.findIndex((_, i) => !w.includes(i)); }
  const y = sheetEl.scrollTop; render(); sheetEl.scrollTop = y; if (auto) panelFit(); draw();
});
