// ---- website only: a map for any place, made on the phone the first time and kept for offline use
const BUILT = { brooklyn: [40.565, -74.045, 40.742, -73.855], kingston: [41.7, -74.32, 42.1, -73.9], tarrytown: [40.99, -73.95, 41.17, -73.78] };
const LOTS = __LOTS__; // lots and no-parking roads looked up by hand, from parking.json
const MV = 10; // raise when new maps hold more than old ones; unused old maps are then made again
let maps = LS.get('maps', []), making = null, opening = true; S.auto ??= false;
const mapKey = id => new URL('gl-map/' + id + '.json', location.href).href, mapBox = () => caches.open('gl-maps');
function addReg(m) { REG[m.id] = { n: m.n, at: m.at, sn: m.n, river: '', mph: 26, go: 'I can drive', dyn: 1, half: m.half }; for (const c of ['blocks_' + m.id, 'avoid_' + m.id]) if (!COLS.includes(c)) { COLS.push(c); saved[c] = LS.get(c, {}); } }
maps.forEach(addReg);
async function getMap(id) { const r = await (await mapBox()).match(mapKey(id)); if (!r) throw new Error('missing'); const j = await r.json(); return [j.graph, j.map]; }
async function dropMap(id) { maps = maps.filter(m => m.id !== id); LS.set('maps', maps); delete have[id]; try { await (await mapBox()).delete(mapKey(id)); } catch {} if (id !== S.region) delete REG[id]; }
const usedMap = id => Object.values(saved.routes).some(r => r.region === id) || Object.values(saved.places).some(p => p.region === id);
// How far a run can reach, and so how much map it needs either side of the start.
const reach = () => S.way === 'one' ? Math.min(7000, S.miles * MI * .85) : S.miles * MI * .3, halfFor = () => Math.round(Math.min(9000, Math.max(4000, reach() * 1.02 + 1500)));
// Recommended routes near a start need the map to hold all of them: up to 6.5 km each way on foot, 9 km when driving.
const roundAt = (la, lo) => [Math.round(la * 200) / 200, Math.round(lo * 200) / 200], span = (p, c) => { const k = 111132, kx = k * Math.cos(c[0] * Math.PI / 180); return Math.max(...p.pts.map(q => Math.max(Math.abs(q[0] - c[0]) * k, Math.abs(q[1] - c[1]) * kx))) + 300; };
const picksBy = (la, lo) => { const c = roundAt(la, lo), max = S.drive ? 9000 : 6500; return PICKS.filter(p => Math.hypot((p.at[0] - la) * 111132, (p.at[1] - lo) * 111132 * Math.cos(la * Math.PI / 180)) < (S.drive ? 9000 : 5000) && span(p, c) <= max); };
// A finish the runner picked has to be on the map too, however short the run asked for.
const finNeed = c => S.way === 'one' && S.fk === 'spot' && S.fspot ? span({ pts: [[S.fspot.la, S.fspot.lo]] }, c) + 300 : 0, FIN_MAX = 9000;
const fits = (m, la, lo) => { const k = 111132, x = Math.abs(lo - m.at[1]) * k * Math.cos(la * Math.PI / 180), y = Math.abs(la - m.at[0]) * k; return Math.max(x, y) + reach() * .8 <= m.half && finNeed(m.at) <= m.half && picksBy(la, lo).every(p => span(p, m.at) <= m.half); };
function finOn(g = G, m = M) { const [LO, LA, KX, KY] = m.origin, x = (S.fspot.lo - LO) * KX, y = (S.fspot.la - LA) * KY, X = g.nodes.x, Y = g.nodes.y; for (let i = 0; i < X.length; i++) if (Math.hypot(X[i] / 2 - x, Y[i] / 2 - y) < 350) return true; return false; } // is the picked finish beside a street on this map
function covers(g, m, la, lo) { // a hand-built town counts if its streets surround this spot, not just touch it
  const [LO, LA, KX, KY] = m.origin, x = (lo - LO) * KX, y = (la - LA) * KY, X = g.nodes.x, Y = g.nodes.y, pts = [[x, y, 250], ...Array.from({ length: 8 }, (_, i) => [x + 2200 * Math.cos(i * Math.PI / 4), y + 2200 * Math.sin(i * Math.PI / 4), 700])], hit = pts.map(() => 0);
  for (let i = 0; i < X.length; i++) for (let j = 0; j < pts.length; j++) if (!hit[j] && Math.hypot(X[i] / 2 - pts[j][0], Y[i] / 2 - pts[j][1]) < pts[j][2]) hit[j] = 1; return hit[0] && hit.reduce((a, b) => a + b) >= 6;
}
async function mapAt(la, lo) {
  for (const [id, b] of Object.entries(BUILT)) if (la > b[0] && la < b[2] && lo > b[1] && lo < b[3]) try { const r = REG[id]; have[id] ||= await Promise.all([r.g, r.m].map(f => fetch(f).then(q => { if (!q.ok) throw 0; return q.json(); }))); if (covers(...have[id], la, lo) && (!finNeed([la, lo]) || finOn(...have[id]))) return id; if (id !== S.region) delete have[id]; } catch {}
  return maps.filter(m => fits(m, la, lo) && ((m.v || 1) >= MV || !navigator.onLine || usedMap(m.id))).sort((a, b) => b.t - a.t)[0]?.id;
}
const showMaking = (p, t) => { if (!making) return; const el = $('#mk'); if (el) { el.querySelector('.num').textContent = Math.round(p * 100) + '%'; el.querySelector('i b').style.width = p * 100 + '%'; el.querySelector('span').textContent = t; } };
function makeMap(la, lo, name, least = 0, more = false) {
  // The map server only sees this area's rounded centre, never the exact spot.
  const c = roundAt(la, lo), half = Math.ceil(Math.max(halfFor(), least, Math.min(FIN_MAX, finNeed(c)), ...picksBy(la, lo).map(p => span(p, c)))); $('#sheet').classList.remove('min'); tip('');
  view.innerHTML = `<h1>Mapping ${esc(name)}</h1><p class="dim">${more ? 'A run this long reaches past the map on this phone, so the app is collecting a wider area. Usually about a minute.' : 'First time here, so the app is collecting streets, sidewalks, trails and hills. Usually under a minute, longer for big cities. Then it’s saved on this phone.'}</p><div id="mk"><div class="mkbar"><i><b style="width:0"></b></i></div><p><b class="num">0%</b> <span>Downloading streets</span></p></div><button class="alt" data-w="stopmap" style="width:100%">Cancel</button>`; $('#sheet').scrollTop = 0;
  return new Promise((ok, no) => {
    const w = new Worker('builder.js'), end = f => { w.terminate(); making = null; f(); }; making?.stop(); making = { stop: () => end(() => no(new Error('stopped'))) }; placeSync();
    w.onerror = () => end(() => no(new Error('builder')));
    w.onmessage = async ({ data: m }) => {
      if (m.p != null) return showMaking(m.p, m.t); if (m.err) return end(() => no(new Error(m.err)));
      const id = 'm' + uid(), e = { id, n: m.r.map.town || name, at: c, half, v: MV, sv: m.r.map.sv, cars: m.r.map.cars, t: Date.now(), d: m.r.map.date }; have[id] = [m.r.graph, m.r.map];
      try { await (await mapBox()).put(mapKey(id), new Response(JSON.stringify(m.r))); maps.push(e); LS.set('maps', maps); navigator.storage?.persist?.(); } catch { e.temp = 1; }
      addReg(e); if (e.temp) tip('This phone is out of space, so the map won’t be kept.');
      const spare = maps.filter(z => z.id !== id && z.id !== S.region && !usedMap(z.id)).sort((a, b) => (a.v || 1) - (b.v || 1) || a.t - b.t); while (spare.length && (maps.length > 8 || spare.some(z => (z.v || 1) < MV))) await dropMap(spare.shift().id);
      end(() => ok(id));
    };
    w.postMessage({ center: c, half, known: LOTS });
  });
}
// A map made by an older version, or without the official trail surveys, is made again in the background, once each time the app opens. It keeps its id and its corners, so places, blocked areas
// and avoided stretches still fit; saved routes check their line and trace it again if the streets changed (fitRoute). The new map is used from the next opening: the engine already holds this one.
const freshened = new Set();
function freshen(id) {
  const m = maps.find(z => z.id === id); if (!m || m.temp || freshened.has(id) || !navigator.onLine || ((m.v || 1) >= MV && (!m.sv || Date.now() - (m.tr || 0) < 864e5))) return; freshened.add(id); // a survey that didn't answer is asked again once a day
  const w = new Worker('builder.js'), end = () => { clearTimeout(t); w.terminate(); }, t = setTimeout(end, 300000); w.onerror = end;
  w.onmessage = async ({ data: q }) => { if (q.p != null) return; end(); if (q.err || !maps.some(z => z.id === id)) return; try { await lineAll(); await (await mapBox()).put(mapKey(id), new Response(JSON.stringify(q.r))); maps = maps.map(z => z.id === id ? { ...z, v: MV, sv: q.r.map.sv, tr: Date.now(), cars: q.r.map.cars, d: q.r.map.date } : z); LS.set('maps', maps); } catch {} };
  w.postMessage({ center: m.at, half: m.half, known: LOTS });
}
{ const base = load; load = async function (id) { await base(id); if (REG[id]?.dyn) setTimeout(() => freshen(id), 8000); }; }
const mapErr = e => ({ stopped: '', empty: 'There are no streets or paths to run on here.', hills: 'The hill data didn’t load. Try again in a minute.' })[e.message] ?? (navigator.onLine ? 'The free map server is busy. Try again in a minute.' : 'No signal, and this place isn’t saved on your phone yet.');
let going = 0;
async function arrive(la, lo, name, auto, more) { // put the start here, fetching a map if there isn't one
  const tok = ++going, was = opening; S.auto = !!auto; opening = false; placeWait();
  try {
    let id = await mapAt(la, lo); if (tok !== going) return false; id ||= await makeMap(la, lo, auto ? 'around you' : name, 0, more); if (tok !== going) return false;
    if (id !== S.region || !G) await load(id); const [x, y] = toXY(la, lo); let b = 1e9; for (let i = 0; i < G.nodes.x.length; i++) { const d = Math.hypot(G.nodes.x[i] / 2 - x, G.nodes.y[i] / 2 - y); if (d < b) b = d; }
    LS.set('been', 1); document.body.removeAttribute('data-new'); off = [x, y]; zoom(Math.max(scale, .09)); setStart(x, y, name); if (b > 500) tip(`The nearest mapped street is ${metres(b)} away.`); return true;
  } catch (e) { if (tok !== going) return false; opening = was; const t = mapErr(e); if (!G) { await load(BUILT[S.region] ? S.region : 'kingston'); } else render(); if (t) tip(t, 'Try again', () => { tip(''); arrive(la, lo, name, auto); }, true); return false; }
  finally { placeDone(); }
}
// Near me asks for an exact fix first. Indoors that can time out, so a second try takes a rough or recent position.
const locate = async ms => { const get = (hi, t, age) => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok(p.coords), no, { enableHighAccuracy: hi, maximumAge: age, timeout: t }) : no({ code: 0 })); try { return await get(true, ms, 3000); } catch (e) { if (e.code === 1 || e.code === 0) throw e; return get(false, 8000, 300000); } };
async function nearMe() {
  const tok = ++going; tip('Finding you…', '', null, true); placeWait();
  try { const c = await locate(10000); if (tok !== going) return; tip(''); me = { la: c.latitude, lo: c.longitude, acc: c.accuracy, h: null }; await arrive(me.la, me.lo, 'your location', true); }
  catch (e) { if (tok === going) tip(e.code === 1 ? 'Location is off for this site. Turn it on in your browser settings, or search for a place.' : 'Couldn’t find you. Try again, or search for a place.'); }
  finally { placeDone(); }
}
// Opening the app asks where to run. Nothing is located or downloaded until you choose.
async function boot() {
  const m = REG[S.region]; if (m.dyn) try { have[S.region] = await getMap(S.region); } catch { maps = maps.filter(z => z.id !== S.region); LS.set('maps', maps); S.region = 'kingston'; S.start = null; }
  if (S.startName === 'your location') S.startName = 'your last spot'; S.auto = false; const q = linkIn(); if (!q) placeOld = LS.get('place', null); await load(S.region); if (q) openRoute(q); const t = /^#t:(\w+)$/.exec(location.hash)?.[1]; if (t && BUILT[t]) toTown(t);
}
// Home and one more place are pinned: one tap from the opening screen and the Start row. The first tap on an empty one asks where it is.
const pinOf = k => Object.entries(saved.places).find(([, p]) => p.pin === k), wasHere = !!(LS.get('plan', {}).start || maps.length || Object.keys(saved.places).length || Object.keys(saved.routes).length), been = () => wasHere || !!LS.get('been', 0); // read before the first map loads and gives a start of its own
let pinning = '';
function pinEnd() { pinning = ''; $('#q').placeholder = 'Start: any address or park'; tip(''); }
function pinGo(k) {
  const z = pinOf(k); if (z) { if (screen !== 'plan') go('plan'); return toSpot(z[0]); }
  pinning = k; const q = $('#q'); q.value = ''; q.placeholder = k === 'home' ? 'Home: your address' : 'Second place: its address'; q.focus(); tip(`Search for ${k === 'home' ? 'your home' : 'the place'}, or pick Near me if you’re there.`, 'Cancel', pinEnd, true);
}
function pinSet(k, id) { for (const [i, p] of Object.entries(saved.places)) if (p.pin === k && i !== id) { const { pin, ...r } = p; store.put('places', i, r); } if (id) store.put('places', id, { ...saved.places[id], pin: k }); }
{ const base = setStart; setStart = function (x, y, n) { // the start chosen while pinning becomes that place
    if (!pinning) return base(x, y, n); const k = pinning, name = k === 'home' ? 'Home' : n && !/^your /.test(n) ? n : 'Second place', [la, lo] = ll(x, y), id = uid(); pinEnd();
    store.put('places', id, { n: name, x, y, region: S.region, la, lo, town: townIn(M, x, y, REG[S.region].n), ...(n && !/^your /.test(n) && n !== name ? { addr: n } : {}) }); pinSet(k, id); base(x, y, name); tip(`${name} is set. Change it under Settings.`); }; }
