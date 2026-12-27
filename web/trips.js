// ---- website only: trips saved before leaving
const trip = { n: '', mi: [5, 8], hits: null, at: null, q: '', busy: '' };
function tripView() {
  view.innerHTML = `<div class="row sp"><h1>Plan a trip</h1><button class="txt" data-a="saved">Back</button></div>${trip.busy ? `<p id="tripbusy">${esc(trip.busy)}</p>` : `<p class="dim">Saves the map and good routes on this phone, so they work without signal.</p>
  <label for="tq">Where you’re staying</label><div class="row"><input class="in" id="tq" style="flex:1" value="${esc(trip.at ? trip.at.n : trip.q)}" placeholder="Hotel, address or town"><button class="alt" data-w="tfind" style="flex:none">Search</button></div>
  ${trip.hits ? `<ul class="list">${trip.hits.map((x, i) => `<li><button class="txt" data-w="tpick" data-i="${i}">${esc(x.full)}</button></li>`).join('') || '<li class="dim">Nothing found. Try adding the town.</li>'}</ul>` : ''}
  <label for="tn">Trip name</label><input class="in" id="tn" value="${esc(trip.n)}" placeholder="Like Chicago in May">
  <label>Distances to save routes for (pick any)</label><div class="chips">${[3, 5, 8, 10, 13].map(m => `<button data-w="tmi" data-m="${m}" aria-pressed="${trip.mi.includes(m)}">${m} mi</button>`).join('')}</div>
  <button class="go" data-w="tgo" ${trip.at && trip.mi.length ? '' : 'disabled'} style="margin-top:14px">Save this trip</button>`}`;
}
const tripKeep = () => { if ($('#tn')) trip.n = $('#tn').value.trim(); if ($('#tq') && !trip.at) trip.q = $('#tq').value.trim(); };
async function tripFind() {
  trip.at = null; tripKeep(); if (trip.q.length < 3) return tip('Type a hotel, address or town.');
  try { const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'jsonv2', limit: 5, q: trip.q })); if (!r.ok) throw 0; tripKeep(); trip.hits = (await r.json()).map(x => ({ la: +x.lat, lo: +x.lon, n: x.name || x.display_name.split(',').slice(0, 2).join(' ').trim(), full: x.display_name.split(', ').slice(0, 5).join(', ') })); if (screen === 'trip') tripView(); } catch { tip('Search needs a signal. Try again.'); }
}
async function tripSave() {
  tripKeep(); const from = S.start && { region: S.region, start: S.start, name: S.startName, auto: S.auto, opening }; const { at } = trip, L = [...trip.mi].sort((a, b) => a - b), n = trip.n || at.n, was = { miles: S.miles, drive: S.drive }, none = []; let count = 0;
  S.drive = false; S.miles = L.at(-1); const there = await arrive(at.la, at.lo, at.n); S.drive = was.drive; S.miles = was.miles; keep(); if (!there) return;
  const tok = going, home = S.region; S.include = []; S.area = null; if (!myPlaces().some(([, p]) => same(p))) store.put('places', uid(), { n: at.n, x: S.start[0], y: S.start[1], region: home });
  screen = 'trip'; busy = true;
  try { for (const m of L) {
    trip.busy = `Finding ${m} mile routes…`; if (screen === 'trip') tripView();
    const r = await ask('loops', { o: { ...prefs(), miles: m, places: undefined } }); if (tok !== going || S.region !== home) return;
    if (r.error || r.risky) { none.push(m); continue; }
    r.routes.slice(0, 2).forEach((q, i) => { take(q, q); store.put('routes', uid(), { name: label(q, i), note: '', miles: q.miles, E: JSON.stringify(q.E), s: q.s, laps: q.laps || 1, region: home, t: Date.now() + count, map: M.date, trip: n, ...(q.P ? lineSave(q) : { town: townIn(M, ...S.start, REG[home].n), tk: 1 }) }); count++; });
  } } catch { none.push('some'); } finally { trip.busy = ''; busy = false; if (screen === 'trip') tripView(); }
  Object.assign(trip, { n: '', at: null, hits: null, q: '' });
  // Saving a trip doesn't move you: the start goes back to where it was.
  if (from && REG[from.region] && tok === going) try { if (S.region !== from.region) await load(from.region); S.start = from.start; S.startName = from.name; S.auto = from.auto; opening = from.opening; off = [...from.start]; keep(); } catch {}
  go('saved'); tip(count ? `${n} is saved: ${count} route${count === 1 ? '' : 's'}.${none.length ? ` No good route for ${none.join(' or ')} mi.` : ''}` : 'No good routes from there. Try a different start or distance.');
}
// Saved loops, grouped by trip
const byTrip = L => { const t = {}; for (const [, r] of L) if (r.trip) t[r.trip] = Math.max(t[r.trip] || 0, r.t); return L.sort(([, a], [, b]) => (a.trip ? 1 : 0) - (b.trip ? 1 : 0) || (a.trip !== b.trip ? t[b.trip] - t[a.trip] || (a.trip < b.trip ? -1 : 1) : a.trip ? a.t - b.t : b.t - a.t)); };
const tripHead = (L, i) => { const t = L[i][1].trip; return t && (!i || L[i - 1][1].trip !== t) ? `<li><h2 style="margin:12px 0 0">${esc(t)}</h2></li>` : ''; };
view.addEventListener('input', e => { if (e.target.id === 'tq' && trip.at) { trip.at = null; trip.q = e.target.value; const b = view.querySelector('[data-w=tgo]'); if (b) b.disabled = true; } });
view.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!d?.w) return;
  if (d.w === 'trip') go('trip');
  if (d.w === 'tfind') tripFind(); if (d.w === 'tpick') { tripKeep(); trip.at = trip.hits[d.i]; trip.n ||= trip.at.n; trip.hits = null; tripView(); }
  if (d.w === 'tmi') { tripKeep(); const m = +d.m; trip.mi = trip.mi.includes(m) ? trip.mi.filter(q => q !== m) : [...trip.mi, m]; tripView(); }
  if (d.w === 'tgo') tripSave();
});
