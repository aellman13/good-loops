// ---- website only: where to run around here, and trips saved before leaving
const GO = (t, q) => `<a href="https://www.google.com/search?${esc(new URLSearchParams({ q }))}" target="_blank" rel="noopener">${t}</a>`;
let spotsNear = [];
// The named, marked routes and trails on this map, nearest first.
function whereTo() {
  const seen = new Set(), key = n => n.toLowerCase().replace(/^the /, ''), d = z => Math.hypot(z.x - S.start[0], z.y - S.start[1]) * 1.3;
  const marked = (M.runs || []).map(z => ({ ...z, on: 1 })).sort((a, b) => b.run - a.run), trails = (M.trails || []).filter(t => !(t.mi < .9)).map(t => { let x = t.x, y = t.y; for (const z of t.starts) if (x == null || Math.hypot(z[1] - S.start[0], z[2] - S.start[1]) < Math.hypot(x - S.start[0], y - S.start[1])) [, x, y] = z; return { n: t.n, mi: t.mi, s: t.s, x, y }; }).filter(t => t.x != null);
  for (const z of marked) { const t = trails.find(t => key(t.n) === key(z.n)); if (t) z.s = t.s; }
  return [...marked, ...trails].filter(z => !seen.has(key(z.n)) && seen.add(key(z.n))).map(z => ({ ...z, d: d(z) })).sort((a, b) => a.d - b.d).slice(0, 12);
}
function whereView() {
  spotsNear = whereTo(); const [la, lo] = ll(...S.start), here = REG[S.region].n, city = REG[S.region].dyn ? M.towns.find(t => t[3] === 0)?.[0] || '' : 'NY', town = here + (city && city !== here ? ' ' + city : '');
  view.innerHTML = `<div class="row sp"><h1>Where to run</h1><button class="txt" data-a="plan">Back</button></div><p class="dim">Near ${esc(S.startName)}</p>
  <h2>See where runners go</h2><p>No free source lets the app show runners’ own tracks, so these open outside it.</p><ul class="list"><li><a href="https://www.strava.com/maps/global-heatmap?sport=Run#13/${la.toFixed(3)}/${lo.toFixed(3)}" target="_blank" rel="noopener">Strava’s heat map here</a><br><span class="dim">Brighter lines have more runs</span></li><li>${GO('Routes local runners recommend', `best running routes ${town} reddit`)}</li><li>${GO('Running clubs and group runs', `running club group run ${town}`)}</li></ul>
  <h2>Marked routes and long trails</h2>${spotsNear.length ? `<ul class="list">${spotsNear.map((z, i) => `<li><b>${esc(z.n)}</b>, ${mi(z.d)} away<br>${[z.on ? z.run ? 'Marked running route' : 'Marked walking route' : '', z.mi ? `${z.mi} mi on this map` : '', z.s?.length ? z.s.join(' and ') : ''].filter(Boolean).join(', ')}<br>${z.d < S.miles * MI * .42 ? `<button class="txt" data-w="via" data-i="${i}">Run it from my start</button>` : ''}<button class="txt" data-w="at" data-i="${i}">Start there</button></li>`).join('')}</ul>` : '<p class="dim">None on this map.</p>'}`;
}
// ---- trips
const trip = { n: '', mi: [5, 8], hits: null, at: null, q: '', busy: '' };
function tripView() {
  view.innerHTML = `<div class="row sp"><h1>Plan a trip</h1><button class="txt" data-a="saved">Back</button></div>${trip.busy ? `<p id="tripbusy">${esc(trip.busy)}</p>` : `<p class="dim">Saves the map and good routes on this phone, so they work without signal.</p>
  <label for="tq">Where you’re staying</label><div class="row"><input class="in" id="tq" style="flex:1" value="${esc(trip.at ? trip.at.n : trip.q)}" placeholder="Hotel, address or town"><button class="alt" data-w="tfind" style="flex:none">Search</button></div>
  ${trip.hits ? `<ul class="list">${trip.hits.map((x, i) => `<li><button class="txt" data-w="tpick" data-i="${i}">${esc(x.full)}</button></li>`).join('') || '<li class="dim">Nothing found. Try adding the town.</li>'}</ul>` : ''}
  <label for="tn">Trip name</label><input class="in" id="tn" value="${esc(trip.n)}" placeholder="Like Chicago in May">
  <label>Distances</label><div class="chips">${[3, 5, 8, 10, 13].map(m => `<button data-w="tmi" data-m="${m}" aria-pressed="${trip.mi.includes(m)}">${m} mi</button>`).join('')}</div>
  <button class="go" data-w="tgo" ${trip.at && trip.mi.length ? '' : 'disabled'} style="margin-top:14px">Save this trip</button>`}`;
}
const tripKeep = () => { if ($('#tn')) trip.n = $('#tn').value.trim(); if ($('#tq') && !trip.at) trip.q = $('#tq').value.trim(); };
async function tripFind() {
  trip.at = null; tripKeep(); if (trip.q.length < 3) return tip('Type a hotel, address or town.');
  try { const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'jsonv2', limit: 5, q: trip.q })); if (!r.ok) throw 0; tripKeep(); trip.hits = (await r.json()).map(x => ({ la: +x.lat, lo: +x.lon, n: x.name || x.display_name.split(',').slice(0, 2).join(' ').trim(), full: x.display_name.split(', ').slice(0, 5).join(', ') })); if (screen === 'trip') tripView(); } catch { tip('Search needs a signal. Try again.'); }
}
async function tripSave() {
  tripKeep(); const { at } = trip, L = [...trip.mi].sort((a, b) => a - b), n = trip.n || at.n, was = { miles: S.miles, drive: S.drive }, none = []; let count = 0;
  S.drive = false; S.miles = L.at(-1); const there = await arrive(at.la, at.lo, at.n); S.drive = was.drive; S.miles = was.miles; keep(); if (!there) return;
  const tok = going, home = S.region; S.include = []; S.area = null; if (!myPlaces().some(([, p]) => same(p))) store.put('places', uid(), { n: at.n, x: S.start[0], y: S.start[1], region: home });
  screen = 'trip'; busy = true;
  try { for (const m of L) {
    trip.busy = `Finding ${m} mile routes…`; if (screen === 'trip') tripView();
    const r = await ask('loops', { o: { ...prefs(), miles: m, places: undefined } }); if (tok !== going || S.region !== home) return;
    if (r.error || r.risky) { none.push(m); continue; }
    r.routes.slice(0, 2).forEach((q, i) => { take(q, q); store.put('routes', uid(), { name: label(q, i), note: '', miles: q.miles, E: JSON.stringify(q.E), s: q.s, laps: q.laps || 1, region: home, t: Date.now() + count, map: M.date, trip: n }); count++; });
  } } catch { none.push('some'); } finally { trip.busy = ''; busy = false; if (screen === 'trip') tripView(); }
  Object.assign(trip, { n: '', at: null, hits: null, q: '' }); go('saved'); tip(count ? `${n} is saved: ${count} route${count === 1 ? '' : 's'}.${none.length ? ` No good route for ${none.join(' or ')} mi.` : ''}` : 'No good routes from there. Try a different start or distance.');
}
// Saved loops, grouped by trip
const byTrip = L => { const t = {}; for (const [, r] of L) if (r.trip) t[r.trip] = Math.max(t[r.trip] || 0, r.t); return L.sort(([, a], [, b]) => (a.trip ? 1 : 0) - (b.trip ? 1 : 0) || (a.trip !== b.trip ? t[b.trip] - t[a.trip] || (a.trip < b.trip ? -1 : 1) : a.trip ? a.t - b.t : b.t - a.t)); };
const tripHead = (L, i) => { const t = L[i][1].trip; return t && (!i || L[i - 1][1].trip !== t) ? `<li><h2 style="margin:12px 0 0">${esc(t)}</h2></li>` : ''; };
view.addEventListener('input', e => { if (e.target.id === 'tq' && trip.at) { trip.at = null; trip.q = e.target.value; const b = view.querySelector('[data-w=tgo]'); if (b) b.disabled = true; } });
view.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!d?.w) return; const z = spotsNear[d.i];
  if (d.w === 'where') go('where'); if (d.w === 'trip') go('trip');
  if (d.w === 'at' && z) { off = [z.x, z.y]; scale = Math.max(scale, .06); S.drive = false; screen = 'plan'; setStart(z.x, z.y, z.n); go('plan'); }
  if (d.w === 'via' && z) { S.include = [{ x: z.x, y: z.y, n: z.n }]; S.drive = false; keep(); go('plan'); findLoops(); }
  if (d.w === 'tfind') tripFind(); if (d.w === 'tpick') { tripKeep(); trip.at = trip.hits[d.i]; trip.n ||= trip.at.n; trip.hits = null; tripView(); }
  if (d.w === 'tmi') { tripKeep(); const m = +d.m; trip.mi = trip.mi.includes(m) ? trip.mi.filter(q => q !== m) : [...trip.mi, m]; tripView(); }
  if (d.w === 'tgo') tripSave();
});
