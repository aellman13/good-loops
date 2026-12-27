// ---- website only: the short comparison table. A few columns, the best in green and the worst in amber,
// and a note only where a route stands out from the others. The full table opens below it.
const outOf10 = (r, n) => rate(r).find(z => z[0] === n)[1];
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
  const rv = ranTag(r), road = und(r, 4), X = busySay(r), w = crowdLen(r), known = r.trail > .3 && short(r.trailName)?.[3];
  if (rv?.[2] === 'bad') return 'You didn’t like it'; if (shutDark(r)) return 'Closes at sunset'; if (snowOf(r)) return snowDeep(r) ? snowOf(r) : 'Icy patches likely'; if (mudSay(r)) return routeMud(r) > .5 * r.cum.at(-1) ? 'Likely muddy' : 'Muddy in places'; if (saidCost(routeSaid(r), wetOf(r)) > .1) return 'You didn’t like it'; if (road > 25) return mi(road) + ' in the street'; if (X) return cap(X);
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
function shortName(r, i) { const cut = q => label(q, routes.indexOf(q)).replace(/(?<!\+),? out and back$/, ''), n = cut(r); return (routes.some(q => q !== r && !q.mins === !r.mins && cut(q) === n) ? label(r, i) : n) + wayTag(r); }
const topLine = () => { const t = searched.replace(/^(On foot|Driving)\b.*$/, ''); return `${t ? `<p class="dim top1">${esc(t)}</p>` : ''}${S.when && runAt() && S.when || litSaid ? `<p class="top1">${S.when ? `<span class="tag1">For ${whenText().replace(/^T/, 't')}</span> ` : ''}${litSaid ? `<span class="tag1">${litSaid}</span>` : ''}</p>` : ''}${hillSay() ? `<p class="top1 miss">${hillSay()}</p>` : ''}${litNone() ? `<p class="top1 miss">${litNone()}</p>` : ''}`; };
// One line saying what the bar colors mean, with only the colors that are on screen.
const barKey = L => `<p class="bkey">${[['Path', 0], ['Sidewalk', 1], ['Street', 3], ['No sidewalk data', 2]].filter(([, i]) => L.some(r => i === 2 ? unk(r) : wayLen(r, i) > 25)).map(([n, i]) => `<span>${sq(i === 2 ? PALE : WAYS[i][1])}${n}</span>`).join('')}</p>`;
// ---- one score for every place: a word and a number out of 10, from the same parts of the map everywhere.
// How close a route is to the distance asked for, extras asked for and any drive change its place in the list, not its score.
// ---- the score describes the place and nothing else: the ground underfoot, the cars beside you, and what stops you. It is the same on every
// screen and every visit. What was asked for, the shape of the run, darkness, mud and other runners move the order of the list, not this.
// Points lost, each with its reason. Paved path and firm gravel lose nothing.
function placeParts(r) {
  if (!r?.under || !r.P) return null; const T = (r.cum ||= cumul(r.P)).at(-1) || 1, sh = i => und(r, i) / T, f = xFacts(r), calm = (r.quiet > .8 ? .8 : 1) * (1 + (r.busy || 0) * 1.5), m = l => (l * T / 1609.34).toFixed(1) + ' mi';
  return [[sh(4) * 7 * calm, `${m(sh(4))} in the street`], [sh(5) * 4.5 * calm, `${m(sh(5))} of street with no sidewalk data`], [sh(1) * 3 * calm, `${m(sh(1))} on sidewalk beside traffic`], [sh(3) * 1, `${m(sh(3))} of dirt or rough ground`], [sh(6) * 1, `${m(sh(6))} of path with no surface data`], [(r.loud || 0) * 2, 'noise from a highway'], [(g => g >= 320 ? 6 : g >= 200 ? 4 : g >= 120 ? 2 : 0)(r.climb / r.miles), 'steep climbing, expect to walk parts'],
    [Math.min(5, f.lightTimes / r.miles * 1.5), f.lightTimes === 1 ? '1 stop at a traffic light' : `${f.lightTimes} stops at traffic lights`], [Math.min(5, f.busyTimes / r.miles * 3), f.busyTimes === 1 ? '1 busy crossing with no light' : `${f.busyTimes} busy crossings with no light`]].filter(z => z[0] > 0).sort((x, y) => y[0] - x[0]);
}
const qual = r => { if (r.placeE === r.E && r.placeQ != null) return r.placeQ; const P = placeParts(r); if (!P) return null; r.placeE = r.E; return r.placeQ = Math.min(9, P.reduce((a, z) => a + z[0], 0)); }, tenOf = q => Math.max(1, Math.min(10, Math.round(10 - q)));
// ---- what runners agree on moves the score. Three or more reports on the trails a route uses, most of them one way, and the app's own
// score on the other side of them: the score moves one point their way, never more, and the row says so.
const CON_MIN = 3;
function conOf(r) {
  if (!r?.P || typeof G === 'undefined' || !G || r.score == null) return null; let c = null; try { c = crowd(routeNames(r).map(tKey), ll(...r.P[r.P.length >> 1])); } catch { return null; }
  if (!c?.L) return null;
  // lasting opinion only: nothing older than a year, and a complaint about mud or slipping is weather, which the rain check already covers
  const today = Math.floor(Date.now() / 864e5), L = c.L.filter(z => today - z.day < 365 && !(z.up < 0 && saidMud(z) === 1)), avg = L.reduce((a, z) => a + z.up, 0) / (L.length || 1);
  c = { crowd: L.length, up: avg > .33 ? 1 : avg < -.33 ? -1 : 0, why: c.why };
  if (c.crowd < CON_MIN || !c.up) return null; const base = tenOf(qual(r)); if (c.up > 0 ? base > 8 : base < 5) return null; // they already agree with the app
  const w = (c.why || []).map(k => (typeof CWORD !== 'undefined' && CWORD[k] || '').toLowerCase()).filter(Boolean).slice(0, 2).join(', ');
  return { d: c.up, n: c.crowd, say: `${c.crowd} runners rated this ${c.up > 0 ? 'higher' : 'lower'}${w ? ': ' + w : ''}` };
}
const ten = r => { const q = qual(r); return q == null ? null : Math.max(1, Math.min(10, tenOf(q) + (conOf(r)?.d || 0))); }, tenWord = n => n >= 9 ? 'Great' : n >= 7 ? 'Good' : n >= 5 ? 'OK' : 'Poor';
const tenSay = r => { const n = ten(r); return n == null ? '' : `${tenWord(n)} ${n}/10`; }, tenOfMatch = g => { const n = tenOf((100 - g) / 55 * 4.5 - .45); return `${tenWord(n)} ${n}/10`; };
// Why a route sits where it does: the part of the ranking where it differs most from the top route (or, for the top route, from the second).
const miSay = m => (m / 1609.34).toFixed(1) + " mi", rankParts = r => r.parts && r.score != null ? { ...r.parts, drive: r.mins ? Math.max(0, (r.sc ?? r.score) - r.score) : 0 } : null;
function rankSay(k, r, o, up) {
  const cf = wayLen(r, 0), co = wayLen(o, 0), m = missOf(r);
  return { ground: up ? cf > co + 300 ? `more car-free path, ${miSay(cf)}` : 'quieter streets' : cf < co - 300 ? cf > 150 ? `less car-free path, ${miSay(cf)}` : 'no car-free path' : 'busier streets',
    lights: up ? 'fewer traffic lights' : 'more traffic lights', cross: up ? 'fewer crossings' : 'more crossings', turns: up ? 'fewer turns' : 'more turns',
    repeat: up ? o.ob && !r.ob ? 'a loop, not out and back' : 'less doubling back' : r.ob && !o.ob ? 'out and back' : r.ob ? 'more of the out and back is off trail' : 'repeats a stretch',
    detour: up ? 'more direct' : 'wanders more', ask: up ? 'closer to what you asked for' : 'less of what you asked for',
    dist: up ? 'closer to the distance you asked for' : m ? m.replace(/^([\d.]+)(?= )/, '$1 mi') : 'farther from the distance you asked for', drive: up ? 'no drive' : `${r.mins} min drive` }[k];
}
const ranked = () => routes.length > 1 && routes.every((r, i) => !i || (match(routes[i - 1]) ?? 0) >= (match(r) ?? 0));
// The line under each route: where it lost most of its points, then anything that moved it down the list without touching the score.
const groundWhy = r => { const T = r.cum.at(-1); return und(r, 4) > 150 ? 'running in the street' : und(r, 3) > .25 * T ? 'dirt or rough ground' : wayLen(r, 0) < .25 * T ? 'little car-free path' : und(r, 5) > .25 * T ? 'streets with no sidewalk data' : 'streets between the paths'; };
const lossOf = r => (placeParts(r) || []).map(z => [z[1], z[0]]);
const downSay = (r, i) => { const q = r.parts, m = missOf(r); return !i || !q ? '' : [q.dist >= .03 && m ? byTime() ? m : m.replace(/^([\d.]+)(?= )/, '$1 mi') : '', q.ask >= .05 ? 'less of what you asked for' : '', r.mins && r.sc - r.score >= .03 ? `${r.mins} min drive` : '', ...(ten(r) > Math.min(...routes.slice(0, i).map(z => ten(z) ?? 10)) ? [q.repeat >= .07 ? r.ob ? 'out and back' : r.laps > 1 ? 'laps' : 'repeats a stretch' : '', q.turns >= .2 ? 'more turns' : '', q.detour >= .1 ? 'wanders' : '', mudSay(r) ? 'likely muddy' : '', snowOf(r) ? 'snow or ice' : ''] : [])].filter(Boolean).join(', ') || (i && ten(r) > Math.min(...routes.slice(0, i).map(z => ten(z) ?? 10)) ? 'fits what you asked a little less' : ''); };
function whyRank(i) {
  const r = routes[i], q = r.parts; if (!q || ten(r) == null) return ''; const L = lossOf(r).filter((z, j) => z[1] >= .5 && (!j || z[1] >= .6)).slice(0, 2).map(z => z[0]);
  const base = L.length ? `Marked down for ${L.join(' and ')}` : ten(r) >= 9 ? 'Loses almost nothing' : '', c = conOf(r); return c ? [c.say, base].filter(Boolean).join('. ') : base;
}
// ---- the facts on each row of the list: ground in miles, hills as feet a mile and the steepest grade, stops and the longest run between them
const GROUND1 = ['paved path', 'sidewalk', 'gravel', 'dirt', 'in the street', 'street, sidewalk unknown', 'path, surface unknown'];
const groundSay = r => surfaces(r).filter(z => z[1] >= 160).slice(0, 3).map(([i, l]) => `${(l / 1609.34).toFixed(1)} mi ${GROUND1[i]}`).join(', ');
const steepest = r => { const P = r.prof, T = r.cum.at(-1), k = Math.max(1, Math.round(160 / (T / (P.length - 1)))); let g = 0; for (let i = k; i < P.length; i++) { const v = (P[i] - P[i - k]) / 3.281 / (k * T / (P.length - 1)); if (Math.abs(v) > Math.abs(g)) g = v; } return [Math.round(Math.abs(g) * 100), g < 0]; };
const hillsSay = r => { const [g, dn] = steepest(r); return `${Math.round(r.climb)} ft of climb${g >= 2 ? `, steepest ${g}%${r.ob ? '' : dn ? ' downhill' : ' uphill'}` : ''}`; };
// One line for a route that isn't picked: its main ground, climb, and what there is to stop for.
const briefSay = r => { const f = xFacts(r), g = surfaces(r)[0], st = [f.lights ? plur(f.lights, 'traffic light') : '', f.busy ? plur(f.busy, 'busy crossing') : ''].filter(Boolean).join(', '); return [g ? `${(g[1] / 1609.34).toFixed(1)} mi ${GROUND1[g[0]]}` : '', `${Math.round(r.climb)} ft climb`, st || 'nothing to stop for'].filter(Boolean).join(' · '); };
const clearRun = r => { const { busy, lit } = xPlaces(r), D = [0, ...[...busy, ...lit].flatMap(g => g.at).sort((a, b) => a - b), r.cum.at(-1)]; let m = 0; for (let i = 1; i < D.length; i++) m = Math.max(m, D[i] - D[i - 1]); return m; };
const stopsSay = r => { const f = xFacts(r), L = [f.lights ? withRep(plur(f.lights, 'traffic light'), f.lightRep) : '', busySay(r)].filter(Boolean); return L.length ? `${L.join(', ')}. Longest clear run ${(clearRun(r) / 1609.34).toFixed(1)} mi` : 'None to stop for'; };
// What a route's score lost, in points, for the runner who taps the score.
let tenOpen = -1;
function tenWhy(r) {
  const n = ten(r), L = lossOf(r).filter(z => z[1] >= .15).map(z => [cap(z[0]), z[1]]);
  return `<div class="s10x"><p><b>${tenSay(r)}.</b> One scale for every place, worked out from the map: the ground, the cars beside you, and what stops you. When three or more runners rate a trail differently, the score moves one point their way. ${n >= 9 ? 'Mostly car-free, with almost nothing to stop for.' : n >= 7 ? 'A good run with a few things against it.' : n >= 5 ? 'Runnable, with clear drawbacks.' : 'The map shows little here that is good to run on.'}</p>${conOf(r) ? `<p class="con">${conOf(r).say}. That moved the score ${conOf(r).d > 0 ? 'up' : 'down'} one point.</p>` : ''}${L.length ? `<p class="dim">Where it lost points</p><ul>${L.map(z => `<li><span>${z[0]}</span><b>−${z[1].toFixed(1)}</b></li>`).join('')}</ul>` : ''}<p class="dim">The score is the same every time you look. Being out and back, off the distance you asked for, a drive, darkness and mud move a route down the list but don’t change its score.</p></div>`;
}
function shortTable() {
  const weak = weakOf(), open = weak.length && !weakShut().length, drv = routes.some(r => r.mins);
  const row = i => { const r = routes[i], w = watchFor(r), rv = ranTag(r), nm = shortName(r, i), low = weak.includes(i), n = ten(r), why = whyRank(i), down = downSay(r, i);
    return `<tbody class="${i === sel ? 'on' : ''}${low ? ' low' : ''}"><tr><td data-r="${i}"><div class="rh"><button class="cn" data-ro="${i}" aria-label="Open route ${i + 1}, ${esc(nm)}${n ? ', ' + tenSay(r) : ''}${PICK[r.pick] ? ', recommended by runners' : ''}${w ? ', ' + esc(w) : ''}"><i style="border-color:${i === sel ? 'var(--ink)' : lineCol(i)}">${i + 1}</i><span><b>${esc(nm)}</b>${recIcon(r)}${litBadge(r)}${rv?.[2] === 'ok' ? `<small class="ok">${rv[1]}</small>` : ''}</span></button><span class="rm"><b>${byTime() ? dur(r.miles * S.pace) : r.miles.toFixed(1) + ' mi'}</b>${missTag(r)}${n ? `<button class="s10 t${tenWord(n)}" data-s10="${i}" aria-expanded="${tenOpen === i}" aria-label="${tenSay(r)}. What goes into the score">${tenSay(r)}</button>` : ''}</span></div>
${down ? `<p class="rld">${ten(r) > Math.min(...routes.slice(0, i).map(q => ten(q) ?? 10)) ? 'Scores higher, ranked lower' : 'Ranked lower'}: ${esc(down)}.</p>` : ''}${w && !(busySay(r) && w === cap(busySay(r))) ? `<p class="rls"><span class="rlw">${esc(w)}.</span></p>` : ''}${i === sel || tenOpen === i ? `<dl class="rlf"><dt>Ground</dt><dd>${groundSay(r)}</dd><dt>Hills</dt><dd>${hillsSay(r)}</dd><dt>Stops</dt><dd>${stopsSay(r)}</dd>${byTime() ? `<dt>Miles</dt><dd>${r.miles.toFixed(1)}</dd>` : ''}${drv ? `<dt>Drive</dt><dd>${r.mins ? r.mins + ' min' : 'None, on foot'}</dd>` : ''}</dl>${why ? `<p class="rly lo">${esc(why)}.</p>` : ''}` : `<p class="rlb">${esc(briefSay(r))}${drv && r.mins ? ` · ${r.mins} min drive` : ''}</p>`}${tenOpen === i ? tenWhy(r) : ''}${bar(r)}</td></tr></tbody>`; };
  const strong = routes.map((_, i) => i).filter(i => !weak.includes(i)), n = weak.length;
  return `${barKey(routes.filter((_, i) => open || !weak.includes(i)))}<table class="cmp rl">${strong.map(row).join('')}</table>${n ? `<details class="weak" ${open ? 'open' : ''}><summary><span class="shut1">${n} more, ranked lower</span><span class="open1">${n} ranked lower</span></summary><table class="cmp rl">${weak.map(row).join('')}</table></details>` : ''}`;
}
view.addEventListener('click', e => { const b = e.target.closest('[data-s10]'); if (!b) return; const i = +b.dataset.s10; tenOpen = tenOpen === i ? -1 : i; const auto = panelAuto(), y = sheetEl.scrollTop; render(); sheetEl.scrollTop = y; if (auto) panelFit(); });
view.addEventListener('click', e => {
  if (!e.target.closest('.weak>summary')) return; e.preventDefault(); const auto = panelAuto(), w = weakOf(); if (weakShut().length) openSec.add('weak'); else { openSec.delete('weak'); if (w.includes(sel)) sel = routes.findIndex((_, i) => !w.includes(i)); }
  const y = sheetEl.scrollTop; render(); sheetEl.scrollTop = y; if (auto) panelFit(); draw();
});

