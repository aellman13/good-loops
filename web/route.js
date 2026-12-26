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
const UNAME = ['Paved path', 'Sidewalk', 'Gravel or dirt', 'Rough dirt', 'Road, no sidewalk', 'Sidewalk unknown', 'Surface unknown'];
const FLAGGED = { 'You marked this to avoid': 'it uses a stretch you marked to avoid', 'Fast road, 45 mph or more, no sidewalk mapped': 'part is on a fast road with no sidewalk', 'No sidewalk mapped': 'part has no sidewalk', Stairs: 'there are stairs', 'Unnamed path, check it’s public': 'check that one unnamed path is public', 'Not lit': 'part isn’t lit', 'Isolated or industrial': 'part is isolated or industrial', 'More street crime reported here': 'part has more reported street crime', 'Path surface not recorded': 'part has no surface recorded', 'Dirt or rough path': 'part is rough dirt', Cobblestones: 'part is cobblestones' };
// Surfaces from most to least, with any road running always near the front.
const surfaces = r => UNDER.map((u, i) => [i, und(r, i)]).filter(z => z[1] > 25).sort((a, b) => b[1] - a[1]);
const noLight = r => { const n = r.xings.filter(z => !z.light).length; return r.ob ? Math.ceil(n / 2) : n; };
// The whole verdict in one sentence, with the spot on the map it warns about.
function gist(r) {
  const Q = Object.fromEntries(rate(r)), up = r.climb / r.miles, T = r.cum.at(-1), [i, l] = surfaces(r)[0] || [6, 0], per = Math.round((r.lights + r.crossings) / r.miles), s = r.trail > .5 && short(r.trailName), n = noLight(r), x = r.xings.find(z => !z.light), f = r.flags[0], low = Object.entries(Q).sort((a, b) => a[1] - b[1])[0];
  const head = `${up < 35 ? 'Flat' : up < 90 ? 'Rolling' : 'Hilly'}${!n && (r.lights + r.crossings) / r.miles < 1 ? ', uninterrupted' : ''} ${l / T > .6 ? ['paved path ', 'sidewalk ', 'gravel ', 'dirt ', 'road ', '', ''][i] : ''}miles${r.water >= .3 ? ' by the water' : r.park >= .5 ? ' through parks' : ''}`;
  const but = x ? n > 1 ? `${n} busy crossings have no light` : `crossing ${x.name} has no light` : f ? FLAGGED[f.why] || f.why.toLowerCase() : r.loud > .3 ? 'it’s loud beside a highway' : crowdLen(r) > .1 * T ? `${mi(crowdLen(r))} is likely crowded` : winter() && r.packed + r.dirt > .3 ? 'icy after snow' : s ? s[4] : per >= 5 ? `about ${per} stops a mile` : low[1] < 5 ? { 'Away from cars': 'close to traffic', 'Good footing': 'the footing is uneven', Scenery: 'not much scenery', 'Easy to follow': `${r.turns.length} turns to follow` }[low[0]] || '' : '';
  const c = !x && !f && /crowded$/.test(but) && crowds(r).reduce((a, z) => z[1] - z[0] > a[1] - a[0] ? z : a), p = c && at(r, (c[0] + c[1]) / 2);
  return { head, but, t: x || f || (p ? { x: p[0], y: p[1], d: c[0], why: 'Likely crowded, with shops or cafés close by' } : null) };
}
const gistLine = (r, link) => { const g = gist(r); return esc(g.head) + (g.but ? `, but ${link && g.t ? `<a href="#" role="button" data-spot="1">${esc(g.but)}</a>` : esc(g.but)}` : '') + '.'; };
// Path, sidewalk and street with their shares. Surfaces carry the color they have on the map and chart, so the tags double as the key.
function tags(r) {
  const T = r.cum.at(-1), s = r.trail > .3 && short(r.trailName), u = surfaces(r), all = u.length === 1, box = i => sq(UNDER[i][1]), one = u[0] && u[0][1] / T > .85, name = i => s && one && i === u[0][0] && s[2] !== 'Mixed surface' ? s[2] : UNAME[i], o = [];
  if (u.some(z => z[0] === 4)) o.push([`${box(4)}${mi(und(r, 4))} in the street`, 1]);
  for (const [i, l] of u.filter(z => z[0] !== 4 && z[1] / T >= .02).slice(0, 3)) o.push([box(i) + name(i) + (all ? '' : ' ' + pct(l / T))]);
  const c = crowdLen(r); if (c > 250) o.push([`${sq(CROWD)}Likely crowded ${mi(c)}`, 1]); else o.push([s ? s[3] : r.near > .5 ? 'Likely foot traffic' : r.park > .5 ? 'Likely busy weekends' : 'Crowds unknown']);
  const w = !s && r.trail > .3 && (M.trails || []).find(z => z.n.replace(/^The /, '') === (r.trailName || '').replace(/^The /, ''))?.w; if (s ? s[1] !== 'Width unknown' : w) o.push([s ? s[1] : (w[0] === w[1] ? w[0] : w.join(' to ')) + ' ft wide']);
  if (r.spot) o.push(['Parking at start']); return o;
}
// Which miles each kind falls on.
const milesOf = L => { const m = d => (d / MI).toFixed(1), k = L.filter(z => z[1] - z[0] > 25); return `mile${k.length === 1 && m(k[0][0]) === m(k[0][1]) ? '' : 's'} ` + k.slice(0, 5).map(([a, b]) => m(a) === m(b) ? m(a) : `${m(a)} to ${m(b)}`).join(', ') + (k.length > 5 ? `, and ${k.length - 5} more` : ''); };
function ground(r) {
  const T = r.cum.at(-1), rows = waysIn(r).map(([i, l]) => [sq(WAYS[i][1]) + WAYS[i][0], `<b>${wayPct(r, l)}</b>, ${mi(l)}${l / T > .985 ? '' : `<br>${cap(milesOf(waySpans(r, i)))}`}`]), c = crowds(r);
  if (c.length) rows.push([sq(CROWD) + 'Likely crowded', `<b>${mi(crowdLen(r))}</b><br>${cap(milesOf(c))}<br><span class="dim">Estimate: shops, cafés or sights close by. There’s no live crowd data.</span>`]);
  return strip(r).replace('strip', 'strip big') + '<div class="row sp dim" style="font-size:14px;margin-bottom:10px"><span>Start</span><span>Finish</span></div>' + dl2([...rows, ...company(r).filter(z => z[0] !== 'Underfoot')]);
}
// Every single-number fact, for the comparison tables.
const crossCell = r => { const b = r.xings.filter(z => !z.light).length; return r.crossings || b ? `${Math.max(r.crossings, b)}, ${b || 'none'} busy` : 'None'; };
function crossings(r) {
  const T = r.cum.at(-1), xs = r.ob ? r.xings.filter(z => z.d <= T / 2 + 30) : r.xings, b = r.xings.filter(z => !z.light).length, small = Math.max(0, r.crossings - b), at = r.mileNotes.filter(n => n.cr).map(n => n.m), miles = at.length > 6 ? '' : ` ${at.length > 1 ? 'They’re in miles' : 'It’s in mile'} ${at.join(', ').replace(/, (\d+)$/, ' and $1')}.`;
  const sum = [b ? '' : 'No busy crossings without a light.', small ? b ? `Plus ${small} on quieter streets, with no light.` : `${small} crossing${small === 1 ? '' : 's'} on quieter streets ${small === 1 ? 'has' : 'have'} no light.${small === r.crossings ? miles : ''}` : '', r.lights ? `${r.lights} traffic light${r.lights === 1 ? '' : 's'}.` : 'No traffic lights.', r.ob && (r.crossings || r.lights) ? 'Counts cover both ways.' : ''].filter(Boolean).join(' ');
  return `<p>${sum}</p>${xs.length || r.flags.length ? `<ul class="list">${xs.map(z => `<li><span class="xm x${z.risk}">${z.light ? '' : '!'}</span><b>Mile ${(z.d / MI).toFixed(1)}: ${esc(z.name)}</b><br>${xwhy(z)}${z.cars ? ` ${z.cars.toLocaleString()} a day.` : ''} <a href="${sv(z.x, z.y)}">Photo</a></li>`).join('')}${r.flags.map((f, i) => `<li><b>Mile ${(f.d / MI).toFixed(1)}: ${f.why}</b>, ${mi(f.len)}${f.on === 'Unnamed path' ? '' : ' on ' + esc(f.on)}<br><a href="${sv(f.x, f.y)}">Photo</a><button class="txt" data-av="${i}">Avoid this</button></li>`).join('')}</ul>` : ''}`;
}
function parking(r, la, lo) {
  const T = r.cum.at(-1), g = r.trail > .3 && guide(r.trailName), st = r.stops.filter((p, i, a) => a.findIndex(q => q.x === p.x && q.y === p.y) === i), wc = st.filter(p => p.t === 1), wa = st.filter(p => p.t === 0), cf = st.filter(p => p.t === 2 && p.d > T - 900), list = (L, f) => L.length ? L.slice(0, 5).map(f).join(', ') + (L.length > 5 ? `, +${L.length - 5}` : '') : 'None mapped';
  return dl2([['Getting there', `${r.spot ? `${esc(r.spot)}, ${r.mins} min away. ` : ''}${g ? esc(g.park) + ' ' : ''}<a href="https://www.google.com/maps/dir/?api=1&destination=${la.toFixed(6)},${lo.toFixed(6)}">Directions</a>`], ['Bathrooms', list(wc, p => `mile ${(p.d / MI).toFixed(1)}${shut(p) ? ' (closed)' : ''}`)], ['Water', list(wa, p => 'mile ' + (p.d / MI).toFixed(1)) + (winter() && wa.length ? ' (often off in winter)' : '')], ...(cf.length ? [['Coffee at the end', esc(cf[0].n)]] : [])]);
}
function mileList(r) {
  const notes = r.ob ? r.mileNotes.slice(0, Math.ceil(r.mileNotes.length / 2)) : r.mileNotes;
  return `<ol class="list">${notes.map(n => `<li><b>Mile ${n.m}${n.len < .85 ? ` (last ${n.len.toFixed(1)})` : ''}</b><br>${[cap(n.g.map(z => UNDER[z][0].toLowerCase()).join(', then ') || 'path') + (n.on.length ? ', ' + n.on.map(esc).join(' and ') : ''), n.up < 30 ? 'Flat' : `Up ${Math.round(n.up)} ft`, n.li + n.cr ? [n.li ? `${n.li} light${n.li > 1 ? 's' : ''}` : '', n.cr ? `${n.cr} crossing${n.cr > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ') : '', n.water > .5 ? 'By water' : '', n.loud ? 'Loud' : '', n.stops.includes(1) ? 'Bathroom' : '', n.stops.includes(0) ? 'Water' : '', ...n.flags.map(f => `<b class="w">${esc(f)}</b>`)].filter(Boolean).join(' · ')}</li>`).join('')}</ol>${r.ob ? '<p class="dim">Then the same in reverse.</p>' : ''}`;
}
const SECS = {
  work: ['Workout', stepView],
  pick: ['Why this route', r => recBox(r)],
  hills: ['Terrain and hills', r => `<svg id="prof" class="big" style="--f:${relief(r)}" role="img" aria-label="Surface and elevation from start to finish"></svg><ul class="legend">${surfaces(r).map(([i, l]) => `<li>${swatch(i)}<span>${UNDER[i][0]}</span><b>${mi(l)}, ${pct(l / r.cum.at(-1))}</b></li>`).join('')}</ul>`],
  trail: ['On the ground', ground],
  photos: ['Photos', r => `${r.trail > .5 ? '<div id="webpics"></div>' : ''}${lookBox(r) || `<ul class="list">${spots(r).map(([d, w]) => `<li><b>Mile ${(d / MI).toFixed(1)}: ${esc(w)}</b><br>${pics(r, d)}</li>`).join('')}</ul>`}${r.trail > .5 ? '' : '<div id="webpics"></div>'}`],
  cross: ['Crossings', crossings],
  dirs: ['Directions', r => `${spokenRow(r)}<h2>Turns</h2><ol class="list">${r.turns.map(q => `<li>Mile ${(q.d / MI).toFixed(1)}: ${q.dir}${q.dir === 'Turn around' ? '' : ' onto ' + esc(q.on)}</li>`).join('') || '<li class="dim">None.</li>'}</ol><h2>Mile by mile</h2>${mileList(r)}`],
  cond: ['Conditions', (r, la, lo) => dl2(cond(r, new Date(Date.now() + r.miles * S.pace * 6e4), sun())) + `<p><a href="https://forecast.weather.gov/MapClick.php?lat=${la.toFixed(3)}&lon=${lo.toFixed(3)}">Live forecast</a></p>`],
  park: ['Parking, water', parking],
  more: ['More', (r, la, lo) => `<label for="nm">Name</label><input class="in" id="nm" value="${esc(r.name || '')}" placeholder="${esc(label(r, sel))}"><label for="nt">Notes</label><input class="in" id="nt" value="${esc(r.note || '')}" placeholder="Great at 7am"><div class="row" style="margin-top:10px"><button class="alt" data-a="save">Save</button><button class="alt" data-a="rev">Reverse it</button></div><h2>Ratings</h2><div class="bars">${rate(r).map(([n, v]) => `<div><span>${n}</span><i><b style="width:${v * 10}%"></b></i><em>${v}/10</em></div>`).join('')}</div><p><a href="https://www.strava.com/maps/global-heatmap?sport=Run#13/${la.toFixed(5)}/${lo.toFixed(5)}">Runners on Strava’s heat map</a></p>`]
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
    view.innerHTML = `<div class="rt"><div class="row sp"><h1>${r.name ? esc(r.name) : esc(label(r, sel))}</h1><button class="txt" data-a="${r.id ? 'saved' : 'results'}">Back</button></div>
  <p class="dim sub">${r.miles.toFixed(1)} mi ${r.ob ? 'out and back' : r.laps > 1 ? `in ${r.laps} laps` : 'loop'}, ${Math.round(r.climb)} ft climb${recRow(r)}</p>
  ${k ? `<div class="wks"><button data-sec="work"><b>${esc(k.w.name)}</b>${wbar(k.w, r)}</button><button class="alt" data-w="wmap">On the map</button></div>` : ''}
  <p class="gist">${gistLine(r, true)}</p>
  ${r.spot ? `<p class="park"><b>P</b><a href="https://www.google.com/maps/dir/?api=1&destination=${la.toFixed(6)},${lo.toFixed(6)}" target="_blank" rel="noopener">Park at ${esc(r.spot)}</a><span>, ${r.mins} min drive</span></p>` : ''}
  <div id="rtpics" class="thumbs"></div>
  <button class="chart" data-sec="hills" aria-label="Terrain and hills, ${Math.min(...r.prof)} to ${Math.max(...r.prof)} feet"><svg id="prof" style="--f:${relief(r)}" aria-hidden="true"></svg></button>
  <button class="tags" data-sec="trail" aria-label="On the ground: ${tg.map(t => t[0].replace(/<.*>/, '')).join(', ')}">${tg.map(([t, w]) => `<span class="${w ? 'w' : ''}">${t}</span>`).join('')}</button>
  <div class="secs">${['cross', 'dirs', 'cond', 'park', 'photos', 'more'].map(s => `<button data-sec="${s}">${SECS[s][0]}</button>`).join('')}</div>
  <div class="row acts"><button class="go" data-a="gpx">Send to COROS</button><button class="alt" data-a="edit" aria-pressed="${edit}">${edit ? 'Done' : 'Edit'}</button><button class="alt" data-a="save">${r.id ? 'Saved' : 'Save'}</button>${undo.length ? '<button class="alt" data-a="undo">Undo</button>' : ''}</div></div>`;
  }
  chart(r);
}
// Every chart keeps the same scale up to 250 ft, so a flat route draws flat, on a shorter chart instead of under blank space.
const relief = r => Math.max(.4, Math.min(1, (Math.max(...r.prof) - Math.min(...r.prof)) / 250)).toFixed(2);
function chart(r) {
  const el = $('#prof'); if (!el) return; const T = r.cum.at(-1), w = el.clientWidth || 340, H = el.clientHeight || 90, base = H - 20, lw = Math.min(...r.prof), top = Math.max(...r.prof), hi = lw + 250 * Math.max(relief(r), (top - lw) / 250), n = r.prof.length - 1, X = i => i / n * w, Y = z => base - 3 - (z - lw) / (hi - lw) * (base - 12);
  const area = (a, b) => { const i0 = Math.floor(a / T * n), i1 = Math.min(n, Math.ceil(b / T * n)), xs = []; for (let i = i0; i <= i1; i++) xs.push(X(i).toFixed(1) + ',' + Y(r.prof[i]).toFixed(1)); return `M${X(i0).toFixed(1)},${base}L${xs.join('L')}L${X(i1).toFixed(1)},${base}Z`; }, text = (x, a, t) => `<text x="${x}" y="${H - 4}" text-anchor="${a}" font-size="13" fill="var(--dim)">${t}</text>`;
  el.innerHTML = r.under.map(z => `<path d="${area(z[1], z[2])}" fill="${UNDER[z[0]][1]}"/>`).join('') + `<polyline points="${r.prof.map((z, i) => X(i).toFixed(1) + ',' + Y(z).toFixed(1)).join(' ')}" fill="none" stroke="var(--ink)" stroke-width="2"/>` + r.xings.map(z => `<circle cx="${(z.d / T * w).toFixed(1)}" cy="${base - 8}" r="5" fill="#fff" stroke="${XC[z.risk]}" stroke-width="2.5"/>`).join('') + crowds(r).map(([a, b]) => `<rect x="${(a / T * w).toFixed(1)}" y="${base}" width="${((b - a) / T * w).toFixed(1)}" height="4" fill="${CROWD}"/>`).join('') + text(0, 'start', 'Start') + text(w / 2, 'middle', 'Mile ' + (r.miles / 2).toFixed(1)) + text(w, 'end', `${lw} to ${top} ft`);
}
view.addEventListener('click', e => {
  const b = e.target.closest('[data-sec]'); if (b) { if (b.dataset.sec === 'work') { const w = b.querySelector('.wbar'), y = w?.getBoundingClientRect(), [i, f] = w ? barAt(w, e.clientX) : [], s = steps(R())[i]; return stepOpen(s && e.clientY > y.top - 8 ? s.a + f * (s.b - s.a) : null); } if (pop) { pop = null; if (sec === 'work') { render(); return stepShow(); } draw(); } const was = sec; sec = b.dataset.sec; render(); if (was === 'work') { tip(''); if (xsel) xcard(null); setTimeout(() => { if (screen === 'detail' && !sec) { size(); fit(R().P); } }, 60); } $('#sheet').scrollTop = 0; return; }
  if (!e.target.closest('[data-spot]')) return; e.preventDefault(); const t = gist(R()).t; if (!t) return; focus(t.x, t.y); if (t.light != null) xcard(t); else tip(`Mile ${(t.d / MI).toFixed(1)}: ${t.why}${t.on && t.on !== 'Unnamed path' ? ' on ' + t.on : ''}.`);
});
