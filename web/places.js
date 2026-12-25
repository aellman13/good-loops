// ---- website only: a map for any place, made on the phone the first time and kept for offline use
const BUILT = { brooklyn: [40.565, -74.045, 40.742, -73.855], kingston: [41.7, -74.32, 42.1, -73.9], tarrytown: [40.99, -73.95, 41.17, -73.78] };
let maps = LS.get('maps', []), making = null; S.auto ??= true;
const mapKey = id => new URL('gl-map/' + id + '.json', location.href).href, mapBox = () => caches.open('gl-maps');
function addReg(m) { REG[m.id] = { n: m.n, at: m.at, sn: m.n, river: '', mph: 26, go: 'I can drive', dyn: 1, half: m.half }; for (const c of ['blocks_' + m.id, 'avoid_' + m.id]) if (!COLS.includes(c)) { COLS.push(c); saved[c] = LS.get(c, {}); } }
maps.forEach(addReg);
async function getMap(id) { const r = await (await mapBox()).match(mapKey(id)); if (!r) throw new Error('missing'); const j = await r.json(); return [j.graph, j.map]; }
async function dropMap(id) { maps = maps.filter(m => m.id !== id); LS.set('maps', maps); delete have[id]; try { await (await mapBox()).delete(mapKey(id)); } catch {} if (id !== S.region) delete REG[id]; }
const usedMap = id => Object.values(saved.routes).some(r => r.region === id) || Object.values(saved.places).some(p => p.region === id);
// How far a run can reach, and so how much map it needs either side of the start.
const reach = () => S.drive ? (S.mins > 15 ? 6000 : 4400) : S.miles * MI * .3, halfFor = () => Math.round(Math.min(9000, Math.max(4000, reach() * 1.02 + (S.drive ? 2900 : 1500))));
const fits = (m, la, lo) => { const k = 111132, x = Math.abs(lo - m.at[1]) * k * Math.cos(la * Math.PI / 180), y = Math.abs(la - m.at[0]) * k; return Math.max(x, y) + reach() * .8 <= m.half; };
function covers(g, m, la, lo) { // a hand-built town counts if its streets surround this spot, not just touch it
  const [LO, LA, KX, KY] = m.origin, x = (lo - LO) * KX, y = (la - LA) * KY, X = g.nodes.x, Y = g.nodes.y, pts = [[x, y, 250], ...Array.from({ length: 8 }, (_, i) => [x + 2200 * Math.cos(i * Math.PI / 4), y + 2200 * Math.sin(i * Math.PI / 4), 700])], hit = pts.map(() => 0);
  for (let i = 0; i < X.length; i++) for (let j = 0; j < pts.length; j++) if (!hit[j] && Math.hypot(X[i] / 2 - pts[j][0], Y[i] / 2 - pts[j][1]) < pts[j][2]) hit[j] = 1; return hit[0] && hit.reduce((a, b) => a + b) >= 6;
}
async function mapAt(la, lo) {
  for (const [id, b] of Object.entries(BUILT)) if (la > b[0] && la < b[2] && lo > b[1] && lo < b[3]) try { const r = REG[id]; have[id] ||= await Promise.all([r.g, r.m].map(f => fetch(f).then(q => { if (!q.ok) throw 0; return q.json(); }))); if (covers(...have[id], la, lo)) return id; if (id !== S.region) delete have[id]; } catch {}
  return maps.filter(m => fits(m, la, lo)).sort((a, b) => b.t - a.t)[0]?.id;
}
const showMaking = (p, t) => { if (!making) return; const el = $('#mk'); if (el) { el.querySelector('.num').textContent = Math.round(p * 100) + '%'; el.querySelector('i b').style.width = p * 100 + '%'; el.querySelector('span').textContent = t; } };
function makeMap(la, lo, name) {
  // The map server only sees this area's rounded centre, never the exact spot.
  const c = [Math.round(la * 200) / 200, Math.round(lo * 200) / 200], half = halfFor(); $('#sheet').classList.remove('min'); tip('');
  view.innerHTML = `<h1>Mapping ${esc(name)}</h1><p class="dim">First time here, so the app is collecting streets, sidewalks, trails and hills. Usually under a minute, longer for big cities. Then it’s saved on this phone.</p><div id="mk"><div class="mkbar"><i><b style="width:0"></b></i></div><p><b class="num">0%</b> <span>Downloading streets</span></p></div><button class="alt" data-w="stopmap" style="width:100%">Cancel</button>`; $('#sheet').scrollTop = 0;
  return new Promise((ok, no) => {
    const w = new Worker('builder.js'), end = f => { w.terminate(); making = null; f(); }; making?.stop(); making = { stop: () => end(() => no(new Error('stopped'))) };
    w.onerror = () => end(() => no(new Error('builder')));
    w.onmessage = async ({ data: m }) => {
      if (m.p != null) return showMaking(m.p, m.t); if (m.err) return end(() => no(new Error(m.err)));
      const id = 'm' + uid(), e = { id, n: m.r.map.town || name, at: c, half, t: Date.now(), d: m.r.map.date }; have[id] = [m.r.graph, m.r.map];
      try { await (await mapBox()).put(mapKey(id), new Response(JSON.stringify(m.r))); maps.push(e); LS.set('maps', maps); navigator.storage?.persist?.(); } catch { e.temp = 1; }
      addReg(e); if (e.temp) tip('This phone is out of space, so the map won’t be kept.');
      const spare = maps.filter(z => z.id !== id && z.id !== S.region && !usedMap(z.id)).sort((a, b) => a.t - b.t); while (maps.length > 8 && spare.length) await dropMap(spare.shift().id);
      end(() => ok(id));
    };
    w.postMessage({ center: c, half });
  });
}
const mapErr = e => ({ stopped: '', empty: 'There are no streets or paths to run on here.', hills: 'The hill data didn’t load. Try again in a minute.' })[e.message] ?? (navigator.onLine ? 'The free map server is busy. Try again in a minute.' : 'No signal, and this place isn’t saved on your phone yet.');
let going = 0;
async function arrive(la, lo, name, auto) { // put the start here, fetching a map if there isn't one
  const tok = ++going; S.auto = !!auto;
  try {
    let id = await mapAt(la, lo); if (tok !== going) return false; id ||= await makeMap(la, lo, auto ? 'around you' : name); if (tok !== going) return false;
    if (id !== S.region || !G) await load(id); const [x, y] = toXY(la, lo); let b = 1e9; for (let i = 0; i < G.nodes.x.length; i++) { const d = Math.hypot(G.nodes.x[i] / 2 - x, G.nodes.y[i] / 2 - y); if (d < b) b = d; }
    off = [x, y]; zoom(Math.max(scale, .09)); setStart(x, y, name); if (b > 500) tip(`The nearest mapped street is ${metres(b)} away.`); return true;
  } catch (e) { if (tok !== going) return false; const t = mapErr(e); if (!G) { await load(BUILT[S.region] ? S.region : 'kingston'); } else render(); if (t) tip(t, 'Try again', () => { tip(''); arrive(la, lo, name, auto); }, true); return false; }
}
const locate = ms => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok(p.coords), no, { enableHighAccuracy: true, maximumAge: 3000, timeout: ms }) : no({ code: 0 }));
let lostMe = '';
async function nearMe(quiet) {
  if (!quiet) tip('Finding you…', '', null, true);
  try { const c = await locate(15000); if (quiet && G && (screen !== 'plan' || busy)) return true; tip(''); me = { la: c.latitude, lo: c.longitude, acc: c.accuracy, h: null }; await arrive(me.la, me.lo, 'your location', true); return true; }
  catch (e) { lostMe = e.code === 1 ? 'Location is off for this site. Turn it on in your browser settings, or search for a place.' : 'Couldn’t find you. Try again, or search for a place.'; if (!quiet || e.code === 1) tip(lostMe); return false; }
}
async function boot() {
  const m = REG[S.region]; if (m.dyn) try { have[S.region] = await getMap(S.region); } catch { maps = maps.filter(z => z.id !== S.region); LS.set('maps', maps); S.region = 'kingston'; S.start = null; }
  if (!S.auto) return load(S.region);
  if (S.start) { await load(S.region); nearMe(true); return; } // seen before: show the last map at once, then move to you
  view.innerHTML = '<h1>Finding you…</h1><p>Good Loops plans runs from where you are. Allow location when your phone asks.</p><p class="dim">Your exact spot stays on this phone.</p><button class="alt" data-w="noloc" style="width:100%">Pick a town instead</button>';
  if (!await nearMe() && !G) { S.auto = false; await load(S.region); tip(lostMe); }
}
// Growing the map when the run gets longer than the area fetched so far.
async function enough() {
  const m = maps.find(z => z.id === S.region); if (!REG[S.region].dyn) return true; const [la, lo] = ll(...S.start); if (m && fits(m, la, lo)) return true;
  const n = S.startName, au = S.auto, old = S.region, oldO = M.origin, keepInc = S.include.map(p => [...ll(p.x, p.y), p.n]), area = S.area?.map(p => ll(...p)), bl = Object.values(saved['blocks_' + old] || {}).map(r => r.map(p => ll(...p))), av = Object.values(saved['avoid_' + old] || {}).map(a => ({ ...a, pts: a.pts.map(p => ll(...p)) }));
  if (!await arrive(la, lo, n, au) || S.region === old) return false;
  S.include = keepInc.map(([a, b, t]) => { const [x, y] = toXY(a, b); return { x, y, n: t }; }); S.area = area ? area.map(p => toXY(...p)) : null; if (!BUILT[S.region]) { for (const r of bl) store.put('blocks', uid(), r.map(p => toXY(...p))); for (const a of av) store.put('avoid', uid(), { ...a, pts: a.pts.map(p => toXY(...p)) }); }
  for (const [id, p] of Object.entries(saved.places)) if (p.region === old) { const k = oldO; if (k) { const q = toXY(p.y / k[3] + k[1], p.x / k[2] + k[0]); store.put('places', id, { ...p, x: q[0], y: q[1], region: S.region }); } }
  keep(); if (!usedMap(old)) dropMap(old); return true;
}
const regBar = () => `<div class="chips one" role="group" aria-label="Where"><button data-w="here" aria-pressed="${!!S.auto}">Near me</button>${[...maps].sort((a, b) => b.t - a.t).filter(m => !(S.auto && m.id === S.region)).slice(0, 5).map(m => m.id).concat(Object.keys(BUILT)).map(k => `<button data-rg="${k}" aria-pressed="${k === S.region && !S.auto}">${esc(REG[k].n)}</button>`).join('')}</div>`;
const mapList = () => maps.length ? `<h2>Maps on this phone</h2><ul class="list">${maps.map(m => `<li><b>${esc(m.n)}</b>, ${Math.round(m.half * 2 / MI)} mi across, from ${esc(m.d)}<br>${usedMap(m.id) || m.id === S.region ? '<span class="dim">In use</span>' : `<button class="txt" data-w="delmap" data-id="${m.id}">Delete</button>`}</li>`).join('')}</ul>` : '';
view.addEventListener('click', e => { const b = e.target.closest('button'), a = b?.dataset.w; if (a === 'here') nearMe(); if (a === 'stopmap') making?.stop(); if (a === 'noloc') { going++; S.auto = false; if (!G) load(S.region); } if (a === 'delmap') dropMap(b.dataset.id).then(render); });
// Search anywhere. One request per tap on the button, as the free address service asks.
{ const q = $('#q'), local = q.oninput, h = $('#hits');
  const world = async () => { const t = q.value.trim(); if (t.length < 3) return; h.hidden = false; h.innerHTML = '<li><button disabled>Searching…</button></li>';
    try { const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'jsonv2', limit: 5, q: t })); if (!r.ok) throw 0; const L = await r.json(); if (q.value.trim() !== t) return; h.innerHTML = L.length ? L.map((x, i) => `<li><button data-w="${i}">${esc(x.display_name.split(', ').slice(0, 4).join(', '))}</button></li>`).join('') : '<li><button disabled>Nothing found. Try adding the town.</button></li>';
      h.onclick = ev => { const b = ev.target.closest('[data-w]'); if (!b) return; const x = L[b.dataset.w], n = x.name || x.display_name.split(',').slice(0, 2).join(' ').trim(); h.hidden = true; q.value = ''; q.blur(); if (mode === 'place') { const [X, Y] = toXY(+x.lat, +x.lon); if (Math.hypot(X - S.start[0], Y - S.start[1]) > reach() * 1.6) return tip('That’s too far for this run.'); return addPlace(X, Y, n); } if (screen !== 'plan') go('plan'); arrive(+x.lat, +x.lon, n); };
    } catch { h.innerHTML = '<li><button disabled>Search needs a signal. Try again.</button></li>'; } };
  q.oninput = e => { local(e); const t = q.value.trim(); if (t.length < 3) return; h.querySelector('button[disabled]')?.parentNode.remove(); h.hidden = false; const li = document.createElement('li'); li.innerHTML = `<button><b>Search everywhere</b> for “${esc(t)}”</button>`; li.onclick = ev => { ev.stopPropagation(); world(); }; h.append(li); };
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); world(); } });
}