view.addEventListener('click', e => { const b = e.target.closest('[data-pin]'); if (b) pinGo(b.dataset.pin); });
function openView() {
  const t = pinOf('two'); document.body.toggleAttribute('data-new', !been());
  view.innerHTML = `<div class="row sp"><h1>Good Loops</h1><span class="tops"><button class="txt" data-a="saved">Saved</button><button class="txt" data-w="settings">Settings</button></span></div><p class="dim what">Running routes on paths and quiet streets</p>
  <button class="whereto" data-w="else">${bi('find')}<b>Start from…</b><span>Town, address or park</span></button>
  <div class="openb${t ? ' four' : ''}"><button class="alt" data-w="here">Near me</button><button class="alt" data-pin="home">Home</button>${t ? `<button class="alt" data-pin="two">${bi('save')}<span>${esc(t[1].n)}</span></button>` : ''}<button class="alt" data-w="where">Trails</button></div>`;
}
async function toSpot(id) { const p = saved.places[id]; going++; opening = false; S.auto = false; if (!REG[p.region]) { if (await arrive(p.la, p.lo, p.n)) store.put('places', id, { ...p, x: S.start[0], y: S.start[1], region: S.region }); return; } if (p.region !== S.region) await load(p.region); off = [p.x, p.y]; setStart(p.x, p.y, p.n); }
// Growing the map when the run gets longer than the area fetched so far.
async function enough() { const ok = await enoughMap(); if (ok && S.start) await Promise.all([rainSoon([ll(...S.start)]), crowdSoon(...ll(...S.start))]); return ok; } // the map, and whether the ground there is wet
let widening = false; // the same start on a wider map: nothing about the run changes
async function enoughMap() {
  const m = maps.find(z => z.id === S.region), [la, lo] = ll(...S.start), built = !REG[S.region].dyn; if (finNeed(roundAt(la, lo)) > FIN_MAX) { tip(`That finish is ${(finNeed([la, lo]) / MI).toFixed(1)} mi from your start in a straight line, more than one map holds. Pick one within 5 miles.`, 'OK', () => tip(''), true); return false; }
  if (built) { if (!finNeed([la, lo]) || finOn()) return true; } else if (m && fits(m, la, lo)) return true;
  const n = S.startName, au = S.auto, old = S.region, oldO = M.origin, keepInc = S.include.map(p => [...ll(p.x, p.y), p.n]), area = S.area?.map(p => ll(...p)), bl = Object.values(saved['blocks_' + old] || {}).map(r => r.map(p => ll(...p))), av = Object.values(saved['avoid_' + old] || {}).map(a => ({ ...a, pts: a.pts.map(p => ll(...p)) }));
  widening = true; let went; try { went = await arrive(la, lo, n, au, true); } finally { widening = false; } if (!went || S.region === old) return false;
  S.include = keepInc.map(([a, b, t]) => { const [x, y] = toXY(a, b); return { x, y, n: t }; }); S.area = area ? area.map(p => toXY(...p)) : null; if (!BUILT[S.region]) { for (const r of bl) store.put('blocks', uid(), r.map(p => toXY(...p))); for (const a of av) store.put('avoid', uid(), { ...a, pts: a.pts.map(p => toXY(...p)) }); }
  if (!built) for (const [id, p] of Object.entries(saved.places)) if (p.region === old) { const k = oldO; if (k) { const q = toXY(p.y / k[3] + k[1], p.x / k[2] + k[0]); store.put('places', id, { ...p, x: q[0], y: q[1], region: S.region }); } }
  keep(); if (!built && !usedMap(old)) dropMap(old); return true;
}
// Saved places and maps share one menu, so a long list never pushes the screen down. Near me always stays beside it.
const placeTown = p => p.town || (p.region === S.region && M ? townIn(M, p.x, p.y, REG[p.region].n) : REG[p.region]?.n || '');
const spotsKept = () => Object.entries(saved.places).filter(([, p]) => REG[p.region] || p.la != null).sort((a, b) => (b[1].region === S.region) - (a[1].region === S.region) || a[1].n.localeCompare(b[1].n));
const startRow = () => `<div class="strt"><span class="rl">Start</span><button class="near" data-w="here" aria-pressed="${!!S.auto}">Near me</button><button class="near hm" data-pin="home" aria-label="Home" aria-pressed="${!!(pinOf('home') && same(pinOf('home')[1]) && pinOf('home')[1].region === S.region)}">${bi('home')}</button><button class="rowb" id="where" aria-haspopup="dialog" aria-label="Start: ${esc(S.startName)}. Saved places and maps"><b>${esc(S.startName === 'your location' ? 'Your location' : S.startName)}</b>${bi('down')}</button></div>`;
const mapIds = () => [...maps].sort((a, b) => b.t - a.t).map(m => m.id).concat(Object.keys(BUILT).filter(k => { const a = REG[k].at, b = REG[S.region].at; return k === S.region || usedMap(k) || Math.hypot(a[0] - b[0], (a[1] - b[1]) * .75) < .6; }));
let whereRid = null; // the place whose bin was tapped once
function whereMenu() {
  const here = screen === 'plan' && !opening, P = spotsKept(), now = p => here && p.region === S.region && same(p), T = mapIds(), kept = P.some(([, p]) => now(p));
  const go = (v, icon, t, sub, on) => `<button class="wgo" data-wh="${esc(v)}" ${on ? 'aria-current="true"' : ''}>${bi(icon)}<span><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${on ? bi('tick') : ''}</button>`;
  $('#wmenu').innerHTML = `<div class="row sp"><h1 id="wmt">Start from</h1><button class="bk x" data-wx aria-label="Close">${bi('x')}</button></div><div class="wscr"><h2>Saved places</h2>${P.length ? `<ul>${P.map(([id, p]) => `<li>${go('p:' + id, p.pin === 'home' ? 'home' : 'save', p.n, placeTown(p), now(p))}<button class="wbin" data-wr="${esc(id)}" aria-label="Remove ${esc(p.n)}">${whereRid === id ? 'Remove' : bi('bin')}</button></li>`).join('')}</ul>` : '<p class="dim">None yet. Save a start and it shows up here.</p>'}${here && !kept ? `<button class="alt" data-wh="x:name">${bi('plus')}Save ${esc(S.startName)}</button>` : ''}
  <h2>Maps on this phone</h2><ul>${T.map(k => `<li>${go('t:' + k, 'map', REG[k].n, '', here && k === S.region && !kept)}</li>`).join('')}</ul></div>`;
}
{ const d = document.createElement('dialog'); d.id = 'wmenu'; d.setAttribute('aria-labelledby', 'wmt'); document.body.append(d);
  view.addEventListener('click', e => { if (!e.target.closest('#where')) return; whereRid = null; whereMenu(); d.showModal(); });
  addEventListener('popstate', () => d.close());
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) { if (e.target === d) d.close(); return; } const q = b.dataset; if ('wx' in q) return d.close();
    if (q.wr) { if (whereRid !== q.wr) whereRid = q.wr; else { store.del('places', q.wr); whereRid = null; render(); } const at = d.querySelector('.wscr').scrollTop; whereMenu(); d.querySelector('.wscr').scrollTop = at; return d.querySelector(`[data-wr="${CSS.escape(q.wr)}"]`)?.focus(); }
    if (!q.wh) return; d.close(); if (b.getAttribute('aria-current')) return; const [, k, id] = q.wh.match(/^(.):(.*)$/); naming = false; if (k === 'x') { naming = true; plan(); return $('#pn')?.focus(); } k === 'p' ? toSpot(id) : toTown(id);
  });
}
function toTown(id) { going++; opening = false; LS.set('been', 1); document.body.removeAttribute('data-new'); S.auto = false; keep(); id === S.region ? render() : load(id); }
const mapList = () => maps.length ? `<h2>Maps on this phone</h2><ul class="list">${maps.map(m => `<li><b>${esc(m.n)}</b>, ${Math.round(m.half * 2 / MI)} mi across, from ${esc(m.d)}${m.cars ? `, with ${m.cars} federal traffic counts` : ''}<br>${usedMap(m.id) || m.id === S.region ? '<span class="dim">In use</span>' : `<button class="txt" data-w="delmap" data-id="${m.id}">Delete</button>`}</li>`).join('')}</ul>` : '';
view.addEventListener('click', e => { const b = e.target.closest('button'), a = b?.dataset.w; if (a === 'here') nearMe(); if (a === 'stopmap') making?.stop(); if (a === 'else') $('#q').focus(); if (a === 'delmap') dropMap(b.dataset.id).then(render); });