// ---- "Compare side by side": the few rows runners compare routes on. The rest is on each route's own page.
const SURF1 = ['Paved path', 'Sidewalk', 'Gravel', 'Dirt', 'Road', 'Street', 'Path'];
const cmpRows = () => [['Score', r => tenSay(r) || '–'], ...(byTime() ? [['Run time', r => dur(r.miles * S.pace)]] : []), ['Miles', r => r.miles.toFixed(1) + (missOf(r) ? `<br><small class="miss">${missOf(r)}</small>` : '')], ['Climb', r => Math.round(r.climb) + ' ft'], ['Car-free path', r => miSay(wayLen(r, 0))], ['Mostly on', r => { const [i, l] = surfaces(r)[0] || [6, 0]; return `${SURF1[i]}, ${pc(l / r.cum.at(-1))}`; }], ['Traffic lights', lightCell], ['Busy crossings', busyCell], ...(routes.some(r => r.mins) ? [['Drive', r => r.mins ? r.mins + ' min' : 'On foot']] : [])];

// ---- the list follows the score it shows: a route the runners moved a point is ranked as if the map had said so.
function conOrder() {
  if (screen !== 'results' || routes.length < 2 || routes.some(r => r.wk)) return; let moved2 = false;
  for (const r of routes) { const d = conOf(r)?.d || 0, was = r.conAp || 0; if (d !== was && r.sc != null) { r.sc += (was - d) / 4.5; r.conAp = d; moved2 = true; } }
  if (!moved2) return; const cur = routes[sel]; routes = routes.map((r, i) => [r, i]).sort((a, b) => (a[0].sc ?? 9) - (b[0].sc ?? 9) || a[1] - b[1]).map(z => z[0]); sel = Math.max(0, routes.indexOf(cur));
}
{ const base = render; render = function () { try { conOrder(); } catch {} return base.apply(this, arguments); }; }
