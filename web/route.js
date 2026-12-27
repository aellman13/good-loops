// ---- website only: the route screen. The essentials fit one phone screen; each part opens in the same panel when tapped.
let sec = '';
// Short versions of the trail notes: width, footing, crowds, and the one thing to know.
const SHORT = [
  ['ashokan', '12 ft wide', 'Crushed stone', 'Busy on nice weekends', 'there’s no water on the trail'],
  ['o&w', 'Width unknown', 'Mixed surface', 'Crowds unknown', 'there’s a gap on busy roads past High Falls'],
  ['wallkill', '8 ft wide', 'Stone dust', 'Crowds unknown', 'there’s no water or restroom between towns'],
  ['kingston point', 'Width unknown', 'Asphalt', 'Crowds unknown', 'it runs beside an active rail line in places'],
  ['midtown', '12 ft wide', 'Asphalt', 'Steady local use', 'it has street crossings'],
  ['croton', 'Narrow', 'Packed dirt', 'Crowds unknown', 'it crosses streets often'],
  ['13 bridges', 'Wide', 'Crushed stone', 'Crowds unknown', 'the junctions are a maze, so follow your watch'],
  ['tappan', '12 ft wide', 'Concrete', 'Popular with walkers', 'it’s fully exposed to wind'],
  ['trailway', 'Width unknown', 'Asphalt', 'Crowds unknown', 'there’s no water or restroom on it']
];
const short = n => { const g = guide(n || ''); return g && SHORT.find(s => g.m.source.includes(s[0])); };
const UNAME = ['Paved path', 'Sidewalk', 'Gravel', 'Dirt or rough', 'Road, no sidewalk', 'Street, sidewalk unknown', 'Path, surface unknown'];
// The word for one kind of ground on one route. A trail's own word ("Stone dust") stands only for the kind that makes up nearly all of the route, never for the rest.
const unsureLen = (r, i, a = 0, b = 1e9) => (r?.unsure || []).reduce((t, z) => t + (z[0] === i ? Math.max(0, Math.min(z[2], b) - Math.max(z[1], a)) : 0), 0), unsureWord = w => w === UNAME[0] ? 'Probably paved' : w + ' (not confirmed)';
// A kind of ground that is mostly a best guess on this route says so.
function surfWord(r, i) { const w = surfName(r, i), q = unsureLen(r, i); return q > 400 && q > .5 * und(r, i) ? unsureWord(w) : w; }
function surfName(r, i) { const s = r && r.trail > .3 && short(r.trailName), u = r ? surfaces(r) : [], T = r ? r.cum.at(-1) : 1; return s && s[2] !== 'Mixed surface' && u[0] && u[0][0] === i && u[0][1] / T > .85 && i !== 4 && i !== 5 ? s[2] : i === 2 && r && r.firmDirt > .15 ? r.firmDirt > .85 ? 'Packed dirt' : 'Gravel and packed dirt' : UNAME[i]; }
const FLAGGED = { 'You marked this to avoid': 'it uses a stretch you marked to avoid', 'Fast road, 45 mph or more, no sidewalk mapped': 'part is on a fast road with no sidewalk', 'No sidewalk mapped': 'part has no sidewalk', Stairs: 'there are stairs', 'Unnamed path, check it’s public': 'check that one unnamed path is public', 'Not lit': 'part isn’t lit', 'Isolated or industrial': 'part is isolated or industrial', 'More street crime reported here': 'part has more reported street crime', 'Path surface not recorded': 'part has no surface recorded', 'Dirt or rough path': 'part is rough dirt', Cobblestones: 'part is cobblestones' };
// Surfaces from most to least, with any road running always near the front.
const surfaces = r => UNDER.map((u, i) => [i, und(r, i)]).filter(z => z[1] > 25).sort((a, b) => b[1] - a[1]);
// ---- the one place that counts crossings; every screen reads it. A busy crossing is a busy street with no light. It is counted as a place,
// as marked on the map, with words for meeting it more than once (out and back, laps). Lights the same way. Quiet side streets get no number of their own.
// Places are gathered within about 60 m, so both sides of a junction, or the way out and the way back, are one place. at: every distance it comes at.
function xPlaces(r) {
  const busy = [], lit = [], add = (L, z) => { let g = L.find(q => Math.hypot(q.z.x - z.x, q.z.y - z.y) < 60); if (!g) L.push(g = { z, at: [] }); if (!g.at.some(d => Math.abs(d - z.d) < 100)) g.at.push(z.d); };
  for (const z of r.xings) add(z.light ? lit : busy, z); for (const z of r.sigs || []) add(lit, { ...z, light: true, minor: 1, risk: 0 });
  return { busy, lit: lit.sort((a, b) => a.at[0] - b.at[0]) };
}
const xRep = (p, t) => t <= p ? '' : t === 2 * p ? p > 1 ? 'each twice' : 'twice' : t === 3 * p ? p > 1 ? 'each three times' : 'three times' : `${t} times in all`;
function xFacts(r) {
  const { busy, lit } = xPlaces(r), n = L => L.reduce((s, g) => s + g.at.length, 0), bt = n(busy), lt = n(lit);
  return { busy: busy.length, busyTimes: bt, busyRep: xRep(busy.length, bt), lights: lit.length, lightTimes: lt, lightRep: xRep(lit.length, lt), quiet: Math.max(0, r.crossings - bt) };
}
const withRep = (t, rep) => rep ? `${t}, ${rep}` : t, plur = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const busyCell = r => { const f = xFacts(r); return f.busy ? withRep(f.busy + ' busy', f.busyRep) : f.lights ? 'All at lights' : 'None busy'; }; // under the word Crossings
const busySay = r => { const f = xFacts(r); return f.busy ? withRep(plur(f.busy, 'busy crossing'), f.busyRep) : ''; }; // standing alone
const lightCell = r => { const f = xFacts(r); return f.lights ? withRep(String(f.lights), f.lightRep) : 'None'; };
const stopsPer = r => { const f = xFacts(r); return (f.lightTimes + f.busyTimes) / r.miles; }; // waits for a light or for traffic; quiet corners aren't stops
const noLight = r => xFacts(r).busy;
// The whole verdict in one sentence, with the spot on the map it warns about.
function gist(r) {
  const Q = Object.fromEntries(rate(r)), up = r.climb / r.miles, T = r.cum.at(-1), [i, l] = surfaces(r)[0] || [6, 0], per = Math.round(stopsPer(r)), s = r.trail > .5 && short(r.trailName), n = noLight(r), x = r.xings.find(z => !z.light), f = r.flags[0], low = Object.entries(Q).sort((a, b) => a[1] - b[1])[0];
  const head = `${up < 35 ? 'Flat' : up < 90 ? 'Rolling' : 'Hilly'}${!n && stopsPer(r) === 0 ? ', uninterrupted' : ''} ${l / T > .6 ? ['paved path ', 'sidewalk ', 'gravel ', 'dirt ', 'road ', '', ''][i] : ''}miles${r.water >= .3 ? ' by the water' : r.park >= .5 ? ' through parks' : ''}`;
  const but = shutDark(r) ? 'the trail closes at sunset' : x ? n > 1 ? `${n} busy crossings have no light` : `crossing ${x.name} has no light` : f ? FLAGGED[f.why] || f.why.toLowerCase() : r.loud > .3 ? 'it’s loud beside a highway' : crowdLen(r) > .1 * T ? `${mi(crowdLen(r))} is likely crowded` : winter() && r.packed + r.dirt > .3 ? 'icy after snow' : s ? s[4] : per >= 5 ? `about ${per} stops a mile` : low[1] < 5 ? { 'Away from cars': 'close to traffic', 'Good footing': 'the footing is uneven', Scenery: 'not much scenery', 'Easy to follow': `${r.turns.length} turns to follow` }[low[0]] || '' : '';
  const c = !x && !f && /crowded$/.test(but) && crowds(r).reduce((a, z) => z[1] - z[0] > a[1] - a[0] ? z : a), p = c && at(r, (c[0] + c[1]) / 2);
  return { head, but, t: shutDark(r) ? null : x || f || (p ? { x: p[0], y: p[1], d: c[0], why: 'Likely crowded, with shops or cafés close by' } : null) };
}
const gistLine = (r, link) => { const g = gist(r); return esc(g.head) + (g.but ? `, but ${link && g.t ? `<a href="#" role="button" data-spot="1">${esc(g.but)}</a>` : esc(g.but)}` : '') + '.'; };
// Path, sidewalk and street with their shares. Surfaces carry the color they have on the map and chart, so the tags double as the key.
function tags(r) {
  const T = r.cum.at(-1), s = r.trail > .3 && short(r.trailName), u = surfaces(r), all = u.length === 1, box = i => sq(UNDER[i][1]), one = u[0] && u[0][1] / T > .85, name = i => surfWord(r, i), o = [];
  if (snowSay(r)) o.push([snowSay(r), 1]);
  if (mudSay(r)) o.push([DROP + mudSay(r), 1]); if (u.some(z => z[0] === 4)) o.push([`${box(4)}${mi(und(r, 4))} in the street`, 1]);
  for (const [i, l] of u.filter(z => z[0] !== 4 && z[1] / T >= .02).slice(0, 3)) o.push([box(i) + name(i) + (all ? '' : ' ' + pct(l / T))]);
  for (const i of [0, 2]) { const q = unsureLen(r, i); if (q > 400 && q <= .5 * und(r, i)) o.push([`${box(i)}${mi(q)} ${unsureWord(surfName(r, i)).toLowerCase()}`]); }
  const c = crowdLen(r); if (c > 250) o.push([`${sq(CROWD)}Likely crowded ${mi(c)}`, 1]); else o.push([s ? s[3] : r.near > .5 ? 'Likely foot traffic' : r.park > .5 ? 'Likely busy weekends' : 'Crowds unknown']);
  const w = !s && r.trail > .3 && (M.trails || []).find(z => z.n.replace(/^The /, '') === (r.trailName || '').replace(/^The /, ''))?.w; if (s ? s[1] !== 'Width unknown' : w) o.push([s ? s[1] : (w[0] === w[1] ? w[0] : w.join(' to ')) + ' ft wide']);
  if (darkTag(r)) o.push([darkTag(r), 1]); return o;
}
// Which miles each kind falls on.
const milesOf = L => { const m = d => (d / MI).toFixed(1), k = L.filter(z => z[1] - z[0] > 25); return `mile${k.length === 1 && m(k[0][0]) === m(k[0][1]) ? '' : 's'} ` + k.slice(0, 5).map(([a, b]) => m(a) === m(b) ? m(a) : `${m(a)} to ${m(b)}`).join(', ') + (k.length > 5 ? `, and ${k.length - 5} more` : ''); };
function ground(r) {
  const T = r.cum.at(-1), rows = waysIn(r).map(([i, l]) => [sq(WAYS[i][1]) + WAYS[i][0], `<b>${wayPct(r, l)}</b>, ${mi(l)}${l / T > .985 ? '' : `<br>${cap(milesOf(waySpans(r, i)))}`}`]), c = crowds(r);
  if (c.length) rows.push([sq(CROWD) + 'Likely crowded', `<b>${mi(crowdLen(r))}</b><br>${cap(milesOf(c))}<br><span class="dim">Estimate: shops, cafés or sights close by. There’s no live crowd data.</span>`]);
  return strip(r).replace('strip', 'strip big') + '<div class="row sp dim" style="font-size:14px;margin-bottom:10px"><span>Start</span><span>Finish</span></div>' + dl2([...rows, ...darkRow(r), ...company(r).filter(z => z[0] !== 'Underfoot')]);
}
// Every single-number fact, for the comparison tables.
const crossCell = busyCell;
function crossings(r) {
  const f = xFacts(r), P = xPlaces(r);
  const sum = [f.busy ? `${cap(busySay(r))}: ${f.busy > 1 ? 'busy streets' : 'a busy street'} with no traffic light.` : 'No busy crossings.', f.lights ? `${withRep(plur(f.lights, 'traffic light'), f.lightRep)}.` : 'No traffic lights.', f.quiet ? `Quiet side streets aren’t counted.` : ''].filter(Boolean).join(' ');
  const xs = [...P.busy, ...P.lit].sort((a, b) => a.at[0] - b.at[0]), miles = L => L.map(d => (d / MI).toFixed(1)).join(' and ');
  return `<p>${sum}</p>${xs.length || r.flags.length ? `<ul class="list">${xs.map(({ z, at }) => `<li><span class="xm x${z.risk}">${z.light ? '' : '!'}</span><b>Mile ${miles(at)}: ${esc(z.name)}</b><br>${xwhy(z)}${z.cars ? ` ${z.cars.toLocaleString()} cars a day.` : ''} <a href="${sv(z.x, z.y)}">Photo</a></li>`).join('')}${r.flags.map((f, i) => `<li><b>Mile ${(f.d / MI).toFixed(1)}: ${f.why}</b>, ${mi(f.len)}${f.on === 'Unnamed path' ? '' : ' on ' + esc(f.on)}<br><a href="${sv(f.x, f.y)}">Photo</a><button class="txt" data-av="${i}">Avoid this</button></li>`).join('')}</ul>` : ''}`;
}
function mileList(r) {
  const notes = r.ob ? r.mileNotes.slice(0, Math.ceil(r.mileNotes.length / 2)) : r.mileNotes;
  return `<ol class="list">${notes.map(n => `<li><b>Mile ${n.m}${n.len < .85 ? ` (last ${n.len.toFixed(1)})` : ''}</b><br>${[cap(n.g.map(z => surfWord(r, z).toLowerCase()).join(', then ') || 'path') + (n.on.length ? ', ' + n.on.map(esc).join(' and ') : ''), n.up < 30 ? 'Flat' : `Up ${Math.round(n.up)} ft`, n.li + n.cr ? [n.li ? `${n.li} light${n.li > 1 ? 's' : ''}` : '', n.cr ? `${n.cr} crossing${n.cr > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ') : '', n.water > .5 ? 'By water' : '', n.loud ? 'Loud' : '', n.stops.includes(1) ? 'Bathroom' : '', n.stops.includes(0) ? 'Water' : '', ...n.flags.map(f => `<b class="w">${esc(f)}</b>`)].filter(Boolean).join(' · ')}</li>`).join('')}</ol>${r.ob ? '<p class="dim">Then the same in reverse.</p>' : ''}`;
}
const SECS = {
  work: ['Workout', stepView],
  pick: ['Why this route', r => recBox(r)],
  hills: ['Terrain and hills', r => `${player(`<svg id="prof" class="big" style="--f:${relief(r)}" role="img" aria-label="Surface and elevation from start to finish"></svg>`)}<ul class="legend">${surfaces(r).map(([i, l]) => `<li>${swatch(i)}<span>${surfWord(r, i)}</span><b>${mi(l)}, ${pct(l / r.cum.at(-1))}</b></li>`).join('')}</ul>`],
  trail: ['On the ground', ground],
  photos: ['Photos', r => `${r.trail > .5 ? '<div id="webpics"></div>' : ''}${lookBox(r) || `<ul class="list">${spots(r).map(([d, w]) => `<li><b>Mile ${(d / MI).toFixed(1)}: ${esc(w)}</b><br>${pics(r, d)}</li>`).join('')}</ul>`}${r.trail > .5 ? '' : '<div id="webpics"></div>'}`],
  cross: ['Crossings', crossings],
  start: ['Where to start', startView],
  dirs: ['Turns', r => `${spokenRow(r)}<ol class="list">${r.turns.map(q => `<li>Mile ${(q.d / MI).toFixed(1)}: ${q.dir}${q.dir === 'Turn around' ? '' : ' onto ' + esc(q.on)}</li>`).join('') || '<li class="dim">None.</li>'}</ol><h2>Mile by mile</h2>${mileList(r)}`],
  ran: ['Ran it', r => ranView(r)],
  more: ['More', (r, la, lo) => `<label for="nm">Name</label><input class="in" id="nm" value="${esc(r.name || '')}" placeholder="${esc(label(r, sel))}"><label for="nt">Notes</label><input class="in" id="nt" value="${esc(r.note || '')}" placeholder="Great at 7am"><div class="row" style="margin-top:10px"><button class="alt" data-a="save">${r.id ? 'Update' : 'Save'}</button><button class="alt" data-a="rev">Reverse it</button><button class="alt" data-w="rlink">Send a link</button></div>${howRow()}${corosRow()}${r.trail > .3 && guide(r.trailName) ? `<h2>Parking</h2><p>${esc(guide(r.trailName).park)}</p>` : ''}<p><a href="https://www.strava.com/maps/global-heatmap?sport=Run#13/${la.toFixed(5)}/${lo.toFixed(5)}">Runners on Strava’s heat map</a></p>`]
};
function detail() {
  const r = R(), sheet = $('#sheet'), app = $('#app'), T = r.cum.at(-1), [la, lo] = ll(...r.P[0]), inner = pop || SECS[sec];
  // an opened part takes the same height, so the map stays put
  if (inner && !app.classList.contains('sec')) { sheet.style.setProperty('--h', Math.max(300, sheet.classList.contains('min') ? 0 : sheet.offsetHeight) + 'px'); app.classList.add('sec'); } else if (!inner) app.classList.remove('sec');
  app.classList.toggle('wk', sec === 'work' && !pop); if (sec !== 'work') wst.play = false;
  if (inner && sec === 'work' && !pop) { view.innerHTML = stepView(r); stepShow(); }
  else if (inner) view.innerHTML = `<div class="row sp"><h1>${pop ? 'This stretch' : SECS[sec][0]}</h1><button class="txt" data-sec="">Back</button></div>${pop ? popup() : SECS[sec][1](r, la, lo)}`;
  else {
    const k = r.wk, tg = tags(r);
    view.innerHTML = `<div class="rt"><div class="row sp"><h1${(r.name || label(r, sel) + wayTag(r)).length > 20 ? ' class="long"' : ''}>${esc(r.name || label(r, sel) + wayTag(r))}</h1><button class="txt" data-a="${placeFrom(r)}">Back</button></div>
  <p class="dim sub">${r.miles.toFixed(1)} mi${missOf(r) ? ` <b class="miss">(${missOf(r)})</b>` : ''}${addOn(r) ? ` <button class="txt addon" data-w="addon">Make it ${addOn(r).to}</button>` : ''} ${shapeOf(r)}, ${byTime() ? `${dur(r.miles * S.pace)}, ` : ''}${Math.round(r.climb)} ft climb${tenSay(r) ? ` · <b class="ten1">${tenSay(r)}</b>` : ''}${recRow(r)}</p>${litSay(r) ? `<p class="litl">${litSay(r)}</p>` : ''}
  ${k ? `<div class="wks"><button data-sec="work"><b>${esc(k.w.name)}</b>${wbar(k.w, r)}</button><button class="alt" data-w="wmap">On the map</button></div>` : ''}
  <div id="ways">${waysRow(r)}</div>${facts(r)}
  ${revLink(r)}${ranLine(r) || saidLine(routeSaid(r))}${G ? crowdLine(routeNames(r), ll(...r.P[Math.floor(r.P.length / 2)])) : ''}
  ${rideRow(r)}
  <div id="rtpics" class="thumbs">${satTiles(r)}</div>
  ${player(`<button class="chart" data-sec="hills" aria-label="Terrain and hills, ${Math.min(...r.prof)} to ${Math.max(...r.prof)} feet"><svg id="prof" style="--f:${relief(r)}" aria-hidden="true"></svg></button>`)}
  <button class="tags" data-sec="trail" aria-label="On the ground: ${tg.map(t => t[0].replace(/<.*>/, '')).join(', ')}">${tg.map(([t, w]) => `<span class="${w ? 'w' : ''}">${t}</span>`).join('')}</button>
  <div class="secs">${['cross', 'dirs', 'photos', 'more'].map(s => `<button data-sec="${s}">${bi(s)}${SECS[s][0]}</button>`).join('')}</div>
  <div class="row acts">${howAsk()}${mainBtns()}<button class="alt" data-a="edit" aria-pressed="${edit}">${edit ? 'Done' : 'Edit'}</button><button class="alt ico${r.id ? ' on' : ''}" data-a="save" aria-label="${r.id ? 'Saved' : 'Save this route'}">${r.id ? 'Saved' : 'Save'}</button>${undo.length ? '<button class="alt" data-a="undo">Undo</button>' : ''}</div></div>`;
  }
  chart(r);
}
// Every chart keeps the same scale up to 250 ft, so a flat route draws flat, on a shorter chart instead of under blank space.
const relief = r => Math.max(.4, Math.min(1, (Math.max(...r.prof) - Math.min(...r.prof)) / 250)).toFixed(2);
function chart(r) {
  const el = $('#prof'); if (!el) return; const T = r.cum.at(-1), w = el.clientWidth || 340, H = el.clientHeight || 90, base = H - 20, lw = Math.min(...r.prof), top = Math.max(...r.prof), hi = lw + 250 * Math.max(relief(r), (top - lw) / 250), n = r.prof.length - 1, X = i => i / n * w, Y = z => base - 3 - (z - lw) / (hi - lw) * (base - 12);
  const area = (a, b) => { const i0 = Math.floor(a / T * n), i1 = Math.min(n, Math.ceil(b / T * n)), xs = []; for (let i = i0; i <= i1; i++) xs.push(X(i).toFixed(1) + ',' + Y(r.prof[i]).toFixed(1)); return `M${X(i0).toFixed(1)},${base}L${xs.join('L')}L${X(i1).toFixed(1)},${base}Z`; }, ax = (y, v) => `<text x="4" y="${Math.max(11, y).toFixed(1)}" font-size="12" font-weight="700" fill="var(--ink)" stroke="var(--bg)" stroke-width="3" paint-order="stroke">${v} ft</text>`, text = (x, a, t) => `<text x="${x}" y="${H - 4}" text-anchor="${a}" font-size="13" fill="var(--dim)">${t}</text>`;
  el.innerHTML = r.under.map(z => `<path d="${area(z[1], z[2])}" fill="${UNDER[z[0]][1]}"/>`).join('') + `<polyline points="${r.prof.map((z, i) => X(i).toFixed(1) + ',' + Y(z).toFixed(1)).join(' ')}" fill="none" stroke="var(--ink)" stroke-width="2"/>` + r.xings.map(z => `<circle cx="${(z.d / T * w).toFixed(1)}" cy="${base - 8}" r="5" fill="#fff" stroke="${XC[z.risk]}" stroke-width="2.5"/>`).join('') + crowds(r).map(([a, b]) => `<rect x="${(a / T * w).toFixed(1)}" y="${base}" width="${((b - a) / T * w).toFixed(1)}" height="4" fill="${CROWD}"/>`).join('') + `<line x1="0" x2="${w}" y1="${Y(top).toFixed(1)}" y2="${Y(top).toFixed(1)}" stroke="var(--dim)" stroke-width="1" stroke-dasharray="2 4" opacity=".6"/>` + ax(Y(top) - 4, top) + ax(base - 5, lw) + text(0, 'start', 'Start') + text(w / 2, 'middle', 'Mile ' + (r.miles / 2).toFixed(1)) + text(w, 'end', 'Mile ' + r.miles.toFixed(1));
  runShow();
}
view.addEventListener('click', e => {
  const b = e.target.closest('[data-sec]'); if (b) { if (b.dataset.sec === 'work') { const w = b.querySelector('.wbar'), y = w?.getBoundingClientRect(), [i, f] = w ? barAt(w, e.clientX) : [], s = steps(R())[i]; return stepOpen(s && e.clientY > y.top - 8 ? s.a + f * (s.b - s.a) : null); } if (pop) { pop = null; if (sec === 'work') { render(); return stepShow(); } draw(); } const was = sec; sec = b.dataset.sec; render(); if (was === 'work') { tip(''); if (xsel) xcard(null); setTimeout(() => { if (screen === 'detail' && !sec) { size(); fit(R().P); } }, 60); } $('#sheet').scrollTop = 0; return; }
  if (!e.target.closest('[data-spot]')) return; e.preventDefault(); const t = gist(R()).t; if (!t) return; focus(t.x, t.y); if (t.light != null) xcard(t); else tip(`Mile ${(t.d / MI).toFixed(1)}: ${t.why}${t.on && t.on !== 'Unnamed path' ? ' on ' + t.on : ''}.`);
});

// ---- the main button fits how you follow a run: on a watch or on this phone. Asked once; the other way stays beside it as a small button.
BI.phone = 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2';
const howRun = () => LS.get('how', ''), following = () => meWatch != null && !!navR && navR === R();
const howAsk = () => howRun() ? '' : `<div class="howq"><b>How will you follow your runs?</b><div class="seg"><button data-how="watch">${bi('watch')}On my watch</button><button data-how="phone">${bi('phone')}On this phone</button></div><p class="dim">Asked once. The other way stays as a small button beside it.</p></div>`;
const mainBtns = () => { const ph = howRun() === 'phone', big = (a, ic, t) => `<button class="go" data-a="${a}">${t}</button>`, small = (a, ic, t, w) => undo.length ? '' : `<button class="alt ico" data-a="${a}" aria-label="${t}" title="${t}">${bi(ic)}${w}</button>`, pt = following() ? 'Stop following' : 'Follow on phone';
  return ph ? big('phone', 'phone', pt) + small('gpx', 'watch', 'Send to watch', 'Watch') : big('gpx', 'watch', 'Send to watch') + small('phone', 'phone', following() ? 'Stop following on this phone' : 'Follow on this phone', following() ? 'Stop' : 'Phone'); };
view.addEventListener('click', e => {
  const h = e.target.closest('[data-how]'), b = e.target.closest('[data-a="phone"]'); if (!h && !b) return;
  if (h) LS.set('how', h.dataset.how); else if (following()) stopMe(); else { if (meWatch == null) startMe(); navR = R(); $('#sheet').classList.add('min'); follow(); }
  const y = sheetEl.scrollTop; render(); sheetEl.scrollTop = y;
});

// ---- a route that comes up short of what was asked can be topped up: after the finish, carry on along its first streets and turn back.
// Whole streets only, so it lands near the distance, not always on it. Offered only when that gets within a tenth of a mile.
function addOn(r) {
  if (!r || edit || r.wk || !r.want || byTime() || !r.E?.length) return null; const need = (r.want - r.miles) * MI; if (need < .15 * MI) return null;
  if (r.addE === r.E) return r.add_; r.addE = r.E; r.add_ = null;
  const E = r.E, n = E.length, f = G.edges.f, len = i => r.cum[r.at[i + 1]] - r.cum[r.at[i]], made = sum => ((r.miles * MI + 2 * sum) / MI).toFixed(1);
  // best: double back along a car-free stretch of the route itself, as late in the run as one is found
  for (const tol of [.04, .1]) for (let j = n; j > 1; j--) { let sum = 0, i = j; while (i > 0 && f[E[i - 1]] >> 12 & 1 && 2 * sum < need - tol * MI) sum += len(--i); if (i < j && Math.abs(need - 2 * sum) <= tol * MI) { const w = E.slice(i, j); return r.add_ = { E: [...E.slice(0, j), ...w.slice().reverse(), ...w, ...E.slice(j)], to: made(sum), out: sum, at: r.cum[r.at[j]] }; } }
  // otherwise: after the finish, carry on along the first streets and turn back
  const N = [r.s]; let v = r.s; for (const e of E) N.push(v = G.edges.a[e] === v ? G.edges.b[e] : G.edges.a[e]); if (v !== r.s) return null;
  let best = null, sum = 0; for (let k = 1; k <= n >> 1; k++) { sum += len(k - 1); const off = Math.abs(need - 2 * sum); if (!best || off < best.off) best = { k, off, sum }; if (2 * sum > need + 200) break; }
  if (!best || best.off > .1 * MI) return null; const pre = E.slice(0, best.k);
  return r.add_ = { E: [...E, ...pre, ...pre.slice().reverse()], to: made(best.sum), out: best.sum };
}
view.addEventListener('click', async e => {
  if (e.target.closest('button')?.dataset.w !== 'addon') return; const old = R(), a = addOn(old); if (!a) return;
  tip('Adding to it…', '', null, true);
  try { const r = await ask('describe', { E: a.E, s: old.s, laps: old.laps, cir: !!old.lapName || PICK[old.pick]?.kind === 'laps' || !!old.id && old.laps > 1, o: prefs() }); if (!r) return tip('Couldn’t add to this one.');
    if (old.parts && r.parts) { r.score -= r.parts.repeat - old.parts.repeat + r.parts.turns - old.parts.turns + r.parts.detour - old.parts.detour; Object.assign(r.parts, { repeat: old.parts.repeat, turns: old.parts.turns, detour: old.parts.detour }); }
    undo.push(old); routes[sel] = take(r, old); routes[sel].want = old.want; routes[sel].nick = old.nick; render(); draw();
    const was = tenSay(old), now = tenSay(routes[sel]); tip(`Now ${r.miles.toFixed(1)} mi${was !== now ? `, ${now} (was ${was})` : ''}. ${a.at != null ? `At mile ${(a.at / MI).toFixed(1)}, double back ${mi(a.out)}, then turn and carry on.` : `After the finish, carry on ${mi(a.out)} the way you started and turn back.`}`, 'Undo', () => { tip(''); routes[sel] = undo.pop(); render(); draw(); }, true); } catch { tip('Couldn’t add to this one.'); }
});
