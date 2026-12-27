{
const $ = s => document.querySelector(s), MI = 1609.344, cv = $('#cv'), cx = cv.getContext('2d'), view = $('#view'), tipEl = $('#tip');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('gl:' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('gl:' + k, JSON.stringify(v)); } catch {} } };
// ---- state
const S = Object.assign({ miles: 6, hills: 'rolling', night: false, easy: 60, water: false, toilet: false, coffee: false, trails: true, drive: false, mins: 30, region: 'kingston', per: {}, wind: '', pace: 9.5, start: null, startName: '', include: [], area: null }, LS.get('plan', {}));
const REG = { brooklyn: { n: 'Brooklyn', g: 'graph.json', m: 'map.json', at: [40.6735, -73.9698], sn: 'Grand Army Plaza', river: 'East River', crime: true, mph: 13, go: 'I can travel' }, kingston: { n: 'Kingston', g: 'graph-kingston.json', m: 'map-kingston.json', at: [41.9336, -74.0195], sn: 'Uptown Kingston', river: 'Hudson', mph: 32, go: 'I can drive' }, tarrytown: { n: 'Tarrytown', g: 'graph-tarrytown.json', m: 'map-tarrytown.json', at: [41.0762, -73.8587], sn: 'Main Street and Broadway', river: 'Hudson', mph: 26, go: 'I can drive' } };
const UNDER = [['Paved path', '#2e9b46', []], ['Sidewalk', '#2b78d0', []], ['Packed gravel or dirt', '#b9791f', [14, 6]], ['Dirt, grass or rough', '#8a4b22', [2, 8]], ['Road, no sidewalk', '#d22a20', [9, 9]], ['Street, sidewalk not recorded', '#8b6fc0', [14, 6]], ['Path, surface not recorded', '#7b8580', [2, 8]]];
if (!LS.get('plan', {}).region && S.start) { S.per.brooklyn = { start: S.start, startName: S.startName, include: S.include, area: S.area }; S.start = null; S.startName = ''; S.include = []; S.area = null; }
if (!REG[S.region] && !/^m/.test(S.region)) S.region = 'brooklyn';
const rk = c => c === 'runs' || c === 'tfb' || c === 'routes' || c === 'places' || S.region === 'brooklyn' ? c : c + '_' + S.region;
// Trail notes, in our own words, from public trail guides.
const GUIDE = [
  { m: /^ashokan rail trail/i, t: 'Wide, flat crushed stone along the reservoir and through woods, with mountain and water views.', w: 'No running water anywhere on the trail, so carry your own.',
    wide: 'About 12 ft, wide enough to pass walkers and bikes without breaking stride.', who: 'Walkers, cyclists, runners and dog walkers share it. It’s a multi-use path, not a runners’ trail.', busy: 'Busy. Guides report the lots filling on nice weekends, West Hurley most of all. Early mornings and the Ashokan Station lot are quieter.',
    foot: 'Hard-packed fine crushed stone, smooth and even. No street crossings.', park: 'Free parking at three trailheads, each with a portable restroom. Open sunrise to sunset. Leashed dogs allowed.', winter: 'The lots are plowed but the trail is not. After snow, expect packed snow, ski tracks and ice in shade.',
    s: 'Ulster County trail page', u: 'https://www.ulstercountyny.gov/Our-County/Tourism-Recreation/Ashokan-Rail-Trail' },
  { m: /o&w rail trail|o&w connector/i, t: 'Paved at the Kingston and Hurley end. South through Marbletown and High Falls it turns to gravel, cinder and dirt in farmland and woods.', w: 'It isn’t continuous: past High Falls there’s a gap on busy roads. About 2 paved miles run right beside Route 209.',
    wide: 'Not recorded. Rail-trail width, but narrower and rougher on the natural-surface miles.', who: 'Multi-use: walkers, cyclists and some horse riders on the southern miles.', busy: 'Unknown. I found no reliable reports on crowding.',
    foot: 'Mixed. Smooth asphalt near Hurley, then gravel and cinder. Older trail reports mention soft grass and roots south of High Falls, which may have been improved since.', park: 'Several small lots along the route. No restrooms or water recorded on the trail.', winter: 'No plowing recorded. Shaded gravel holds ice.',
    s: 'TrailLink', u: 'https://www.traillink.com/trail/ow-rail-trail/' },
  { m: /wallkill valley rail trail|rosendale trestle/i, t: 'Stone dust through woods and farms, with the 150-foot-high Rosendale Trestle as the highlight.', w: 'Services are only in New Paltz and Kingston, so there’s no water or restroom in between.',
    wide: 'About 8 ft on average, enough to pass but tighter than the Ashokan.', who: 'Walkers, cyclists, runners and horse riders.', busy: 'Unknown overall. Expect more people near New Paltz and on the trestle.',
    foot: 'Firm stone dust. The trestle has a wood deck, which can be slick when wet or icy.', park: 'Lots at Route 32 near Kingston, Rosendale and New Paltz. The trestle is open dawn to dusk.', winter: 'No plowing recorded. The trestle deck ices before the trail does.',
    s: 'Empire State Trail', u: 'https://empiretrail.ny.gov/poughkeepsie-albany/new-paltz-south-kingston' },
  { m: /kingston point rail trail|brickyard/i, t: 'A paved city rail trail from Midtown down to the Rondout waterfront, through a restored 300-foot railroad tunnel.', w: 'It has a long hill, and in places it runs close beside an active rail line.',
    wide: 'Not recorded. Paved, shared-path width.', who: 'A neighborhood path: walkers, kids, cyclists and runners.', busy: 'Unknown. It links schools, a park and shops, so expect local foot traffic.',
    foot: 'Asphalt, with stone dust on the newer waterfront sections.', park: 'Street parking and lots at Rotary Park and near the Trolley Museum.', winter: 'Plowing isn’t recorded.',
    s: 'TrailLink', u: 'https://www.traillink.com/trail/kingston-point-rail-trail' },
  { m: /midtown linear park/i, t: 'A flat, paved, lit path through Midtown Kingston, part of the Greenline.', w: 'It’s an urban corridor with street crossings, not a getaway trail.',
    wide: '12 ft, paved.', who: 'Local walkers, families, cyclists and runners. A 2025 local write-up also noted e-bikes passing close.', busy: 'Estimate: steady local use, since it runs through the middle of town.',
    foot: 'Smooth asphalt.', park: 'No dedicated lot recorded. Use street parking.', winter: 'Plowing isn’t recorded.',
    s: 'TrailLink', u: 'https://www.traillink.com/trail/midtown-linear-park/' },
  { m: /old croton aqueduct/i, t: 'A dirt path on top of the old aqueduct, threading through woods, estates and village streets along the Hudson towns.', w: 'It crosses streets often, and signs are sparse where it passes through villages.',
    wide: 'Often single-track width, so you’ll slow or step aside to pass.', who: 'The state park describes it as mainly for walking and running. Bikes use parts of it outside mud season.', busy: 'Unknown. I found no reliable reports on crowding.',
    foot: 'Packed dirt with some grass and crushed stone. It gets muddy in thaw and after rain.', park: 'The trail has no lots of its own. Use street parking near any cross street. Free.', winter: 'Not plowed. Dirt freezes rutted and turns to mud in a thaw.',
    s: 'NY State Parks', u: 'https://parks.ny.gov/visit/state-parks/old-croton-aqueduct-state-historic-park' },
  { m: /13 bridges|brothers'? path|pocantico river trail|perry road|buttermilk hill|ferguson lake|lucy's loop|big tree loop|doc's trail|spring trail|lower loop|hudson pines|swan lake|overlook trail|ash tree|eagle hill|witch's spring|gory brook|peaceful path|farm meadow|douglas hill|spook rock|david's loop|greenrock|nature's way|ridge trail|canter alley|old sleepy hollow road trail/i, t: 'Rockefeller State Park Preserve: crushed-stone carriage roads through forest, fields and along the Pocantico River.', w: 'It’s hilly, and the roads form a maze of junctions, so load the route on your watch.',
    wide: 'Carriage-road width, built wide and easy to walk.', who: 'Walkers, runners and permitted horse riders. The map data shows the carriage roads closed to bikes.', busy: 'Unknown. I found no reliable reports on crowding.',
    foot: 'Crushed stone, smooth and well drained, with steady climbs.', park: 'Open sunrise to sunset, year-round. The main lot is off Route 117 and state parks usually charge a vehicle fee, so check before you go.', winter: 'Plowing of the carriage roads isn’t recorded.',
    s: 'NY State Parks', u: 'https://parks.ny.gov/visit/state-parks/rockefeller-state-park-preserve' },
  { m: /tappan zee bridge path|cuomo bridge/i, t: 'The 3.6-mile path across the Hudson on the Cuomo Bridge, with six overlooks.', w: 'Fully exposed: wind and cold are much stronger mid-river. It opened with 6 a.m. to 10 p.m. hours, so check current hours.',
    wide: '12 ft, shared with bikes and separated from traffic by barriers.', who: 'Walkers, runners and cyclists. It’s a visitor attraction as well as a route.', busy: 'Popular. The state reported hundreds of thousands of visitors.',
    foot: 'Concrete, smooth, with a long gentle rise to mid-span.', park: 'Free lots at both landings, limited to four hours. The Tarrytown lot at 333 South Broadway is small.', winter: 'Check the bridge site for weather closures.',
    s: 'Bridge path site', u: 'https://mariomcuomobridge.ny.gov/explore-bridge-path' },
  { m: /county trailway/i, t: 'A paved rail trail running north to south along the Saw Mill River valley.', w: 'No restrooms or water are recorded along it.',
    wide: 'Not recorded. Paved rail-trail width.', who: 'Cyclists, runners and walkers.', busy: 'Unknown. I found no reliable reports on crowding.',
    foot: 'Asphalt, mostly flat.', park: 'Several lots along the route.', winter: 'Plowing isn’t recorded.',
    s: 'Map', u: 'https://www.google.com/maps/search/?api=1&query=County+Trailway+Westchester+NY' }
];
// Kingston only. Seasons from New York DEC; forecast saved when this map was built.
let ready = null, lost = [], hint = null, hintTok = 0, naming = false, searched = '', G, M, W, routes = [], sel = -1, screen = 'plan', mode = '', edit = false, undo = [], draft = [], pop = null, busy = false, off = [0, 0], scale = .06, gl, msg = '';
const COLS = ['routes', 'places', 'runs', 'tfb', 'blocks', 'avoid', ...Object.keys(REG).filter(k => k !== 'brooklyn').flatMap(k => ['blocks_' + k, 'avoid_' + k])], saved = Object.fromEntries(COLS.map(c => [c, LS.get(c, {})]));
const R = () => routes[sel];
const keep = () => LS.set('plan', S);
// ---- saved items: this browser first, then the artifact's own database so other devices see them
let db = null;
const store = {
  put(c, id, v) { c = rk(c); saved[c][id] = v; LS.set(c, saved[c]); db?.doc(c + '/' + id).set({ json: JSON.stringify(v) }).catch(() => tip('Saved on this device only.')); },
  del(c, id) { c = rk(c); delete saved[c][id]; LS.set(c, saved[c]); db?.doc(c + '/' + id).delete().catch(() => {}); }
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
(async () => { try { db = await window.claude?.use?.('db') || null; if (!db) return; for (const c of COLS) { const s = await db.collection(c).get(); if (s.metadata?.fromCache) continue; const o = {}; for (const d of s.docs) { try { o[d.id] = JSON.parse(d.data().json); } catch {} } for (const id in saved[c]) if (!(id in o) && !LS.get('synced', false)) { o[id] = saved[c][id]; db.doc(c + '/' + id).set({ json: JSON.stringify(o[id]) }).catch(() => {}); } saved[c] = o; LS.set(c, o); } LS.set('synced', true); if (screen === 'saved' || screen === 'plan') render(); draw(); } catch {} })();
let dl = null; (async () => { try { dl = await window.claude?.use?.('downloads') || null; } catch {} })();
// ---- worker
let jid = 0; const jobs = {};
const ask = (op, x = {}, onp) => new Promise((ok, no) => { const id = ++jid; jobs[id] = { ok, no, onp }; W.postMessage({ id, op, rg: S.region, ...x }); });
const prefs = () => ({ miles: S.miles, hills: S.hills, night: night(), mud: !!(screen === 'detail' && R() ? wetOf(R()) : wetHere()), easy: S.simple ? 95 : 60, trails: S.trails, water: S.water, toilet: S.toilet, wind: null, start: S.start, include: S.include.map(p => [p.x, p.y]), area: S.area, blocks: Object.values(saved[rk('blocks')]), avoid: Object.values(saved[rk('avoid')]).flatMap(a => a.pts).concat(badPts()) });
const ll = (x, y) => [y / M.origin[3] + M.origin[1], x / M.origin[2] + M.origin[0]];
// ---- messages
let tt; function tip(t, btn, fn, sticky) { clearTimeout(tt); tipEl.hidden = !t; if (!t) return; tipEl.querySelector('span').textContent = t; const b = tipEl.querySelector('button'); b.hidden = !btn; b.textContent = btn || ''; b.onclick = fn || null; if (!sticky) tt = setTimeout(() => { tipEl.hidden = true; }, 6000); }
// ---- map drawing
const CELL = 1500, cells = new Map(); let base = {};
const dark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; };
const css = v => getComputedStyle(document.body).getPropertyValue(v);
const COL = () => dark() ? { water: '#0f2c3d', land: '#1a2420', park: '#1f3d2c', closed: '#262f2b', minor: '#3a4741', major: '#55635b', case: '#0e1512', sec: '#7a6f3c', secC: '#3d3820', hwy: '#7d4a3c', hwyC: '#3a211a', stream: '#1f5673', rail: '#69746e', path: '#6f9a80', trail: '#6fd08a', text: '#c3d2c9', halo: '#18231f', red: '#ff5a4c', alt: '#7fa3c7', ink: '#eef4f0', bg: '#111a17' } : { water: '#a6cfe8', land: '#f1eee6', park: '#c9e3b4', closed: '#dcdccf', minor: '#ffffff', major: '#ffffff', case: '#c9c4b6', sec: '#fbe9a2', secC: '#cdb558', hwy: '#eea08a', hwyC: '#b9644f', stream: '#7db6dc', rail: '#8d8d8d', path: '#8a6a3a', trail: '#1f7a34', text: '#42524a', halo: '#f6f7f5', red: '#d22a20', alt: '#2f6fae', ink: '#13201b', bg: '#ffffff' };
const pline = L => { const p = new Path2D(); for (const r of L || []) for (let i = 0; i < r.length; i += 2) i ? p.lineTo(r[i], r[i + 1]) : p.moveTo(r[i], r[i + 1]); return p; };
let shade = null;
const poly = L => { const p = new Path2D(); for (const g of L) for (const r of g) { for (let i = 0; i < r.length; i += 2) i ? p.lineTo(r[i], r[i + 1]) : p.moveTo(r[i], r[i + 1]); p.closePath(); } return p; };
function prep() {
  base = { land: poly(M.land), parks: poly(M.parks), closed: poly(M.closed), lakes: poly(M.lakes), streams: pline(M.streams), rail: pline(M.rail), hwy: pline(M.hwy) };
  shade = null; if (M.shade) { const im = new Image(); im.onload = () => { if (im.src.endsWith(M.shade?.f)) { shade = im; draw(); } }; im.src = M.shade.f; }
  const n = G.nodes, e = G.edges;
  for (let i = 0; i < e.a.length; i++) {
    const k = e.k[i]; if (k === 8) continue; let x = n.x[e.a[i]] / 2, y = n.y[e.a[i]] / 2; const X = n.x[e.b[i]] / 2, Y = n.y[e.b[i]] / 2, key = Math.floor(x / CELL) + ',' + Math.floor(y / CELL);
    let c = cells.get(key); if (!c) cells.set(key, c = { x: Math.floor(x / CELL) * CELL, y: Math.floor(y / CELL) * CELL, p: [new Path2D, new Path2D, new Path2D, new Path2D, new Path2D, new Path2D], names: [] });
    const p = c.p[e.f[i] >> 12 & 1 ? (e.f[i] >> 4 & 3 ? 5 : 3) : k === 0 || k === 7 ? 0 : k >= 4 ? 4 : k === 3 ? 2 : 1]; p.moveTo(x, y); const g = e.g[i]; if (g) for (let j = 0; j < g.length; j += 2) p.lineTo(x += g[j] / 2, y += g[j + 1] / 2); p.lineTo(X, Y);
    if (e.n[i] && e.l[i] > 70 && !g) c.names.push([k, e.n[i], (n.x[e.a[i]] / 2 + X) / 2, (n.y[e.a[i]] / 2 + Y) / 2, Math.atan2(Y - n.y[e.a[i]] / 2, X - n.x[e.a[i]] / 2)]);
  }
  for (const c of cells.values()) c.names.sort((a, b) => b[0] - a[0]);
  M.parkNames.sort((a, b) => b[3] - a[3]);
}
let vw = 0, vh = 0, dpr = 1, raf = 0;
const sx = x => (x - off[0]) * scale + vw / 2, sy = y => vh / 2 - (y - off[1]) * scale, wx = p => (p[0] - vw / 2) / scale + off[0], wy = p => (vh / 2 - p[1]) / scale + off[1];
const draw = () => { if (!raf) raf = requestAnimationFrame(paint); };
function line(P, w, c, a = 1, dash) { cx.globalAlpha = a; cx.strokeStyle = c; cx.lineWidth = w; cx.setLineDash(dash || []); cx.beginPath(); P.forEach((p, i) => i ? cx.lineTo(sx(p[0]), sy(p[1])) : cx.moveTo(sx(p[0]), sy(p[1]))); cx.stroke(); cx.globalAlpha = 1; cx.setLineDash([]); }
function dot(x, y, r, f, s, t) { cx.beginPath(); cx.arc(sx(x), sy(y), r, 0, 7); cx.fillStyle = f; cx.fill(); cx.lineWidth = 2.5; cx.strokeStyle = s; cx.stroke(); if (t) { cx.fillStyle = s; cx.font = '700 12px Barlow,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(t, sx(x), sy(y) + .5); } }
function paint() {
  raf = 0; if (!G) return; const C = COL(), T = () => cx.setTransform(scale * dpr, 0, 0, -scale * dpr, (vw / 2 - off[0] * scale) * dpr, (vh / 2 + off[1] * scale) * dpr), U = () => cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const own = !web, photo = web === 'photo'; U(); if (own) { cx.fillStyle = REG[S.region].dyn ? C.closed : C.water; cx.fillRect(0, 0, vw, vh); } else { cx.clearRect(0, 0, vw, vh); syncWeb(); } T(); cx.lineCap = cx.lineJoin = 'round';
  const FR = M.nz ? 'nonzero' : 'evenodd'; if (own) { cx.fillStyle = C.land; cx.fill(base.land, FR); cx.fillStyle = C.closed; cx.fill(base.closed, FR); cx.fillStyle = C.park; cx.fill(base.parks, FR); }
  if (shade && own) { U(); cx.globalCompositeOperation = 'multiply'; cx.globalAlpha = dark() ? .55 : .8; cx.imageSmoothingQuality = 'high'; cx.drawImage(shade, sx(M.shade.x), sy(M.shade.y + M.shade.h), M.shade.w * scale, M.shade.h * scale); cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1; T(); }
  if (own) { cx.fillStyle = C.water; cx.fill(base.lakes, FR); cx.strokeStyle = C.stream; cx.lineWidth = Math.max(1, Math.min(5, scale * 30)) / scale; cx.stroke(base.streams); }
  const x0 = wx([0, 0]) - CELL, x1 = wx([vw, 0]), y1 = wy([0, 0]), y0 = wy([0, vh]) - CELL, vis = [...cells.values()].filter(c => c.x > x0 && c.x < x1 && c.y > y0 && c.y < y1);
  const px = v => Math.max(v[0], Math.min(v[1], scale * v[2])) / scale;
  const st = (i, col, w, dash) => { cx.strokeStyle = col; cx.lineWidth = w; cx.setLineDash(dash ? dash.map(d => d / scale) : []); for (const c of vis) cx.stroke(c.p[i]); cx.setLineDash([]); }, one = (p, col, w, dash) => { cx.strokeStyle = col; cx.lineWidth = w; cx.setLineDash(dash ? dash.map(d => d / scale) : []); cx.stroke(p); cx.setLineDash([]); }, cs = 1.6 / scale;
  if (own) one(base.rail, C.rail, px([.8, 2, 3])); if (own) one(base.rail, C.land, px([.4, 1, 1.5]), [5, 5]);
  const wm = px([.5, 14, 9]), wt = px([1, 18, 13]), ws = px([1.4, 22, 17]), wh = px([2, 26, 22]);
  if (own) { if (scale > .09) st(1, C.case, wm + cs); if (scale > .05) st(2, C.case, wt + cs); st(4, C.secC, ws + cs); one(base.hwy, C.hwyC, wh + cs);
  if (scale > .035) st(1, C.minor, wm); st(2, C.major, wt); st(4, C.sec, ws); one(base.hwy, C.hwy, wh);
  if (scale > .07) st(0, C.path, px([.7, 2.5, 3]), [5, 3]); }
  const quiet = screen !== 'plan' && R() && !edit; // routes on show: fade everything that isn't one
  if (quiet) cx.globalAlpha = scale < .15 ? .22 : .6; st(3, C.land, px([2.6, 7, 9])); st(5, C.land, px([2.6, 7, 9])); st(3, C.trail, px([1.6, 4.5, 6])); st(5, C.trail, px([1.6, 4.5, 6]), [8, 4]); cx.lineCap = 'round'; cx.globalAlpha = 1;
  U(); if (quiet && !photo) { cx.globalAlpha = scale < .15 ? .5 : .22; cx.fillStyle = C.land; cx.fillRect(0, 0, vw, vh); cx.globalAlpha = 1; }
  // labels
  const boxes = layPts().filter(p => inView(p.x, p.y)).map(p => [sx(p.x), sy(p.y), p.k === 'tracks' ? 70 : 20, 20]), hit = (x, y, w, h) => boxes.some(b => Math.abs(b[0] - x) < (b[2] + w) / 2 && Math.abs(b[1] - y) < (b[3] + h) / 2);
  const lab = (t, x, y, a, f, col) => { if (!own && !photo) return false; cx.font = f; const w = cx.measureText(t).width + 8, bw = Math.abs(Math.cos(a)) * w + 14, bh = Math.abs(Math.sin(a)) * w + 14; if (x < 0 || y < 0 || x > vw || y > vh || hit(x, y, bw, bh)) return false; boxes.push([x, y, bw, bh]); cx.save(); cx.translate(x, y); cx.rotate(a); cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineWidth = 3.5; cx.strokeStyle = C.halo; cx.strokeText(t, 0, 0); cx.fillStyle = col; cx.fillText(t, 0, 0); cx.restore(); return true; };
  for (const [n, x, y, rk] of M.towns || []) { const need = [0, .012, .03, .06][rk]; if (scale < need || scale > [.2, .35, .6, 1][rk]) continue; lab(rk < 2 ? n.toUpperCase() : n, sx(x), sy(y), 0, `${rk < 2 ? 700 : 600} ${rk === 0 ? 16 : rk === 1 ? 14 : 13}px "Barlow Semi Condensed",Barlow,sans-serif`, C.ink); }
  if (scale > .03) for (const [n, x, y] of M.peaks || []) { const X = sx(x), Y = sy(y); if (X < 0 || Y < 0 || X > vw || Y > vh) continue; if (lab(n, X, Y + 13, 0, '500 12px Barlow,sans-serif', C.text)) { cx.beginPath(); cx.moveTo(X, Y - 6); cx.lineTo(X + 5, Y + 3); cx.lineTo(X - 5, Y + 3); cx.closePath(); cx.fillStyle = C.text; cx.fill(); } }
  let np = 0; for (const [n, x, y, ar, wt] of M.parkNames) { if (np > 14) break; if (Math.sqrt(ar) * scale < 55) continue; if (lab(n, sx(x), sy(y), 0, '600 13px Barlow,sans-serif', wt ? (dark() ? '#8fc3e6' : '#1f5a80') : dark() ? '#9fd0ad' : '#2f6330')) np++; }
  if (scale > .16) { const cnt = {}; for (const c of vis) for (const [k, n, x, y, a] of c.names) { if (scale < .3 && k < 3) break; const X = sx(x), Y = sy(y); if (X < 0 || Y < 0 || X > vw || Y > vh) continue; const l = cnt[n] ||= []; if (l.some(p => Math.hypot(p[0] - X, p[1] - Y) < 260)) continue; let r = -a; if (r > Math.PI / 2) r -= Math.PI; if (r < -Math.PI / 2) r += Math.PI; if (lab(G.names[n], X, Y, r, '500 13px Barlow,sans-serif', C.text)) l.push([X, Y]); } }
  drawTrailList(C, T, U); drawLayers(C, T, U);
  // your areas
  const shape = (P, c, d) => { if (P.length < 2) return; cx.beginPath(); P.forEach((p, i) => i ? cx.lineTo(sx(p[0]), sy(p[1])) : cx.moveTo(sx(p[0]), sy(p[1]))); cx.closePath(); cx.globalAlpha = .16; cx.fillStyle = c; cx.fill(); cx.globalAlpha = 1; cx.strokeStyle = c; cx.lineWidth = 2; cx.setLineDash(d); cx.stroke(); cx.setLineDash([]); };
  if (S.area) shape(S.area, C.alt, []); for (const b of Object.values(saved[rk('blocks')])) shape(b, C.ink, [6, 5]); if (draft.length) line(draft, 3, C.ink); if (ghost && edit) line(ghost.P, 3, C.ink, 1, [7, 6]);
  // routes
  if (screen === 'results') { const w = weakShut(); routes.forEach((r, i) => { if (i !== sel && !w.includes(i)) { line(r.P, 6.5, C.bg, .9); line(r.P, 4, lineCol(i)); } }); }
  const r = R();
  if (stepping()) stepPaint(r, C); else if (r && screen !== 'plan') {
    startPaint(r);
    if (!r.wk) for (const [a, b] of crowds(r)) line(slice(r, a, b), 20, CROWD, .5);
    line(r.P, 10, C.ink); line(r.P, 7.5, C.bg); cx.lineCap = 'butt'; for (const [z, a, b] of r.under) { const w = screen === 'results' && !r.wk && WAYS[wayOf(z)]; line(slice(r, a, b), 6, w ? w[1] : UNDER[z][1], 1, w ? [] : UNDER[z][2]); } cx.lineCap = 'round';
    const cum = r.cum ||= cumul(r.P); let nx = 70, acc = 0; if (r.wk) workLines(r, C);
    cx.fillStyle = C.ink; for (let i = 1; i < r.P.length; i++) { const a = r.P[i - 1], b = r.P[i], d = (cum[i] - cum[i - 1]) * scale; acc += d; if (acc > nx && d > 3 && !onWork(r, i)) { nx = acc + (screen === 'detail' ? 150 : 90); const X = (sx(a[0]) + sx(b[0])) / 2, Y = (sy(a[1]) + sy(b[1])) / 2, t = Math.atan2(sy(b[1]) - sy(a[1]), sx(b[0]) - sx(a[0])); cx.save(); cx.translate(X, Y); cx.rotate(t); cx.beginPath(); cx.moveTo(8, 0); cx.lineTo(-5, -7); cx.lineTo(-5, 7); cx.closePath(); cx.lineWidth = 2; cx.strokeStyle = C.bg; cx.stroke(); cx.fill(); cx.restore(); } }
    for (const z of shownX(r)) { const X = sx(z.x), Y = sy(z.y), on = xsel === z;
      if (z.light) { cx.beginPath(); cx.roundRect(X - 5.5, Y - 10, 11, 20, 4); cx.fillStyle = '#13201b'; cx.fill(); cx.lineWidth = on ? 3 : 1.5; cx.strokeStyle = '#fff'; cx.stroke(); ['#e2574c', '#e9b23a', '#4fbf6b'].forEach((c, i) => { cx.beginPath(); cx.arc(X, Y - 5.5 + i * 5.5, 2, 0, 7); cx.fillStyle = c; cx.fill(); }); }
      else { cx.beginPath(); cx.arc(X, Y, on ? 12 : 10, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.lineWidth = 4; cx.strokeStyle = XC[z.risk]; cx.stroke(); cx.fillStyle = '#13201b'; cx.font = '700 14px Barlow,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('!', X, Y + .5); } }
    if (screen === 'detail') {
      const put = []; if (scale > .05 && !edit) for (const p of r.stops) if (stopOn(p) && put.every(q => Math.hypot(q.x - p.x, q.y - p.y) * scale > 24) && put.push(p)) dot(p.x, p.y, xsel === p ? 11 : 9, shut(p) ? '#c9cfcc' : C.bg, C.ink, 'WBCVP'[p.t]);
      if (edit) for (const h of handles(r)) dot(h[0], h[1], 7, C.bg, C.red);
      if (pop) line(slice(r, pop.d0, pop.d1), 10, C.ink);
    }
  }
  S.include.forEach((p, i) => dot(p.x, p.y, 12, C.alt, C.bg, String(i + 1)));
  if (screen === 'results' && routes.length > 1) { const put = [], w = weakShut(); routes.forEach((q, i) => { q.badge = null; if (w.includes(i)) return; const c = q.cum ||= cumul(q.P); let b = null; for (const f of [.5, .35, .65, .25, .75, .15, .85]) { const d = c[c.length - 1] * f; let k = 0; while (k < c.length - 1 && c[k] < d) k++; const p = q.P[k]; if (!put.some(z => Math.hypot(z[0] - p[0], z[1] - p[1]) * scale < 30) && routes.every((o, j) => j === i || !o.P.some((z, n) => n % 4 === 0 && Math.hypot(z[0] - p[0], z[1] - p[1]) * scale < 12))) { b = p; break; } b ||= p; } put.push(b); q.badge = b; badge(b, i); }); }
  if (r?.wk && screen !== 'plan' && !(stepping() && wst.i != null)) workMarks(r, C);
  if (r?.spot && screen !== 'plan') dot(r.P[0][0], r.P[0][1], 10, C.red, C.bg, 'P');
  if (S.start && !opening && !(r && screen === 'detail')) dot(S.start[0], S.start[1], 10, C.ink, C.bg, 'S');
  if (dragPt) { dot(dragPt[0], dragPt[1], 11, C.red, C.bg); }
  ranMarks(); finMarks(C); litDraw(r); drawMe(); if (stepping()) stepTop(r, C); else { drawPics(); if (r) runTop(r); }
}
const cumul = P => { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return c; };
const at = (r, d) => { const c = r.cum ||= cumul(r.P); let i = c.findIndex(v => v >= d); if (i < 1) i = i === 0 ? 1 : c.length - 1; const q = (d - c[i - 1]) / ((c[i] - c[i - 1]) || 1), a = r.P[i - 1], b = r.P[i]; return [a[0] + q * (b[0] - a[0]), a[1] + q * (b[1] - a[1])]; };
const slice = (r, a, b) => { const c = r.cum ||= cumul(r.P); return [at(r, a), ...r.P.filter((_, i) => c[i] > a && c[i] < b), at(r, Math.min(b, c[c.length - 1]))]; };
const handles = r => { const T = (r.cum ||= cumul(r.P)).at(-1), n = Math.max(6, Math.min(24, Math.round(T * scale / 60))); return Array.from({ length: n }, (_, i) => at(r, T * (i + .5) / n)); };
window._t = (z, c) => { if (c) off = c; if (z) { zoom(scale * z); draw(); } const r = R(), b = cv.getBoundingClientRect(); return { miles: r?.miles, n: r?.xings.length, screen, shown: r ? shownX(r).map(q => ({ ...q, X: b.left + vw / 2 + (q.x - off[0]) * scale, Y: b.top + vh / 2 - (q.y - off[1]) * scale })) : [] }; };
window._s = c => { if (c) { off = c; zoom(Math.max(scale, .5)); draw(); } const b = cv.getBoundingClientRect(); return (R()?.stops || []).map(q => ({ ...q, X: b.left + vw / 2 + (q.x - off[0]) * scale, Y: b.top + vh / 2 - (q.y - off[1]) * scale })); };
window._p = () => { const z = M.trails.flatMap(t => t.starts)[0], b = cv.getBoundingClientRect(); off = [z[1], z[2] - 60 / .2]; zoom(.2); draw(); return [{ n: z[0], X: b.left + vw / 2 + (z[1] - off[0]) * scale, Y: b.top + vh / 2 - (z[2] - off[1]) * scale }]; };
const XC = ['#5b6b64', '#e09a00', '#d22a20']; let xsel = null;
// No-light crossings always show. Lights: the big roads when zoomed out, all of them zoomed in.
function shownX(r) { const put = [], big = r.xings || [], small = scale > .14 ? (r.sigs || []).filter(s => !big.some(z => Math.hypot(z.x - s.x, z.y - s.y) < 30)).map(s => r.sx?.get(s) || (r.sx ||= new Map()).set(s, { ...s, light: true, minor: true, risk: 0, k: 1, cars: 0, name: s.name || 'a side street' }).get(s)) : [], all = [...big, ...small].sort((a, b) => b.risk - a.risk || b.k - a.k); for (const z of all) { if (z.light && scale <= .07 && (z.k < 5 || put.some(q => Math.hypot(q.x - z.x, q.y - z.y) * scale < 26))) continue; if (z.minor && put.some(q => Math.hypot(q.x - z.x, q.y - z.y) * scale < 18)) continue; if (put.some(q => q.x === z.x && q.y === z.y)) continue; put.push(z); } return put.reverse(); }
const xwhy = z => z.minor ? 'Traffic light, smaller street.' : z.light ? z.far ? `Big junction with lights. The map puts the nearest signal ${Math.round(z.far * 3.281 / 10) * 10} ft from this exact spot.` : `Traffic light${z.k >= 5 || z.cars >= 10000 ? ' on a major road: expect a wait' : ''}.` : (z.risk === 2 ? 'Red: no traffic light, and ' + (z.fast ? 'traffic at 45 mph or more' : z.cars >= 10000 ? 'heavy traffic' : 'a major road') : 'Orange: no traffic light on a busy street') + (z.mark ? '. Marked crosswalk.' : '. No crosswalk recorded.');
function xcard(z) { if (z && z.light == null) z = null; xsel = z; const r = R(), el = $('#xc'); if (!z) { el.hidden = true; return draw(); } tip('');
  el.innerHTML = `<b>Mile ${(z.d / MI).toFixed(1)}: ${esc(z.name)}</b><button class="x" data-x="close" aria-label="Close">×</button><p>${xwhy(z)}${z.cars ? ` ${z.cars.toLocaleString()} vehicles a day.` : ''}${r.ob ? ' You cross it both ways.' : ''}</p><div><a href="${sv(z.x, z.y)}" target="_blank" rel="noopener">Street photo</a>${z.minor ? '' : '<button data-x="around">Route around it</button>'}</div>`; el.hidden = false; draw(); }
const gmap = (x, y, n) => { const [a, b] = ll(x, y); return n ? `https://www.google.com/maps/search/${encodeURIComponent(n)}/@${a.toFixed(5)},${b.toFixed(5)},17z` : `https://www.google.com/maps/search/?api=1&query=${a.toFixed(6)},${b.toFixed(6)}`; }, gdir = (x, y) => { const [a, b] = ll(x, y); return `https://www.google.com/maps/dir/?api=1&destination=${a.toFixed(6)},${b.toFixed(6)}`; };
const shut = p => p.t === 1 && p.q && (p.q.st !== 'Operational' || p.q.op === 'Seasonal' && winter());
function mcard(title, body, links, sel) { xsel = sel || { card: 1 }; tip(''); const el = $('#xc'); el.innerHTML = `<b>${title}</b><button class="x" data-x="close" aria-label="Close">×</button><p>${body}</p><div>${links}</div>`; el.hidden = false; draw(); }
const lk = (h, t) => `<a href="${h}" target="_blank" rel="noopener">${t}</a>`;
function scard(p) { const q = p.q, src = M.stopsrc || {}, at = p.d != null ? `Mile ${(p.d / MI).toFixed(1)}: ` : '';
  if (p.t === 0) return mcard(at + 'Water fountain', (q ? `${esc(q.pk)}${q.pos ? ', ' + esc(q.pos.toLowerCase()) : ''}. ${src.w}. No live status exists.` : 'From OpenStreetMap. Not confirmed working.') + (winter() ? ' <b class="w">Outdoor fountains are usually shut off for winter.</b>' : ''), lk(gmap(p.x, p.y), 'Google Maps') + lk(sv(p.x, p.y), 'Street photo'), p);
  if (p.t === 1) return mcard(at + esc(p.n || 'Bathroom'), q ? `${q.st !== 'Operational' ? `<b class="w">${esc(q.st)}.</b> ` : q.op === 'Seasonal' ? `<b class="w">Seasonal${winter() ? ': likely closed now' : ''}.</b> ` : 'Listed as open year round. '}${q.h ? esc(q.h) + '. ' : ''}${q.ac ? esc(q.ac) + '. ' : ''}${q.nt ? esc(q.nt) + '. ' : ''}${esc(q.by)}. ${src.b}.` : 'From OpenStreetMap. Hours and status not recorded.', lk(gmap(p.x, p.y, p.n), 'Reviews on Google Maps') + lk(sv(p.x, p.y), 'Street photo'), p);
  mcard(at + esc(p.n || ['', '', 'Coffee', 'Viewpoint', 'Parking'][p.t]), p.t === 2 ? 'Coffee near your route.' : p.t === 3 ? 'Viewpoint on your route.' : 'Parking.', lk(gmap(p.x, p.y, p.n), 'Reviews and photos') + lk(sv(p.x, p.y), 'Street photo'), p); }
function pkcard(z, t, canStart) { mcard(esc(z[0]), `${z[3] === 1 ? 'Road access' : z[3] ? 'Trailhead' : 'Parking'}${t ? ' for ' + esc(t) : ''}${z[5] ? (z[3] ? '. ' : ': ') + esc(z[5]).replace(/\.$/, '') : z[3] ? '. Parking isn’t confirmed' : ', with no details listed'}.`, lk(gdir(z[1], z[2]), 'Directions') + lk(gmap(z[1], z[2], z[0]), 'Photos') + (canStart ? '<button data-x="start">Start here</button>' : ''), { card: 1, pk: z }); }
function focus(x, y, s = .45) { off = [x, y]; zoom(Math.max(scale, s)); draw(); }
$('#xc').onclick = e => { const a = e.target.dataset.x, z = xsel; if (!a) return; xcard(null); if (a === 'start' && z?.pk) { S.trails = true; driveOff(); setStart(z.pk[1], z.pk[2], z.pk[0]); return tip('Start set. Choose your distance, then find routes.'); } if (a === 'around' && z) { tip('Looking for a way around…'); avoid(Math.max(0, z.i - 1), Math.min(R().E.length, z.i + 1)); } };
const onRoute = (r, x, y) => { let b = 1e9, d = 0; const c = r.cum ||= cumul(r.P); for (let i = 1; i < r.P.length; i++) { const a = r.P[i - 1], q = r.P[i], dx = q[0] - a[0], dy = q[1] - a[1], L = Math.hypot(dx, dy), t = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (L * L))) : 0, h = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); if (h < b) { b = h; d = c[i - 1] + t * L; } } return { h: b * scale, d }; };
function size() { const r = $('#map').getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height), d = Math.min(3, devicePixelRatio || 1); if (w === vw && h === vh && d === dpr) return; vw = w; vh = h; dpr = d; cv.width = w * d; cv.height = h * d; draw(); }
const ro = new ResizeObserver(() => { size(); if (pendingFit) { fit(pendingFit); } }); ro.observe($('#map')); let pendingFit = null;
function fit(P) { if (!P?.length) return; const X = P.map(p => p[0]), Y = P.map(p => p[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), d = Math.max(...Y); off = [(a + b) / 2, (c + d) / 2 + 0]; const wide = vw > 700, one = screen === 'detail', pr = wide ? 100 : one ? 74 : 84, pt = one ? 34 : 78; scale = Math.min((vw - pr - 36) / Math.max(200, b - a), (vh - pt - 34) / Math.max(200, d - c), 1.2); off[0] += (pr - 36) / 2 / scale; off[1] += (pt - 34) / 2 / scale; pendingFit = P; clearTimeout(fit.t); fit.t = setTimeout(() => pendingFit = null, 350); draw(); }
// ---- gestures
const ptr = new Map(); let g0 = null, moved = false, dragPt = null, dragD = 0;
const loc = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.addEventListener('pointerdown', e => {
  if (!G) return; cv.setPointerCapture(e.pointerId); const p = loc(e); ptr.set(e.pointerId, p); moved = false; $('#hits').hidden = true; document.activeElement?.blur?.();
  if (ptr.size === 1) { if (mode === 'area' || mode === 'block') draft = [[wx(p), wy(p)]]; else if (edit && R()) { const h = onRoute(R(), wx(p), wy(p)); if (h.h < 24) { dragPt = [wx(p), wy(p)]; dragD = h.d; } } g0 = { p, off: [...off] }; }
  else { draft = []; dragPt = null; const [a, b] = [...ptr.values()]; g0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: scale, w: [wx([(a[0] + b[0]) / 2, 0]), wy([0, (a[1] + b[1]) / 2])] }; moved = true; }
});
cv.addEventListener('pointermove', e => {
  if (!ptr.has(e.pointerId) || !g0) return; const p = loc(e); ptr.set(e.pointerId, p);
  if (ptr.size > 1 && g0.d) { const [a, b] = [...ptr.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoom(g0.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / g0.d); off = [g0.w[0] - (m[0] - vw / 2) / scale, g0.w[1] + (m[1] - vh / 2) / scale]; return draw(); }
  if (!g0.p) return; if (Math.hypot(p[0] - g0.p[0], p[1] - g0.p[1]) > 6) moved = true; if (!moved) return;
  if (dragPt) dragPt = [wx(p), wy(p)]; else if (draft.length) draft.push([wx(p), wy(p)]); else off = [g0.off[0] - (p[0] - g0.p[0]) / scale, g0.off[1] + (p[1] - g0.p[1]) / scale]; draw();
});
const up = e => {
  if (!ptr.has(e.pointerId)) return; const p = loc(e); ptr.delete(e.pointerId); if (ptr.size) { const q = [...ptr.values()][0]; g0 = { p: q, off: [...off] }; return; } g0 = null; const x = wx(p), y = wy(p);
  if (e.type === 'pointercancel') { draft = []; dragPt = null; return draw(); }
  if (dragPt) { const ok = moved; dragPt = null; if (ok) change('drag', { d: dragD, x, y }); return draw(); }
  if (draft.length) { const P = draft.filter((_, i) => i % 2 === 0); draft = []; if (P.length > 6) { if (mode === 'area') { S.area = P; keep(); tip('Loops will stay in that area.'); } else { store.put('blocks', uid(), P); tip('Blocked. No route will go through there.'); } setMode(''); render(); } else tip('Draw a circle around the area with your finger.', 'Cancel', () => setMode(''), true); return draw(); }
  if (moved) return; if (trailListTap(x, y) || stepTap(x, y) || ranTap(x, y) || pinTap(p)) return; tap(x, y);
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
const zoom = s => { scale = Math.max(.008, Math.min(2.5, s)); };
cv.addEventListener('wheel', e => { e.preventDefault(); const p = loc(e), w = [wx(p), wy(p)]; zoom(scale * Math.exp(-e.deltaY * .0018)); off = [w[0] - (p[0] - vw / 2) / scale, w[1] + (p[1] - vh / 2) / scale]; draw(); }, { passive: false });
function tap(x, y) {
  if (mode === 'place') return addPlace(x, y, '');
  const i = S.include.findIndex(p => Math.hypot(p.x - x, p.y - y) * scale < 20); if (i >= 0 && screen === 'plan') { S.include.splice(i, 1); keep(); render(); return draw(); }
  if (screen !== 'plan' && R()) { const r = R(), z = shownX(r).reverse().find(z => Math.hypot(z.x - x, z.y - y) * scale < 22); if (z) return xcard(z);
    if (r.spot && Math.hypot(r.P[0][0] - x, r.P[0][1] - y) * scale < 20) return pkcard([r.spot, r.P[0][0], r.P[0][1]], r.trailOf);
    if (screen === 'detail' && scale > .05 && !edit) { const p = r.stops.filter(p => stopOn(p) && Math.hypot(p.x - x, p.y - y) * scale < 18).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (p) return scard(p); }
    if (!edit && layTap(x, y)) return; if (xsel) return xcard(null); }
  if (screen === 'plan' && !mode) { if (layTap(x, y)) return; if (xsel) return xcard(null); }
  if (screen === 'results') { const bi = routes.findIndex(q => q.badge && Math.hypot(q.badge[0] - x, q.badge[1] - y) * scale < 20); if (bi >= 0) return pick(bi); }
  if (screen === 'results') { let b = -1, bh = 24; const w = weakShut(); routes.forEach((r, i) => { if (w.includes(i)) return; const h = onRoute(r, x, y).h; if (h < bh) { bh = h; b = i; } }); if (b >= 0) pick(b); return; }
  if (screen === 'detail') { const h = onRoute(R(), x, y); if (h.h < 24) R().wk && !edit && !pop ? stepOpen(h.d) : stretch(h.d); else if (pop) { pop = null; render(); draw(); } return; }
  for (const id in saved[rk('blocks')]) if (inside(saved[rk('blocks')][id], x, y)) return tip('This area is blocked.', 'Unblock', () => { store.del('blocks', id); tip(''); render(); draw(); }, true);
  setStart(x, y, 'the spot you tapped');
}
const inside = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
function setStart(x, y, n) { opening = false; S.start = [x, y]; S.startName = n; keep(); if (screen !== 'plan') go('plan'); else render(); draw(); }
function addPlace(x, y, n) { if (finPick) return setFin(x, y, n); if (S.include.length > 5) return tip('Six places is the most a loop can hold.'); S.include.push({ x, y, n }); keep(); setMode(''); if (screen !== 'plan') go('plan'); else render(); draw(); }
function setMode(m) { finPick = false; $('#q').placeholder = 'Start: any address or park'; mode = m; edit = false; document.querySelectorAll('#rail button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); tip({ place: 'Tap or search for a place the loop must pass.', area: 'Circle the area to stay inside.', block: 'Circle an area to never run through.' }[m] || '', m && 'Cancel', () => setMode(''), true); draw(); }
$('#rail').onclick = e => { const m = e.target.dataset.mode; if (m && G) setMode(mode === m ? '' : m); };
$('#keyb').onclick = () => { const k = $('#key'), C = COL(), ln = (c, d, w = 5, cs) => `<svg width="40" height="12" aria-hidden="true">${cs ? `<line x1="1" y1="6" x2="39" y2="6" stroke="${cs}" stroke-width="${w + 3}"/>` : ''}<line x1="1" y1="6" x2="39" y2="6" stroke="${c}" stroke-width="${w}" ${d ? `stroke-dasharray="${d}"` : ''}/></svg>`, dotm = c => `<svg width="40" height="20" aria-hidden="true"><circle cx="20" cy="10" r="7.5" fill="#fff" stroke="${c}" stroke-width="3"/><text x="20" y="14.5" text-anchor="middle" font-size="12" font-weight="700" fill="#13201b">!</text></svg>`;
  k.hidden = !k.hidden; $('#keyb').setAttribute('aria-pressed', !k.hidden); if (k.hidden) return;
  k.innerHTML = `<b>Map</b>${[[ln(C.hwy, '', 6, C.hwyC), 'Highway, no running'], [ln(C.sec, '', 6, C.secC), 'Main road'], [ln(C.minor, '', 5, C.case), 'Street'], [ln(C.trail), 'Paved trail'], [ln(C.trail, '8 4'), 'Gravel or dirt trail'], [ln(C.path, '5 3', 3), 'Footpath'], [`<svg width="40" height="14"><rect x="4" width="32" height="14" rx="3" fill="${C.park}"/></svg>`, 'Park'], [`<svg width="40" height="16"><rect x="12" width="16" height="16" rx="3" fill="#2b5fb8"/><text x="20" y="12.5" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">P</text></svg>`, 'Trailhead parking']].map(([a, b]) => `<div>${a}<span>${b}</span></div>`).join('')}<b>Your route</b>${UNDER.map((u, i) => `<div>${swatch(i)}<span>${u[0]}</span></div>`).join('')}<div><svg width="40" height="16"><rect y="1" width="40" height="14" rx="7" fill="${CROWD}" opacity=".5"/></svg><span>Likely crowded (estimate)</span></div><div>${dotm('#d22a20')}<span>No light, major or fast road</span></div><div>${dotm('#e09a00')}<span>No light, busy street</span></div><div><svg width="40" height="22" aria-hidden="true"><rect x="15" y="1" width="10" height="20" rx="4" fill="#13201b"/><circle cx="20" cy="6" r="2" fill="#e2574c"/><circle cx="20" cy="11" r="2" fill="#e9b23a"/><circle cx="20" cy="16" r="2" fill="#4fbf6b"/></svg><span>Traffic light. Tap any marker</span></div><b>Stops</b><div><svg width="40" height="20" aria-hidden="true"><circle cx="20" cy="10" r="8" fill="#fff" stroke="#13201b" stroke-width="2"/><text x="20" y="14" text-anchor="middle" font-size="11" font-weight="700" fill="#13201b">W</text></svg><span>Water fountain</span></div><div><svg width="40" height="20" aria-hidden="true"><circle cx="20" cy="10" r="8" fill="#fff" stroke="#13201b" stroke-width="2"/><text x="20" y="14" text-anchor="middle" font-size="11" font-weight="700" fill="#13201b">B</text></svg><span>Bathroom</span></div><div><svg width="40" height="20" aria-hidden="true"><circle cx="20" cy="10" r="8" fill="#fff" stroke="#13201b" stroke-width="2"/><text x="20" y="14" text-anchor="middle" font-size="11" font-weight="700" fill="#13201b">C</text></svg><span>Coffee, near the finish</span></div><div><svg width="40" height="20" aria-hidden="true"><circle cx="20" cy="10" r="8" fill="#fff" stroke="#13201b" stroke-width="2"/><text x="20" y="14" text-anchor="middle" font-size="11" font-weight="700" fill="#13201b">V</text></svg><span>Viewpoint</span></div>`; };
$('#grab').onclick = () => $('#sheet').classList.toggle('min');
// ---- search
let streets; const norm = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9& ]/g, '').replace(/\b(street|st)\b/g, 'st').replace(/\b(avenue|ave|av)\b/g, 'av').replace(/\b(parkway|pkwy)\b/g, 'pkwy').replace(/\b(place|pl)\b/g, 'pl').replace(/\b(boulevard|blvd)\b/g, 'blvd').replace(/\b(road|rd)\b/g, 'rd').replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/\s+/g, ' ').trim();
function idx() { streets = new Map(); const e = G.edges; for (let i = 0; i < e.a.length; i++) { const n = e.n[i]; if (!n) continue; let s = streets.get(n); if (!s) streets.set(n, s = { k: norm(G.names[n]), v: new Set }); s.v.add(e.a[i]); s.v.add(e.b[i]); } }
function find(q) {
  if (!streets) idx(); const o = [], n = G.nodes; q = norm(q.replace(/\band\b|\bat\b|@|,/gi, '&'));
  if (q.includes('&')) { const [a, b] = q.split('&').map(s => s.trim()); if (!a || !b) return o; const A = [...streets].filter(([, s]) => s.k.startsWith(a)), B = [...streets].filter(([, s]) => s.k.startsWith(b)); for (const [i, s] of A) for (const [j, t] of B) { if (i === j || o.length > 5) continue; for (const v of s.v) if (t.v.has(v)) { o.push([G.names[i] + ' & ' + G.names[j], n.x[v] / 2, n.y[v] / 2]); break; } } return o; }
  for (const [nm, x, y] of M.parkNames) if (norm(nm).includes(q)) o.push([nm, x, y]); for (const [t, nm, x, y] of M.places) if (nm && norm(nm).includes(q)) o.push([nm, x, y]);
  o.sort((a, b) => norm(b[0]).startsWith(q) - norm(a[0]).startsWith(q)); if (o.length < 5) for (const [i, s] of streets) if (s.k.startsWith(q)) { const v = [...s.v][s.v.size >> 1]; o.push([G.names[i], n.x[v] / 2, n.y[v] / 2]); } return o.slice(0, 6);
}
$('#q').oninput = e => { const q = e.target.value.trim(), h = $('#hits'); if (q.length < 2 || !G) { h.hidden = true; return; } let r = find(q); if (!r.length && /^\d+\s+\D/.test(q)) r = find(q.replace(/^\d+\s+/, '')).map(z => [z[0] + ' (tap your exact spot)', z[1], z[2]]); h.hidden = false; h.innerHTML = r.length ? r.map((x, i) => `<li><button data-i="${i}">${esc(x[0])}</button></li>`).join('') : '<li><button disabled>Nothing found. For a corner, type both streets with &amp; between.</button></li>'; h.onclick = ev => { const b = ev.target.closest('[data-i]'); if (!b) return; const [n, x, y] = r[b.dataset.i]; h.hidden = true; e.target.value = ''; off = [x, y]; scale = Math.max(scale, .15); mode === 'place' ? addPlace(x, y, n) : setStart(x, y, n); }; };
// ---- sun and time
function sun(d = new Date()) { const lat = REG[S.region].at[0] * Math.PI / 180, day = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5), g = 2 * Math.PI / 365 * (day - .5), eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g)), dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g), ha = Math.acos(Math.cos(1.58534) / (Math.cos(lat) * Math.cos(dec)) - Math.tan(lat) * Math.tan(dec)) * 180 / Math.PI, m = s => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) + (720 + 4 * (-REG[S.region].at[1] + s * ha) - eq) * 6e4); return { rise: m(-1), set: m(1) }; }
const clock = d => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: REG[S.region].dyn ? undefined : 'America/New_York' }), dur = m => m >= 60 ? Math.floor(m / 60) + ':' + String(Math.round(m % 60)).padStart(2, '0') : Math.round(m) + ' min';
// ---- screens
const pc = v => Math.round(v * 100) + '%', mi = m => m < 160 ? Math.round(m * 3.281 / 10) * 10 + ' ft' : (m / MI).toFixed(1) + ' mi', pr = (k, v) => `aria-pressed="${S[k] === v}"`, sv = (x, y, h) => { const [a, b] = ll(x, y); return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${a.toFixed(6)},${b.toFixed(6)}${h == null ? '' : '&heading=' + Math.round(h)}`; };
function reasons(r) { const o = []; if (r.ob) o.push('Out and back'); if (r.trail >= .3) o.push(pc(r.trail) + ' on trails' + (r.trailName ? ', mostly ' + r.trailName.replace(/^The /, 'the ') : '')); if (r.climb / r.miles < 30) o.push('Flat'); if (r.laps > 1) o.push(r.laps + ' laps of a good stretch'); if (r.park >= .2) o.push(pc(r.park) + ' in or beside parks'); if (r.water >= .12) o.push(pc(r.water) + ' by the water'); if (r.off >= .3) o.push(pc(r.off) + ' on paths, away from cars'); if (r.bridge && REG[S.region].river) o.push('Crosses the ' + REG[S.region].river); const s = (r.lights + r.crossings) / r.miles; if (s < 3) o.push(r.lights ? 'Few stops: about ' + r.lights + ' traffic light' + (r.lights === 1 ? '' : 's') : 'No traffic lights'); if (r.packed >= .25) o.push(pc(r.packed) + ' packed gravel'); if (r.fun >= .25) o.push(pc(r.fun) + ' on lively streets'); if (r.turns.length / r.miles < 2) o.push('Easy to follow: ' + r.turns.length + ' turns'); if (r.busy < .03 && o.length < 3) o.push('Almost no busy streets'); return o.slice(0, 5); }
function go(s) { sec = ''; screen = s; pop = null; edit = false; ebarShow(); $('#sheet').classList.remove('min'); if (mode) setMode(''); render(); $('#sheet').scrollTop = 0; draw(); }
function render() { if (!G || making) return; document.body.dataset.s = screen; panelH(); railH(); if (screen !== 'detail') $('#app').classList.remove('sec'); if (screen === 'results' || screen === 'detail') opening = false; if (opening && screen === 'plan') return openView(); ({ plan, results, detail, saved: savedView, settings: settingsView, work: workView, trip: tripView, far: farView, trails: trailsView, trail: trailView })[screen](); }
const openSec = new Set(), det = (id, title, body) => `<details id="${id}" ${openSec.has(id) ? 'open' : ''}><summary>${title}</summary>${body}</details>`;
function plan() {
  const s = sun(), now = new Date(), nb = Object.keys(saved[rk('blocks')]).length, na = Object.keys(saved[rk('avoid')]).length + badCount(), tl = (M.trails || []).filter(t => t.starts.length && !(t.ft >= 220) && !(t.mi < 1.5)).map(t => ({ ...t, m: Math.min(...t.starts.map(z => mins(z))) })).filter(t => t.m <= S.mins).sort((a, b) => (b.ft < 35) - (a.ft < 35) || a.m - b.m).slice(0, 10);
  const on = (S.hills !== 'rolling') + night() + !!S.water + !!S.toilet + !!S.coffee + !S.trails;
  view.innerHTML = `<div class="row sp"><h1>Plan a run</h1><button class="txt" data-w="where" style="margin-inline-start:auto">${bi('tree')}Trails</button><button class="txt" data-a="saved">${bi('save')}Saved${Object.keys(saved.routes).length ? ' (' + Object.keys(saved.routes).length + ')' : ''}</button></div>
  <div class="grp">${startRow()}${distRow()}${oneWay() ? '' : driveRow()}${finRow()}${whenRow()}${workRow()}</div>
  ${naming ? `<div class="row"><input class="in" id="pn" style="flex:1" placeholder="Name, like Home" aria-label="Name for this start"><button class="alt" data-a="place" style="flex:none">${bi('save')}Save</button></div>` : ''}
  
  
  ${S.include.length ? `<p>Via ${S.include.map((p, i) => esc(p.n || 'place ' + (i + 1))).join(', ')}. <button class="txt" data-a="clrp">Clear</button></p>` : ''}${S.area ? `<p>Staying in your circled area. <button class="txt" data-a="clra">Clear</button></p>` : ''}
  ${litNote() ? `<p class="lit">${litNote()} <button class="txt" data-w="litoff">Turn off</button></p>` : ''}
  ${msg ? `<p class="w" role="alert">${esc(msg)}</p>` : ''}
  <div class="row" style="flex-wrap:nowrap"><button class="go" data-a="find" style="flex:1;width:auto" ${busy ? 'disabled' : ''}>${busy ? 'Looking…' : findWord()}</button></div>
  ${det('more', 'More options', `<label>Hills</label><div class="seg">${['flat', 'rolling', 'hilly'].map(h => `<button data-k="hills" data-v="${h}" ${pr('hills', h)}>${h[0].toUpperCase() + h.slice(1)}</button>`).join('')}</div>
  <label>I need</label><div class="chips">${[['trails', 'Prefer trails'], ['night', 'Lit streets'], ['water', 'Water'], ['toilet', 'Bathroom'], ['coffee', 'Coffee at the end'], ['simple', 'Fewer turns']].map(([k, t]) => `<button data-t="${k}" aria-pressed="${k === 'night' ? night() : !!S[k]}">${t}</button>`).join('')}</div>
  
  ${nb || na ? `<p>${nb} blocked area${nb === 1 ? '' : 's'}, ${na} avoided stretch${na === 1 ? '' : 'es'}. ${nb ? '<button class="txt" data-a="clrb">Unblock</button> ' : ''}${na ? '<button class="txt" data-a="clrv">Forget</button>' : ''}</p>` : ''}`)}
  ${S.drive && tl.length ? det('heads', `Trailheads within ${S.mins} min`, `<ul class="list">${tl.map(t => `<li><b>${esc(t.n)}</b>, ${t.m} min<br>${t.mi ? `${t.mi} mi, ${t.s.join(' and ')}, ${t.ft} ft climb per mile${t.fee ? ', may charge' : ''}<br>` : ''}<button class="txt" data-tr="${esc(t.n)}">${open === t.n ? 'Hide parking' : 'Start here'}</button>${open === t.n ? `<div class="chips">${t.starts.map((z, j) => `<button data-ts="${j}" data-tn="${esc(t.n)}">${esc(z[0])}</button>`).join('')}</div>` : ''}</li>`).join('')}</ul>`) : ''}`;
}
const myPlaces = () => Object.entries(saved.places).filter(([, p]) => p.region === S.region), same = p => S.start && Math.hypot(p.x - S.start[0], p.y - S.start[1]) < 30;
const mins = z => Math.round(Math.hypot(z[1] - S.start[0], z[2] - S.start[1]) * 1.35 / MI / REG[S.region].mph * 60) + 3;
const guide = n => { const [a, b] = REG[S.region].at; return a > 40.9 && a < 42.2 && b > -74.6 && b < -73.7 ? GUIDE.find(g => g.m.test(n)) : undefined; };
const card = n => { const g = guide(n); return (g ? `${esc(g.t)}<br><span class="dim">Know first: ${esc(g.w)}</span><br>` : '') + `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(n + ' ' + REG[S.region].n + (REG[S.region].dyn ? '' : ' NY'))}">Google reviews</a>${g ? `<a href="${g.u}">${g.s}</a>` : ''}`; };
const clamp = v => Math.max(0, Math.min(1, v)), cap = t => t[0].toUpperCase() + t.slice(1), winter = () => Math.abs(REG[S.region].at[0]) > 38.8 && [10, 11, 0, 1, 2].includes((new Date().getMonth() + (REG[S.region].at[0] < 0 ? 6 : 0)) % 12);
const und = (r, i) => r.under.reduce((a, z) => a + (z[0] === i ? z[2] - z[1] : 0), 0), share = (r, w) => r.under.reduce((a, z) => a + w[z[0]] * (z[2] - z[1]), 0) / r.cum.at(-1);
const match = r => r.sc == null ? null : Math.max(5, Math.min(99, Math.round(100 - (r.sc - .3) * 55)));
function rate(r) { const m = r.miles; return [['Away from cars', share(r, [1, .65, 1, 1, 0, .35, 1])], ['Good footing', share(r, [1, 1, .85, .4, .6, .8, .5])], ['Few stops', clamp(1 - (r.lights * 1.5 + r.crossings * .5) / m / 8)], ['Scenery', clamp(Math.max(r.park, r.water) * .75 + Math.min(r.park, r.water) * .35 + r.trail * .2)], ['Flat', clamp(1 - (r.climb / m - 20) / 130)], ['Easy to follow', clamp(1 - r.turns.length / m / 4)]].map(([n, v]) => [n, Math.round(v * 10)]); }

function results() {
  if (R()?.wk) return workResults();
  const col = [['Score', r => tenSay(r) || '–'], ...(routes.some(r => r.mins) ? [['Drive', r => r.mins ? r.mins + ' min' : 'On foot']] : []), ['Miles', r => r.miles.toFixed(1)], ['Climb', r => Math.round(r.climb) + ' ft'], ['Run time', r => dur(r.miles * S.pace)], ['Turns', r => r.turns.length], ['Traffic lights', lightCell], ['Busy crossings', busyCell], ['Car-free path', r => pc(r.trail)], ['Stops per mile', r => stopsPer(r).toFixed(1)], ['No sidewalk', r => r.nosw > 25 ? mi(r.nosw) : 'None'], ['Loud', r => r.loud > .05 ? pc(r.loud) : 'No']], r0 = R();
  view.innerHTML = `<div class="row sp"><h1>${routes.length} route${routes.length === 1 ? '' : 's'}${routes.length > 1 && routes.every((r, i) => !i || (match(routes[i - 1]) ?? 0) >= (match(r) ?? 0)) ? ', best first' : ''}</h1><button class="bk" data-a="plan" aria-label="Back">${bi('back')}</button></div>${topLine()}
  ${shortTable()}${reachBox()}${det("allnum", "Compare side by side", `<div class="scroll"><table><thead><tr><th></th>${routes.map((r, i) => `<th><button class="colb" data-ro="${i}" aria-pressed="${i === sel}" aria-label="Open route ${i + 1}${PICK[r.pick] ? ', recommended by runners' : ''}">${recIcon(r)}${i + 1}. ${esc(label(r, i).replace(/ inside loop/, ' in').replace(/ outside sidewalk/, ' out').replace(/^Prospect Park: (\d)/, 'Prospect Park $1'))} ›</button></th>`).join('')}</tr></thead><tbody>${cmpRows().map(([n, f]) => `<tr><td class="name">${n}</td>${routes.map((r, i) => `<td data-r="${i}" class="${i === sel ? 'on' : ''}">${f(r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`)}
  ${recNote()}
  ${hint && hint.length ? `<div class="box"><b>Better runs a short drive away</b><ul class="list">${hint.map(q => `<li>${recIcon(q)}<b>${esc(label(q, 0))}</b>, ${q.mins} min drive${tenSay(q) ? ', ' + tenSay(q) : ''}</li>`).join('')}</ul><button class="alt" data-a="hint" style="width:100%">Show these in the list</button></div>` : ''}
  ${lost.length ? det('lost', `${lost.length} route${lost.length > 1 ? 's' : ''} left out, and why`, `<ul class="list">${lost.map(l => `<li><b>${l.name ? esc(l.name) : l.miles.toFixed(1) + ' mi' + (l.ob ? ' out and back' : ' loop') + (l.top?.length ? ', ' + esc(l.top.slice(0, 2).join(' and ').replace(/^The /, '')) : '')}</b>${l.r ? ` <span class="dim">${Math.round(l.r.climb)} ft climb, ${l.r.turns.length} turns</span>` : ''}<br>${esc(l.why)}${l.r ? ` <button class="txt" data-lost="${lost.indexOf(l)}">Open it</button>` : ''}</li>`).join('')}</ul>`) : ''}`;
}
// Street photos that face the way you'll be running.
const onStreet = (r, d) => { const z = r.under.find(u => d >= u[1] && d <= u[2]) || r.under.at(-1); return [1, 4, 5].includes(z[0]); };
const pics = (r, d) => { if (onStreet(r, d)) return `<a href="${look(r, d)}">Street photos here</a>`; const n = r.mileNotes[Math.min(r.mileNotes.length - 1, Math.floor(d / MI))]?.on[0] || r.trailName; return n ? `<a href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(n + ' ' + REG[S.region].n + (REG[S.region].dyn ? '' : ' NY'))}">Photos of ${esc(n.replace(/^The /, ''))}</a> <span class="dim">(no street photos on trails)</span>` : '<span class="dim">No street photos on trails</span>'; };
const look = (r, d) => { const T = r.cum.at(-1), a = at(r, Math.max(0, Math.min(T - 30, d))), b = at(r, Math.min(T, Math.max(30, d + 30))); return sv(a[0], a[1], (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI + 360) % 360); };
function spots(r) {
  const T = r.cum.at(-1), o = [[0, 'The start']], big = r.under.find((z, i) => i && z[2] - z[1] > 400 && z[0] !== r.under[0][0]);
  if (big) o.push([big[1] + 40, 'Where it becomes ' + UNDER[big[0]][0].toLowerCase()]);
  for (const f of r.flags.slice(0, 2)) o.push([f.d + Math.min(40, f.len / 2), f.why]);
  const N = r.ob ? r.mileNotes.slice(0, Math.ceil(r.mileNotes.length / 2)) : r.mileNotes, busy = [...N].sort((a, b) => b.li + b.cr - a.li - a.cr)[0], hill = [...N].sort((a, b) => b.up - a.up)[0];
  if (busy && busy.li + busy.cr >= 4) o.push([(busy.m - .5) * MI, `The mile with the most crossings (${busy.li + busy.cr})`]);
  if (hill && hill.up >= 80) o.push([(hill.m - .5) * MI, `The biggest climb, ${Math.round(hill.up)} ft in a mile`]);
  const wat = N.find(n => n.water > .5); if (wat) o.push([(wat.m - .5) * MI, 'Along the water']);
  o.push([r.ob ? T / 2 - 20 : T / 2, r.ob ? 'The turnaround' : 'Halfway']);
  return o.map(z => [Math.min(T - 5, z[0]), z[1]]).sort((a, b) => a[0] - b[0]).filter((z, i, a) => !i || z[0] - a[i - 1][0] > 250).slice(0, 7);
}
function company(r) {
  const g = r.trail > .3 && guide(r.trailName), rows = [], pp = und(r, 0) + und(r, 2) + und(r, 3) + und(r, 6), sw = und(r, 1), un = und(r, 5), rd = und(r, 4);
  if (g) rows.push(['Width', esc(g.wide)], ['Who’s on it', esc(g.who)], ['How busy', esc(g.busy)], ['Footing', esc(g.foot)]);
  else { const t = r.trail > .3 && (M.trails || []).find(z => z.n.replace(/^The /, '') === (r.trailName || '').replace(/^The /, '')), w = t && (t.w ? `${t.w[0] === t.w[1] ? t.w[0] : t.w.join(' to ')} ft` : 'Not recorded'); if (REG[S.region].dyn && t) { rows.push(['Trail width', w]); if (t.lit != null) rows.push(['Trail lights', t.lit > .8 ? 'Lit' : t.lit < .2 ? 'None' : 'In places']); if (t.rough) rows.push(['Surface', 'Rough in places']); } }
  if (!g) rows.push(['How busy', r.near > .5 ? 'Estimate: steady foot traffic' : r.park > .5 ? 'Estimate: busy on nice weekends' : 'Unknown']);
  rows.push(['Underfoot', [pp > 25 ? mi(pp) + ' path' : '', sw > 25 ? mi(sw) + ' sidewalk' : '', un > 25 ? mi(un) + ' sidewalk unknown' : '', rd > 25 ? `<b class="w">${mi(rd)} on the road</b>` : ''].filter(Boolean).join(' · ')]);
  if (r.loud > .1) rows.push(['Noise', `${pc(r.loud)} beside a highway`]);
  return rows;
}
const dl2 = rows => `<dl class="facts">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
const swatch = i => `<svg width="40" height="10" aria-hidden="true"><line x1="1" y1="5" x2="39" y2="5" stroke="${UNDER[i][1]}" stroke-width="6" ${UNDER[i][2].length ? `stroke-dasharray="${UNDER[i][2].map(q => q * .8)}"` : ''}/></svg>`;
function popup() { const e = pop.e, E = G.edges, f = E.f[e], k = E.k[e], sd = k >= 1 && k < 7 ? f & 3 : 0, a = [k === 0 ? 'Path, no cars' : k === 7 ? 'Stairs' : k < 3 ? 'Quiet street' : k === 3 ? 'Medium street' : 'Avenue', k >= 1 && k < 7 ? ['sidewalk mapped', 'sidewalk not recorded', 'no sidewalk mapped'][sd] : '', ['lighting unknown', 'street lighting', 'not lit'][f >> 2 & 3], REG[S.region].crime ? ['fewer', 'about average', 'more', 'the most'][f >> 6 & 3] + ' street-crime reports for Brooklyn' : '', f >> 12 & 1 ? 'recognized trail' : '', ['', 'cobbles', 'dirt or rough', 'packed gravel'][f >> 4 & 3], E.v?.[e] ? `about ${(E.v[e] * 100).toLocaleString()} vehicles a day` : '', E.w?.[e] ? `${E.w[e]} ft shoulder` : '', crowds(R()).some(z => z[0] < pop.d1 && z[1] > pop.d0) ? 'likely crowded, with shops, cafés or sights close by' : ''].filter(Boolean); return `<div style="background:var(--soft);border-radius:12px;padding:12px 14px;margin-bottom:12px"><b>${esc(G.names[E.n[e]] || 'Unnamed path')}</b><p>${a.join(', ')}.</p><div class="row"><a class="alt" style="color:inherit;text-decoration:none;display:grid;place-items:center" href="${sv(...at(R(), (pop.d0 + pop.d1) / 2))}">Street photos</a><button class="alt" data-a="avoid">${bi('ban')}Avoid this</button></div></div>`; }
function stretch(d) { const r = R(), c = r.cum; let i = 0; while (i < r.E.length - 1 && c[r.at[i + 1]] < d) i++; const n = G.edges.n[r.E[i]]; let a = i, b = i + 1; const L = () => c[r.at[b]] - c[r.at[a]]; while (a > 0 && G.edges.n[r.E[a - 1]] === n && L() < 220) a--; while (b < r.E.length && G.edges.n[r.E[b]] === n && L() < 220) b++; pop = { e: r.E[i], i: a, j: b, d0: c[r.at[a]], d1: c[r.at[b]] }; $('#sheet').classList.remove('min'); render(); $('#sheet').scrollTop = 0; draw(); }
function savedView() { const L = byTrip(Object.entries(saved.routes)); view.innerHTML = `<div class="row sp"><h1>Saved routes</h1><button class="bk" data-a="plan" aria-label="Back">${bi('back')}</button></div><div class="two"><button class="alt" data-w="trip">${bi('trip')}Plan a trip</button><button class="alt" data-w="settings">${bi('tune')}Settings</button></div>${L.length ? `<ul class="list">${L.map(([id, r], i) => `${tripHead(L, i)}<li><b>${esc(r.name)}</b>, ${(+r.miles).toFixed(1)} mi, ${esc(r.town || (REG[r.region || 'brooklyn'] || { n: 'map not on this phone' }).n)}${r.note ? '<br>' + esc(r.note) : ''}<br><button class="txt" data-o="${esc(id)}">Open</button><button class="txt" data-w="slink" data-id="${esc(id)}">${bi('link')}Send a link</button><button class="txt" data-x="${esc(id)}">${bi('bin')}Delete</button></li>`).join('')}</ul>` : '<p>Routes you save will show up here with your notes.</p>'}${ranList()}${tfbList()}<p class="dim">Saved on this phone only.</p>`; }
// ---- actions
function take(r, old) { r.cum = cumul(r.P); r.laps = old?.laps; for (const k of ['spot', 'trailOf', 'mins', 'lapName', 'pick', 'fin']) r[k] = old?.[k]; r.sc = old !== r && old?.sc != null && old.score != null ? r.score + old.sc - old.score : r.score; r.name = old?.name; r.note = old?.note; r.id = old?.id; return r; }
async function change(op, x) { const old = R(); if (!edit) tip('Rerouting…', '', null, true); try { const r = await ask(op, { E: old.E, s: old.s, laps: old.laps, cir: !!old.lapName || PICK[old.pick]?.kind === 'laps', ...x, o: prefs() }); if (!r) { tip('There’s no runnable way there.'); return; } undo.push(old); routes[sel] = take(r, old); if (op !== 'reverse') routes[sel].pick = undefined; else if (old.fin) routes[sel].fin = { ...old.fin, rev: !old.fin.rev }; workKeep(routes[sel], old); pop = null; const d = r.miles - old.miles; tip(op === 'reverse' ? 'Direction flipped.' : edit ? '' : `Now ${r.miles.toFixed(1)} mi (${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}).`); render(); ebarShow(); draw(); } catch { tip('That edit didn’t work. Try a nearby street.'); } }
function pick(i) { sel = i; const y = $('#sheet').scrollTop, x = view.querySelector('.scroll')?.scrollLeft; results(); $('#sheet').scrollTop = y; if (x) view.querySelector('.scroll').scrollLeft = x; draw(); }
async function findLoops() {
  if (oneWay()) return oneLoops();
  if (S.drive) return mixLoops();
  if (!await enough()) return;
  busy = true; msg = ''; render(); litSaid = litTag(); const o = prefs(); o.places = undefined;
  if (S.coffee) { const c = M.places.filter(p => p[0] === 2).map(p => [Math.hypot(p[2] - o.start[0], p[3] - o.start[1]), p]).filter(p => p[0] > 60).sort((a, b) => a[0] - b[0])[0]; if (c && c[0] < 1200) o.end = [c[1][2], c[1][3]]; }
  const spots = (lim, n) => (M.trails || []).filter(t => !(t.ft >= 220) && !(t.mi < 1.5)).flatMap(t => t.starts.map(z => ({ n: z[0], t: t.n, p: [z[1], z[2]], m: mins(z) })).sort((a, b) => a.m - b.m).slice(0, n > 8 ? 3 : 1)).filter(z => z.m <= lim).sort((a, b) => a.m - b.m).slice(0, n);
  hint = null; const tok = ++hintTok;
  if (S.drive) { o.spots = spots(S.mins, 14); if (!o.spots.length) { busy = false; msg = 'No trailheads that close. Try a longer trip.'; return plan(); } }
  try { const r = await ask(S.drive ? 'drive' : 'loops', { o }, p => { const b = view.querySelector('.go'); if (b) b.textContent = (S.drive ? 'Checking trailheads… ' : 'Comparing loops… ') + Math.round(p * 100) + '%'; }), rec = await recs(o, 30), liked = await likedBack(o, 0), near = rec.filter(q => !q.mins), away = rec.filter(q => q.mins && drivenCost(q) < 1.65 && !near.some(n => n.pick === q.pick && n.score < q.score + .25)).sort((a, b) => drivenCost(a) - drivenCost(b)).slice(0, 2); busy = false; if (tok !== hintTok) return; if (r.error && near.length + liked.length) Object.assign(r, { routes: [], error: null }); if (r.error) { msg = r.error; go('plan'); return; } routes = r.routes.map(q => take(q, q)); await rainSoon([...routes, ...near, ...liked].map(routeMid)); if (tok !== hintTok) return; mixRecs(near); mixRan(liked); lost = r.lost || []; searched = S.drive ? `Driving up to ${S.mins} min from ${S.startName}` : `On foot from ${S.startName}`; sel = 0; undo = []; go('results');
    if (false) { const sp = spots(Math.max(30, S.mins), 7); if (sp.length) ask('drive', { o: { ...o, spots: sp } }).then(d => { if (tok !== hintTok) return; hint = (d.routes || []).filter(q => q.mins > 4 && q.score < routes[0].score - .2).slice(0, 3); hint = [...hint.filter(q => !away.some(a => trailKey(PICK[a.pick].n) === trailKey(q.trailOf))), ...away]; if (!hint.length) hint = []; if (screen === 'results') { const y = $('#sheet').scrollTop; render(); $('#sheet').scrollTop = y; } }).catch(() => {}); } if (r.risky) tip('No clean route from here. This one uses roads without sidewalks, so check the flags.', 'OK', () => tip(''), true); else if (routes.length < 3 && !S.drive) tip(routes.length === 1 ? 'Only one route here is worth running.' : 'Only two routes here are worth running.'); requestAnimationFrame(fitAll); } catch (e) { busy = false; msg = 'Something broke while comparing loops. Try again.'; render(); }
}
function gpx(r) { const c = r.cum, T = c.at(-1), pts = []; let last = null; r.P.forEach((p, i) => { if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 1.5 && i < r.P.length - 1) return; last = p; const [a, b] = ll(p[0], p[1]), z = r.prof[Math.round(c[i] / T * (r.prof.length - 1))] / 3.281; pts.push(`<trkpt lat="${a.toFixed(6)}" lon="${b.toFixed(6)}"><ele>${z.toFixed(1)}</ele></trkpt>`); }); const n = esc(r.name || label(r, routes.indexOf(r))); return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Good Loops" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${n}</name></metadata>${wptXml(r)}<trk><name>${n}</name><type>running</type><trkseg>${pts.join('')}</trkseg></trk></gpx>`; }
async function send() { const r = R(), x = gpx(r), f = `${(r.name || label(r, sel)).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')}-${r.miles.toFixed(1)}mi.gpx`; if (dl) { try { const how = await dl.save({ filename: f, data: x, share: !iPhone || LS.get('coros', '') === 'share' }); if (how !== 'closed') tip((how === 'shared' ? 'In COROS: tap Save, then open the route and tap Sync with Your Device.' : iPhone ? 'Tap Download, open the file from your downloads, then share it to COROS or your watch’s own app.' : 'Open the file with COROS or your watch’s own app, save it, then sync it to your watch.') + wptSay(r), 'OK', () => tip(''), true); return; } catch { } } try { await navigator.clipboard.writeText(x); tip('Couldn’t save a file here, so the GPX is copied. Paste it into a file ending in .gpx.', 'OK', () => tip(''), true); } catch { tip('This app blocked the file. Open the page in your phone’s browser and try again.', 'OK', () => tip(''), true); } }
function avoid(i, j) { const r = R(), c = r.cum, a = c[r.at[i]], pts = []; for (let q = i; q < j; q++) pts.push(at(r, (c[r.at[q]] + c[r.at[q + 1]]) / 2)); store.put('avoid', uid(), { pts, n: G.names[G.edges.n[r.E[i]]] || '' }); change('around', { i, j }); }
view.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b && G) { const td = e.target.closest('td[data-r]'); if (td && +td.dataset.r !== sel) pick(+td.dataset.r); return; } if (!b || !G) return; const d = b.dataset;
  if (d.ro) { sel = +d.ro; go('detail'); return requestAnimationFrame(() => fit(R().P)); }
  if (d.rg) { going++; opening = false; S.auto = false; keep(); return d.rg !== S.region ? load(d.rg) : render(); } if (d.tr) { open = open === d.tr ? '' : d.tr; return plan(); }
  if (d.ts) { const t = M.trails.find(t => t.n === d.tn), z = t.starts[d.ts]; S.trails = true; driveOff(); off = [z[1], z[2]]; scale = Math.max(scale, .06); setStart(z[1], z[2], z[0]); $('#sheet').scrollTop = 0; return tip('Start set. Choose your distance, then find routes.'); }
  if (d.pl) { const p = saved.places[d.pl]; off = [p.x, p.y]; naming = false; return setStart(p.x, p.y, p.n); }
  if (d.a === 'name') { naming = true; plan(); return $('#pn')?.focus(); }
  if (d.a === 'key') return;
  if (d.a === 'place') { const n = $('#pn').value.trim(); if (!n) return tip('Give it a name first.'); store.put('places', uid(), { n, x: S.start[0], y: S.start[1], region: S.region }); S.startName = n; keep(); naming = false; plan(); return tip('Saved. It’s in the search box and the Start menu.'); }
  if (d.a === 'unplace') { const z = myPlaces().find(([, p]) => same(p)); if (z) store.del('places', z[0]); return plan(); }
  if (d.a === 'hint') { routes = routes.concat(hint.map(q => take(q, q))); sel = routes.length - hint.length; hint = null; render(); return fitAll(); }
  if (d.dr) { S.drive = d.dr !== '0'; if (S.drive) S.mins = +d.dr; keep(); msg = ''; return plan(); }
  if (d.tv) { const t = M.tracks[d.tv]; S.include = [{ x: t[1], y: t[2], n: t[0] }]; S.miles = Math.max(LO_MI, Math.min(HI_MI, Math.round(Math.hypot(t[1] - S.start[0], t[2] - S.start[1]) * 2.6 / MI))); S.drive = false; keep(); draw(); tip(`Warm up there, cool down back: about ${S.miles} mi. The track stays as a via point until you clear it.`); return findLoops(); }
  if (d.tg) { const t = M.tracks[d.tg]; off = [t[1], t[2]]; scale = Math.max(scale, .15); return setStart(t[1], t[2], t[0]); }
  if (d.d) return stepDist(+d.d);
  if (d.k) { S[d.k] = d.v; keep(); return plan(); } if (d.t) { if (d.t === 'night') litFlip(); else S[d.t] = !S[d.t]; keep(); return plan(); }
  if (d.r) return pick(+d.r); if (d.av) { const f = R().flags[d.av]; return avoid(f.from, f.to); }
  if (d.o) { return openRoute(saved.routes[d.o], d.o); }
  if (d.x) { const q = saved.routes[d.x]; store.del('routes', d.x); render(); return tip('Deleted.', 'Undo', () => { store.put('routes', d.x, q); render(); tip(''); }); }
  const clr = (c) => { for (const id of Object.keys(saved[rk(c)])) store.del(c, id); plan(); draw(); };
  switch (d.a) {
    case 'find': return findLoops(); case 'plan': case 'saved': return go(d.a); case 'results': return go('results');
    case 'open': go('detail'); return requestAnimationFrame(() => fit(R().P));
    case 'clrp': S.include = []; keep(); plan(); return draw(); case 'clra': S.area = null; keep(); plan(); return draw(); case 'clrb': return clr('blocks'); case 'clrv': forgetBad(); return clr('avoid');
    case 'gpx': return send(); case 'rev': return change('reverse', {}); case 'avoid': return avoid(pop.i, pop.j);
    case 'undo': routes[sel] = undo.pop(); render(); ebarShow(); return draw();
    case 'edit': edit = !edit; pop = null; render(); $('#sheet').classList.toggle('min', edit); $('#sheet').scrollTop = 0; tip(''); ebarShow(); return draw();
    case 'save': { const r = R(); r.name = ($('#nm') ? $('#nm').value.trim() : r.name) || label(r, sel); r.note = $('#nt') ? $('#nt').value.trim() : r.note || ''; r.id ||= uid(); store.put('routes', r.id, { name: r.name, note: r.note, miles: r.miles, E: JSON.stringify(r.E), s: r.s, cut: r.cut || 0, laps: r.laps || 1, region: S.region, t: Date.now(), map: M.date, pick: r.pick, fin: r.fin, ...lineSave(r), ...workSave(r) }); render(); return tip('Saved.'); }
  }
});
view.addEventListener('toggle', e => { const d = e.target; if (d.id) d.open ? openSec.add(d.id) : openSec.delete(d.id); }, true);
view.addEventListener('input', e => { const t = e.target; if (t.id === 'miles') { S.miles = +t.value; $('#mi').textContent = S.miles; keep(); } if (t.id === 'easy') { S.easy = +t.value; keep(); } });
view.addEventListener('change', e => { const t = e.target;  });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', draw); const mo = new MutationObserver(draw); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
// ---- areas
let open = ''; const have = {};
async function load(id) {
  const w = path.length > 0; if (w) placeWait(); try { await loadMap(id); } finally { if (w) placeDone(); }
}
async function loadMap(id) {
  tip('Loading ' + REG[id].n + '…', '', null, true); const r = REG[id];
  try { have[id] ||= r.dyn ? await getMap(id) : await Promise.all([r.g, r.m].map(f => fetch(f).then(q => { if (!q.ok) throw 0; return q.json(); }))); } catch (e) { if (!G) throw e; return tip('Couldn’t load ' + r.n + '. Check your connection.'); }
  if (G) S.per[S.region] = { start: S.start, startName: S.startName, include: S.include, area: S.area };
  if (S.region !== id) { const p = S.per[id] || {}; S.start = p.start || null; S.startName = p.startName || ''; S.include = p.include || []; S.area = p.area || null; }
  S.region = id; [G, M] = have[id]; cells.clear(); streets = null; open = ''; routes = []; sel = -1; undo = []; msg = ''; screen = 'plan'; pop = null; edit = false; addTracks(id); prep();
  if (!S.start) { S.start = [(r.at[1] - M.origin[0]) * M.origin[2], (r.at[0] - M.origin[1]) * M.origin[3]]; S.startName = r.sn; }
  keep(); off = [...S.start]; scale = id === 'kingston' ? .035 : .06; size(); tip(''); if (!placeBack()) render(); draw(); lineFill(id); if (!r.up) { r.up = 1; await ask('init', { graph: G, places: M.places, circuits: M.circuits }); r.ready = 1; } mapReady(id); if (r.dyn && LS.get('style', null) === null && !styWant) setStyle('streets', true);
}
window.__set = (x, y, s) => { off = [x, y]; scale = s; draw(); };
// ---- website only: small shared pieces for the look in controls.css
const BI = { home: 'M4 11.5l8-7l8 7M6.5 9.5V20h11V9.5', pin: 'M12 21s6.5-5.6 6.5-11a6.5 6.5 0 1 0-13 0c0 5.4 6.5 11 6.5 11M12 7.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5', clock: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16M12 8v4.5l3 2', again: 'M19 12a7 7 0 1 1-2-5M19.5 3.5V8H15', copy: 'M9 9h10.5v10.5H9zM15 9V4.5H4.5V15H9', file: 'M12 4v11M8 11.5l4 4l4-4M5 19.5h14', ban: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16M6.5 6.5l11 11', cross: 'M5 4v16M10 4v16M14.5 4v16M19 4v16', dirs: 'M6 20v-7a4 4 0 0 1 4-4h8M14 5l4 4-4 4', photos: 'M4 5h16v14H4zM4 16l5-5l4 4l2.5-2.5L20 17', more: 'M5 12h.01M12 12h.01M19 12h.01', next: 'M9 5l7 7-7 7', tick: 'M5 12.5l4.5 4.5L19 7.5', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', gps: 'M12 5.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22', save: 'M7 4h10v16l-5-4-5 4z', tree: 'M12 3l6 9h-3l4 6H5l4-6H6zM12 18v3', watch: 'M12 7a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13M12 10.5v3.5M9.5 3.5h5M18 7l1.3-1.3', find: 'M10.5 4.5a6 6 0 1 0 0 12a6 6 0 0 0 0-12M15 15l5 5', trip: 'M5 8.5h14v11H5zM9 8.5V5h6v3.5', link: 'M12 15V4M8 7.5L12 3.5l4 4M6 12v8h12v-8', swap: 'M4 8.5h15M15.5 5L19 8.5L15.5 12M20 15.5H5M8.5 12L5 15.5L8.5 19', bin: 'M5 7h14M9.5 7V4.5h5V7M7 7l1 13h8l1-13', map: 'M4 6.5l5-2l6 2l5-2v13l-5 2l-6-2l-5 2zM9 4.5v13M15 6.5v13', tune: 'M4 8h8M17.5 8H20M4 16h2.5M12 16h8M14.7 5.3a2.7 2.7 0 1 0 0 5.4a2.7 2.7 0 0 0 0-5.4M9.2 13.3a2.7 2.7 0 1 0 0 5.4a2.7 2.7 0 0 0 0-5.4', down: 'M6 9l6 6 6-6', edit: 'M4 20l1-4L16 5l3 3L8 19z' };
const bi = n => `<svg class="bi" viewBox="0 0 24 24" aria-hidden="true"><path d="${BI[n]}"/></svg>`;
// the colored part of a slider follows the thumb
const fillBar = e => e.style.setProperty('--v', (e.value - e.min) / (e.max - e.min));
document.addEventListener('input', e => { if (e.target.type === 'range') fillBar(e.target); });
// A slider moves only when the finger goes sideways. A scroll that happens to start on one puts it back where it was.
{ let t = null; const el = () => t && document.getElementById(t.id), back = () => { const e = el(); if (e && e.value !== t.v) { e.value = t.v; t.mine = true; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); t.mine = false; } };
  document.addEventListener('touchstart', e => { const r = e.target; t = r.type === 'range' && r.id ? { id: r.id, v: r.value, x: e.touches[0].clientX, y: e.touches[0].clientY, k: 0 } : null; }, { passive: true, capture: true });
  document.addEventListener('touchmove', e => { if (!t || t.k) return; const dx = Math.abs(e.touches[0].clientX - t.x), dy = Math.abs(e.touches[0].clientY - t.y); if (dx < 8 && dy < 8) return; t.k = dy > dx ? 2 : 1; if (t.k === 2) back(); }, { passive: true, capture: true });
  for (const n of ['input', 'change']) document.addEventListener(n, e => { if (t?.k === 2 && !t.mine && e.target.id === t.id) { e.stopImmediatePropagation(); if (e.target.value !== t.v) back(); } }, true);
  for (const n of ['touchend', 'touchcancel']) document.addEventListener(n, () => { if (t?.k === 2) { back(); const z = t; setTimeout(() => { if (t === z) t = null; }, 400); } else t = null; }, { passive: true, capture: true });
}
document.addEventListener('touchstart', () => {}, { passive: true }); // iPhones only show the pressed look on pages that listen for touches
// the plan list: one line per row. The whole row is the target, and distance and drive open their controls under the line, one at a time
const pickRow = (word, val, id, say, L) => `<div class="pick"><span>${word}</span><span class="gv"><b>${val}</b>${bi('down')}</span><select id="${id}" aria-label="${say}">${L.map(([v, t, on]) => `<option value="${esc(String(v))}" ${on ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
let rowOpen = '';
const rowBtn = (word, val, key, say) => `<button class="rowb" data-row="${key}" aria-expanded="${rowOpen === key}" aria-label="${say}"><span>${word}</span><b>${val}</b>${bi('down')}</button>`;
const goRow = (icon, word, val, attr) => `<div><button class="rowb gor" ${attr}>${bi(icon)}<b>${word}</b><span>${val}</span>${bi('next')}</button></div>`;
view.addEventListener('click', e => { const b = e.target.closest('[data-row]'); if (!b) return; const k = b.dataset.row; rowOpen = rowOpen === k ? '' : k; plan(); view.querySelector(`[data-row="${k}"]`).focus({ preventScroll: true }); });
view.addEventListener('click', e => { if (e.target.closest('[data-dr]')) rowOpen = ''; }, true); // a drive time is one tap, so its buttons fold away again
// ---- website only: current location, following a route, map styles, photos
const metres = m => m * 3.281 < 1000 ? Math.round(m * 3.281 / 10) * 10 + ' ft' : (m / MI).toFixed(1) + ' mi';
const toXY = (la, lo) => [(lo - M.origin[0]) * M.origin[2], (la - M.origin[1]) * M.origin[3]];
let navR = null, me = null, meWatch = null, meFirst = false, lastD = null, offAt = 0, awake = null, track = false;
const navEl = $('#nav'), navTx = $('#navt'), meBtn = $('#me'), mapBtn = $('#mapsel');
async function keepAwake(on) { try { if (on && !awake && document.visibilityState === 'visible') { awake = await navigator.wakeLock?.request('screen') || null; awake?.addEventListener('release', () => { awake = null; }); } else if (!on) { await awake?.release(); awake = null; } } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && meWatch != null) keepAwake(true); });
function stopMe() { navR = null; if (meWatch != null) navigator.geolocation.clearWatch(meWatch); meWatch = null; me = null; lastD = null; navEl.hidden = true; meBtn.setAttribute('aria-pressed', false); keepAwake(false); draw(); }
function startMe() {
  if (!navigator.geolocation) return tip('This browser can’t share your location.');
  meFirst = track = true; lastD = null; meBtn.setAttribute('aria-pressed', true); tip('Finding you…', '', null, true); keepAwake(true);
  meWatch = navigator.geolocation.watchPosition(gotMe, e => { if (me && e.code !== 1) return; stopMe(); tip(e.code === 1 ? 'Location is off for this site. Turn it on in your browser settings.' : 'Couldn’t find you. Try again with a clear view of the sky.'); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
}
async function gotMe(p) {
  const c = p.coords; if (!G) return;
  me = { la: c.latitude, lo: c.longitude, acc: c.accuracy, v: c.speed, h: c.speed > .5 && c.heading != null && !isNaN(c.heading) ? c.heading : null };
  if (meFirst) {
    meFirst = false; tip('');
    if (screen !== 'detail') {
      // the location button shows where you are. It doesn't move the start: "Near me" and this offer do.
      off = toXY(me.la, me.lo); zoom(Math.max(scale, .15));
      if (screen === 'plan' && !(S.start && Math.hypot(off[0] - S.start[0], off[1] - S.start[1]) < 60)) { const at = { ...me }; tip('This is where you are. The start hasn’t moved.', 'Start here', () => { tip(''); arrive(at.la, at.lo, 'your location', true); }, true); }
      if (!me) return;
    } else { const [x, y] = toXY(me.la, me.lo); off = [x, y]; zoom(Math.max(scale, .3)); $('#sheet').classList.add('min'); }
  }
  if (track && screen === 'detail' && !edit && !ptr.size) off = toXY(me.la, me.lo);
  follow(); draw();
}
// The map stays centred on you during a run until you move it. The location button centres it again.
cv.addEventListener('pointermove', () => { if (moved) track = false; });
// Nearest point on the route. Out-and-backs and laps pass the same spot twice, so stay near the last known mile.
function progress(r, x, y) {
  const c = r.cum ||= cumul(r.P); let best = null, near = 1e9; const all = [];
  for (let i = 1; i < r.P.length; i++) { const a = r.P[i - 1], q = r.P[i], dx = q[0] - a[0], dy = q[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)) : 0, h = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); all.push([h, c[i - 1] + t * Math.sqrt(L2)]); if (h < near) near = h; }
  const from = lastD ?? 0; for (const [h, d] of all) { if (h > near + 20) continue; const gap = d - from, s = h + (gap < -30 ? -gap * .1 : gap * .03); if (!best || s < best[2]) best = [h, d, s]; }
  return { h: best[0], d: best[1] };
}
function follow() {
  if (navR && (screen !== 'detail' || R() !== navR)) return stopMe(); // following ends when you leave the route it was started on
  const r = screen === 'detail' && !edit && navR; if (!me || meWatch == null || !r) { navEl.hidden = true; lastD = null; return; }
  const [x, y] = toXY(me.la, me.lo), { h, d } = progress(r, x, y), T = r.cum.at(-1), slack = Math.max(40, Math.min(80, me.acc || 0));
  navEl.hidden = false;
  if (h > slack) { navTx.innerHTML = `<b class="w">${metres(h)} off the route</b><span>Head back to the colored line</span>`; if (Date.now() - offAt > 60000 && lastD != null) { offAt = Date.now(); navigator.vibrate?.([200, 100, 200]); } return; }
  offAt = 0; lastD = d;
  const turn = r.turns.find(q => q.d > d + 8), xr = r.xings.find(z => !z.light && z.d > d + 8), left = T - d;
  const next = turn && turn.d < T ? `<b>${metres(turn.d - d)}: ${esc(turn.dir)}</b>${turn.dir === 'Turn around' ? '' : `<span>onto ${esc(turn.on)}</span>`}` : `<b>${metres(left)} to the finish</b>`;
  navTx.innerHTML = `${next}${xr && xr.d - d < 200 ? `<span class="w">Busy crossing in ${metres(xr.d - d)}, no light</span>` : ''}<span class="dim">Mile ${(d / MI).toFixed(1)} of ${(T / MI).toFixed(1)}</span>`;
}
function drawMe() {
  if (!me) return; const [x, y] = toXY(me.la, me.lo), X = sx(x), Y = sy(y), blue = '#1a73e8', a = Math.min(400, me.acc * scale);
  if (a > 12) { cx.beginPath(); cx.arc(X, Y, a, 0, 7); cx.globalAlpha = .13; cx.fillStyle = blue; cx.fill(); cx.globalAlpha = 1; }
  if (me.h != null) { cx.save(); cx.translate(X, Y); cx.rotate(me.h * Math.PI / 180); cx.beginPath(); cx.moveTo(0, -19); cx.lineTo(7, -9); cx.lineTo(-7, -9); cx.closePath(); cx.fillStyle = blue; cx.fill(); cx.restore(); }
  cx.beginPath(); cx.arc(X, Y, 8, 0, 7); cx.fillStyle = blue; cx.fill(); cx.lineWidth = 3; cx.strokeStyle = '#fff'; cx.stroke();
}
$('#navx').onclick = stopMe; view.addEventListener('click', () => { if (navR) setTimeout(() => navR && follow(), 80); });
meBtn.onclick = () => { if (!G) return; meWatch == null ? startMe() : me && Math.hypot(...toXY(me.la, me.lo).map((v, i) => v - off[i])) * scale > 60 ? (track = true, off = toXY(me.la, me.lo), draw()) : stopMe(); };
// ---- map styles: the app's own map, live streets, or aerial photos. The app's own map also works offline.
const STY = {
  streets: { n: 'Streets', c: '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', s: () => 'https://tiles.openfreemap.org/styles/liberty' },
  photo: { n: 'Aerial', c: 'Aerial: <a href="https://basemap.nationalmap.gov/">USGS</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', s: () => ({ version: 8, sources: { u: { type: 'raster', tiles: ['https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 16 } }, layers: [{ id: 'u', type: 'raster', source: 'u' }] }) }
};
let web = '', styWant = '', gmapGL = null, styTok = 0; const ownCredit = $('#credit').innerHTML;
function syncWeb() { if (!gmapGL) return; const [la, lo] = ll(...off); gmapGL.jumpTo({ center: [lo, la], zoom: Math.log2(scale * 40075016.686 * Math.cos(la * Math.PI / 180) / 512) }); }
// MapLibre calls a map loaded even when its streets failed to arrive, and never asks again: that is a blank beige map.
// So failures are counted here. The app's own map shows until everything in view has arrived, and what failed is asked for again after 1, 2, 4... up to 30 seconds,
// or right away when the phone is back online or the app is back on screen.
let styT = 0, styStall = 0, styTry = 0, styDead = false, styQuiet = true; const styBad = new Map(); // failed tile -> its source
const styOwn = () => { if (web) { web = ''; $('#credit').innerHTML = ownCredit; draw(); } };
function styDrop() { clearTimeout(styT); clearTimeout(styStall); styT = styStall = 0; styBad.clear(); styDead = false; const m = gmapGL; gmapGL = null; try { m?.remove(); } catch { } $('#gl').replaceChildren(); }
function styFail() {
  clearTimeout(styStall); if (!styWant || styT) return;
  if (styTry || styDead) styOwn(); // a tile or two missing from a map that works gets one quick try first
  if (!styQuiet) { styQuiet = true; tip(`The ${STY[styWant].n.toLowerCase()} map isn’t loading. Still trying.`); }
  styT = setTimeout(styAgain, Math.min(30000, 1000 * 2 ** styTry++));
}
function styAgain() {
  if (document.hidden) return; clearTimeout(styT); styT = 0; if (!styWant) return; if (styDead || !gmapGL) return styMake();
  const by = new Map(); for (const [t, id] of styBad) by.set(id, [...(by.get(id) || []), t.tileID.canonical]); styBad.clear(); syncWeb(); styMoved(); for (const [id, L] of by) gmapGL.refreshTiles(id, L); gmapGL.triggerRepaint();
}
const styBusy = () => !gmapGL.isStyleLoaded() || !gmapGL.areTilesLoaded();
function styCheck() {
  if (!gmapGL || styDead || styBusy()) return; clearTimeout(styStall);
  for (const t of styBad.keys()) if (t.state !== 'errored' || t.aborted) styBad.delete(t); if (styBad.size) return styFail();
  clearTimeout(styT); styT = styTry = 0; if (web === styWant) return;
  web = styWant; if (!tSty) LS.set('style', web); $('#credit').innerHTML = STY[web].c; if (!styQuiet) tip(STY[web].n + ' map.'); styQuiet = true; draw();
}
// Nothing arriving for 15 seconds counts as a failure too.
function styMoved() { clearTimeout(styStall); styStall = setTimeout(() => { if (!gmapGL || styDead) return; if (!styBusy()) return styCheck(); styDead = true; styFail(); }, 15000); }
async function styMake() {
  const tok = ++styTok; styDrop();
  try {
    const { Map: GL } = await import('./vendor/maplibre-gl.mjs'); if (tok !== styTok) return; $('#gl').hidden = false;
    const m = gmapGL = new GL({ container: 'gl', style: STY[styWant].s(), interactive: false, attributionControl: false, fadeDuration: 0, minZoom: 0, maxZoom: 22 }), on = (n, f) => m.on(n, e => { if (m === gmapGL) f(e); }), dead = () => { styDead = true; clearTimeout(styT); styT = 0; styFail(); };
    let up = false; on('style.load', () => { up = true; }); on('idle', styCheck); on('dataloading', styMoved); on('data', styMoved); on('webglcontextlost', dead);
    on('error', e => { if (styDead) return; if (e.tile) { styBad.set(e.tile, e.sourceId); setTimeout(styCheck, 300); } else if (e.sourceId || !up) dead(); });
    syncWeb(); styMoved();
  } catch { if (tok === styTok) { styDead = true; styFail(); } }
}
async function setStyle(k, quiet) {
  styTok++; styTry = 0; styQuiet = !!quiet; styWant = STY[k] ? k : ''; styOwn();
  if (!styWant) { LS.set('style', ''); styDrop(); $('#gl').hidden = true; return layPanel(); }
  if (!quiet) tip('Loading ' + STY[k].n.toLowerCase() + ' map…', '', null, true);
  await styMake();
}
const styBack = () => { if (styT && !document.hidden) { styTry = 0; styAgain(); } };
addEventListener('online', styBack); addEventListener('pageshow', styBack); document.addEventListener('visibilitychange', styBack);
new ResizeObserver(() => gmapGL?.resize()).observe($('#map'));
// ---- photos along the route, from Wikimedia Commons. Loaded by the phone when the section is reached, never stored.
// Two searches: photos taken near points along the route, and, on a named trail, photos that name the trail.
// Each photo is placed at the mile it was taken, so the strip reads from the start to the far end.
const picCache = new Map(), plain = h => new DOMParser().parseFromString(String(h || ''), 'text/html').body.textContent.trim().replace(/\s+/g, ' '), https = u => /^https:\/\//.test(u || '') ? u : '';
function commons(k, gen) {
  if (picCache.has(k)) return picCache.get(k);
  const q = new URLSearchParams({ action: 'query', format: 'json', origin: '*', ...gen, prop: 'imageinfo|coordinates', colimit: 50, coprimary: 'primary', iiprop: 'url|mime|size|extmetadata', iiurlwidth: 800, iiextmetadatafilter: 'Artist|LicenseShortName|DateTimeOriginal' });
  const p = fetch('https://commons.wikimedia.org/w/api.php?' + q).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).map(g => ({ t: g.title.replace(/^File:|\.\w+$/g, ''), i: g.imageinfo?.[0], c: g.coordinates?.[0] }))
    .filter(g => g.i && /jpe?g/.test(g.i.mime) && !(g.i.width < 500) && https(g.i.thumburl) && https(g.i.descriptionurl) && !/\b(map|logo|diagram|plan|sign|plaque|marker)\b/i.test(g.t)));
  p.catch(() => picCache.delete(k)); picCache.set(k, p); return p;
}
const near = (la, lo) => commons(la.toFixed(3) + ',' + lo.toFixed(3), { generator: 'geosearch', ggscoord: la.toFixed(5) + '|' + lo.toFixed(5), ggsradius: 400, ggslimit: 12, ggsnamespace: 6 });
const named = n => commons('n:' + n, { generator: 'search', gsrsearch: `"${n}"`, gsrnamespace: 6, gsrlimit: 20 });
const pause = ms => new Promise(f => setTimeout(f, ms));
// ---- Mapillary: street-level photos that people shot themselves, which reach some trails Google's cars don't.
// The route is cut into stretches. For each, one light search lists what was shot there; only photos taken on the
// line and looking along it are kept (that drops cars on a road that crosses a trail), the newest one per 300 m.
// A second search fetches the pictures for the few that were picked. Their addresses expire, so nothing is stored.
const MLYKEY = 'MLY|30201306432892447|9975df53c3e311d6e854267769d56225', mlyGet = q => fetch('https://graph.mapillary.com/images?' + new URLSearchParams({ access_token: MLYKEY, ...q })).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => j.data || []);
async function mapillary(r, far) {
  if (!MLYKEY) return []; const n = Math.max(1, Math.min(16, Math.ceil(far / 500))), best = new Map(), turn = (a, b) => Math.abs(((a - b) % 180 + 270) % 180 - 90);
  const one = async i => {
    const d0 = far * i / n, d1 = far * (i + 1) / n, seg = []; for (let d = d0; d <= d1 + 1; d += 25) seg.push([d, ...at(r, Math.min(far, d))]);
    const L = seg.map(p => ll(p[1], p[2])), la = L.map(p => p[0]), lo = L.map(p => p[1]), pad = .0003;
    const got = await mlyGet({ fields: 'id,computed_geometry,geometry,captured_at,compass_angle,computed_compass_angle', bbox: [Math.min(...lo) - pad, Math.min(...la) - pad, Math.max(...lo) + pad, Math.max(...la) + pad].map(v => v.toFixed(6)).join(','), limit: 300 });
    for (const g of got) {
      const c = (g.computed_geometry || g.geometry)?.coordinates; if (!c) continue; const [x, y] = toXY(c[1], c[0]); let b = [1e9, 0, 0]; seg.forEach((p, k) => { const h = Math.hypot(p[1] - x, p[2] - y); if (h < b[0]) b = [h, p[0], k]; }); if (b[0] > 18) continue;
      const p = seg[Math.max(0, b[2] - 1)], q = seg[Math.min(seg.length - 1, b[2] + 1)], way = (Math.atan2(q[1] - p[1], q[2] - p[2]) * 180 / Math.PI + 360) % 360; if (turn(g.computed_compass_angle ?? g.compass_angle ?? way, way) > 35) continue;
      const k = Math.floor(b[1] / 300), was = best.get(k); if (!was || g.captured_at > was.g.captured_at) best.set(k, { g, d: b[1] });
    }
  };
  for (let i = 0; i < n; i += 4) await Promise.all([0, 1, 2, 3].filter(k => i + k < n).map(k => one(i + k)));
  const pick = [...best.values()].slice(0, 40); if (!pick.length) return [];
  const more = new Map((await mlyGet({ image_ids: pick.map(z => z.g.id).join(','), fields: 'id,thumb_256_url,thumb_1024_url,creator' })).map(g => [g.id, g]));
  return pick.map(({ g, d }) => { const m = more.get(g.id); return m && https(m.thumb_1024_url) ? [d, { t: 'Mapillary ' + g.id, mly: 1, i: { thumburl: m.thumb_1024_url, small: https(m.thumb_256_url), descriptionurl: 'https://www.mapillary.com/app/?pKey=' + encodeURIComponent(g.id), extmetadata: { Artist: { value: m.creator?.username || '' }, LicenseShortName: { value: 'Mapillary, CC BY-SA' }, DateTimeOriginal: { value: String(new Date(g.captured_at).getFullYear()) } } } }] : null; }).filter(Boolean);
}
// Finds the photos for a route once. Each is [metres along the route or null, photo]. onMore runs as they arrive.
const picJobs = new WeakMap();
function findPics(r, onMore = () => { }) {
  const had = picJobs.get(r); if (had) { had.on.push(onMore); onMore(had); return had.p; }
  const T = (r.cum ||= cumul(r.P)).at(-1), far = r.ob ? T / 2 : T, trail = r.trail > .3 && r.trailName && !/^unnamed/i.test(r.trailName) ? r.trailName.replace(/^The /, '') : '';
  const line = []; for (let d = 0; d <= far; d += 40) line.push([d, ...at(r, d)]);
  const place = g => { if (!g.c) return null; const [x, y] = toXY(g.c.lat, g.c.lon); let b = [1e9, 0]; for (const [d, px, py] of line) { const h = Math.hypot(px - x, py - y); if (h < b[0]) b = [h, d]; } return b; };
  const job = { out: [], trail, far, done: false, failed: false, on: [onMore] }, seen = new Set(), add = (g, lim) => { if (seen.has(g.t)) return; const w = place(g); if (w && w[0] > lim) return; seen.add(g.t); job.out.push([w ? w[1] : null, g]); }, tell = () => { job.out.sort((a, b) => (a[0] ?? 1e9) - (b[0] ?? 1e9)); job.on.forEach(f => f(job)); };
  const mp = mapillary(r, far).then(L => { if (L.length) { job.out.push(...L); tell(); } }, () => { });
  job.p = (async () => {
    try {
      if (trail) { for (const g of await named(trail)) add(g, 500); tell(); }
      const n = Math.max(2, Math.min(8, Math.round(far / (.6 * MI)) + 1));
      for (let i = 0; i < n; i++) { const [la, lo] = ll(...at(r, far * i / (n - 1))), k = job.out.length; if (i) await pause(250); for (const g of (await near(la, lo)).slice(0, trail ? 12 : 4)) add(g, 400); if (job.out.length > k) tell(); }
    } catch { job.failed = !job.out.length; if (job.failed) picJobs.delete(r); }
    await mp;
    job.done = true; tell(); return job;
  })();
  picJobs.set(r, job); return job.p;
}
const picCap = ([d, g]) => { const m = g.i.extmetadata || {}, y = (plain(m.DateTimeOriginal?.value).match(/\b(19|20)\d\d\b/) || [])[0]; return [(d == null ? 'On this trail' : 'Mile ' + (d / MI).toFixed(1)) + (y ? ', ' + y : ''), [plain(m.Artist?.value).slice(0, 40), plain(m.LicenseShortName?.value)].filter(Boolean).join(', ')]; };
// At most 16, spread along the route: one from each stretch first, so a cluster at the start can't crowd out the far end.
const picList = job => { const P = job.out.filter(z => z[0] != null), far = job.far || 1, pick = new Set(); for (let pass = 0; pass < 3 && pick.size < 12; pass++) { const got = new Set(); for (const z of [...P.filter(z => !z[1].mly), ...P.filter(z => z[1].mly)]) { const b = Math.min(11, Math.floor(z[0] / far * 12)); if (!got.has(b) && !pick.has(z) && pick.size < 12) { got.add(b); pick.add(z); } } } return [...P.filter(z => pick.has(z)), ...job.out.filter(z => z[0] == null).slice(0, 4)]; };
// The strip of photos on the route page, in mile order. Tapping one opens it large.
function photos(r) {
  const el = $('#webpics'); if (!el) return; el.dataset.on = 1;
  findPics(r, job => { if (!el.isConnected || R() !== r) return; const L = picList(job), more = job.trail ? `<p><a href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(job.trail)}" target="_blank" rel="noopener">More photos of ${esc(job.trail)}</a></p>` : '';
    el.innerHTML = L.length ? `<div class="pics">${L.map((z, i) => { const [a, b] = picCap(z); return `<a href="${esc(z[1].i.descriptionurl)}" data-pic="${i}"><img loading="lazy" src="${esc(z[1].i.thumburl)}" alt="${esc(z[1].t)}"><b>${esc(a)}</b><span>${esc(b)}</span></a>`; }).join('')}</div>${more}` : job.failed ? '<p class="dim">Photos didn’t load. The links below still work.</p>' : !job.done ? '<p class="dim">Looking for photos…</p>' : job.trail ? `<p class="dim">No public photos of this stretch yet.</p>${more}` : canSV() ? '' : '<p class="dim">No public photos near this route yet.</p>'; });
}
// ---- photo spots on the map: a small round photo where each was taken, and a dot for each Street View spot. A tap opens it large.
let pins = [], pinsOf = null, pinHits = [];
function setPins(r, job) {
  if (R() !== r) return; const old = new Map(pins.map(p => [p.k, p]));
  pins = [...picList(job).map((z, i) => ({ k: 'p' + z[1].t, d: z[0], pic: i, z })).filter(p => p.d != null), ...svSpots(r).map(z => ({ k: 's' + z[0], d: z[0], sv: z }))].map(p => Object.assign(old.get(p.k) || p, { pic: p.pic })).sort((a, b) => a.d - b.d);
  for (const p of pins) { [p.x, p.y] = p.sv ? toXY(+p.sv[2], +p.sv[3]) : at(r, p.d); if (p.z && !p.img) { p.img = new Image(); p.img.onload = () => draw(); p.img.src = p.z[1].i.small || p.z[1].i.thumburl; } }
  pinsOf = r; draw();
}
function drawPics() {
  pinHits = [...finBox]; const r = screen === 'detail' && R(); if (!r || edit) return;
  startMarks(r);
  if (pinsOf !== r) return drawGround(r);
  // photos first so they win the room, then Street View dots where there is space
  for (const p of [...pins.filter(p => p.z), ...pins.filter(p => p.sv)]) {
    const X = sx(p.x), Y = sy(p.y), rad = p.z ? 13 : 10; if (X < -20 || Y < -20 || X > vw + 20 || Y > vh + 20 || pinHits.some(h => Math.hypot(h[0] - X, h[1] - Y) < h[2] + rad + 3)) continue; pinHits.push([X, Y, rad, p]);
    cx.save(); cx.beginPath(); cx.arc(X, Y, rad, 0, 7); cx.fillStyle = p.z ? '#fff' : '#13201b'; cx.shadowColor = 'rgba(0,0,0,.35)'; cx.shadowBlur = 5; cx.fill(); cx.shadowBlur = 0;
    if (p.z && p.img?.complete && p.img.naturalWidth) { cx.clip(); const w = p.img.naturalWidth, h = p.img.naturalHeight, s = Math.min(w, h); cx.drawImage(p.img, (w - s) / 2, (h - s) / 2, s, s, X - rad, Y - rad, rad * 2, rad * 2); }
    cx.restore(); cx.beginPath(); cx.arc(X, Y, rad, 0, 7); cx.lineWidth = 2.5; cx.strokeStyle = '#fff'; cx.stroke();
    if (p.sv) { cx.beginPath(); cx.arc(X, Y - 2.5, 3, 0, 7); cx.moveTo(X - 5, Y + 6.5); cx.quadraticCurveTo(X, Y - 1.5, X + 5, Y + 6.5); cx.fillStyle = '#fff'; cx.fill(); }
  }
  drawGround(r);
}
// The row of small photos on the route page itself, in mile order, then a tile for each Street View spot.
function thumbs(r, job) {
  const el = $('#rtpics'); if (!el || R() !== r) return; const L = picList(job), sv = svSpots(r), x = el.scrollLeft;
  el.innerHTML = satTiles(r) + (L.map((z, i) => `<button data-pic="${i}" aria-label="Photo, ${esc(picCap(z)[0])}"><img src="${esc(z[1].i.small || z[1].i.thumburl)}" alt="" loading="lazy"><span>${z[0] == null ? 'Trail' : (z[0] / MI).toFixed(1) + ' mi'}</span></button>`).join('') + sv.map(z => `<button class="svt" data-svt="${z.slice(2).join(',')}" data-ttl="${esc(`Mile ${(z[0] / MI).toFixed(1)}: ${z[1]}`)}"><b>Street View</b><span>${(z[0] / MI).toFixed(1)} mi</span></button>`).join('') || (job.done ? '' : '<p class="dim">Looking for photos…</p>'));
  el.scrollLeft = x;
}
view.addEventListener('click', e => { const b = e.target.closest('[data-svt]'); if (!b) return; const [la, lo, h] = b.dataset.svt.split(',').map(Number); openSV(la, lo, h, b.dataset.ttl); });
// Names each kind of ground beside its longest stretch of the route, so the colors need no key.
function drawGround(r) {
  const T = r.cum.at(-1), far = r.ob ? T / 2 : T, best = new Map(); for (const z of r.under) { const a = z[1], b = Math.min(z[2], far); if (b - a > (best.get(z[0])?.[1] ?? 0) && (b - a) * scale > 46) best.set(z[0], [(a + b) / 2, b - a, a, b]); }
  cx.font = '600 12.5px Barlow,sans-serif'; cx.textBaseline = 'middle'; cx.textAlign = 'left';
  const sh = r.trail > .3 && short(r.trailName), u = surfaces(r), one = sh && u[0] && u[0][1] / T > .85; // the same name the tag under the chart uses
  for (const [i, [d, , d0, d1]] of [...best].sort((a, b) => (b[0] === 3 || b[0] === 4) - (a[0] === 3 || a[0] === 4) || b[1][1] - a[1][1]).slice(0, 3)) { // the ones that could hurt get first pick of the room
    const bad = i === 3 || i === 4, t = (unsureLen(r, i, d0, d1) > .5 * (d1 - d0) ? unsureWord(surfName(r, i)) : surfName(r, i)) + (bad ? ', ' + milesAt(d0, d1) : ''), w = cx.measureText(t).width + 30, [x, y] = at(r, d), [x2, y2] = at(r, Math.min(T, d + 30)), X = sx(x), Y = sy(y), n = Math.hypot(x2 - x, y2 - y) || 1, ox = (y2 - y) / n, oy = (x2 - x) / n;
    // try each side of the line, then further along it
    const spot = [[1, 0], [-1, 0], [1, .25], [-1, .25], [1, -.25], [-1, -.25], ...(bad ? [[1, .12], [-1, .12], [1, -.12], [-1, -.12], [1, .4], [-1, .4], [1, -.4], [-1, -.4]] : [])].map(([side, sh]) => { const [px, py] = sh ? at(r, Math.max(0, Math.min(far, d + sh * best.get(i)[1]))) : [x, y], cxp = sx(px) + side * ox * 20 + (side * ox >= 0 ? 0 : -w), cyp = sy(py) + side * oy * 20 - 11; return [cxp, cyp]; }).find(([a, b]) => a > 4 && b > 40 && a + w < vw - 62 && b + 22 < vh - 4 && !pinHits.some(h => h[0] + h[2] > a - 4 && h[0] - h[2] < a + w + 4 && h[1] + h[2] > b - 4 && h[1] - h[2] < b + 26));
    if (!spot) continue; const [a, b] = spot; pinHits.push([a + w / 2, b + 11, w / 2, null]);
    cx.beginPath(); cx.roundRect(a, b, w, 22, 11); cx.fillStyle = 'rgba(255,255,255,.94)'; cx.shadowColor = 'rgba(0,0,0,.25)'; cx.shadowBlur = 4; cx.fill(); cx.shadowBlur = 0; if (bad) { cx.lineWidth = 2; cx.strokeStyle = HZ; cx.stroke(); }
    cx.beginPath(); cx.roundRect(a + 7, b + 6, 10, 10, 3); cx.fillStyle = UNDER[i][1]; cx.fill(); cx.fillStyle = '#13201b'; cx.fillText(t, a + 22, b + 11.5);
  }
  steepMarks(r);
}
// On the route page the key lists only what this route and its map show.
$('#keyb').addEventListener('click', () => {
  const k = $('#key'), r = screen === 'detail' && R(); if (!r || k.hidden) return; const mark = (t, f = '#fff', c = '#13201b') => `<svg width="40" height="20" aria-hidden="true"><circle cx="20" cy="10" r="8" fill="${f}" stroke="${c}" stroke-width="${t === '!' ? 3 : 2}"/><text x="20" y="14" text-anchor="middle" font-size="11" font-weight="700" fill="${f === '#fff' ? '#13201b' : '#fff'}">${t}</text></svg>`, row = (a, b) => `<div>${a}<span>${b}</span></div>`, has = t => r.stops.some(p => p.t === t && stopOn(p));
  k.innerHTML = `<b>This route</b>${surfaces(r).map(([i]) => row(swatch(i), surfWord(r, i))).join('')}${r.xings.some(z => !z.light && z.risk === 2) ? row(mark('!', '#fff', '#d22a20'), 'No light, major or fast road') : ''}${r.xings.some(z => !z.light && z.risk === 1) ? row(mark('!', '#fff', '#e09a00'), 'No light, busy street') : ''}${r.xings.some(z => z.light) ? row('<svg width="40" height="22" aria-hidden="true"><rect x="15" y="1" width="10" height="20" rx="4" fill="#13201b"/><circle cx="20" cy="6" r="2" fill="#e2574c"/><circle cx="20" cy="11" r="2" fill="#e9b23a"/><circle cx="20" cy="16" r="2" fill="#4fbf6b"/></svg>', 'Traffic light') : ''}${r.spot ? row(mark('P', '#d22a20', '#fff'), 'Where to park') : ''}${pins.some(p => p.z) ? row(mark('', '#c9cfcc', '#fff'), 'Photo, tap to open') : ''}${pins.some(p => p.sv) ? row(mark('', '#13201b', '#fff'), 'Street View, tap to open') : ''}${[[0, 'W', 'Water fountain'], [1, 'B', 'Bathroom'], [2, 'C', 'Coffee, near the finish'], [3, 'V', 'Viewpoint']].filter(z => has(z[0])).map(z => row(mark(z[1]), z[2])).join('')}`;
});
// p is the tapped point on the screen. True when it opened a photo or a Street View spot.
function pinTap(p) { const h = pinHits.filter(h => h[3]).map(h => [Math.hypot(h[0] - p[0], h[1] - p[1]) - h[2], h[3]]).sort((a, b) => a[0] - b[0])[0]; if (!h || h[0] > 9) return false; h[1].sv ? openSV(+h[1].sv[2], +h[1].sv[3], +h[1].sv[4], `Mile ${(h[1].d / MI).toFixed(1)}: ${h[1].sv[1]}`) : openPic(h[1].pic); return true; }
function openPic(i) {
  const job = picJobs.get(picOf()), L = job ? picList(job) : [], z = L[i]; if (!z) return; const el = $('#sv'), [a, b] = picCap(z);
  el.innerHTML = `<div class="svbar"><b>${esc(a)}</b><button class="x" aria-label="Close">×</button></div><div class="bigpic"><img src="${esc(z[1].i.thumburl)}" alt="${esc(z[1].t)}"></div><div class="piccap"><button class="alt" data-go="${i - 1}" ${i ? '' : 'disabled'} aria-label="Previous photo">‹</button><a href="${esc(z[1].i.descriptionurl)}" target="_blank" rel="noopener">${esc(b || 'Wikimedia Commons')}</a><button class="alt" data-go="${i + 1}" ${i < L.length - 1 ? '' : 'disabled'} aria-label="Next photo">›</button></div>`;
  el.hidden = false; el.querySelector('.x').onclick = () => { el.hidden = true; el.innerHTML = ''; }; el.querySelectorAll('[data-go]').forEach(q => q.onclick = () => openPic(+q.dataset.go));
}
view.addEventListener('click', e => { const a = e.target.closest('[data-pic]'); if (!a || e.metaKey || e.ctrlKey) return; e.preventDefault(); openPic(+a.dataset.pic); });
const picSeen = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && !e.target.dataset.on && R()) photos(R()); }, { root: $('#sheet'), rootMargin: '200px' });
new MutationObserver(() => { picSeen.disconnect(); const el = $('#webpics'); if (el && !el.dataset.on) picSeen.observe(el); const r = screen === 'detail' && R(); if (r && pinsOf !== r) { pins = []; pinsOf = r; findPics(r, job => { setPins(r, job); thumbs(r, job); }); } else if (r && $('#rtpics') && !$('#rtpics').querySelector('[data-pic],.svt,p') && picJobs.get(r)) thumbs(r, picJobs.get(r)); follow(); }).observe(view, { childList: true });
// ---- saved items live in this browser only, so they can be carried to another device as a file
async function backup() { await lineAll(); const o = { app: 'Good Loops', v: 1, saved: {} }; for (const c of COLS) o.saved[c] = saved[c]; try { await dl.save({ filename: 'good-loops-saved.json', data: JSON.stringify(o) }); } catch { tip('Couldn’t make the file here.'); } }
function restore() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { const o = JSON.parse(await i.files[0].text()); if (o.app !== 'Good Loops') throw 0; let n = 0; for (const c of COLS) for (const [id, v] of Object.entries(o.saved?.[c] || {})) { if (!/^[\w-]+$/.test(id) || !v || typeof v !== 'object') continue; if (!(id in saved[c])) n++; saved[c][id] = v; LS.set(c, saved[c]); } runsV++; render(); draw(); tip(n ? `Added ${n} saved item${n === 1 ? '' : 's'}.` : 'Nothing new in that file.'); } catch { tip('That isn’t a Good Loops file.'); } }; i.click(); }
view.addEventListener('click', e => { const a = e.target.closest('button')?.dataset.w; if (a === 'backup') backup(); if (a === 'restore') restore(); });
if (LS.get('style', '')) setTimeout(() => setStyle(LS.get('style', ''), true), 1500);
// ---- website only: a map for any place, made on the phone the first time and kept for offline use
const BUILT = { brooklyn: [40.565, -74.045, 40.742, -73.855], kingston: [41.7, -74.32, 42.1, -73.9], tarrytown: [40.99, -73.95, 41.17, -73.78] };
const LOTS = [{"trail": "Sunapee-Ragged-Kearsarge Greenway", "n": "Route 114 trailhead", "at": [43.47705, -72.0424], "info": "on the east side of Route 114, per the trail’s guide", "src": "https://www.srkg.org/wp-content/uploads/2025/08/Trail05GuideMap.pdf"}, {"no": 1, "n": "Webster Pass", "at": [43.4755, -72.0392], "info": "The trail group has asked people not to park on this road.", "src": "https://www.srkg.com/trail-closing-notice/"}]; // lots and no-parking roads looked up by hand, from parking.json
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
    const w = new Worker('builder-d85a5144.js'), end = f => { w.terminate(); making = null; f(); }; making?.stop(); making = { stop: () => end(() => no(new Error('stopped'))) }; placeSync();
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
  const w = new Worker('builder-d85a5144.js'), end = () => { clearTimeout(t); w.terminate(); }, t = setTimeout(end, 300000); w.onerror = end;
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
  view.innerHTML = `<div class="row sp"><h1>Good Loops</h1><span class="tops"><button class="txt" data-a="saved">${bi('save')}Saved</button><button class="txt" data-w="settings">${bi('tune')}Settings</button></span></div><p class="dim what">Running routes on paths and quiet streets</p>
  <button class="whereto" data-w="else">${bi('find')}<b>Start from…</b><span>Town, address or park</span></button>
  <div class="openb${t ? ' four' : ''}"><button class="alt" data-w="here">${bi('gps')}Near me</button><button class="alt" data-pin="home">${bi('home')}Home</button>${t ? `<button class="alt" data-pin="two">${bi('save')}<span>${esc(t[1].n)}</span></button>` : ''}<button class="alt" data-w="where">${bi('tree')}Trails</button></div>`;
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
const startRow = () => `<div class="strt"><span class="rl">Start</span><button class="near" data-w="here" aria-pressed="${!!S.auto}">${bi('gps')}Near me</button><button class="near hm" data-pin="home" aria-label="Home" aria-pressed="${!!(pinOf('home') && same(pinOf('home')[1]) && pinOf('home')[1].region === S.region)}">${bi('home')}</button><button class="rowb" id="where" aria-haspopup="dialog" aria-label="Start: ${esc(S.startName)}. Saved places and maps"><b>${esc(S.startName === 'your location' ? 'Your location' : S.startName)}</b>${bi('down')}</button></div>`;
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
const mapList = () => maps.length ? `<h2>Maps on this phone</h2><ul class="list">${maps.map(m => `<li><b>${esc(m.n)}</b>, ${Math.round(m.half * 2 / MI)} mi across, from ${esc(m.d)}${m.cars ? `, with ${m.cars} federal traffic counts` : ''}<br>${usedMap(m.id) || m.id === S.region ? '<span class="dim">In use</span>' : `<button class="txt" data-w="delmap" data-id="${m.id}">${bi('bin')}Delete</button>`}</li>`).join('')}</ul>` : '';
view.addEventListener('click', e => { const b = e.target.closest('button'), a = b?.dataset.w; if (a === 'here') nearMe(); if (a === 'stopmap') making?.stop(); if (a === 'else') $('#q').focus(); if (a === 'delmap') dropMap(b.dataset.id).then(render); });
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
  return `<p>${sum}</p>${xs.length || r.flags.length ? `<ul class="list">${xs.map(({ z, at }) => `<li><span class="xm x${z.risk}">${z.light ? '' : '!'}</span><b>Mile ${miles(at)}: ${esc(z.name)}</b><br>${xwhy(z)}${z.cars ? ` ${z.cars.toLocaleString()} cars a day.` : ''} <a href="${sv(z.x, z.y)}">Photo</a></li>`).join('')}${r.flags.map((f, i) => `<li><b>Mile ${(f.d / MI).toFixed(1)}: ${f.why}</b>, ${mi(f.len)}${f.on === 'Unnamed path' ? '' : ' on ' + esc(f.on)}<br><a href="${sv(f.x, f.y)}">Photo</a><button class="txt" data-av="${i}">${bi('ban')}Avoid this</button></li>`).join('')}</ul>` : ''}`;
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
  more: ['More', (r, la, lo) => `<label for="nm">Name</label><input class="in" id="nm" value="${esc(r.name || '')}" placeholder="${esc(label(r, sel))}"><label for="nt">Notes</label><input class="in" id="nt" value="${esc(r.note || '')}" placeholder="Great at 7am"><div class="row" style="margin-top:10px"><button class="alt" data-a="save">${r.id ? 'Update' : 'Save'}</button><button class="alt" data-a="rev">${bi('swap')}Reverse it</button><button class="alt" data-w="rlink">${bi('link')}Send a link</button></div>${howRow()}${corosRow()}${r.trail > .3 && guide(r.trailName) ? `<h2>Parking</h2><p>${esc(guide(r.trailName).park)}</p>` : ''}<p><a href="https://www.strava.com/maps/global-heatmap?sport=Run#13/${la.toFixed(5)}/${lo.toFixed(5)}">Runners on Strava’s heat map</a></p>`]
};
function detail() {
  const r = R(), sheet = $('#sheet'), app = $('#app'), T = r.cum.at(-1), [la, lo] = ll(...r.P[0]), inner = pop || SECS[sec];
  // an opened part takes the same height, so the map stays put
  if (inner && !app.classList.contains('sec')) { sheet.style.setProperty('--h', Math.max(300, sheet.classList.contains('min') ? 0 : sheet.offsetHeight) + 'px'); app.classList.add('sec'); } else if (!inner) app.classList.remove('sec');
  app.classList.toggle('wk', sec === 'work' && !pop); if (sec !== 'work') wst.play = false;
  if (inner && sec === 'work' && !pop) { view.innerHTML = stepView(r); stepShow(); }
  else if (inner) view.innerHTML = `<div class="row sp"><h1>${pop ? 'This stretch' : SECS[sec][0]}</h1><button class="bk" data-sec="" aria-label="Back">${bi('back')}</button></div>${pop ? popup() : SECS[sec][1](r, la, lo)}`;
  else {
    const k = r.wk, tg = tags(r);
    view.innerHTML = `<div class="rt"><div class="row sp"><h1${(r.name || label(r, sel) + wayTag(r)).length > 20 ? ' class="long"' : ''}>${esc(r.name || label(r, sel) + wayTag(r))}</h1><button class="bk" data-a="${placeFrom(r)}" aria-label="Back">${bi('back')}</button></div>
  <p class="dim sub">${r.miles.toFixed(1)} mi${missOf(r) ? ` <b class="miss">(${missOf(r)})</b>` : ''}${addOn(r) ? ` <button class="txt addon" data-w="addon">Make it ${addOn(r).to}</button>` : ''} ${shapeOf(r)}, ${byTime() ? `${dur(r.miles * S.pace)}, ` : ''}${Math.round(r.climb)} ft climb${tenSay(r) ? ` · <b class="ten1">${tenSay(r)}</b>` : ''}${recRow(r)}</p>${litSay(r) ? `<p class="litl">${litSay(r)}</p>` : ''}
  ${k ? `<div class="wks"><button data-sec="work"><b>${esc(k.w.name)}</b>${wbar(k.w, r)}</button><button class="alt" data-w="wmap">${bi('map')}On the map</button></div>` : ''}
  <div id="ways">${waysRow(r)}</div>${facts(r)}
  ${revLink(r)}${ranLine(r) || saidLine(routeSaid(r))}${G ? crowdLine(routeNames(r), ll(...r.P[Math.floor(r.P.length / 2)])) : ''}
  ${rideRow(r)}
  <div id="rtpics" class="thumbs">${satTiles(r)}</div>
  ${player(`<button class="chart" data-sec="hills" aria-label="Terrain and hills, ${Math.min(...r.prof)} to ${Math.max(...r.prof)} feet"><svg id="prof" style="--f:${relief(r)}" aria-hidden="true"></svg></button>`)}
  <button class="tags" data-sec="trail" aria-label="On the ground: ${tg.map(t => t[0].replace(/<.*>/, '')).join(', ')}">${tg.map(([t, w]) => `<span class="${w ? 'w' : ''}">${t}</span>`).join('')}</button>
  <div class="secs">${['cross', 'dirs', 'photos', 'more'].map(s => `<button data-sec="${s}">${bi(s)}${SECS[s][0]}</button>`).join('')}</div>
  <div class="row acts">${howAsk()}${mainBtns()}<button class="alt" data-a="edit" aria-pressed="${edit}">${edit ? 'Done' : bi('edit') + 'Edit'}</button><button class="alt ico${r.id ? ' on' : ''}" data-a="save" aria-label="${r.id ? 'Saved' : 'Save this route'}">${bi('save')}${r.id ? 'Saved' : 'Save'}</button>${undo.length ? '<button class="alt" data-a="undo">Undo</button>' : ''}</div></div>`;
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
// ---- website only: what you need in a place you don't know. Where the run starts, where to park, the road in, and the stretches that could hurt.
const HZ = '#d22a20', hyp2 = (a, b, c, d) => Math.hypot(a - c, b - d);
// Stretches that could hurt: rough ground, road with no sidewalk, and rough ground that is also steep (over 10%). An out and back counts one way.
function hazards(r) {
  const T = r.cum.at(-1), far = r.ob ? T / 2 : T, n = r.prof.length - 1, step = T / n, o = [];
  for (const [z, a, b] of r.under) if ((z === 3 || z === 4) && a < far - 20 && Math.min(b, far) - a > 40) o.push({ k: z === 3 ? 'rough' : 'road', a, b: Math.min(b, far) });
  let run = null; for (let i = 0; i < n; i++) { const d = (i + .5) * step, g = Math.abs(r.prof[i + 1] - r.prof[i]) / 3.281 / step, z = r.under.find(u => u[1] <= d && u[2] >= d)?.[0]; if (g > .1 && z === 3 && d < far) { if (run) run.b = d + step / 2; else o.push(run = { k: 'steep', a: d - step / 2, b: d + step / 2 }); } else run = null; }
  return o;
}
const milesAt = (a, b) => { const f = d => (d / MI).toFixed(1); return f(a) === f(b) ? 'mi ' + f(a) : `mi ${f(a)} to ${f(b)}`; };
const worst = r => hazards(r).filter(h => h.k !== 'steep').sort((p, q) => (q.b - q.a) - (p.b - p.a))[0];
// The one thing to know about the ground, shortest first: rough or on the road if any of it is, else what the old sentence warned about.
function footFact(r) {
  const H = hazards(r), two = r.ob ? 2 : 1, len = k => H.filter(h => h.k === k).reduce((s, h) => s + h.b - h.a, 0) * two, ro = len('rough'), st = len('road'), g = gist(r);
  if (ro > 40 || st > 40) return { bad: 1, t: [ro > 40 ? `${mi(ro)} rough` : '', st > 40 ? `${mi(st)} road` : '', ro > 40 && st <= 40 && H.some(h => h.k === 'steep') ? 'steep' : ''].filter(Boolean).join(', ') };
  const fl = !shutDark(r) && !r.xings.some(z => !z.light) && r.flags[0]; // a flagged stretch: its short name fits the cell, the sentence doesn't
  return g.but && g.t?.light == null ? { bad: 1, t: fl ? fl.why.split(',')[0] : /crowded$/.test(g.but) ? `Crowds, ${mi(crowdLen(r))}` : cap(g.but) } : { t: '' }; // nothing to warn about: the cell shows traffic lights instead
}
// Places to begin a trail: lots beside it first, then where a road reaches it. A fourth value marks a road start with no lot recorded.
const startsOf = n => (M.trails || []).filter(z => trailKey(z.n) === trailKey(n)).flatMap(z => z.starts);
const namesOf = n => along.keys.has(trailKey(n)) ? [...along.keys] : [n]; // one trail can go by several spellings
const startBy = r => (M.trails || []).flatMap(t => t.starts).map(z => [hyp2(z[1], z[2], ...r.P[0]), z]).filter(z => z[0] < 200).sort((a, b) => a[0] - b[0])[0]?.[1];
const softStart = r => r.spot ? startBy(r)?.[3] ?? r.spotSoft ?? 0 : 0; // 1 a road with no lot recorded, .5 an official trailhead with none listed
const infoAt = r => startBy(r)?.[5] || r.spotInfo || '';
const trailFor = r => r.trailOf || (r.trail > .3 ? r.trailName : '') || (along.lots.some(z => hyp2(...toXY(z[1], z[2]), ...r.P[0]) < 260) ? along.n : '');
// Other places to start this route's trail, nearest first, with the closest lots on the map when the trail itself has none.
function otherStarts(r) {
  const [x, y] = r.P[0], n = trailFor(r), T = n ? namesOf(n).flatMap(startsOf) : [], lots = T.some(z => !z[3]) ? [] : [...M.places.filter(p => p[0] === 4).map(p => p.slice(1)), ...(M.lots || [])].map(p => [p[0], p[1], p[2], 0, 1, p[3]]).filter(z => hyp2(z[1], z[2], x, y) < 5000 && !T.some(q => hyp2(q[1], q[2], z[1], z[2]) < 200));
  // lots farther along the same trail, off this map
  const E = along.keys.has(trailKey(n)) ? along.lots.map(z => [z[0], ...toXY(z[1], z[2]), z[3], 0, z[5], 1]).filter(z => !T.some(q => hyp2(q[1], q[2], z[1], z[2]) < 260)) : []; T.push(...E); if (E.some(z => !z[3])) lots.length = 0;
  const d = z => hyp2(z[1], z[2], x, y); return [...T, ...lots.sort((a, b) => d(a) - d(b)).slice(0, 2)].sort((a, b) => d(a) - d(b)).slice(0, 8);
}
const kindOfStart = z => z[3] === .5 ? 'An official trailhead. The lists don’t describe its parking, so look at the satellite view first.' : z[3] ? z[5] || 'Where the trail meets this road. Parking isn’t confirmed, so look at the satellite view first.' : `${z[4] ? 'A lot away from this trail' : 'A lot beside the trail'}${z[5] ? ': ' + esc(z[5]) : ', with no details listed'}.`;
function startView(r) {
  const [x, y] = r.P[0], L = otherStarts(r);
  return `<ul class="list">${L.map((z, i) => { const d = hyp2(z[1], z[2], x, y), here = d < 200; return `<li><b>${esc(z[3] === 1 ? 'By ' + z[0] : z[0])}</b>${here ? ' <span class="dim">(this route)</span>' : `, ${mi(d)} away`}<br>${kindOfStart(z)}<br>${here ? '' : `<button class="txt" data-st="${i}">Start here</button>`}<button class="txt" data-sat="${z[1]},${z[2]}" data-nm="${esc(z[0])}">Satellite</button>${lk(gdir(z[1], z[2]), 'Directions')}</li>`; }).join('') || '<li class="dim">No other starts are on the map for this route.</li>'}</ul>`;
}
// Plan again from another start, and open the route that stays on the same trail.
async function startAt(z, r0) {
  const n = trailFor(r0), [la, lo] = ll(z[1], z[2]), m = r0.mins && along.from && along.keys.has(trailKey(n)) ? minsFrom(along.from, la, lo) : r0.mins; driveOff(); sec = '';
  if (z[6]) { if (!await arrive(la, lo, z[0])) return; z = [z[0], ...S.start, z[3], 0, z[5]]; } else { off = [z[1], z[2]]; setStart(z[1], z[2], z[0]); } await findLoops(); if (screen !== 'results' || !routes.length) return;
  tagSpot(z, m, r0.from || (r0.mins ? along.from : null)); sel = Math.max(0, routes.findIndex(r => n && namesOf(n).some(k => trailKey(k) === trailKey(r.trailName)))); go('detail'); requestAnimationFrame(() => fit(R().P));
}
const tagSpot = (z, m, from, fromN = S.base?.n) => { for (const r of routes) if (hyp2(z[1], z[2], ...r.P[0]) < 250) Object.assign(r, { spot: z[0], mins: m, spotSoft: z[3] || 0, spotInfo: z[5] || '', from, fromN }); };
// The road a car arrives on: the nearest one open to cars, named if there is one close, drawn for half a mile each way.
const roadIns = new WeakMap();
function roadIn(r) {
  if (roadIns.has(r)) return roadIns.get(r); const e = G.edges, n = G.nodes, [x, y] = r.P[0], car = k => k === 1 || (k >= 3 && k <= 6); let b = -1, bd = 250;
  const pts = i => { const P = [[n.x[e.a[i]], n.y[e.a[i]]]], g = e.g[i] || []; for (let j = 0; j < g.length; j += 2) P.push([P.at(-1)[0] + g[j], P.at(-1)[1] + g[j + 1]]); P.push([n.x[e.b[i]], n.y[e.b[i]]]); return P.map(p => [p[0] / 2, p[1] / 2]); };
  const dist = P => { let m = 1e9, at = P[0]; for (let j = 1; j < P.length; j++) { const [ax, ay] = P[j - 1], dx = P[j][0] - ax, dy = P[j][1] - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0, d = Math.hypot(x - ax - t * dx, y - ay - t * dy); if (d < m) { m = d; at = [ax + t * dx, ay + t * dy]; } } return [m, at]; };
  const near = i => Math.min(hyp2(n.x[e.a[i]] / 2, n.y[e.a[i]] / 2, x, y), hyp2(n.x[e.b[i]] / 2, n.y[e.b[i]] / 2, x, y));
  let at = null; for (let i = 0; i < e.a.length; i++) { if (!car(e.k[i]) || near(i) > 900) continue; const [d, p] = dist(pts(i)), c = d + (e.n[i] ? 0 : 80); if (c < bd) { bd = c; b = i; at = p; } }
  const o = b < 0 ? null : { name: G.names[e.n[b]] || '', at, lines: [] };
  if (o) for (let i = 0; i < e.a.length; i++) if (i === b || (e.n[b] && e.n[i] === e.n[b] && car(e.k[i]) && near(i) < 800)) o.lines.push(pts(i));
  roadIns.set(r, o); return o;
}
// Three facts in place of a sentence: the drive (or where it starts), the parking (or the crossings), and the footing. Each opens what it names.
function facts(r) {
  const f = footFact(r), soft = softStart(r), busy = xFacts(r).busy, cell = (cap_, v, d, w) => `<button ${d}${w ? ' class="w"' : ''}><span>${cap_}</span><b>${esc(v)}</b></button>`;
  return `<div class="fx3"><a href="${gdir(...r.P[0])}" target="_blank" rel="noopener" aria-label="Directions to ${r.spot ? 'the parking' : 'the start'} in Google Maps"><span>${r.spot ? r.mins ? `${r.mins} min drive` : 'Drive' : 'To the start'}</span><b>Google Maps</b></a>${r.spot ? cell(soft === 1 ? 'Parking unsure' : soft ? 'Parking likely' : 'Parking' + (/^\d+ spaces?/.exec(infoAt(r)) || []).map(t => ', ' + t).join(''), soft === 1 ? 'By ' + r.spot : r.spot, 'data-sec="start"', soft) : cell('Crossings', busyCell(r), 'data-sec="cross"', busy)}${mudSay(r) ? cell('Likely muddy', f.bad ? f.t : cap(wetOf(r)), f.bad ? 'data-f="haz"' : 'data-sec="trail"', 1) : f.t ? cell('Watch for', f.t, 'data-f="haz"', f.bad) : cell('Traffic lights', lightCell(r), 'data-sec="cross"')}</div>`;
}
// Satellite close-ups, always first in the photo row: the start, and the roughest stretch or the far end. Photos of a trail are often of the road beside it.
const SAT = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/16/';
function satSpots(r) { const T = r.cum.at(-1), h = worst(r), o = [[r.P[0], r.spot ? 'Parking' : 'Start']]; if (h) o.push([at(r, (h.a + h.b) / 2), h.k === 'rough' ? 'Rough part' : 'On the road']); else if (r.ob) o.push([at(r, T / 2), 'Far end']); return o; }
function satTiles(r) {
  if (!navigator.onLine) return '';
  return satSpots(r).map(([[x, y], t]) => { const [la, lo] = ll(x, y), n = 65536, fx = (lo + 180) / 360 * n, q = la * Math.PI / 180, fy = (1 - Math.asinh(Math.tan(q)) / Math.PI) / 2 * n, tx = Math.floor(fx - .5), ty = Math.floor(fy - .5);
    return `<button class="sat" data-sat="${x.toFixed(0)},${y.toFixed(0)}" data-nm="${esc(t)}" aria-label="Satellite view, ${esc(t.toLowerCase())}">${[0, 1, 2, 3].map(i => `<img alt="" src="${SAT}${ty + (i >> 1)}/${tx + (i & 1)}" style="left:calc(50% + ${((tx + (i & 1) - fx) * 128).toFixed(0)}px);top:calc(50% + ${((ty + (i >> 1) - fy) * 128).toFixed(0)}px)">`).join('')}<i></i><span>${esc(t)}</span></button>`; }).join('');
}
// The close-up itself: a five by five block of aerial tiles with the route drawn over it, scrolled to the spot. Plain images, so it works without the live map.
function openSat(x, y, t) {
  const r = R(), [la, lo] = ll(x, y), n = 65536, K = 320, fxy = (a, b) => [(b + 180) / 360 * n, (1 - Math.asinh(Math.tan(a * Math.PI / 180)) / Math.PI) / 2 * n], [fx, fy] = fxy(la, lo), tx = Math.floor(fx) - 2, ty = Math.floor(fy) - 2, px = (X, Y) => { const [a, b] = fxy(...ll(X, Y)); return [((a - tx) * K).toFixed(1), ((b - ty) * K).toFixed(1)]; }, [cx_, cy_] = px(x, y), W = 5 * K;
  const pts = r ? r.P.map(p => px(...p)).filter(p => p[0] > -K && p[1] > -K && p[0] < W + K && p[1] < W + K).map(p => p.join(',')).join(' ') : '', el = $('#sv');
  el.innerHTML = `<div class="svbar"><b>${esc(t || 'Satellite')}</b><a data-out="1" href="https://www.google.com/maps/@?api=1&map_action=map&center=${la.toFixed(6)},${lo.toFixed(6)}&zoom=19&basemap=satellite" target="_blank" rel="noopener">Google Maps</a><button class="x" aria-label="Close">×</button></div><div class="satv"><div style="width:${W}px;height:${W}px">${Array.from({ length: 25 }, (_, i) => `<img alt="" loading="eager" src="${SAT}${ty + Math.floor(i / 5)}/${tx + i % 5}" style="left:${i % 5 * K}px;top:${Math.floor(i / 5) * K}px;width:${K}px;height:${K}px">`).join('')}<svg width="${W}" height="${W}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="#fff" stroke-width="7" stroke-opacity=".55" stroke-linejoin="round"/><polyline points="${pts}" fill="none" stroke="${HZ}" stroke-width="2.5" stroke-dasharray="10 7" stroke-linejoin="round"/><circle cx="${cx_}" cy="${cy_}" r="16" fill="none" stroke="#fff" stroke-width="4"/><circle cx="${cx_}" cy="${cy_}" r="16" fill="none" stroke="#13201b" stroke-width="1.5"/></svg></div></div><p class="satc">Aerial photo: USGS. The dashed line is the route.</p>`;
  el.hidden = false; el.querySelector('.x').onclick = () => { el.hidden = true; el.innerHTML = ''; }; const v = el.querySelector('.satv'); v.scrollLeft = cx_ - v.clientWidth / 2; v.scrollTop = cy_ - v.clientHeight / 2;
}
view.addEventListener('error', e => { e.target.closest?.('.sat')?.remove(); }, true);
view.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset, r = R(); if (!d || !r) return;
  if (d.sat) { const [x, y] = d.sat.split(',').map(Number); return openSat(x, y, d.nm); }
  if (d.st) return startAt(otherStarts(r)[+d.st], r);
  if (d.f === 'haz') { const h = worst(r) || hazards(r)[0], t = gist(r).t; if (h) { focus(...at(r, (h.a + h.b) / 2), .25); tip(`${h.k === 'rough' ? 'Rough dirt' : h.k === 'road' ? 'On the road, no sidewalk' : 'Steep and rough'}, ${milesAt(h.a, h.b)}${r.ob ? ', and again on the way back' : ''}.`); } else if (t) { focus(t.x, t.y); if (t.light != null) xcard(t); else tip(`Mile ${(t.d / MI).toFixed(1)}: ${t.why}.`); } }
});
// ---- on the map
// Under the route line: the road in, in yellow, and a red edge along each stretch that could hurt.
function startPaint(r) {
  if (screen !== 'detail') return; const rd = roadIn(r);
  if (rd) for (const P of rd.lines) { line(P, 9, '#13201b', .55); line(P, 6, '#f5c84c'); }
  for (const h of hazards(r)) if (h.k !== 'steep') line(slice(r, h.a, h.b), 17, HZ, .85);
}
const pill = (t, a, b, w, fill, ink, edge) => { cx.beginPath(); cx.roundRect(a, b, w, 22, 11); cx.fillStyle = fill; cx.shadowColor = 'rgba(0,0,0,.25)'; cx.shadowBlur = 4; cx.fill(); cx.shadowBlur = 0; if (edge) { cx.lineWidth = 2; cx.strokeStyle = edge; cx.stroke(); } cx.fillStyle = ink; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(t, a + 9, b + 11.5); };
const hitPill = (a, b, w) => { for (let x = a + 11; x < a + w; x += 20) pinHits.push([Math.min(x, a + w - 11), b + 11, 12, null]); };
const freeAt = (a, b, w) => a > 4 && b > 40 && a + w < vw - 62 && b + 22 < vh - 4 && !pinHits.some(h => h[0] + h[2] > a - 4 && h[0] - h[2] < a + w + 4 && h[1] + h[2] > b - 4 && h[1] - h[2] < b + 26);
// The start, named for what it is, then the road's name and a small number at each mile.
function startMarks(r) {
  const [x, y] = r.P[0], X = sx(x), Y = sy(y), soft = softStart(r), t = r.spot ? soft ? 'Start, parking not confirmed' : 'Park and start here' : 'Start', rd = roadIn(r), T = r.cum.at(-1), far = r.ob ? T / 2 : T;
  cx.beginPath(); cx.arc(X, Y, 13, 0, 7); cx.fillStyle = r.spot ? HZ : '#13201b'; cx.fill(); cx.lineWidth = 3; cx.strokeStyle = '#fff'; cx.stroke(); cx.fillStyle = '#fff'; cx.font = '700 14px Barlow,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(r.spot ? 'P' : 'S', X, Y + .5); pinHits.push([X, Y, 14, null]);
  cx.font = '700 12.5px Barlow,sans-serif'; const w = cx.measureText(t).width + 18, a = X + 18 + w > vw - 62 ? X - 18 - w : X + 18; pill(t, a, Y - 11, w, r.spot ? HZ : '#13201b', '#fff'); hitPill(a, Y - 11, w);
  if (rd?.name) { // the road's name, a little way from the start so the two don't sit on each other
    cx.font = '600 12.5px Barlow,sans-serif'; const w2 = cx.measureText(rd.name).width + 18, c = rd.lines.flat().map(p => [Math.abs(hyp2(p[0], p[1], x, y) * scale - 70), p]).filter(z => z[0] < 200).sort((p, q) => p[0] - q[0]).filter((_, i) => i % 3 === 0).slice(0, 14).map(z => z[1]);
    for (const p of c) { const s = [[sx(p[0]) + 8, sy(p[1]) - 26], [sx(p[0]) - w2 - 8, sy(p[1]) + 6], [sx(p[0]) + 8, sy(p[1]) + 6], [sx(p[0]) - w2 - 8, sy(p[1]) - 26], [sx(p[0]) - w2 / 2, sy(p[1]) + 10], [sx(p[0]) - w2 / 2, sy(p[1]) - 32]].find(([a2, b2]) => a2 > 4 && b2 > 8 && freeAt(a2, Math.max(41, b2), w2)); if (!s) continue; pill(rd.name, s[0], s[1], w2, '#f5c84c', '#13201b'); hitPill(s[0], s[1], w2); break; }
  }
  joinMark(r); cx.font = '700 11px Barlow,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  for (let m = 1; m * MI < far - 120; m++) { const [px, py] = at(r, m * MI), A = sx(px), B = sy(py); if (pinHits.some(h => Math.hypot(h[0] - A, h[1] - B) < h[2] + 11)) continue; pinHits.push([A, B, 9, null]); cx.beginPath(); cx.arc(A, B, 9, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = '#13201b'; cx.stroke(); cx.fillStyle = '#13201b'; cx.fillText(String(m), A, B + .5); }
}
// A red-edged note on the longest steep and rough stretch.
function steepMarks(r) {
  cx.font = '700 12.5px Barlow,sans-serif'; const t = 'Steep and rough', w = cx.measureText(t).width + 18;
  for (const h of hazards(r).filter(h => h.k === 'steep').sort((p, q) => (q.b - q.a) - (p.b - p.a)).slice(0, 1)) { const [x, y] = at(r, (h.a + h.b) / 2), s = [[sx(x) + 14, sy(y) - 11], [sx(x) - w - 14, sy(y) - 11], [sx(x) - w / 2, sy(y) - 36], [sx(x) - w / 2, sy(y) + 14]].find(([a, b]) => freeAt(a, b, w)); if (!s) continue; pill(t, s[0], s[1], w, '#fff', '#8a1c14', HZ); hitPill(s[0], s[1], w); }
}
// ---- website only: plan by minutes instead of miles, at the easy pace. S.miles always holds the matching distance, so everything else works as before.
S.by ??= 'mi'; S.time ??= 45;
const LO_MI = 1, HI_MI = 31, LO_MIN = 10; // one mile up to 50K
const byTime = () => S.by === 'min', maxMin = () => Math.min(360, Math.floor(HI_MI * S.pace / 5) * 5), paceOf = () => `${Math.floor(S.pace)}:${String(Math.round(S.pace % 1 * 60)).padStart(2, '0')}`;
function setMin(m) { S.time = Math.max(LO_MIN, Math.min(maxMin(), m)); S.miles = Math.max(LO_MI, Math.min(HI_MI, Math.round(S.time / S.pace * 10) / 10)); S.tp = S.pace; S.tm = S.miles; keep(); }
// The pace or the distance can change elsewhere. A new pace keeps the minutes, a new distance changes them.
function minNow() { if (S.tp !== S.pace || S.tm == null) setMin(S.time); else if (S.tm !== S.miles) { S.time = Math.max(LO_MIN, Math.min(maxMin(), Math.round(S.miles * S.pace / 5) * 5)); S.tm = S.miles; } return S.time; }
const minText = m => m < 60 ? [m, 'min'] : [`${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, 'h'];
function distRow() {
  const t = byTime(), v = t ? minNow() : S.miles, what = t ? 'Minutes' : 'Miles';
  const step = (d, w, c) => `<button class="step" data-d="${d}" aria-label="${t ? 'Five minutes' : 'Half a mile'} ${w}">${c}</button>`;
  const num = `${step(-1, 'less', '−')}<span class="num"><span id="mi">${t ? minText(v)[0] : v}</span><small id="miu">${t ? minText(v)[1] : 'mi'}</small></span>${step(1, 'more', '+')}`, open = rowOpen === 'dist', [a, z] = t ? [LO_MIN, maxMin()] : [LO_MI, HI_MI];
  const unit = `<button class="unit" data-w="unit" aria-label="Plan by ${t ? 'miles' : 'minutes'} instead"><b class="${t ? '' : 'on'}">Miles</b><b class="${t ? 'on' : ''}">Time</b></button>`;
  return `<div class="dist">${rowBtn(t ? 'Time' : 'Distance', '', 'dist', `${what}: ${v}. Slider, and miles or time`)}<span class="stp">${open ? unit : num}</span>${open ? `<div class="dopen"><div class="big">${num}</div><input type="range" id="${t ? 'mins' : 'miles'}" min="${a}" max="${z}" step="${t ? 5 : .5}" value="${v}" style="--v:${(v - a) / (z - a)}" aria-label="${what}"><div class="ends"><span>${t ? a + ' min' : a}</span><span>${t ? minText(z).join(' ') : z + ' mi'}</span></div>${t ? `<div class="atp"><span>Your easy pace</span><button class="step" data-pace="-.25" aria-label="15 seconds faster">−</button><b><span class="pacev">${paceText()}</span><small> a mile</small></b><button class="step" data-pace=".25" aria-label="15 seconds slower">+</button></div>` : ''}</div>` : ''}</div>`;
}
const findWord = () => byTime() ? `Find routes<small>, about ${S.miles.toFixed(1)} mi</small>` : 'Find routes';
function distShow() { const b = view.querySelector('[data-a=find]'); const g = $(byTime() ? '#mins' : '#miles'); $('#mi').textContent = byTime() ? minText(S.time)[0] : S.miles; if ($('#miu')) $('#miu').textContent = byTime() ? minText(S.time)[1] : 'mi'; if (g) fillBar(g); if (b && !busy) b.innerHTML = findWord(); }
function stepDist(d) { // in place, so a fast tap never lands on a button being redrawn
  if (byTime()) setMin(minNow() + d * 5); else { S.miles = Math.max(LO_MI, Math.min(HI_MI, Math.round(S.miles * 2 + d) / 2)); keep(); }
  if (msg) { msg = ''; return plan(); } const g = $(byTime() ? '#mins' : '#miles'); if (g) g.value = byTime() ? S.time : S.miles; distShow();
}
view.addEventListener('input', e => { if (e.target.id === 'mins') { setMin(+e.target.value); distShow(); } });
view.addEventListener('click', e => { if (e.target.closest('button')?.dataset.w !== 'unit') return; if (byTime()) { S.by = 'mi'; S.miles = Math.max(LO_MI, Math.min(HI_MI, Math.round(S.miles * 2) / 2)); keep(); } else { S.by = 'min'; setMin(Math.round(S.miles * S.pace / 5) * 5); } msg = ''; plan(); });
// ---- website only: one-way runs. Pick a kind of finish, or one place, and ride back.
const RIDES = {
"brooklyn": [["Bay Ridge–95th Street",40.61619,-74.03101,"subway"],["Coney Island–Stillwell Avenue",40.57742,-73.98123,"subway"],["Bay 50th Street",40.58868,-73.98373,"subway"],["86th Street",40.59272,-73.97823,"subway"],["West 8th Street–New York Aquarium",40.57613,-73.97594,"subway"],["Ocean Parkway",40.57631,-73.9685,"subway"],["Neptune Avenue",40.58101,-73.97457,"subway"],["Brighton Beach",40.57762,-73.96138,"subway"],["Avenue X",40.58962,-73.97425,"subway"],["Avenue U",40.59606,-73.97336,"subway"],["Sheepshead Bay",40.5869,-73.95415,"subway"],["Neck Road",40.59525,-73.95516,"subway"],["Bay Parkway",40.60191,-73.99377,"subway"],["18th Avenue",40.60785,-74.00172,"subway"],["20th Avenue",40.60458,-73.99825,"subway"],["25th Avenue",40.59769,-73.98679,"subway"],["Avenue U",40.59747,-73.97914,"subway"],["Kings Highway",40.60392,-73.98035,"subway"],["79th Street",40.61342,-74.00063,"subway"],["71st Street",40.61933,-73.99894,"subway"],["18th Avenue",40.62067,-73.99041,"subway"],["Bay Parkway",40.61182,-73.98185,"subway"],["20th Avenue",40.61741,-73.98503,"subway"],["86th Street",40.62281,-74.0283,"subway"],["77th Street",40.62956,-74.02555,"subway"],["Bay Ridge Avenue",40.63477,-74.02343,"subway"],["8th Avenue",40.63506,-74.01172,"subway"],["Fort Hamilton Parkway",40.63139,-74.00535,"subway"],["59th Street",40.64136,-74.01788,"subway"],["53rd Street",40.64507,-74.01403,"subway"],["62nd Street",40.62647,-73.99689,"subway"],["New Utrecht Avenue",40.62484,-73.99635,"subway"],["55th Street",40.63153,-73.99545,"subway"],["50th Street",40.63607,-73.99482,"subway"],["Fort Hamilton Parkway",40.64094,-73.9943,"subway"],["9th Avenue",40.64632,-73.99435,"subway"],["Ditmas Avenue",40.63612,-73.97817,"subway"],["Church Avenue",40.64404,-73.97968,"subway"],["Kings Highway",40.60322,-73.97236,"subway"],["Avenue P",40.60894,-73.97302,"subway"],["Avenue U",40.5993,-73.95593,"subway"],["Kings Highway",40.60867,-73.95773,"subway"],["Avenue N",40.61514,-73.9742,"subway"],["Bay Parkway",40.62101,-73.97531,"subway"],["Avenue M",40.6179,-73.95947,"subway"],["Avenue I",40.62532,-73.97613,"subway"],["18th Avenue",40.62976,-73.97697,"subway"],["Avenue J",40.62504,-73.9608,"subway"],["Newkirk Plaza",40.63497,-73.96278,"subway"],["Avenue H",40.62927,-73.96164,"subway"],["Beverley Road",40.64403,-73.96449,"subway"],["Cortelyou Road",40.64093,-73.96389,"subway"],["Flatbush Avenue–Brooklyn College",40.63287,-73.94764,"subway"],["Newkirk Avenue–Little Haiti",40.63996,-73.94839,"subway"],["Beverly Road",40.64513,-73.94893,"subway"],["45th Street",40.64894,-74.01001,"subway"],["36th Street",40.65514,-74.00355,"subway"],["25th Street",40.6604,-73.99809,"subway"],["15th Street–Prospect Park",40.66037,-73.97949,"subway"],["Prospect Avenue",40.66541,-73.99287,"subway"],["Smith–9th Streets",40.67358,-73.99596,"subway"],["7th Avenue",40.66627,-73.9803,"subway"],["4th Avenue",40.67027,-73.98978,"subway"],["9th Street",40.67085,-73.9883,"subway"],["Carroll Street",40.6803,-73.99505,"subway"],["Bergen Street",40.68615,-73.99086,"subway"],["Union Street",40.67732,-73.98311,"subway"],["Atlantic Avenue–Barclays Center",40.68449,-73.97777,"subway"],["Atlantic Terminal",40.68466,-73.97731,"train"],["Court Street",40.6941,-73.99178,"subway"],["Clark Street",40.69747,-73.99302,"subway"],["High Street",40.6993,-73.99143,"subway"],["Hoyt Street",40.69051,-73.98499,"subway"],["Jay Street–MetroTech",40.69218,-73.98594,"subway"],["Borough Hall",40.69303,-73.98979,"subway"],["Hoyt–Schermerhorn Streets",40.68848,-73.985,"subway"],["DeKalb Avenue",40.69064,-73.98182,"subway"],["Nevins Street",40.68871,-73.98081,"subway"],["Fort Hamilton Parkway",40.65078,-73.97578,"subway"],["Church Avenue",40.65053,-73.96298,"subway"],["Parkside Avenue",40.65529,-73.96149,"subway"],["Prospect Park",40.66161,-73.96225,"subway"],["Grand Army Plaza",40.67492,-73.97082,"subway"],["Eastern Parkway–Brooklyn Museum",40.67193,-73.96425,"subway"],["Sterling Street",40.6631,-73.95087,"subway"],["Franklin Avenue-Medgar Evers College",40.67068,-73.95797,"subway"],["Park Place",40.67482,-73.95765,"subway"],["Botanic Garden",40.67065,-73.95915,"subway"],["Church Avenue",40.6508,-73.94954,"subway"],["Winthrop Street",40.6571,-73.95021,"subway"],["President Street–Medgar Evers College",40.66807,-73.95065,"subway"],["Nostrand Avenue",40.66987,-73.95052,"subway"],["Kingston Avenue",40.66941,-73.94218,"subway"],["Crown Heights–Utica Avenue",40.66882,-73.93111,"subway"],["7th Avenue",40.67705,-73.97237,"subway"],["Bergen Street",40.68081,-73.97509,"subway"],["Lafayette Avenue",40.68631,-73.97443,"subway"],["Fulton Street",40.68712,-73.97537,"subway"],["Clinton–Washington Avenues",40.68328,-73.96585,"subway"],["Franklin Avenue",40.68112,-73.95569,"subway"],["Clinton–Washington Avenues",40.68809,-73.96684,"subway"],["Classon Avenue",40.68887,-73.96007,"subway"],["Bedford–Nostrand Avenues",40.68963,-73.95352,"subway"],["Nostrand Avenue",40.68043,-73.95023,"subway"],["Kingston–Throop Avenues",40.67989,-73.94076,"subway"],["Utica Avenue",40.67935,-73.93084,"subway"],["Myrtle–Willoughby Avenues",40.69457,-73.94905,"subway"],["Flushing Avenue",40.70038,-73.95023,"subway"],["Flushing Avenue",40.70028,-73.94117,"subway"],["Kosciuszko Street",40.69341,-73.92895,"subway"],["Myrtle Avenue",40.697,-73.93528,"subway"],["Central Avenue",40.69795,-73.92664,"subway"],["Canarsie–Rockaway Parkway",40.64646,-73.90198,"subway"],["Saratoga Avenue",40.66147,-73.91627,"subway"],["East 105th Street",40.65122,-73.89909,"subway"],["New Lots Avenue",40.65896,-73.89928,"subway"],["Sutter Avenue–Rutland Road",40.66483,-73.92276,"subway"],["Rockaway Avenue",40.66256,-73.90886,"subway"],["Junius Street",40.66351,-73.90244,"subway"],["Livonia Avenue",40.6637,-73.90049,"subway"],["Sutter Avenue",40.66956,-73.90202,"subway"],["Pennsylvania Avenue",40.66465,-73.89477,"subway"],["Van Siclen Avenue",40.66549,-73.88924,"subway"],["Liberty Avenue",40.6744,-73.89651,"subway"],["Van Siclen Avenue",40.67272,-73.89032,"subway"],["New Lots Avenue",40.6663,-73.88372,"subway"],["Shepherd Avenue",40.67409,-73.88081,"subway"],["Ralph Avenue",40.67888,-73.92167,"subway"],["Halsey Street",40.68634,-73.91654,"subway"],["Rockaway Avenue",40.67827,-73.91078,"subway"],["East New York",40.67588,-73.90328,"train"],["Broadway Junction",40.67919,-73.90335,"subway"],["Atlantic Avenue",40.67557,-73.90299,"subway"],["Alabama Avenue",40.6769,-73.89929,"subway"],["Bushwick Avenue–Aberdeen Street",40.6828,-73.90521,"subway"],["Chauncey Street",40.68293,-73.91053,"subway"],["Gates Avenue",40.68958,-73.9222,"subway"],["Knickerbocker Avenue",40.69875,-73.91898,"subway"],["Myrtle–Wyckoff Avenues",40.6995,-73.91179,"subway"],["Wilson Avenue",40.68854,-73.90428,"subway"],["Halsey Street",40.69559,-73.90404,"subway"],["Cleveland Street",40.67961,-73.88574,"subway"],["Van Siclen Avenue",40.67804,-73.89168,"subway"],["Norwood Avenue",40.6817,-73.87908,"subway"],["Crescent Street",40.68335,-73.87329,"subway"],["Cypress Hills",40.68991,-73.87266,"subway"],["Euclid Avenue",40.67542,-73.87191,"subway"],["Grant Avenue",40.67685,-73.8654,"subway"],["80th Street",40.67938,-73.85898,"subway"],["88th Street",40.67985,-73.8515,"subway"],["75th Street–Elderts Lane",40.69132,-73.86725,"subway"],["85th Street–Forest Parkway",40.69244,-73.85994,"subway"],["Woodhaven Boulevard",40.69389,-73.85165,"subway"],["Rockaway Boulevard",40.68045,-73.84379,"subway"],["104th Street",40.69519,-73.84427,"subway"],["Liberty State Park",40.71032,-74.05597,"light rail"],["Essex Street",40.71286,-74.03595,"light rail"],["Marin Boulevard",40.71446,-74.04327,"light rail"],["Jersey Avenue",40.71505,-74.04847,"light rail"],["Grove Street",40.71926,-74.0421,"subway"],["Harborside Financial Center",40.7195,-74.034,"light rail"],["Exchange Place",40.71602,-74.03411,"light rail"],["Harsimus Cove",40.72252,-74.0372,"light rail"],["Newport",40.72703,-74.03606,"light rail"],["2nd Street",40.74178,-74.04276,"light rail"],["9th Street–Congress Street",40.74873,-74.03866,"light rail"],["Bowling Green",40.70451,-74.01409,"subway"],["South Ferry",40.70171,-74.01315,"subway"],["Rector Street",40.70736,-74.01385,"subway"],["Broad Street",40.70649,-74.01106,"subway"],["Whitehall Street–South Ferry",40.70309,-74.01299,"subway"],["Wall Street",40.70672,-74.00918,"subway"],["WTC Cortlandt",40.71143,-74.01214,"subway"],["World Trade Center",40.7119,-74.01253,"subway"],["Cortlandt Street",40.71067,-74.01103,"subway"],["City Hall",40.71328,-74.00698,"subway"],["Brooklyn Bridge–City Hall",40.71235,-74.00507,"subway"],["Chambers Street",40.71299,-74.00382,"subway"],["Park Place",40.71322,-74.00916,"subway"],["Fulton Street",40.71033,-74.00763,"subway"],["Chambers Street",40.71551,-74.00925,"subway"],["Franklin Street",40.71918,-74.00693,"subway"],["Canal Street",40.72185,-74.0053,"subway"],["Spring Street",40.72554,-74.00401,"subway"],["East Broadway",40.71372,-73.99017,"subway"],["York Street",40.7014,-73.98675,"subway"],["Canal Street",40.71809,-73.99989,"subway"],["Grand Street",40.71816,-73.99378,"subway"],["Bowery",40.72022,-73.99372,"subway"],["Prince Street",40.72433,-73.9977,"subway"],["Spring Street",40.7223,-73.99719,"subway"],["Broadway–Lafayette Street",40.7253,-73.9962,"subway"],["Bleecker Street",40.72595,-73.99468,"subway"],["Essex Street",40.7184,-73.98742,"subway"],["Delancey Street",40.71843,-73.98818,"subway"],["2nd Avenue",40.7234,-73.98994,"subway"],["Hoboken",40.73549,-74.02862,"subway"],["Hoboken Terminal",40.73494,-74.02738,"train"],["Houston Street",40.7286,-74.00531,"subway"],["Christopher Street",40.73299,-74.00691,"subway"],["West 4th Street–Washington Square",40.73164,-74.00099,"subway"],["Christopher Street–Stonewall Station",40.73361,-74.00283,"subway"],["8th Street–New York University",40.73033,-73.99263,"subway"],["Astor Place",40.72985,-73.99139,"subway"],["14th Street",40.74046,-74.002,"subway"],["9th Street",40.73407,-73.99964,"subway"],["14th Street",40.7379,-74.00016,"subway"],["8th Avenue",40.73988,-74.00274,"subway"],["6th Avenue",40.73746,-73.99707,"subway"],["14th Street–Union Square",40.73576,-73.99065,"subway"],["14th Street",40.73805,-73.99634,"subway"],["Union Square",40.7346,-73.99036,"subway"],["3rd Avenue",40.73315,-73.98682,"subway"],["1st Avenue",40.73087,-73.98142,"subway"],["23rd Street-Baruch College",40.74018,-73.98638,"subway"],["18th Street",40.74104,-73.99787,"subway"],["23rd Street",40.74529,-73.99848,"subway"],["23rd Street",40.74288,-73.99282,"subway"],["28th Street",40.74722,-73.99336,"subway"],["New York Penn Station",40.75024,-73.99281,"train"],["34th Street–Penn Station",40.75101,-73.99062,"subway"],["28th Street",40.74331,-73.98408,"subway"],["28th Street",40.74549,-73.98869,"subway"],["23rd Street",40.7413,-73.98934,"subway"],["33rd Street",40.74639,-73.98183,"subway"],["33rd Street",40.74854,-73.9887,"subway"],["34th Street–Herald Square",40.74957,-73.98795,"subway"],["Grand Central",40.75277,-73.97919,"subway"],["Grand Central Terminal",40.75281,-73.97718,"train"],["Hewes Street",40.70686,-73.95335,"subway"],["Marcy Avenue",40.70841,-73.95791,"subway"],["Metropolitan Avenue",40.71302,-73.95142,"subway"],["Bedford Avenue",40.7174,-73.957,"subway"],["Nassau Avenue",40.72464,-73.95128,"subway"],["Broadway",40.70609,-73.95031,"subway"],["Lorimer Street",40.70383,-73.94736,"subway"],["Montrose Avenue",40.70766,-73.93982,"subway"],["Lorimer Street",40.71406,-73.95021,"subway"],["Grand Street",40.71197,-73.94069,"subway"],["Morgan Avenue",40.70622,-73.9327,"subway"],["Graham Avenue",40.71452,-73.94439,"subway"],["Greenpoint Avenue",40.73135,-73.95445,"subway"],["Grand Central–42nd Street",40.75177,-73.97682,"subway"],["Long Island City",40.74151,-73.95698,"train"],["Vernon Boulevard–Jackson Avenue",40.74269,-73.954,"subway"],["Court Square",40.74646,-73.94545,"subway"],["21st Street",40.74407,-73.94972,"subway"],["Hunterspoint Avenue",40.74205,-73.94756,"train"],["Hunters Point Avenue",40.74241,-73.9481,"subway"],["Court Square–23rd Street",40.74781,-73.94574,"subway"],["Queensboro Plaza",40.75061,-73.94026,"subway"],["33rd Street–Rawson Street",40.74462,-73.93123,"subway"],["39th Avenue",40.75269,-73.93294,"subway"],["Queens Plaza",40.7491,-73.93722,"subway"],["36th Street",40.75209,-73.92828,"subway"],["34th Street–Hudson Yards",40.75591,-74.0019,"subway"],["42nd Street–Bryant Park",40.75422,-73.98457,"subway"],["42nd Street–Port Authority Bus Terminal",40.75731,-73.98973,"subway"],["Times Square–42nd Street",40.75474,-73.98673,"subway"],["49th Street",40.7599,-73.98414,"subway"],["Times Square",40.75559,-73.98584,"subway"],["5th Avenue",40.75374,-73.9819,"subway"],["47th–50th Streets–Rockefeller Center",40.75866,-73.98133,"subway"],["51st Street",40.75711,-73.97196,"subway"],["Lexington Avenue–53rd Street",40.75821,-73.9706,"subway"],["Roosevelt Island",40.75914,-73.95326,"subway"],["21st Street–Queensbridge",40.7542,-73.94284,"subway"],["36th Avenue",40.75656,-73.92982,"subway"],["Jefferson Street",40.70669,-73.92307,"subway"],["DeKalb Avenue",40.70387,-73.9185,"subway"],["Seneca Avenue",40.70282,-73.90768,"subway"],["Forest Avenue",40.7044,-73.90307,"subway"],["Fresh Pond Road",40.70622,-73.89593,"subway"],["Middle Village–Metropolitan Avenue",40.71152,-73.88956,"subway"],["40th Street–Lowery Street",40.74384,-73.92443,"subway"],["46th Street–Bliss Street",40.74312,-73.91825,"subway"],["52nd Street–Lincoln Avenue",40.74418,-73.9125,"subway"],["Woodside",40.74616,-73.90329,"train"],["61st Street–Woodside",40.74564,-73.90305,"subway"],["Northern Boulevard",40.75308,-73.90621,"subway"],["Grand Avenue–Newtown",40.73722,-73.87722,"subway"],["69th Street",40.74635,-73.8963,"subway"],["Jackson Heights–Roosevelt Avenue",40.74664,-73.89134,"subway"],["65th Street",40.74944,-73.89779,"subway"],["Elmhurst Avenue",40.74206,-73.88126,"subway"],["82nd Street–Jackson Heights",40.74762,-73.88414,"subway"],["90th Street–Elmhurst Avenue",40.74839,-73.87679,"subway"],["67th Avenue",40.7268,-73.85325,"subway"],["Forest Hills",40.71959,-73.84486,"train"],["Forest Hills–71st Avenue",40.72169,-73.84452,"subway"],["Woodhaven Boulevard",40.73326,-73.8697,"subway"],["63rd Drive–Rego Park",40.73004,-73.86165,"subway"],["Junction Boulevard",40.74917,-73.86948,"subway"],["103rd Street–Corona Plaza",40.74989,-73.86268,"subway"],["111th Street",40.75179,-73.85523,"subway"],["Mets–Willets Point",40.75243,-73.84412,"train"],["Steinway Street",40.75751,-73.92018,"subway"],["46th Street",40.75665,-73.91409,"subway"],["Chambers Street–World Trade Center–Park Place–Cortlandt Street",40.71267,-74.00955,"train"],["Pennsylvania Station",40.75139,-73.99506,"train"],["Grand Central Terminal",40.75521,-73.97546,"train"],["Times Square–42nd Street/Port Authority Bus Terminal",40.75629,-73.98851,"train"],["NYC Ferry - Bay Ridge",40.63991,-74.03816,"ferry"],["65th Street Transfer Bridge",40.64406,-74.03231,"ferry"],["Liberty Island",40.68985,-74.04767,"ferry"],["Ellis Island",40.69895,-74.04046,"ferry"],["Sunset Park Ferry Terminal",40.6463,-74.02648,"ferry"],["Red Hook Dock",40.67394,-74.01794,"ferry"],["IKEA",40.67106,-74.01334,"ferry"],["Yankee Pier",40.68677,-74.0165,"ferry"],["Red Hook / Atlantic Basin",40.68099,-74.01331,"ferry"],["Ilha dos governadores",40.69327,-74.01529,"ferry"],["Whitehall",40.70055,-74.01303,"ferry"],["Battery Maritime Building",40.7008,-74.01161,"ferry"],["Brooklyn Bridge Park Pier 6/Atlantic Avenue",40.69243,-74.00201,"ferry"],["Liberty Harbor Marin Boulevard",40.71127,-74.04343,"ferry"],["Liberty State Park",40.70753,-74.03441,"ferry"],["Liberty Harbor",40.70962,-74.03993,"ferry"],["Warren Street",40.71097,-74.04026,"ferry"],["Paulus Hook Ferry Terminal",40.71382,-74.03212,"ferry"],["Harborside",40.71887,-74.03215,"ferry"],["Battery Park",40.70286,-74.01726,"ferry"],["Pier 11 / Wall St. Terminal",40.70245,-74.0055,"ferry"],["IKEA Express Shuttle",40.70351,-74.00614,"ferry"],["The Oculus",40.71209,-74.00987,"bus"],["Brookfield Place / Battery Park City",40.71516,-74.01807,"ferry"],["DUMBO/Fulton Ferry",40.70373,-73.99584,"ferry"],["BBBus",40.71411,-73.99085,"bus"],["Corlears Hook",40.71015,-73.97923,"ferry"],["D3 Busline",40.71959,-73.99084,"bus"],["Wanda Coach",40.71566,-73.99402,"bus"],["Tiger Bus",40.71506,-73.99204,"bus"],["Lucky Star",40.71635,-73.99548,"bus"],["Hoboken NJ Transit Terminal",40.73504,-74.02656,"ferry"],["Hoboken 14th Street",40.75294,-74.02252,"ferry"],["FlixBus NYC 300 W 31st St.",40.75029,-73.99509,"bus"],["Schaefer Landing/South Williamsburg",40.70876,-73.97026,"ferry"],["North 6th Street/North Williamsburg",40.72093,-73.96489,"ferry"],["Stuyvesant Cove",40.73198,-73.97289,"ferry"],["India Street/Greenpoint",40.73136,-73.96369,"ferry"],["East 34th Street/Midtown",40.74394,-73.97071,"ferry"],["Hunters Point South/Long Island City",40.74185,-73.96135,"ferry"],["Long Island City - Gantry Plaza",40.74843,-73.95772,"ferry"],["Lincoln Harbor",40.75872,-74.02266,"ferry"],["Megabus",40.75607,-74.00289,"bus"],["Staten Island Ferry Whitehall Terminal",40.701,-74.01297,"ferry"],["Gateway Center Terminal",40.65244,-73.87625,"bus"],["Paulus Hook Terminal",40.71365,-74.03278,"ferry"],["Brooklyn Navy Yard Ferry Station",40.70177,-73.97356,"ferry"],["Port Authority Bus Terminal",40.75688,-73.99171,"bus"],["Victor A. Moore Bus Terminal",40.74665,-73.89072,"bus"]],
"kingston": [["Poughkeepsie",41.70704,-73.93802,"train"],["Rhinecliff",41.92126,-73.95134,"train"],["New Paltz Bus Terminal",41.74787,-74.08202,"bus"]],
"tarrytown": [["Hastings-on-Hudson",40.99458,-73.88443,"train"],["Dobbs Ferry",41.01227,-73.87952,"train"],["Ardsley-on-Hudson",41.02701,-73.87668,"train"],["Irvington",41.04025,-73.87299,"train"],["Tarrytown",41.07622,-73.86494,"train"],["Philipse Manor",41.09461,-73.86968,"train"],["Scarborough",41.13854,-73.86662,"train"],["Ossining",41.15751,-73.86916,"train"],["Scarsdale",40.98985,-73.80841,"train"],["Hartsdale",41.01105,-73.79557,"train"],["White Plains",41.03331,-73.77521,"train"],["North White Plains",41.05127,-73.77248,"train"],["Valhalla",41.07388,-73.77438,"train"],["Mount Pleasant",41.09537,-73.7937,"train"],["Hawthorne",41.10905,-73.79608,"train"],["Pleasantville",41.13425,-73.79221,"train"],["Chappaqua",41.15809,-73.77489,"train"],["Beekman Avenue",41.08545,-73.85893,"bus"]]
}, FINS = [['station', 'Station', 'a station'], ['cafe', 'Café', 'a café'], ['trail', 'Trail lot', 'trail parking'], ['spot', 'My pick', '']];
S.way ??= 'loop'; S.fk ??= 'station'; S.fspot ??= null;
let finPick = false, finBox = []; // finBox: room the finish label takes, so other labels stay off it
 const oneWay = () => S.way === 'one';
const finRow = () => pickRow('Finish', oneWay() ? (S.fk === 'spot' ? S.fspot ? esc(S.fspot.n) : 'Pick a place' : cap(FINS.find(f => f[0] === S.fk)[2])) : 'Back at start', 'fin', 'Where to finish', [['loop', 'Back at start', !oneWay()], ...FINS.map(([k, , n]) => [k, k === 'spot' ? S.fspot ? `${S.fspot.n} (pick again)` : 'A place I pick' : cap(n), oneWay() && S.fk === k])]);
view.addEventListener('change', e => { if (e.target.id !== 'fin') return; const k = e.target.value; S.way = k === 'loop' ? 'loop' : 'one'; if (k !== 'loop') S.fk = k; keep(); msg = ''; plan(); draw(); if (k === 'spot') pickFin(); });
function pickFin() { setMode('place'); finPick = true; tip('Tap the map or search for where to finish.', 'Cancel', () => setMode(''), true); $('#q').placeholder = 'Finish: any address or place'; }
function setFin(x, y, n) { const [la, lo] = ll(x, y); S.fspot = { la, lo, n: n || 'the spot you tapped' }; S.fk = 'spot'; S.way = 'one'; keep(); setMode(''); if (screen !== 'plan') go('plan'); else render(); draw(); }
// Stations come with the map. For a map made before that, one small search finds them, and they're kept on the phone.
async function ridesHere() {
  if (M.stations) return M.stations; if (RIDES[S.region]) return M.stations = RIDES[S.region]; const id = S.region, m = M, kept = LS.get('rides', {}); if (kept[id]) return m.stations = kept[id];
  const g = maps.find(z => z.id === id), [la, lo] = g ? g.at : ll(...S.start), d = (g?.half || 6000) / 111132, e = d / Math.cos(la * Math.PI / 180);
  const L = await new Promise((ok, no) => { const w = new Worker('builder-d85a5144.js'), end = f => { clearTimeout(t); w.terminate(); f(); }, t = setTimeout(() => end(() => no(new Error('slow'))), 45000); w.onerror = () => end(() => no(new Error('broke'))); w.onmessage = ({ data: q }) => end(() => q.err ? no(new Error(q.err)) : ok(q.r)); w.postMessage({ stations: [la - d, lo - e, la + d, lo + e] }); });
  for (const k of Object.keys(kept)) if (!REG[k]) delete kept[k]; kept[id] = L; LS.set('rides', kept); return m.stations = L;
}
async function finEnds() {
  if (S.fk === 'spot') return [{ n: S.fspot.n, k: 'spot', p: toXY(S.fspot.la, S.fspot.lo) }];
  if (S.fk === 'cafe') return M.places.filter(p => p[0] === 2).map(p => ({ n: p[1] || 'Café', k: 'cafe', p: [p[2], p[3]] }));
  if (S.fk === 'trail') return (M.trails || []).flatMap(t => t.starts.map(z => ({ n: t.n, k: 'trail', p: [z[1], z[2]] })));
  const L = await ridesHere(), rail = L.filter(z => z[3] !== 'bus' && z[3] !== 'ferry'); // where there are plenty of trains, leave out coach stops and boats
  return (rail.length > 4 ? rail : L).map(([n, la, lo, k]) => ({ n, k, p: toXY(la, lo) }));
}
async function oneLoops() {
  if (S.fk === 'spot' && !S.fspot) return pickFin(); if (!await enough()) return;
  busy = true; msg = ''; lost = []; render(); litSaid = litTag(); const tok = ++hintTok, o = prefs(), say = t => { const b = view.querySelector('.go'); if (b && busy) b.textContent = t; }; hint = []; o.places = undefined;
  const fail = t => { busy = false; msg = t; go('plan'); }, kind = FINS.find(f => f[0] === S.fk); let ends;
  try { if (S.fk === 'station' && !M.stations && !RIDES[S.region]) say('Looking up stations…'); ends = await finEnds(); } catch { return tok === hintTok && fail(navigator.onLine ? 'The free map server is busy, so stations didn’t load. Try again in a minute, or pick another finish.' : 'Finding stations here needs a signal the first time.'); }
  if (tok !== hintTok) return; if (!ends.length) return fail({ station: 'No stations on this map. Try a café or pick a place.', cafe: 'No cafés recorded on this map. Try another finish.', trail: 'No trail parking recorded on this map. Try another finish.' }[S.fk]);
  try {
    const r = await ask('oneway', { o: { ...o, ends, fixed: S.fk === 'spot' } }, p => say(`Comparing routes… ${Math.round(p * 100)}%`)); busy = false; if (tok !== hintTok) return; if (r.error) return fail(r.error);
    routes = r.routes.map(q => take(q, q)); mixRan([]); sel = 0; undo = []; searched = `${r.need ? `The shortest good way there is ${r.need.toFixed(1)} mi, so these are longer than you asked.` : ''}`; go('results');
    if (r.risky) tip('No clean route there. This one uses roads without sidewalks, so check the flags.', 'OK', () => tip(''), true); requestAnimationFrame(() => fitAll());
  } catch { fail('Something broke while comparing routes. Try again.'); }
}
// ---- on a route
const finName = f => f.k === 'spot' || f.k === 'cafe' || f.k === 'trail' ? f.n : /(station|terminal|landing|pier|ferry)/i.test(f.n) ? f.n : `${f.n} ${f.k === 'bus' ? 'bus station' : f.k === 'ferry' ? 'ferry' : 'station'}`;
const finLabel = r => !r.fin ? '' : r.fin.k === 'spot' && routes.length > 1 && r.top?.[0] ? `Via ${r.top[0].replace(/^The /, '')}` : `${r.fin.rev ? 'From' : 'To'} ${finName(r.fin)}`;
const shapeOf = r => r.fin || Math.hypot(r.P[0][0] - r.P.at(-1)[0], r.P[0][1] - r.P.at(-1)[1]) > 200 ? 'one way' : r.ob ? 'out and back' : r.laps > 1 ? `in ${r.laps} laps` : 'loop';
// The ride home, or out first when the route has been reversed. Google Maps has the times, so none are shown here.
function rideRow(r) {
  if (!r.fin) return ''; const p = q => ll(...q).map(v => v.toFixed(6)).join(','), a = r.P.at(-1), b = r.P[0], out = r.fin.rev;
  return `<p class="park ride"><b>⇄</b><a href="https://www.google.com/maps/dir/?${esc(new URLSearchParams({ api: 1, origin: p(a), destination: p(b), travelmode: 'transit' }))}" target="_blank" rel="noopener">${out ? 'Ride out first to' : 'Ride back from'} ${esc(finName(r.fin))}</a></p>`;
}
// Finish flags on the map: the name for the route you're looking at, a small flag for the others.
function finMarks(C) {
  if (screen === 'plan') { if (oneWay() && S.fk === 'spot' && S.fspot) dot(...toXY(S.fspot.la, S.fspot.lo), 10, C.red, C.bg, 'F'); return; }
  finBox = []; const L = screen === 'results' ? routes : screen === 'detail' ? [R()] : [];
  for (const r of [...L.filter(q => q !== R()), R()]) {
    if (!r || !L.includes(r)) continue; const a = r.P[0], b = r.P.at(-1); if (!r.fin && Math.hypot(a[0] - b[0], a[1] - b[1]) < 60) continue; const on = r === R(); dot(b[0], b[1], on ? 10 : 7, on ? C.red : C.bg, on ? C.bg : C.red, on ? 'F' : ''); if (!on || !r.fin) continue;
    const t = r.fin.rev ? 'Finish' : r.fin.n.length > 24 ? r.fin.n.slice(0, 23).trim() + '…' : r.fin.n; cx.font = '700 12.5px Barlow,sans-serif'; const w = cx.measureText(t).width + 14, X = sx(b[0]), Y = sy(b[1]), l = X + 15 + w > vw - 8 ? X - 15 - w : X + 15; cx.beginPath(); cx.roundRect(l, Y - 11, w, 22, 11); cx.fillStyle = C.red; cx.fill(); cx.fillStyle = C.bg; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(t, l + 7, Y + .5); for (let q = 0; q <= w; q += 14) finBox.push([l + q, Y, 11, null]); finBox.push([X, Y, 10, null]);
  }
}
view.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
});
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
  if (routeAvoided(r)) return 'You avoid ' + routeAvoided(r); if (rv?.[2] === 'bad') return 'You didn’t like it'; if (shutDark(r)) return 'Closes at sunset'; if (snowOf(r)) return snowDeep(r) ? snowOf(r) : 'Icy patches likely'; if (mudSay(r)) return routeMud(r) > .5 * r.cum.at(-1) ? 'Likely muddy' : 'Muddy in places'; if (saidCost(routeSaid(r), wetOf(r)) > .1) return 'You didn’t like it'; if (road > 25) return mi(road) + ' in the street'; if (X) return cap(X);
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
// screen and every visit. What was asked for, the shape of the run, darkness and mud move the order of the list, not this.
// Points lost, each with its reason. Paved path and firm gravel lose nothing.
function foot2(r) {
  if (typeof footOf !== 'function' || typeof G === 'undefined' || !G || !r.E) return []; let N = []; try { N = pathsOf(r).names; } catch { return []; } if (!N.length) return [];
  const mid = ll(...r.P[r.P.length >> 1]), sh = Math.min(1, pathsOf(r).share) / N.length; return N.flatMap(n => (footOf(n, ...mid) || []).map(([pts, w]) => [pts * sh, `${w} on ${n}`]));
}
function placeParts(r) {
  if (!r?.under || !r.P) return null; const T = (r.cum ||= cumul(r.P)).at(-1) || 1, sh = i => und(r, i) / T, f = xFacts(r), calm = (r.quiet > .8 ? .8 : 1) * (1 + (r.busy || 0) * 1.5), m = l => (l * T / 1609.34).toFixed(1) + ' mi';
  return [[sh(4) * 7 * calm, `${m(sh(4))} in the street`], [sh(5) * 4.5 * calm, `${m(sh(5))} of street with no sidewalk data`], [sh(1) * 3 * calm, `${m(sh(1))} on sidewalk beside traffic`], [sh(3) * 1, `${m(sh(3))} of dirt or rough ground`], [sh(6) * 1, `${m(sh(6))} of path with no surface data`], [(r.loud || 0) * 2, 'noise from a highway'], [(g => g >= 320 ? 6 : g >= 200 ? 4 : g >= 120 ? 2 : 0)(r.climb / r.miles), 'steep climbing, expect to walk parts'],
    ...foot2(r),
    [Math.min(5, f.lightTimes / r.miles * 1.5), f.lightTimes === 1 ? '1 stop at a traffic light' : `${f.lightTimes} stops at traffic lights`], [Math.min(5, f.busyTimes / r.miles * 3), f.busyTimes === 1 ? '1 busy crossing with no light' : `${f.busyTimes} busy crossings with no light`]].filter(z => z[0] > 0).sort((x, y) => y[0] - x[0]);
}
const qual = r => { if (r.placeE === r.E && r.placeQ != null) return r.placeQ; const P = placeParts(r); if (!P) return null; r.placeE = r.E; return r.placeQ = Math.min(9, P.reduce((a, z) => a + z[0], 0)); }, tenOf = q => Math.max(1, Math.min(10, Math.round(10 - q)));
const ten = r => { const q = qual(r); return q == null ? null : tenOf(q); }, tenWord = n => n >= 9 ? 'Great' : n >= 7 ? 'Good' : n >= 5 ? 'OK' : 'Poor';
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
  return L.length ? `Marked down for ${L.join(' and ')}` : ten(r) >= 9 ? 'Loses almost nothing' : '';
}
// ---- the facts on each row of the list: ground in miles, hills as feet a mile and the steepest grade, stops and the longest run between them
const GROUND1 = ['paved path', 'sidewalk', 'gravel', 'dirt', 'in the street', 'street, sidewalk unknown', 'path, surface unknown'];
const groundSay = r => surfaces(r).filter(z => z[1] >= 160).slice(0, 3).map(([i, l]) => `${(l / 1609.34).toFixed(1)} mi ${surfWord(r, i).toLowerCase()}`).join(', ');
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
  return `<div class="s10x"><p><b>${tenSay(r)}.</b> One scale for every place, worked out from the map: the ground, the cars beside you, and what stops you. ${n >= 9 ? 'Mostly car-free, with almost nothing to stop for.' : n >= 7 ? 'A good run with a few things against it.' : n >= 5 ? 'Runnable, with clear drawbacks.' : 'The map shows little here that is good to run on.'}</p>${L.length ? `<p class="dim">Where it lost points</p><ul>${L.map(z => `<li><span>${z[0]}</span><b>−${z[1].toFixed(1)}</b></li>`).join('')}</ul>` : ''}<p class="dim">The score is the same every time you look. Being out and back, off the distance you asked for, a drive, darkness and mud move a route down the list but don’t change its score.</p></div>`;
}
function shortTable() {
  const weak = weakOf(), open = weak.length && !weakShut().length, drv = routes.some(r => r.mins);
  const row = i => { const r = routes[i], w = watchFor(r), rv = ranTag(r), nm = shortName(r, i), low = weak.includes(i), n = ten(r), why = whyRank(i), down = downSay(r, i);
    return `<tbody class="${i === sel ? 'on' : ''}${low ? ' low' : ''}"><tr><td data-r="${i}"><div class="rh"><button class="cn" data-ro="${i}" aria-label="Open route ${i + 1}, ${esc(nm)}${n ? ', ' + tenSay(r) : ''}${PICK[r.pick] ? ', recommended by runners' : ''}${w ? ', ' + esc(w) : ''}"><i style="border-color:${i === sel ? 'var(--ink)' : lineCol(i)}">${i + 1}</i><span><b>${esc(nm)}</b>${recIcon(r)}${litBadge(r)}${rv?.[2] === 'ok' ? `<small class="ok">${rv[1]}</small>` : ''}</span></button><span class="rm"><b>${byTime() ? dur(r.miles * S.pace) : r.miles.toFixed(1) + ' mi'}</b>${missTag(r)}${n ? `<button class="s10 t${tenWord(n)}" data-s10="${i}" aria-expanded="${tenOpen === i}" aria-label="${tenSay(r)}. What goes into the score">${tenSay(r)}</button>` : ''}</span></div>
${down ? `<p class="rld">${ten(r) > Math.min(...routes.slice(0, i).map(q => ten(q) ?? 10)) ? 'Scores higher, ranked lower' : 'Ranked lower'}: ${esc(down)}.</p>` : ''}${w && !(busySay(r) && w === cap(busySay(r))) ? `<p class="rls"><span class="rlw">${esc(w)}.</span></p>` : ''}${i === sel || tenOpen === i ? `<dl class="rlf"><dt>Ground</dt><dd>${groundSay(r)}</dd><dt>Hills</dt><dd>${hillsSay(r)}</dd><dt>Stops</dt><dd>${stopsSay(r)}</dd>${byTime() ? `<dt>Miles</dt><dd>${r.miles.toFixed(1)}</dd>` : ''}${drv ? `<dt>Drive</dt><dd>${r.mins ? `${r.mins} min${waySpot(i)}` : 'None, on foot'}</dd>` : ''}</dl>${why ? `<p class="rly lo">${esc(why)}.</p>` : ''}` : `<p class="rlb">${esc(briefSay(r))}${drv && r.mins ? ` · ${r.mins} min drive${waySpot(i)}` : ''}</p>`}${tenOpen === i ? tenWhy(r) : ''}${bar(r)}</td></tr></tbody>`; };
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
const cmpRows = () => [['Score', r => tenSay(r) || '–'], ...(byTime() ? [['Run time', r => dur(r.miles * S.pace)]] : []), ['Miles', r => r.miles.toFixed(1) + (missOf(r) ? `<br><small class="miss">${missOf(r)}</small>` : '')], ['Climb', r => Math.round(r.climb) + ' ft'], ['Car-free path', r => miSay(wayLen(r, 0))], ['Mostly on', r => { const [i, l] = surfaces(r)[0] || [6, 0]; return `${surfWord(r, i)}, ${pc(l / r.cum.at(-1))}`; }], ['Traffic lights', lightCell], ['Busy crossings', busyCell], ...(routes.some(r => r.mins) ? [['Drive', r => r.mins ? r.mins + ' min' : 'On foot']] : [])];
// ---- website only: names that say where a route goes and what shape it is, and never the same name twice in one list.
// What the route runs through, longest first: parks, then named trails outside them, then neighborhoods.
function areasOf(r) {
  const A = {}, q = G.edges.q, f = G.edges.f, nm = G.edges.n, big = (M.parkNames || []).filter(p => !p[4] && p[3] > 40000 && !/Cemetery|Golf|Estuarine/.test(p[0])).map(p => ({ n: p[0], x: p[1], y: p[2], r: Math.sqrt(p[3] / Math.PI) })), add = (n, l, k, p) => { const a = A[n] ||= { n, l: 0, k, far: p }; a.l += l; };
  r.E.forEach((e, i) => { const l = r.cum[r.at[i + 1]] - r.cum[r.at[i]], p = r.P[(r.at[i] + r.at[i + 1]) >> 1], t = f[e] >> 12 & 1 ? (G.names[nm[e]] || '').replace(/^The /, '') : ''; let b = null, bd = 1.45;
    if (q[e] / 40 >= 4) for (const z of big) { const d = Math.hypot(z.x - p[0], z.y - p[1]) / z.r; if (d < bd) { bd = d; b = z; } }
    if (b && !/Trail|Aqueduct|Greenway|Path$|Boardwalk/.test(t)) add(b.n, l, 'park', p); else if (t) add(t, l, 'trail', p); else add(homeTown(...p), l, 'town', p); });
  return Object.values(A).sort((a, b) => b.l - a.l);
}
function routeName(r) {
  const T = r.cum.at(-1), A = areasOf(r), L = A.filter(a => a.k !== 'town'), s = r.P[0], F = r.P.reduce((b, p) => Math.hypot(p[0] - s[0], p[1] - s[1]) > Math.hypot(b[0] - s[0], b[1] - s[1]) ? p : b, s), far = homeTown(...F), home = homeTown(...s);
  const main = L[0]?.l > T * .22 ? L[0] : null, has = n => n === home || main && (main.n.includes(n) || n.includes(main.n)), clip = n => n.replace(/ State Park| County Park/, ' Park');
  if (!main) { const on = r.top[0], w = A[0]?.n; return r.ob ? `${on || w || 'Route'} out and back` : far !== home ? `${home} to ${far} loop` : on ? `${far} loop by ${on}` : `${far} loop`; }
  if (main.l > T * .7) return `${clip(main.n)} ${r.ob ? 'out and back' : 'loop'}`;
  const two = L.find(a => a !== main && a.l > T * .12), also = two ? two.n : A.find(a => a.k === 'town' && a.n === far && a.l > T * .08 && !has(a.n))?.n || A.find(a => a.k === 'town' && a.l > T * .12 && !has(a.n))?.n;
  // the title has room for one line, so the second place goes first, then the shape
  const one = clip(main.n), both = also && `${one} and ${clip(also)}`, fits = n => n && n.length <= 36;
  // a name must not claim the whole run for a park or trail that holds little more than half of it
  const rest = A.reduce((t, a) => t + (a.k === 'town' ? a.l : 0), 0) > T * .3 && `${one} and streets`; if (!r.ob) return fits(both) ? both : rest || `${one} loop`;
  return fits(both && both + ', out and back') ? both + ', out and back' : both && both.length <= 40 ? both : rest || `${one} out and back`;
}
const ownName = r => finLabel(r) || r.lapName || r.trailOf || PICK[r.pick] && PICK[r.pick].n + (PICK[r.pick].kind === 'laps' && r.laps > 1 ? `, ${r.laps} laps` : ''), nameOf = r => ownName(r) || (r.nick ||= routeName(r));
// Two routes with one name: say which street or trail only this one uses, or else which way it heads.
function label(r, i) {
  const n = nameOf(r), twins = ownName(r) ? [] : routes.filter(q => q !== r && nameOf(q) === n); if (!twins.length || !routes.includes(r)) return n;
  const only = r.top.find(t => !n.includes(t.replace(/^The /, '')) && !twins.some(q => q.top.includes(t))); if (only) return `${n} by ${only}`;
  const way = q => { let x = 0, y = 0; for (const p of q.P) { x += p[0] - q.P[0][0]; y += p[1] - q.P[0][1]; } return ['east', 'north', 'west', 'south'][Math.round(Math.atan2(y, x) / Math.PI * 2 + 4) % 4]; }, w = way(r);
  return twins.every(q => way(q) !== w) ? `${n}, ${w} side` : `${n}, ${r.miles.toFixed(1)} mi${twins.some(q => q.miles.toFixed(1) === r.miles.toFixed(1)) ? ` (${i + 1})` : ''}`;
}
// The same trail listed twice, once driven to and once run to from the start: the title says which is which.
// Only for titles on screen, so the name saved or sent to the watch stays plain.
const trailBase = r => nameOf(r).replace(/^The /, '').replace(/,? (out and back|((upper|lower|east|west) )?loop|\d+ (outside )?laps?)\b.*$/, '');
function wayTag(r) {
  if (!routes.includes(r)) return ''; const a = trailBase(r), same = (p, q) => p === q || p.startsWith(q + ' to ');
  return routes.some(q => !q.mins !== !r.mins && (same(a, trailBase(q)) || same(trailBase(q), a))) ? r.mins ? ' (drive)' : ' (run)' : '';
}
// Why a route that runners recommend still scores low here.
function lowWhy(r) {
  if (!PICK[r.pick] || (match(r) ?? 99) >= 50) return ''; const s = stopsPer(r), t = r.turns.length / r.miles, up = r.climb / r.miles;
  return [[s / 2.5, `${Math.round(s)} stops a mile`], [r.loud / .3, pc(r.loud) + ' beside a highway'], [t / 3.5, `${Math.round(t)} turns a mile`], [up / 90, 'Hilly'], [r.dirt / .4, 'Rough footing'], [(r.mins || 0) / 20, `${r.mins} min drive`], [.4, r.ob ? 'Same way back' : 'Mostly on streets']].sort((a, b) => b[0] - a[0])[0][1];
}
// ---- website only: spoken directions. Google Maps picks its own way between stops, so the stops are
// placed where its shortest walk would leave the planned route. Its links take at most nine.
const nets = new WeakMap();
function net(g) { // streets by corner, built once per map
  if (nets.has(g)) return nets.get(g); const { a, b } = g.edges, N = g.nodes.x.length, off = new Int32Array(N + 1);
  for (let i = 0; i < a.length; i++) { off[a[i] + 1]++; off[b[i] + 1]++; } for (let i = 0; i < N; i++) off[i + 1] += off[i];
  const p = off.slice(), adj = new Int32Array(2 * a.length); for (let i = 0; i < a.length; i++) { adj[p[a[i]]++] = i; adj[p[b[i]]++] = i; }
  const o = { off, adj }; nets.set(g, o); return o;
}
// Shortest walk from s to t as a list of corners. Streets on the route count slightly longer, so a tie goes against us.
function walk(g, s, t, on) {
  const { off, adj } = net(g), { a, b, l } = g.edges, X = g.nodes.x, Y = g.nodes.y, far = v => Math.hypot(X[v] - X[t], Y[v] - Y[t]) / 2, D = new Map([[s, 0]]), from = new Map(), done = new Set(), H = [[far(s), s]];
  const push = z => { let i = H.push(z) - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= z[0]) break; H[i] = H[p]; i = p; } H[i] = z; };
  const pop = () => { const top = H[0], z = H.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= z[0]) break; H[i] = H[c]; i = c; } H[i] = z; } return top; };
  while (H.length) {
    const v = pop()[1]; if (done.has(v)) continue; done.add(v); if (v === t) break;
    for (let j = off[v]; j < off[v + 1]; j++) { const e = adj[j], u = a[e] === v ? b[e] : a[e], d = D.get(v) + l[e] * (on.has(e) ? 1.03 : 1); if (d < (D.get(u) ?? Infinity)) { D.set(u, d); from.set(u, v); push([d + far(u), u]); } }
  }
  const o = [t]; while (o.at(-1) !== s && from.has(o.at(-1))) o.push(from.get(o.at(-1))); return o.reverse();
}
function stopsFor(g, E, s, max = 9) {
  const X = g.nodes.x, Y = g.nodes.y, V = [s], on = new Set(E); for (const e of E) V.push(g.edges.a[e] === V.at(-1) ? g.edges.b[e] : g.edges.a[e]);
  const gap = (v, W) => { let m = Infinity; for (let i = 0; i < W.length; i++) { const x = X[v] / 2, y = Y[v] / 2, p = W[i], q = W[Math.min(i + 1, W.length - 1)], ax = X[p] / 2, ay = Y[p] / 2, dx = X[q] / 2 - ax, dy = Y[q] / 2 - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0; m = Math.min(m, Math.hypot(x - ax - t * dx, y - ay - t * dy)); } return m; };
  const len = [0]; for (const e of E) len.push(len.at(-1) + g.edges.l[e]);
  const leg = (i, j) => { const W = walk(g, V[i], V[j], on), o = { i, j, k: -1, d: 0, off: 0 }; let was = 0; for (let k = i + 1; k <= j; k++) { const d = k < j ? gap(V[k], W) : 0; if (d > o.d) { o.d = d; o.k = k; } if (d > 40 || was > 40) o.off += len[k] - len[k - 1]; was = d; } return o; };
  let L = [leg(0, V.length - 1)];
  // Out-and-backs hide the way back under the way out, so the far end is always a stop.
  if (V[0] === V.at(-1) && V.length > 3) { let k = 1; for (let q = 1; q < V.length; q++) if (Math.hypot(X[V[q]] - X[s], Y[V[q]] - Y[s]) > Math.hypot(X[V[k]] - X[s], Y[V[k]] - Y[s])) k = q; L = [leg(0, k), leg(k, V.length - 1)]; }
  while (L.length <= max) { const w = L.reduce((a, b) => b.d > a.d ? b : a); if (w.d < 40 || w.k < 0) break; L.splice(L.indexOf(w), 1, leg(w.i, w.k), leg(w.k, w.j)); }
  return { stops: L.slice(1).map(z => V[z.i]), kept: 1 - L.reduce((a, z) => a + z.off, 0) / (len.at(-1) || 1) };
}
// A long or winding route gets split, so each part has enough stops to stay on course.
function partsFor(g, E, s) {
  const len = [0], V = [s]; for (const e of E) { len.push(len.at(-1) + g.edges.l[e]); V.push(g.edges.a[e] === V.at(-1) ? g.edges.b[e] : g.edges.a[e]); }
  let best; for (let n = 1; n <= 4; n++) { const cut = [0]; for (let k = 1; k < n; k++) cut.push(len.findIndex(d => d >= len.at(-1) * k / n)); cut.push(E.length); if (cut.some((c, i) => i && c <= cut[i - 1])) break;
    const P = cut.slice(1).map((c, i) => ({ from: V[cut[i]], to: V[c], a: len[cut[i]], b: len[c], ...stopsFor(g, E.slice(cut[i], c), V[cut[i]]) })), kept = P.reduce((q, z) => q + z.kept * (z.b - z.a), 0) / len.at(-1);
    if (!best || kept > best.kept + .03) best = { P, kept }; if (kept >= .95) break; }
  return best;
}
function spoken(r) {
  if (!r.gm) { const p = v => ll(G.nodes.x[v] / 2, G.nodes.y[v] / 2).map(z => z.toFixed(6)).join(','), { P, kept } = partsFor(G, r.E, r.s); r.gm = { kept, L: P.map(z => ({ a: z.a, b: z.b, u: 'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: 1, origin: p(z.from), destination: p(z.to), ...(z.stops.length ? { waypoints: z.stops.map(p).join('|') } : {}), travelmode: 'walking', dir_action: 'navigate' }) })) }; }
  return r.gm;
}
function spokenRow(r) {
  const { L, kept } = spoken(r), a = (z, t) => `<a href="${esc(z.u)}" target="_blank" rel="noopener">${t}</a>`;
  return `<p id="spoken">${L.length === 1 ? a(L[0], 'Follow it in Google Maps') : `Follow it in Google Maps: ${L.map(z => a(z, `mile ${(z.a / MI).toFixed(1)} to ${(z.b / MI).toFixed(1)}`)).join(' ')}`}${r.trail > .5 || kept < .9 ? '<br><span class="dim">Google may leave this route in places. The watch file follows it exactly.</span>' : ''}</p>`;
}
// ---- website only: a drive limit means "up to", so routes on foot and trails to drive to compete.
// Beyond the map on the phone, a light search finds long trails; the full map is fetched only for the one you pick.
const driveMin = km => { const road = km * 1.3 / 1.609; return Math.round(3 + 60 * road / Math.min(45, 26 + .7 * road)); }; // estimate, no traffic
const driveKm = min => { let k = 1; while (k < 35 && driveMin(k + 1) <= min) k++; return k; };
const kind = t => [groundOf(t) || 'surface not confirmed', t.w ? `${t.w[0] === t.w[1] ? t.w[0] : t.w.join(' to ')} ft wide` : '', t.lit != null ? t.lit > .8 ? 'lit' : t.lit < .2 ? 'no lights' : 'partly lit' : '', t.rough ? 'rough in places' : ''].filter(Boolean).join(', ');
const DRIVES = [0, 10, 15, 20, 30, 45], COST = .008; // what a minute of driving costs in the ranking: about 4 match points per 10 minutes
const driveRow = () => `<div class="drv">${rowBtn(rowOpen === 'drv' ? 'Drive up to <small>(minutes)</small>' : 'Drive up to', rowOpen === 'drv' ? '' : S.drive ? `${S.mins} min` : 'No drive', 'drv', S.drive ? `Drive up to ${S.mins} minutes` : 'Drive up to: no drive')}${rowOpen === 'drv' ? `<div class="seg" role="group" aria-label="Most you’d drive, in minutes">${DRIVES.map(q => `<button data-dr="${q}" aria-pressed="${q ? !!S.drive && S.mins === q : !S.drive}">${q || 'None'}</button>`).join('')}</div>` : ''}</div>`;
const trailKey = n => (n || '').toLowerCase().replace(/^the /, '').replace(/ \(.*\)$/, '').replace(/[-–]/g, ' ');
let far = { key: '', L: null, err: '' };
function farFind() { // trails past the edge of this map
  const [la, lo] = ll(...S.start), c = [Math.round(la * 20) / 20, Math.round(lo * 20) / 20], key = c + '|' + S.mins; if (far.key === key && !far.err) return;
  const f = far = { key, L: null, err: '' }, w = new Worker('builder-d85a5144.js'), done = () => { w.terminate(); if (far !== f || !(screen === 'far' || screen === 'results' && S.drive)) return; const y = $('#sheet').scrollTop; render(); $('#sheet').scrollTop = y; };
  w.onerror = () => { f.err = 'The search for farther trails broke.'; done(); }; w.onmessage = ({ data: m }) => { if (m.err) f.err = navigator.onLine ? 'The free map server is busy, so farther trails aren’t shown.' : 'Finding farther trails needs a signal.'; else { f.L = m.r.map(tidyTrail); rainGet(f.L.map(t => [t.la, t.lo])).then(ok => ok && done()); if (S.start) crowdGet(...ll(...S.start)).then(ok => ok && done()); } done(); };
  w.postMessage({ center: c, wide: driveKm(S.mins) + 3 });
}
// A guess at the match before the trail is mapped. Trails long enough for the run scored 84 to 96 in the hand-built towns, short ones much less.
const guess = t => Math.round(45 + 43 * Math.min(1, 2 * t.mi / S.miles) - ({ dirt: 12, grass: 20, unpaved: 12 }[t.s?.[0]] ?? (t.s?.length ? 0 : 12)) - (trailMud(t)?.all ? 28 : 0) - 55 * saidCost(trailSaid(t), trailWet(t)) - (t.rough ? 6 : 0) - t.m * COST * 55);
function farList() {
  const [la, lo] = ll(...S.start), k = Math.cos(la * Math.PI / 180), have = new Set(routes.filter(r => r.mins).map(r => trailKey(r.trailOf)));
  return (far.L || []).map((t, i) => ({ ...t, i, m: driveMin(Math.hypot(t.la - la, (t.lo - lo) * k) * 111.1) })).filter(t => t.m <= S.mins && t.m > 4 && !have.has(trailKey(t.n)) && !routes.some(r => !r.mins && r.trail > .5 && trailKey(r.trailName) === trailKey(t.n))).map(t => ({ ...t, g: guess(t) })).sort((a, b) => b.g - a.g);
}
// Only the farther trails, for a workout with nowhere good nearby
function farScreen() { go('far'); farFind(); farView(); }
function farView() {
  const L = farList().slice(0, 12);
  view.innerHTML = `<div class="row sp"><h1>Trails to drive to</h1><button class="bk" data-a="plan" aria-label="Back">${bi('back')}</button></div><p class="dim">Within about ${S.mins} min of ${esc(S.startName)}, best first. Drive times are estimates.</p>${far.err ? `<p class="w" role="alert">${far.err}</p><button class="alt" data-w="faragain" style="width:100%">${bi('again')}Try again</button>` : !far.L ? '<p>Searching for trails…</p>' : L.length ? `<ul class="list">${L.map(t => `<li><button class="txt" data-w="farpick" data-i="${t.i}">${esc(t.n)}</button><br>${[t.m + ' min drive', t.mi + ' mi', kind(t)].filter(Boolean).join(', ')}${mudChip(t)}</li>`).join('')}</ul>` : '<p>No long trails recorded that close.</p>'}`;
}
// Farther trails that aren't mapped yet, under the routes, with an estimated match.
function reachBox() {
  if (!S.drive || !REG[S.region].dyn || R()?.wk) return ''; if (far.err) return `<p class="dim">${far.err} <button class="txt" data-w="faragain">${bi('again')}Try again</button></p>`; if (!far.L) return '<p class="dim" id="farwait">Looking for trails farther out…</p>';
  const F = farList().slice(0, 5); return F.length ? `<div class="box"><b>Trails farther out</b><ul class="list">${F.map(t => `<li><button class="txt" data-w="farpick" data-i="${t.i}">${esc(t.n)}</button><br>About ${tenOfMatch(t.g)}, ${t.m} min drive, ${[t.mi + ' mi', groundOf(t) || 'surface not confirmed'].filter(Boolean).join(', ')}${mudChip(t)}</li>`).join('')}</ul><p class="dim">Not mapped yet. Tap one to map it and plan ${S.miles} mi there.</p></div>` : '';
}
async function mixLoops() {
  if (!await enough()) return; busy = true; msg = ''; render(); litSaid = litTag(); const o = prefs(), tok = ++hintTok; hint = []; o.places = undefined;
  if (S.coffee) { const c = M.places.filter(p => p[0] === 2).map(p => [Math.hypot(p[2] - o.start[0], p[3] - o.start[1]), p]).filter(p => p[0] > 60).sort((a, b) => a[0] - b[0])[0]; if (c && c[0] < 1200) o.end = [c[1][2], c[1][3]]; }
  const spots = (M.trails || []).filter(t => !(t.ft >= 220) && !(t.mi < 1.5)).flatMap(t => t.starts.map(z => ({ n: z[0], t: t.n, p: [z[1], z[2]], m: mins(z), soft: z[3] || 0 })).sort((a, b) => a.soft - b.soft || a.m - b.m).slice(0, 2)).filter(z => z.m > 4 && z.m <= S.mins).sort((a, b) => a.m - b.m).slice(0, 18);
  await rainSoon(spots.map(z => ll(...z.p))); for (const z of spots) z.mud = !!wetAt(...ll(...z.p));
  const say = (t, a, b) => p => { const el = view.querySelector('.go'); if (el && busy) el.textContent = `${t} ${Math.round((a + (b - a) * p) * 100)}%`; }, cut = spots.length ? .3 : 1; if (REG[S.region].dyn) farFind();
  try {
    const foot = await ask('loops', { o }, say('Comparing routes on foot…', 0, cut)), car = spots.length ? await ask('drive', { o: { ...o, spots, mix: 1 } }, say('Checking trailheads…', cut, 1)) : { error: 1 }, rec = await recs(o, S.mins), liked = await likedBack(o, S.mins); busy = false; if (tok !== hintTok) return;
    const A = foot.error ? [] : foot.routes, C = (car.routes || []).filter(q => !A.some(r => r.trail > .5 && trailKey(r.trailName) === trailKey(q.trailOf) && r.score <= q.score + q.mins * COST)), cost = q => q.score + (q.mins || 0) * COST, by = (a, b) => cost(a) - cost(b);
    const must = [...[...A].sort(by).slice(0, 2), ...[...C].sort(by).slice(0, 1)], L = [...must, ...[...A, ...C].sort(by).filter(q => !must.includes(q)).slice(0, 5 - must.length)]; // always the best two on foot and the best drive
    // A trail you can run to stays listed as well, even when driving to it scores better.
    for (const q of A) if (L.length < 7 && q.ob && q.trail >= .35 && !L.some(r => !r.mins && trailKey(r.trailName) === trailKey(q.trailName))) L.push(q);
    L.sort(by);
    if (!L.length && !rec.length && !liked.length) { msg = foot.error; go('plan'); return; }
    routes = L.map(q => take(q, q)); for (const r of routes) r.sc = cost(r); await rainSoon([...routes, ...rec, ...liked].map(routeMid)); if (tok !== hintTok) return; mixRecs(rec); mixRan(liked); lost = [...(car.lost || []), ...(foot.lost || [])].slice(0, 6); searched = `On foot or up to ${S.mins} min drive from ${S.startName}. A drive moves a route down the list, not its score.`; sel = 0; undo = []; go('results');
    if (foot.risky && !routes[0].mins) tip('No clean route on foot from here. It uses roads without sidewalks, so check the flags.', 'OK', () => tip(''), true); requestAnimationFrame(() => fitAll());
  } catch { busy = false; msg = 'Something broke while comparing routes. Try again.'; render(); }
}
// Lots along the whole of one trail, not only the part on this map. Kept for the "Where to start" list.
let along = { n: '', from: null, keys: new Set(), lots: [] };
const findAlong = (t, la, lo) => new Promise(ok => {
  const km = driveKm(S.mins) + 2, a = km / 111.1, o = a / Math.cos(la * Math.PI / 180), w = new Worker('builder-d85a5144.js'), end = r => { clearTimeout(tm); w.terminate(); ok(r); }, tm = setTimeout(() => end(null), 25000);
  w.onerror = () => end(null); w.onmessage = ({ data: m }) => end(m.err ? null : m.r); w.postMessage({ along: t.n, center: [t.la, t.lo], box: [la - a, lo - o, la + a, lo + o], near: Math.max(1500, S.miles * MI / 2), known: LOTS });
});
const minsFrom = ([la, lo], a, b) => driveMin(Math.hypot(a - la, (b - lo) * Math.cos(la * Math.PI / 180)) * 111.1);
async function farPick(t) {
  const [la, lo] = ll(...S.start), min = (a, b) => minsFrom([la, lo], a, b), m = t.m ?? min(t.la, t.lo); if (busy) return;
  busy = true; tip('Looking for parking along the trail…', '', null, true); const F = await findAlong(t, la, lo); busy = false; tip('');
  along = { n: t.n, from: [la, lo], keys: new Set([t.n, ...F?.names || []].map(trailKey)), lots: F?.lots || [] };
  // The lot to use: a short drive, with enough of the trail beside it for the run. The stretch that was tapped comes first: each km from it counts as 2 minutes, and a trailhead with no lot listed as 6.
  const need = S.miles * MI / 2000, best = along.lots.map(z => [min(z[1], z[2]), z]).filter(([k, z]) => k <= Math.max(S.mins, m + 3) && z[4] > .4 * need).map(([k, z]) => [k + 12 * (1 - Math.min(1, z[4] / need)) + (z[3] ? 6 : 0) + 2 * Math.hypot(z[1] - t.la, (z[2] - t.lo) * Math.cos(la * Math.PI / 180)) * 111.1, z, k]).sort((a, b) => a[0] - b[0])[0], L = best?.[1];
  driveOff(); if (!await arrive(L ? L[1] : t.la, L ? L[2] : t.lo, L?.[0] || t.n)) return; // then start somewhere a car can reach: a lot beside the trail, or else where a road meets it
  const d = z => Math.hypot(z[1] - S.start[0], z[2] - S.start[1]), T = [...along.keys].flatMap(startsOf), near = T.filter(z => d(z) < (L ? 260 : 6000)).sort((a, b) => (a[3] || 0) - (b[3] || 0) || d(a) - d(b))[0], P = near || (L ? [L[0], ...S.start, L[3], 0, L[5]] : null);
  if (P) { off = [P[1], P[2]]; lotNext = true; setStart(P[1], P[2], P[0]); }
  await findLoops(); if (screen !== 'results' || !routes.length) return; if (P) tagSpot(P, best?.[2] ?? m, along.from);
  sel = Math.max(0, routes.findIndex(r => along.keys.has(trailKey(r.trailName)))); go('detail'); requestAnimationFrame(() => fit(R().P)); // straight to the best route on the trail that was tapped
  if (!P) tip('No road or parking is on the map beside this trail, so check how to reach it before you drive.', 'OK', () => tip(''), true);
}
view.addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (d?.w === 'faragain') { far.key = ''; farFind(); render(); } if (d?.w === 'farpick') { const t = far.L[d.i]; farPick({ ...t, n: t.osm || t.n }); } });
// ---- website only: a route you drive to can be switched to a run from your door, at the distance you set or a longer one that keeps the trail miles.
// r.ways holds the other choices: L is [the drive, run, longer run] with a gap where the one on show belongs, so nothing points back at itself.
// Where no run there works, it holds only the reason (why).
// Where the runner would set out from: where this route was planned from, the start before it was moved to a lot, the start as it is now, or Home.
const baseNow = () => S.base && kmApart(ll(...S.start), S.base.at) < .7 ? S.base : null;
function homeOf(r) {
  const s = ll(...r.P[0]), pin = pinOf('home')?.[1], b = baseNow(), L = [r.from && { p: r.from, n: r.fromN }, b, S.start && !b && { p: ll(...S.start), n: S.startName }, pin && { p: [pin.la, pin.lo], n: pin.n }];
  return L.find(z => z && z.p[0] != null && kmApart(z.p, s) > 1) || null;
}
// Routes found from a lot, or opened from Saved, don't say they are a drive away. Those within 45 minutes get their drive here. True when any did.
function waysTag() {
  let hit = false; for (const r of routes) { if (r.mins || r.fin || r.wk || r.ways !== undefined || r.want && !baseNow()) continue; const h = homeOf(r); if (!h) continue; const m = minsFrom(h.p, ...ll(...r.P[0])); if (m > 45) continue; const z = startBy(r); Object.assign(r, { mins: m, from: h.p, fromN: h.n }, z ? { spot: z[0], spotSoft: z[3] || 0, spotInfo: z[5] || '' } : {}); hit = true; }
  return hit;
}
let waysJob = null;
// Asked once the engine has the map. A failure is said on the page and can be tried again; it never leaves the place empty.
function waysAsk() { return waysJob ||= waysWork().finally(() => waysJob = null); }
async function waysWork() {
  if (busy || !G || !REG[S.region]?.ready || screen !== 'results' && screen !== 'detail') return; const m = G; let r;
  try {
    for (; m === G && !busy && (r = [R(), ...routes].find(q => q?.mins && q.ways === undefined && q.E && !q.wk && !q.fin));) {
      const home = homeOf(r), park = r.laps > 1 || !r.trailOf && !r.ob, nm = nameOf(r).replace(/, \d+ laps?\b.*$/, ''); if (home) r.fromN = home.n; // laps of a park keep to the route's own paths, since no one trail is the point of it
      if (!home) { r.ways = { why: 'home' }; waysShow(); continue; }
      const q = await ask('runto', { o: { ...prefs(), start: toXY(...home.p), include: [], area: null, miles: r.want || S.miles, E: r.E, s: r.s, keep: r.miles, names: park ? [] : [...new Set([...namesOf(r.trailOf || r.trailName || ''), r.trailName, r.trailOf])].filter(Boolean) } });
      if (m !== G) break; if (!q.routes) r.ways = q.near ? q : { ...q, near: kmApart(home.p, ll(...r.P[0])) * 1000, least: 1 }; else r.ways = { i: 0, L: [null, ...q.routes.map(f => { const w = f.want, z = take(f, f); return Object.assign(z, { want: w, trailOf: nm, whole: park || f.whole ? 1 : 0, sc: r.sc }); })] };
      waysShow();
    }
  } catch (e) { console.error(e); if (r) { r.ways = { why: 'err' }; waysShow(); } }
}
const wayMi = m => (m / MI).toFixed(1), wayAt = (r, i) => i === r.ways.i ? r : r.ways.L[i];
// What running there costs next to driving: the points the way there loses, and why no shorter run is offered.
function wayCost(r) {
  const car = r.ways.L[0], a = ten(car), b = ten(r), key = t => t.replace(/[\d.]+/g, '').replace(/stops?\b/, 'stop').replace(/lights?\b/, 'light').replace(/crossings?\b/, 'crossing').replace(/^ *mi /, ''), was = new Map(lossOf(car).map(z => [key(z[0]), z[1]]));
  const L = b < a ? lossOf(r).map(([t, v]) => [t, v - (was.get(key(t)) || 0)]).filter(z => z[1] >= .3).sort((x, y) => y[1] - x[1]).slice(0, 2).map(z => /busy crossing/.test(z[0]) ? `${busySay(r)}${/,/.test(busySay(r)) ? ',' : ''} with no light` : z[0]) : [], want = car.want || S.miles, left = want - 2 * r.to / MI;
  return (L.length ? ` <b>${b}/10, not ${a}/10,</b> for ${L.join(' and ')}.` : '') + (r.ways.L.every((q, i) => !i || (q || r).want > want + .4) ? ` ${byTime() ? 'A run as short as you set' : `At ${want} mi, a run from home`} ${left > .1 ? `would have only ${left.toFixed(1)} mi on the trail` : 'wouldn’t reach the trail'}.` : '');
}
function waysRow(r) {
  if (edit) return ''; if (!r.ways?.L) return whyNoRun(r); const btn = (_, i) => { const q = wayAt(r, i), t = byTime() ? dur(q.miles * S.pace) : q.miles.toFixed(1) + ' mi'; return `<button data-way="${i}" aria-pressed="${i === r.ways.i}"><b>${i ? 'Run ' + t : `Drive ${q.mins} min`}</b><small>${i ? wayMi(q.on) + (q.whole ? ' mi there' : ' mi on trail') : t + ' run'}</small></button>`; };
  return `<div class="seg ways" role="group" aria-label="How to get to the trail">${r.ways.L.map(btn).join('')}</div>${r.ways.i ? `<p class="dim wayt">${wayMi(r.to)} mi to ${r.whole ? 'the route' : 'the trail'}, ${wayMi(r.on)} mi ${r.whole ? 'around it' : 'on it'}, then home the way you came.${wayCost(r)}</p>` : ''}`;
}
const wayLink = r => r.ways?.L && !r.ways.i ? ` <button class="txt" data-way="1">Run there instead</button>` : '';
const waySpot = i => `<span class="wayl" data-wi="${i}">${wayLink(routes[i])}</span>`;
// Fills the two places in, without redrawing the screen under a finger.
function waysShow() { const r = R(), a = $('#ways'); if (a && r && screen === 'detail') a.innerHTML = waysRow(r); if (screen === 'results') view.querySelectorAll('.wayl').forEach(b => { const q = routes[+b.dataset.wi]; if (q) b.innerHTML = wayLink(q); }); }
// Why there is no run to this trail, where the choice would have been.
function whyNoRun(r) {
  const w = r.ways; if (!r.mins || r.wk || r.fin) return ''; if (!w) return '<p class="dim wayt">Checking the run there…</p>'; if (!w.why) return ''; if (w.why === 'err') return `<p class="dim wayt">The run there couldn’t be worked out. <button class="txt" data-w="wayagain">${bi('again')}Try again</button></p>`; const from = r.fromN ? ` from ${esc(r.fromN)}` : '', want = r.want || S.miles, set = byTime() ? 'the time you set' : `a ${+want.toFixed(1)} mi run`;
  if (w.why === 'home') return '<p class="dim wayt">Run there instead? The app doesn’t know where you’d set out from. Choose your own start, then plan this trail again. <button class="txt" data-a="plan">Choose a start</button></p>';
  return `<p class="dim wayt"><b>No run there${from}:</b> ${{ road: `the way there has ${mi(w.m || 0)} on ${w.fast ? 'a fast road' : 'roads'} with no sidewalk.`, short: `the trail is too short for ${set}.` }[w.why] || `${w.least ? 'at least' : 'about'} ${wayMi(w.near)} mi each way, too far for ${set}.`}</p>`;
}
view.addEventListener('click', e => {
  if (e.target.closest('[data-w=wayagain]')) { const r = R(); r.ways = undefined; waysShow(); return waysAsk(); }
  const b = e.target.closest('[data-way]'); if (!b) return; const wi = b.closest('[data-wi]'); if (wi) sel = +wi.dataset.wi; wayTo(+b.dataset.way);
});
function wayTo(i) {
  const r = R(), w = r?.ways; if (!w?.L || i === w.i && screen === 'detail') return;
  const q = w.L[i], L = [...w.L]; if (!q) return; r.ways = undefined; L[w.i] = r; L[i] = null; q.cum ||= cumul(q.P); q.ways = { i, L }; q.lit_ = undefined; routes[sel] = q; undo = []; if (xsel) xcard(null);
  const y = screen === 'detail' ? sheetEl.scrollTop : 0; if (screen === 'detail') { render(); draw(); } else go('detail'); sheetEl.scrollTop = y; requestAnimationFrame(() => fit(q.P));
}
{ const base = render; render = function () { const o = base.apply(this, arguments); if ((screen === 'results' || screen === 'detail') && !busy && G && waysTag()) base.apply(this, arguments); waysAsk(); return o; }; }
// On the map: where the run joins the trail.
function joinMark(r) {
  if (!r.ways?.i || !(r.to > 150)) return; const [x, y] = at(r, r.to), X = sx(x), Y = sy(y), t = `${r.whole ? 'Route' : 'Trail'} starts, mile ${wayMi(r.to)}`; cx.font = '700 12.5px Barlow,sans-serif'; const w = cx.measureText(t).width + 18;
  cx.beginPath(); cx.arc(X, Y, 7, 0, 7); cx.fillStyle = '#2e9b46'; cx.fill(); cx.lineWidth = 2.5; cx.strokeStyle = '#fff'; cx.stroke(); pinHits.push([X, Y, 9, null]);
  const s = [[X + 14, Y - 11], [X - w - 14, Y - 11], [X - w / 2, Y - 36], [X - w / 2, Y + 14]].find(([a, b]) => freeAt(a, b, w)); if (s) { pill(t, s[0], s[1], w, '#fff', '#13201b', '#2e9b46'); hitPill(s[0], s[1], w); }
}
// The code this phone is running and when it was built, for Settings.
const verSay = () => { const t = new Date(document.querySelector('meta[name=built]')?.content || NaN); return `Version ${/app-(\w+)/.exec(myCode || '')?.[1] || 'unknown'}${isNaN(t) ? '' : `, updated ${t.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`}`; };
// ---- an app left open keeps running last week's code. Coming back to it, look for an update and load it; the place on screen is kept.
let awayAt = 0; const myCode = document.querySelector('script[src*="app-"]')?.getAttribute('src');
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'hidden') { awayAt = Date.now(); return; } if (!myCode || !awayAt || Date.now() - awayAt < 30000 || !navigator.onLine) return;
  try { const t = await (await fetch('index.html', { cache: 'no-cache' })).text(), now = /app-[0-9a-f]{8}\.js/.exec(t)?.[0]; if (!now || myCode.endsWith(now) || busy || edit || waits || mode || meWatch != null || sec === 'work' || !$('#sv').hidden || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return; placeWrite(); location.reload(); } catch { }
});
// ---- website only: trips saved before leaving
const trip = { n: '', mi: [5, 8], hits: null, at: null, q: '', busy: '' };
function tripView() {
  view.innerHTML = `<div class="row sp"><h1>Plan a trip</h1><button class="bk" data-a="saved" aria-label="Back">${bi('back')}</button></div>${trip.busy ? `<p id="tripbusy">${esc(trip.busy)}</p>` : `<p class="dim">Saves the map and good routes on this phone, so they work without signal.</p>
  <label for="tq">Where you’re staying</label><div class="row"><input class="in" id="tq" style="flex:1" value="${esc(trip.at ? trip.at.n : trip.q)}" placeholder="Hotel, address or town"><button class="alt" data-w="tfind" style="flex:none">${bi('find')}Search</button></div>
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
// ---- website only: workouts from intervals.icu. The key and the workouts stay on this phone; the app only reads planned workouts.
const ZONE = [0, .7, .82, .91, .97, 1.03, 1.1, 1.2];
// One target as a share of threshold pace, or an exact speed in metres a second.
function effort(st) {
  const v = q => q == null ? null : q.start != null ? (q.start + (q.end ?? q.start)) / 2 : q.value, u = q => String(q?.units || '').toLowerCase(), z = q => ZONE[Math.max(1, Math.min(7, Math.round(v(q))))];
  const p = st.pace, h = st.hr, w = st.power;
  if (v(p) != null) { const n = v(p), t = u(p); if (/zone/.test(t)) return { x: z(p) }; if (/%/.test(t)) return { x: n / 100 }; const per = /100m/.test(t) ? 100 : /mi/.test(t.split('/')[1] || t.split('_')[1] || '') ? MI : /km/.test(t) ? 1000 : 0; if (per && n > 0) return { v: per / (/^min/.test(t) ? n * 60 : n) }; if (/m\/s/.test(t)) return { v: n }; }
  if (v(h) != null) { if (/zone/.test(u(h))) return { x: z(h) }; return { x: v(h) / 100 * (/lthr/.test(u(h)) ? .97 : 1.05) }; }
  if (v(w) != null) return { x: /zone/.test(u(w)) ? z(w) : v(w) / 100 };
  return { x: null };
}
function docSteps(L) { return (L || []).flatMap(s => s.steps?.length ? Array.from({ length: Math.min(60, s.reps || 1) }, () => docSteps(s.steps)).flat() : [{ d: s.distance || 0, t: s.duration || 0, ...effort(s) }]); }
// The same from the written steps, for workouts that come without the structured version.
function textSteps(text) {
  const out = []; let n = 1, g = []; const end = () => { for (let i = 0; i < n; i++) out.push(...g); g = []; n = 1; };
  for (const raw of String(text || '').split('\n')) {
    const l = raw.trim(), h = l.match(/(?:^|\s)(\d{1,2})\s*x$/i); if (!/^[-•]/.test(l)) { if (g.length) end(); if (h) n = +h[1]; else if (l) n = 1; continue; }
    const m = l.match(/(?:^|\s)((?:\d+(?:\.\d+)?(?:mi|km|mtr|h|m|s|'|"))+)(?=\s|$)(.*)/i); if (!m) continue; let d = 0, t = 0;
    for (const [, a, b] of m[1].matchAll(/(\d+(?:\.\d+)?)(mi|km|mtr|h|m|s|'|")/gi)) { const u = b.toLowerCase(); u === 'mi' ? d += a * MI : u === 'km' ? d += a * 1000 : u === 'mtr' ? d += +a : t += a * ({ h: 3600, m: 60, "'": 60 }[u] || 1); }
    const r = m[2], q = r.match(/(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?\s*%\s*(LTHR|HR)?/i), z = r.match(/\bZ(\d)/i), a = r.match(/(\d+):(\d\d)(?:\/(km|mi))?\S*\s*Pace/i);
    g.push({ d, t, ...(q ? effort({ [q[3] ? 'hr' : 'pace']: { start: +q[1], end: +(q[2] || q[1]), units: q[3] ? '%' + q[3] : '%pace' } }) : z ? { x: ZONE[z[1]] || .8 } : a ? { v: (/km/i.test(a[3]) ? 1000 : MI) / (a[1] * 60 + +a[2]) } : { x: null }) });
  }
  end(); return out;
}
// What a planned workout asks of a route. Null when it isn't a hill or speed workout.
function readWorkout(e, easyPace = 8.5) {
  if (!/run/i.test(e.type || '') || /virtual/i.test(e.type) || e.indoor) return null;
  const name = String(e.name || ''), all = String(e.description || ''), notes = all.split(/\n|(?<=[.!?])\s+/).filter(l => !/^\s*[-•]\s/.test(l) && !/treadmill/i.test(l)).join('\n'), doc = e.workout_doc || {};
  let L = docSteps(doc.steps); if (!L.some(s => s.d || s.t)) L = textSteps(all); const total = e.distance || doc.distance || 0;
  // threshold speed, from the planned distance where there is one
  let kd = 0, kt = 0; for (const s of L) { if (s.d) kd += s.d; else if (s.v) kd += s.v * s.t; else kt += s.t * (s.x || .75); } let V = kt > 60 && total > kd ? (total - kd) / kt : 0; if (!(V > 2 && V < 7)) V = MI / (easyPace * 60) / .75;
  for (const s of L) { s.x ??= s.v ? s.v / V : .7; s.m = s.d || s.t * (s.v || s.x * V); s.hard = s.x >= .86; }
  if (L.some(s => s.hard && s.m >= 180)) for (const s of L) if (s.hard && s.m < 180 && !/\bhills?\b|\buphill/i.test(name)) s.hard = false; // strides around longer fast parts
  const J = []; for (const s of L) { const p = J[J.length - 1]; if (p && p.hard && s.hard) { p.m += s.m; p.t += s.t; } else J.push({ ...s, timed: !s.d }); }
  let H = J.filter(s => s.hard), hillName = /\bhills?\b|\buphill/i.test(name), hillNote = /\bhill (?:reps?|repeats?|sprints?)\b|\d\s*%\s*(?:grade|gradient)/i.test(notes), hilly = /\bhilly\b/i.test(name) || /(?<!\b(?:no|not|avoid|skip)\b.{0,20})\bhilly (?:run|loop|route|course)\b/i.test(notes), hill = hillName || hillNote;
  let n = H.length, rep = n ? Math.max(...H.map(s => s.m)) : 0, a = J.findIndex(s => s.hard), b = J.findLastIndex(s => s.hard), sum = l => l.reduce((q, s) => q + s.m, 0), warm = n ? sum(J.slice(0, a)) : 0, cool = n ? sum(J.slice(b + 1)) : 0, span = n ? sum(J.slice(a, b + 1)) : 0, timed = n && H[0].timed, miles = (sum(J) || total) / MI;
  if (!n) { const q = name.match(/(\d{1,2})\s*x\s*(\d+(?:\.\d+)?)\s*(km|k|mi(?:les?)?\b|mins?\b|m\b|secs?\b|s\b|'|")/i); if (q) { const v = +q[2], u = q[3].toLowerCase(); n = +q[1]; timed = !(/^k/.test(u) || /^mi(l|$)/.test(u) || u === 'm' && v >= 100); rep = /^k/.test(u) ? v * 1000 : /^mi(l|$)/.test(u) ? v * MI : u === 'm' && v >= 100 ? v : v * (/^(min|m|')/.test(u) ? 60 : 1) * V; span = n * rep + (n - 1) * Math.min(400, rep); warm = cool = Math.max(1600, ((total || span + 3 * MI) - span) / 2); miles = (warm + cool + span) / MI; } }
  // a long run written only in words, such as "14 mi with last 4 at threshold"
  if (!n && /\blong\b/i.test(name)) { const q = (name + '\n' + notes).match(/(\blast\s+|\bfinal\s+|\bfinish(?:ing)?\s+(?:with\s+)?)?(\d+(?:\.\d+)?)\s*(km|k|mi(?:les?)?)?\b\s*(?:at|@)\s*(?:threshold|tempo|LT|CV|HMP?|MP|half|marathon|race)\b/i), tot = total || (name.match(/(\d+(?:\.\d+)?)\s*mi/i)?.[1] || 0) * MI; if (q && tot) { rep = span = q[2] * (/^k/i.test(q[3] || '') ? 1000 : MI); if (tot > span * 1.2) { n = 1; cool = q[1] ? 0 : Math.min(MI, (tot - span) / 4); warm = tot - span - cool; miles = tot / MI; } } }
  const hardM = H.length ? sum(H) : n * rep;
  if (hill && timed) rep *= .9; // the same effort covers less ground going up
  const long = !!n && hardM >= 1500 && rep >= 180 && hardM < miles * MI * .8 && (/\blong\b/i.test(name) || miles >= 11 || warm >= 8000); let mix = H.length > 1 && Math.min(...H.map(s => s.m)) < rep * .85;
  let kind = hill && n >= 2 && rep < 2500 ? 'hill' : hill || hilly ? 'hilly' : n && hardM >= 1500 && rep >= 180 && (long || !/\blong\b/i.test(name)) ? 'fast' : null; if (!kind || kind === 'hilly' && !(miles > 1)) return null;
  const gr = notes.match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*%\s*(?:grade|gradient|incline|slope|hill)/i), g1 = notes.match(/(\d+(?:\.\d+)?)\s*%\s*(?:grade|gradient|incline|slope|hill)/i), loc = notes.match(/\blocation:?\s+([^\n]+)/i);
  return { timed: !!timed, long: long && kind === 'fast', mix, hard: hardM, id: String(e.id), name, date: e.start_date_local || '', kind, n, rep, rec: n > 1 ? Math.max(0, (span - hardM) / (n - 1)) : 0, span, warm, cool, miles, grade: gr ? [+gr[1], +gr[2]] : g1 ? [g1[1] - 1, +g1[1] + 1] : [4, 8], graded: !!(gr || g1), segs: H.length ? J.slice(a, b + 1).map(s => [Math.round(s.m), +s.hard, +s.x.toFixed(2)]) : null, loc: loc ? loc[1].replace(/[.,;]\s*$/, '').slice(0, 90) : '', lap: /\bloop|\blaps?\b/i.test(loc?.[1] || ''), text: name + '\n' + notes };
}
// ---- reading them in
const icu = { key: LS.get('icu', ''), list: LS.get('icuW', null), at: LS.get('icuT', 0), err: '', busy: false, cur: null, msg: '', form: false, ty: null, common: false };
const isoDay = d => d.toLocaleDateString('en-CA');
async function icuLoad() {
  if (!icu.key || icu.busy) return; const key = icu.key; icu.busy = true; icu.err = ''; if (screen === 'work') workView();
  try {
    const q = new URLSearchParams({ category: 'WORKOUT', oldest: isoDay(new Date()), newest: isoDay(new Date(Date.now() + 27 * 864e5)) });
    const r = await fetch('https://intervals.icu/api/v1/athlete/0/events?' + q, { headers: { Authorization: 'Basic ' + btoa('API_KEY:' + key) }, credentials: 'omit', cache: 'no-store' }); if (key !== icu.key) return;
    if (r.status === 401 || r.status === 403) { icu.err = 'Intervals.icu didn’t accept that key. Copy it again and paste the whole thing.'; icu.key = ''; LS.set('icu', ''); return; }
    if (!r.ok) throw 0; const L = await r.json(); icu.list = L.map(e => { try { return readWorkout(e, S.pace); } catch { return null; } }).filter(Boolean).sort((a, b) => a.date < b.date ? -1 : 1); icu.other = L.length - icu.list.length; icu.at = Date.now(); LS.set('icuW', icu.list); LS.set('icuT', icu.at); LS.set('icu', key);
  } catch { icu.err = navigator.onLine ? 'Intervals.icu isn’t answering. Try again in a minute.' : 'No signal, so these may be out of date.'; } finally { icu.busy = false; if (screen === 'work') workView(); }
}
const miOf = m => m < 320 ? Math.round(m * 3.281 / 50) * 50 + ' ft' : (m / MI).toFixed(m < 1200 ? 2 : 1) + ' mi';
const partsOf = w => w.mix ? `${miOf(w.hard)} fast in ${w.n} parts` : `${w.n > 1 ? w.n + ' × ' : ''}${w.each || miOf(w.rep)} fast`;
const asks = w => w.kind === 'hilly' ? `Hilly loop, ${w.miles.toFixed(1)} mi` : w.long ? `Long run, ${w.miles.toFixed(1)} mi. ${(w.warm / MI).toFixed(1)} mi easy, then ${partsOf(w)}${w.cool > 300 ? `, then ${(w.cool / MI).toFixed(1)} mi easy` : ' to finish'}` : `${w.kind === 'fast' ? partsOf(w) : `${w.n > 1 ? w.n + ' × ' : ''}${miOf(w.rep)}`}${w.kind === 'hill' ? ' uphill' + (w.graded ? `, ${w.grade.join(' to ')}% grade` : '') : ''}. ${(w.warm / MI).toFixed(1)} mi warmup, ${(w.cool / MI).toFixed(1)} mi cooldown`;
const dayOf = w => new Date(w.date.slice(0, 10) + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
// The workout as bars: width is distance, height is effort, and uphill repeats slope. Same colors as the map. With a route, the route's own distances.
function wbar(w, r) {
  if (w.kind === 'hilly') return `<svg class="wbar" viewBox="0 0 300 40" preserveAspectRatio="none" role="img" aria-label="${asks(w)}"><path d="M0 40V30C25 30 30 10 55 10S85 28 105 28 135 4 160 4 190 26 212 26 240 12 260 12 285 30 300 30V40Z" fill="${FAST}"/></svg>`;
  const all = r ? steps(r).map(s => [s.b - s.a, 'jfe'.indexOf(s.k), s.x]) : [[w.warm, 2], ...(w.segs || Array.from({ length: 2 * w.n - 1 }, (_, i) => i % 2 ? [w.rec, 0] : [w.rep, 1])), [w.cool, 2]].filter(s => s[0] > 15);
  return `<div class="wbar${w.kind === 'hill' ? ' up' : ''}" role="img" aria-label="${asks(w)}">${all.map(([m, k, x]) => `<i class="${['j', 'f', 'e'][k]}" style="flex-grow:${Math.round(m)}${k === 1 ? `;height:${Math.round(Math.max(62, Math.min(100, 70 + ((x || 1) - .86) * 125)))}%` : ''}"></i>`).join('')}</div>`;
}
const wsay = (w, k) => { if (k) w = { ...w, warm: k.way, cool: k.home }; const m = d => (d / MI).toFixed(1) + ' mi', [a, b] = w.long ? ['easy', 'easy'] : ['warmup', 'cooldown']; return `<p class="wsay">${w.kind === 'hilly' ? `<b>${w.miles.toFixed(1)} mi, hilly</b>` : `<span>${w.warm > 150 ? m(w.warm) + ' ' + a : ''}</span><b>${w.kind === 'hill' ? partsOf(w).replace(/ fast$/, ' uphill') : partsOf(w)}</b>${w.cool > 150 ? `<span>${m(w.cool)} ${b}</span>` : ''}`}</p>`; };
const wtiles = () => `<ul class="wkeys">${[['f', 'Fast'], ['j', 'Jog'], ['e', 'Easy']].map(([c, t]) => `<li><i class="${c}"></i>${t}</li>`).join('')}</ul>`;
function wcard(w) {
  const d = new Date(w.date.slice(0, 10) + 'T12:00'), t = w.date.slice(11, 16), at = /[1-9]/.test(t) ? new Date(w.date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '', f = o => d.toLocaleDateString('en-US', o);
  return `<li class="wcard"><div class="wtop"><span class="wday" aria-label="${dayOf(w)}">${f({ weekday: 'short' })}<b>${d.getDate()}</b>${f({ month: 'short' })}</span><div><b>${esc(w.name)}</b><span class="dim">${w.miles.toFixed(1)} mi${at ? ', ' + at : ''}</span></div></div>${wbar(w)}${wsay(w)}<div class="row"><button class="alt on" data-w="wgo" data-id="${esc(w.id)}" ${busy ? 'disabled' : ''}>${busy && icu.cur?.id === w.id ? 'Looking…' : w.kind === 'hill' ? 'Find a hill' : w.kind === 'hilly' ? 'Find a hilly loop' : w.long ? 'Find a route' : 'Find a flat path'}</button>${w.kind === 'fast' ? `<button class="alt" data-w="wtrack" data-id="${esc(w.id)}" ${busy ? 'disabled' : ''}>${icu.track == null ? 'Use a track' : 'Do it on this track'}</button>` : ''}</div></li>`;
}
function workView() {
  if (icu.form && !icu.key) { view.innerHTML = `<div class="row sp"><h1>Your calendar</h1><button class="bk" data-w="tyclear" aria-label="Back">${bi('back')}</button></div>${icu.err ? `<p class="w" role="alert">${icu.err}</p>` : ''}<p>Reads the workouts you plan in <b>intervals.icu</b>, so there’s nothing to type.</p><label for="ik">Your intervals.icu key</label><div class="row"><input class="in" id="ik" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" style="flex:1"><button class="alt" data-w="wkey" style="flex:none">Connect</button></div><p class="dim">On <a href="https://intervals.icu/settings" target="_blank" rel="noopener" style="color:inherit">intervals.icu settings</a>, near the bottom, under Developer Settings. The key stays on this phone and goes only to intervals.icu. Good Loops only reads planned workouts.</p>`; return; }
  if (document.activeElement?.id === 'tyq') return tyShow();
  view.innerHTML = `<div class="row sp"><h1>Workouts</h1><button class="bk" ${icu.ty ? 'data-w="tyclear"' : 'data-a="plan"'} aria-label="Back">${bi('back')}</button></div>${icu.err ? `<p class="w" role="alert">${icu.err}</p>` : ''}${icu.msg ? `<p class="w" role="alert">${esc(icu.msg)}</p>${icu.far ? `<button class="alt" data-w="wthere" style="width:100%">Start at that track</button>` : '<button class="alt" data-w="wfar" style="width:100%">Trails to drive to</button>'}` : ''}
  <textarea id="tyq" rows="1" maxlength="1200" placeholder="Type or paste a workout" aria-label="Type or paste a workout" autocapitalize="off" autocomplete="off" spellcheck="false" enterkeyhint="done">${esc(icu.ty?.text || '')}</textarea>${icu.track != null && M.tracks?.[icu.track] ? `<p>Track: <b>${esc(M.tracks[icu.track][0])}</b> <button class="txt" data-w="anytrack">Clear</button></p>` : ''}
  ${icu.key && !icu.ty ? `<div class="seg" role="group" aria-label="Which workouts">${[[0, 'My calendar'], [1, 'Common ones']].map(([k, n]) => `<button data-w="tytab" data-tk="${k}" aria-pressed="${!!k === !!icu.common}">${n}</button>`).join('')}</div>` : ''}<div id="tyb"></div>`; tyShow(); tySize($('#tyq'));
}
// What's planned in intervals.icu for the next four weeks.
function workList() {
  const today = isoDay(new Date()), L = (icu.list || []).filter(w => w.date.slice(0, 10) >= today);
  return `<p class="dim">From <b>${esc(S.startName)}</b>. Next four weeks.</p>${icu.busy && !L.length ? '<p id="wbusy">Reading your calendar…</p>' : L.length ? `${wtiles()}<ul class="wcards">${L.map(wcard).join('')}</ul>` : icu.list ? '<p>No hill or speed workouts planned.</p>' : ''}
  <p class="dim">Easy runs aren’t listed, or long runs with no fast miles.</p><button class="txt" data-w="wload" style="margin-inline-end:20px">${icu.busy ? 'Reading…' : 'Refresh'}</button><button class="txt" data-w="wforget">Forget my key</button>`;
}
// Places in the workout's notes that are on this map.
const favs = w => { const t = norm(w.text); return (M.parkNames || []).filter(p => p[0].length > 5 && t.includes(norm(p[0]))).map(p => [p[1], p[2], Math.max(300, Math.sqrt(p[3] / Math.PI) * 1.5)]).slice(0, 5); };
const inPark = ([x, y]) => (M.parkNames || []).filter(p => !p[4] && Math.hypot(p[1] - x, p[2] - y) < Math.sqrt(p[3] / Math.PI) * 1.3).sort((a, b) => b[3] - a[3])[0]?.[0] || '';
async function workFind(w, track) {
  if (busy) return; const was = S.miles; icu.cur = w; icu.msg = ''; icu.far = null; S.drive = false; S.miles = Math.max(2, Math.min(20, w.long ? w.miles : Math.max(w.miles, w.warm / MI * 3.4))); let ok = false; try { ok = await enough(); } finally { S.miles = was; keep(); } if (!ok) return;
  screen = 'work'; busy = true; const tok = ++hintTok; workView(); const when = new Date(w.date), good = !isNaN(when) && /T\d\d:/.test(w.date) && !/T00:00/.test(w.date), s = good ? sun(when) : null, night = s ? when < s.rise || new Date(+when + w.miles * S.pace * 6e4) > s.set : S.night;
  const spots = (M.trails || []).flatMap(t => t.starts.map(z => ({ n: z[0], t: t.n, p: [z[1], z[2]], m: mins(z) })).sort((a, b) => a.m - b.m).slice(0, 2)).filter(z => z.m > 6 && z.m <= Math.max(30, S.mins)).sort((a, b) => a.m - b.m).slice(0, 12), home = S.region, quick = w.kind === 'fast' && !w.long && w.n > 2 && w.rep <= 1050, near = track || quick ? tracksNear(w) : [], laps = near.filter(t => t.ok).slice(0, 4).map(t => ({ i: t.i, n: t.t[0], v: t.t.v, e: t.t.e, lap: t.t[4].lap, open: t.t[3] === 'yes' })), wc = (M.places || []).filter(p => p[0] === 1 && !shut({ t: p[0], q: p[4] })).map(p => [p[2], p[3]]);
  if (track && !near.some(t => t.ok)) { busy = false; icu.far = near[0] || null; icu.msg = near[0] ? `${icu.track == null ? 'The nearest track is' : 'That track is'} ${(near[0].d / MI).toFixed(1)} mi away (${near[0].t[0]}). That’s farther than your warmup.` : 'No track with a known lap length on this map.'; return go('work'); }
  try {
    const o = { ...prefs(), miles: w.miles, night, include: [], area: null, end: null };
    const r = await ask(...(w.kind === 'hilly' ? ['loops', { o: { ...o, miles: Math.max(2, w.miles), hills: 'hilly' } }] : ['workout', { o: { ...o, kind: w.kind, long: w.long, n: w.n, rep: w.rep, rec: w.rec, span: w.span, warm: w.warm, cool: w.cool, segs: w.segs, grade: w.grade, lap: w.lap, early: good && when.getHours() < 7, fav: favs(w), spots, wc, rated: ratedPlaces(w), quick, ...(track ? { tracks: laps } : laps.length ? { also: laps } : {}) } }]));
    if (tok !== hintTok) return; busy = false; if (S.region !== home) return; if (r.error) { icu.msg = r.error; return go('work'); }
    routes = r.routes.map(q => { q = take(q, q); if (q.wk?.ring && q.wk.name && !/loop/i.test(q.wk.name)) q.wk.name += ' loop'; if (q.wk) { q.wk.w = w; q.wk.night = night; const p = q.wk.kind === 'track' ? '' : inPark(q.wk.at), n = q.wk.name.replace(/^The /, ''); q.lapName = q.wk.long && !q.wk.ring ? (n ? 'Fast on ' + n : 'Fast stretch' + (p ? ' in ' + p : '')) : n || (w.kind === 'hill' ? 'Hill' : q.wk.laps ? 'Path loop' : 'Path') + (p ? ' in ' + p : ''); q.note = asks(w); } return q; });
    lost = r.lost || []; hint = []; hintTok++; searched = `${w.name}, from ${S.startName}`; sel = 0; undo = []; go('results'); requestAnimationFrame(() => fit(routes.flatMap(q => q.P)));
  } catch { if (tok !== hintTok) return; busy = false; icu.msg = 'Something broke while looking. Try again.'; go('work'); }
}
// Places rated after a workout of the same sort, newest first.
const ratedPlaces = w => (FEEDBACK ? runsAll() : []).filter(([, q]) => q.wkp?.length && (q.wk?.w?.kind === 'hill') === (w.kind === 'hill')).map(([, q]) => ({ up: q.up, P: q.wkp.map(p => toXY(...p)) })).slice(0, 40);
// The part of a run where the fast running was, as a few points to rate it by.
const workPlace = r => { const k = r.wk; if (!k) return {}; const T = (r.cum ||= cumul(r.P)).at(-1), s = new Set(); for (let d = k.d0; d <= Math.min(k.d1, T); d += 45) s.add(ll(...at(r, d)).map(v => (Math.round(v * 2500) / 2500).toFixed(4)).join()); return { wkp: [...s].slice(0, 400).map(z => z.split(',').map(Number)), ...workSave(r) }; };
const pcts = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(1), evenly = k => { if (k.kind === 'track') return 'Even'; if (!k.gr?.length || k.w.n < 2) return '–'; const a = Math.min(...k.gr), b = Math.max(...k.gr); return b - a <= .3 ? 'Even' : `${pcts(a)} to ${pcts(b)}%`; };
const wcText = k => k.wc == null ? 'None' : k.d0 - k.wc < 160 ? 'Right before' : `${((k.d0 - k.wc) / MI).toFixed(1)} mi before`;
const moreRows = k => [...(k.kind === 'hill' || k.w.n < 2 ? [] : [['Grade, by repeat', evenly(k)]]), ...(routes.some(r => r.wk?.wc != null) ? [['Bathroom first', wcText(k)]] : []), ...(routes.some(r => r.wk?.said) ? [['You said', k.said > 0 ? 'Liked it' : k.said < 0 ? 'Didn’t like it' : '–']] : [])];
const people = (w, early) => { const c = w.crowd - (early ? .25 : 0); return c < .15 ? 'Few' : c < .6 ? 'Some' : 'Busy'; };
const early = w => +w.date.slice(11, 13) > 0 && +w.date.slice(11, 13) < 7;
const endOf = k => k.w.cool > 300 ? `${(k.home / MI).toFixed(1)} mi before the finish` : k.end < 160 ? 'At your start' : `${(k.end / MI).toFixed(1)} mi from start`;
const wkRows = q => { const k = q.wk, w = k.w; if (k.long) return [['Fast miles', `${(k.d0 / MI).toFixed(1)} to ${(k.d1 / MI).toFixed(1)}`], ['They end', endOf(k)], ['Climb while fast', Math.round(k.up) + ' ft'], ['Car-free', pc(k.path)], ['Roads crossed', k.cross || 'None'], ['People', people(k, early(w)) + '*'], ['Lit', k.dark > .95 ? 'Not recorded' : pc(1 - k.dark)], ['Whole run', q.miles.toFixed(1) + ' mi'], ['Laps', k.ring ? 'About ' + k.all.toFixed(1) : 'None'], ['Traffic lights', q.lights || 'None'], ...moreRows(k)]; return [...(k.kind === 'track' ? trackRows(k) : [...(k.kind === 'hill' ? [['Grade', k.g.toFixed(1) + '%'], ['Hill length', miOf(k.len)], ['Climb each time', Math.round(k.rise) + ' ft']] : [['Stretch', k.laps ? miOf(k.len) + ' loop' : miOf(k.len)], ['Climb each time', Math.round(k.up) + ' ft'], ['Turnarounds', (k.turns ?? k.uturns) || 'None'], ['People', people(k, early(w)) + '*']]), ['Car-free', pc(k.path)], ['Roads crossed', k.cross || 'None'], ['Lit', k.dark > .95 ? 'Not recorded' : pc(1 - k.dark)]]), [w.long ? 'Easy first' : 'Jog there', (k.way / MI).toFixed(1) + ' mi'], [w.long ? 'Easy home' : 'Jog back', (k.home / MI).toFixed(1) + ' mi'], ['Total', q.miles.toFixed(1) + ' mi'], ...moreRows(k)]; };
// Whole-run numbers, kept out of sight until asked for.
const runRows = q => [['Climb in all', Math.round(q.climb) + ' ft'], ['Time at easy pace', dur(q.miles * S.pace)], ['Turns', q.turns.length], ['Traffic lights', lightCell(q)], ['Busy crossings', busyCell(q)]];
const workTable = (rows, open) => `<table><thead><tr><th></th>${routes.map((r, i) => `<th>${open ? `<button class="colb" data-ro="${i}" aria-pressed="${i === sel}" aria-label="Open route ${i + 1}">${i + 1}. ${esc(label(r, i) + wayTag(r))} ›</button>` : i + 1}</th>`).join('')}</tr></thead><tbody>${rows.map(([n, f]) => `<tr><td class="name">${n}</td>${routes.map((r, i) => `<td data-r="${i}" class="${i === sel ? 'on' : ''}">${f(r, i)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
function workResults() {
  const r0 = R(), w = r0.wk.w, mine = routes.map(q => new Map(wkRows(q).filter(([n]) => n !== 'Traffic lights'))), main = Math.max(0, routes.findIndex(q => q.wk.kind !== 'track')), track = routes.some(q => q.wk.kind === 'track'), cell = (i, n) => mine[i].get(n) ?? (n === 'Stretch' ? lapLen(M.tracks[routes[i].wk.i]) + ' lap' : { 'Climb each time': 'Flat', Turnarounds: 'None', 'Car-free': '100%', 'Roads crossed': 'None' }[n] ?? '–'), extra = routes.map(runRows), drive = routes.some(r => r.mins);
  view.innerHTML = `<div class="row sp"><h1>${routes[main].wk.kind === 'track' ? 'Tracks' : track ? 'Places to run fast' : w.kind === 'hill' ? 'Hills' : w.long ? 'Long run' : 'Fast paths'}</h1><button class="bk" data-w="work" aria-label="Back">${bi('back')}</button></div><p class="dim">${esc(searched)}</p>${wbar(w)}${wsay(w)}${w.loc ? `<p class="dim">Your plan says: ${esc(w.loc)}</p>` : ''}
  <div class="scroll">${workTable([['Match', r => match(r)], ...[...mine[main].keys()].map(n => [n, (r, i) => cell(i, n)]), ...(drive ? [['Drive', r => r.mins ? r.mins + ' min' : 'None']] : [])], true)}</div>${det('allnum', 'All the numbers', `<div class="scroll">${workTable(extra[0].map(([n], k) => [n, (r, i) => extra[i][k][1]]))}</div>`)}
  ${track ? `<p class="dim">${main || routes[main].wk.kind === 'track' ? '' : 'Track: '}${ASK}</p>` : ''}${routes[main].wk.kind === 'track' ? '' : w.kind === 'fast' ? '<p class="dim">*Estimate from the kind of place and the hour. There’s no live crowd data.</p>' : ''}
  <button class="go" data-a="open">Open route ${sel + 1}</button>${track ? '' : trackRow(w)}`;
}
function longBox(r, k) {
  const w = k.w, m = d => (d / MI).toFixed(1) + ' mi', off = (r.cum ||= cumul(r.P)).at(-1) - w.miles * MI, n = esc(k.name.replace(/^The /, '')), pt = inPark(k.at), on = n || (pt ? 'a path in ' + esc(pt) : 'a path');
  const easy = k.ring ? `${k.to > 160 ? m(k.to) + ' to join, then' : 'Start on'} laps of ${on}, ${m(k.ring)} each` : k.past ? `First a loop of ${m(k.d0 - k.past)} back past your start, then over to ${on}` : k.whole ? (r.ob ? k.d0 < r.cum.at(-1) / 2 ? 'The first part of the way out' : 'Out, and part of the way back' : 'The first part of one big loop') : `The long way over to ${on}`;
  const fast = `Mile ${(k.d0 / MI).toFixed(1)} to ${(k.d1 / MI).toFixed(1)}${w.n > 1 ? `, ${w.mix ? '' : w.n + ' × ' + miOf(w.rep) + ' '}with easy running between` : ''}. ${k.ring ? `About ${k.laps.toFixed(1)} lap${k.laps < 1.05 && k.laps > .95 ? '' : 's'}` : k.uturns ? `Back and forth on ${miOf(k.len)}, turning ${k.uturns === 1 ? 'once' : k.uturns + ' times'}` : `Mostly on ${on}`}`;
  return `<div class="box"><b>${esc(w.name)}</b>${dl2([['Easy', `${m(k.d0)}. ${easy}`], ['Fast', fast], w.cool > 300 ? ['Easy home', m(k.home)] : ['Fast ends', k.end < 160 ? 'At your start' : `${m(k.end)} from your start. Your plan has no cooldown, so that’s extra`], ...(Math.abs(off) > 500 ? [['Whole run', `${m(Math.abs(off))} ${off > 0 ? 'more' : 'less'} than planned`]] : []), ...(k.night ? [['Dark', k.dark > .95 ? 'No lighting is recorded where you run fast. Bring a light' : k.dark > .05 ? `Lighting is recorded on ${pc(1 - k.dark)} of the fast miles` : 'The fast miles are recorded as lit']] : [])])}${workWhere(r)}</div>`;
}
function workBox(r) {
  const k = r.wk; if (!k) return ''; if (k.long) return longBox(r, k); const w = k.w, back = k.home - w.cool, more = k.way - w.warm, off = d => Math.abs(d) < 400 ? '' : `, ${(Math.abs(d) / MI).toFixed(1)} ${d > 0 ? 'more' : 'less'} than planned`;
  const how = k.kind === 'track' ? trackHow(k, w) : k.kind === 'hill' ? `${k.n} times up, ${miOf(k.len)} at ${k.g.toFixed(1)}%, jogging back down${k.top ? ' between them. After the last one, carry on over the top toward home' : ''}${k.len > w.rep * 1.12 ? '. Stop when the repeat ends: the hill goes on' : k.len < w.rep * .9 ? '. The top comes a little early' : ''}` : k.laps ? `Keep going round a ${miOf(k.len)} loop, no turnarounds: about ${k.laps.toFixed(1)} lap${k.laps > .95 && k.laps < 1.05 ? '' : 's'} with the jogs` : k.turns ? `${k.turns === 1 ? 'Down and back' : 'Back and forth'} on ${miOf(k.len)}, turning ${k.turns < 3 ? ['', 'once', 'twice'][k.turns] : k.turns + ' times'}${w.n < 2 ? '' : !k.mid ? ', always in a jog' : k.turns === 1 ? '' : `, ${k.mid} of them mid-repeat`}` : k.uturns ? `Back and forth on ${miOf(k.len)}, turning ${k.uturns === 1 ? 'once' : k.uturns + ' times'}${w.n > 1 ? ' in each repeat' : ''}` : w.n > 1 && k.turns == null ? `One repeat each way on ${miOf(k.len)}` : `Straight through on ${miOf(k.len)}`;
  return `<div class="box"><b>${esc(w.name)}</b>${dl2([[w.long ? 'Easy first' : 'Warmup', `${(k.way / MI).toFixed(1)} mi to mile ${(k.d0 / MI).toFixed(1)}${off(more)}`], ...(k.wc != null ? [['Bathroom', `Mile ${(k.wc / MI).toFixed(1)}, ${k.d0 - k.wc < 160 ? 'right before the fast part' : ((k.d0 - k.wc) / MI).toFixed(1) + ' mi before the fast part'}`]] : []), ['Workout', how], [w.long ? 'Easy home' : 'Cooldown', `${(k.home / MI).toFixed(1)} mi${off(back)}`], ...(k.kind === 'track' ? [['Know first', ASK + ' The way onto the track is a guess']] : []), ...(k.night ? [['Dark', k.dark > .95 ? 'No lighting is recorded on the stretch. Bring a light' : k.dark > .05 ? `Lighting is recorded on ${pc(1 - k.dark)} of the stretch` : 'The stretch is recorded as lit']] : [])])}${workWhere(r)}</div>`;
}
view.addEventListener('click', e => { const b = e.target.closest('button'), d = b?.dataset; if (!d?.w) return;
  if (d.w === 'anytrack') { icu.track = null; icu.msg = ''; workView(); }
  if (d.w === 'wthere' && icu.far) { const { t, i } = icu.far; icu.track = i; S.start = [t[1], t[2]]; S.startName = t[0]; keep(); off = [t[1], t[2]]; workFind(icu.cur, true); }
  if (d.w === 'work') { if (screen === 'plan') { icu.track = null; icu.ty = null; icu.form = false; } icu.msg = ''; go('work'); if (Date.now() - icu.at > 6e5) icuLoad(); }
  if (d.w === 'wkey') { const k = $('#ik').value.trim(); if (!/^[\x21-\x7e]{8,200}$/.test(k)) return tip('Paste the whole key first.'); icu.key = k; icu.list = null; icuLoad(); }
  if (d.w === 'wload') icuLoad(); if (d.w === 'wforget') { icu.key = ''; icu.list = null; icu.at = 0; icu.err = ''; icu.form = false; for (const k of ['icu', 'icuW', 'icuT']) localStorage.removeItem('gl:' + k); workView(); tip('Key and workouts removed from this phone.'); }
  if (d.w === 'wtrack') { const w = icu.list?.find(z => z.id === d.id); if (w) workFind(w, true); }
  if (d.w === 'wgo') { const w = icu.list?.find(z => z.id === d.id); if (w) workFind(w); } if (d.w === 'wfar') { icu.msg = ''; farScreen(); }
});
view.addEventListener('keydown', e => { if (e.target.id === 'ik' && e.key === 'Enter') view.querySelector('[data-w=wkey]').click(); });
// ---- the workout drawn on the map: where the fast parts and the recovery jogs fall, as distances along the route
const FAST = '#c2187a', JOG = '#f2b134';
function workParts(r) {
  const k = r.wk, T = (r.cum ||= cumul(r.P)).at(-1), end = Math.min(k.d1, T), o = []; if (k.parts) return k.parts;
  if (k.kind === 'hill') { const up = Math.min(k.len, k.w.rep / .95); for (let i = 0; i < k.n; i++) { const a = k.d0 + 2 * i * k.len; o.push({ a, b: a + up, n: i + 1 }, { a: a + 2 * k.len - up, b: a + 2 * k.len }); } while (o.length && o[o.length - 1].a > end - 30) o.pop(); }
  else { const seg = k.w.segs || Array.from({ length: 2 * k.w.n - 1 }, (_, i) => i % 2 ? [k.w.rec, 0] : [k.w.rep, 1]); let d = k.d0, n = 0; for (const [m, hard] of seg) { if (d >= end - 20) break; const b = Math.min(end, d + m); o.push({ a: d, b, ...(hard ? { n: ++n } : {}) }); d = b; } }
  return k.parts = o;
}
// The two directions sit side by side, each on the runner's right, so up and down the same hill stay apart.
function side(P, px) { const Q = []; for (const p of P) { const q = [sx(p[0]), sy(p[1])], z = Q[Q.length - 1]; if (!z || Math.hypot(q[0] - z[0], q[1] - z[1]) > 2) Q.push(q); } return Q.map((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - (b[1] - a[1]) / l * px, q[1] + (b[0] - a[0]) / l * px]; }); }
// Route arrows are left off the workout stretch, which has its own.
const onWork = (r, i) => { const k = r.wk; if (!k) return false; k.pts ||= new Set(r.P.filter((_, j) => r.cum[j] >= k.d0 - 1 && r.cum[j] <= k.d1 + 1).map(String)); return k.pts.has(String(r.P[i])) && k.pts.has(String(r.P[i - 1])); };
function workLines(r, C) {
  const L = workParts(r), one = r.wk.kind === 'track' || r.wk.laps > 0 && r.wk.laps <= 1, off = one ? 0 : 4.5, ink = (P, w, c) => { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); P.forEach((p, i) => i ? cx.lineTo(...p) : cx.moveTo(...p)); cx.stroke(); };
  const D = L.map(p => [p, side(p.g ||= slice(r, p.a, p.b), off)]).filter(z => z[1].length > 1).sort((a, b) => !!a[0].n - !!b[0].n); for (const [p] of D) line(p.g, one ? 12 : 21, C.bg);
  for (const [, P] of D) ink(P, 9, C.ink); for (const [p, P] of D) ink(P, 6, p.n ? FAST : JOG); for (const [p, P] of D) if (!p.n) ink(P, 2.5, JOG); // where a jog shares ground with a fast part, both show
  const put = []; cx.fillStyle = '#fff'; for (const [p, P] of D) { if (!p.n && P.length < 6) continue; const i = P.length >> 1, a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], m = P[i]; if (put.some(q => Math.hypot(q[0] - m[0], q[1] - m[1]) < 26)) continue; put.push(m); cx.save(); cx.translate(...m); cx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); cx.fillStyle = p.n ? '#fff' : '#13201b'; cx.beginPath(); cx.moveTo(4, 0); cx.lineTo(-3, -3.2); cx.lineTo(-3, 3.2); cx.closePath(); cx.fill(); cx.restore(); }
}
const runs = L => L.reduce((o, n) => { const z = o[o.length - 1]; z && z[1] === n - 1 ? z[1] = n : o.push([n, n]); return o; }, []).map(([a, b]) => a === b ? a : `${a}–${b}`).join(', ');
function workMarks(r, C) {
  const k = r.wk, T = r.cum.at(-1), L = workParts(r), put = [], boxes = []; cx.font = '700 13px Barlow,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  // beside the line, on whichever side has room
  const pill = (d, t, f, c, must) => { const p = at(r, d), q = at(r, Math.min(T, d + 15)), X = sx(p[0]), Y = sy(p[1]); if (!must && (X < 0 || Y < 0 || X > vw || Y > vh)) return; const w = cx.measureText(t).width + 14, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(p[1] - q[1]) / l, ny = -(q[0] - p[0]) / l * -1;
    for (const g of [1, -1, 1.7, -1.7]) { const x = Math.max(w / 2 + 5, Math.min(vw - w / 2 - (screen === 'detail' ? 58 : 5), X + nx * g * (w / 2 + 12))), y = Math.max(16, Math.min(vh - 16, Y + ny * g * 22)); if (boxes.some(b => Math.abs(b[0] - x) < (b[2] + w) / 2 + 2 && Math.abs(b[1] - y) < 24)) continue; boxes.push([x, y, w, d]); cx.lineWidth = 2; cx.strokeStyle = C.ink; cx.beginPath(); cx.moveTo(X, Y); cx.lineTo(x, y); cx.stroke(); cx.beginPath(); cx.roundRect(x - w / 2, y - 11, w, 22, 11); cx.fillStyle = f; cx.fill(); cx.strokeStyle = '#fff'; cx.stroke(); cx.fillStyle = c; cx.fillText(t, x, y + .5); return true; } };
  stepHits = boxes; if (screen === 'detail') { for (const p of L.filter(p => p.n)) { const q = at(r, p.a), X = sx(q[0]), Y = sy(q[1]), z = put.find(z => Math.hypot(z.X - X, z.Y - Y) < 30); z ? z.n.push(p.n) : put.push({ X, Y, d: p.a, n: [p.n] }); }
    for (const z of put) pill(z.d, k.kind === 'hill' ? `Up ×${z.n.length}` : L.filter(p => p.n).length === 1 ? 'Fast' : (put.length === 1 && z.n.length > 1 ? 'Fast ' : '') + runs(z.n), FAST, '#fff');
    if (k.long) pill(Math.min(k.d1, T) - 1, 'Fast ends', FAST, '#fff');
    if (k.kind === 'hill') pill(L[0].b, 'Jog down', JOG, '#13201b');
    for (const [a, b, t] of [[0, k.d0, k.w.long ? 'Easy' : 'Warmup'], [Math.min(k.d1, T), T, k.w.long ? k.w.cool > 300 ? 'Easy' : 'Jog home' : 'Cooldown']]) if ((b - a) * scale > 40) for (const f of [.5, .35, .65, .2, .8]) if (pill(a + (b - a) * f, t, C.bg, C.ink)) break; }
}
const wkey = c => `<svg width="28" height="10" aria-hidden="true"><line x1="3" y1="5" x2="25" y2="5" stroke="${c}" stroke-width="7" stroke-linecap="round"/></svg>`;
function workWhere(r) {
  const L = workParts(r), m = d => (d / MI).toFixed(r.wk.kind === 'hill' ? 2 : 1);
  return `<ul class="legend"><li>${wkey(FAST)}<span>${r.wk.kind === 'hill' ? 'Uphill repeats' : 'Fast'}</span></li>${L.some(p => !p.n) ? `<li>${wkey(JOG)}<span>${r.wk.w.long ? 'Easy between' : 'Recovery jog'}</span></li>` : ''}</ul>${r.wk.w.long && r.wk.w.n < 2 ? '' : det('d-reps', r.wk.w.long ? 'Where the fast miles fall' : 'Where each repeat falls', `<ol class="list">${L.filter(p => p.n).map(p => `<li>${r.wk.w.long ? 'Fast part' : 'Repeat'} ${p.n}: mile ${m(p.a)} to ${m(p.b)}</li>`).join('')}</ol><p class="dim">Approximate. Follow your watch for when each one starts and stops.</p>`)}`;
}
// After an edit, keep the marks if the workout stretch itself wasn't changed.
function workKeep(r, old) {
  if (!old.wk) return; const k = old.wk, near = d => { let b = 0; old.at.forEach((p, i) => { if (Math.abs(old.cum[p] - d) < Math.abs(old.cum[old.at[b]] - d)) b = i; }); return b; }, i0 = near(k.d0), i1 = near(k.d1), W = old.E.slice(i0, i1); if (!W.length) return;
  for (let i = 0; i + W.length <= r.E.length; i++) if (W.every((e, j) => r.E[i + j] === e)) { const d0 = r.cum[r.at[i]], d1 = r.cum[r.at[i + W.length]]; r.wk = { ...k, parts: null, pts: null, d0, d1, way: d0, home: r.cum.at(-1) - d1 }; return; }
}
const workSave = r => r.wk ? { wk: { ...r.wk, parts: null, pts: null, w: { ...r.wk.w, text: '' } } } : {};
// ---- website only: workouts typed, pasted or tapped in, for people with no plan in intervals.icu. "4 x 1 mile, 2 min jog" becomes steps, and the steps a workout like any planned one.
const TYU = { mi: MI, km: 1000, m: 1, s: 1 }, TYWARM = 1.5;
// One amount: "90 sec", "1 mile", "2:00", "400". Null when there is none.
function tyQty(t, unit) {
  let q = t.match(/(\d+):(\d\d)(?!\d)/); if (q) return { v: +q[1] * 60 + +q[2], u: 's', raw: q[0] };
  q = t.match(/(\d+)\s*(?:min(?:ute)?s?|')\s*(\d+)\s*(?:sec(?:ond)?s?|s\b|")/i); if (q) return { v: q[1] * 60 + +q[2], u: 's', raw: q[0] };
  q = t.match(/(\d+)\s+(\d)\/(\d)|(\d)\/(\d)|(\d*\.\d+|\d+)/); if (!q) return null;
  const n = q[1] ? +q[1] + q[2] / q[3] : q[4] ? q[4] / q[5] : +q[6], r = t.slice(q.index + q[0].length), z = r.match(/^[\s-]*(?:of an? |an? )?(kilomet(?:er|re)s?|kms?|k|miles?|mi|met(?:er|re)s?|mtrs?|minutes?|mins?|hours?|hrs?|hr|h|seconds?|secs?|s|m|'|")(?![a-z])/i);
  const w = (z ? z[1] : unit || (n >= 100 ? 'm' : '')).toLowerCase(), raw = q[0] + (z ? z[0] : ''); if (!w || !(n > 0)) return null;
  if (/^k/.test(w)) return { v: n, u: 'km', raw }; if (/^mi(l|$)/.test(w)) return { v: n, u: 'mi', raw }; if (/^h/.test(w)) return { v: n * 3600, u: 's', raw }; if (/^s|^"/.test(w)) return { v: n, u: 's', raw }; if (/^mi?n|^'/.test(w)) return { v: n * 60, u: 's', raw };
  return w === 'm' && n < 50 ? { v: n * 60, u: 's', raw } : { v: n, u: 'm', raw };
}
const tyM = (s, V) => s.u === 's' ? s.v * (s.k === 'f' ? 1.03 : .7) * V : s.v * TYU[s.u];
const TYPACE = /(?:\b(?:at|in)\s+|@\s*)?(?:\b(?:current|goal|race)\s+)?(?:\b(?:half[- ]marathon|marathon|half|threshold|tempo|critical velocity|vo2(?:\s*max)?|hmp|mp|lt2?|cv|race|goal|interval|mile|\d+(?:\.\d+)?\s*(?:k|km|mi|miles?))\b\s*(?:race\s*)?(?:pace|effort|speed)\b)|(?:\bat\s+|@\s*)(?:\d+(?:\.\d+)?\s*k\b|mile\b|[a-z]\b)(?! ?\d)|\b(?:half[- ]marathon|marathon|threshold|tempo|critical velocity|vo2(?:\s*max)?|hmp|mp|lt2|lt|cv|t[- ]pace|i[- ]pace|r[- ]pace|sprints?)\b/gi;
const TYFILL = /\b(?:x|of|on|off|at|a|an|the|and|in|to|for|with|then|by|my|run|running|reps?|repeats?|intervals?|workouts?|speed|session|between|btwn|each|every|all|pace|effort|hard|fast|strong|quick|flat|track|road|easy|steady|slow|jog|jogging|rest|recovery|recover|recoveries|rec|float|walk|walking|standing|warm|cool|up|down|back|warmup|warmups|cooldown|wu|cd|hills?|uphills?|climbs?|climbing|long|grade|gradient|incline|slope|total|same|after|before|half|finish|race|goal|time|km|mi|mile|miles|m|min|mins|minutes?|sec|secs|seconds?)\b/gi;
// What the words ask for: steps of warmup, fast, jog, easy and cooldown, plus what was filled in and what made no sense.
function tyRead(text) {
  const bad = []; let t = ' ' + String(text || '').slice(0, 1200).replace(/[×✕]/g, 'x').replace(/[–—−]/g, '-').replace(/[’‘′]/g, "'").replace(/[“”″]/g, '"').toLowerCase().replace(/\bw\/?u\b|\bwarm[\s-]?ups?\b/g, ' warmup ').replace(/\bc\/?d\b|\b(?:cool|warm)[\s-]?downs?\b/g, ' cooldown ').replace(/\s*(?:\bw\/|\bw\s+(?=\d)|\bwith\b)\s*/g, ', ');
  const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, sixty: 60, ninety: 90 }; t = t.replace(new RegExp('\\b(' + Object.keys(NUM).join('|') + ')\\b', 'g'), z => NUM[z]).replace(/\bhalf[- ](?:a )?mile\b/g, '0.5 mile').replace(/\b(\d+)\s*times\s*/g, '$1 x ').replace(/(\d+)\s*sets? of\s*(\d+\s*x[^;\n]*?)(?=,[^,\n]*\bsets?\b|[;\n]|$)/g, '$1 x ($2)');
  t = t.replace(/\bx\s*(?=(?:miles?|mi|km|k)\b)/g, 'x 1 ').replace(/(\d+(?:\.\d+)?\s*(?:mi(?:les?)?|k(?:m)?))\s*(?:(?:long|easy)\b(?:\s*run\b)?|run\b)?\s*[,:]\s*(?=\d+\s*x)/, (z, a) => /long/.test(z) || /\d\s*(?:mi(?:les?)?|km?)(?:\s+(?:easy|run))*\s+(?:with|w\/)\s*\d+\s*x/i.test(String(text)) ? a + ' total, ' : z).replace(/\blong(?: run)?\s*(?:of\s*|:\s*)?(\d+(?:\.\d+)?\s*(?:mi(?:les?)?|k(?:m)?)\b)(?=[^\n]*\dx|[^\n]*\d x)/, 'long, $1 total, ');
  const t0 = t; t = t.replace(/\b(?:no|skip)\s+(?:warmup|cooldown)\b/g, ' ');
  const hill = /\bhills?\b|\buphills?\b|\bclimbs?\b/.test(t), gr = t.match(/(\d+(?:\.\d+)?)\s*%?\s*(?:-|to)\s*(\d+(?:\.\d+)?)\s*%/), g1 = t.match(/(\d+(?:\.\d+)?)\s*%/); t = t.replace(/(?:at\s+|@\s*)?\d+(?:\.\d+)?\s*%?\s*(?:-|to)\s*\d+(?:\.\d+)?\s*%|(?:at\s+|@\s*)?\d+(?:\.\d+)?\s*%/g, ' ');
  const tot = t.match(/(\d+(?:\.\d+)?)\s*(mi(?:les?)?|k(?:m)?)\s+(?:in\s+)?(?:total|all)\b|\btotal\s*(?:of\s+|:\s*)?(\d+(?:\.\d+)?)\s*(mi(?:les?)?|k(?:m)?)\b/); let total = tot ? (tot[1] || tot[3]) * (/^k/.test(tot[2] || tot[4]) ? 1000 : MI) : 0; if (tot) t = t.replace(tot[0], ' ');
  t = t.replace(/(?:\bat\s+|@\s*)?\d+:\d\d(?:\s*-\s*\d+:\d\d)?\s*(?:(?:\/|per )\s*(?:mi(?:les?)?|k(?:m)?)\b(?:\s*pace)?|pace)|(?:\bat\s+|@\s*)\d+:\d\d(?:\s*-\s*\d+:\d\d)?/g, ' !! ').replace(TYPACE, ' !! ');
  // long runs: "14 miles, last 4 fast"
  const lr = t.match(/(\d+(?:\.\d+)?)\s*(mi(?:les?)?|k(?:m)?)?\b[^\d]*?\b(?:last|final|finish(?:ing)?|end(?:ing)?)\s+(\d+(?:\.\d+)?)\s*(mi(?:les?)?|k(?:m)?|min(?:ute)?s?)?\b/);
  if (lr && !/\dx|x\s*\d/.test(t)) { const u = /^k/.test(lr[2] || lr[4] || '') ? 'km' : 'mi', a = lr[1] * TYU[u], f = /^min/.test(lr[4] || '') ? { v: lr[3] * 60, u: 's' } : { v: +lr[3], u }, fm = f.u === 's' ? 0 : f.v * TYU[u]; if (a > fm) { const left = t.replace(lr[0], ' ').replace(/!!/g, ' ').replace(TYFILL, ' ').replace(/[^a-z0-9]+/g, ' ').trim(); return { steps: [{ k: 'w', v: a / TYU[u], u, less: f.u === 's' ? f.v : 0, g: 0 }, { k: 'f', ...f, g: 1 }].map((s, i) => i ? s : { ...s, v: +(s.v - fm / TYU[u]).toFixed(2) }), hill, grade: null, long: true, bad: left ? [left] : [], add: [] }; } }
  let gid = 0; const out = [], add = [];
  const split = s => { const o = []; let d = 0, c = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d = Math.max(0, d - 1); if (!d && /[,;\n+]/.test(ch)) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
  const isJog = c => /\b(?:jog\w*|rest|rec\w*|float|walk\w*|off|between|btwn|standing)\b/.test(c), left = (c, raws) => { let r = c; for (const z of raws) r = r.replace(z, ' '); r = r.replace(/!!/g, ' ').replace(/\b(\d+)\s*x\b/, ' ').replace(TYFILL, ' ').replace(/[^a-z0-9]+/g, ' ').trim(); if (r) bad.push(r); };
  const defJog = (r, up) => up ? { ...r } : r.u === 's' ? { v: r.v >= 180 ? 120 : Math.max(60, r.v), u: 's' } : { v: r.v * TYU[r.u] <= 600 ? 200 : 400, u: 'm' };
  function read(s, L) {
    let last = null; // the repeats a jog that follows belongs to
    s = s.replace(/\bon\s*[/&]\s*(?=\d)|\/\s*(?=\d+\s*(?:min|sec|s|m)?\w*\s*(?:off|jog|rest|easy))/g, ' on, ').replace(/\bthen\b/g, ',').replace(/((?:\d+(?:\.\d+)?\s*-\s*){2,})(\d+(?:\.\d+)?)\s*([a-z]+)?/g, (_, a, b, u) => (a + b).split('-').map(n => n.trim() + ' ' + (/^(?:k|km|mi|miles?|m|meters?|metres?|min|mins|minutes?|sec|secs|seconds?)$/.test(u || '') ? u : '')).join(', ') + (/^(?:k|km|mi|miles?|m|meters?|metres?|min|mins|minutes?|sec|secs|seconds?)$/.test(u || '') ? '' : ' ' + (u || ''))).replace(/(\bx\s*\d+(?:\.\d+)?\s*(?:[a-z]+|'|")?)\s+(?=\d+(?::\d\d)?\s*(?:[a-z]+|'|")?\s*(?:jog|rest|rec|easy|float|walk|off))/g, '$1, ').replace(/(\d+\s*x\s*[^,(]*?\d[^,(]*?)\(([^()]*(?:jog|rest|rec|float|walk|off|easy)[^()]*)\)/g, '$1, $2');
    const C = split(s).map(c => c.trim()).filter(c => c.replace(/!!/g, '').trim() || /!!/.test(c));
    // "400, 800, 1200 m": a number with no unit takes the next one's
    for (let i = C.length - 2; i >= 0; i--) if (/^\d+(?:\.\d+)?$/.test(C[i]) && +C[i] < 100) { const z = tyQty(C[i + 1]); if (z) C[i] += ' ' + (z.u === 's' ? /sec|\ds\b/.test(z.raw) ? 'sec' : 'min' : z.u); }
    for (const c of C) {
      const par = c.match(/(\d+)\s*x\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)/); if (par) { const n = Math.min(40, +par[1]), G = []; read(par[2], G); const tail = G[G.length - 1]; for (let i = 0; i < n; i++) L.push(...G.map(z => ({ ...z }))); last = { set: G.length, n, L, end: L.length, tail }; left(c, [par[0]]); continue; }
      const q0 = c.match(/(\d+)\s*x\s*(?=[\d.])/), body = q0 ? c.slice(q0.index + q0[0].length) : c, a = tyQty(body); 
      if (q0 && a) { const n = Math.min(60, +q0[1]), k = isJog(body) ? 'j' : 'f', g = ++gid, j = ++gid; if (n < 1) { bad.push(c); continue; } const i0 = L.length; for (let i = 0; i < n; i++) { L.push({ k, v: a.v, u: a.u, g }); if (i < n - 1) L.push({ k: 'j', ...defJog(a, hill), g: j, d: 1 }); } last = { n, L, i0, end: L.length, j, a }; left(c, [q0[0], a.raw]); continue; }
      if (q0 || /^\d+\s*x/.test(c)) { bad.push(c.replace(/!!/g, '').trim()); continue; }
      if (/\bwarmup\b|\bcooldown\b/.test(c)) { const w = /\bwarmup\b/.test(c), d = /\bcooldown\b/.test(c), z = a || { v: TYWARM, u: 'mi' }; if (a) left(c, [a.raw]); else add.push(w ? 'warm' : 'cool'); if (w) L.unshift({ k: 'w', v: z.v, u: z.u, g: ++gid }); if (d) L.push({ k: 'c', v: z.v, u: z.u, g: ++gid }); continue; }
      if (last && (isJog(c) || a && last.n > 1 && !last.jogged && /\beasy\b/.test(c) && (a.u === 's' ? a.v <= 600 : a.v * TYU[a.u] < 1600))) { const B = last.L; if (!a) { left(c, []); if (last.j) for (const z of B) if (z.g === last.j) { delete z.d; if (/\bdown\b/.test(c)) Object.assign(z, { v: last.a.v, u: last.a.u }); } continue; } left(c.replace(/\bsets?\b/, ' '), [a.raw]);
        if (last.set) { const z = { k: 'j', v: a.v, u: a.u, g: ++gid }, from = last.end - last.set * last.n; for (let i = last.n - 1; i > 0; i--) { const p = from + i * last.set; if (B[p - 1]?.k === 'j') B[p - 1] = { ...z }; else B.splice(p, 0, { ...z }); } last = null; }
        else if (last.n > 1 && !last.jogged) { for (const z of B) if (z.g === last.j) { z.v = a.v; z.u = a.u; delete z.d; } last.jogged = true; }
        else L.push({ k: 'j', v: a.v, u: a.u, g: ++gid }); continue; }
      if (!a) { left(c, []); continue; }
      const k = isJog(c) ? 'j' : /\beasy\b|\bsteady\b|\bslow\b/.test(c) ? 'e' : /!!|\bfast\b|\bhard\b|\bstrong\b|\bon\b/.test(c) ? 'f' : '?'; left(c, [a.raw]); L.push({ k, v: a.v, u: a.u, g: ++gid }); if (k === 'j' && last) last = null; else if (k !== 'j') last = { n: 1, L, i0: L.length - 1, end: L.length };
    }
  }
  read(t.replace(/\bbetween sets\b/g, ' set jog ').replace(/\bset (?:rest|recovery)\b/g, ' set jog '), out);
  // a plain distance at either end of real repeats is the warmup or cooldown; anywhere else it's fast
  const some = out.some(s => s.k === 'f'); out.forEach((s, i) => { if (s.k === '?') s.k = some && i === 0 ? 'w' : some && i === out.length - 1 ? 'c' : 'f'; if (s.k === 'e') s.k = i === 0 ? 'w' : i === out.length - 1 ? 'c' : 'j'; });
  let after = null; while (out.length && out[out.length - 1].k === 'j') { const z = out[out.length - 1]; if (some && out.length > 1 && z.u !== 's' && z.v * TYU[z.u] >= 1600) z.k = 'c'; else after = out.pop(); if (z.k === 'c') break; }
  // fast parts written one after another get a jog between them, unless one is just a change of pace
  const plain = out.filter(s => s.k === 'f').length > 1; if (plain) for (let i = out.length - 1; i > 0; i--) if (out[i].k === 'f' && out[i - 1].k === 'f') { out.splice(i, 0, after ? { k: 'j', v: after.v, u: after.u, g: 9e3 } : { k: 'j', ...defJog(out[i - 1], hill), g: 9e3, d: 1 }); }
  if (!out.some(s => s.k === 'f')) return { steps: [], hill, bad, add, easy: out.length > 0 };
  if (out.some(s => s.d)) add.push('jog');
  const none = k => (k === 'w' ? /\bno\s+warmup\b/ : /\bno\s+cooldown\b/).test(t0); const isLong = /\blong\b/i.test(String(text)), V = 3.8, sum = out.reduce((q, s) => q + tyM(s, V), 0), rest = total > sum ? (total - sum) / MI : 0, W = out.some(s => s.k === 'w'), K = out.some(s => s.k === 'c'), near = m => Math.max(.25, Math.round(m * 4) / 4), c = K ? 0 : !rest ? TYWARM : isLong ? Math.min(1, rest / 4) : W ? rest : rest / 2;
  if (!W && !none('w')) { out.unshift({ k: 'w', v: near(rest ? rest - c : TYWARM), u: 'mi', g: 9001 }); if (!rest) add.push('warm'); } if (!K && !none('c')) { out.push({ k: 'c', v: near(c), u: 'mi', g: 9002 }); if (!rest) add.push('cool'); }
  return { steps: out, hill, grade: gr ? [+gr[1], +gr[2]] : g1 ? [g1[1] - 1, +g1[1] + 1] : null, long: isLong, bad, add: [...new Set(add)] };
}
const tyAmt = s => { if (s.u !== 's') return s.u === 'mi' ? `${+s.v.toFixed(2)} ${s.v === 1 ? 'mile' : 'mi'}` : `${+s.v.toFixed(2)} ${s.u}`; if (s.v >= 120 || s.v === 60 && s.k !== 'f') return s.v % 60 ? `${Math.floor(s.v / 60)}:${String(Math.round(s.v % 60)).padStart(2, '0')}` : s.v / 60 + ' min'; return s.v + ' sec'; };
// The steps back in words, so the box always says what the bars show.
function tyWrite(P, hill, grade) {
  const o = [], same = (a, b) => a && b && a.v === b.v && a.u === b.u, F = P.map((s, i) => s.k === 'f' ? i : -1).filter(i => i >= 0), w = P.find(s => s.k === 'w'), c = P.find(s => s.k === 'c'), usual = s => s.u === 'mi' && s.v === TYWARM, up = hill ? ' hill' + (grade ? ` at ${grade.join('-')}%` : '') : ''; if (w && !usual(w)) o.push(tyAmt(w) + ' warmup'); if (!w) o.push('no warmup');
  for (let i = 0; i < F.length;) { const f = P[F[i]], gap = q => P.slice(F[q] + 1, F[q + 1] ?? 0), jog = gap(i); let n = 1; while (i + n < F.length && same(P[F[i + n]], f) && gap(i + n - 1).length === 1 && jog.length === 1 && same(gap(i + n - 1)[0], jog[0])) n++;
    o.push((n > 1 ? n + ' x ' : '') + tyAmt(f) + (hill ? up : n > 1 ? '' : ' fast')); if (n > 1) o.push(tyAmt(jog[0]) + ' jog'); if (i + n < F.length) for (const z of gap(i + n - 1)) o.push(tyAmt(z) + ' jog'); i += n; }
  if (c && !usual(c)) o.push(tyAmt(c) + ' cooldown'); if (!c) o.push('no cooldown'); return o.join(', ');
}
// The steps as a workout like the ones read from a calendar.
function tyWork(T) {
  const P = T.steps, V = MI / (S.pace * 60) / .75, J = []; if (!P.some(s => s.k === 'f')) return null; for (const s of P) { const m = Math.max(0, tyM(s, V) - (s.less ? s.less * 1.03 * V : 0)), hard = s.k === 'f', p = J[J.length - 1]; p && p.hard === hard ? p.m += m : J.push({ m, hard, t: s.u === 's' }); }
  const H = J.filter(s => s.hard), a = J.findIndex(s => s.hard), b = J.findLastIndex(s => s.hard), sum = l => l.reduce((q, s) => q + s.m, 0), n = H.length, hard = sum(H), span = sum(J.slice(a, b + 1)), warm = sum(J.slice(0, a)), cool = sum(J.slice(b + 1)), miles = sum(J) / MI, timed = H[0].t; let rep = Math.max(...H.map(s => s.m)); if (T.hill && timed) rep *= .9;
  const kind = T.hill ? n > 1 && rep < 2500 ? 'hill' : 'hilly' : 'fast', at = runAt(), two = v => String(v).padStart(2, '0'), F = P.filter(s => s.k === 'f'), alike = F.every(f => f.v === F[0].v && f.u === F[0].u);
  return { timed, long: kind === 'fast' && rep >= 180 && hard < miles * MI * .8 && (!!T.long || miles >= 11 || warm >= 8000), mix: n > 1 && Math.min(...H.map(s => s.m)) < rep * .85, hard, id: 'typed', name: alike && !T.long ? (F.length > 1 ? F.length + ' × ' : '') + tyAmt(F[0]) + (T.hill ? ' hill' : F.length > 1 ? '' : ' fast') : `${miles.toFixed(1)} mi ${T.long ? 'long run' : 'workout'}`, date: `${isoDay(at)}T${two(at.getHours())}:${two(at.getMinutes())}:00`, kind, n, rep, rec: n > 1 ? (span - hard) / (n - 1) : 0, span, warm, cool, miles, grade: T.grade || [4, 8], graded: !!T.grade, segs: J.slice(a, b + 1).map(s => [Math.round(s.m), +s.hard, s.hard ? 1.03 : .7]), loc: '', lap: false, text: '', ...(alike ? { each: tyAmt(F[0]) } : {}) };
}
// ---- the screen: one box, common workouts under it, then bars to tap
const TYCOMMON = ['4 x 1 mile', '6 x 800 m', '10 x 400 m', '20 min tempo', '8 x 60 sec hill', '6 x 3 min hill'], tyX = t => esc(t.replace(/(\d) x (?=\d)/g, '$1 × '));
function tySet(text) { icu.msg = ''; icu.far = null; if (!text.trim()) { icu.ty = null; return; } const T = tyRead(text); icu.ty = { ...T, text, sel: Math.max(0, T.steps.findIndex(s => s.k === 'f')), one: false }; }
const tyMates = T => { const z = T.steps[T.sel]; return z ? T.steps.map((s, i) => s.k === z.k && s.g === z.g ? i : -1).filter(i => i >= 0) : []; };
// A run of the same repeats with nothing fast in between can grow or shrink.
const tyRow = (T, L) => { const a = L[0], b = L[L.length - 1]; return T.steps.slice(a, b + 1).filter(s => s.k === 'f').length === L.length; };
function tyTiles() {
  const L = [...LS.get('tyrec', []), ...TYCOMMON].filter((t, i, A) => A.indexOf(t) === i).slice(0, 6);
  return `<div class="tyg">${L.map(t => { const w = tyWork(tyRead(t)); return w ? `<button class="tyt" data-w="tytap" data-tt="${esc(t)}"><span><b>${tyX(t).replace(/(\d) sec\b/g, '$1 s')}</b><small>${w.miles.toFixed(1)} mi</small></span>${wbar(w)}</button>` : ''; }).join('')}</div><p class="dim">Mixed ones work too: 3 × 1 mile, 4 × 200 m</p>${icu.key ? '' : '<button class="alt" data-w="tyicu" style="width:100%">Use my intervals.icu calendar</button>'}`;
}
function tyBody(T) {
  const w = tyWork(T), bad = T.bad.length ? `<p class="w" role="status">Left out, not understood: ${T.bad.map(b => `“${esc(b)}”`).join(', ')}</p>` : '';
  if (!w) return `${bad}<p class="dim">${T.easy ? 'That’s an easy run. Plan a run finds those.' : 'Try 4 x 1 mile, 2 min jog'}</p>`;
  const V = MI / (S.pace * 60) / .75, z = T.steps[T.sel], M8 = tyMates(T), many = M8.length > 1, on = T.one ? [T.sel] : M8, st = (word, v, k) => `<div class="tyr"><span>${word}</span><button class="tys" data-w="tystep" data-tk="${k}" data-td="-1" aria-label="Less, ${word}">−</button>${k === 'n' ? `<b>${v}</b>` : `<button class="tyv" data-w="tytype" aria-label="${word}: ${v}. Type it">${v}</button>`}<button class="tys" data-w="tystep" data-tk="${k}" data-td="1" aria-label="More, ${word}">+</button></div>`, word = { w: T.long ? 'Easy first' : 'Warmup', c: T.long ? 'Easy home' : 'Cooldown', j: many && !T.one ? 'Each jog' : 'This jog', f: many && !T.one ? 'Each one' : many ? 'This one' : 'Fast part' }[z.k], add = [T.add.includes('warm') && T.add.includes('cool') ? 'warmup and cooldown' : T.add.includes('warm') ? 'warmup' : T.add.includes('cool') ? 'cooldown' : '', T.add.includes('jog') ? 'jogs' : ''].filter(Boolean).join(', ');
  return `<div class="wbar pick tyc${w.kind === 'fast' ? '' : ' up'}" role="group" aria-label="${asks(w)}">${T.steps.map((s, i) => { const x = Math.max(0, tyM(s, V) - (s.less ? s.less * 1.03 * V : 0)); return `<i class="${{ f: 'f', j: 'j' }[s.k] || 'e'}${on.includes(i) ? ' cur' : ''}" data-ti="${i}" role="button" tabindex="0" aria-label="${{ w: 'Warmup', c: 'Cooldown', j: 'Jog', f: 'Fast' }[s.k]}, ${tyAmt(s)}" style="flex-grow:${Math.round(x)}${s.k === 'f' ? ';height:92%' : ''}"></i>`; }).join('')}</div>
  <div class="tyb">${z.k === 'f' && !T.one && tyRow(T, M8) ? st('Repeats', M8.length, 'n') : ''}${st(word, tyAmt(z), 'v')}${many ? `<div class="seg" role="group" aria-label="Change">${[[0, `All ${M8.length}`], [1, 'Just this one']].map(([k, n]) => `<button data-w="tyone" data-tk="${k}" aria-pressed="${!!k === T.one}">${n}</button>`).join('')}</div>` : ''}</div>
  ${bad}<p class="dim">Tap any bar to change it. <b>${w.miles.toFixed(1)} mi in all</b>${add ? `<br>Added for you: ${add}` : ''}</p>${T.hill && w.kind === 'hilly' ? '<p class="dim">Too long to repeat on one hill here, so this looks for a hilly loop.</p>' : ''}
  <button class="go" data-w="tygo" ${busy ? 'disabled' : ''}>${busy ? 'Looking…' : w.kind === 'hill' ? 'Find a hill' : w.kind === 'hilly' ? 'Find a hilly loop' : icu.track != null ? 'Do it on this track' : w.long ? 'Find a route' : 'Find a flat path'}</button>`;
}
const tyShow = () => { const b = $('#tyb'); if (b) b.innerHTML = icu.ty ? tyBody(icu.ty) : icu.key && !icu.common ? workList() : tyTiles(); };
// Changing a bar rewrites the words in the box.
function tyEdit(f) { const T = icu.ty; f(T); T.add = T.add.filter(k => k === 'jog' ? T.steps.some(s => s.d) : T.steps.some(s => s.k === k[0] && s.g > 9000)); T.long = T.long && T.steps.some(s => s.k !== 'f'); for (const s of T.steps) if (s.less) { const V = MI / (S.pace * 60) / .75; s.v = +Math.max(.25, s.v - s.less * 1.03 * V / TYU[s.u]).toFixed(2); delete s.less; } T.text = tyWrite(T.steps, T.hill, T.grade); T.bad = []; icu.msg = ''; const q = $('#tyq'); if (q) { q.value = T.text; tySize(q); } tyShow(); }
const tySize = q => { q.style.height = '0'; q.style.height = Math.min(120, q.scrollHeight) + 'px'; };
const tyStep = (s, d) => { const g = s.u === 'mi' ? s.v + (d < 0 ? -.01 : 0) < 1 && s.k !== 'w' && s.k !== 'c' ? .25 : .5 : s.u === 'km' ? .5 : s.u === 'm' ? s.v + (d < 0 ? -1 : 0) < 1000 ? 100 : 200 : s.v + (d < 0 ? -1 : 0) < 120 ? 15 : s.v + (d < 0 ? -1 : 0) < 300 ? 30 : 60, v = (d > 0 ? Math.floor(s.v / g + 1e-6) + 1 : Math.ceil(s.v / g - 1e-6) - 1) * g; return Math.max(s.u === 'mi' ? .25 : s.u === 'km' ? .5 : s.u === 'm' ? 100 : 15, Math.min(s.u === 'mi' ? 20 : s.u === 'km' ? 30 : s.u === 'm' ? 5000 : 7200, v)); };
function tyPut(v, u) { tyEdit(T => { const L = T.one ? [T.sel] : tyMates(T); for (const i of L) { const s = T.steps[i]; delete s.d; delete s.less; s.v = v; s.u = u; if (s.g > 9000) s.g -= 1000; } }); }
view.addEventListener('input', e => { if (e.target.id !== 'tyq') return; tySize(e.target); tySet(e.target.value); view.querySelectorAll('.w[role=alert],[data-w=wfar],[data-w=wthere]').forEach(z => z.remove()); tyShow(); });
view.addEventListener('keydown', e => {
  if (e.target.id === 'tyq' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.target.blur(); }
  if (e.target.id === 'tyn' && e.key === 'Enter') e.target.blur(); if (e.target.dataset?.ti && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); icu.ty.sel = +e.target.dataset.ti; icu.ty.one = false; tyShow(); }
});
view.addEventListener('focusout', e => { if (e.target.id !== 'tyn' || !icu.ty) return; const s = icu.ty.steps[icu.ty.sel], q = tyQty(e.target.value.toLowerCase(), s.u === 's' ? s.v < 120 && s.v !== 60 ? 'sec' : 'min' : s.u); if (q && q.v * TYU[q.u] >= (q.u === 's' ? 5 : 50) && q.v * TYU[q.u] <= (q.u === 's' ? 14400 : 48000)) tyPut(q.v, q.u); else tyShow(); });
view.addEventListener('click', e => {
  const c = e.target.closest('.tyc'); if (c && icu.ty) { let b = null, m = 1e9; for (const i of c.children) { const r = i.getBoundingClientRect(), d = Math.max(r.left - e.clientX, e.clientX - r.right, 0); if (d < m) { m = d; b = i; } } const i = +b.dataset.ti, T = icu.ty; if (T.one && T.steps[i].g !== T.steps[T.sel].g) T.one = false; T.sel = i; return tyShow(); }
  const b = e.target.closest('button'), d = b?.dataset; if (!d?.w) return; const T = icu.ty;
  if (d.w === 'tytap') { tySet(d.tt); workView(); }
  if (d.w === 'tyclear') { icu.ty = null; icu.form = false; icu.msg = ''; workView(); }
  if (d.w === 'tyicu') { icu.form = true; workView(); }
  if (d.w === 'tytab') { icu.common = d.tk === '1'; workView(); }
  if (!T) return;
  if (d.w === 'tyone') { T.one = d.tk === '1'; tyShow(); }
  if (d.w === 'tytype') { const v = tyAmt(T.steps[T.sel]); b.outerHTML = `<input class="tyv" id="tyn" value="${v}" enterkeyhint="done" autocomplete="off" aria-label="Type an amount, such as 90 sec or 400 m">`; const n = $('#tyn'); n.focus(); n.select(); }
  if (d.w === 'tystep' && d.tk === 'v') { const s = T.steps[T.sel]; tyPut(+tyStep(s, +d.td).toFixed(2), s.u); }
  if (d.w === 'tystep' && d.tk === 'n') tyEdit(T => { const L = tyMates(T), z = L[L.length - 1], P = T.steps; if (+d.td > 0) { if (L.length >= 40) return; const f = { ...P[z] }, j = L.length > 1 ? { ...P[z - 1] } : { k: 'j', ...(T.hill ? { v: f.v, u: f.u } : f.u === 's' ? { v: f.v >= 180 ? 120 : Math.max(60, f.v), u: 's' } : { v: f.v * TYU[f.u] <= 600 ? 200 : 400, u: 'm' }), g: 7000 + z, d: 1 }; P.splice(z + 1, 0, j, f); } else if (L.length > 1) { const a = P.slice(0, z).findLastIndex(s => s.k === 'f'); P.splice(a + 1, z - a); if (T.sel >= P.length || P[T.sel].k !== 'f') T.sel = L[0]; } });
  if (d.w === 'tygo') { const w = tyWork(T); if (!w || busy) return; LS.set('tyrec', [T.text.trim(), ...LS.get('tyrec', []).filter(t => t !== T.text.trim())].slice(0, 3)); workFind(w, icu.track != null && w.kind === 'fast'); }
});
// ---- website only: running tracks as a place for a speed workout. Their laps are added to the map's network when it loads so a route can use them.
const TRACKS = {"brooklyn":[{"lap":400,"sure":1,"lit":"","surf":"rubber","ring":[-162,15678,-6,10,-9,10,-9,8,-12,6,-11,4,-13,1,-12,0,-13,-3,-11,-4,-11,-7,-9,-9,-8,-10,-6,-11,-3,-12,-2,-12,1,-13,2,-12,1,-13,2,-12,1,-12,2,-12,1,-13,2,-12,1,-12,2,-13,1,-12,2,-12,1,-12,2,-13,1,-12,3,-12,4,-12,7,-11,8,-9,10,-8,11,-6,12,-4,12,-2,13,1,12,2,12,5,10,7,10,9,7,10,6,11,3,12,2,12,0,13,-2,12,-1,12,-2,13,-1,12,-2,12,-1,13,-2,12,-1,12,-2,12,-2,13,-1,12,-2,12,-1,13,-2,12,-2,12]},{"lap":400,"sure":0,"lit":"no","surf":"artificial_turf","ring":[13221,19056,-7,-10,-6,-10,-5,-11,-3,-12,0,-12,1,-12,3,-12,4,-10,8,-10,7,-9,10,-6,11,-5,12,-3,12,-2,12,2,12,2,12,5,12,4,12,5,12,5,13,4,12,5,12,5,12,5,13,4,12,5,12,5,12,4,12,5,12,5,11,7,10,7,8,7,6,11,5,11,4,12,0,12,-1,11,-4,12,-6,10,-7,11,-8,9,-9,7,-10,5,-12,2,-12,0,-12,0,-11,-4,-13,-5,-12,-4,-12,-5,-12,-5,-13,-4,-12,-5,-12,-4,-13,-5,-12,-5,-12,-4,-12,-5,-13,-4,-12,-5,-12,-5,-12,-4]},{"lap":400,"sure":1,"lit":"","surf":"","ring":[11187,15618,1,12,-1,12,-3,12,-6,12,-8,9,-10,8,-11,6,-12,4,-12,1,-13,-2,-12,-3,-11,-6,-10,-8,-7,-10,-6,-11,-3,-12,-3,-12,-3,-13,-2,-12,-3,-12,-3,-12,-2,-12,-3,-12,-3,-13,-2,-12,-3,-12,-2,-12,-3,-12,-3,-12,-2,-12,-3,-13,-2,-12,-2,-12,1,-13,4,-12,6,-11,8,-9,10,-8,11,-6,12,-4,12,-1,12,1,12,4,11,6,10,8,8,10,6,11,3,12,3,12,2,12,3,12,3,13,2,12,3,12,3,12,2,12,3,12,2,13,3,12,3,12,2,12,3,12,3,12]},{"lap":400,"sure":1,"lit":"","surf":"tartan","ring":[3049,6168,13,-1,12,-1,12,-1,13,-1,12,-1,12,0,13,-1,12,-1,12,-1,13,-1,12,-1,12,-1,13,-1,12,0,13,2,12,4,11,6,10,7,8,9,8,10,6,11,3,12,2,13,-1,12,-2,13,-6,11,-5,11,-9,9,-9,9,-11,6,-12,4,-12,4,-12,1,-13,1,-12,1,-12,0,-13,1,-12,1,-12,1,-13,1,-12,1,-12,1,-13,0,-12,1,-13,1,-12,1,-12,-2,-13,-4,-11,-5,-10,-8,-9,-9,-7,-10,-4,-11,-4,-12,-2,-13,0,-12,2,-13,5,-11,7,-11,8,-9,10,-9,10,-6,12,-5]},{"lap":400,"sure":1,"lit":"","surf":"","ring":[13197,1822,6,-11,6,-11,6,-10,6,-11,6,-10,6,-11,6,-10,6,-11,6,-10,9,-10,12,-6,13,-3,13,0,12,5,11,6,11,5,12,7,1,10,8,5,10,6,10,6,11,6,10,6,11,6,10,6,12,7,6,11,4,12,3,12,3,11,3,12,3,12,3,11,4,13,-1,13,-7,11,-6,10,-6,11,-7,10,-6,11,-8,10,-13,6,-12,2,-13,1,-13,-4,-11,-6,-10,-6,-11,-6,-10,-6,-11,-6,-10,-6,-11,-6,-10,-6,-11,-6,-10,-6,-11,-6,-10,-6,-11,-6,-10,-6,-11,-8,-7,-12,-3,-12,-2,-13]},{"lap":400,"sure":1,"lit":"","surf":"","ring":[-1641,-6222,1,-12,2,-12,2,-13,2,-12,1,-12,2,-13,2,-12,2,-13,1,-12,2,-12,2,-13,2,-12,1,-12,2,-13,2,-12,2,-12,2,-13,1,-12,3,-12,4,-12,7,-10,10,-8,11,-6,12,-3,13,0,12,3,11,6,9,8,8,10,4,12,2,12,0,13,-2,12,-2,12,-2,13,-1,12,-2,12,-2,13,-2,12,-1,12,-2,13,-2,12,-2,13,-1,12,-2,12,-2,13,-2,12,-1,12,-2,13,-2,12,-2,12,-5,12,-8,10,-9,8,-11,6,-12,2,-13,0,-12,-3,-11,-5,-9,-9,-8,-9,-5,-12,-1,-12]},{"lap":355,"sure":1,"lit":"","surf":"","ring":[-3320,7321,6,-9,10,-5,11,0,11,2,11,1,11,2,11,2,11,1,11,3,8,8,4,10,-2,12,-2,10,-1,11,-2,11,-1,11,-2,11,-2,11,-1,11,-2,10,-2,11,-1,11,-2,11,-1,11,-2,11,-2,11,-1,10,-2,11,-2,11,-1,11,-2,11,-2,11,-6,9,-10,5,-11,0,-11,-2,-11,-1,-11,-2,-11,-2,-11,-1,-10,-3,-9,-7,-3,-11,1,-11,2,-11,1,-11,2,-11,2,-11,1,-11,2,-11,2,-10,1,-11,2,-11,1,-11,2,-11,2,-11,1,-11,2,-10,2,-11,1,-11,2,-11,1,-11,2,-11]},{"lap":320,"sure":1,"lit":"","surf":"tartan","ring":[937,1772,2,-10,3,-9,5,-9,5,-9,7,-7,8,-6,9,-4,10,-4,9,-2,10,0,10,1,10,2,9,4,9,5,7,7,7,7,5,9,4,9,3,10,1,10,0,10,-1,10,-1,10,0,9,-1,10,-1,10,-1,10,-1,10,0,10,-1,10,-1,10,-1,9,-1,10,-4,10,-4,9,-6,8,-7,7,-8,6,-9,5,-9,4,-10,2,-10,0,-10,-1,-10,-3,-9,-3,-8,-6,-8,-6,-6,-8,-6,-8,-4,-10,-2,-9,-1,-10,1,-10,0,-10,1,-10,1,-10,0,-10,1,-10,1,-10,0,-9,1,-10,1,-10,0,-10]},{"lap":400,"sure":1,"lit":"","surf":"mondotrack","ring":[10505,1949,11,6,11,7,10,6,11,6,11,6,11,6,11,6,11,6,11,6,10,6,11,6,11,6,11,7,11,6,11,6,10,6,11,7,8,9,7,10,5,12,2,13,0,12,-3,12,-5,12,-7,10,-9,9,-11,6,-11,5,-12,2,-13,0,-12,-3,-12,-5,-11,-6,-10,-6,-11,-6,-11,-6,-11,-6,-11,-6,-11,-7,-10,-6,-11,-6,-11,-6,-11,-6,-11,-6,-11,-6,-10,-6,-11,-7,-11,-6,-10,-7,-9,-9,-7,-10,-4,-12,-3,-12,0,-13,3,-12,5,-12,7,-10,9,-9,11,-6,11,-5,13,-2,12,0,12,3]},{"lap":400,"sure":1,"lit":"yes","surf":"","ring":[-12898,-8802,12,-4,12,-4,11,-3,12,-4,12,-4,12,-4,12,-3,12,-4,12,-4,11,-3,12,-4,12,-4,12,-4,12,-3,12,-3,13,1,12,2,12,4,11,6,10,8,8,9,6,11,4,12,3,12,0,13,-2,12,-4,12,-6,11,-8,9,-10,8,-11,7,-11,4,-12,4,-12,4,-12,3,-12,4,-12,4,-11,4,-12,3,-12,4,-12,4,-12,4,-12,3,-12,4,-11,4,-12,3,-13,3,-12,0,-12,-2,-12,-4,-11,-6,-10,-8,-8,-10,-6,-10,-5,-12,-2,-13,0,-12,2,-12,4,-12,6,-11,8,-10,9,-8,11,-7]},{"lap":400,"sure":1,"lit":"","surf":"","ring":[-5079,-13658,2,-13,2,-12,2,-12,1,-13,2,-12,2,-12,2,-13,1,-12,2,-12,2,-13,2,-12,1,-12,2,-13,2,-12,2,-12,2,-13,4,-12,6,-11,8,-9,10,-8,11,-6,11,-4,13,-1,12,1,12,3,12,5,10,7,8,10,7,10,5,12,2,12,0,12,-1,13,-2,12,-2,12,-2,13,-1,12,-2,12,-2,13,-2,12,-2,12,-1,13,-2,12,-2,12,-2,13,-1,12,-2,12,-2,13,-4,12,-6,10,-9,10,-9,8,-11,6,-12,4,-12,1,-13,0,-12,-4,-11,-5,-10,-7,-9,-9,-7,-11,-4,-12,-3,-12]},{"lap":400,"sure":1,"lit":"","surf":"","ring":[2000,13385,12,3,11,6,10,8,8,9,6,11,4,12,2,12,2,13,0,12,-2,13,-2,12,-4,12,-5,11,-7,11,-7,10,-10,8,-11,6,-12,4,-12,1,-13,-1,-12,-2,-12,-2,-13,-1,-12,-2,-12,-1,-13,-2,-12,-1,-12,-2,-13,-1,-12,-2,-12,-2,-13,-1,-12,-3,-11,-5,-10,-9,-8,-9,-5,-11,-4,-12,-3,-12,-1,-13,-1,-12,2,-13,2,-12,4,-12,5,-11,7,-11,7,-10,10,-8,11,-6,12,-4,12,-1,13,1,12,2,12,2,13,1,12,2,12,1,13,2,12,1,12,2,13,2,12,1,12,2]},{"lap":400,"sure":1,"lit":"yes","surf":"mondotrack","ring":[-7966,-15620,2,-12,2,-12,2,-13,1,-12,2,-12,2,-13,2,-12,2,-12,1,-13,2,-12,2,-12,2,-12,1,-13,2,-12,4,-12,5,-11,8,-10,9,-9,10,-7,11,-6,12,-3,13,-1,12,1,13,3,11,6,10,7,9,9,7,10,6,11,3,12,2,12,0,13,-2,12,-1,13,-2,12,-2,12,-2,13,-2,12,-2,12,-1,12,-2,13,-2,12,-2,12,-2,13,-2,12,-2,12,-3,12,-6,11,-7,11,-9,8,-10,7,-12,6,-12,3,-12,1,-13,-1,-12,-3,-11,-6,-11,-7,-9,-8,-7,-11,-5,-11,-4,-12,-1,-12]},{"lap":365,"sure":1,"lit":"yes","surf":"tartan","ring":[-3280,-14847,-11,-3,-10,-5,-9,-7,-6,-10,-3,-11,-2,-11,-2,-11,-2,-11,-2,-12,-2,-11,-2,-11,-2,-11,-2,-11,-2,-11,-2,-12,-2,-11,-2,-11,-2,-11,-2,-11,-2,-11,-2,-12,0,-11,3,-11,6,-10,8,-8,10,-5,11,-3,12,-2,11,-2,11,-2,11,-2,12,-1,11,2,10,6,9,7,6,10,3,11,2,11,2,11,2,11,2,11,2,12,2,11,2,11,2,11,2,11,2,12,2,11,1,11,2,11,2,11,2,11,2,12,1,11,-3,11,-6,10,-8,8,-10,5,-12,3,-11,2,-11,2,-11,2,-11,2]},{"lap":400,"sure":1,"lit":"","surf":"rubber","ring":[-14865,-5251,10,-7,11,-6,12,-4,12,-4,12,-4,12,-3,11,-4,12,-4,12,-4,12,-3,12,-4,12,-3,12,-2,13,0,12,2,12,3,12,5,11,6,10,8,8,9,8,10,6,11,4,11,3,13,1,12,0,13,-2,12,-4,12,-5,11,-7,11,-8,10,-9,8,-10,7,-11,6,-12,4,-12,4,-12,4,-12,3,-11,4,-12,4,-12,4,-12,3,-12,4,-12,3,-12,2,-13,0,-12,-2,-12,-3,-12,-5,-11,-6,-10,-8,-8,-9,-8,-10,-6,-11,-4,-12,-3,-12,-1,-12,0,-13,2,-12,4,-12,5,-12,6,-10,8,-10]},{"lap":400,"sure":1,"lit":"","surf":"","ring":[2545,2596,-12,-1,-13,-1,-12,-1,-13,-1,-12,-1,-12,-1,-13,-1,-12,-1,-13,-1,-12,-1,-12,-1,-13,-1,-12,-4,-11,-5,-9,-8,-8,-11,-5,-11,-2,-12,0,-13,1,-12,1,-13,1,-12,1,-13,1,-12,1,-12,2,-13,4,-11,7,-11,9,-8,11,-7,12,-4,12,-1,13,1,12,1,13,1,12,1,13,1,12,1,12,1,13,1,12,1,13,1,12,1,12,1,13,3,11,7,9,8,8,10,4,11,3,12,-1,13,-1,12,-1,13,-1,12,-1,13,0,12,-1,12,-2,13,-5,11,-7,11,-9,8,-10,7,-12,4]},{"lap":400,"sure":1,"lit":"","surf":"","ring":[5440,12983,9,-8,10,-8,10,-7,10,-8,9,-8,10,-7,10,-8,10,-8,10,-7,9,-8,10,-8,10,-7,10,-8,10,-8,10,-7,11,-7,11,-4,12,-3,13,0,12,2,12,4,11,5,10,8,9,9,6,11,5,12,3,12,1,12,-1,13,-4,12,-5,11,-7,10,-9,9,-10,8,-10,7,-10,8,-10,7,-10,8,-9,8,-10,7,-10,8,-10,7,-10,8,-10,8,-10,7,-10,8,-9,7,-11,7,-12,5,-12,2,-12,0,-13,-1,-12,-4,-11,-6,-10,-8,-8,-9,-7,-10,-5,-12,-3,-12,0,-13,1,-12,3,-12,6,-11]},{"lap":380,"sure":1,"lit":"","surf":"","ring":[13910,9254,-5,10,-5,11,-5,10,-5,11,-6,10,-5,11,-5,11,-5,10,-5,11,-6,10,-5,11,-5,10,-5,11,-5,10,-5,11,-6,10,-6,11,-9,7,-12,5,-12,-1,-11,-4,-11,-4,-11,-3,-12,-4,-11,-3,-11,-4,-11,-4,-9,-8,-6,-11,-2,-12,2,-12,4,-11,3,-11,3,-11,4,-12,3,-11,3,-11,4,-11,3,-12,3,-11,4,-11,3,-12,4,-11,3,-11,3,-11,4,-12,5,-10,9,-8,11,-5,12,0,12,2,11,3,12,2,11,2,12,3,11,2,12,2,12,3,11,3,11,5,8,9,5,11,2,12]},{"lap":400,"sure":0,"lit":"","surf":"","ring":[5806,-3414,-8,10,-8,10,-9,10,-8,10,-9,10,-8,10,-9,10,-8,10,-9,10,-8,10,-9,10,-9,10,-8,10,-9,10,-8,10,-8,10,-9,9,-9,7,-11,5,-12,2,-12,0,-12,-1,-10,-4,-10,-6,-9,-8,-6,-10,-5,-11,-2,-11,0,-12,2,-12,3,-11,7,-10,8,-10,8,-10,9,-10,8,-10,9,-10,8,-11,8,-10,9,-10,8,-10,9,-10,8,-10,9,-10,8,-10,8,-10,9,-11,8,-9,9,-8,10,-7,11,-5,11,-3,12,0,12,2,11,4,10,6,9,8,6,10,5,10,2,12,0,12,-1,12,-4,11]}],"kingston":[{"lap":400,"sure":0,"lit":"","surf":"","ring":[-8778,-43250,7,-3,-8,-12,-7,-13,-8,-12,-8,-13,-7,-13,-8,-12,-8,-13,-7,-12,-8,-13,-8,-13,-7,-12,-8,-13,-8,-12,-7,-13,-8,-12,-8,-13,-7,-12,-6,-10,-3,-12,-4,-9,2,-8,4,-13,1,-9,6,-5,9,-8,9,-5,11,-4,9,-4,9,1,13,3,11,2,7,4,7,6,6,10,7,13,8,12,7,13,8,12,7,13,8,13,7,12,8,13,8,13,7,12,8,13,7,13,8,12,7,12,6,10,1,9,0,11,-1,10,-4,9,-6,11,-4,8,-8,4,-12,6,-10,4,-10,2,-10,0,-30,1,-5,25]},{"lap":400,"sure":0,"lit":"no","surf":"compacted","ring":[-9512,-39385,-2,-11,0,-12,2,-12,4,-11,6,-10,8,-10,8,-9,10,-6,11,-5,12,-4,11,-2,12,1,11,3,11,4,11,7,8,8,7,9,6,12,6,11,5,12,6,12,6,12,6,12,6,12,6,12,5,11,6,12,6,12,6,12,6,12,6,12,5,11,3,11,1,12,-1,12,-4,11,-6,10,-7,10,-8,9,-10,6,-11,5,-12,2,-12,2,-12,-1,-11,-2,-11,-5,-10,-7,-9,-8,-8,-10,-6,-10,-6,-12,-6,-11,-6,-12,-6,-12,-6,-12,-6,-11,-6,-12,-6,-12,-6,-12,-6,-11,-6,-12,-6,-12,-6,-11]},{"lap":400,"sure":0,"lit":"yes","surf":"tartan","ring":[-1373,3141,5,5,16,-14,9,-14,7,-9,7,-5,9,-4,11,-3,11,-1,10,1,9,3,11,5,10,6,6,5,3,9,6,14,6,13,6,14,6,14,6,13,5,14,6,14,6,13,6,14,6,13,6,14,6,14,6,13,6,14,4,9,0,10,-1,12,-2,11,-3,9,-6,7,-7,7,-9,6,-10,5,-11,3,-10,0,-13,-1,-21,-1,-10,6,10,4,-2,-8,-7,-14,-6,-13,-6,-14,-6,-13,-6,-13,-6,-14,-6,-13,-5,-14,-6,-14,-6,-13,-6,-14,-6,-14,-6,-13,-5,-14,-6,-13,-5,-14,-5,-14,-5,-14,-6,-14]},null,null,null],"tarrytown":[{"lap":400,"sure":0,"lit":"","surf":"","ring":[-11466,5862,6,-6,8,-12,7,-8,9,-7,10,-5,10,-3,11,-1,10,1,11,3,10,4,8,7,8,7,6,9,4,10,2,11,1,10,-2,11,-4,12,-5,14,-4,13,-5,14,-5,14,-5,14,-4,13,-5,14,-5,14,-4,13,-5,14,-5,14,-5,13,-4,12,-5,9,-7,9,-9,6,-9,6,-10,3,-11,1,-11,0,-10,-2,-10,-5,-9,-6,-8,-7,-6,-9,-7,-14,-31,-9,-1,7,10,7,5,0,5,-13,5,-14,4,-14,5,-14,5,-13,5,-14,4,-14,5,-13,5,-14,5,-14,5,-13,4,-14,5,-14,5,-13,5,-14]},{"lap":400,"sure":1,"lit":"","surf":"","ring":[-1742,-14844,9,8,9,9,6,11,6,11,2,12,1,13,-2,12,-4,12,-5,11,-7,11,-7,10,-7,10,-7,11,-7,10,-7,10,-7,10,-7,11,-7,10,-7,10,-7,11,-7,10,-7,10,-7,10,-8,10,-10,8,-10,6,-12,5,-12,2,-13,1,-12,-3,-12,-3,-11,-7,-10,-7,-8,-9,-7,-11,-4,-12,-2,-12,-1,-12,1,-13,3,-12,7,-10,7,-10,7,-11,7,-10,7,-11,7,-10,7,-10,6,-11,7,-10,7,-10,7,-11,7,-10,7,-10,7,-11,7,-10,8,-10,9,-8,11,-6,12,-4,12,-2,12,0,13,1,11,5]},{"lap":420,"sure":0,"lit":"","surf":"","ring":[294,17580,3,-13,6,-12,9,-9,11,-6,13,-3,13,0,14,1,13,0,13,1,13,1,13,0,13,1,13,1,13,4,11,7,8,10,5,12,2,13,-1,13,-1,13,0,13,-1,13,-1,13,0,13,-1,14,0,13,-1,13,-1,13,0,13,-1,13,-1,13,0,13,-3,13,-6,12,-9,9,-12,6,-13,3,-13,-1,-13,0,-13,-1,-13,0,-13,-1,-13,-1,-13,0,-13,-1,-13,-4,-11,-7,-8,-10,-5,-12,-2,-13,1,-13,0,-13,1,-13,1,-14,0,-13,1,-13,1,-13,0,-13,1,-13,0,-13,1,-13,1,-13,0,-13]}]}, ASK = 'Check it’s open to the public. School tracks often close in school hours.';
// Where each track in the hand-built towns is, from the schools and parks around it on OpenStreetMap: name, town, s for a school or p for a park.
const TPLACE = {
  brooklyn: [['McCarren Park', 'Brooklyn', 'p'], ['Newtown Running Track', 'Queens'], ['Juniper Valley Park', 'Queens', 'p'], ['Boys and Girls High School', 'Brooklyn', 's'], ['Moe Finkelstein Athletic Complex', 'Brooklyn', 's'], ['Midwood High School Field', 'Brooklyn', 's'], ['Brooklyn Technical High School Athletic Field', 'Brooklyn', 's'], ['Wingate Park', 'Brooklyn', 'p'], ['Linden Park', 'Brooklyn', 'p'], ['Poly Prep Country Day School', 'Brooklyn', 's'], ['John Dewey High School', 'Brooklyn', 's'], ['Grand Street Educational Campus', 'Brooklyn', 's'], ['Kaiser Park', 'Brooklyn', 'p'], ['Abraham Lincoln High School', 'Brooklyn', 's'], ['Fort Hamilton Athletic Field', 'Brooklyn', 'p'], ['Old Boys High Field', 'Brooklyn'], ['Grover Cleveland Athletic Field', 'Queens'], ['Track near Franklin K. Lane High School', 'Brooklyn'], ['South Shore Educational Complex', 'Brooklyn', 's']],
  kingston: [['New Paltz Central High School', 'New Paltz', 's'], ['', 'New Paltz'], ['Dietz Stadium', 'Kingston'], ['Rondout Valley High School', 'Accord', 's'], ['Rondout Valley High School', 'Accord', 's'], ['', 'Hyde Park']],
  tarrytown: [['Nyack High School', 'Upper Nyack', 's'], ['The Masters School', 'Dobbs Ferry', 's'], ['Ossining High School', 'Ossining', 's']]
};
function addTracks(id) {
  (M.tracks || []).forEach((t, i) => { const w = TPLACE[id]?.[i]; if (w) { t[0] = w[0] || t[0]; t[5] = w[2] || ''; t[6] = w[1]; } });
  if (G.trk != null) return; const n = G.nodes, e = G.edges, N0 = n.x.length; G.trk = e.a.length; G.tid = [];
  (M.tracks || []).forEach((t, i) => {
    t[4] ??= TRACKS[id]?.[i] || null; const o = t[4]; if (!o || ['no', 'private'].includes(t[3])) return; const P = []; for (let j = 0; j < 128; j += 2) P.push(j ? [P[P.length - 1][0] + o.ring[j], P[P.length - 1][1] + o.ring[j + 1]] : [o.ring[0], o.ring[1]]);
    // join it to the closest street or path that can be run on
    const by = v => Math.abs(n.x[v] - P[0][0]) < 900 && Math.abs(n.y[v] - P[0][1]) < 900, on = new Set(); for (let j = 0; j < G.trk; j++) if (e.k[j] <= 3 && (e.f[j] & 3) !== 2) { if (by(e.a[j])) on.add(e.a[j]); if (by(e.b[j])) on.add(e.b[j]); }
    let b = null; for (const v of on) for (let j = 0; j < 64; j += 4) { const d = Math.hypot(n.x[v] - P[j][0], n.y[v] - P[j][1]) / 2; if (!b || d < b[0]) b = [d, v, j]; } if (!b || b[0] > 250) return;
    const v0 = n.x.length, name = G.names.push(t[0]) - 1, add = (a, z, g, l, k, nm, f) => { for (const q of Object.keys(e)) e[q].push(0); const j = e.a.length - 1; e.a[j] = a; e.b[j] = z; e.g[j] = g; e.l[j] = l; e.k[j] = k; e.n[j] = nm; e.f[j] = f; G.tid.push(i); return j; };
    for (let q = 0; q < 16; q++) { const p = P[(b[2] + q * 4) % 64]; for (const z of Object.keys(n)) n[z].push(0); n.x[v0 + q] = p[0]; n.y[v0 + q] = p[1]; n.e[v0 + q] = n.e[b[1]]; }
    t.e = []; for (let q = 0; q < 16; q++) { const g = []; let c = P[(b[2] + q * 4) % 64]; for (let z = 1; z < 4; z++) { const p = P[(b[2] + q * 4 + z) % 64]; g.push(p[0] - c[0], p[1] - c[1]); c = p; } t.e.push(add(v0 + q, v0 + (q + 1) % 16, g, o.lap / 16, 0, name, (o.lit === 'yes' ? 1 : o.lit === 'no' ? 2 : 0) << 2)); }
    add(b[1], v0, 0, Math.max(1, b[0]), 8, 0, 0); t.v = v0;
  });
}
const lapLen = t => (t[4].lap === 400 && t[4].sure ? '' : 'About ') + t[4].lap + ' m';
function lapText(m, lap, about) { const q = Math.round(m / lap * 4) / 4, r = Math.round(m - q * lap); if (!q) return Math.round(m / 10) * 10 + ' m'; const w = `${Math.floor(q) || ''}${{ 0: '', .25: '¼', .5: '½', .75: '¾' }[q % 1]} lap${q > 1 ? 's' : ''}`; return about || Math.abs(r) > lap * .06 || lap !== 400 && Math.abs(r) > 4 ? 'about ' + w : w + (r > 4 ? ` plus ${r} m` : r < -4 ? ` less ${-r} m` : ''); }
const lapsOf = (w, lap) => lapText(w.rep, lap, w.timed);
const tracksNear = w => (M.tracks || []).map((t, i) => ({ t, i, d: Math.hypot(t[1] - S.start[0], t[2] - S.start[1]) * 1.3 })).filter(z => z.t.v != null && (icu.track == null || z.i === icu.track)).sort((a, b) => a.d - b.d).map(z => ({ ...z, ok: z.d < Math.max(1200, w.long ? Math.min(w.warm, w.cool + 2600) : w.warm * 1.12 + 250) }));
const trackRows = k => { const t = M.tracks[k.i], o = t[4]; return [['Lap', lapLen(t)], [k.w.mix ? 'Longest part' : k.w.n > 1 ? 'Each repeat' : 'Fast', lapsOf(k.w, k.len)], ['Surface', { tartan: 'Rubber', rubber: 'Rubber', mondotrack: 'Rubber', artificial_turf: 'Turf', compacted: 'Packed gravel' }[o.surf] || cap(esc(o.surf || 'not recorded').replace(/_/g, ' '))], ['Lit', { yes: 'Yes', no: 'No' }[o.lit] || 'Not recorded'], ['Access', t[3] === 'yes' ? 'Open' : t[3] && t[3] !== 'unconfirmed' ? cap(esc(t[3])) : 'Not recorded']]; };
const trackHow = (k, w) => `${w.mix ? 'Fast parts of ' + [...new Set(w.segs.filter(s => s[1]).map(s => lapText(s[0], k.len, w.timed)))].join(', ') : (w.n > 1 ? w.n + ' repeats, each ' : '') + lapsOf(w, k.len)} in lane 1${w.n > 1 && w.rec > 30 ? `. Jog ${lapText(w.rec, k.len, true)} between them` : ''}. One lap is ${lapLen(M.tracks[k.i]).toLowerCase()}${M.tracks[k.i][4].lap === 400 ? '' : ', judging by the map'}`;
function trackRow(w) { if (w.kind !== 'fast') return ''; const z = tracksNear(w).find(z => z.ok); return z ? `<div class="box"><b>Or use a track</b><br>${esc(z.t[0])}, ${(z.d / MI).toFixed(1)} mi away, ${lapLen(z.t).toLowerCase()} lap.<br><button class="txt" data-w="wtrack" data-id="${esc(w.id)}">Do it on a track</button></div>` : ''; }
// ---- website only: step through a workout. The bars, the map and the details stay on the same part, and a dot can run the whole thing.
const EASY = '#3d7edb', SC = { e: EASY, f: FAST, j: JOG }, stepsOf = new WeakMap(); let wst = { i: null, d: 0, play: false }, stepHits = [];
const stepping = () => screen === 'detail' && sec === 'work' && !pop && !edit && !!R()?.wk;
// The run in order: warmup, each fast part and jog, cooldown, as distances along the route.
function steps(r) {
  const k = r.wk; if (stepsOf.has(k)) return stepsOf.get(k); const T = (r.cum ||= cumul(r.P)).at(-1), hx = (k.w.segs || []).filter(s => s[1]).map(s => s[2]), L = [{ a: 0, b: k.d0, k: 'e' }]; let e = k.d0;
  for (const p of workParts(r)) { L.push({ a: e, b: p.b, k: p.n ? 'f' : 'j', n: p.n, x: p.n && hx[p.n - 1] }); e = p.b; } L.push({ a: e, b: T, k: 'e', last: 1 });
  const o = L.filter(s => s.b - s.a > 15); stepsOf.set(k, o); return o;
}
const stepAt = (r, d) => { const L = steps(r), i = L.findIndex(s => d < s.b); return i < 0 ? L.length - 1 : i; };
function stepName(r, s) { const k = r.wk, w = k.w, n = workParts(r).filter(p => p.n).length; return s.k === 'f' ? n > 1 ? `${k.kind === 'hill' ? 'Climb' : w.long ? 'Fast part' : 'Repeat'} ${s.n} of ${n}` : 'Fast miles' : s.k === 'j' ? k.kind === 'hill' ? 'Jog down' : w.long ? 'Easy between' : 'Jog' : s.last ? w.long && w.cool < 300 ? 'Jog home' : w.long ? 'Easy home' : 'Cooldown' : w.long ? 'Easy miles' : 'Warmup'; }
// What this part is like: streets, climb, laps and crossings.
function stepFacts(r, s) {
  const k = r.wk, T = r.cum.at(-1), len = s.b - s.a, on = new Map(), n = r.prof.length - 1, h = d => { const q = d / T * n, i = Math.min(n - 1, Math.floor(q)); return r.prof[i] + (q - i) * (r.prof[i + 1] - r.prof[i]); }; let up = 0, down = 0;
  r.E.forEach((e, j) => { const q = Math.min(s.b, r.cum[r.at[j + 1]]) - Math.max(s.a, r.cum[r.at[j]]), t = G.names[G.edges.n[e]]; if (q > 0 && t) on.set(t, (on.get(t) || 0) + q); });
  for (let d = s.a, z = h(d); d < s.b; d += 40) { const y = h(Math.min(s.b, d + 40)); y > z ? up += y - z : down += z - y; z = y; }
  const names = [...on].filter(z => z[1] > len * .12).slice(0, 3).map(z => z[0]), inn = z => z.d >= s.a && z.d < s.b, bad = r.xings.filter(z => inn(z) && !z.light).length, li = r.xings.filter(z => inn(z) && z.light).length + (r.sigs || []).filter(z => inn(z) && !r.xings.some(q => Math.hypot(q.x - z.x, q.y - z.y) < 30)).length, m = d => (d / MI).toFixed(len < 1200 ? 2 : 1), hill = k.kind === 'hill' && s.k !== 'e';
  const lap = k.kind === 'track' && s.k !== 'e' ? lapText(len, k.len, true) : k.ring && len > k.ring * .3 ? `about ${(len / k.ring).toFixed(1)} laps` : '';
  return { at: `Mile ${m(s.a)} to ${m(s.b)}`, names, chips: [miOf(len), lap && cap(lap), s.n && k.gr?.[s.n - 1] != null ? `${Math.abs(k.gr[s.n - 1]) < .15 ? 'Level' : `${pcts(k.gr[s.n - 1])}% on average`}` : '', hill ? `${s.k === 'f' ? 'Up' : 'Down'} ${Math.round(k.rise)} ft, ${k.g.toFixed(1)}%` : k.kind === 'track' && s.k !== 'e' ? 'Flat' : up + down < 12 ? 'Flat' : `Up ${Math.round(up)} ft${down > 12 ? `, down ${Math.round(down)}` : ''}`, bad ? `${bad} busy crossing${bad > 1 ? 's' : ''}, no light` : '', li ? `${li} traffic light${li > 1 ? 's' : ''}` : bad ? '' : 'No traffic lights'].filter(Boolean) };
}
const icon = p => `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="${p}"/></svg>`, PLAY = icon('M7 4.5v15l12-7.5z'), PAUSE = icon('M6 5h4v14H6zM14 5h4v14h-4z');
function stepInfo(r) {
  if (wst.i == null) return wsay(r.wk.w, r.wk) + `<p class="dim">Tap or slide along the bars, or tap the route.</p>`; const s = steps(r)[wst.i], f = stepFacts(r, s), p = at(r, s.a + 2), q = at(r, Math.min(s.b, s.a + 40));
  return `<p class="wat"><b>${f.at}</b>${f.names.length ? ' on ' + esc(f.names.join(', ').replace(/, ([^,]*)$/, ' and $1')) : ''}</p><div class="tags">${f.chips.map(t => `<span class="${/busy/.test(t) ? 'w' : ''}">${t}</span>`).join('')}</div><p class="wlk"><a href="${sv(...p, (Math.atan2(q[0] - p[0], q[1] - p[1]) * 180 / Math.PI + 360) % 360)}" target="_blank" rel="noopener">Photo of where it starts</a>${r.wk.kind === 'track' && s.k !== 'e' ? '' : '<button class="txt" data-w="wroad">This street</button>'}</p>`;
}
const stepTitle = r => wst.i == null ? esc(r.wk.w.name) : `<i style="background:${SC[steps(r)[wst.i].k]}"></i>${stepName(r, steps(r)[wst.i])}`;
function stepView(r) {
  return `<div class="row sp"><h1 id="wttl">${stepTitle(r)}</h1><button class="bk" data-sec="" aria-label="Back">${bi('back')}</button></div><div id="wscrub">${wbar(r.wk.w, r)}<span id="whead" hidden></span></div>
  <div class="row wctl"><button class="alt" data-w="wprev" aria-label="Previous part">${icon('M5.5 5H8v14H5.5zM19 5v14L9 12z')}</button><button class="alt on" data-w="wplay" aria-label="Play">${PLAY}</button><button class="alt" data-w="wnext" aria-label="Next part">${icon('M16 5h2.5v14H16zM5 5v14l10-7z')}</button><button class="alt" data-w="wall">Whole run</button></div><div id="winfo">${stepInfo(r)}</div>${det('d-how', 'How to run it', workBox(r))}`;
}
// Keep the panel on the current part without rebuilding it, so an opened section and the scroll stay put.
function stepShow() {
  const r = R(), b = $('#wscrub .wbar'); if (!stepping() || !b) return; $('#wttl').innerHTML = stepTitle(r); $('#winfo').innerHTML = stepInfo(r); b.classList.toggle('pick', wst.i != null); [...b.children].forEach((c, i) => c.classList.toggle('cur', i === wst.i)); stepHead(); draw();
}
function stepHead() {
  const el = $('#whead'), c = $('#wscrub .wbar')?.children[wst.i], p = $('[data-w=wplay]'); if (!el) return; el.hidden = !c; if (c) { const s = steps(R())[wst.i]; el.style.left = c.offsetLeft + (wst.d - s.a) / (s.b - s.a) * c.offsetWidth + 'px'; }
  if (p && p.dataset.on !== String(wst.play)) { p.dataset.on = wst.play; p.innerHTML = wst.play ? PAUSE : PLAY; p.setAttribute('aria-label', wst.play ? 'Pause' : 'Play'); }
}
// Easy parts fill the map on their own; repeats and jogs share one view, so the map holds still through them.
const stepArea = r => { const L = steps(r), s = L[wst.i], m = L.filter(z => z.k !== 'e'); return !s ? [0, r.cum.at(-1)] : s.k === 'e' ? [s.a, s.b] : [m[0].a, m.at(-1).b]; };
function stepFit(r, jump) {
  const [a, b] = stepArea(r), key = Math.round(a) + '_' + Math.round(b); if (!jump && wst.area === key) return; wst.area = key; const from = [...off, scale]; fit(slice(r, a, b)); if (jump || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const to = [...off, scale], t0 = performance.now(), me = wst.glide = {}; pendingFit = null; const go = t => { if (wst.glide !== me || ptr.size || !stepping()) return; const q = Math.min(1, Math.max(0, (t - t0) / 450)), z = q * q * (3 - 2 * q); off = [0, 1].map(i => from[i] + (to[i] - from[i]) * z); scale = from[2] * (to[2] / from[2]) ** z; draw(); if (q < 1) requestAnimationFrame(go); }; [off, scale] = [[from[0], from[1]], from[2]]; requestAnimationFrame(go);
}
function stepGo(i, d) { tip(''); const r = R(), L = steps(r); wst.i = i == null ? null : Math.max(0, Math.min(L.length - 1, i)); wst.d = wst.i == null ? 0 : d ?? L[wst.i].a; if (wst.i == null) wst.play = false; stepShow(); stepFit(r); }
// Open the panel on the part at distance d, or on the whole run.
function stepOpen(d) {
  const r = R(); openSec.delete('d-how'); wst = { i: d == null ? null : stepAt(r, d), d: d ?? 0, play: false }; pop = null; if (xsel) xcard(null); sec = 'work'; $('#sheet').classList.remove('min'); render(); $('#sheet').scrollTop = 0; stepShow(); setTimeout(() => { if (stepping()) { size(); stepFit(r, true); } }, 60);
}
let stepT = 0;
function stepTick(t) {
  if (!wst.play) return; if (!stepping()) { wst.play = false; return; } const L = steps(R()), T = R().cum.at(-1), s = L[wst.i], len = s.b - s.a, dt = Math.min(80, t - (stepT || t)); stepT = t; wst.d += len * dt / (Math.max(.9, Math.min(5, len / T * 18)) * 1000);
  if (wst.d >= s.b) { if (wst.i < L.length - 1) stepGo(wst.i + 1); else { wst.d = s.b; wst.play = false; } } stepHead(); draw(); requestAnimationFrame(stepTick);
}
const barAt = (el, x) => { const c = [...el.children]; let i = c.findIndex(z => x < z.getBoundingClientRect().right); if (i < 0) i = c.length - 1; const b = c[i].getBoundingClientRect(); return [i, Math.max(0, Math.min(1, (x - b.left) / b.width))]; };
view.addEventListener('click', e => {
  const w = e.target.closest('button')?.dataset.w; if (w === 'wmap') return stepOpen(null); if (!stepping()) return; const L = steps(R());
  if (w === 'wprev' || w === 'wnext') { wst.play = false; stepGo(wst.i == null ? w === 'wnext' ? 0 : L.length - 1 : wst.i + (w === 'wnext' ? 1 : wst.d - L[wst.i].a > (L[wst.i].b - L[wst.i].a) * .3 ? 0 : -1)); }
  if (w === 'wall') stepGo(null); if (w === 'wroad') { wst.play = false; stretch(Math.max(wst.d, L[wst.i].a + 5)); }
  if (w === 'wplay') { wst.play = !wst.play; if (wst.play) { stepT = 0; if (wst.i == null || wst.i === L.length - 1 && wst.d >= L[wst.i].b - 1) stepGo(0); requestAnimationFrame(stepTick); } stepHead(); }
});
// Slide a finger along the bars and the dot follows.
let scrub = false; const scrubTo = e => { const b = $('#wscrub .wbar'); if (!b) return; const [i, f] = barAt(b, e.clientX), s = steps(R())[i], d = s.a + f * (s.b - s.a); if (i === wst.i) { wst.d = d; stepHead(); draw(); } else stepGo(i, d); };
view.addEventListener('pointerdown', e => { const el = e.target.closest('#wscrub'); if (!el || !stepping()) return; scrub = true; wst.play = false; try { el.setPointerCapture(e.pointerId); } catch {} scrubTo(e); });
view.addEventListener('pointermove', e => { if (scrub) scrubTo(e); }); for (const t of ['pointerup', 'pointercancel']) view.addEventListener(t, () => scrub = false);
// ---- on the map
function stepArrows(P, c, gap = 75) { let acc = gap * .6; for (let i = 1; i < P.length; i++) { const a = [sx(P[i - 1][0]), sy(P[i - 1][1])], b = [sx(P[i][0]), sy(P[i][1])], l = Math.hypot(b[0] - a[0], b[1] - a[1]); acc += l; if (acc < gap || l < 2) continue; acc = 0; cx.save(); cx.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); cx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); cx.fillStyle = c; cx.beginPath(); cx.moveTo(5, 0); cx.lineTo(-3.5, -4); cx.lineTo(-3.5, 4); cx.closePath(); cx.fill(); cx.restore(); } }
function stepPaint(r, C) {
  const L = steps(r), s = L[wst.i];
  if (!s) { line(r.P, 10, C.ink); line(r.P, 7, EASY); for (const z of L) if (z.k === 'e') stepArrows(slice(r, z.a, z.b), '#fff'); workLines(r, C); return; }
  line(r.P, 8, C.bg); line(r.P, 4.5, dark() ? '#66736d' : '#a4aeaa'); const g = slice(r, s.a, s.b); line(g, 15, C.bg); line(g, 11.5, C.ink); line(g, 8.5, SC[s.k]); stepArrows(g, s.k === 'j' ? '#13201b' : '#fff');
  for (const z of r.xings) if (z.d >= s.a && z.d < s.b && !z.light) dot(z.x, z.y, 10, '#fff', XC[z.risk], '!');
}
function stepTop(r, C) {
  const s = steps(r)[wst.i]; if (!s) return; cx.font = '700 13px Barlow,sans-serif'; const p = at(r, s.a), q = at(r, s.b), near = Math.hypot(p[0] - q[0], p[1] - q[1]) * scale < 34, one = r.wk.kind === 'hill' && s.k !== 'e', put = (P, t, up) => { const X = sx(P[0]), Y = sy(P[1]), w = cx.measureText(t).width + 16, x = Math.max(w / 2 + 6, Math.min(vw - 60 - w / 2, X)), y = Math.max(18, Math.min(vh - 18, Y + (up ? -25 : 25))); cx.lineWidth = 2; cx.strokeStyle = C.ink; cx.beginPath(); cx.moveTo(X, Y); cx.lineTo(x, y); cx.stroke(); cx.beginPath(); cx.roundRect(x - w / 2, y - 12, w, 24, 12); cx.fillStyle = '#13201b'; cx.fill(); cx.strokeStyle = '#fff'; cx.stroke(); cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(t, x, y + .5); };
  if (near) put(p, 'Starts and ends', true); else { const up = sy(p[1]) <= sy(q[1]); put(p, one ? s.k === 'f' ? 'Start, bottom' : 'Start, top' : 'Start', up); put(q, one ? s.k === 'f' ? 'End, top' : 'End, bottom' : 'End', !up); }
  const d = at(r, wst.d), X = sx(d[0]), Y = sy(d[1]); cx.beginPath(); cx.arc(X, Y, 11, 0, 7); cx.fillStyle = '#fff'; cx.shadowColor = 'rgba(0,0,0,.5)'; cx.shadowBlur = 6; cx.fill(); cx.shadowBlur = 0; cx.beginPath(); cx.arc(X, Y, 7, 0, 7); cx.fillStyle = '#13201b'; cx.fill();
}
// A tap on a label or on the route opens that part. Where several parts share the ground, each tap moves to the next one.
function stepTap(x, y) {
  const r = R(); if (!r?.wk || edit || pop || screen !== 'detail') return false; const X = sx(x), Y = sy(y), L = steps(r), h = wst.i == null || !stepping() ? stepHits.find(b => Math.abs(b[0] - X) < b[2] / 2 + 5 && Math.abs(b[1] - Y) < 18) : null; if (h) { stepping() ? stepGo(stepAt(r, h[3] + 1)) : stepOpen(h[3] + 1); return true; }
  if (!stepping()) return false; const s = L[wst.i], z = s && r.xings.find(z => z.d >= s.a && z.d < s.b && !z.light && Math.hypot(z.x - x, z.y - y) * scale < 20); if (z) { wst.play = false; xcard(z); return true; } if (xsel) xcard(null);
  const c = r.cum, hit = L.map((s, i) => { let b = 24, d = null; for (let j = 1; j < r.P.length; j++) { if (c[j] < s.a || c[j - 1] > s.b) continue; const a = r.P[j - 1], q = r.P[j], dx = q[0] - a[0], dy = q[1] - a[1], l = Math.hypot(dx, dy) || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l / l)), e = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) * scale; if (e < b) { b = e; d = Math.max(s.a, Math.min(s.b, c[j - 1] + t * l)); } } return d == null ? null : [i, d]; }).filter(Boolean);
  if (!hit.length) { stepGo(null); return true; } wst.play = false; const n = (wst.i == null ? hit.find(z => L[z[0]].k === 'f') : hit.find(z => z[0] > wst.i)) || hit[0]; stepGo(...n); if (hit.length > 1) tip(`${hit.length} parts of the workout pass here. Tap again for the next one.`); return true;
}
// ---- website only: a dot that runs any route. Play it, or slide along the elevation chart, and the line under the chart says where the dot is.
const run = { r: null, d: null, play: false }; let runT = 0;
const runOn = () => screen === 'detail' && !edit && !pop && (sec === '' || sec === 'hills') && run.d != null && run.r === R();
function runAt(r, d) { // what is underfoot at metre d
  const T = r.cum.at(-1), n = r.prof.length - 1, h = q => { const i = Math.max(0, Math.min(n, q / T * n)), a = Math.min(n - 1, Math.floor(i)); return r.prof[a] + (i - a) * (r.prof[a + 1] - r.prof[a]); }, a = Math.max(0, d - 70), b = Math.min(T, d + 70), g = (h(b) - h(a)) / ((b - a) * 3.281) * 100;
  let i = 0; while (i < r.E.length - 1 && r.cum[r.at[i + 1]] < d) i++; const u = r.under.find(z => d <= z[2]) || r.under.at(-1), on = G.names[G.edges.n[r.E[i]]] || (u ? UNDER[u[0]][0] : 'Path');
  return { mile: `Mile ${(d / MI).toFixed(1)}`, on, hill: `${Math.round(h(d))} ft${Math.abs(g) < 1 ? ', flat' : `, ${g > 0 ? 'up' : 'down'} ${Math.round(Math.abs(g))}%`}` };
}
// The play button and what sits over the chart. The chart itself is drawn by chart().
const player = inner => `<div class="pfw"><button class="pfb" data-w="rplay" aria-label="Play the route">${PLAY}</button><div class="pfc">${inner}<i class="pfh" hidden></i><div class="pfi" hidden></div></div></div>`;
function runShow() {
  const w = $('.pfw'), r = R(); if (!w || !r) return; const on = runOn(), b = w.querySelector('.pfb'), i = w.querySelector('.pfi'), h = w.querySelector('.pfh'); i.hidden = h.hidden = !on;
  if (b.dataset.on !== String(on && run.play)) { b.dataset.on = on && run.play; b.innerHTML = on && run.play ? PAUSE : PLAY; b.setAttribute('aria-label', on && run.play ? 'Pause' : 'Play the route'); }
  if (on) { const z = runAt(r, run.d); h.style.left = run.d / r.cum.at(-1) * 100 + '%'; i.innerHTML = `<b>${z.mile}</b><span>${esc(z.on)}</span><em>${z.hill}</em>`; }
}
function runStop() { run.play = false; run.d = null; runShow(); draw(); }
function runTick(t) {
  if (!run.play) return; if (!runOn()) { run.play = false; run.d = null; return; } const r = run.r, T = r.cum.at(-1), dt = Math.min(80, t - (runT || t)); runT = t;
  run.d = Math.min(T, run.d + T * dt / (Math.max(12, Math.min(30, T / MI * 2.5)) * 1000)); // about 15 seconds for 6 miles
  if (!ptr.size) { const p = at(r, run.d), X = sx(p[0]), Y = sy(p[1]); if (X < 30 || Y < 30 || X > vw - 30 || Y > vh - 30) off = [0, 1].map(i => off[i] + (p[i] - off[i]) * .12); } // zoomed in, the map keeps up with the dot
  if (run.d >= T) { run.play = false; setTimeout(() => { if (!run.play && run.r === r && run.d === r.cum.at(-1)) runStop(); }, 1500); } runShow(); draw(); if (run.play) requestAnimationFrame(runTick);
}
function runTo(d) { const r = R(); r.cum ||= cumul(r.P); run.r = r; run.d = Math.max(0, Math.min(r.cum.at(-1), d)); runShow(); draw(); }
function runTop(r) { if (!runOn()) return; const d = at(r, run.d), X = sx(d[0]), Y = sy(d[1]); cx.beginPath(); cx.arc(X, Y, 11, 0, 7); cx.fillStyle = '#fff'; cx.shadowColor = 'rgba(0,0,0,.5)'; cx.shadowBlur = 6; cx.fill(); cx.shadowBlur = 0; cx.beginPath(); cx.arc(X, Y, 7, 0, 7); cx.fillStyle = '#13201b'; cx.fill();
  const t = `Mile ${(run.d / MI).toFixed(1)}`; cx.font = '700 13px Barlow,sans-serif'; const w = cx.measureText(t).width + 16, x = Math.max(w / 2 + 6, Math.min(vw - w / 2 - 66, X)), y = Y < 52 ? Y + 28 : Y - 28; cx.beginPath(); cx.roundRect(x - w / 2, y - 12, w, 24, 12); cx.fillStyle = '#13201b'; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = '#fff'; cx.stroke(); cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(t, x, y + .5);
}
// Bring the line under the chart clear of the buttons that stay at the bottom.
function runSee() { const w = $('.pfw')?.getBoundingClientRect(), a = view.querySelector('.acts')?.getBoundingClientRect(); if (w && a && w.bottom > a.top - 6) $('#sheet').scrollBy({ top: w.bottom - a.top + 6 }); }
// A sideways slide moves the dot. A plain tap on the route page still opens the hills; in there it moves the dot.
let slide = null, slid = 0; const slideTo = e => { const b = $('.pfc')?.getBoundingClientRect(); if (b) runTo((e.clientX - b.left) / b.width * R().cum.at(-1)); };
view.addEventListener('pointerdown', e => { const el = e.target.closest('.pfc'); slide = el && !edit ? { el, x: e.clientX, y: e.clientY, on: false } : null; });
view.addEventListener('pointermove', e => { if (!slide) return; if (!slide.on) { const dx = Math.abs(e.clientX - slide.x); if (dx < 6 || dx < Math.abs(e.clientY - slide.y)) return; slide.on = true; run.play = false; try { slide.el.setPointerCapture(e.pointerId); } catch {} } slideTo(e); });
for (const t of ['pointerup', 'pointercancel']) view.addEventListener(t, () => { if (slide?.on) { slid = Date.now(); runSee(); } slide = null; });
view.addEventListener('click', e => {
  if (e.target.closest('.pfc')) { if (Date.now() - slid < 400) { e.stopImmediatePropagation(); e.preventDefault(); } else if (sec === 'hills') { run.play = false; slideTo(e); } return; }
  if (e.target.closest('button')?.dataset.w !== 'rplay') return; if (runOn() && run.play) run.play = false; else { if (edit) return; if (!runOn() || run.d >= R().cum.at(-1) - 1) runTo(0); runSee(); run.play = true; runT = 0; requestAnimationFrame(runTick); } runShow();
}, true);
// ---- website only: Street View on the page. Every "photo" link opens here instead of leaving the app.
const SVKEY = 'AIzaSyB2hTyth_UHyzPgOqH4Rh8tOVHnWkMymb4';
const svUrl = (la, lo, h) => `https://www.google.com/maps/embed/v1/streetview?key=${SVKEY}&location=${la},${lo}&heading=${Math.round(h || 0)}&fov=85&radius=80`;
const frame = (la, lo, h) => `<iframe title="Street View" src="${esc(svUrl(la, lo, h))}" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
const canSV = () => !!SVKEY && navigator.onLine;
const readPano = u => { const q = new URL(u).searchParams, [a, b] = (q.get('viewpoint') || '').split(',').map(Number); return q.get('map_action') === 'pano' && a ? [a, b, +q.get('heading') || 0] : null; };
function openSV(la, lo, h, title, out) { const el = $('#sv'); el.innerHTML = `<div class="svbar"><b>${esc(title || 'Street View')}</b>${out ? `<a data-out="1" href="${esc(out)}" target="_blank" rel="noopener">Google Maps</a>` : ''}<button class="x" aria-label="Close">×</button></div>${frame(la, lo, h)}`; el.hidden = false; el.querySelector('.x').onclick = () => { el.hidden = true; el.innerHTML = ''; }; }
document.addEventListener('click', e => {
  const l = e.target.closest('a[href*="map_action=pano"]'); if (!l || l.dataset.out || !canSV()) return; const p = readPano(l.href); if (!p) return; e.preventDefault(); openSV(...p, 'Street View', l.href);
});
// The look-around on a route page, with a button for each spot Google is likely to have photographed.
// Google's cars don't drive trails, and a spot with nothing within reach shows a black panel. So on a path
// only the start (a lot or a street end) and the places where the route crosses a road get a button.
function svSpots(r) {
  if (!canSV()) return []; const T = r.cum.at(-1), hd = d => { const a = at(r, Math.max(0, Math.min(T - 30, d))), b = at(r, Math.min(T, Math.max(30, d + 30))); return Math.round((Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI + 360) % 360); };
  const mk = (d, w, x, y) => { const [la, lo] = ll(x, y); return [d, w, la.toFixed(6), lo.toFixed(6), hd(d)]; }, half = r.ob ? T / 2 + 30 : T;
  return [...spots(r).filter(([d], i) => !i || onStreet(r, d)).map(([d, w]) => mk(d, w, ...at(r, Math.max(0, Math.min(T - 30, d))))), ...r.xings.filter(z => z.d <= half && !onStreet(r, z.d)).map(z => mk(z.d, 'Crossing ' + z.name, z.x, z.y))]
    .sort((a, b) => a[0] - b[0]).filter((z, i, a) => !i || z[0] - a[i - 1][0] > 120).slice(0, 7);
}
function lookBox(r) {
  const L = svSpots(r); if (!L.length) return '';
  const first = L.find(z => onStreet(r, z[0])) || L[0]; return `<div id="look">${frame(first[2], first[3], first[4])}</div><div class="chips one" role="group" aria-label="Spots on the route">${L.map(z => `<button data-lk="${z.slice(2).join(',')}" data-d="0" aria-pressed="${z === first}">${(z[0] / MI).toFixed(1)} mi: ${esc(z[1])}</button>`).join('')}</div>`;
}
view.addEventListener('click', e => { const b = e.target.closest('[data-lk]'); if (!b) return; e.stopImmediatePropagation(); $('#look').innerHTML = frame(...b.dataset.lk.split(',')); b.parentNode.querySelectorAll('button').forEach(z => z.setAttribute('aria-pressed', z === b)); }, true);
// ---- website only: one search box. Before you type it lists Near me, saved places and recent searches. While you type it
// suggests places, nearest first: Google's suggestions when the site's key allows Places, with what is already on this map
// shown at once. Without Google, the keyboard's search key asks the free OpenStreetMap address service, once per press as it requires.
{ const q = $('#q'), h = $('#hits'); let L = [], seq = 0, wait = 0, tok = '', gOff = !SVKEY, gUsed = false;
  const recent = () => LS.get('recent', []);
  const bias = () => me ? [me.la, me.lo] : !opening && S.start && M ? ll(...S.start) : recent()[0] ? [recent()[0].la, recent()[0].lo] : null;
  const gap = (la, lo) => { const b = bias(); return b ? Math.hypot((la - b[0]) * 111132, (lo - b[1]) * 111132 * Math.cos(b[0] * Math.PI / 180)) : null; };
  const far = m => m == null || m < 150 ? '' : m < 16093 ? (m / MI).toFixed(1) + ' mi' : Math.round(m / MI).toLocaleString() + ' mi';
  const corner = t => t.replace(/\s+(and|at)\s+|\s*@\s*/gi, ' & ');
  const hide = () => { h.hidden = true; L = []; };
  function show(rows, note) {
    L = rows.filter(r => !r.head); let i = 0; h.hidden = !rows.length && !note; h.scrollTop = 0;
    h.innerHTML = rows.map(r => r.head ? `<li class="hh">${r.head}</li>` : `<li><button class="hit" data-i="${i++}">${bi(r.k)}<span><b>${esc(r.n)}</b>${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span>${far(r.d) ? `<small class="hd">${far(r.d)}</small>` : ''}</button></li>`).join('') + (note ? `<li class="hn">${note}</li>` : '');
  }
  const keepRecent = r => LS.set('recent', [r, ...recent().filter(z => z.n !== r.n)].slice(0, 6));
  // Arriving somewhere picked from the list.
  function land(la, lo, n, sub) {
    hide(); q.value = ''; q.blur();
    if (mode === 'place') { const [X, Y] = toXY(la, lo); const far = Math.hypot(X - S.start[0], Y - S.start[1]); if (finPick ? far > FIN_MAX - 800 : far > reach() * 1.6) return tip(finPick ? `That’s ${(far / MI).toFixed(1)} mi away in a straight line. Pick a finish within 5 miles.` : 'That’s too far for this run.'); return addPlace(X, Y, n); }
    keepRecent({ n, sub: sub || '', la, lo }); if (screen !== 'plan') go('plan'); arrive(la, lo, n);
  }
  const onMap = (n, x, y) => ({ k: 'pin', n, sub: townIn(M, x, y, REG[S.region].n), d: gap(...ll(x, y)), run() { const [la, lo] = ll(x, y); hide(); q.value = ''; q.blur(); if (mode === 'place') return addPlace(x, y, n); keepRecent({ n, sub: this.sub, la, lo }); going++; opening = false; S.auto = false; off = [x, y]; scale = Math.max(scale, .15); if (screen !== 'plan') go('plan'); setStart(x, y, n); } });
  const isCorner = t => /\S\s+(and|at|&|@)\s+\S/i.test(t);
  function local(t) { if (!G) return []; let r = find(t); if (!r.length && /^\d+\s+\D/.test(t)) r = find(t.replace(/^\d+\s+/, '')); for (let w = t.split(/\s+/), i = 0; !r.length && isCorner(t) && i < 4 && w.length > 2; i++) { const [x, y] = corner(w.join(' ')).split('&').map(z => z.trim()); r = find(x + ' & ' + y); for (const d of ['north ', 'south ', 'east ', 'west ']) if (!r.length && y) r = [...find(x + ' & ' + d + y), ...find(d + x + ' & ' + y)]; w.pop(); } return r.map(z => onMap(...z)); } // a corner typed with its town still matches the streets on this map
  const kept = t => mode === 'place' ? [] : spotsKept().filter(([, p]) => !t || p.n.toLowerCase().includes(t.toLowerCase())).sort((a, b) => !!b[1].pin - !!a[1].pin).map(([id, p]) => ({ k: p.pin === 'home' ? 'home' : 'save', n: p.n, sub: placeTown(p), run() { hide(); q.value = ''; q.blur(); if (screen !== 'plan') go('plan'); toSpot(id); } }));
  function empty() {
    if (mode === 'place') return hide(); const P = pinning ? [] : kept(''), R = recent().filter(r => !P.some(p => p.n === r.n));
    show([...(pinning ? [{ head: pinning === 'home' ? 'Set Home: type the address, or pick Near me' : 'Second place: type its address, or pick Near me' }] : []), { k: 'gps', n: 'Near me', sub: 'Use my location', run() { hide(); q.blur(); nearMe(); } }, ...(P.length ? [{ head: 'Saved places' }, ...P] : []), ...(R.length && !pinning ? [{ head: 'Recent' }, ...R.map(r => ({ k: 'clock', n: r.n, sub: r.sub, d: gap(r.la, r.lo), run: () => land(r.la, r.lo, r.n, r.sub) }))] : [])]);
  }
  // Google's suggestions. One session covers the typing and the pick, which is how Google counts a search.
  const gAsk = (u, o = {}) => fetch('https://places.googleapis.com/v1/' + u, { ...o, headers: { 'X-Goog-Api-Key': SVKEY, 'Content-Type': 'application/json', ...o.headers } });
  const gIcon = T => T.some(t => /park|trail|natural|campground|forest/.test(t)) ? 'tree' : T.some(t => /station|transit/.test(t)) ? 'map' : 'pin';
  async function google(t) {
    tok ||= crypto.randomUUID(); const b = bias(), at = b && { latitude: b[0], longitude: b[1] };
    const r = await gAsk('places:autocomplete', { method: 'POST', body: JSON.stringify({ input: t, sessionToken: tok, ...(at ? { origin: at, locationBias: { circle: { center: at, radius: 50000 } } } : {}) }) });
    if (r.status === 403) gOff = true; if (!r.ok) throw new Error('google'); gUsed = true;
    return ((await r.json()).suggestions || []).filter(s => s.placePrediction).slice(0, 5).map(({ placePrediction: p }) => { const n = p.structuredFormat?.mainText?.text || p.text?.text || '', sub = (p.structuredFormat?.secondaryText?.text || '').replace(/, (USA|United States)$/, '');
      return { k: gIcon(p.types || []), n, sub, d: p.distanceMeters, async run() { h.innerHTML = '<li class="hn">Opening…</li>'; try { const z = await gAsk(`places/${encodeURIComponent(p.placeId)}?sessionToken=${tok}`, { headers: { 'X-Goog-FieldMask': 'location' } }); tok = ''; if (!z.ok) throw 0; const { location: c } = await z.json(); land(c.latitude, c.longitude, n, sub); } catch { show([], 'That place didn’t open. Try again.'); } } }; });
  }
  // The free address service, for when Google isn't switched on. It asks not to be called on every letter.
  async function world() {
    const t = q.value.trim(), my = ++seq; if (t.length < 3) return; clearTimeout(wait); show(L, 'Searching…');
    try { const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'jsonv2', limit: 6, q: corner(t) })); if (!r.ok) throw 0; const J = await r.json(); if (my !== seq) return;
      const rows = J.map(x => { const P = x.display_name.split(', '), n = x.name || P.slice(0, 2).join(' & '), sub = P.filter(z => z !== n && !/^\d/.test(z)).slice(x.name ? 0 : 2, x.name ? 3 : 5).join(', '); return { k: /park|forest|path|nature/.test(x.type + x.category) ? 'tree' : 'pin', n, sub, d: gap(+x.lat, +x.lon), run: () => land(+x.lat, +x.lon, n, sub) }; }).filter((r, i, A) => A.findIndex(z => z.n === r.n && z.sub === r.sub) === i);
      if (bias()) rows.sort((a, b) => a.d - b.d); show([...kept(t), ...rows], rows.length ? '' : 'Nothing found. Try adding the town.');
    } catch { if (my === seq) show(L, 'Search needs a signal. Try again.'); }
  }
  function typed() {
    const t = q.value.trim(), my = ++seq; clearTimeout(wait); if (!t) return document.activeElement === q ? empty() : hide(); if (t.length < 2) return hide();
    const K = pinning ? [] : kept(t), loc = local(t), off = gOff || !navigator.onLine; show([...K, ...loc], off ? (loc.length || K.length ? '' : 'Nothing on this map.') + (navigator.onLine && t.length > 2 ? ' Press search on the keyboard to look everywhere.' : '') : '');
    if (!off && t.length > 2) wait = setTimeout(async () => { try { const g = await google(t); if (my !== seq) return; const near = g.filter(r => r.d != null && r.d < 80000), G2 = bias() ? [...near, ...g.filter(r => !near.includes(r))] : g; const C = isCorner(t) ? loc.slice(0, 2) : []; show([...K, ...C, ...(g.length ? G2.filter(r => !C.some(c => c.n.toLowerCase() === r.n.toLowerCase())) : C.length ? [] : loc)], g.length ? 'Powered by Google' : 'Nothing found. Try adding the town.'); } catch { if (my === seq) typed(); } }, 220);
  }
  q.oninput = typed; q.addEventListener('focus', typed);
  q.addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); if (gOff || !gUsed) return world(); L[0]?.run(); });
  h.onclick = e => { const b = e.target.closest('[data-i]'); if (b) L[b.dataset.i]?.run(); };
}
// ---- website only: things set once. Home and a second place, the easy pace, the maps kept on this phone, and moving saved routes between phones.
function settingsView() {
  const P = spotsKept(), row = (k, word) => { const z = pinOf(k); return pickRow(word, z ? esc(z[1].addr || z[1].n) : 'Not set', 'pin' + k, word, [...(z ? [['p:' + z[0], z[1].n, true]] : [['', 'Not set', true]]), ...P.filter(([id]) => id !== z?.[0]).map(([id, p]) => ['p:' + id, p.n]), ['new', 'Search for an address…'], ...(z ? [['none', 'Remove']] : [])]); };
  view.innerHTML = `<div class="row sp"><h1>Settings</h1><button class="bk" data-a="plan" aria-label="Back">${bi('back')}</button></div>
  <div class="grp setg">${row('home', 'Home')}${row('two', 'Second place')}</div><p class="dim">One tap from the opening screen. Home is also beside Near me.</p>
  ${paceRow()}${wptRow()}${mapList()}<h2>Move to another phone</h2><div class="one"><button class="alt" data-w="backup">${bi('copy')}Copy to another device</button><button class="alt" data-w="restore">${bi('file')}Add from a file</button></div><p class="dim" id="keepsay">${keepSay()}</p><p class="dim">${verSay()}</p>`;
}
// Workouts on the plan screen, for everyone. With intervals.icu connected, the calendar is read ahead so the list is ready.
function workRow() {
  if (icu.key && Date.now() - icu.at > 36e5 && !icu.busy && navigator.onLine) { icu.at = Date.now(); icuLoad(); }
  return `<div class="wrow"><button class="rowb" data-w="work" aria-label="Workouts"><span>Workout</span><b class="wnone">Pick one</b>${bi('next')}</button></div>`;
}
view.addEventListener('click', e => { if (e.target.closest('[data-w=settings]')) go('settings'); });
view.addEventListener('change', e => { const m = /^pin(home|two)$/.exec(e.target.id); if (!m) return; const k = m[1], v = e.target.value; if (v === 'new') { pinSet(k, null); return pinGo(k); } pinSet(k, v.startsWith('p:') ? v.slice(2) : null); settingsView(); });
// ---- website only: routes that runners and running groups recommend, mixed in with the normal results and marked with a small icon
const PICKS = [{"id": "prospect", "n": "Prospect Park loop", "kind": "laps", "mi": 3.35, "by": "Prospect Park Track Club", "park": "Grand Army Plaza", "why": "The home loop for Brooklyn runners: no cars, one real hill on the east side, and always other people running.", "meet": "Club runs: Wednesdays 7 PM at Grand Army Plaza, 3 or more miles, and Fridays 7 AM at Parkside and Ocean Avenues, one or two easy loops.", "src": [["Prospect Park Track Club group runs", "https://pptc.org/group-runs"], ["Fleet Feet New York running guide", "https://www.fleetfeet.com/local-guides/new-york-city/where-to-run-in-new-york-city"]], "only": ["West Drive", "East Drive"], "at": [40.6731, -73.97], "pts": [[40.6718, -73.9695], [40.6612, -73.9776], [40.6526, -73.9718], [40.6538, -73.9658], [40.6611, -73.9645]]}, {"id": "piers", "n": "Brooklyn Bridge Park piers", "kind": "ob", "mi": 1.1, "min": 2, "by": "Prospect Park Track Club", "park": "Pier 6, Atlantic Avenue", "why": "An easy, flat run along the piers with the harbor, both bridges and the skyline in view the whole way.", "meet": "The club runs here Fridays at 7 AM from the Pier 6 entrance at Atlantic Avenue, 2 to 3 easy miles, then coffee.", "src": [["Prospect Park Track Club group runs", "https://pptc.org/group-runs"], ["Where to run in Brooklyn, by run coach Marnie Kunz", "https://runstreet.com/blog/where-to-run-in-brooklyn-a-guide"]], "only": ["Brooklyn Bridge Park Greenway"], "at": [40.6925, -74.0003], "pts": [[40.6925, -74.0003], [40.699, -73.998], [40.7044, -73.9923]]}, {"id": "heights", "n": "Waterfront and Heights Promenade", "kind": "loop", "mi": 3.1, "by": "Great Runs", "park": "Atlantic Avenue and Hicks Street", "why": "Out along the piers and under the Brooklyn Bridge, then back up on the Promenade for the same view from above. There are two short, steep hills on the way back.", "src": [["Great Runs: Brooklyn waterfront", "https://greatruns.com/?p=8484"]], "at": [40.6908, -73.9969], "pts": [[40.6908, -73.9969], [40.6925, -74.0003], [40.699, -73.998], [40.7037, -73.9932], [40.7044, -73.9923], [40.7025, -73.9943], [40.6999, -73.9957], [40.6954, -73.9983]]}, {"id": "bridges", "n": "Two Bridges loop", "kind": "loop", "mi": 3.6, "by": "Run coach Marnie Kunz", "park": "Washington and Prospect Streets", "why": "Over the Brooklyn Bridge and back on the Manhattan Bridge, so two climbs and two sets of views. Go before 8 AM, because the Brooklyn Bridge fills with walkers.", "src": [["Two-bridge loop, by run coach Marnie Kunz", "https://www.runstreet.com/blog/manhattan-bridge-running-route"], ["Great Runs: Two Bridges", "https://greatruns.com/brooklyn-two-bridges-3/"]], "only": ["Brooklyn Bridge Promenade", "Manhattan Bridge", "Centre Street", "Worth Street", "Bowery", "Jay Street", "Prospect Street", "Washington Street", "Brookyln Bridge Promenade", "Chatham Square"], "at": [40.7003, -73.9896], "pts": [[40.70074, -73.98973], [40.7004, -73.98964], [40.70718, -73.99822], [40.71243, -74.00458], [40.71467, -74.00237], [40.71516, -74.0021], [40.71402, -73.99749], [40.71565, -73.99618], [40.6997, -73.98662], [40.70063, -73.98663]]}, {"id": "bayridge", "n": "Bay Ridge shoreline", "kind": "ob", "mi": 4.0, "min": 3, "by": "Great Runs and run coach Marnie Kunz", "park": "69th Street Pier", "why": "A long, flat path beside the harbor and under the Verrazzano Bridge, with nothing to stop for. Little shade, and it can be windy.", "src": [["Great Runs: Bay Ridge shoreline", "https://greatruns.com/brooklyn-bay-ridge-shoreline/"], ["Coney Island routes, by run coach Marnie Kunz", "https://www.runstreet.com/blog/coney-island-running-route"]], "at": [40.63904, -74.03668], "pts": [[40.63904, -74.03668], [40.6306, -74.0408], [40.6298, -74.041], [40.6209, -74.0415], [40.62, -74.0414], [40.6108, -74.0366], [40.6035, -74.0206], [40.5957, -74.0006]], "only": ["Shore Road Greenway", "Belt Parkway Bike Path", "Shore Parkway Bike Path"]}, {"id": "oceanpkwy", "n": "Ocean Parkway to Coney Island", "kind": "ob", "mi": 5.5, "min": 4, "by": "COROS New York guide and run coach Marnie Kunz", "park": "Machate Circle, Prospect Park", "why": "The straight shot from Prospect Park to the ocean, slightly downhill going out. It is also the second half of the Brooklyn Half course.", "src": [["COROS New York running guide", "https://coros.com/stories/latest-news/c/run-the-world-nyc-guide"], ["Coney Island routes, by run coach Marnie Kunz", "https://www.runstreet.com/blog/coney-island-running-route"]], "only": ["Ocean Parkway", "Ocean Parkway Bike Path"], "at": [40.6511, -73.9727], "pts": [[40.6511, -73.9727], [40.63, -73.9717], [40.605, -73.968], [40.5754, -73.969]]}, {"id": "boardwalk", "n": "Coney Island Boardwalk", "kind": "ob", "mi": 2.5, "min": 2, "by": "Great Runs and run coach Marnie Kunz", "park": "Brighton Beach", "why": "Flat, car-free and right on the ocean, past the Wonder Wheel and the Cyclone. Go before 9 AM on summer weekends.", "src": [["Coney Island routes, by run coach Marnie Kunz", "https://www.runstreet.com/blog/coney-island-running-route"], ["Great Runs: Coney Island", "https://greatruns.com/brooklyn-coney-island-2/"]], "only": ["Riegelmann Boardwalk"], "at": [40.5757, -73.9552], "pts": [[40.5757, -73.9552], [40.5732, -73.98], [40.5723, -74.0023]]}, {"id": "fortgreene", "n": "Fort Greene and Prospect Park", "kind": "loop", "mi": 7, "by": "Brooklyn Magazine’s half marathon guide", "park": "Fort Greene Park", "why": "From the monument in Fort Greene Park down to Prospect Park, once around the loop, then home with a last climb. Picked for having few lights on the way.", "src": [["Where to train for the Brooklyn Half", "https://www.bkmag.com/?p=42688"]], "only": ["Fulton Street", "Vanderbilt Avenue", "West Drive", "East Drive"], "at": [40.692, -73.976], "pts": [[40.692, -73.976], [40.68588, -73.97337], [40.6835, -73.968], [40.6745, -73.969], [40.6718, -73.9695], [40.6612, -73.9776], [40.6526, -73.9718], [40.6538, -73.9658], [40.6611, -73.9645], [40.6718, -73.9695], [40.6745, -73.969], [40.6835, -73.968], [40.68588, -73.97337]]}, {"id": "ashokan", "n": "Ashokan Rail Trail", "kind": "ob", "mi": 11.3, "min": 3, "by": "Onteora Runners Club", "park": "Woodstock Dike Trailhead", "why": "The club holds an 8 mile race here in August. Smooth crushed stone beside the reservoir, no roads to cross, and flat enough to hold a pace.", "src": [["Onteora Runners Club events", "https://www.onteorarunners.org/events"], ["Ashokan Rail Trail 8 Miler", "https://runscore.runsignup.com/Race/NY/WestHurley/TheORCAshokanRailTrail8Miler"]], "only": ["Ashokan Rail Trail", "Boiceville Bridge", "Butternut Bridge"], "at": [41.9942, -74.0955], "pts": [[41.9942, -74.0955], [41.975, -74.1977], [42.0022, -74.2706]]}, {"id": "oandw", "n": "O&W Rail Trail to Hurley", "kind": "ob", "mi": 3.7, "min": 3, "by": "Onteora Runners Club", "park": "Dietz Stadium", "why": "The club’s free New Year’s Day run: from the stadium onto the rail trail toward Hurley and back, about 5 miles. Kingston’s Capital to Capital 5K uses it too.", "meet": "The next New Year’s run is listed for January 1, 2027 at Dietz Stadium.", "src": [["Onteora Runners Club events", "https://www.onteorarunners.org/events"], ["Capital to Capital 5K", "https://www.onteorarunners.org/events/capital-to-capital-5k"]], "only": ["O&W Connector", "The O&W Rail Trail"], "at": [41.9382, -74.0268], "pts": [[41.9382, -74.0268], [41.9232, -74.0656], [41.9094, -74.0761]]}, {"id": "classic10k", "n": "Kingston Classic 10K course", "kind": "loop", "mi": 6.2, "by": "Kiwanis Kingston Classic", "park": "Maritime Museum, East Strand", "why": "The course of Kingston’s long-running spring race: the Rondout waterfront, the Brickyard Trail along the Hudson and back, then the old trolley trail at Kingston Point. North Street has no sidewalk, so take care there.", "src": [["Kingston Classic 10K course", "https://www.kiwaniskingstonclassic.com/10k-race/"]], "only": ["East Strand Street", "North Street", "Hudson River Brickyard Trail", "Delaware Avenue", "Kingston Point Rail Trail"], "at": [41.9187, -73.9815], "pts": [[41.9187, -73.9815], [41.9239, -73.9702], [41.9341, -73.9682], [41.9517, -73.964], [41.9341, -73.9682], [41.9284, -73.9641], [41.9268, -73.9624], [41.9239, -73.9702]]}, {"id": "greenline", "n": "Kingston waterfront and Brickyard", "kind": "loop", "mi": 9.8, "by": "Great Runs", "park": "East Chester Street and Jansen Avenue", "why": "The long version of the waterfront: down the rail trail and its tunnel to the Rondout, along to Kingston Point, and out the Brickyard Trail under the cliffs. Most of the climbing is on the way home.", "src": [["Great Runs: Kingston waterfront", "https://greatruns.com/hudson-valley-ny-kingston-waterfront-brickyard-trail/"]], "at": [41.9263, -73.9917], "pts": [[41.9263, -73.9917], [41.9209, -73.9833], [41.9153, -73.9887], [41.9187, -73.9815], [41.9268, -73.9624], [41.9341, -73.9682], [41.9517, -73.964], [41.9341, -73.9682], [41.9239, -73.9702], [41.9187, -73.9815], [41.9209, -73.9833]]}, {"id": "cuomo", "n": "Cuomo Bridge path", "kind": "ob", "mi": 3.6, "min": 3, "by": "Great Runs and Go Love NY", "park": "Westchester Landing", "why": "A smooth, wide path across the Hudson with six overlooks. Fully open to wind and sun, so check both first.", "src": [["Great Runs: Cuomo Bridge", "https://greatruns.com/westchester-ny-cuomo-bridge/"], ["Go Love NY winter running guide", "https://goloveny.substack.com/p/my-winter-running-guide"]], "only": ["Tappan Zee Bridge Path"], "at": [41.0658, -73.8626], "pts": [[41.0658, -73.8626], [41.0801, -73.9216]]}, {"id": "aqueduct", "n": "Aqueduct through Lyndhurst", "kind": "ob", "mi": 2.6, "min": 2, "by": "Go Love NY and runner Peter Bakwin", "park": "Main Street, Irvington", "why": "North from Irvington on soft, level ground, across the lawn of the Lyndhurst mansion, with river views. Bakwin ran the whole 41 mile aqueduct and called it easy running.", "src": [["Go Love NY winter running guide", "https://goloveny.substack.com/p/my-winter-running-guide"], ["Running the whole aqueduct", "https://aqueduct.org/blog/trail-tunnel-notes-jogging-entire-length-trail/"]], "only": ["Old Croton Aqueduct Trail", "Old Croton Aqueduct State Park", "Aqueduct Lane"], "at": [41.0396, -73.8665], "pts": [[41.0396, -73.8665], [41.0528, -73.8644], [41.0641, -73.8611], [41.0737, -73.8588]]}, {"id": "swanlake", "n": "Swan Lake, Brothers’ Path", "kind": "laps", "mi": 1.1, "by": "Nice Jewish Runners Westchester", "park": "Rockefeller Preserve visitor center", "why": "About a mile of carriage road around the lake, so you can do as many laps as you like. The group has used it for a 3 lap 5K.", "src": [["Nice Jewish Runners event", "https://www.heylo.com/event/-O8ZqginN3vwC0D6GGpA"], ["Preserve trail map", "https://parks.ny.gov/documents/parks/RockefellerTrailMapandDestinationsGuide.pdf"]], "only": ["Brothers' Path"], "at": [41.1115, -73.8365], "pts": [[41.1115, -73.8322], [41.1053, -73.8359], [41.1108, -73.8311]]}, {"id": "bridges13", "n": "13 Bridges Loop", "kind": "laps", "mi": 2.03, "by": "Great Runs", "park": "Sleepy Hollow Road lot", "why": "A carriage road loop in the Pocantico River part of the preserve that crosses bridge after bridge. The junctions are confusing, so follow your watch.", "meet": "Rivertown Runners use the preserve and the aqueduct for open runs, Saturdays and Sundays at 8 AM from Sleepy Hollow High School. Their loop changes, so this isn’t their exact route.", "src": [["Great Runs: Rockefeller State Park", "https://greatruns.com/westchester-county-ny-rockefeller-state-park/"], ["Rivertown Runners group runs", "https://rivertownrunners.org/group-runs/"]], "only": ["13 Bridges Loop"], "at": [41.1068, -73.8448], "pts": [[41.107, -73.8499], [41.118, -73.846], [41.111, -73.8475]]}, {"id": "djurgarden", "n": "Djurgården island loop", "kind": "loop", "mi": 5.6, "by": "Peter Häggström, a former Swedish track champion, and Great Runs", "park": "Djurgårdsbron, south side", "why": "Stockholm’s favorite place to run: mostly flat paths by the water and the canal, with few cars and good footing nearly all the way.", "meet": "Local groups on Meetup have started laps of the island from the Blue Gate and the Nordic Museum.", "src": [["Peter Häggström’s five best runs, Visit Stockholm", "https://visitstockholm.com/see-do/activities/peter-haggstrom-my-5-best-runs"], ["Great Runs: Djurgården", "https://greatruns.com/stockholm-djurgarden-2/"], ["A group run around the island, Meetup", "https://www.meetup.com/capysthenics/events/315794060/"]], "only": [], "at": [59.3307, 18.094], "pts": [[59.3307, 18.094], [59.3284, 18.0963], [59.3243, 18.098], [59.3232, 18.105], [59.324, 18.1103], [59.3225, 18.1165], [59.3212, 18.12], [59.3205, 18.1216], [59.3213, 18.1229], [59.3225, 18.1255], [59.323, 18.1315], [59.3223, 18.138], [59.3217, 18.1428], [59.3225, 18.1454], [59.3212, 18.148], [59.3208, 18.15], [59.3214, 18.154], [59.3225, 18.1553], [59.324, 18.1486], [59.3256, 18.1494], [59.3264, 18.146], [59.3278, 18.139], [59.3292, 18.133], [59.33, 18.125], [59.3295, 18.1195], [59.33, 18.1145], [59.3295, 18.105], [59.3285, 18.1015], [59.3292, 18.098], [59.3302, 18.096]]}, {"id": "kungsholmen", "n": "Around Kungsholmen", "kind": "loop", "mi": 5.65, "by": "Peter Häggström, a former Swedish track champion, and Great Runs", "park": "City Hall", "why": "A loop of the island from City Hall, mostly beside the water, past Rålambshov park and the Hornsberg waterfront.", "src": [["Peter Häggström’s five best runs, Visit Stockholm", "https://visitstockholm.com/see-do/activities/peter-haggstrom-my-5-best-runs"], ["Great Runs: Kungsholmen", "https://greatruns.com/stockholm-kungsholmen-2/"]], "only": [], "at": [59.3281, 18.056], "pts": [[59.3281, 18.056], [59.3266, 18.05], [59.3263, 18.0435], [59.327, 18.0375], [59.3277, 18.034], [59.3285, 18.0287], [59.3277, 18.027], [59.3264, 18.0245], [59.325, 18.0237], [59.3251, 18.019], [59.3253, 18.013], [59.3285, 18.0125], [59.3286, 18.0095], [59.331, 18.0083], [59.3322, 18.003], [59.334, 18.0036], [59.336, 18.0035], [59.3368, 18.0048], [59.3384, 18.0018], [59.3405, 18.007], [59.3403, 18.012], [59.3389, 18.0205], [59.338, 18.028], [59.3371, 18.0325], [59.3361, 18.0385], [59.3355, 18.0425], [59.3346, 18.0455], [59.3338, 18.0482], [59.3326, 18.0491], [59.3295, 18.052]]}, {"id": "sodermalm", "n": "Around Södermalm", "kind": "loop", "mi": 7.0, "by": "Great Runs", "park": "Slussen", "why": "A lap of the whole island, with the high views from Monteliusvägen first and the long waterside path at Årstaviken after. Has some hills and steps.", "src": [["Great Runs: Södermalm", "https://greatruns.com/stockholm-sodermalm-2/"], ["Running routes in Stockholm, Culture Trip", "https://theculturetrip.com/europe/sweden/articles/10-peaceful-running-routes-in-stockholm"]], "only": [], "at": [59.3201, 18.07], "pts": [[59.3201, 18.07], [59.3206, 18.06], [59.32, 18.054], [59.3206, 18.043], [59.3193, 18.0295], [59.317, 18.0268], [59.3149, 18.0305], [59.3138, 18.0345], [59.3123, 18.0375], [59.3108, 18.0398], [59.3097, 18.0448], [59.3085, 18.05], [59.3071, 18.057], [59.3051, 18.0635], [59.3049, 18.067], [59.3058, 18.075], [59.3048, 18.083], [59.3065, 18.0915], [59.309, 18.0985], [59.3115, 18.0989], [59.3138, 18.1], [59.315, 18.095], [59.3172, 18.086], [59.3189, 18.0775]]}, {"id": "arstaviken", "n": "Årstaviken bay loop", "kind": "loop", "mi": 4.5, "by": "Suunto, the sports watch maker", "park": "Eriksdalsbadet pool", "why": "The waterside path, a bridge, the woods at Årsta, and a bridge back. Swedish TV news called a stretch of this path the most-run in the country.", "src": [["Suunto’s three must-run routes", "https://us.suunto.com/blogs/blog/3-must-run-routes-in-Stockholm"], ["TV4 on Sweden’s most-run stretch", "https://www.tv4.se/artikel/6qNSEVt3TecKpiSsrmygf6/han-har-sprungit-den-hundratals-ganger-haer-aer-sveriges-mest-loepta-straecka"]], "only": [], "at": [59.3062, 18.0602], "pts": [[59.3062, 18.0602], [59.3085, 18.05], [59.3097, 18.0444], [59.308, 18.0405], [59.3049, 18.04], [59.3035, 18.052], [59.3025, 18.06], [59.302, 18.0665], [59.3005, 18.0725], [59.3004, 18.078], [59.3032, 18.08], [59.305, 18.0787], [59.3058, 18.075], [59.3049, 18.067]]}, {"id": "trekanten", "n": "Trekanten lake laps", "kind": "laps", "mi": 1.16, "by": "Great Runs", "park": "Trekantsparken, Liljeholmen", "why": "A short, flat lap around a small lake, good for counting laps or adding on to Södermalm.", "src": [["Great Runs: Södermalm, with Trekanten added", "https://greatruns.com/stockholm-sodermalm-2/"], ["Urban running routes in Stockholm", "https://www.stockholm-spirit.com/guides/urban-running-routes-stockholm/"]], "only": [], "at": [59.312, 18.0217], "pts": [[59.312, 18.0217], [59.3133, 18.017], [59.313, 18.014], [59.3131, 18.0115], [59.3125, 18.0095], [59.3108, 18.0097], [59.3108, 18.014], [59.3107, 18.018]]}, {"id": "hagaparkrun", "n": "Haga parkrun loop", "kind": "laps", "mi": 1.42, "by": "Haga parkrun", "park": "South end of Hagaparken", "why": "The loop from the free Saturday 5K, run twice there: a steady climb up one side of the park and a fast descent to the lake.", "meet": "Saturdays at 9:30 AM, 5 km, free. Sign up once on the parkrun site and bring your barcode.", "src": [["Haga parkrun course notes", "https://parkruntourist.substack.com/p/haga-parkrun-stockholm"], ["A runner’s report, Karolinska Institutet", "https://studentblogs.ki.se/running-in-sweden-parkrun"], ["The marked route on OpenStreetMap", "https://www.openstreetmap.org/relation/10743012"]], "only": [], "at": [59.35499, 18.03843], "pts": [[59.35732, 18.03506], [59.36078, 18.03167], [59.36408, 18.03004], [59.36285, 18.03513], [59.35997, 18.03974], [59.35649, 18.03811]]}, {"id": "brunnsviken", "n": "Around Brunnsviken", "kind": "loop", "mi": 7.55, "by": "Great Runs", "park": "Brunnsviken south shore, by Roslagstull", "why": "A full loop of the lake through Hagaparken, the botanical garden and the university shore. There’s a yearly 12 km race around the lake too.", "src": [["Great Runs: Hagaparken", "https://greatruns.com/stockholm-hagaparken-2/"], ["Brunnsviken runt race", "https://gotrail.run/en/event/brunnsviken-runt"], ["The marked route on OpenStreetMap", "https://www.openstreetmap.org/relation/21710339"]], "only": [], "at": [59.3537, 18.0522], "pts": [[59.37785, 18.01421], [59.37914, 18.01843], [59.3783, 18.02289], [59.37703, 18.02725], [59.37633, 18.03168], [59.37543, 18.03618], [59.37582, 18.03901], [59.37728, 18.0418], [59.37646, 18.04654], [59.37534, 18.04641], [59.37363, 18.04487], [59.37187, 18.04696], [59.37115, 18.04271], [59.36973, 18.04188], [59.36799, 18.04457], [59.36574, 18.04609], [59.36416, 18.05022], [59.36222, 18.05008], [59.36035, 18.05119], [59.35917, 18.05501], [59.3576, 18.05096], [59.35552, 18.05349], [59.35373, 18.05167], [59.35501, 18.04792], [59.35276, 18.0468], [59.35235, 18.04296], [59.35481, 18.04264], [59.35714, 18.04251], [59.35922, 18.03943], [59.3615, 18.03756], [59.36222, 18.03875], [59.36295, 18.04275], [59.36513, 18.04079], [59.36621, 18.03754], [59.36809, 18.03494], [59.37028, 18.0325], [59.37073, 18.0277], [59.37271, 18.02453], [59.37367, 18.02013], [59.37547, 18.01658]]}, {"id": "lilljans", "n": "Lill-Jansskogen lit trail", "kind": "laps", "mi": 1.74, "by": "Great Runs", "park": "Olympic Stadium, forest side", "why": "A soft, lit forest loop right behind the 1912 Olympic Stadium, so it works after dark.", "src": [["Great Runs: Olympic sites and parks", "https://greatruns.com/stockolm-olympic-sites-and-parks/"], ["The marked route on OpenStreetMap", "https://www.openstreetmap.org/relation/16757606"]], "only": [], "at": [59.35005, 18.07556], "pts": [[59.35005, 18.07556], [59.34963, 18.07977], [59.35158, 18.08187], [59.35285, 18.07716], [59.35352, 18.07243], [59.35492, 18.06792], [59.35483, 18.06486], [59.35326, 18.06771], [59.35193, 18.07184]]}, {"id": "hellas10", "n": "Hellas 10K trail", "kind": "loop", "mi": 5.77, "by": "Hellas sports club", "park": "Hellasgården", "why": "The club’s own marked 10K through the Nacka forest: hilly gravel and trail. In winter some trails here are kept for skiing.", "src": [["Hellasgården running trails, Naturkartan", "https://www.naturkartan.se/en/stockholms-lan/hellasgardens-motionsspar"], ["Great Runs: Hellasgården", "https://greatruns.com/stockholm-hellasgarden/"], ["The marked route on OpenStreetMap", "https://www.openstreetmap.org/relation/14428691"]], "only": [], "at": [59.28757, 18.1531], "pts": [[59.28106, 18.17932], [59.27979, 18.17491], [59.27971, 18.16981], [59.27945, 18.16463], [59.28028, 18.15972], [59.28072, 18.15464], [59.28264, 18.15634], [59.28457, 18.15376], [59.28687, 18.15159], [59.28866, 18.15521], [59.2883, 18.15989], [59.28622, 18.16139], [59.28504, 18.16603], [59.2835, 18.17005], [59.28409, 18.17515], [59.28362, 18.17757], [59.28113, 18.17926], [59.28116, 18.18335], [59.27847, 18.18318], [59.27682, 18.18421], [59.27523, 18.18792], [59.27376, 18.19183], [59.27257, 18.19652], [59.27157, 18.20052], [59.27284, 18.20443], [59.2737, 18.20137], [59.27512, 18.19746], [59.27741, 18.19491], [59.27932, 18.1916], [59.27975, 18.1868]]}, {"id": "kalltorp", "n": "Källtorpssjön lake loop", "kind": "laps", "mi": 3.05, "by": "Great Runs", "park": "Hellasgården", "why": "A woodland lap of the lake at Hellasgården. Hilly, with a café at the start.", "src": [["Great Runs: Hellasgården", "https://greatruns.com/stockholm-hellasgarden/"], ["The marked route on OpenStreetMap", "https://www.openstreetmap.org/relation/14448597"]], "only": [], "at": [59.29032, 18.16005], "pts": [[59.29032, 18.16005], [59.29043, 18.15826], [59.29107, 18.15413], [59.29285, 18.15735], [59.29497, 18.15919], [59.2959, 18.16351], [59.29584, 18.16798], [59.29417, 18.17004], [59.29203, 18.17275], [59.28976, 18.17427], [59.2885, 18.17811], [59.28717, 18.18189], [59.28621, 18.18002], [59.28654, 18.17552], [59.28725, 18.17059], [59.28903, 18.16833], [59.2893, 18.16462]]}, {"id": "gronsta", "n": "Lidingöloppet’s last 10K", "kind": "loop", "mi": 6.12, "by": "the City of Lidingö and Suunto, the sports watch maker", "park": "Grönsta gärde, end of Grönstavägen", "why": "The closing stretch of Sweden’s famous cross-country race: hilly forest gravel by the shore. Lit from sunset to 10 PM.", "src": [["Grönsta to Sticklinge 10 km trail, City of Lidingö", "https://www.naturkartan.se/en/stockholms-lan/gronsta-sticklinge-milspar"], ["Suunto’s three must-run routes", "https://us.suunto.com/blogs/blog/3-must-run-routes-in-Stockholm"], ["The marked route on OpenStreetMap", "https://www.openstreetmap.org/relation/17895200"]], "only": [], "at": [59.37887, 18.15585], "pts": [[59.38121, 18.15394], [59.38222, 18.14941], [59.38294, 18.14549], [59.38514, 18.14384], [59.38607, 18.1392], [59.38645, 18.1342], [59.38622, 18.12934], [59.38718, 18.12482], [59.38899, 18.12138], [59.38925, 18.11654], [59.38924, 18.11204], [59.39012, 18.10798], [59.38953, 18.10321], [59.38735, 18.10143], [59.38578, 18.09736], [59.38362, 18.09748], [59.3819, 18.10123], [59.37993, 18.10402], [59.37796, 18.10718], [59.37718, 18.11185], [59.37695, 18.11684], [59.37596, 18.12133], [59.37415, 18.12423], [59.37404, 18.12939], [59.37265, 18.13301], [59.375, 18.13502], [59.37712, 18.13592], [59.37745, 18.14016], [59.37713, 18.14536], [59.37914, 18.14299], [59.37895, 18.14665], [59.37794, 18.15133]]}, {"id": "citysights", "n": "Early morning city loop", "kind": "loop", "mi": 5.55, "by": "Peter Häggström, a former Swedish track champion", "park": "Slussen", "why": "The Old Town, the palace, the Strandvägen waterfront, Karlavägen’s trees and Humlegården. Go early, before the traffic. He ends with a coffee on Götgatan.", "src": [["Peter Häggström’s five best runs, Visit Stockholm", "https://visitstockholm.com/see-do/activities/peter-haggstrom-my-5-best-runs"]], "only": [], "at": [59.3203, 18.0722], "pts": [[59.3203, 18.0722], [59.3265, 18.0687], [59.3276, 18.0708], [59.329, 18.0695], [59.3296, 18.0745], [59.3322, 18.0765], [59.3315, 18.084], [59.3318, 18.0925], [59.3328, 18.098], [59.3355, 18.1005], [59.337, 18.094], [59.34, 18.0785], [59.3392, 18.0728], [59.3377, 18.0703], [59.335, 18.0737], [59.3337, 18.0735], [59.3325, 18.0706], [59.3297, 18.0715], [59.329, 18.0695], [59.3276, 18.0708], [59.3255, 18.0755], [59.3222, 18.0745]]}], PICKED = 'December 2026', PICK = Object.fromEntries(PICKS.map(p => [p.id, p])), toMap = q => [(q[1] - M.origin[0]) * M.origin[2], (q[0] - M.origin[1]) * M.origin[3]];
const recIcon = (r, t = 'Recommended by runners') => PICK[r.pick] ? `<svg class="reci" viewBox="0 0 24 24" role="img" aria-label="${t}"><circle cx="12" cy="12" r="12"/><circle class="h" cx="14.8" cy="5.4" r="1.9"/><path d="M7.6 10.4l3-2.4 3.2 1-2 4.4 2.9 2.2-.8 4M11.4 13.8l-1.7 2.8-3.6.3M13.8 9l1.8 2.5 2.7.1"/></svg>` : '';
// Recommended routes that fit this distance: on foot from the start, or from their own start when it is within lim minutes.
async function recs(o, lim) {
  if (o.include?.length || o.area || o.end) return [];
  const L = PICKS.map(p => { const at = toMap(p.at), m = mins([0, ...at]); return { ...p, at, pts: p.pts.map(toMap), m, far: m > 4 && m <= lim }; }).filter(p => p.far || Math.hypot(p.at[0] - o.start[0], p.at[1] - o.start[1]) < o.miles * MI);
  if (!L.length) return []; try { return (await ask('picks', { o: { ...o, picks: L.map(({ id, kind, mi, min, only, at, pts, m, far, park }) => ({ id, kind, mi, min, only, at, pts, m, far, park })) } })) || []; } catch { return []; }
}
const drivenCost = q => q.score + (q.mins || 0) * COST;
// A route already in the list that is the same run gets the icon. Up to two others join, in order of their match.
function mixRecs(rec) {
  const dots = P => { const o = []; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 25)); for (let j = 0; j < n; j++) o.push([a + (c - a) * j / n, b + (d - b) * j / n]); } return o; }, cell = (x, y) => Math.floor(x / 35) + '_' + Math.floor(y / 35);
  const shape = P => { const D = dots(P), near = new Set(); for (const [x, y] of D) for (const i of [-35, 0, 35]) for (const j of [-35, 0, 35]) near.add(cell(x + i, y + j)); return { D, near }; }, on = (a, b) => a.D.filter(p => b.near.has(cell(...p))).length / Math.max(1, a.D.length); // the two sides of a park drive count as the same road
  const S = routes.map(r => shape(r.P)), n = routes.length, done = new Set(), add = [];
  for (const q of [...rec].sort((a, b) => drivenCost(a) - drivenCost(b))) {
    if (done.has(q.pick)) continue; const s = shape(q.P), line = shape(q.line), loop = PICK[q.pick].kind !== 'ob'; let same = false; // any stretch of a recommended trail counts, but a loop has to be the whole loop
    for (let i = 0; i < n; i++) if (on(S[i], line) > .75 && (!loop || on(line, S[i]) > .85)) { routes[i].pick ||= q.pick; same = true; }
    if (!same && add.length < 2 && drivenCost(q) < 1.65) { const r = take(q, q); r.sc = drivenCost(q); add.push(r); same = true; } if (same) done.add(q.pick); // below about 25 match it isn't worth showing
  }
  routes = [...routes, ...add].sort((a, b) => a.sc - b.sc);
  // laps of one park from two starts are one choice: keep the nearer start
  routes = routes.filter((r, i) => !r.lapName && PICK[r.pick]?.kind !== 'laps' || !routes.some((q, j) => q !== r && nameOf(q) === nameOf(r) && ((q.mins || 0) < (r.mins || 0) || (q.mins || 0) === (r.mins || 0) && j < i)));
}
const recNote = () => routes.some(r => PICK[r.pick]) ? `<p class="dim recn">${recIcon(routes.find(r => PICK[r.pick]))} Recommended by local runners, a club or a running guide</p>` : '';
const recRow = r => PICK[r.pick] ? ` <button class="rec" data-sec="pick" aria-label="Why runners recommend this route">${recIcon(r, '')}Runners’ pick</button>` : '';
function recBox(r) {
  const p = PICK[r.pick]; if (!p) return ''; const part = p.kind === 'ob' ? ' It’s cut to fit your distance.' : '';
  return `<h2 style="margin-top:4px">${recIcon(r)} ${esc(p.n)}</h2><p><b>Recommended by ${esc(p.by)}.</b> ${esc(p.why)}</p>${p.meet ? `<p>${esc(p.meet)}</p>` : ''}<h2>Where this comes from</h2><ul class="list">${p.src.map(([n, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('')}</ul><p class="dim">Checked ${PICKED}. The line is drawn from those descriptions on this app’s streets and trails, so it can differ a little from what they run.${part}</p>`;
}
// ---- website only: the Trails list. Every trail, and every park with trails, within a drive of the start, with a picture of its shape, and a page for the whole trail.
// The search (around() in builder.js) looks around the start itself, not at the map on the phone, so it works in any place.
const SITES = [{"k": "poets walk", "at": [41.985, -73.94], "n": "Poets’ Walk Park", "url": "https://www.scenichudson.org/explore-the-valley/scenic-hudson-parks/poets-walk-park/", "s": ["grass", "packed gravel"], "wet": "muddy after rain", "note": "Small gravel for about the first half mile, then mowed grass. Hilly, and very slippery and muddy after rain. The sign at the park warns of steep, rough and muddy ground. Dogs on a leash. Opens at 8:30 a.m. and closes around sunset."}, {"k": "hudson river brickyard trail", "at": [41.95, -73.97], "url": "https://www.scenichudson.org/explore-the-valley/scenic-hudson-parks/hudson-river-brickyard-trail"}, {"k": "shaupeneak ridge", "at": [41.83, -74.03], "url": "https://www.scenichudson.org/explore-the-valley/scenic-hudson-parks/shaupeneak-ridge/"}, {"k": "esopus meadows preserve", "at": [41.87, -73.95], "url": "https://scenichudson.org/parks/esopusmeadows"}, {"k": "river to ridge trail", "at": [41.75, -74.11], "url": "https://scenichudson.org/explore-the-valley/outdoor-adventures/adventure/river-to-ridge-trail/"}, {"k": "kingston point rail trail", "at": [41.925, -73.98], "url": "https://empiretrail.ny.gov/poughkeepsie-albany/city-kingston"}, {"k": "hudson valley rail trail", "at": [41.72, -73.99], "url": "https://empiretrail.ny.gov/poughkeepsie-albany/lloyd-new-paltz"}, {"k": "tappan zee bridge path", "at": [41.07, -73.89], "n": "Cuomo Bridge path", "url": "https://mariomcuomobridge.ny.gov/explore-bridge-path"}, {"k": "devils path", "at": [42.121, -74.086], "s": ["dirt"], "hard": 0.52}, {"k": "leonard park to marsh sanctuary trail", "at": [41.181, -73.71], "s": ["dirt"], "hard": 1}, {"k": "leanders way", "at": [41.247, -73.863], "s": ["unpaved"], "hard": 1}, {"k": "richards way", "at": [41.254, -73.852], "s": ["unpaved"], "hard": 1}, {"k": "mosholu pelham greenway", "at": [40.884, -73.887], "s": ["paved"], "hard": 0.13}, {"k": "pugsley creek greenway", "at": [40.812, -73.854], "s": ["paved"], "hard": 0.63}, {"k": "hutchinson river greenway", "at": [40.829, -73.841], "s": ["paved"], "hard": 0.07}, {"k": "prospect park", "rev": "https://www.google.com/maps/search/?api=1&query=Prospect+Park+Brooklyn", "at": [40.66, -73.97], "lap": 3.35, "lapn": "Park Drive"}, {"k": "central park", "at": [40.78, -73.97], "lap": 6.1, "lapn": "Park Drive"}, {"k": "ashokan rail trail", "rev": "https://www.traillink.com/trail/ashokan-rail-trail", "at": [41.98, -74.15], "whole": 1, "url": "https://www.ulstercountyny.gov/Our-County/Tourism-Recreation/Ashokan-Rail-Trail"}, {"k": "wallkill valley rail trail", "at": [41.83, -74.08], "whole": 1, "rev": "https://www.traillink.com/trail/wallkill-valley-rail-trail"}, {"k": "o&w connector", "at": [41.935, -74.045], "s": ["paved"], "revn": "O&W Rail Trail", "rev": "https://www.traillink.com/trail/ow-rail-trail/"}, {"k": "o&w rail trail", "at": [41.9, -74.1], "q": "packed gravel", "rev": "https://www.traillink.com/trail/ow-rail-trail/"}, {"k": "west drive", "at": [40.66, -73.97], "revn": "Prospect Park", "rev": "https://www.google.com/maps/search/?api=1&query=Prospect+Park+Brooklyn"}, {"k": "east drive", "at": [40.66, -73.97], "revn": "Prospect Park", "rev": "https://www.google.com/maps/search/?api=1&query=Prospect+Park+Brooklyn"}, {"k": "center drive", "at": [40.66, -73.97], "revn": "Prospect Park", "rev": "https://www.google.com/maps/search/?api=1&query=Prospect+Park+Brooklyn"}, {"k": "rockland lake jogging and bike path", "at": [41.139, -73.922], "s": ["paved"], "url": "https://parks.ny.gov/visit/state-parks/rockland-lake-state-park"}, {"k": "sing sing kill greenway", "at": [41.162, -73.864], "s": ["paved"], "url": "https://www.inossining.com/parks/sing-sing-kill-greenway"}, {"k": "old croton aqueduct trail", "at": [41.07, -73.86], "fd": 1}, {"k": "joseph b. clarke rail trail", "at": [41.04, -73.94], "s": ["paved"]}, {"k": "rockland lake state park", "at": [41.123, -73.913], "s": ["paved"], "url": "https://parks.ny.gov/visit/state-parks/rockland-lake-state-park"}], TMINS = [15, 30, 45], TSORT = [['best', 'Best for running'], ['near', 'Nearest'], ['long', 'Longest'], ['flat', 'Flattest']], TLINE = '#1b7434';
let tl = { key: '', c: null, km: 0, L: null, err: '', p: '' }, tMins = 30, tSort = 'best', tHikes = false, tIt = null, tPar = null, tShow = 20;
const onTrails = () => screen === 'trails' || screen === 'trail';
const trailWork = (m, ms = 60000, say) => new Promise((ok, no) => { const w = new Worker('builder-d85a5144.js'), end = f => { clearTimeout(t); w.terminate(); f(); }, t = setTimeout(() => end(() => no(new Error('slow'))), ms); w.onerror = () => end(() => no(new Error('broke'))); w.onmessage = ({ data: d }) => d.p != null && !d.r ? say?.(d.p, d.t) : d.err ? end(() => no(new Error(d.err))) : end(() => ok(d.r)); w.postMessage(m); });
const flatPts = l => { const o = []; for (let i = 0; i < l.length; i += 2) o.push([l[i], l[i + 1]]); return o; };
const kmTo = (la, lo) => { const [a, b] = ll(...S.start); return Math.hypot(la - a, (lo - b) * Math.cos(a * Math.PI / 180)) * 111.1; };
// ---- the search. The map server sees a rounded centre, never the exact start. What it finds stays on the phone for a month.
const trailBox = () => caches.open('gl-trails'), trailUrl = k => new URL('gl-trail/' + encodeURIComponent(k) + '.json', location.href).href;
const TV = 4; // raise it when the search learns to read more, so what phones have kept is looked up again
async function trailsFind() {
  const c = ll(...S.start).map(v => Math.round(v * 20) / 20), want = driveKm(tMins) + 4, key = c.join(','); if (tl.key === key && tl.km >= want && !tl.err) return;
  const f = tl = { key, c, km: want, L: tl.key === key ? tl.L : null, err: '', p: '' }, show = () => { if (tl === f && screen === 'trails') { const y = $('#sheet').scrollTop; f.bg = 1; render(); f.bg = 0; $('#sheet').scrollTop = y; draw(); } }, name = [1, 2, 3].map(i => key + '|' + (driveKm(TMINS[i - 1]) + 4)); let old = null;
  try { const b = await trailBox(); for (const n of name) { const r = await b.match(trailUrl(n)), j = r && await r.json(); if (j && j.v >= 3 && j.km >= want) { old = j; break; } } } catch {}
  const use = (L, km, part) => { f.part = !!part; if (part) f.wasPart = 1; f.km = km; f.L = L.map(tidyTrail); if (part) for (const t of f.L) if (!t.park && t.g.some(l => { for (let i = 0; i < l.length; i += 2) if (Math.abs(l[i] - c[0]) * 111 > 6.5 || Math.abs(l[i + 1] - c[1]) * 111 * Math.cos(c[0] * Math.PI / 180) > 6.5) return true; })) t.plus = 1; f.p = ''; show(); rainGet(f.L.map(t => [t.la, t.lo])).then(ok => ok && show()); if (S.start) crowdGet(...ll(...S.start)).then(ok => ok && show()); if (tl === f && screen === 'trails' && !$('#sheet').scrollTop) trailsFit(); };
  if (old) { use(old.L, old.km); if (old.v === TV && Date.now() - old.t < (old.sv ? 1 : 30) * 864e5 || !navigator.onLine) return; } // an older search, or one whose surveys didn't answer, shows while a new one runs
  try {
    const say = (p, t) => { f.p = t; const e = $('#tlp'); if (e && tl === f && !f.L) e.textContent = t + '…'; };
    if (!f.L && want > 14) use(await trailWork({ around: 8, center: c }, 60000, say), want, true); // a big city takes a while, so the closest ones show first
    const L = await trailWork({ around: want, center: c }, 150000, say); if (tl !== f && tl.key === key && tl.km > want) return;
    use(L, want); try { const b = await trailBox(); await b.put(trailUrl(key + '|' + want), new Response(JSON.stringify({ v: TV, sv: L.sv || 0, t: Date.now(), km: want, L }))); const K = await b.keys(); for (const k of K.slice(0, Math.max(0, K.length - 8))) await b.delete(k); } catch {}
  } catch { if (!old) { f.part = false; f.err = f.L ? 'The free map server is busy, so only the closest trails are here.' : navigator.onLine ? 'The free map server is busy, so the trails didn’t load.' : 'Finding trails needs a signal the first time.'; show(); } }
}
const siteKey = n => n.toLowerCase().replace(/^the /, '').replace(/ \(.*?\)/g, '').replace(/[-–]/g, ' ').replace(/[’']/g, '');
const siteSurf = q => ({ ...(q.s ? { s: q.s, q: 0, u: 0 } : {}), ...(q.q ? { q: q.q } : {}), ...(q.fd ? { fd: 1 } : {}) }); // surfaces read from an official page, over what the map says
function tidyTrail(o) { const site = n => SITES.find(z => z.k === siteKey(n) && Math.hypot(z.at[0] - o.la, z.at[1] - o.lo) < .25), q = site(o.n), t = { ...o, n: o.n.replace(/^The /, ''), ...(o.subs ? { subs: o.subs.map(x => { const z = site(x.n); return z ? { ...x, ...siteSurf(z) } : x; }) } : {}) }; return q ? { ...t, ...(q.n ? { n: q.n, osm: o.n } : {}), url: q.url, note: q.note, ...siteSurf(q), ...(q.wet ? { wet: q.wet } : {}), ...(q.hard != null ? { hard: q.hard } : {}), ...(q.lap ? { lap: q.lap, lapn: q.lapn } : {}), ...(q.whole ? { whole: 1 } : {}) } : t; }
// How far a trail is: from the start to the closest point anywhere on it, not to one of its ends, so a long trail that passes your door counts as near.
const trailKm = t => { const k = S.start[0] + ',' + S.start[1]; if (t.dkK !== k) { let m = kmTo(t.la, t.lo); for (const l of t.g) for (let i = 0; i < l.length; i += 2) { const d = kmTo(l[i], l[i + 1]); if (d < m) m = d; } t.dkK = k; t.dk = m; } return t.dk; };
const trailMin = t => { const k = trailKm(t); return k < 1.2 ? 0 : driveMin(k); };
// The drive shown for a trail, the same on its card and its page: to the lot once the lot is known, else to the closest point of the trail.
const trailDrive = t => { const z = trailLot(t); return trailKm(t) < 1.2 ? 0 : z ? kmTo(z[1], z[2]) < 1.2 ? 0 : driveMin(kmTo(z[1], z[2])) : trailMin(t); };
// How good a trail is to run on: 4 Great, 3 Good, 2 OK, 1 Rough. It means the same everywhere, so distance from you is left out.
// Smooth dirt counts the same as gravel or pavement. Steady climbs and some rocky footing take a step or two off, and ground
// you'd have to scramble over is Rough. Mostly grass is OK at best, because it turns slick. A trail under a mile, or one whose
// surface is only recorded as "unpaved" or not at all, is Good at best. `ft` is the climb per mile. Weather isn't in here.
const RATES = [null, ['Poor', '#b5532a'], ['OK', '#e8a317'], ['Good', '#7ab648'], ['Great', '#1b7434']];
// The score out of 10, built only from things the map can back up, each with its reason: how sure the surface is, grass, rocky footing,
// climbs steep enough to walk, and how far you can run without a break. Hills that are only hilly cost nothing (A's choice): they show in the climb and the chart.
// Mud, road crossings and other runners' reports are not in it. The words follow the route score's cutoffs (tenWord in compare.js).
// How far you can run on it without a break, in miles. Pieces whose ends are within 150 m count as joined: a road crossing or a break in the mapping
// doesn't stop a run. A park whose running loop is a road (lap in trail-sites.json) can be lapped, so it counts as long as you like.
function unbroken(t) {
  if (t.un != null) return t.un; if (t.lap) return t.un = 99; if (t.whole) return t.un = t.mi; /* `whole` in trail-sites.json: its keeper says it is one unbroken trail */ const E = [], kx = Math.cos(t.g[0][0] * Math.PI / 180), par = [], len = [], find = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  t.g.forEach((l, i) => { par.push(i); len.push(geoCum(flatPts(l)).at(-1)); E.push([l[0], l[1], i], [l.at(-2), l.at(-1), i]); });
  for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) { if (E[i][2] === E[j][2] || Math.hypot(E[i][0] - E[j][0], (E[i][1] - E[j][1]) * kx) * 111132 > 150) continue; const a = find(E[i][2]), b = find(E[j][2]); if (a !== b) { par[b] = a; len[a] += len[b]; } }
  return t.un = Math.round(Math.max(...t.g.map((_, i) => len[find(i)])) / 160.9344) / 10;
}
function rateScore(t0) {
  const t = seen(t0), s = t.s || [], ft = t.ft || 0, w = []; let v = 10; const d = (n, why) => { v -= n; w.push([n, why]); };
  if (!s.length) d(3, 'surface not confirmed'); else if (s[0] === 'unpaved') d(3, 'unpaved, type unknown'); else if (t.u > .5) d(2, 'most of the surface not confirmed'); else if (s.includes('unpaved') || t.u > .3) d(1, 'part of the surface not confirmed');
  if (s[0] === 'grass') d(3, 'mostly grass'); else if (s.includes('grass')) d(2, 'some grass');
  if (t.hard > .5) d(6, 'mostly rocky'); else if (t.hard > .2) d(3, 'rocky stretches'); else if (t.hard > .05) d(1, 'a little rocky');
  if (ft >= 320) d(6, 'very steep'); else if (ft >= 200) d(4, 'steep, expect to walk parts'); else if (ft >= 120) d(2, 'steady climbing');
  if (!t0.lap && s.length && s[0] !== 'unpaved' && !s.includes('grass') && !s.every(q => q === 'paved' || q === 'packed gravel')) d(1, s[0] === 'dirt' ? t.fd ? 'packed dirt underfoot' : 'dirt underfoot' : 'part dirt'); // A runs fast and steady: firm ground first
  const u = unbroken(t0), cut = u >= 10 ? 0 : u >= 6 ? 1 : u >= 3 ? 2 : u >= 2 ? 3 : u >= 1 ? 4 : 5; if (cut) d(cut, t0.mi > u * 1.3 ? `${u} mi before a gap` : `only ${t0.mi} mi`);
  for (const z of t0.xp || []) d(z[0], z[1]); // cars beside you, lights and busy crossings, from the street map when it covers this trail (trailTrace)
  return { n: Math.max(1, Math.min(10, Math.round(v))), why: w.filter(z => z[0] >= .5).sort((a, b) => b[0] - a[0]).map(z => z[1]) };
}
const rateTen = t => rateScore(t).n;
// For a route on a named trail: the rocks and grass the route's own map data can't see, from trail-sites.json, which is always loaded.
// Returns points and words like rateScore's; the caller scales them by how much of the route is on that trail.
// One tap to what real people say about the trail or park a route is on: a page that holds reviews (rev in trail-sites.json), else the place on Google Maps.
// Only for a route that is mostly on a named trail or park: a street loop has no reviews, so it gets no link.
function revLink(r) {
  if (typeof G === 'undefined' || !G || !r?.P) return ''; const [la, lo] = ll(...r.P[r.P.length >> 1]), N = [r.trailOf, r.trail > .15 && r.trailName, ...pathsOf(r).names].filter(Boolean);
  for (const n of N) { const q = SITES.find(z => z.rev && z.k === siteKey(n) && Math.hypot(z.at[0] - la, z.at[1] - lo) < .25); if (q) { const h = host(q.rev); return `<p class="revl">${lk(esc(q.rev), `Reviews on ${h.includes('google') ? 'Google Maps' : h.includes('traillink') ? 'TrailLink' : esc(h)}`)}</p>`; } }
  const n = r.trailOf || r.trail > .3 && r.trailName; return n && !COLORY.test(n) ? `<p class="revl">${lk(`https://www.google.com/maps/search/${encodeURIComponent(n)}/@${la},${lo},14z`, `Reviews on Google Maps`)}</p>` : '';
}
function footOf(name, la, lo) { const q = SITES.find(z => z.k === siteKey(name || '') && Math.hypot(z.at[0] - la, z.at[1] - lo) < .25), s = q?.s || [], o = []; if (!q) return o;
  if (s[0] === 'grass') o.push([3, 'mostly grass']); else if (s.includes('grass')) o.push([2, 'some grass']); if (q.hard > .5) o.push([6, 'mostly rocky']); else if (q.hard > .2) o.push([3, 'rocky stretches']); else if (q.hard > .05) o.push([1, 'a little rocky']); return o; }
// A short trail, or one the map shows in separate stretches, is said beside the score but costs no points: the score is about the place, the same as for a route on it.
const shortNote = t => t.lap ? `${t.lap} mi loop on ${t.lapn || 'the park road'}` : '';
// The same parts a route's score counts for cars and stops (placeParts in compare.js), found by tracing the trail onto the street map. Only where that map covers the trail.
let traceLine = Promise.resolve();
function trailTrace(t, done) {
  if (t.xp || t.xAsk || t.park || t.mi > 15 || typeof G === 'undefined' || !G || trailKm(t) > 6) return; const T = cardHills(t).T; if (!T) return; t.xAsk = 1;
  traceLine = traceLine.then(async () => { const key = S.region; if (!trailMapped(t)) return; const p = T.parts[0], P = (p.run > 1.9 * p.L ? cutAt(p.P, p.run / 2) : p.P).map(q => toXY(...q)); const r = await ask('match', { P, o: prefs() }); if (!r || key !== S.region || away(r, P) > .25) return;
    t.xp = (placeParts(r) || []).filter(z => /street|sidewalk|highway|traffic light|busy crossing/.test(z[1])); done?.(); }).catch(() => {});
}
const scoreNote = t => t.xp ? '' : 'Road crossings and traffic aren’t counted in this score: the street map isn’t loaded here.';
function rateOf(t) { const n = rateTen(t); return n >= 9 ? 4 : n >= 7 ? 3 : n >= 5 ? 2 : 1; }
// What it's good for, so "Great" on a flat rail trail and on a ridge don't read as the same thing. Hills are described here, never marked down.
const rateFor = t0 => { const t = seen(t0), h = hilly(t), up = h === 'hilly' || h === 'steep', s = t.s || [], firm = s.length && s.every(q => q === 'paved' || q === 'packed gravel'); const stops = (t0.xp || []).filter(z => /light|crossing/.test(z[1])).reduce((n, z) => n + z[0], 0); return rateOf(t0) < 2 && !stops ? 'more a hike than a run' : stops >= 1.5 ? 'for running with stops at lights and crossings' : t0.mi < 2 ? up ? 'for a short hilly run' : 'for a short easy run' : up ? firm ? 'for hilly running' : 'for hilly trail running' : firm ? h === 'rolling' ? 'for steady, rolling running' : 'for fast, steady running' : s.includes('paved') ? 'for easy running' : 'for easy trail running'; };
const rateWhy = t0 => { const t = seen(t0); return [groundOf(t) || 'surface not confirmed', hilly(t), t.hard > .5 ? 'rocky' : t.hard > .2 ? 'some rocky footing' : '', t.wet || '', t.mi < 1 ? 'short' : ''].filter(Boolean).join(', '); };
const rateBar = t => { const n = rateOf(t); return `<span class="rate"><span class="rs" style="--c:${RATES[n][1]}" aria-hidden="true">${[1, 2, 3, 4].map(i => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}</span><b>${RATES[n][0]} ${rateTen(t)}/10</b><em>${rateFor(t)[0].toUpperCase() + rateFor(t).slice(1)}: ${[...rateScore(t).why, shortNote(t)].filter(Boolean).join(', ') || rateWhy(t)}</em></span>`; };
const isHike = t => rateOf(t) < 2 || rateOf(t) < 3 && (seen(t).ft >= 175 || seen(t).hard > .2);
// Best for running first: the rating, then enough length, a short drive and gentle ground.
const trailScore = t => 25 * rateOf(t) + 40 * Math.sqrt(Math.min(1, t.mi / 5)) - .8 * trailMin(t) - Math.min(10, (t.ft || 0) / 10) - (t.park && !t.named ? 15 : 0) - (seen(t).s?.length && seen(t).s[0] !== 'unpaved' ? 0 : 12) - 100 * saidCost(trailSaid(t), trailWet(t));
const hilly = t => t.ft == null ? '' : t.ft < 25 ? 'flat' : t.ft < 60 ? 'rolling' : t.ft < 175 ? 'hilly' : 'steep';
// The ground in words. A guess says so, the way routes do, and so does the part with nothing recorded.
const groundOf = t => {
  const s = t.s || []; if (!s.length) return ''; const one = k => k === 'paved' ? t.q === 1 ? 'probably paved' : k : k === 'packed gravel' ? t.q === k ? 'gravel (not confirmed)' : 'gravel' : k === 'dirt' && t.fd ? 'packed dirt' : k === 'unpaved' && s.length < 2 ? 'unpaved, type unknown' : k;
  return s.map(one).join(' and ') + (s.join() === 'unpaved' ? '' : t.u > .5 ? ', mostly not confirmed' : t.u > .3 ? ', part not confirmed' : '');
};
function trailLists() {
  const by = { best: (a, b) => trailScore(b) - trailScore(a), near: (a, b) => trailKm(a) - trailKm(b), long: (a, b) => b.mi - a.mi, flat: (a, b) => (a.ft ?? 999) - (b.ft ?? 999) }[tSort], L0 = (tl.L || []).filter(t => trailMin(t) <= tMins).sort(by), L = [...L0.filter(t => !tAvoided(t)), ...L0.filter(tAvoided)]; return [L.filter(t => !isHike(t)), L.filter(isHike)]; // trails you avoid go last
}
// ---- pictures: an aerial photo with the trail drawn on it, or a plain green card where there is no aerial photo (outside the US, or no signal)
const AIR = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/', inUS = (la, lo) => la > 24.4 && la < 49.4 && lo > -124.9 && lo < -66.9 || la > 51 && la < 71.5 && lo < -129.9 || la > 18.8 && la < 22.3 && lo > -160.4 && lo < -154.7;
const merc = (la, lo, z) => { const n = 256 * 2 ** z; return [(lo + 180) / 360 * n, (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * n]; };
function trailPic(t, w = 370, h = 150) {
  const P = t.g.map(flatPts), all = P.flat(), La = all.map(p => p[0]), Lo = all.map(p => p[1]), lim = (a, f) => a.reduce((x, y) => f(x, y)), n = lim(La, Math.max), s = lim(La, Math.min), e = lim(Lo, Math.max), o = lim(Lo, Math.min); let z = 16, a, b; for (; z > 6; z--) { a = merc(n, o, z); b = merc(s, e, z); if (b[0] - a[0] < w - 36 && b[1] - a[1] < h - 26) break; }
  const k2 = z < 11 ? Math.min(2, 11 - z) : 0, T = 256 / 2 ** k2, x0 = (a[0] + b[0] - w) / 2, y0 = (a[1] + b[1] - h) / 2, us = inUS(all[0][0], all[0][1]) && navigator.onLine; let im = '';
  if (us) for (let x = Math.floor(x0 / T); x <= Math.floor((x0 + w) / T); x++) for (let y = Math.floor(y0 / T); y <= Math.floor((y0 + h) / T); y++) im += `<image href="${AIR}${z + k2}/${y}/${x}" x="${(x * T - x0).toFixed(1)}" y="${(y * T - y0).toFixed(1)}" width="${T + .6}" height="${T + .6}"/>`;
  const d = P.map(l => l.map((p, i) => { const [x, y] = merc(p[0], p[1], z); return (i ? 'L' : 'M') + (x - x0).toFixed(1) + ' ' + (y - y0).toFixed(1); }).join('')).join(''), k = t.mi > 25 ? 2.2 : 3.6;
  return `<svg class="tpic${us ? '' : ' plain'}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${im}<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${us ? '#000a' : '#fff'}" stroke-width="${k + 2.6}"/><path d="${d}" stroke="${us ? '#fff' : TLINE}" stroke-width="${k}"/></g></svg>`;
}
// Pictures are drawn only as they come near the screen, so a long list doesn't load a hundred photos at once.
const picEye = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { picEye.unobserve(e.target); const t = tl.L?.find(q => trailId(q) === e.target.dataset.tp); if (t) { cardProf(t); cardPark(t); trailTrace(t, () => { const id = CSS.escape(trailId(t)), a = view.querySelector(`[data-tr="${id}"]`), b = view.querySelector(`[data-tw="${id}"]`); if (a) a.innerHTML = cardRate(t); if (b) b.innerHTML = cardWhy(t); }); } } }, { root: $('#sheet'), rootMargin: '300px' });
const trailId = t => (t.park ? 'p:' : 't:') + (t.osm || t.n) + (t.within || '') + '@' + t.g[0].slice(0, 2);
// ---- the list
// A card says what a runner asks first: how long, what's underfoot, how much climbing, how far to drive. The hills are drawn as a small chart.
// Every chart uses the same height for 300 ft, so a rail trail looks flat next to a ridge; only a trail with more than 300 ft between its low and high point fills the box.
const cardHills = t => { if (t.ch) return t.ch; let T = null, sub = t.park && t.subs?.[0]?.mi >= 1 ? t.subs[0] : null; try { T = sub ? trailTour(sub.g) : !t.park && t.mi <= 60 ? trailTour(t.g) : null; } catch {} if (!T) sub = null; return t.ch = { T, sub, // a park's chart is its longest named trail, and says so
  kind: t.park ? 'park' : !T ? '' : T.parts.every(p => p.run > 1.9 * p.L) ? 'one' : T.parts.every(p => p.run < 1.15 * p.L) ? 'loop' : '' }; };
const cardChart = h => { const P = h.prof, w = 340, H = 46, lo = Math.min(...P), hi = Math.max(...P), top = lo + Math.max(300, hi - lo), n = P.length - 1, d = P.map((z, i) => `${(i / n * w).toFixed(1)},${(H - 3 - (z - lo) / (top - lo) * (H - 8)).toFixed(1)}`).join('L'); return `<svg viewBox="0 0 ${w} ${H}" preserveAspectRatio="none" role="img" aria-label="Hills along the trail, from ${Math.round(lo)} to ${Math.round(hi)} feet above sea level"><path d="M0,${H}L${d}L${w},${H}Z" fill="var(--ac)" opacity=".2"/><path d="M${d}" fill="none" stroke="var(--ac)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; };
// How much of a park's trails join into one piece you can run without leaving the trails, in miles. Pieces meet where they share an end point.
function joined(t) { if (t.jn != null) return t.jn; const id = new Map(), par = [], len = [], find = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, node = k => { if (!id.has(k)) { id.set(k, par.length); par.push(par.length); len.push(0); } return id.get(k); };
  for (const l of t.g) { const a = find(node(l[0] + ',' + l[1])), b = find(node(l.at(-2) + ',' + l.at(-1))), L = geoCum(flatPts(l)).at(-1); if (a !== b) { par[b] = a; len[a] += len[b]; } len[a] += L; } return t.jn = Math.round(Math.max(0, ...len) / 160.9344) / 10; }
const cardLong = h => `${esc(h.sub.n)} (longest): ${h.sub.mi} mi${h.T.parts.every(p => p.run > 1.9 * p.L) ? ' one way' : ''}${h.up >= 20 ? `, ${Math.round(h.up / 10) * 10} ft climb` : ''}`;
const cardClimb = t => { const h = cardHills(t), w = !h.sub && h.up != null && h.mi > .2 ? hilly({ ft: h.up / h.mi }) : hilly(seen(t)), W = w ? w[0].toUpperCase() + w.slice(1) : ''; return !h.sub && (h.up >= 20 || h.up != null && !W) ? `${W ? W + ', ' : ''}${Math.round(h.up / 10) * 10} ft` : W || 'Not known'; };
function cardProf(t) {
  const h = cardHills(t); if (!h.T || h.ask) return; h.ask = 1; const line = h.T.parts.map(p => p.run > 1.9 * p.L ? cutAt(p.P, p.run / 2) : p.P), len = line.reduce((a, P) => a + geoCum(P).at(-1), 0), pts = [], step = Math.max(35, len / 160);
  for (const P of line) { const c = geoCum(P); let i = 1; for (let d = 0; d < c.at(-1); d += step) { while (c[i] < d) i++; const q = (d - c[i - 1]) / (c[i] - c[i - 1] || 1); pts.push([P[i - 1][0] + q * (P[i][0] - P[i - 1][0]), P[i - 1][1] + q * (P[i][1] - P[i - 1][1])]); } } if (pts.length < 4) return;
  const k = /rail[ -]?trail/i.test(h.sub?.n || t.n) ? 5 : 1; trailWork({ heights: pts }, 45000).then(Z => { h.prof = Z.map((_, i) => { const z = Z.slice(Math.max(0, i - k), i + k + 1); return z.reduce((a, b) => a + b, 0) / z.length * 3.281; });
    let up = 0, base = h.prof[0]; for (const z of h.prof) { if (z < base) base = z; else if (z > base + 10) { up += z - base; base = z; } } h.up = up; h.mi = len / 1609.344; // rises of 10 ft or more, so bumps in the height data don't add up
    const id = CSS.escape(trailId(t)), a = view.querySelector(`[data-tp="${id}"]`), b = view.querySelector(`[data-tc="${id}"]`); if (a) a.innerHTML = cardChart(h); if (b) b.textContent = cardClimb(t); const c = view.querySelector(`[data-tl="${id}"]`); if (c) c.innerHTML = cardLong(h); }, () => { h.ask = 0; });
}
const cardWhy = t => { const w = [...rateScore(t).why.slice(0, 2), shortNote(t)].filter(Boolean); return `${rateFor(t)[0].toUpperCase() + rateFor(t).slice(1)}${w.length ? `<em>${esc(w.join(', '))}</em>` : ''}`; };
const cardRate = (t, n = rateOf(t)) => `<span class="rs" style="--c:${RATES[n][1]}" aria-hidden="true">${[1, 2, 3, 4].map(i => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}</span><b>${tAvoided(t) ? 'You avoid this' : `${RATES[n][0]} ${rateTen(t)}/10`}</b>`;
const trailCardBig = (t, told) => { const m = trailMin(t), h = cardHills(t), id = esc(trailId(t)), n = rateOf(t), q = seen(t), g = groundOf(q), cell = (a, v, x = '') => `<span><i>${a}</i><b${x}>${v}</b></span>`, why = q.wet || '';
  return `<li><button class="tcard tc2" data-tt="${id}"><span class="tn"><b>${esc(t.n)}</b><span class="rate" data-tr="${id}">${cardRate(t)}</span></span><span class="tf" data-tw="${id}">${cardWhy(t)}</span>${h.T ? `<span class="tpc" data-tp="${id}">${h.prof ? cardChart(h) : ''}</span>${h.sub ? `<span class="tf tcap" data-tl="${id}">${cardLong(h)}</span>` : ''}` : ''}<span class="tfx">${cell(h.kind === 'park' ? (t.subs?.length > 1 ? t.subs.length + ' trails' : 'All trails') : h.kind === 'one' ? 'End to end' : h.kind === 'loop' ? 'Loop' : 'Length', `${t.mi}${t.plus ? '+' : ''} mi`)}${cell('Surface', esc(g ? g[0].toUpperCase() + g.slice(1) : 'Not confirmed'))}${cell(h.T && !h.sub ? h.kind === 'one' ? 'Climb one way' : 'Climb' : 'Hills', cardClimb(t), ` data-tc="${id}"`)}${cell('Drive', trailDrive(t) ? trailDrive(t) + ' min' : 'Near you', ` data-td="${id}"`)}</span>${why ? `<span class="tf">${esc(why[0].toUpperCase() + why.slice(1))}</span>` : ''}${t.park && t.mi >= 3 && joined(t) < t.mi * .95 ? `<span class="tf tcap">${joined(t)} mi is the biggest connected set of trails</span>` : ''}${m ? `<span class="tf tcap" data-tk="${id}"${h.T ? '' : ` data-tp="${id}"`}>${cardLot(t)}</span>` : ''}${told ? '' : mudChip(t)}${saidShort(trailSaid(t))}</button></li>`; };
function trailsView() {
  const [A0, H] = tl.L ? trailLists() : [[], []], best = tSort === 'best', wet = best ? A0.filter(t => trailMud(t)?.all) : [], A = wet.length ? [...A0.filter(t => !wet.includes(t)), ...wet] : A0, dry = A.length - wet.length, cards = L => L.map(t => trailCardBig(t, wet.includes(t))).join(''), here = /^your location$/i.test(S.startName) ? 'you' : S.startName;
  // Rain, other runners' reports and the wider search all arrive after the list is up. They fill in where they are, but nothing changes place under a finger:
  // the order on screen is kept, and one button brings the new order when the runner asks for it.
  let held = null, fresh = 0; { const fk = tl.key + '|' + tMins + tSort + tHikes, hk = t => (t.park ? 'p:' : 't:') + (t.osm || t.n), ids = A.map(hk); // a trail keeps its name between looks, but not its first point
    if (tl.bg && tl.froze?.length && tl.fk === fk && tl.froze.map(z => z[0]).join('\n') !== ids.join('\n')) { const left = new Set(A); held = tl.froze.map(([k, la, lo]) => { let b = null, m = 1e9; for (const t of left) if (hk(t) === k) { const d = Math.hypot(t.la - la, t.lo - lo); if (d < m) { m = d; b = t; } } if (b) left.delete(b); return b; }).filter(Boolean); fresh = A.length - held.length; if (!held.length) held = null; }
    if (!held) { tl.froze = A.map(t => [hk(t), t.la, t.lo]); tl.fk = fk; } }
  const body = held ? `<ul class="tlist">${held.slice(0, tShow).map(t => trailCardBig(t)).join('')}</ul>${held.length > tShow ? `<button class="alt" data-w="tmore" style="width:100%">Show ${Math.min(20, held.length - tShow)} more</button>` : ''}<button class="alt tfresh" data-w="tfresh">${fresh > 0 ? `${fresh} more found. ` : ''}Update the list</button>` : ''; // the button floats at the foot of the panel, so its arrival moves nothing
  view.innerHTML = `<div class="row sp"><h1>Trails near ${esc(here)}</h1><button class="bk" data-a="plan" aria-label="Back">${bi('back')}</button></div>
  <div class="seg" role="group" aria-label="Most you’d drive, in minutes">${TMINS.map(m => `<button data-tm="${m}" aria-pressed="${m === tMins}">${m} min drive</button>`).join('')}</div>
  <div class="chips tsort" role="group" aria-label="Order">${TSORT.map(([k, n]) => `<button data-tord="${k}" aria-pressed="${k === tSort}">${n}</button>`).join('')}</div>
  ${tl.err ? `<p class="w" role="alert">${tl.err}</p><button class="alt" data-w="tagain" style="width:100%">${bi('again')}Try again</button>` : ''}${!tl.L ? tl.err ? '' : `<p id="tlp" role="status">${tl.p || 'Looking for trails'}…</p><p class="dim">The first look at a new place can take half a minute.</p>` : `${tl.part ? `<p role="status">Only nearby trails so far. Looking farther out…</p>` : held && tl.wasPart ? `<p role="status">Only nearby trails so far.</p>` : ''}${held ? body : A.length ? `<ul class="tlist">${cards(A.slice(0, Math.min(dry, tShow)))}</ul>${wet.length && tShow > dry ? `<h2 class="weth">${DROP}${wetHead(wet)}</h2><ul class="tlist">${cards(A.slice(dry, tShow))}</ul>` : ''}${A.length > tShow ? `<button class="alt" data-w="tmore" style="width:100%">Show ${Math.min(20, A.length - tShow)} more</button>` : ''}` : `<p>No trails over a mile are recorded within ${tMins} minutes.</p>`}
  ${H.length ? `<button class="rowb hik" data-w="thikes" aria-expanded="${tHikes}"><span>Rough or steep hikes</span><b>${H.length}</b>${bi('down')}</button>${tHikes ? `<ul class="tlist">${H.map(t => trailCardBig(t)).join('')}</ul>` : ''}` : ''}<p class="dim">Drive times are estimates. Trails come from OpenStreetMap, and surfaces from there and from official trail surveys. Where neither says, it reads not confirmed. Mud is a guess from recent rain, by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>.</p>`}`;
  view.querySelectorAll('[data-tp]').forEach(e => picEye.observe(e));
}
// ---- the whole trail as one line: every piece once, doubling back only where there is no other way
function trailTour(g) {
  const id = new Map(), E = [], at = [], node = (la, lo) => { const k = la + ',' + lo; if (!id.has(k)) { id.set(k, at.length); at.push([la, lo]); } return id.get(k); }, kx = Math.cos(g[0][0] * Math.PI / 180) * 111132;
  for (const l of g) { const P = flatPts(l); let L = 0; for (let i = 1; i < P.length; i++) L += Math.hypot((P[i][0] - P[i - 1][0]) * 111132, (P[i][1] - P[i - 1][1]) * kx); if (L > 0) E.push({ a: node(...P[0]), b: node(...P.at(-1)), L, P }); }
  // a footbridge or a road crossing under another name leaves a small gap: close it with a straight step
  { const deg = at.map(() => 0); for (const e of E) { deg[e.a]++; deg[e.b]++; } for (let v = 0; v < at.length; v++) { if (deg[v] !== 1) continue; const own = E.find(e => e.a === v || e.b === v), u = own.a === v ? own.b : own.a; let b = -1, m = 40; for (let q = 0; q < at.length; q++) { if (q === v || q === u && own.L < 80) continue; const d = Math.hypot((at[q][0] - at[v][0]) * 111132, (at[q][1] - at[v][1]) * kx); if (d < m) { m = d; b = q; } } if (b >= 0) { E.push({ a: v, b, L: Math.max(.1, m), P: [at[v], at[b]] }); deg[v]++; deg[b]++; } } }
  const adj = at.map(() => []); E.forEach((e, i) => { adj[e.a].push(i); if (e.b !== e.a) adj[e.b].push(i); }); const all = E.reduce((s, e) => s + e.L, 0), seen = new Set(), out = [];
  for (let s = 0; s < at.length; s++) {
    if (seen.has(s)) continue; const V = [s]; seen.add(s); for (const v of V) for (const i of adj[v]) { const u = E[i].a === v ? E[i].b : E[i].a; if (!seen.has(u)) { seen.add(u); V.push(u); } }
    const own = [...new Set(V.flatMap(v => adj[v]))], L = own.reduce((a, i) => a + E[i].L, 0), deg = v => adj[v].reduce((a, i) => a + (E[i].a === E[i].b ? 2 : 1), 0), odd = V.filter(v => deg(v) % 2); if (L < all * .1) continue; if (odd.length > 24) return null;
    const use = own.map(i => i), left = new Set(odd); // pair up loose ends by the shortest way between them, and run that way twice
    while (left.size) {
      let best = null; for (const o of left) { const d = new Map([[o, 0]]), via = new Map(), done = new Set(); for (;;) { let v = -1, m = 1e9; for (const [k, x] of d) if (!done.has(k) && x < m) { m = x; v = k; } if (v < 0) break; done.add(v); if (v !== o && left.has(v)) { if (!best || m < best.m) { const w = []; for (let q = v; q !== o;) { const i = via.get(q); w.push(i); q = E[i].a === q ? E[i].b : E[i].a; } best = { m, o, v, w }; } break; } for (const i of adj[v]) { const u = E[i].a === v ? E[i].b : E[i].a, n = m + E[i].L; if (n < (d.get(u) ?? 1e9)) { d.set(u, n); via.set(u, i); } } } }
      if (!best) return null; use.push(...best.w); left.delete(best.o); left.delete(best.v);
    }
    const inc = new Map(V.map(v => [v, []])); use.forEach((i, k) => { inc.get(E[i].a).push(k); if (E[i].a !== E[i].b) inc.get(E[i].b).push(k); }); const spent = new Set(), st = [[odd.find(v => adj[v].length === 1) ?? s, -1]], walk = [];
    while (st.length) { const [v, k] = st.at(-1), L2 = inc.get(v); while (L2.length && spent.has(L2.at(-1))) L2.pop(); if (!L2.length) { walk.push([v, k]); st.pop(); } else { const n = L2.pop(); spent.add(n); const e = E[use[n]]; st.push([e.a === v ? e.b : e.a, n]); } }
    const P = [at[walk[0][0]]]; for (let i = 0; i < walk.length - 1; i++) { const e = E[use[walk[i][1]]], q = e.a === walk[i][0] && e.b === walk[i + 1][0] ? e.P : [...e.P].reverse(); P.push(...q.slice(1)); } out.push({ P, L, run: use.reduce((a, i) => a + E[i].L, 0) });
  }
  return out.length ? { parts: out.sort((a, b) => b.L - a.L), whole: out[0].L > all * .9 } : null;
}
const geoCum = P => { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot((P[i][0] - P[i - 1][0]) * 111132, (P[i][1] - P[i - 1][1]) * 111132 * Math.cos(P[0][0] * Math.PI / 180))); return c; };
const cutAt = (P, d) => { const c = geoCum(P), k = c.findIndex(v => v >= d); return k < 1 ? P : P.slice(0, k + 1); };
const lotsAsk = t => trailWork({ lotsBy: t.g, names: [t.n, t.osm, t.n.replace(/^/, 'The '), ...(t.subs || []).map(q => q.n)].filter(Boolean), known: LOTS }, 45000);
// Where to park, on the card of every trail you'd drive to. The free map server is asked for one trail at a time, as its card comes near the screen.
let lotLine = Promise.resolve();
const cardLot = t => { const z = trailLot(t); return t.cl || t.more?.lots ? z ? `${z[3] ? 'Parking likely' : 'Parking'}: ${esc(z[0])}` : 'Parking: none on the map' : t.clErr ? 'Parking: didn’t load' : 'Parking: looking…'; };
function cardPark(t) { if (t.cl || t.more?.lots || t.clAsk || !trailMin(t)) return; t.clAsk = 1; lotLine = lotLine.then(() => lotsAsk(t)).then(L => { t.cl = L; }, () => { t.clErr = 1; t.clAsk = 0; }).then(() => { const e = view.querySelector(`[data-tk="${CSS.escape(trailId(t))}"]`); if (e) e.innerHTML = cardLot(t); const b = view.querySelector(`[data-td="${CSS.escape(trailId(t))}"]`); if (b) b.textContent = trailDrive(t) ? trailDrive(t) + ' min' : 'Near you'; }); }
// What the page needs beyond the list, worked out once: the walk, the hills along it, the lots and the photos.
function trailMore(t) {
  if (t.more) return t.more; const m = t.more = { lots: null, prof: null }, T = t.mi <= 60 ? trailTour(t.g) : null, again = () => { if (tIt === t && screen === 'trail') { const y = $('#sheet').scrollTop, x = $('#tpics')?.scrollLeft; render(); $('#sheet').scrollTop = y; if (x) $('#tpics').scrollLeft = x; draw(); } };
  if (T) { m.oneWay = T.parts.every(p => p.run > 1.9 * p.L); m.run = T.whole ? T.parts[0] : null; m.line = T.parts.map(p => p.run > 1.9 * p.L ? cutAt(p.P, p.run / 2) : p.P); }
  if (t.cl) m.lots = t.cl; else lotsAsk(t).then(L => { m.lots = L; again(); }, () => { m.lots = []; m.lotErr = 1; again(); });
  if (m.line) { const len = m.line.reduce((a, P) => a + geoCum(P).at(-1), 0), pts = [], step = Math.max(35, len / 160); for (const P of m.line) { const c = geoCum(P); let i = 1; for (let d = 0; d < c.at(-1); d += step) { while (c[i] < d) i++; const q = (d - c[i - 1]) / (c[i] - c[i - 1] || 1); pts.push([P[i - 1][0] + q * (P[i][0] - P[i - 1][0]), P[i - 1][1] + q * (P[i][1] - P[i - 1][1])]); } } m.len = len; const k = /rail[ -]?trail/i.test(t.n) ? 5 : 1; if (pts.length > 3) trailWork({ heights: pts }, 45000).then(H => { m.prof = H.map((_, i) => { const z = H.slice(Math.max(0, i - k), i + k + 1); return z.reduce((a, b) => a + b, 0) / z.length * 3.281; }); again(); }, () => {}); }
  return m;
}
// The lot to use: the shortest drive, but one with plenty of the trail beside it.
const trailLot = t => { const L = t.more?.lots || t.cl || [], top = Math.max(.1, ...L.map(z => z[4])); return L.map(z => [driveMin(kmTo(z[1], z[2])) + 10 * (1 - z[4] / top) + (z[3] ? 6 : 0), z]).sort((a, b) => a[0] - b[0])[0]?.[1]; };
function trailChart(m) {
  const w = 340, H = 84, b = H - 18, lo = Math.min(...m.prof), hi = Math.max(...m.prof), top = lo + Math.max(100, hi - lo), n = m.prof.length - 1, p = m.prof.map((z, i) => `${(i / n * w).toFixed(1)},${(b - 3 - (z - lo) / (top - lo) * (b - 12)).toFixed(1)}`).join('L'), tx = (x, a, t) => `<text x="${x}" y="${H - 3}" text-anchor="${a}" font-size="12.5" fill="var(--dim)">${t}</text>`;
  return `<svg class="tprof" viewBox="0 0 ${w} ${H}" role="img" aria-label="Hills along the trail, ${Math.round(lo)} to ${Math.round(hi)} feet"><path d="M0,${b}L${p}L${w},${b}Z" fill="var(--ac)" opacity=".2"/><path d="M${p}" fill="none" stroke="var(--ac)" stroke-width="2.5"/>${tx(0, 'start', m.oneWay ? 'One end' : 'Start')}${tx(w / 2, 'middle', m.oneWay ? 'end to end' : 'all the way round')}${tx(w, 'end', `${Math.round(lo)} to ${Math.round(hi)} ft`)}</svg>`;
}
const host = u => { try { return new URL(u).hostname.replace(/^www\d?\./, ''); } catch { return ''; } }, webUrl = u => /^https?:\/\//i.test(u || '') ? u : u && /^[\w.-]+\.\w{2,}(\/|$)/.test(u) ? 'https://' + u : '';
function trailView() {
  const t = tIt; if (!t) { screen = 'trails'; trailsFind(); return trailsView(); } const m = trailMore(t), lot = trailLot(t), min = trailDrive(t), at = lot || [0, t.la, t.lo], g = guide(t.n), url = [webUrl(t.url), g?.u || ''].find(u => u && !/^(google\.[a-z.]+|maps\.google\.[a-z.]+|goo\.gl|maps\.app\.goo\.gl|g\.co|g\.page)$/.test(host(u))) || '', run = m.run && m.run.run / MI, whole = run && run <= 20 && run >= 1 && !(t.park && t.mi > 10);
  const rules = [t.w ? `${t.w[0] === t.w[1] ? t.w[0] : t.w.join(' to ')} ft wide` : '', t.lit != null ? t.lit > .8 ? 'Lit' : t.lit < .2 ? 'No lights' : 'Partly lit' : '', t.hard > .1 ? `${Math.round(t.hard * 100)}% rocky footing` : '', t.fee === 'yes' ? 'Fee' : t.fee === 'no' ? 'Free' : '', { yes: 'Dogs allowed', leashed: 'Dogs on leash', no: 'No dogs' }[t.dog], t.hours ? 'Hours: ' + t.hours : ''].filter(Boolean);
  const short1 = whole && S.miles > run * 1.3, times = short1 ? Math.round(S.miles / run) : 1, plan1 = !short1 ? `<button class="go" data-w="tplan">Plan ${S.miles} mi here</button>` : times > 1 && times < 5 ? `<button class="alt" data-w="twhole" data-n="${times}">${times === 2 ? 'Twice' : times + ' times'}, ${(run * times).toFixed(1)} mi</button>` : '', all = whole ? `<button class="${short1 ? 'go' : 'alt'}" data-w="twhole">Run it all, ${run.toFixed(1)} mi</button>` : ''; // a trail much shorter than the run you set leads with the whole trail, once or repeated to about your distance
  view.innerHTML = `<div class="rt"><div class="row sp"><h1${t.n.length > 20 ? ' class="long"' : ''}>${esc(t.n)}</h1><button class="alt rate1" data-w="tavoid" aria-pressed="${tAvoided(t)}">${tAvoided(t) ? 'Avoiding' : 'Avoid this'}</button><button class="bk" data-w="tback" aria-label="Back">${bi('back')}</button></div>
  <p class="dim sub">${[t.park ? `${t.plus ? 'At least ' : ''}${t.mi} mi of trails` : t.plus ? `At least ${t.mi} mi, still looking farther out` : `Whole trail, ${t.mi} mi`, t.within ? 'in ' + esc(t.within) : ''].filter(Boolean).join(', ')}</p>${rateBar(t)}${scoreNote(t) ? `<p class="dim sub">${scoreNote(t)}</p>` : ''}${mudChip(t)}${saidLine(trailSaid(t))}${crowdLine([t.n, t.osm, t.within], [t.la, t.lo])}
  <div class="fx3"><a href="https://www.google.com/maps/dir/?api=1&destination=${at[1]},${at[2]}" target="_blank" rel="noopener"><span>${min ? `${min} min drive` : 'Near your start'}</span><b>Directions</b></a>${lot ? `<a href="https://www.google.com/maps/search/?api=1&query=${lot[1]},${lot[2]}" target="_blank" rel="noopener"><span>${lot[3] ? 'Parking likely' : 'Parking'}</span><b>${esc(lot[0])}</b></a>` : `<button data-w="tnolot"><span>Parking</span><b>${m.lots ? m.lotErr ? 'Didn’t load' : 'None on the map' : 'Looking…'}</b></button>`}<a href="${esc(url || trailMaps(t))}" target="_blank" rel="noopener"><span>${url ? 'Website' : 'Reviews, photos'}</span><b>${url ? esc(host(url)).replace(/\./g, '<wbr>.') : 'Google Maps'}</b></a></div>
  <div id="tpics" class="thumbs">${trailThumbs(t)}</div>
  ${m.prof ? trailChart(m) : ''}
  ${rules.length ? `<p class="tags">${rules.map(q => `<span>${esc(q)}</span>`).join('')}</p>` : ''}${t.note || g ? `<p class="tnote">${esc(t.note || g.t)}</p>` : ''}
  ${t.subs?.length ? `<h2>Trails here</h2><ul class="tsubs">${t.subs.map((q, i) => `<li><button class="rowb" data-tsub="${i}"><span><b>${esc(q.n)}</b>${rateBar(q)}</span><b>${q.mi} mi</b>${bi('next')}</button></li>`).join('')}</ul>` : ''}
  ${url ? `<p>${lk(esc(trailMaps(t)), 'Reviews and photos on Google Maps')}</p>` : ''}
  <div class="row acts">${short1 ? all + plan1 : plan1 + all}</div></div>`;
  trailPhotos(t);
}
const trailMaps = t => `https://www.google.com/maps/search/${encodeURIComponent(t.n + (t.within ? ' ' + t.within : ''))}/@${t.la},${t.lo},14z`;
// ---- photos, by the same search as the route page. tShot stands in for a route while the trail page is open.
const tShots = new WeakMap();
const trailShot = t => { let r = tShots.get(t); if (!r) { const P = (t.more?.line?.[0] || flatPts([...t.g].sort((a, b) => b.length - a.length)[0])).map(p => toXY(...p)); if (P.length < 2) P.push([P[0][0] + 1, P[0][1]]); tShots.set(t, r = { P, cum: cumul(P), trail: 1, trailName: t.park ? t.n : COLORY.test(t.n) ? t.within || t.n : t.n, ob: false }); } return r; };
const COLORY = /^(the )?(red|blue|yellow|white|green|orange|purple|pink|black|brown|loop|main|nature)\b/i;
const picOf = () => screen === 'trail' && tIt ? trailShot(tIt) : R();
function trailThumbs(t) {
  const job = picJobs.get(trailShot(t)), L = job ? picList(job) : [];
  return `<span class="tair">${trailPic(t, 130, 68)}</span>` + (L.map((z, i) => `<button data-pic="${i}" aria-label="Photo, ${esc(picCap(z)[0])}"><img src="${esc(z[1].i.small || z[1].i.thumburl)}" alt="" loading="lazy"><span>${z[0] == null ? 'Trail' : (z[0] / MI).toFixed(1) + ' mi'}</span></button>`).join('') || (job && !job.done ? '<p class="dim">Looking for photos…</p>' : ''));
}
function trailPhotos(t) { const r = trailShot(t); if (r.asked) return; r.asked = 1; findPics(r, () => { const e = $('#tpics'); if (tIt !== t || screen !== 'trail' || !e) return; const x = e.scrollLeft; e.innerHTML = trailThumbs(t); e.scrollLeft = x; }); }
// ---- opening things
function trailOpen(t, from = null) { tPar = from; tIt = t; xcard(null); go('trail'); requestAnimationFrame(() => { size(); trailFit(); }); }
const trailXY = t => { if (t.xyM !== M) { t.xyM = M; t.xy = t.g.map(l => flatPts(l).map(p => toXY(...p))); t.box = t.xy.flat().reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]); t.path = new Path2D; for (const P of t.xy) P.forEach((p, i) => i ? t.path.lineTo(...p) : t.path.moveTo(...p)); } return t.xy; };
const trailFit = () => tIt && fit(trailXY(tIt).flat());
function trailsFit() { const L = trailLists()[0].slice(0, 6); if (L.length) fit([S.start, ...L.map(t => toXY(t.la, t.lo))]); }
function trailsOpen() { tShow = 20; tHikes = false; tl.err = ''; go('trails'); trailsFind().catch(() => {}); if (tl.L) requestAnimationFrame(() => { size(); trailsFit(); }); }
function trailBack() { if (tPar) return trailOpen(tPar); go('trails'); requestAnimationFrame(() => { size(); trailsFit(); }); }
const trailNames = t => [t.n, t.osm, ...(t.subs || []).map(q => q.n)].filter(Boolean);
// Go to the trail's start on a map that has the trail. A hand-built town can reach across the river without having the trails there.
function trailMapped(t) {
  const near = trailXY(t).flat().filter(p => Math.hypot(p[0] - S.start[0], p[1] - S.start[1]) < 2000), pts = near.filter((_, i) => i % Math.ceil(near.length / 40) === 0); if (!pts.length) return true; const n = G.nodes, e = G.edges, hit = pts.map(() => false), R2 = 700;
  for (let i = 0; i < e.a.length; i++) { const x = n.x[e.a[i]] / 2, y = n.y[e.a[i]] / 2, X = n.x[e.b[i]] / 2, Y = n.y[e.b[i]] / 2; let L = null; pts.forEach((p, k) => { if (hit[k] || Math.min(Math.hypot(p[0] - x, p[1] - y), Math.hypot(p[0] - X, p[1] - Y)) > Math.max(R2, e.l[i])) return; L ||= edgeLine(i); if (gapTo(L, ...p) < 30) hit[k] = true; }); }
  return hit.filter(Boolean).length > pts.length * .7;
}
async function trailArrive(t, la, lo, name) {
  if (!await arrive(la, lo, name)) return false; if (trailMapped(t)) return true; const tok = ++going; placeWait();
  try { const id = await makeMap(la, lo, name); if (tok !== going) return false; await load(id); off = toXY(la, lo); setStart(...toXY(la, lo), name); return true; } catch (e) { if (tok === going) { render(); const m = mapErr(e); if (m) tip(m); } return false; } finally { placeDone(); }
}
// Plan the distance on the plan screen at this trail, starting from its lot.
async function trailPlan(t) {
  if (busy) return; const from = ll(...S.start), z = trailLot(t), m = Math.round(minsFrom(from, ...(z ? [z[1], z[2]] : [t.la, t.lo]))), near = kmTo(...(z ? [z[1], z[2]] : [t.la, t.lo])) < 1.2;
  if (!z && !t.park && !near) return farPick({ n: t.osm || t.n, la: t.la, lo: t.lo, m }); along = { n: t.n, from, keys: new Set(trailNames(t).map(trailKey)), lots: t.more?.lots || [] };
  driveOff(); const hadFin = S.way === 'one'; if (hadFin) S.way = 'loop'; const name = z?.[0] || t.n; if (!await trailArrive(t, z ? z[1] : t.la, z ? z[2] : t.lo, name)) return; const P = [name, ...S.start, z ? z[3] : 1, 0, z?.[5] || '']; await findLoops(); if (screen !== 'results' || !routes.length) return; if (!near) tagSpot(P, m, from);
  const i = routes.findIndex(r => along.keys.has(trailKey(r.trailName))); if (i >= 0) { sel = i; go('detail'); requestAnimationFrame(() => fit(R().P)); if (hadFin) tip('Planned as a run back to the start, to stay on this trail.'); } else tip('These start at the trail, but none stays on it for the whole distance.');
}
async function trailWhole(t, n = 1) {
  const P = t.more?.run?.P; if (!P) return; const z = trailLot(t), from = ll(...S.start), L = P.slice(0, -1); let k = 0; if (z) { const d = L.map(p => Math.hypot(p[0] - z[1], (p[1] - z[2]) * .75)); k = d.indexOf(Math.min(...d)); } const Q = [...L.slice(k), ...L.slice(0, k)]; const once = Q.slice(); for (let i = 1; i < n; i++) Q.push(...once); Q.push(Q[0]); // begin at the lot
  const m = z ? minsFrom(from, z[1], z[2]) : trailMin(t); await openRoute({ name: n > 1 ? `${t.n}, ${n === 2 ? 'twice' : n + ' times'}` : t.n, line: enc5(Q) }); const r = screen === 'detail' && R(); if (r) r.trailOf = t.n; if (r && z && m > 4) { Object.assign(r, { mins: m, spot: z[0], spotSoft: z[3] || 0, spotInfo: z[5] || '' }); render(); draw(); }
}
view.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.tm) { tMins = +d.tm; tShow = 20; render(); trailsFind().catch(() => {}); if (tl.L) trailsFit(); return; }
  if (d.tord) { tSort = d.tord; tShow = 20; render(); return trailsFit(); }
  if (d.tt) { const t = tl.L?.find(q => trailId(q) === d.tt); return t && trailOpen(t); }
  if (d.tsub) { const q = tIt.subs[+d.tsub]; return trailOpen(Object.assign(q, { within: tIt.n, la: q.g[0][0], lo: q.g[0][1] }), tIt); }
  if (d.w === 'where') return trailsOpen(); if (d.w === 'tback') return trailBack(); if (d.w === 'tagain') { tl.key = ''; tl.err = ''; render(); return trailsFind(); }
  if (d.w === 'tfresh') { tl.froze = null; render(); draw(); return; }
  if (d.w === 'tmore' || d.w === 'thikes') { if (d.w === 'tmore') tShow += 20; else tHikes = !tHikes; const y = $('#sheet').scrollTop; render(); $('#sheet').scrollTop = y; return draw(); }
  if (d.w === 'tplan') return trailPlan(tIt); if (d.w === 'twhole') return trailWhole(tIt, +d.n || 1); if (d.w === 'tnolot') return tip('No public lot is on the map beside this trail. Check Google Maps before you drive.');
});
// ---- on the map
// The app's own map only covers the place it was made for, so these screens borrow the streets map and give it back after.
let tTags = [], tSty = false;
function trailStyle() { if (onTrails()) { if (!styWant && !tSty && navigator.onLine) { tSty = true; setStyle('streets', true); } } else if (tSty) { tSty = false; if (styWant === 'streets') setStyle('', true); } }
function drawTrailList(C, T, U) {
  trailStyle(); if (!onTrails()) return; const [A, H] = tl.L ? trailLists() : [[], []], L = screen === 'trail' ? [tIt].filter(Boolean) : [...A, ...(tHikes ? H : [])], x0 = wx([0, 0]), x1 = wx([vw, 0]), y1 = wy([0, 0]), y0 = wy([0, vh]), w = screen === 'trail' ? 5 : Math.max(2, Math.min(4.5, scale * 60)); tTags = [];
  const vis = L.filter(t => { trailXY(t); return t.box[0] < x1 && t.box[2] > x0 && t.box[1] < y1 && t.box[3] > y0; }); T(); cx.lineCap = cx.lineJoin = 'round'; for (const [c, k] of [['#fff', w + 2], [TLINE, w]]) { cx.strokeStyle = c; cx.lineWidth = k / scale; for (const t of screen === 'trail' && tIt?.subs?.length ? [...vis, ...tIt.subs] : vis) { trailXY(t); if (c === TLINE) cx.strokeStyle = RATES[rateOf(t)][1]; cx.stroke(t.path); } } U();
  if (screen === 'trail') { const z = tIt && trailLot(tIt); if (z) { const [x, y] = toXY(z[1], z[2]), X = sx(x), Y = sy(y); cx.beginPath(); cx.roundRect(X - 11, Y - 11, 22, 22, 5); cx.fillStyle = LC.parking; cx.fill(); cx.lineWidth = 2.5; cx.strokeStyle = '#fff'; cx.stroke(); cx.fillStyle = '#fff'; cx.font = '700 14px Barlow,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('P', X, Y + .5); } return; }
  cx.font = '600 12.5px Barlow,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; const [hx, hy] = S.start, taken = [[sx(hx), sy(hy), 24, 24]];
  for (const t of vis) { if (tTags.length > 9) break; const n = t.n.length > 24 ? t.n.slice(0, 23).trim() + '…' : t.n, W = cx.measureText(n).width + 14, P = t.xy.flat(), at = [...[.5, .25, .75, 0, .99].map(f => P[Math.floor(f * (P.length - 1))])]; let b = null; for (const [x, y] of at) for (const up of [-16, 16]) { const X = sx(x), Y = sy(y) + up; if (b || X < W / 2 + 4 || X > vw - W / 2 - 4 || Y < 78 || Y > vh - 34 || taken.some(q => Math.abs(q[0] - X) < (q[2] + W) / 2 + 3 && Math.abs(q[1] - Y) < (q[3] + 20) / 2 + 3)) continue; b = [X, Y]; } if (!b) continue; taken.push([b[0], b[1], W, 20]); tTags.push([b[0], b[1], W, t]); cx.beginPath(); cx.roundRect(b[0] - W / 2, b[1] - 10, W, 20, 10); cx.fillStyle = C.bg; cx.fill(); cx.lineWidth = 1.5; cx.strokeStyle = RATES[rateOf(t)][1]; cx.stroke(); cx.fillStyle = C.ink; cx.fillText(n, b[0], b[1] + .5); }
}
// A tap on a line or a name opens that trail. True when these screens are open, so a tap never moves the start.
function trailListTap(x, y) {
  if (!onTrails()) return false; if (screen === 'trail') return true; const X = sx(x), Y = sy(y), g = tTags.find(q => Math.abs(q[0] - X) < q[2] / 2 + 4 && Math.abs(q[1] - Y) < 15); if (g) { trailOpen(g[3]); return true; }
  let b = null, bh = 16; const [A, H] = tl.L ? trailLists() : [[], []]; for (const t of [...A, ...(tHikes ? H : [])]) { trailXY(t); const p = 20 / scale; if (x < t.box[0] - p || x > t.box[2] + p || y < t.box[1] - p || y > t.box[3] + p) continue; for (const P of t.xy) { const h = onRoute({ P }, x, y).h; if (h < bh) { bh = h; b = t; } } } if (b) trailOpen(b); return true;
}
// ---- website only: the layers button. Trails, tracks, water, bathrooms, parking and hills as switches on the map instead of lists.
const LAYERS = [['trails', 'Trails'], ['tracks', 'Tracks'], ['water', 'Water'], ['toilets', 'Bathrooms'], ['parking', 'Parking'], ['hills', 'Hills']];
const LC = { tracks: '#c8501e', water: '#0b7fab', toilets: '#6b4fa0', parking: '#2b5fb8' }, STEEP = ['#f0a53a', '#e0561f', '#8e1b4d'], STEEPN = ['4 to 6%', '6 to 9%', '9% and up'];
const lay = LS.get('layers', {}), layEl = $('#lay');
// Trailhead parking shows while planning unless it was switched off. Everything else waits to be asked for.
// Trails switched on while planning stay off the route screens, where they would bury the route. They can be switched on there too.
const onRoutes = () => screen === 'results' || screen === 'detail';
const layOn = k => k === 'trails' && onTrails() ? false : lay[k] === 'plan' ? !onRoutes() : lay[k] ?? (k === 'parking' && screen === 'plan' && !!S.drive); // no drive set, no parking signs
const layIco = k => `<svg viewBox="0 0 28 22" width="28" height="22" aria-hidden="true">${k === 'trails' ? `<path d="M4 19c0-9 9-4 10-9s4-7 10-7" fill="none" stroke="${UNDER[0][1]}" stroke-width="4" stroke-linecap="round"/>` : k === 'tracks' ? `<rect x="3" y="4" width="22" height="14" rx="7" fill="none" stroke="${LC.tracks}" stroke-width="5"/>` : k === 'hills' ? `<path d="M2 19 11 5l5 8 3-4 7 10z" fill="${STEEP[1]}"/>` : `<${k === 'parking' ? 'rect x="5" y="2" width="18" height="18" rx="4"' : 'circle cx="14" cy="11" r="9"'} fill="${LC[k]}"/><text x="14" y="15.2" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${{ water: 'W', toilets: 'B', parking: 'P' }[k]}</text>`}</svg>`;
function layPanel() {
  if (layEl.hidden) return;
  layEl.innerHTML = `<div class="seg" role="group" aria-label="Map style">${[['', 'Simple'], ['streets', 'Streets'], ['photo', 'Aerial']].map(([k, n]) => `<button data-sty="${k}" aria-pressed="${k === styWant}">${n}</button>`).join('')}</div><div class="lays" role="group" aria-label="Show on the map">${LAYERS.map(([k, n]) => `<button data-lay="${k}" aria-pressed="${!!layOn(k)}">${layIco(k)}${n}</button>`).join('')}</div>${layOn('trails') ? `<p>${trailKinds().map(i => `<span><i style="background:${TC[i][1]}"></i>${TC[i][0]}</span>`).join('')}</p>` : ''}${layOn('hills') ? `<p>${STEEP.map((c, i) => `<span><i style="background:${c}"></i>${STEEPN[i]}</span>`).join('')}</p>` : ''}<button class="keyrow" data-key="1">What the map colors and marks mean</button>`;
}
function layOpen(on) { layEl.hidden = !on; mapBtn.setAttribute('aria-pressed', on); if (on) { $('#key').hidden = true; $('#keyb').setAttribute('aria-pressed', false); layPanel(); } }
mapBtn.onclick = () => { if (G) layOpen(layEl.hidden); };
cv.addEventListener('pointerdown', () => layOpen(false)); $('#keyb').addEventListener('click', () => layOpen(false));
layEl.onclick = async e => {
  const d = e.target.closest('button')?.dataset; if (!d || d.key) return;
  if (d.sty != null) { const p = setStyle(d.sty); layPanel(); await p; return layPanel(); }
  const on = !layOn(d.lay); lay[d.lay] = on && d.lay === 'trails' && !onRoutes() ? 'plan' : on; LS.set('layers', lay); if (!on && xsel?.lay === d.lay) xcard(null); layPanel(); draw(); if (on) showNear(d.lay);
};
// ---- what there is to show
const trackAt = t => { const o = t[4]; if (!o?.ring) return null; let x = 0, y = 0; return Array.from({ length: 64 }, (_, i) => [(x += o.ring[i * 2]) / 2, (y += o.ring[i * 2 + 1]) / 2]); };
let layC = {};
function layItems(k) { // [x, y, thing], best first
  if (layC.M !== M) layC = { M }; return layC[k] ||= k === 'tracks' ? (M.tracks || []).map((t, i) => [t[1], t[2], { i, t, P: trackAt(t) }]).sort((a, b) => !!b[2].P - !!a[2].P).filter((z, i, L) => L.findIndex(q => Math.hypot(q[0] - z[0], q[1] - z[1]) < 60) === i)
    : k === 'parking' ? [...(M.trails || []).flatMap(t => t.starts.map(z => [z[1], z[2], { z, n: t.n }])), ...M.places.filter(p => p[0] === 4).map(p => [p[2], p[3], { z: [p[1] || 'Parking', p[2], p[3], p[5], 0, p[4]] }])]
    : M.places.filter(p => p[0] === (k === 'water' ? 0 : 1)).map(p => [p[2], p[3], { t: p[0], n: p[1], x: p[2], y: p[3], q: p[4] }]);
}
let layP = [], layKey = '';
// Markers with room between them. Worked out for the whole map, so nothing flickers while you move it.
function layPts() {
  const on = ['tracks', 'parking', 'toilets', 'water'].filter(k => layOn(k) && (k !== 'parking' || lay.parking || scale > .045)), key = on + '|' + scale; if (layC.M === M && key === layKey) return layP;
  const c = 32 / scale, cells = new Map(); layP = []; for (const k of on) for (const [x, y, v] of layItems(k)) { const a = Math.floor(x / c), b = Math.floor(y / c); let hit = false; for (let i = -1; i < 2 && !hit; i++) for (let j = -1; j < 2 && !hit; j++) hit = (cells.get((a + i) + ',' + (b + j)) || []).some(q => Math.hypot(q.x - x, q.y - y) < c * .8); if (hit && k !== 'tracks') continue; const p = { k, x, y, v }, id = a + ',' + b; layP.push(p); cells.has(id) ? cells.get(id).push(p) : cells.set(id, [p]); }
  layKey = key; return layP;
}
// ---- hills: streets and paths by how steep they are, averaged over about 150 m so one bumpy block doesn't count
function steep() {
  if (layC.M !== M) layC = { M }; if (layC.hills) return layC.hills;
  const n = G.nodes, e = G.edges, N = G.trk ?? e.a.length, el = i => n.e[i] / 2, adj = new Map(), ok = i => { const k = e.k[i], f = e.f[i]; return k < 7 && !(k >= 3 && (f & 3) === 2) && !(f >> 11 & 1); };
  for (let i = 0; i < N; i++) if (ok(i)) for (const v of [e.a[i], e.b[i]]) adj.has(v) ? adj.get(v).push(i) : adj.set(v, [i]);
  const dir = (i, u) => { const v = e.a[i] === u ? e.b[i] : e.a[i]; return [Math.atan2(n.y[v] - n.y[u], n.x[v] - n.x[u]), v]; };
  // the straightest way on from u after edge i, still climbing (s = 1) or still falling (s = -1)
  const on = (i, u, s, same) => { const [back] = dir(i, u); let b = null, bt = 1; for (const j of adj.get(u) || []) { if (j === i || same && !same(j)) continue; const [t, v] = dir(j, u); if ((el(v) - el(u)) * s <= 0) continue; let q = Math.abs(t - back) % (2 * Math.PI); if (q > Math.PI) q = 2 * Math.PI - q; if (Math.PI - q < bt) { bt = Math.PI - q; b = [j, v]; } } return b; };
  const lv = new Map(), box = new Map();
  for (let i = 0; i < N; i++) {
    if (!ok(i)) continue; const up = el(e.a[i]) < el(e.b[i]), lo = up ? e.a[i] : e.b[i], hi = up ? e.b[i] : e.a[i], dz = el(hi) - el(lo); if (dz / Math.max(25, e.l[i]) < .025) continue;
    let L = e.l[i], z = dz, A = [i, hi], B = [i, lo]; while (L < 150 && (A || B)) { const a = A && on(A[0], A[1], 1); if (a) { L += e.l[a[0]]; z += el(a[1]) - el(A[1]); } A = a; if (L >= 150) break; const b = B && on(B[0], B[1], -1); if (b) { L += e.l[b[0]]; z += el(B[1]) - el(b[1]); } B = b; }
    const g = z / L; if (L < 100 || g < .04) continue; const s = g < .06 ? 0 : g < .09 ? 1 : 2; lv.set(i, s);
    const X = n.x[e.a[i]] / 2, Y = n.y[e.a[i]] / 2, id = Math.floor(X / CELL) + ',' + Math.floor(Y / CELL); let c = box.get(id); if (!c) box.set(id, c = { x: Math.floor(X / CELL) * CELL, y: Math.floor(Y / CELL) * CELL, p: STEEP.map(() => new Path2D), e: [] }); const P = edgeLine(i); P.forEach((q, k) => k ? c.p[s].lineTo(q[0], q[1]) : c.p[s].moveTo(q[0], q[1])); c.e.push(i);
  }
  return layC.hills = { lv, box, on, el };
}
const edgeLine = i => { const n = G.nodes, e = G.edges; let x = n.x[e.a[i]] / 2, y = n.y[e.a[i]] / 2; const P = [[x, y]], g = e.g[i]; if (g) for (let j = 0; j < g.length; j += 2) P.push([x += g[j] / 2, y += g[j + 1] / 2]); P.push([n.x[e.b[i]] / 2, n.y[e.b[i]] / 2]); return P; };
// The whole climb a tapped stretch belongs to: up and down from it while the street stays the same and stays steep.
function climb(i) {
  const { lv, on, el } = steep(), e = G.edges, same = j => lv.has(j) && e.n[j] === e.n[i], up = el(e.a[i]) < el(e.b[i]); let L = e.l[i], E = [i], hi = up ? e.b[i] : e.a[i], lo = up ? e.a[i] : e.b[i];
  for (const s of [1, -1]) { let c = [i, s > 0 ? hi : lo]; while (E.length < 80 && (c = on(c[0], c[1], s, same))) { E.push(c[0]); L += e.l[c[0]]; s > 0 ? hi = c[1] : lo = c[1]; } }
  const n = G.nodes; return { L, rise: el(hi) - el(lo), n: G.names[e.n[i]] || '', foot: [n.x[lo] / 2, n.y[lo] / 2], E };
}
// ---- trails: every named trail on this map as a line in the color of its surface, and marked routes in blue
const TC = { 0: ['Paved', UNDER[0][1]], 2: ['Gravel', UNDER[2][1]], 3: ['Dirt', UNDER[3][1]], 6: ['Not recorded', UNDER[6][1]], 7: ['Packed dirt', UNDER[2][1]], 9: ['Marked route', UNDER[1][1]] };
// In the Brooklyn map some places go by another name than the path through them.
const ALSO = { 'east drive': 'Prospect Park loop', 'west drive': 'Prospect Park loop', 'riegelmann boardwalk': 'Coney Island Boardwalk', 'ocean parkway bike path': 'Ocean Parkway path' };
function trailSet() {
  if (layC.M !== M) layC = { M }; if (layC.trails) return layC.trails;
  const e = G.edges, n = G.nodes, N = G.trk ?? e.a.length, by = new Map(), T = [], flat = P => { const o = []; for (let i = 0; i < P.length; i += 2) o.push([P[i], P[i + 1]]); return o; };
  for (let i = 0; i < N; i++) { if (!(e.f[i] >> 12 & 1) || e.k[i] === 8) continue; const nm = G.names[e.n[i]]; if (!nm || /\b(avenue|street)$/i.test(nm)) continue; const name = S.region === 'brooklyn' && ALSO[nm.toLowerCase()] || nm, k = trailKey(name), z = e.k[i] ? 0 : e.f[i] >> 14 & 1 ? 6 : e.f[i] >> 15 & 1 ? 7 : [0, 3, 3, 2][e.f[i] >> 4 & 3]; let t = by.get(k); if (!t) by.set(k, t = { n: name, L: 0, z: {}, P: [] }); t.L += e.l[i]; t.z[z] = (t.z[z] || 0) + e.l[i]; t.P.push([z, edgeLine(i)]); }
  for (const [k, t] of by) if (t.L > 1300) T.push(Object.assign(t, { t: (M.trails || []).find(q => trailKey(q.n) === k) }));
  for (const q of M.runs || []) { if (by.get(trailKey(q.n.replace(/ [-–] (hiking|walking|foot)$/i, '')))?.L > 1300) continue; T.push({ n: q.n, L: q.mi * MI, z: { 9: 1 }, run: 1, mark: q.run ? 'Marked running route' : 'Marked walking route', at: [q.x, q.y], P: (q.g || []).map(g => [9, flat(g)]) }); }
  T.sort((a, b) => b.L - a.L); const path = {};
  for (const t of T) { t.pts = t.at ? [t.at] : []; let d = 0; for (const [z, P] of t.P) { const p = path[z] ||= new Path2D; P.forEach((q, i) => { if (!i) return p.moveTo(...q); p.lineTo(...q); d += Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]); if (d > 250) { d = 0; t.pts.push(q); } }); } if (!t.pts.length) t.pts.push(t.P[0][1][0]); }
  return layC.trails = { T, path };
}
const trailKinds = () => Object.keys(trailSet().path).map(Number);
let trailTags = [];
function drawTrails(C, T, U) {
  const { T: L, path } = trailSet(), w = Math.max(3, Math.min(8, scale * 30)), z = Object.keys(path).sort((a, b) => b - a); T(); cx.strokeStyle = C.halo; cx.lineWidth = (w + 3) / scale; for (const k of z) cx.stroke(path[k]); cx.lineWidth = w / scale; for (const k of z) { cx.strokeStyle = TC[k][1]; cx.stroke(path[k]); } U();
  if (xsel?.trail) for (const [, P] of xsel.trail.P) line(P, 2, C.ink);
}
// A name on each line that is long enough on the screen to carry one.
function drawTrailNames(C) {
  trailTags = []; const taken = layPts().filter(p => inView(p.x, p.y)).map(p => [sx(p.x), sy(p.y), p.k === 'tracks' ? 70 : 22, 22]); cx.font = '600 12.5px Barlow,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  for (const t of trailSet().T) { if (trailTags.length > 8) break; if (t.L * scale < 45 && !t.at) continue; const n = t.n.length > 26 ? t.n.slice(0, 25).trim() + '…' : t.n, w = cx.measureText(n).width + 14; let b = null, bd = 1e9; for (const [x, y] of t.pts) for (const up of [0, -21, 21]) { const X = sx(x), Y = sy(y) + up; if (X < w / 2 + 4 || X > vw - w / 2 - 4 || Y < 76 || Y > vh - 14 || (X + w / 2 > vw - 84 && Y < 270) || taken.some(q => Math.abs(q[0] - X) < (q[2] + w) / 2 + 4 && Math.abs(q[1] - Y) < (q[3] + 20) / 2 + 4)) continue; const d = Math.hypot(X - vw / 2, Y - vh / 2) + (up ? 60 : 0); if (d < bd) { bd = d; b = [X, Y]; } }
    if (!b) continue; taken.push([b[0], b[1], w, 20]); trailTags.push([b[0], b[1], w, t]); cx.beginPath(); cx.roundRect(b[0] - w / 2, b[1] - 10, w, 20, 10); cx.fillStyle = C.bg; cx.globalAlpha = .94; cx.fill(); cx.globalAlpha = 1; cx.lineWidth = 1.5; cx.strokeStyle = xsel?.trail === t ? C.ink : TC[Object.entries(t.z).sort((a, c) => c[1] - a[1])[0][0]][1]; cx.stroke(); cx.fillStyle = C.ink; cx.fillText(n, b[0], b[1] + .5); }
}
const fromStart = p => Math.hypot(p[0] - S.start[0], p[1] - S.start[1]);
const closest = t => t.pts.reduce((a, p) => fromStart(p) < fromStart(a) ? p : a);
// Hills in the same word the Trails list uses, and from its figure when that trail is in the list. The map's own figure adds the ups and the downs,
// so it is halved, and a railway's banks fool it, as they do the list's (see rise() in builder.js).
const hillWord = (t, q) => { const m = (tl.L || []).find(z => !z.park && tKey(z.n) === tKey(t.n)), ft = m?.ft ?? (q.ft == null ? null : /rail[ -]?trail/i.test(t.n) ? Math.min(20, q.ft / 2) : q.ft / 2); return hilly({ ft }); };
function trailCard(t, x, y) {
  const q = t.t, near = closest(t), d = fromStart(near) * 1.3, lots = (q?.starts || []).map(z => [z[1], z[2], z[0]]).sort((a, b) => fromStart(a) - fromStart(b)), at = lots[0] || near, want = S.miles * MI, g = guide(t.n);
  const ground = t.run ? t.mark : cap(Object.entries(t.z).filter(z => z[1] > t.L * .15).sort((a, b) => b[1] - a[1]).map(z => +z[0] === 6 ? 'surface not recorded' : TC[z[0]][0].toLowerCase()).join(' and ')), via = t.pts.reduce((a, p) => Math.abs(fromStart(p) - want * .28) < Math.abs(fromStart(a) - want * .28) ? p : a);
  const extra = q ? [q.w ? `${q.w[0] === q.w[1] ? q.w[0] : q.w.join(' to ')} ft wide` : '', q.lit != null ? q.lit > .8 ? 'lit' : q.lit < .2 ? 'no lights' : 'partly lit' : '', hillWord(t, q)] : [];
  mcard(esc(t.n), `${[ground, (t.L / MI).toFixed(1) + ' mi on this map' + (m => m && m.mi > t.L / MI + .3 ? `, ${m.mi} mi in all` : '')((tl.L || []).find(z => !z.park && tKey(z.osm || z.n) === tKey(t.n))), ...extra, d < 160 ? 'at your start' : mi(d) + ' away'].filter(Boolean).join(', ')}.${g ? '<br>' + esc(g.t) : ''}`, `${d < want * .4 ? lbtn('run', 'Run it') : ''}${lbtn('start', lots.length ? 'Start at the parking' : 'Start there')}${g ? lk(g.u, esc(g.s)) : ''}`, { card: 1, lay: 'trails', trail: t, x: at[0], y: at[1], n: at[2] || t.n, via: { x: via[0], y: via[1], n: t.n } }); clearCard(x, y);
}
function trailTap(x, y) {
  const X = sx(x), Y = sy(y), tag = trailTags.find(q => Math.abs(q[0] - X) < q[2] / 2 + 4 && Math.abs(q[1] - Y) < 15); if (tag) { trailCard(tag[3], x, y); return true; }
  let b = null, bh = 14; for (const t of trailSet().T) for (const [, P] of t.P) { const h = onRoute({ P }, x, y).h; if (h < bh) { bh = h; b = t; } } if (b) trailCard(b, x, y); return !!b;
}
function fitTrails() { const L = trailSet().T.map(closest).sort((a, b) => fromStart(a) - fromStart(b)); fit([S.start, ...L.slice(0, 5).filter((p, i) => !i || fromStart(p) < Math.max(3000, fromStart(L[0]) * 2))]); if (scale > .12) { zoom(.12); draw(); } }
// ---- drawing, under the routes. T and U switch between map and screen units.
const inView = (x, y, m = 20) => { const X = sx(x), Y = sy(y); return X > -m && Y > -m && X < vw + m && Y < vh + m; };
function drawLayers(C, T, U) {
  cx.lineCap = cx.lineJoin = 'round';
  if (layOn('trails')) drawTrails(C, T, U);
  if (layOn('hills')) { const { box } = steep(), x0 = wx([0, 0]) - 2 * CELL, x1 = wx([vw, 0]) + CELL, y1 = wy([0, 0]) + CELL, y0 = wy([0, vh]) - 2 * CELL, w = Math.max(1.6, Math.min(7, scale * 26)); T(); for (const c of box.values()) if (c.x > x0 && c.x < x1 && c.y > y0 && c.y < y1) c.p.forEach((p, s) => { cx.strokeStyle = STEEP[s]; cx.lineWidth = w * (1 + s * .2) / scale; cx.globalAlpha = .9; cx.stroke(p); }); cx.globalAlpha = 1; U(); if (xsel?.hill) for (const i of xsel.hill.E) line(edgeLine(i), w + 4, C.ink, .55); }
  if (layOn('tracks')) for (const [x, y, { P, i }] of layItems('tracks')) { if (!P || !inView(x, y, 200 * scale + 20)) continue; const w = Math.max(2, Math.min(16, 9 * scale)); line([...P, P[0]], w + 3, '#fff'); line([...P, P[0]], w, LC.tracks); if (w > 6) line([...P, P[0]], 1.2, '#fff', .8); if (xsel?.trk === i) line([...P, P[0]], 2.5, C.ink); }
  for (const p of layPts()) {
    if (!inView(p.x, p.y)) continue; const X = sx(p.x), Y = sy(p.y), on = xsel?.lay === p.k && xsel.x === p.x && xsel.y === p.y; cx.strokeStyle = on ? C.ink : '#fff'; cx.lineWidth = on ? 3 : 2; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    if (p.k === 'tracks') { const o = p.v.t[4], t = o && scale > .03 ? lapLen(p.v.t).replace('About ', '~') : ''; cx.font = '700 12px Barlow,sans-serif'; const w = 30 + (t ? cx.measureText(t).width + 5 : 0); cx.beginPath(); cx.roundRect(X - w / 2, Y - 10, w, 20, 10); cx.fillStyle = LC.tracks; cx.fill(); cx.stroke(); cx.beginPath(); cx.roundRect(X - w / 2 + 7, Y - 4.5, 16, 9, 4.5); cx.lineWidth = 2; cx.strokeStyle = '#fff'; cx.stroke(); if (t) { cx.fillStyle = '#fff'; cx.fillText(t, X + 12, Y + .5); } continue; }
    cx.beginPath(); p.k === 'parking' ? cx.roundRect(X - 9, Y - 9, 18, 18, 4) : cx.arc(X, Y, 9, 0, 7); cx.fillStyle = p.k === 'toilets' && shut(p.v) ? '#8b938f' : LC[p.k]; cx.fill(); cx.stroke(); cx.fillStyle = '#fff'; cx.font = '700 11.5px Barlow,sans-serif'; cx.fillText({ parking: 'P', toilets: 'B', water: 'W' }[p.k], X, Y + .5);
  }
  if (layOn('trails')) drawTrailNames(C); else trailTags = [];
}
// Switched on with none in sight: while planning, move out to the nearest few. On a route the view stays put.
function showNear(k) {
  if (k === 'trails') { const { T } = trailSet(); if (!T.length) return tip('No named trails on this map.'); if (screen === 'plan' && !T.some(t => t.pts.some(p => inView(...p, -24)))) fitTrails(); return; }
  if (k === 'hills') { if (!steep().lv.size) return tip('No steep streets on this map.'); if (screen === 'plan' && scale < .04) { off = [...S.start]; zoom(.07); draw(); } return; }
  const L = layItems(k); if (!L.length) return tip({ tracks: 'No tracks on this map.', water: 'No water fountains recorded on this map.', toilets: 'No bathrooms recorded on this map.', parking: 'No trail parking recorded on this map.' }[k]);
  if (L.some(z => inView(z[0], z[1], -24))) return; const d = z => Math.hypot(z[0] - S.start[0], z[1] - S.start[1]), N = [...L].sort((a, b) => d(a) - d(b));
  if (screen !== 'plan') return tip('None in view. Zoom out to see more.'); fit([S.start, ...N.slice(0, 3).filter((z, i) => !i || d(z) < d(N[0]) * 1.6)]);
}
// ---- tapping. Returns true when a layer took the tap.
const lbtn = (a, t) => `<button data-l="${a}">${t}</button>`;
const homeTown = (x, y) => { const z = (M.towns || []).filter(t => t[3] < 3).map(t => [Math.hypot(t[1] - x, t[2] - y), t[0]]).sort((a, b) => a[0] - b[0])[0]; return z ? z[1] : REG[S.region].n; };
function trackCard(i) {
  const t = M.tracks[i], o = t[4], at = t[5] || '', town = (t[6] || homeTown(t[1], t[2])) + (REG[S.region].dyn ? '' : ' NY'), priv = ['no', 'private'].includes(t[3]), where = /^track (at|near) /i.test(t[0]) ? t[0].replace(/^track /i, '') : /^running track$/i.test(t[0]) ? '' : (/track$/i.test(t[0]) ? 'called ' : 'at ') + t[0];
  const facts = [o ? lapLen(t) + ' lap' : 'Lap length not known', o?.surf && { tartan: 'rubber', rubber: 'rubber', artificial_turf: 'turf', compacted: 'packed gravel' }[o.surf] || (o?.surf || '').replace(/_/g, ' '), { yes: 'lit', no: 'not lit' }[o?.lit], mi(Math.hypot(t[1] - S.start[0], t[2] - S.start[1]) * 1.3) + ' away'].filter(Boolean).map(esc).join(', ');
  const access = priv ? '<b class="w">Marked private.</b>' : t[3] === 'unconfirmed' ? 'May not be a running track.' : /^(yes|public|permissive)$/.test(t[3]) ? 'Marked open to the public.' : t[3] ? `Access: ${esc(t[3])}.` : at === 's' ? 'On school grounds. Public access isn’t recorded.' : at === 'p' ? 'In a park. Hours aren’t recorded.' : 'Public access isn’t recorded.';
  mcard(esc(t[0]), `${facts}.<br>${access} <a href="https://www.google.com/search?${esc(new URLSearchParams({ q: `is the running track ${where} in ${town} open to the public and what hours`.replace(/  +/g, ' ') }))}" target="_blank" rel="noopener">Is it open? Ask Google</a>`, `${priv ? '' : lbtn('run', 'Run there') + (t.v != null ? lbtn('work', 'Workout') : '') + lbtn('start', 'Start here')}`, { card: 1, lay: 'tracks', trk: i, x: t[1], y: t[2], n: t[0] }); clearCard(t[1], t[2]);
}
function hillCard(i, x, y) {
  const h = climb(i), n = h.n || 'Unnamed path'; mcard(esc(n), `${(h.rise / h.L * 100).toFixed(1)}% average, ${Math.round(h.rise * 3.281)} ft up in ${mi(h.L)}.`, `<a href="${sv(x, y)}" target="_blank" rel="noopener">Street photo</a>` + lbtn('run', 'Run there') + lbtn('start', 'Start here'), { card: 1, lay: 'hills', hill: h, x: h.foot[0], y: h.foot[1], n: h.n ? 'the hill on ' + h.n : 'the hill' }); clearCard(x, y);
}
// Slide the map up when the card would cover the thing it's about.
function clearCard(x, y) { const top = $('#xc').offsetTop, Y = sy(y); if (Y > top - 16) { off[1] -= (Y - Math.max(30, top / 2)) / scale; draw(); } }
function layTap(x, y) {
  let b = null, bd = 20; for (const p of layPts()) { const d = Math.max(0, Math.hypot(p.x - x, p.y - y) * scale - (p.k === 'tracks' ? 12 : 0)); if (d < bd) { bd = d; b = p; } }
  if (!b && layOn('tracks')) { const z = layItems('tracks').find(z => z[2].P && inside(z[2].P, x, y)); if (z) b = { k: 'tracks', v: z[2] }; }
  if (b) { if (b.k === 'tracks') trackCard(b.v.i); else if (b.k === 'parking') { pkcard(b.v.z, b.v.n, screen === 'plan'); Object.assign(xsel, { lay: 'parking', x: b.x, y: b.y }); clearCard(b.x, b.y); draw(); } else { scard({ ...b.v, lay: b.k }); clearCard(b.x, b.y); } return true; }
  if (layOn('trails') && trailTap(x, y)) return true;
  if (layOn('hills') && scale > .025) { let hit = -1, h = 13; for (const c of steep().box.values()) if (x > c.x - 600 && x < c.x + CELL + 600 && y > c.y - 600 && y < c.y + CELL + 600) for (const i of c.e) { const d = onRoute({ P: edgeLine(i) }, x, y).h; if (d < h) { h = d; hit = i; } } if (hit >= 0) { hillCard(hit, x, y); return true; } }
  return false;
}
$('#xc').addEventListener('click', e => {
  const a = e.target.dataset.l, z = xsel; if (!a || !z || z.x == null) return; if (busy) return tip('Still looking for routes.'); xcard(null);
  if (a === 'start') { driveOff(); off = [z.x, z.y]; setStart(z.x, z.y, z.n); tip('Start set.'); }
  if (a === 'work') { icu.track = z.trk; icu.msg = ''; go('work'); if (Date.now() - icu.at > 6e5) icuLoad(); }
  if (a === 'run') { const v = z.via || z, d = fromStart([v.x, v.y]) * 2.6 / MI; S.way = 'loop'; S.include = [{ x: v.x, y: v.y, n: v.n }]; S.miles = Math.max(3, S.miles, Math.min(20, Math.round(d))); S.drive = false; keep(); draw(); runThere(); }
});
// Roads can make it farther than it looks, so the run grows to reach the place. If that doesn't help, the distance goes back.
async function runThere() {
  const was = S.miles; for (let n = 0; n < 3; n++) { await findLoops(); const need = msg.match(/takes about ([\d.]+) miles/); if (!need && !/stretch that/.test(msg)) return; if (n === 2 || S.miles > 22) break; S.miles = need ? Math.ceil(+need[1] + .5) : S.miles + 2; keep(); }
  S.miles = was; keep(); if (screen === 'plan') render();
}
// ---- website only: drag the bottom panel to any height. The route screen and the list of routes each keep the height you leave them at, as a share of the screen. Every other screen opens as tall as its buttons need, each time.
const panelAt = LS.get('panel', {}), sheetEl = $('#sheet'), PMIN = 112, phoneLay = matchMedia('(max-width:859px)');
function panelSet(px) { sheetEl.classList.toggle('sized', px != null); if (px != null) sheetEl.style.setProperty('--sh', Math.round(px) + 'px'); }
const panelMax = () => $('#app').clientHeight - 150;
function panelH() { const f = panelAt[screen]; panelSet(f ? Math.max(PMIN, Math.min(panelMax(), f * $('#app').clientHeight)) : null); }
// Frame whatever this screen is about: the whole route, the part of a workout, or every route in the list.
function panelFit() { if (stepping()) return stepFit(R(), true); if (screen === 'detail') return fit(pop ? slice(R(), pop.d0, pop.d1) : R().P); if (screen === 'results') return fitAll(); if (screen === 'trail') return trailFit(); if (screen === 'trails') return trailsFit(); }
// True when the map still shows its own framing. A map someone has moved by hand stays where they put it.
function panelAuto() {
  if (edit || !onTrails() && (!routes.length || screen !== 'detail' && screen !== 'results')) return false; const o = [...off], s = scale; panelFit(); if (Math.abs(scale / s - 1) < .03 && Math.hypot(off[0] - o[0], off[1] - o[1]) * s < 12) return true;
  clearTimeout(fit.t); pendingFit = null; off = o; scale = s; draw(); return false;
}
let pdrag = null, pdragged = 0;
sheetEl.addEventListener('pointerdown', e => {
  const folded = sheetEl.classList.contains('min'); // folded, the whole panel is the handle
  if (!phoneLay.matches || !e.isPrimary || e.button || !folded && (!e.target.closest('#grab,#view h1,#view .sub') || e.target.closest('a,#view button'))) return;
  pdrag = { id: e.pointerId, y: e.clientY, h: sheetEl.offsetHeight, on: false, folded };
});
addEventListener('pointermove', e => {
  if (!pdrag || e.pointerId !== pdrag.id) return; const dy = pdrag.y - e.clientY;
  if (!pdrag.on) { if (Math.abs(dy) < 6) return; pdrag.auto = panelAuto(); pdrag.on = true; sheetEl.setPointerCapture(e.pointerId); sheetEl.classList.remove('min'); panelSet(pdrag.h); pdrag.max = Math.min(panelMax(), Math.max(pdrag.h, $('#grab').offsetHeight + view.offsetHeight + 20)); }
  pdrag.px = Math.max(PMIN, Math.min(pdrag.max, pdrag.h + dy)); panelSet(pdrag.px); size(); if (pdrag.auto) panelFit();
});
function panelDrop(e) {
  if (!pdrag || e.pointerId !== pdrag.id) return; const p = pdrag; pdrag = null; if (!p.on) return; pdragged = Date.now(); if (p.px == null) return panelH();
  if (p.folded && p.px > p.h + 12 && p.px < p.h + 120) { panelH(); size(); if (p.auto) panelFit(); return; } // a short swipe up opens it to its usual height
  if (p.px < PMIN + 30) { sheetEl.classList.add('min'); sheetEl.scrollTop = 0; panelH(); } else if (screen === 'detail' || screen === 'results') { panelAt[screen] = p.px / $('#app').clientHeight; LS.set('panel', { detail: panelAt.detail, results: panelAt.results }); }
  size(); if (p.auto) panelFit();
}
addEventListener('pointerup', panelDrop); addEventListener('pointercancel', panelDrop);
// A tap on the handle folds the panel away or brings it back.
$('#grab').onclick = () => { if (Date.now() - pdragged < 400) return; const auto = panelAuto(); sheetEl.classList.toggle('min'); size(); if (auto) panelFit(); };
addEventListener('resize', () => { if (!pdrag && G) panelH(); });
// Opening a row or More options on the plan screen makes room for what appears, even after the panel was dragged small.
function panelGrow() { if (screen === 'plan' && !pdrag) { sheetEl.classList.remove('min'); panelSet(null); size(); } }
view.addEventListener('click', e => { if (e.target.closest('[data-row]')) panelGrow(); });
view.addEventListener('toggle', e => { if (e.target.open) panelGrow(); }, true);
// iPhone can leave the page pushed up after the keyboard closes, which hides the bottom of the panel.
addEventListener('focusout', () => setTimeout(() => { if (!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && (scrollY || document.documentElement.scrollTop)) scrollTo(0, 0); }, 80));
// The chart on a route page is never cut in half by the buttons: when the fold lands inside it, the panel grows just enough to show its mile labels.
function chartWhole() {
  if (screen !== 'detail' || !phoneLay.matches || sheetEl.classList.contains('min')) return;
  const c = sheetEl.querySelector('button.chart'), a = sheetEl.querySelector('.row.acts'); if (!c || !a) return;
  const cb = c.getBoundingClientRect(), ab = a.getBoundingClientRect(), over = cb.bottom + 6 - ab.top;
  if (over > 0 && cb.top < ab.top && sheetEl.scrollTop < 4) { const h = sheetEl.getBoundingClientRect().height + over; if (h <= panelMax() + 40) { panelSet(h); size(); } }
}
{ const ph0 = panelH; panelH = function () { ph0(); requestAnimationFrame(chartWhole); }; }
// ---- website only: fewer controls on each screen. One button for changing where routes go, the key inside the layers button, darkness worked out by the app, and the pace in one place.
// The key opens from the layers panel and closes on its own × or a tap on the map.
const keyShut = () => { $('#key').hidden = true; $('#keyb').setAttribute('aria-pressed', false); };
$('#keyb').addEventListener('click', () => { const k = $('#key'); if (!k.hidden) k.insertAdjacentHTML('afterbegin', '<button class="kx" aria-label="Close the key">×</button>'); });
$('#key').addEventListener('click', e => { if (e.target.closest('.kx')) keyShut(); }); cv.addEventListener('pointerdown', keyShut);
layEl.addEventListener('click', e => { if (e.target.closest('[data-key]')) { layOpen(false); if ($('#key').hidden) $('#keyb').click(); } });
// Go through, stay inside and block sit behind one button, where they can change the search.
const adjMenu = on => { $('#adjm').hidden = !on; $('#adj').setAttribute('aria-expanded', on); };
function railH() { document.body.toggleAttribute('data-open', opening && screen === 'plan'); $('#rail').hidden = !(screen === 'plan' && !opening || screen === 'results' && !R()?.wk); adjMenu(false); keyShut(); }
$('#adj').onclick = () => { layOpen(false); adjMenu($('#adjm').hidden); }; $('#adjm').addEventListener('click', () => adjMenu(false)); cv.addEventListener('pointerdown', () => adjMenu(false)); mapBtn.addEventListener('click', () => adjMenu(false));
// ---- darkness. The first and last 20 minutes around the sun still have light. Skipped for a place in another time zone, where "now" isn't when you'd run.
function darkness(m, at = runAt()) {
  if (Math.abs(REG[S.region].at[1] * 4 + at.getTimezoneOffset()) > 150) return null; const { rise, set } = sun(at), end = new Date(+at + m * S.pace * 6e4), T = 12e5;
  if (isNaN(rise) || isNaN(set)) return null; return at < rise - T ? { until: rise, end } : at > +set + T ? { until: sun(new Date(+at + 864e5)).rise, end } : end > +set + T ? { from: set, end } : null;
}
// Lit streets are on when you switch them on, or by themselves when the run would be in the dark. Switching them off holds for six hours.
let litOff = LS.get('litoff', 0), litSaid = ''; // kept on the phone, so switching lit streets off survives closing the app
const autoLit = () => !S.night && Date.now() - litOff > 216e5 && darkness(S.miles), night = () => S.night || !!autoLit();
const hm = d => clock(d).replace(/ [AP]M$/, '');
function litNote() { const d = autoLit(); return d ? `${d.until ? S.when && S.when.m > 720 ? `It’ll be dark at ${hmOf(S.when.m)}` : `${S.when ? 'It’ll be' : 'It’s'} dark until ${hm(d.until)}` : `Sunset is ${hm(d.from)}`}, so lit streets are on.` : ''; }
const litTag = () => { const d = autoLit(); return d ? `${d.until ? `Dark until ${hm(d.until)}` : `Sunset ${hm(d.from)}`} · lit streets on` : ''; };
function litFlip() { if (night()) { S.night = false; litOff = Date.now(); } else { S.night = true; litOff = 0; } LS.set('litoff', litOff); keep(); }
view.addEventListener('click', e => { if (e.target.closest('[data-w=litoff]')) { litFlip(); plan(); } });
// When a route is run: at its workout's own time if it has one, or now.
const darkRun = r => { const w = r.wk?.w?.date, d = w && /T\d\d:/.test(w) && !/T00:00/.test(w) ? new Date(w) : runAt(); return darkness(r.miles, d); };
const darkTag = r => { const d = darkRun(r); return d && (d.until ? `Dark until ${hm(d.until)}` : `Sunset ${hm(d.from)}`); };
// A trail that is only open in daylight, on a run that would be in the dark.
const shutDark = r => { const g = r.trail > .3 && guide(r.trailName); return !!(g && /sunrise to sunset|dawn to dusk/.test(g.park) && darkRun(r)); };
function darkRow(r) {
  const d = darkRun(r); if (!d) return []; return [['Light', `${d.until ? `It’s dark until ${clock(d.until)}.` : `Sunset is ${clock(d.from)} and you’d finish at ${clock(d.end)}.`}${shutDark(r) ? ' This trail closes at sunset.' : ''}${r.unlit > .05 ? ` ${pc(r.unlit)} has no lighting recorded.` : ''}`]];
}
// ---- easy pace, set once on the Saved screen and kept with the plan
if (!S.paceSet && S.pace === 8.5) { S.pace = 9.5; keep(); } // 8:30 was the old default, stored without anyone choosing it
const paceText = () => { const s = Math.round(S.pace * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const paceRow = () => `<div class="row sp pace"><span>Easy pace<br><small class="dim">For run times and sunset</small></span><span class="row"><button class="step" data-pace="-.25" aria-label="15 seconds faster">−</button><b><span class="pacev">${paceText()}</span><small> a mile</small></b><button class="step" data-pace=".25" aria-label="15 seconds slower">+</button></span></div>`;
view.addEventListener('click', e => { const b = e.target.closest('[data-pace]'); if (!b) return; S.pace = Math.max(5, Math.min(16, S.pace + +b.dataset.pace)); S.paceSet = true; keep(); view.querySelectorAll('.pacev').forEach(q => q.textContent = paceText()); if ($('#mins')) { setMin(S.time); plan(); } });
// ---- water markers wait until water is switched on in the layers or picked under "I need"
const stopOn = p => p.t !== 4 && (p.t !== 2 || S.coffee) && (p.t !== 0 || S.water || layOn('water'));
// A map menu that reaches over the panel closes when the panel is touched.
$('#sheet').addEventListener('pointerdown', () => { if (!layEl.hidden) layOpen(false); if (!$('#adjm').hidden) adjMenu(false); if (!$('#key').hidden) keyShut(); });

// ---- nothing changes behind the runner's back
// A start at a trail lot needs no drive. The drive time the runner set is kept, and comes back when they next choose a start of their own.
let lotNext = false; let lotFrom = null; const driveOff = () => { lotFrom = S.start && (baseNow() || { p: ll(...S.start), n: S.startName }); if (S.drive) S.driveBack = S.mins; S.drive = false; lotNext = true; };
view.addEventListener('click', e => { if (e.target.closest('[data-dr]')) S.driveBack = null; }, true); // set by hand: nothing to bring back
const kmApart = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos(a[0] * Math.PI / 180)) * 111.1;
{ const base = setStart; setStart = function (x, y, n) {
    const lot = lotNext, back = !lot && S.driveBack; lotNext = false; if (lot) { const b = lotFrom || S.base; lotFrom = null; if (b) S.base = { p: b.p, n: b.n, at: ll(x, y) }; } else S.base = null; if (back) { S.drive = true; S.mins = back; S.driveBack = null; }
    // a finish picked for one place can't be the finish of a run somewhere else
    const f = S.way === 'one' && S.fk === 'spot' && S.fspot, far = f && !widening && kmApart(ll(x, y), [f.la, f.lo]) > Math.max(S.miles * 1.609 * 1.1, (FIN_MAX - 800) / 1000); if (far) S.way = 'loop';
    base(x, y, n);
    const say = [lot && S.driveBack ? `No drive from here. “Drive up to ${S.driveBack} min” returns when you change the start.` : '', back ? `“Drive up to ${back} min” is back on.` : '', far ? `${f.n} is too far to finish at, so this run ends back at the start.` : ''].filter(Boolean).join(' ');
    if (say) setTimeout(() => tip(say, far ? 'Keep that finish' : '', far ? () => { S.way = 'one'; keep(); tip(''); render(); draw(); } : null, true), 0);
  }; }
// "Avoid this" is a lasting rule, so it says so, and one tap takes it back.
avoid = async function (i, j) {
  const r = R(), c = r.cum, pts = [], id = uid(), n = G.names[G.edges.n[r.E[i]]] || ''; for (let q = i; q < j; q++) pts.push(at(r, (c[r.at[q]] + c[r.at[q + 1]]) / 2));
  store.put('avoid', id, { pts, n }); await change('around', { i, j }); if (R() === r) return store.del('avoid', id); // no way around it: no rule left behind
  tip(`Now ${R().miles.toFixed(1)} mi. New routes will avoid that stretch${n ? ' of ' + n : ''} too.`, 'Undo', () => { store.del('avoid', id); if (undo.length) routes[sel] = undo.pop(); tip('No longer avoided.'); render(); draw(); }, true);
};
// A tap on the map of the plan screen moves the start. It says so, names both places, and Undo stays until routes are asked for.
let stMoved = null; const movedBar = () => tipEl.querySelector('span').textContent.startsWith('Start moved');
const movedOff = () => { if (stMoved && !tipEl.hidden && movedBar()) tip(''); stMoved = null; };
const spotName = (x, y) => { try { const e = G.edges, N = G.nodes; let bn = 0, bd = 60; for (let i = 0; i < e.a.length; i++) { if (!e.n[i]) continue; const ax = N.x[e.a[i]] / 2, ay = N.y[e.a[i]] / 2, dx = N.x[e.b[i]] / 2 - ax, dy = N.y[e.b[i]] / 2 - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0, d = Math.hypot(x - ax - t * dx, y - ay - t * dy); if (d < bd) { bd = d; bn = e.n[i]; } } return bn ? (bd < 25 ? '' : 'a spot near ') + G.names[bn] : ''; } catch (err) { return ''; } };
{ const base = setStart; setStart = function (x, y, n) {
    if (n !== 'the spot you tapped' || screen !== 'plan' || !S.start) { stMoved = null; return base(x, y, n); }
    const was = stMoved?.was || { start: [...S.start], startName: S.startName, auto: S.auto, way: S.way, drive: S.drive, mins: S.mins, driveBack: S.driveBack };
    const to = spotName(x, y) || n; S.auto = false; base(x, y, to); stMoved = { was, at: [x, y] };
    setTimeout(() => { if (!stMoved || stMoved.was !== was) return; const extra = !tipEl.hidden && !movedBar() ? ' ' + tipEl.querySelector('span').textContent : '';
      tip(`Start moved from ${was.startName || 'where it was'} to ${to}.${extra}`, 'Undo', () => { const w = was; stMoved = null; Object.assign(S, { start: w.start, startName: w.startName, auto: w.auto, way: w.way, drive: w.drive, mins: w.mins, driveBack: w.driveBack }); keep(); off = [...w.start]; tip('Start is back at ' + (w.startName || 'where it was') + '.'); render(); draw(); }, true); }, 0);
  }; }
view.addEventListener('click', e => { if (stMoved && e.target.closest('.go')) movedOff(); }, true);
{ const base = render; render = function () { if (stMoved && (screen !== 'plan' || !S.start || S.start[0] !== stMoved.at[0] || S.start[1] !== stMoved.at[1])) movedOff(); return base.apply(this, arguments); }; }
// ---- website only: "Ran it". A thumbs up or down, a note, and the parts to avoid. Kept on this phone like saved routes, never sent anywhere.
// saved.runs: id -> { t, up: 1 or -1, note, name, miles, region, map, E, s, laps, fin, line, id, bad: [{ n, d, p: [[lat, lon], ...] }] }. Places are kept as lat and lon so they hold on any map.
const FEEDBACK = false; // ratings are off (A, 2026-12-27): nothing asks for them or reads them; what was stored is left alone, and avoided stretches still count
const LIKED = 'You liked this', NOPE = 'You didn’t like this', thumb = (up, w = 22) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"${up > 0 ? '' : ' style="transform:scale(1,-1)"'}><path d="M7 11v9H3v-9zM7 11l4-8c1.7 0 2.7 1.2 2.4 2.8L12.8 9H19c1.3 0 2.2 1.2 1.9 2.4l-1.7 7c-.2 1-1 1.6-2 1.6H7"/></svg>`;
const runDay = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
const thin5 = r => { const T = (r.cum ||= cumul(r.P)).at(-1), n = Math.max(2, Math.round(T / 40)); return Array.from({ length: n + 1 }, (_, i) => ll(...at(r, T * i / n)).map(v => Math.round(v * 1e5) / 1e5)); };
let runsV = 0; const runsAll = () => Object.entries(saved.runs || {}).sort((a, b) => b[1].t - a[1].t), putRun = (id, v) => { runsV++; store.put('runs', id, v); }, dropRun = id => { runsV++; store.del('runs', id); };
// ---- is this route one that was rated? The two sides of a road count as the same, and so does running it the other way round.
const cellsOf = P => { const s = new Set(); for (const [x, y] of P) s.add(Math.floor(x / 35) + '_' + Math.floor(y / 35)); return [...s]; }, spread = C => { const s = new Set(); for (const c of C) { const [a, b] = c.split('_').map(Number); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) s.add((a + i) + '_' + (b + j)); } return s; };
let runShapes = { v: -1, M: null, L: [] };
function shapes() {
  if (runShapes.v === runsV && runShapes.M === M) return runShapes.L;
  const L = runsAll().map(([id, q]) => { const P = (q.pts || []).map(p => toXY(...p)); if (!P.length || !G) return null; const c = cellsOf(P); return { id, q, c, near: spread(c), at: P[0] }; }).filter(Boolean); runShapes = { v: runsV, M, L }; return L;
}
function ranOf(r) {
  if (!FEEDBACK) return null;
  if (r.ranV === runsV && r.ranE === r.E) return r.ran; r.ranV = runsV; r.ranE = r.E; r.ran = null; if (!runsAll().length) return null;
  const T = (r.cum ||= cumul(r.P)).at(-1), c = cellsOf(Array.from({ length: Math.ceil(T / 25) }, (_, i) => at(r, i * 25))), near = spread(c), part = (a, b) => a.filter(z => b.has(z)).length / Math.max(1, a.length);
  for (const z of shapes()) if (Math.abs(z.q.miles - r.miles) < Math.max(1, r.miles * .25) && part(c, z.near) > .85 && part(z.c, near) > .85) return r.ran = { id: z.id, ...z.q, close: !(Math.abs(z.q.miles - r.miles) < .15 && part(c, z.near) > .97 && part(z.c, near) > .97) }; return null; // the newest verdict wins
}
const nearSay = (q, t) => q.close ? t.replace('this', 'a run close to this') : t;
const ranTag = r => { const q = ranOf(r); if (!q?.up) return null; const [t, c] = LIKED2(q.up); return [q.up > 0 ? 0 : 9, nearSay(q, t), c]; };
const ranLine = r => { const q = ranOf(r); return q ? `<p class="ranl"><button data-sec="ran" class="${LIKED2(q.up)[1]}">${q.up ? thumb(q.up, 18) : ''} ${nearSay(q, LIKED2(q.up)[0])}, ${runDay(q.t)}</button>${whySay(q) || q.note ? `<span class="dim">${[whySay(q), esc(q.note)].filter(Boolean).join('. ')}</span>` : ''}</p>` : ''; };
const badPts = () => runsAll().flatMap(([, q]) => (q.bad || []).flatMap(b => b.p.map(p => toXY(...p)))), badCount = () => runsAll().reduce((n, [, q]) => n + (q.bad?.length || 0), 0);
const forgetBad = () => { for (const [id, q] of runsAll()) if (q.bad?.length) putRun(id, { ...q, bad: [] }); };
// ---- rating the open route
let rating = null; // { id, r } of the run being rated on this screen
function runNow(r) { if (rating?.r === r && saved.runs[rating.id]) return saved.runs[rating.id]; const q = ranOf(r); rating = q ? { id: q.id, r } : null; return q ? saved.runs[q.id] : null; }
function rate1(r, x) { // a verdict on a run from more than two days ago is a new run
  let q = runNow(r); if (x.up != null && q && Date.now() - q.t > 1728e5) q = null;
  if (!q) { rating = { id: uid(), r }; q = { t: Date.now(), up: 1, note: '', name: r.name || label(r, sel), miles: r.miles, region: S.region, map: M.date, E: JSON.stringify(r.E), s: r.s, laps: r.laps || 1, lapName: r.lapName, fin: r.fin, spot: r.spot, trailOf: r.trailOf, ks: runNames(r), tat: runSpot(r), mins: r.mins, pts: thin5(r), line: lineOf(r), ...workPlace(r), why: [], bad: [], ...(r.id ? { id: r.id } : {}) }; }
  putRun(rating.id, { ...q, ...x, ...(x.up > 0 ? { bad: [] } : {}) }); LS.set('asked', null); askShow();
}
const runNames = r => [...new Set(routeNames(r).map(tKey))]; // the trails this verdict holds for
function ranView(r) {
  const q = runNow(r), b = q?.bad || [];
  if (!q) return `<button class="go" data-w="rran" style="width:100%">Say how it was</button><p class="dim">Great ones come back marked.${SHARE && runNames(r).length ? '' : ' Stays on this phone.'}</p>`;
  return `${saidLine(q)}<button class="alt" data-w="rran" style="width:100%">Change what you said</button>${q.ks?.length && q.up ? `<p>This counts for the whole of ${esc(r.trailOf || pathsOf(r).names[0])}.</p>` : ''}
  ${q.up < 0 ? `<p><b>Tap the parts to avoid on the map.</b> ${b.length ? 'New routes will go around them.' : ''}</p>${b.length ? `<div class="chips">${b.map((z, i) => `<button data-rb="${i}" aria-label="Stop avoiding ${esc(z.n || 'this path')}">${esc(z.n || 'Path')}, mile ${(z.d / MI).toFixed(1)} ×</button>`).join('')}</div>` : ''}` : ''}
  ${q ? `<label for="rn">Note</label><input class="in" id="rn" value="${esc(q.note || '')}" placeholder="${q.up > 0 ? 'Great at 7am' : 'Too many strollers'}"><button class="txt" data-w="unran">Remove this rating</button>` : ''}`;
}
// The stretch around a tapped point: the same street, about 700 ft at most.
function ranTap(x, y) {
  const r = screen === 'detail' && sec === 'ran' && !pop && R(), q = r && runNow(r); if (!q || q.up > 0) return false; const h = onRoute(r, x, y); if (h.h > 26) return false;
  const c = r.cum, g = G.edges.n; let i = 0; while (i < r.E.length - 1 && c[r.at[i + 1]] < h.d) i++; let a = i, b = i + 1; const L = () => c[r.at[b]] - c[r.at[a]], n = g[r.E[i]]; while (a > 0 && g[r.E[a - 1]] === n && L() < 220) a--; while (b < r.E.length && g[r.E[b]] === n && L() < 220) b++;
  const p = []; for (let k = a; k < b; k++) p.push(ll(...at(r, (c[r.at[k]] + c[r.at[k + 1]]) / 2)).map(v => Math.round(v * 1e5) / 1e5)); const had = (q.bad || []).findIndex(z => z.p.some(u => p.some(v => u[0] === v[0] && u[1] === v[1])));
  rate1(r, { bad: had >= 0 ? q.bad.filter((_, k) => k !== had) : [...(q.bad || []), { n: G.names[n] || '', d: c[r.at[a]], p }] }); render(); draw(); return true;
}
function ranMarks() { // avoided parts of the route on screen, in black with white dashes
  const r = screen === 'detail' && R(), q = r && !edit && (sec === 'ran' ? runNow(r) : ranOf(r)); if (!q?.bad?.length) return; const B = q.bad.flatMap(z => z.p.map(p => toXY(...p))), c = r.cum;
  r.E.forEach((e, i) => { const a = c[r.at[i]], b = c[r.at[i + 1]], m = at(r, (a + b) / 2); if (!B.some(p => Math.hypot(p[0] - m[0], p[1] - m[1]) < 3)) return; const P = slice(r, a, b); line(P, 11, '#13201b'); line(P, 3, '#fff', 1, [5, 7]); });
}
// ---- liked routes come back when the start and distance fit. Drives count too when a drive is allowed.
async function likedBack(o, lim) {
  if (!FEEDBACK) return [];
  if (o.include?.length || o.area) return []; const dup = [], out = [];
  for (const z of shapes()) {
    const q = z.q; if (dup.some(s => z.c.filter(c => s.has(c)).length > z.c.length * .8)) continue; dup.push(z.near); if (q.up <= 0 || q.fin || q.wkp || Math.abs(q.miles - o.miles) > 1) continue; // an older thumbs up doesn't outvote a newer thumbs down
    const d = Math.hypot(z.at[0] - o.start[0], z.at[1] - o.start[1]), m = d < 300 ? 0 : mins([0, ...z.at]); if (m > lim) continue; const r = await ranRoute(q); if (!r) continue;
    out.push(Object.assign(r, m ? { mins: m, spot: q.spot || q.name } : { mins: undefined, spot: undefined })); if (out.length === 2) break;
  }
  return out;
}
async function ranRoute(q) { // the rated route on the map that is loaded now, or null
  try { const r = await fitRoute(q); return r && Object.assign(r, { laps: q.laps, lapName: q.lapName, trailOf: q.trailOf, liked: 1 }); } catch { return null; }
}
// Adds liked routes to the list and lets verdicts move the order: a little up, or clearly down.
function mixRan(L) {
  const sig = r => r.E.join(); for (const q of L) if (!routes.some(r => sig(r) === sig(q))) { const r = take(q, q); r.sc = drivenCost(q); routes.push(r); }
  for (const r of routes) { const q = ranOf(r); if (q && !r.ranked) { r.ranked = 1; r.sc += q.up > 0 ? -.09 : q.up && !mudOnly(q) ? .25 : 0; } if (!r.grounded) { r.grounded = 1; const c = groundCost(r); if (c) { r.sc += q && c > 0 && q.up < 0 ? Math.max(0, c - (r.ranked ? .25 : 0)) : c; r.ranked = 1; } } } if (routes.some(r => r.ranked)) routes.sort((a, b) => a.sc - b.sc); if (routes.length > 6) routes = routes.filter((r, i) => i < 6 || r.liked);
}
// ---- the Saved screen lists what was rated
const ranList = () => { const L = FEEDBACK ? runsAll() : []; return L.length ? det('ran', `Runs you rated (${L.length})`, `<ul class="list">${L.map(([id, q]) => `<li><span class="${LIKED2(q.up)[1]}">${q.up ? thumb(q.up, 18) : ''}</span> <b>${esc(q.name)}</b>, ${q.miles.toFixed(1)} mi, ${runDay(q.t)}${whySay(q) ? '<br>' + whySay(q) : ''}${q.note ? '<br>' + esc(q.note) : ''}${q.bad?.length ? `<br><span class="dim">Avoiding ${q.bad.map(b => esc(b.n || 'a path')).join(', ')}</span>` : ''}<br><button class="txt" data-ro2="${esc(id)}">Open</button><button class="txt" data-rx="${esc(id)}">${bi('bin')}Delete</button></li>`).join('')}</ul>`) : ''; };
async function openRun(q, id, then = '') {
  const was = R(); await openRoute({ ...q, note: '' }); const r = R(); if (!r || r === was || screen !== 'detail') return;
  Object.assign(r, { mins: q.mins, spot: q.spot, lapName: q.lapName, trailOf: q.trailOf }); if (saved.routes[q.id]) { r.id = q.id; r.note = saved.routes[q.id].note; } rating = { id, r }; if (then) sec = then; render(); draw();
}
// ---- after a route goes to the watch, or you opened directions, the app asks once how it was, the next time it's opened
const askEl = document.createElement('div'); askEl.id = 'ranq'; askEl.hidden = true; askEl.setAttribute('role', 'dialog'); askEl.setAttribute('aria-label', 'How was your run?'); $('#app').append(askEl);
const askRoute = r => ({ sent: Date.now(), name: r.name || label(r, sel), miles: r.miles, region: S.region, map: M.date, E: JSON.stringify(r.E), s: r.s, laps: r.laps || 1, lapName: r.lapName, fin: r.fin, spot: r.spot, trailOf: r.trailOf, ks: runNames(r), tat: runSpot(r), mins: r.mins, pts: thin5(r), line: lineOf(r), ...workPlace(r), was: routeGuess(r), id: r.id });
// Sending a route to the watch says you'll run it. Opening directions, in Google Maps or to a trail, only says you may, so it never replaces a route you sent.
function askLater(q) { if (!FEEDBACK) return; const had = LS.get('asked', null); if (q.weak && had && !had.weak && Date.now() - had.sent < 864e5) return; LS.set('asked', q); }
view.addEventListener('click', e => {
  const r = screen === 'detail' && R(); if (r && e.target.closest('button')?.dataset.a === 'gpx') return askLater(askRoute(r)); if (!e.target.closest('a[href*="google.com/maps/dir"]')) return;
  if (r) askLater({ ...askRoute(r), weak: 1 }); else if (screen === 'trail' && tIt) { const { run, ...q } = trailRec(tIt); askLater({ sent: Date.now(), weak: 1, name: tIt.n, miles: Math.min(S.miles, run), drive: trailMin(tIt), tr: q, was: trailGuess(tIt), ks: q.ks }); }
}, true);
const askDue = () => { const q = LS.get('asked', null), age = q ? Date.now() - q.sent : 0; return q && age > (q.miles * S.pace * .8 + (q.drive || 0)) * 6e4 && age < 10 * 864e5 ? q : null; }; // not before the run could be over, and not for ever
function askShow() {
  if (fb) return; const q = FEEDBACK && askDue(); askEl.hidden = !q; if (!q) return; askEl.innerHTML = `<b>How was ${esc(q.name)}${q.wkp ? q.wk?.w?.kind === 'hill' ? ' for repeats' : ' for running fast' : ''}?</b><div class="row two">${[[-1, 'Bad'], [0, 'OK'], [1, 'Great']].map(([u, t]) => `<button class="alt" data-rq="${u}">${t}</button>`).join('')}</div><button class="txt" data-rq="x">Didn’t run it</button>`;
}
askEl.onclick = async e => {
  const b = e.target.closest('button')?.dataset; if (b && (b.why || b.fu || b.fk)) return fbTap(b); const u = b?.rq, q = LS.get('asked', null); if (!u || !q) return; LS.set('asked', null); if (u === 'x') return askShow();
  if (q.tr) return fbTrail(q.tr, +u, q.was, q.sent);
  const { sent, weak, was = {}, ...v } = q, id = uid(); putRun(id, { ...v, t: sent, up: +u, note: '', say: {}, was, why: [], off: [], bad: [] }); if (screen !== 'detail') render();
  fbOpen({ name: v.name, up: +u, lot: !!v.spot, was, share: v.ks?.length, set: x => putRun(id, { ...saved.runs[id], ...x, ...(x.up > 0 ? { bad: [] } : {}) }), spot: () => { shareIt(saved.runs[id]); openRun(saved.runs[id], id, 'ran'); }, gone: () => { shareIt(saved.runs[id]); if (screen !== 'detail') render(); } });
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') askShow(); }); setTimeout(askShow, 0);
view.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset, r = R(); if (!d) return;
  if (d.rb) { rate1(r, { bad: runNow(r).bad.filter((_, i) => i !== +d.rb) }); render(); draw(); }
  if (d.w === 'unran' && runNow(r)) { shareIt(runNow(r), 1); dropRun(rating.id); rating = null; render(); draw(); }
  if (d.ro2) openRun(saved.runs[d.ro2], d.ro2);
  if (d.rx) { const q = saved.runs[d.rx]; dropRun(d.rx); render(); tip('Deleted.', 'Undo', () => { putRun(d.rx, q); render(); tip(''); }); }
});
view.addEventListener('change', e => { if (e.target.id === 'rn') rate1(R(), { note: e.target.value.trim() }); });
// ---- website only: the ground under a trail today. Recent rain, and what you said about a trail after running it.
// Rain is only used to judge the ground: no forecast is fetched or shown. Open-Meteo is free and needs no key.
// It gets places rounded to about 5 miles, never the exact start. With no answer the app works as if it were dry and says nothing.
const MUD = 4, DRAIN = .6 ** (1 / 24); // mm of water still in the top of the ground that makes it muddy; what is left after an hour of draining (40% goes in a day)
let rain = LS.get('rain', {}), rainJob = null, rainNo = 0; // cell -> { t: when asked, w: mm still held, d: the start of the last hour of a rainy day }
const rainCell = (la, lo) => (Math.round(la * 10) / 10).toFixed(1) + ',' + (Math.round(lo * 10) / 10).toFixed(1), rainOld = k => !(rain[k] && Date.now() - rain[k].t < 36e5);
// Hours of rain and drying up to now: the ground takes the rain in, drains, and dries as fast as the sun and wind allow, so mud lasts longer in winter.
function soak(h, off, now = Date.now()) {
  let w = 0, last = 0; const day = new Map(); h.time.forEach((t, i) => { if (t * 1e3 > now) return; const p = h.precipitation[i] || 0; w = Math.max(0, Math.min(30, w + p) * DRAIN - (h.et0_fao_evapotranspiration[i] || 0)); const k = Math.floor((t - 1 + off) / 86400), s = (day.get(k) || 0) + p; day.set(k, s); if (s >= 2.5) last = Math.max(last, t); });
  // snow lying now, and ice: the ground was wet or snowy and it has been below freezing since
  const T = h.temperature_2m, D = h.snow_depth; let sn = 0, tn = null, lo = 99, p3 = 0;
  if (T || D) h.time.forEach((t, i) => { if (t * 1e3 > now) return; if (D?.[i] != null) sn = D[i] * 100; if (T?.[i] != null) { tn = T[i]; if (now - t * 1e3 < 36 * 36e5) lo = Math.min(lo, T[i]); } if (now - t * 1e3 < 72 * 36e5) p3 += h.precipitation[i] || 0; });
  return { w: Math.round(w * 10) / 10, d: last * 1e3, sn: Math.round(sn), ice: tn != null && tn < 2 && lo < -.5 && (p3 > 1 || sn > 0 || w >= MUD / 2) ? 1 : 0 };
}
// Snow or ice here, in a few words, or ''. Under an inch of snow is left alone.
function snowAt(la, lo) { const z = rain[rainCell(la, lo)]; if (!z || Date.now() - z.t > 216e5) return ''; return z.sn >= 3 ? `Snow on the ground, about ${Math.max(1, Math.round(z.sn / 2.54))} in` : z.ice ? 'Icy patches likely: wet ground, below freezing' : ''; }
async function rainAsk(pts) { // fills in the cells that are missing or over an hour old
  const need = [...new Set(pts.map(p => rainCell(...p)))].filter(rainOld).slice(0, 100); if (!need.length || !navigator.onLine || Date.now() < rainNo) return false; const c = need.map(k => k.split(','));
  try {
    const stop = new AbortController(), tm = setTimeout(() => stop.abort(), 8000), r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.map(z => z[0])}&longitude=${c.map(z => z[1])}&hourly=precipitation,et0_fao_evapotranspiration,snow_depth,temperature_2m&past_days=7&forecast_days=1&timezone=auto&timeformat=unixtime`, { signal: stop.signal }).finally(() => clearTimeout(tm)); if (!r.ok) throw 0;
    const L = [await r.json()].flat(); L.forEach((j, i) => { rain[need[i]] = { t: Date.now(), ...soak(j.hourly, j.utc_offset_seconds || 0) }; }); for (const [k, z] of Object.entries(rain)) if (Date.now() - z.t > 864e5) delete rain[k]; LS.set('rain', rain); return true;
  } catch { rainNo = Date.now() + 6e5; return false; }
}
// One question at a time. A search waits for it, but never more than 2.5 seconds.
const rainGet = pts => rainJob = (rainJob || Promise.resolve()).then(() => rainAsk(pts)), rainSoon = pts => Promise.race([rainGet(pts), new Promise(ok => setTimeout(ok, 2500))]);
// Is the ground wet here? What to say about it, or ''.
function wetAt(la, lo) {
  const z = rain[rainCell(la, lo)]; if (!z || Date.now() - z.t > 216e5 || z.w < MUD) return ''; const n = z.d ? Math.round((new Date().setHours(0, 0, 0, 0) - new Date(z.d - 1).setHours(0, 0, 0, 0)) / 864e5) : 9;
  return n < 1 ? 'rained today' : n === 1 ? 'rained yesterday' : n < 7 ? 'rained ' + new Date(z.d - 1).toLocaleDateString('en-US', { weekday: 'long' }) : 'wet week';
}
const wetHere = () => S.start ? wetAt(...ll(...S.start)) : '';
// A route is judged by the rain at its own middle, which can be a drive away from the start you typed. If nobody asked about that place yet, ask and redraw.
const routeMid = r => ll(...at(r, (r.cum ||= cumul(r.P)).at(-1) / 2)), wetOf = r => { const p = routeMid(r); if (rainOld(rainCell(...p))) rainLate(p); return wetAt(...p); };
let lateP = [], lateT = 0;
function rainLate(p) { lateP.push(p); lateT ||= setTimeout(async () => { const L = lateP; lateP = []; const ok = await rainGet(L); lateT = 0; if (ok && !busy && !pop && (screen === 'detail' || screen === 'results')) { const y = $('#sheet').scrollTop; render(); $('#sheet').scrollTop = y; } }, 50); }

// ---- what you said about a trail. Kept on this phone. It comes from rated runs (saved.runs) and from trail pages (saved.tfb), and holds for the whole trail.
// { up: -1 bad, 0 OK, 1 great; say: rows the runner set; was: what the app thought; why: small things tapped; off: small things the app guessed that weren't so }
const ROWS = {
  surf: ['Surface', [['paved', 'Paved'], ['gravel', 'Gravel'], ['dirt', 'Dirt'], ['grass', 'Grass']]], // any number of these
  wet: ['Ground', [['dry', 'Dry'], ['damp', 'Damp'], ['muddy', 'Muddy']]],
  foot: ['Footing', [['smooth', 'Smooth'], ['uneven', 'Uneven'], ['rough', 'Rough']]],
  hill: ['Hills', [['flat', 'Flat'], ['rolling', 'Rolling'], ['hilly', 'Hilly'], ['steep', 'Steep']]],
  cars: ['Cars', [['none', 'None'], ['few', 'A few'], ['close', 'Too close']]],
  ppl: ['People', [['quiet', 'Quiet'], ['some', 'Some'], ['crowded', 'Crowded']]]
};
const SMALL = [['rock', 'Rocks or roots'], ['slip', 'Slippery'], ['loose', 'Loose gravel'], ['narrow', 'Narrow'], ['stops', 'Many stops'], ['lost', 'Hard to follow'], ['dogs', 'Loose dogs'], ['dark', 'Too dark'], ['unsafe', 'Felt unsafe'], ['closed', 'Closed or blocked'], ['nolot', 'Bad parking'], ['dull', 'Boring'], ['dist', 'Distance was off']], NICE = [['pretty', 'Beautiful'], ['shade', 'Shady'], ['soft', 'Soft underfoot'], ['fast', 'Good for speed'], ['lot', 'Easy parking'], ['safe', 'Felt safe'], ['lit', 'Well lit']];
const BADROW = { foot: ['rough'], hill: ['hilly', 'steep'], cars: ['close'], ppl: ['crowded'], surf: ['grass'] }, ROWSAY = { cars: { none: 'no cars', few: 'a few cars', close: 'cars too close' }, ppl: { some: 'some people' }, foot: { smooth: 'smooth footing', rough: 'rough footing' }, wet: { dry: 'dry ground' } };
const LIKED2 = (up, n, all) => n ? [`${n > 1 && !all ? 'Most of ' : ''}${n} runner${n > 1 ? 's' : ''} ${up > 0 ? 'liked this' : up < 0 ? 'didn’t like this' : 'said OK'}`, up > 0 ? 'ok' : up < 0 ? 'bad' : 'dim'] : up > 0 ? [LIKED, 'ok'] : up < 0 ? [NOPE, 'bad'] : ['You said OK', 'dim'];
const WHYNAME = Object.fromEntries([...SMALL, ...NICE]);
const allOf = z => ({ ...(z.was || {}), ...(z.say || {}) }), whyOf = z => [...new Set([...(z.why || []), ...(z.was?.why || []).filter(k => !z.off?.includes(k))])];
// What was said, in words: what the runner set or changed, and mud either way.
function whySay(z) { const a = Object.entries(z.say || {}).flatMap(([k, v]) => [v].flat().map(q => ROWSAY[k]?.[q] || q)), all = allOf(z); if (z.up < 0 && all.wet === 'muddy' && !z.say?.wet) a.unshift('muddy'); const w = [...a, ...(z.why || []).map(k => WHYNAME[k]?.toLowerCase())].filter(Boolean).join(', '); return w && cap(w); }
const tKey = n => siteKey(n || '').trim(), tNear = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos(a[0] * Math.PI / 180)) * 111.1;
let saidV = '', saidL = [], tfbV = 0;
function said() { if (!FEEDBACK) return []; // newest first: { up, why, t, ks: names it holds for, at: [lat, lon] }
  const v = runsV + '|' + tfbV; if (saidV !== v) { saidV = v; saidL = [...runsAll().filter(([, q]) => q.ks?.length && q.pts?.length).map(([, q]) => ({ ...q, at: q.pts[0] })), ...Object.values(saved.tfb || {})].sort((a, b) => b.t - a.t); } return saidL;
}
// A name like "Blue Trail" is used in many parks, so it only counts close by.
const saidOf = (names, at) => { const K = names.filter(Boolean).map(tKey); return said().find(z => z.ks.some(k => K.includes(k) && nearBy(k, z.at, at))) || crowd(K, at); }, nearBy = (k, a, b) => tNear(a, b) < (COLOR1.test(k) ? 3 : 30), COLOR1 = /^(red|blue|yellow|white|green|orange|purple|pink|black|brown|loop|main|nature|river|lake|connector)( (trail|path|loop))?$/;
// How far an opinion moves a trail: 0 is no change, and .5 is about 27 match points. Mud and slipping count only while the ground is wet.
// One marked bad only for mud is left alone on a dry day; one marked bad for no clear reason just ranks lower.
function saidCost(z, wet) { return z?.crowd ? cost1(z, wet) * (z.crowd > 1 ? .8 : .5) : cost1(z, wet); } // one stranger's word counts half
function cost1(z, wet) {
  if (!z || !z.up) return 0; if (z.up > 0) return -.05; const y = z.say || {}, hard = Object.entries(BADROW).filter(([k, L]) => [y[k]].flat().some(v => L.includes(v))).length + (z.why || []).filter(k => k !== 'slip' && !NICE.some(n => n[0] === k)).length, mud = saidMud(z) === 1;
  const dry = z.why?.some(k => k === 'closed' || k === 'unsafe') ? .5 : hard ? Math.min(.4, .2 + .06 * hard) : y.wet === 'muddy' || z.why?.includes('slip') ? 0 : .25; return Math.max(dry, wet && mud ? .45 : 0);
}
const mudOnly = z => z.up < 0 && saidMud(z) === 1 && !saidCost(z, '');
const saidMud = z => { if (!z) return null; const a = allOf(z); return a.wet === 'muddy' || whyOf(z).includes('slip') ? 1 : z.say?.wet === 'dry' && z.was?.wet !== 'dry' && z.was?.wet ? 0 : null; }; // 1 it gets muddy, 0 it stayed dry when mud was expected, null no word
// The trail as the runner found it: a corrected surface, footing or hills replaces what the map says.
let seenV = '', seenM = new WeakMap();
function seen(t) {
  if (!said().length && !crowdN) return t; const v = saidV + '|' + crowdV; if (seenV !== v) { seenV = v; seenM = new WeakMap(); } let o = seenM.get(t); if (o) return o; o = t; const z = trailSaid(t), y = z?.crowd === 1 ? null : z?.say;
  if (y && (y.surf?.length || y.foot || y.hill)) o = { ...t, ...(y.surf?.length ? { s: y.surf.map(k => k === 'gravel' ? 'packed gravel' : k), q: 0, u: 0 } : {}), ...(y.foot ? { hard: { smooth: 0, uneven: .25, rough: .6 }[y.foot] } : {}), ...(y.hill ? { ft: { flat: 15, rolling: 45, hilly: 110, steep: 210 }[y.hill] } : {}) }; seenM.set(t, o); return o;
}
const saidLine = z => { if (!z || z.crowd) return ''; // what other runners said has its own line, crowdLine
  const [t, c] = LIKED2(z.up, z.crowd, z.all), w = whySay(z); return `<p class="ranl${z.crowd ? ' crw' : ''}"><span class="${c}">${z.up ? thumb(z.up, 18) : ''} ${t}${z.crowd ? '' : ', ' + runDay(z.t)}</span>${w ? `<span class="dim">${w}</span>` : ''}</p>`; };

// ---- trails in the list. How much of it turns to mud: grass, dirt, and anything the map doesn't describe.
const trailSaid = t => saidOf([t.n, t.osm, t.within], [t.la, t.lo]), trailWet = t => wetAt(t.la, t.lo);
function softOf(t) { t = seen(t); const m = saidMud(trailSaid(t)); if (m != null) return m; if (OFTENWET.test(t.n)) return 1; const s = t.s || [], firm = k => k === 'paved' || k === 'packed gravel'; return !s.length ? 1 : firm(s[0]) ? s.length > 1 && !firm(s[1]) ? .3 : 0 : s.length > 1 && firm(s[1]) ? .7 : 1; }
const OFTENWET = /croton aqueduct/i; // packed dirt that counts as good footing when it's dry
const trailMud = t => { const w = trailWet(t), s = w && softOf(t); return s ? { all: s > .5, say: `${s > .5 ? 'Likely muddy' : 'Muddy in places'}, ${w}` } : null; };
const mudChip = t => { const m = trailMud(t), sn = snowAt(t.la, t.lo); return (sn ? `<span class="mud">${esc(sn)}</span>` : '') + (m ? `<span class="mud">${DROP}${m.say}</span>` : ''); };
const DROP = '<svg class="bi drop" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/></svg>';
const wetHead = L => { const w = [...new Set(L.map(trailWet))]; return `Likely muddy today${w.length === 1 ? ', ' + w[0] : ''}`; };
const saidShort = z => { if (!z) return ''; const [t, c] = LIKED2(z.up, z.crowd, z.all), w = whySay(z).toLowerCase(); return `<span class="tf ${c}">${t}${w ? ': ' + w : ''}</span>`; };
// ---- routes
// The named paths that make up much of a route, with the share of it they cover. Many good paths ("Poet's Walk") aren't counted as trails by the engine, so this goes by name.
function pathsOf(r) {
  if (r.pathE === r.E) return r.paths; r.pathE = r.E; const E = G.edges, by = new Map(); let T = 0; for (const e of r.E) { T += E.l[e]; const n = E.k[e] === 0 && G.names[E.n[e]]; if (n) by.set(n, (by.get(n) || 0) + E.l[e]); }
  const L = [...by].filter(z => z[1] > .25 * T).sort((a, b) => b[1] - a[1]); if (r.trail > .3 && r.trailName && !by.has(r.trailName)) L.push([r.trailName, r.trail * T]); return r.paths = { names: L.map(z => z[0]), share: Math.min(1, L.reduce((a, z) => a + z[1], 0) / (T || 1)) };
}
const routeNames = r => [...pathsOf(r).names, r.trailOf].filter(Boolean);
const routeSaid = r => G && (said().length || crowdN) ? saidOf(routeNames(r), ll(...r.P[Math.floor(r.P.length / 2)])) : null;
function routeMud(r) { // metres of the route that are likely muddy
  if (!wetOf(r)) return 0; const T = r.cum.at(-1), share = pathsOf(r).share, m = saidMud(routeSaid(r)), soft = und(r, 3) + und(r, 6); return m === 1 || OFTENWET.test(r.trailName || '') ? Math.max(soft, share * T) : m === 0 ? Math.max(0, soft - share * T) : soft;
}
const snowOf = r => { wetOf(r); return snowAt(...routeMid(r)); }, snowDeep = r => /^Snow/.test(snowOf(r));
// Streets get ploughed and paths mostly don't, so snow counts against a route by how much of it is path or trail.
const snowSay = r => { const t = snowOf(r); return !t ? '' : snowDeep(r) ? `${t}${r.trail > .15 ? '. Paths and trails are probably not cleared' : ''}` : t; }, snowCost = r => snowDeep(r) ? .1 + .5 * (r.trail || 0) : snowOf(r) ? .12 : 0;
const mudSay = r => { const T = r.cum.at(-1), l = routeMud(r); return l < Math.max(150, .08 * T) ? '' : `Likely muddy${l / T > .7 ? '' : ` for ${mi(l)}`}, ${wetOf(r)}`; };
// The engine already steers off soft ground in the wet. This adds what only the app knows: your word on a trail, and trails that count as firm but aren't.
function groundCost(r) { const z = routeSaid(r), w = wetOf(r), c = saidCost(z, w), hid = w && OFTENWET.test(r.trailName || '') && saidMud(z) !== 0 ? .35 * r.trail : 0; return (c > 0 ? c * Math.min(1, pathsOf(r).share * 1.3) : c) + (c > .4 ? 0 : hid) + snowCost(r) + (routeAvoided(r) ? .8 : 0); }

// ---- what the app thinks a trail or route is like, to fill the sheet in before the runner sees it. Rows it can't judge stay empty.
const guessWet = (w, soft, p) => w ? soft > .5 ? 'muddy' : soft ? 'damp' : 'dry' : rain[rainCell(...p)] ? 'dry' : '';
function trailGuess(t) {
  const s = t.s || [], w = trailWet(t), grass = s[0] === 'grass', wet = guessWet(w, softOf(t), [t.la, t.lo]);
  return tidyRows({ surf: s.map(k => k === 'packed gravel' ? 'gravel' : k).filter(k => k !== 'unpaved'), wet, foot: t.hard > .5 ? 'rough' : t.hard > .1 || grass ? 'uneven' : s.length && s[0] !== 'unpaved' ? 'smooth' : '', hill: hilly(t), cars: 'none', why: [t.hard > .1 && 'rock', wet === 'muddy' && (grass || t.ft >= 60) && 'slip'].filter(Boolean) });
}
function routeGuess(r) {
  const T = r.cum.at(-1), K = pathsOf(r).names.map(tKey), at0 = ll(...r.P[0]), q = SITES.find(z => z.s && K.some(k => k === z.k || trailKey(r.trailOf || '') === trailKey(z.n || '')) && Math.hypot(z.at[0] - at0[0], z.at[1] - at0[1]) < .25), sh = [['paved', und(r, 0) + und(r, 1) + und(r, 4) + und(r, 5)], ['gravel', und(r, 2)], ['dirt', und(r, 3)]].filter(z => z[1] > .15 * T).sort((a, b) => b[1] - a[1]).map(z => z[0]);
  const surf = q ? q.s.map(k => k === 'packed gravel' ? 'gravel' : k) : sh, up = r.climb / r.miles, l = routeMud(r) / T, wet = guessWet(wetOf(r), l, routeMid(r)), street = 1 - r.off, soft = und(r, 3) > .4 * T;
  return tidyRows({ surf, wet, foot: soft ? 'uneven' : und(r, 6) > .3 * T ? '' : 'smooth', hill: hilly({ ft: up }), cars: street < .05 ? 'none' : und(r, 4) > .15 * T || r.busy > .3 ? 'close' : 'few', ppl: crowdLen(r) > .2 * T ? 'some' : '', why: [wet === 'muddy' && up >= 60 && 'slip', (r.lights + r.crossings) / r.miles > 3 && 'stops'].filter(Boolean) });
}
const tidyRows = g => Object.fromEntries(Object.entries(g).filter(([, v]) => v?.length));

// ---- one sheet for "How was it?": the app's guesses are outlined, so only what's wrong needs a tap. Every tap is saved at once.
// fb: { name, up, say, was, why, off, set(x), spot() opens the map to mark a stretch, gone() }
// Short sheet: Bad, OK or Great, then a few chips that fit the answer and the place. The full sheet is behind "More detail".
// A chip is a small thing (why) or one value of a row (k, v); on: shown only where it can apply.
const GOODQ = [{ t: 'Beautiful', why: 'pretty' }, { t: 'Dry and firm', k: 'wet', v: 'dry', on: 'soft' }, { t: 'Quiet', k: 'ppl', v: 'quiet' }, { t: 'No cars', k: 'cars', v: 'none' }, { t: 'Felt safe', why: 'safe' }, { t: 'Smooth footing', k: 'foot', v: 'smooth' }, { t: 'Shady', why: 'shade' }, { t: 'Well lit', why: 'lit' }, { t: 'Good for speed', why: 'fast' }, { t: 'Soft underfoot', why: 'soft', on: 'soft' }, { t: 'Easy parking', why: 'lot', on: 'lot' }];
const BADQ = [{ t: 'Muddy', k: 'wet', v: 'muddy', on: 'soft' }, { t: 'Slippery', why: 'slip' }, { t: 'Rocks or roots', why: 'rock', on: 'soft' }, { t: 'Cars too close', k: 'cars', v: 'close', on: 'street' }, { t: 'Felt unsafe', why: 'unsafe' }, { t: 'Many stops', why: 'stops', on: 'street' }, { t: 'Crowded', k: 'ppl', v: 'crowded' }, { t: 'Hard to follow', why: 'lost' }, { t: 'Distance was off', why: 'dist' }, { t: 'Too dark', why: 'dark' }, { t: 'Closed or blocked', why: 'closed' }, { t: 'Bad parking', why: 'nolot', on: 'lot' }, { t: 'Boring', why: 'dull' }];
const quick = up => up == null ? [] : (up > 0 ? GOODQ : BADQ).filter(c => !c.on || fb[c.on]).slice(0, 8), qOn = c => c.why ? fb.why.includes(c.why) : fb.say[c.k] === c.v;
let fb = null; const fbOpen = f => { const w = f.was || {}; fb = { up: null, say: {}, was: {}, why: [], off: [], soft: !w.surf || w.surf.some(k => k !== 'paved'), street: w.cars !== 'none', ...f }; if (fb.up != null) fb.t0 = Date.now(); askEl.scrollTop = 0; fbShow(); };
const segRow = (k, n, L, on, mine) => `<div class="fr" role="group" aria-label="${n}"><span>${n}</span><div class="seg">${L.map(([v, t]) => `<button data-fk="${k}" data-fv="${v}" aria-pressed="${on.includes(v)}"${on.includes(v) && !mine ? ' class="gs"' : ''}>${t}</button>`).join('')}</div></div>`;
const UPS = [[-1, 'Bad'], [0, 'OK'], [1, 'Great']];
function fbShow() {
  askEl.hidden = !fb; if (!fb) return askShow(); const y = askEl.scrollTop, any = Object.keys(fb.was).length, chip = ([k, t]) => { const g = fb.was.why?.includes(k) && !fb.off.includes(k), m = fb.why.includes(k); return `<button data-why="${k}" aria-pressed="${g || m}"${g && !m ? ' class="gs"' : ''}>${t}</button>`; };
  const shn = SHARE && fb.share ? '<p class="dim shn">Shared with other runners, without your name.</p>' : '';
  if (fb.full) askEl.innerHTML = `<b>How was ${esc(fb.name)}?</b>${segRow('up', 'Overall', UPS, [fb.up], 1)}
  ${any ? '<p class="gkey"><i></i>Outlined is the app’s guess. Filled is your answer. Tap only what’s wrong.</p>' : ''}${Object.entries(ROWS).map(([k, [n, L]]) => segRow(k, n, L, [fb.say[k] ?? fb.was[k] ?? []].flat(), fb.say[k] != null)).join('')}
  <p class="whyh">Problems</p><div class="chips whyc" role="group" aria-label="Problems">${SMALL.map(chip).join('')}</div><p class="whyh">Good things</p><div class="chips whyc" role="group" aria-label="Good things">${NICE.map(chip).join('')}</div>
  ${shn}<div class="row fbend">${fb.spot && fb.up < 0 ? '<button class="alt" data-fu="spot">Mark a spot</button>' : ''}<button class="go" data-fu="done">Done</button></div>`;
  else {
    const qc = c => `<button ${c.why ? `data-why="${c.why}"` : `data-fk="${c.k}" data-fv="${c.v}"`} aria-pressed="${qOn(c)}">${c.t}</button>`, box = L => `<div class="chips whyc fbq${Date.now() - fb.t0 < 80 ? ' fbnew' : ''}" role="group" aria-label="Why"${fb.h ? ` style="min-height:${fb.h}px"` : ''}>${L.map(qc).join('')}</div>`, picked = fb.up != null;
    askEl.innerHTML = `<b>How was ${esc(fb.name)}?</b><div class="row two fb3" role="group" aria-label="Overall">${UPS.map(([u, t]) => `<button class="alt" data-fk="up" data-fv="${u}" aria-pressed="${fb.up === u}">${t}</button>`).join('')}</div>
    ${picked ? `<p class="whyh">${fb.up > 0 ? 'What made it great?' : fb.up < 0 ? 'What was wrong?' : 'Anything off?'} You can skip this.</p>${box(quick(fb.up))}${fb.spot ? `<button class="txt fbsp" data-fu="spot"${fb.up < 0 ? '' : ' style="visibility:hidden" tabindex="-1" aria-hidden="true"'}>Mark the bad stretch on the map</button>` : ''}${shn}` : ''}
    <div class="row fbend"><button class="alt" data-fu="${picked ? 'more' : 'x'}">${picked ? 'More detail' : 'Not now'}</button><button class="go" data-fu="done"${picked ? '' : ' disabled'}>Done</button></div>`;
    if (picked && !fb.h) { const q = askEl.querySelector('.fbq'), now = q.innerHTML; fb.h = Math.max(...[-1, 0, 1].map(u => { q.innerHTML = quick(u).map(qc).join(''); return q.offsetHeight; })); q.innerHTML = now; q.style.minHeight = fb.h + 'px'; } // Bad, OK and Great take the same room, so nothing moves when the answer changes
  }
  askEl.scrollTop = y;
}
function fbTap(d) {
  if (d.fu === 'x') { fb = null; return fbShow(); } if (d.fu === 'spot') { const f = fb.spot; fb = null; fbShow(); return f(); }
  if (d.fu === 'done') { const f = fb; fb = null; fbShow(); f.gone?.(); return tip(fbNote(f)); }
  if (d.fu === 'more') { fb.full = 1; askEl.scrollTop = 0; return fbShow(); }
  if (d.fk !== 'up' && Date.now() - fb.t0 < 400) return; // the sheet has just grown: a second tap meant for Bad, OK or Great must not land on a chip
  if (d.why) { const k = d.why, g = fb.was.why?.includes(k), m = fb.why.includes(k); if (m) { fb.why = fb.why.filter(z => z !== k); if (g && fb.full) fb.off = [...new Set([...fb.off, k])]; } else if (g && fb.full) fb.off = whyFlip(fb.off, k); else { fb.why = [...fb.why, k]; fb.off = fb.off.filter(z => z !== k); } }
  else if (d.fk === 'up') {
    const was = fb.up, up = +d.fv; if (was == null) fb.t0 = Date.now();
    if (was != null && !fb.full && (was > 0) !== (up > 0)) { const keep = quick(up); for (const c of quick(was)) if (qOn(c) && !keep.includes(c)) { if (c.why) fb.why = fb.why.filter(z => z !== c.why); else { fb.say = { ...fb.say }; delete fb.say[c.k]; } } } // praise doesn't ride along with Bad
    fb.up = up;
  }
  else if (d.fk === 'surf') { fb.say = { ...fb.say, surf: whyFlip(fb.say.surf ?? fb.was.surf ?? [], d.fv) }; if (!fb.say.surf.length) delete fb.say.surf; }
  else if (d.fk) { const say = { ...fb.say }; if (say[d.fk] === d.fv) delete say[d.fk]; else say[d.fk] = d.fv; fb.say = say; }
  fb.touched = 1; fb.set({ up: fb.up ?? 0, say: fb.say, was: fb.was, why: fb.why, off: fb.off }); fbShow();
}
const whyFlip = (L = [], k) => L.includes(k) ? L.filter(z => z !== k) : [...L, k];
const fbNote = f => `Thanks, got it. This helps the app pick better runs${SHARE && f.share ? ' for everyone' : ''}.`;
// What a verdict on a whole trail needs to be kept: its names and where it is.
const trailRec = t => ({ id: tKey(t.within ? t.within + ' ' + t.n : t.n).replace(/[^\w]+/g, '-'), n: t.n, ks: [...new Set([t.n, t.osm, ...(t.subs || []).map(q => q.n)].filter(Boolean).map(tKey))], at: [t.la, t.lo], run: t.more?.run ? t.more.run.run / MI : t.mi });
function fbTrail({ id, n, ks, at }, up, was, day = Date.now()) { // from a trail's own page, or when the app asks after a run; no route needed
  const q = saved.tfb?.[id], set = x => { store.put('tfb', id, { n, ks, at, t: day, ...x }); tfbV++; }; if (up != null) set({ up, say: {}, was, why: [], off: [] });
  fbOpen({ name: n, share: 1, lot: 1, was, ...(up != null ? { up, touched: 1 } : q ? { up: q.up, say: q.say, was: q.was, why: q.why, off: q.off } : {}), set, gone: () => { shareIt(saved.tfb[id]); render(); draw(); } });
}
function fbRoute(r) { const q = runNow(r), old = q && Date.now() - q.t < 1728e5 ? q : null; fbOpen({ name: r.name || label(r, sel), share: runNames(r).length, lot: !!r.spot, was: routeGuess(r), ...(old ? { up: old.up, say: old.say || {}, was: old.was || {}, why: old.why || [], off: old.off || [] } : {}), set: x => rate1(r, x), spot: () => { shareIt(runNow(r)); sec = 'ran'; render(); draw(); }, gone: () => { shareIt(runNow(r)); render(); draw(); } }); }
view.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return; if (d.w === 'tran' && tIt) return fbTrail(trailRec(tIt), null, trailGuess(tIt)); if (d.w === 'rran' && R()) return fbRoute(R());
  if (d.tfx) { const q = saved.tfb[d.tfx]; store.del('tfb', d.tfx); tfbV++; shareIt(q, 1); render(); tip('Deleted.', 'Undo', () => { store.put('tfb', d.tfx, q); tfbV++; shareIt(q); render(); tip(''); }); }
});
const tfbList = () => { const L = Object.entries(FEEDBACK && saved.tfb || {}).sort((a, b) => b[1].t - a[1].t); return L.length ? det('tfb', `Trails you rated (${L.length})`, `<ul class="list">${L.map(([id, q]) => `<li><span class="${LIKED2(q.up)[1]}">${q.up ? thumb(q.up, 18) : ''}</span> <b>${esc(q.n)}</b>, ${runDay(q.t)}${whySay(q) ? '<br>' + whySay(q) : ''}<br><button class="txt" data-tfx="${esc(id)}">${bi('bin')}Delete</button></li>`).join('')}</ul>`) : ''; };

// ---- "Avoid this" on a trail. The one piece of the runner's own word that is kept: a trail marked here goes to the end of the Trails list
// and routes that use it rank lower and say so. Kept on this phone. A stretch of a route is avoided from the map (tap the line, Avoid this).
let tAvoid = LS.get('tavoid', {});
const tAvoidKey = t => tKey(t.osm || t.n || ''), tAvoided = t => !!tAvoid[tAvoidKey(t)], routeAvoided = r => typeof G !== 'undefined' && G && r?.E ? routeNames(r).find(n => tAvoid[tKey(n)]) || '' : '';
view.addEventListener('click', e => {
  if (e.target.closest('button')?.dataset.w !== 'tavoid' || !tIt) return; const k = tAvoidKey(tIt), on = !tAvoid[k]; if (on) tAvoid[k] = Date.now(); else delete tAvoid[k]; LS.set('tavoid', tAvoid); render();
  tip(on ? 'Avoiding this trail. It goes last in Trails, and routes on it rank lower.' : 'No longer avoiding this trail.', 'Undo', () => { if (on) delete tAvoid[k]; else tAvoid[k] = Date.now(); LS.set('tavoid', tAvoid); tip(''); render(); });
});
// ---- trail feedback shared with everyone who uses the app. What leaves the phone: the trail's name, its place to about half a mile, and the words tapped.
// Never the run, where it started, the note, or a name. Ratings of streets have no trail name, so they stay on the phone.
const SHARE = '', crowdOf = LS.get('crowd', {}); let crowdV = 0, crowdN = 0; // { "41,-74": { t, L: [{ at, day, ks, up, say, was, why, off }] } }
const crowdAll = () => Object.values(crowdOf).flatMap(c => c.L); crowdN = SHARE ? crowdAll().length : 0;
// Squares of one degree within half a degree of a place, so a trail over the line is still found.
const crowdCells = (la, lo) => [...new Set([-.4, .4].flatMap(a => [-.4, .4].map(b => Math.floor(la + a) + ',' + Math.floor(lo + b))))];
async function crowdGet(la, lo) {
  if (!SHARE) return; const now = Date.now(), W = crowdCells(la, lo).filter(k => !(now - crowdOf[k]?.t < 36e5)); if (!W.length) return;
  await Promise.all(W.map(async k => { try { const a = await fetch(`${SHARE}/near?c=${k}`, { signal: AbortSignal.timeout(8000) }); if (a.ok) crowdOf[k] = { t: now, L: await a.json() }; } catch { } }));
  crowdV++; crowdN = crowdAll().length; const K = Object.entries(crowdOf).sort((a, b) => b[1].t - a[1].t); for (const [k] of K.slice(8)) delete crowdOf[k]; LS.set('crowd', crowdOf); return true;
}
const crowdSoon = (la, lo) => Promise.race([crowdGet(la, lo), new Promise(ok => setTimeout(ok, 1500))]); // never holds up a search
// What other runners said about a trail, boiled down to one opinion. A row counts when most of them say it; with several runners, at least two must.
const crowdMemo = new Map(); let crowdMemoV = -1;
function crowd(K, at) {
  if (!SHARE || !crowdN || !K.length) return null; if (crowdMemoV !== crowdV) { crowdMemoV = crowdV; crowdMemo.clear(); } const id = K.join('|') + at.map(v => v.toFixed(2)); if (crowdMemo.has(id)) return crowdMemo.get(id);
  const L = crowdAll().filter(z => z.ks.some(k => K.includes(k) && nearBy(k, z.at, at))), n = L.length; let o = null;
  if (n) {
    const need = n === 1 ? 1 : Math.max(2, n / 2), most = f => { const c = {}; for (const z of L) for (const v of f(z)) c[v] = (c[v] || 0) + 1; return Object.entries(c).filter(e => e[1] >= need).sort((a, b) => b[1] - a[1]).map(e => e[0]); }, avg = L.reduce((a, z) => a + z.up, 0) / n, say = {}, was = {};
    for (const k of ['foot', 'hill', 'cars', 'ppl']) { const v = most(z => z.say[k] ? [z.say[k]] : [])[0]; if (v) say[k] = v; } const s = most(z => z.say.surf || []); if (s.length) say.surf = s;
    const M = L.map(saidMud), y = M.filter(v => v === 1).length, d = M.filter(v => v === 0).length; if (y && y >= d) say.wet = 'muddy'; else if (d > 1) { say.wet = 'dry'; was.wet = 'muddy'; }
    o = { L, crowd: n, all: new Set(L.map(z => z.up)).size === 1, up: avg > .33 ? 1 : avg < -.33 ? -1 : 0, say, was, why: most(z => z.why).filter(k => k !== 'slip' || say.wet !== 'dry'), t: Math.max(...L.map(z => z.day)) * 864e5 + 432e5 };
  }
  crowdMemo.set(id, o); return o;
}
// ---- sending. One voice per trail per phone: saying it again replaces it. Kept in a queue until it gets through.
const shareId = ks => { const k = [...ks].sort()[0], m = LS.get('shareids', {}); if (!m[k]) { m[k] = Array.from(crypto.getRandomValues(new Uint8Array(12)), v => v.toString(16).padStart(2, '0')).join(''); LS.set('shareids', m); } return m[k]; };
function runSpot(r) { // a point on the named trail itself, never where the run started
  const N = new Set(pathsOf(r).names), I = r.E.map((e, i) => N.has(G.names[G.edges.n[e]]) ? i : -1).filter(i => i >= 0); if (!I.length) return null; return ll(...r.P[r.at[I[I.length >> 1]]]).map(v => Math.round(v * 100) / 100);
}
function shareIt(q, gone) {
  if (!SHARE || !q?.ks?.length) return; const at = q.tat || (q.pts ? null : q.at); if (!at) return; const id = shareId(q.ks), Q = LS.get('shareq', {});
  Q[id] = gone ? { id, gone: 1 } : { id, ks: q.ks, la: Math.round(at[0] * 100) / 100, lo: Math.round(at[1] * 100) / 100, up: q.up, say: q.say || {}, was: q.was || {}, why: q.why || [], off: q.off || [] }; LS.set('shareq', Q); shareSend();
}
let sending = false;
async function shareSend() {
  if (!SHARE || sending) return; sending = true;
  try {
    for (let n = 0; n < 20; n++) {
      const [id, z] = Object.entries(LS.get('shareq', {}))[0] || []; if (!id) break; const a = await fetch(SHARE + '/say', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(z), signal: AbortSignal.timeout(8000) });
      if (!a.ok && a.status !== 400) break; const Q = LS.get('shareq', {}); if (JSON.stringify(Q[id]) === JSON.stringify(z)) { delete Q[id]; LS.set('shareq', Q); } // changed meanwhile: send again
    }
  } catch { } sending = false;
}
if (SHARE) { addEventListener('online', shareSend); setTimeout(shareSend, 3000); }
// ---- website only: saved routes keep their line as places on the earth, so they open on any phone. The street numbers
// in `E` only fit the map they came from; on another map the line is traced onto its streets (match.js).
const enc5 = L => { let o = '', a = 0, b = 0; const put = v => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { o += String.fromCharCode((32 | v & 31) + 63); v >>= 5; } o += String.fromCharCode(v + 63); }; for (const p of L) { const y = Math.round(p[0] * 1e5), x = Math.round(p[1] * 1e5); put(y - a); put(x - b); a = y; b = x; } return o; };
function dec5(s) { const o = []; let i = 0, a = 0, b = 0; const get = () => { let r = 0, k = 0, c; do { c = s.charCodeAt(i++) - 63; if (!(c >= 0) || k > 30) throw new Error('line'); r |= (c & 31) << k; k += 5; } while (c >= 32); return r & 1 ? ~(r >> 1) : r >> 1; }; while (i < s.length) { a += get(); b += get(); o.push([a / 1e5, b / 1e5]); } return o; }
const lineOf = r => enc5(r.P.map(p => ll(...p))), lineSave = r => ({ line: lineOf(r), town: townIn(M, ...r.P[0], REG[S.region].n), tk: 1 });
// The town a saved route says it is in: the nearest city or town on its map, not the map's own name (the Kingston map reaches New Paltz and Rhinebeck).
function townIn(m, x, y, fb) { const T = m.towns || [], near = k => T.filter(t => t[3] < k).map(t => [Math.hypot(t[1] - x, t[2] - y), t[0]]).sort((a, b) => a[0] - b[0])[0], big = T.filter(t => t[3] < 2); return big.length === 1 && big[0][3] === 0 ? big[0][0] : (near(3) || [0, fb])[1]; } // a map of one city says the city; elsewhere the nearest town or village
// The line of a saved route from its street numbers, or null when they don't fit this map.
function chainOf(g, m, E, s) {
  const n = g.nodes, e = g.edges, o = [], put = (x, y) => o.push([y / m.origin[3] + m.origin[1], x / m.origin[2] + m.origin[0]]); let v = s; if (!E?.length || n.x[s] == null) return null; put(n.x[s] / 2, n.y[s] / 2);
  for (const i of E) { if (e.a[i] !== v && e.b[i] !== v) return null; const fwd = e.a[i] === v, P = []; let x = n.x[e.a[i]] / 2, y = n.y[e.a[i]] / 2; for (let j = 0, q = e.g[i] || []; j < q.length; j += 2) P.push([x += q[j] / 2, y += q[j + 1] / 2]); if (!fwd) P.reverse(); v = fwd ? e.b[i] : e.a[i]; P.push([n.x[v] / 2, n.y[v] / 2]); P.forEach(p => put(...p)); }
  return o;
}
// Routes and places saved before this had no line or position. Add them while the map they fit is at hand.
function lineFill(id, g = G, m = M) {
  for (const [k, r] of Object.entries(saved.routes)) if ((r.region || 'brooklyn') === id && (!r.line || !r.tk)) { try { const L = r.line ? dec5(r.line) : chainOf(g, m, JSON.parse(r.E), r.s); if (L) store.put('routes', k, { ...r, line: r.line || enc5(L), town: townIn(m, (L[0][1] - m.origin[0]) * m.origin[2], (L[0][0] - m.origin[1]) * m.origin[3], REG[id].n), tk: 1 }); } catch {} }
  for (const [k, p] of Object.entries(saved.places)) if ((p.la == null || !p.town) && p.region === id) store.put('places', k, { ...p, la: p.y / m.origin[3] + m.origin[1], lo: p.x / m.origin[2] + m.origin[0], town: townIn(m, p.x, p.y, REG[id].n) });
}
async function lineAll() { const ids = new Set([...Object.values(saved.routes).filter(r => !r.line).map(r => r.region || 'brooklyn'), ...Object.values(saved.places).filter(p => p.la == null).map(p => p.region)]); for (const id of ids) { const r = REG[id]; if (!r) continue; try { lineFill(id, ...(have[id] || (r.dyn ? await getMap(id) : await Promise.all([r.g, r.m].map(f => fetch(f).then(q => q.json())))))); } catch {} } }
const gapTo = (P, x, y) => { let b = 1e9; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], dx = P[i][0] - ax, dy = P[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); b = Math.min(b, Math.hypot(x - ax - t * dx, y - ay - t * dy)); } return b; };
// The share of line A that lies more than 30 m from line B.
const strayed = (A, B) => { let off = 0, all = 0; for (let i = 1; i < A.length; i++) { const l = Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1]); all += l; if (gapTo(B, (A[i][0] + A[i - 1][0]) / 2, (A[i][1] + A[i - 1][1]) / 2) > 30) off += l; } return off / (all || 1); };
const away = (r, X) => Math.max(strayed(X, r.P), strayed(r.P, X));
// A map on this phone that holds the whole line, or a new one.
async function mapForLine(L, name, skip) {
  const [la, lo] = L[0], k = 111132, wide = c => Math.max(...L.map(p => Math.max(Math.abs(p[0] - c[0]) * k, Math.abs(p[1] - c[1]) * k * Math.cos(c[0] * Math.PI / 180))));
  for (const [id, b] of Object.entries(BUILT)) if (id !== skip && L.every(p => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3])) try { const r = REG[id]; have[id] ||= await Promise.all([r.g, r.m].map(f => fetch(f).then(q => { if (!q.ok) throw 0; return q.json(); }))); if (covers(...have[id], la, lo)) return id; } catch {}
  const got = maps.filter(m => m.id !== skip && wide(m.at) + 100 <= m.half).sort((a, b) => b.t - a.t)[0]; return got ? got.id : makeMap(la, lo, name, wide(roundAt(la, lo)) + 600);
}
// A saved record ({ E, s, line, region, laps }) as a described route on the map that is loaded now, or null when it doesn't fit.
async function fitRoute(q) {
  const X = q.line ? dec5(q.line).map(p => toXY(...p)) : null; let E = null, r = null;
  if ((q.region || 'brooklyn') === S.region) { try { E = JSON.parse(q.E); } catch {} if (E && chainOf(G, M, E, q.s)) r = await ask('describe', { E, s: q.s, laps: q.laps, cir: q.laps > 1, o: { ...prefs(), cut: q.cut || 0 } }); if (r && (!X || away(r, X) <= .03)) return r; }
  if (!X) return null; r = await ask('match', { P: X, laps: q.laps, cir: q.laps > 1, o: prefs() }); if (!r) return null; const gap = away(r, X); return gap > (BUILT[S.region] ? .12 : .25) ? null : Object.assign(r, { traced: true, gap });
}
async function openRoute(q, id) {
  const tok = ++going; placeWait();
  try {
    const own = q.region || !q.line ? q.region || 'brooklyn' : null, L = q.line ? dec5(q.line) : null; let r = null, skip = null;
    if (REG[own]) { if (own !== S.region) await load(own); r = await fitRoute(q); if (!r) skip = own; }
    for (let n = 0; !r && L && n < 2; n++) {
      const to = await mapForLine(L, q.name, skip); if (tok !== going) return; const mine = to === S.region || !!S.per[to]?.start; if (to !== S.region) await load(to); r = await fitRoute(q); skip = to;
      if (r && !mine) { S.start = [...r.P[0]]; S.startName = 'the start of ' + q.name; keep(); }
    }
    if (tok !== going) return; if (!r) throw new Error('nofit');
    const { traced, gap } = r, z = { name: q.name, note: q.note, id, laps: q.laps, pick: q.pick, fin: q.fin && traced ? { ...q.fin, x: r.P.at(q.fin.rev ? 0 : -1)[0], y: r.P.at(q.fin.rev ? 0 : -1)[1] } : q.fin }; r = take(r, z); if (z.fin) r.fin = z.fin;
    if (q.wk) { const f = traced ? r.cum.at(-1) / cumul(L.map(p => toXY(...p))).at(-1) : 1; r.wk = { ...q.wk, d0: q.wk.d0 * f, d1: q.wk.d1 * f, way: q.wk.way * f, home: q.wk.home * f }; }
    if (traced && id) store.put('routes', id, { ...q, E: JSON.stringify(r.E), s: r.s, region: S.region, map: M.date, ...(z.fin ? { fin: z.fin } : {}), ...(r.wk ? { wk: r.wk } : {}) });
    routes = [r]; sel = 0; undo = []; lost = []; hint = []; searched = ''; opening = false; go('detail'); requestAnimationFrame(() => fit(R().P)); tip(gap > .03 ? 'The map here differs a little from where this was saved, so check the line.' : '');
  } catch (e) { if (tok !== going) return; const t = e.message === 'nofit' ? (q.line ? 'That route doesn’t fit the map here.' : 'That route needs the map it was saved on. Open it there once, then copy it over again.') : mapErr(e); render(); if (t) tip(t); }
  finally { placeDone(); }
}
// ---- a link that holds the route itself. The part after # never leaves the phone when the link is opened.
const thin = (P, t = 3) => { if (P.length < 3) return P; const keepP = new Uint8Array(P.length); keepP[0] = keepP[P.length - 1] = 1; const S2 = [[0, P.length - 1]]; while (S2.length) { const [a, b] = S2.pop(); let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = gapTo([P[a], P[b]], ...P[i]); if (d > m) { m = d; k = i; } } if (m > t) { keepP[k] = 1; S2.push([a, k], [k, b]); } } return P.filter((_, i) => keepP[i]); };
const linkOf = (line, name, laps) => { const L = dec5(line), k = 111132, kx = k * Math.cos(L[0][0] * Math.PI / 180), T = thin(L.map(p => [p[1] * kx, p[0] * k])).map(p => [p[1] / k, p[0] / kx]), b = new TextEncoder().encode(JSON.stringify([1, name.slice(0, 80), enc5(T), laps || 1])); return location.href.split('#')[0] + '#r=' + btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
function linkIn() {
  const m = /^#r=([\w-]{10,60000})$/.exec(location.hash); if (!m) return null; history.replaceState(history.state, '', location.href.split('#')[0]);
  try { const [v, name, line, laps] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))), L = dec5(String(line)); if (v !== 1 || L.length < 2 || L.length > 9000 || L.some(p => Math.abs(p[0]) > 85 || Math.abs(p[1]) > 180)) throw 0; return { name: String(name).slice(0, 80) || 'Shared route', line: String(line), laps: Math.max(1, Math.min(60, laps | 0)) }; } catch { setTimeout(() => tip('That route link is incomplete. Ask for it again.'), 500); return null; }
}
addEventListener('hashchange', () => { const q = G && linkIn(); if (q) openRoute(q); });
async function sendLink(line, name, laps) { const url = linkOf(line, name, laps); if (matchMedia('(pointer:coarse)').matches && navigator.share) { try { await navigator.share({ url }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(url); tip('Link copied. It opens this route on any device.'); } catch { tip('Couldn’t copy the link here.'); } }
view.addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (d?.w === 'rlink') { const r = R(); sendLink(lineOf(r), r.name || label(r, sel), r.laps); } if (d?.w === 'slink') { const q = saved.routes[d.id]; if (q?.line) sendLink(q.line, q.name, q.laps); else lineAll().then(() => { const z = saved.routes[d.id]; z?.line ? sendLink(z.line, z.name, z.laps) : tip('Open this route once first, then send it.'); }); } });
// ---- Send to COROS on an iPhone: a download, or the share list for phones set up to pass files on from there
const iPhone = /iPhone|iPad/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
const corosRow = () => iPhone ? `<label>Send to watch does this</label><div class="seg">${[['', 'Saves the file'], ['share', 'Opens the share sheet']].map(([k, t]) => `<button data-w="coros" data-v="${k}" aria-pressed="${LS.get('coros', '') === k}">${t}</button>`).join('')}</div>` : '';
// the watch-or-phone answer can be changed here later
const howRow = () => `<label>Main button on a route</label><div class="seg">${[['watch', 'Send to watch'], ['phone', 'Follow on phone']].map(([k, t]) => `<button data-w="howset" data-v="${k}" aria-pressed="${LS.get('how', '') === k}">${t}</button>`).join('')}</div>`;
view.addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (d?.w === 'howset') { LS.set('how', d.v); render(); } });
view.addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (d?.w === 'coros') { LS.set('coros', d.v); view.querySelectorAll('[data-w=coros]').forEach(b => b.setAttribute('aria-pressed', b === e.target.closest('button'))); } });
// ---- website only: the phone's back button goes back one screen, and reopening returns to the route you had open.
// `path` mirrors the browser's own history, one entry per screen. Every change of screen ends in placeSync, which adds an
// entry for a new screen, or steps back when the screen is one you came through. An entry is added at the tap, as a
// "wait" that becomes the results later, because Safari's back button skips entries that no tap made.
const PLACE_FOR = 12 * 36e5; // how long a route is remembered after you leave
let path = [], pathAt = 0, pathTok = uid(), pathMove = false, pathSelf = false, pathOwed = 0, pathLater = 0, waits = 0, waitCut = false, placeOld = null, placeT = 0;
const placeKey = () => waits > 0 && !waitCut || making || busy ? 'wait' : (opening && screen === 'plan' ? 'open' : screen + (screen === 'trail' ? '|' + (tIt ? trailId(tIt) : '') : screen !== 'detail' ? '' : edit ? '|edit' : pop ? '|pop' : sec ? '|' + sec : '')) + ($('#sv').hidden ? '' : '|photo');
const placeSnap = () => ({ screen, sec, sel, opening, routes, undo, lost, hint, searched, region: S.region, tIt, tPar });
const placeState = i => ({ tok: pathTok, i });
function placeWait() { waits++; placeSync(); }
function placeDone() { waits = Math.max(0, waits - 1); if (!waits) waitCut = false; placeSync(); }
// Entries for a reopened route are added at the first tap, for the same reason.
function placeOwed() { while (pathOwed) { history.pushState(placeState(path.length - pathOwed), ''); pathOwed--; } }
function placeSync() {
  if (!path.length || pathMove || pathSelf) return; clearTimeout(pathLater); const k = placeKey(), cur = path[pathAt], j = path.slice(0, pathAt).findLastIndex(p => p.k === k);
  if (k === cur.k) { cur.s = placeSnap(); return placeKeep(); }
  if (cur.k === 'wait' && j >= 0) { pathLater = setTimeout(() => { if (path[pathAt].k === 'wait' && placeKey() === k) placeJump(j); }, 300); return; } // it may be about to wait again
  if (cur.k !== 'wait' && j >= 0 && k !== 'wait') return placeJump(j);
  placeOwed(); if (cur.k === 'wait') { path[pathAt] = { k, s: placeSnap() }; path.length = pathAt + 1; history.replaceState(placeState(pathAt), ''); }
  else { path.length = pathAt + 1; path.push({ k, s: placeSnap() }); history.pushState(placeState(++pathAt), ''); }
  placeKeep();
}
function placeJump(j) { placeOwed(); const n = j - pathAt; pathAt = j; path[j] = { k: path[j].k, s: placeSnap() }; pathSelf = true; history.go(n); placeKeep(); }
addEventListener('popstate', async e => {
  if (!path.length) return; if (pathSelf) { pathSelf = false; return placeSync(); } clearTimeout(pathLater);
  if (path[pathAt].k === 'wait') { waitCut = waits > 0; going++; hintTok++; busy = false; trip.busy = ''; making?.stop(); tip(''); }
  const i = e.state?.tok === pathTok ? e.state.i : -1; if (!path[i]) { path = [{ k: 'open', s: { ...placeSnap(), screen: 'plan', opening: true } }]; pathAt = 0; history.replaceState(placeState(0), ''); } else pathAt = i;
  await placeShow(path[pathAt].s); placeSync();
});
async function placeShow(s) {
  pathMove = true; const was = screen, step = sec === 'work'; try {
    if (!$('#sv').hidden) { $('#sv').hidden = true; $('#sv').innerHTML = ''; } if (xsel) xcard(null); if (mode || edit) setMode(''); pop = null; edit = false;
    if (s.region !== S.region && REG[s.region]) await load(s.region);
    ({ screen, sel, opening, lost, hint, searched } = s); tIt = s.tIt || null; tPar = s.tPar || null; if (screen === 'trail' && !tIt) screen = 'trails'; if (screen === 'trails' && !tl.L) trailsFind().catch(() => {}); routes = s.routes; undo = s.undo; if ((screen === 'results' || screen === 'detail') && !R()) { screen = 'plan'; opening = !S.start; }
    sec = screen === 'detail' ? s.sec : ''; $('#sheet').classList.remove('min'); render(); if (sec === 'work') stepShow(); $('#sheet').scrollTop = 0; draw();
    if (was !== screen || step) requestAnimationFrame(() => { size(); if (screen === 'detail') fit(R().P); else if (screen === 'results') fitAll(); else if (screen === 'trail') trailFit(); else if (screen === 'trails') trailsFit(); });
  } finally { pathMove = false; }
}
// What is kept: the routes on show and the screens behind them. Only a list of routes or an open route counts as a place.
const PLACE_SKIP = new Set(['sx', 'cum', 'badge', 'gm', 'pts', 'parts', 'ran', 'ranE', 'ranV', 'waysNo']);
function placeKeep() { clearTimeout(placeT); placeT = setTimeout(placeWrite, 400); }
function placeWrite() {
  clearTimeout(placeT); placeT = 0; if (!path.length) return; const c = path[pathAt]; if (c.k === 'wait') return;
  if ((screen !== 'results' && screen !== 'detail') || !R()) { try { localStorage.removeItem('gl:place'); } catch {} return; }
  const light = path.slice(0, pathAt + 1).map(({ k, s }) => ({ k, s: { screen: s.screen, sec: s.sec, sel: s.sel, opening: s.opening, own: s.routes === routes } }));
  try { localStorage.setItem('gl:place', JSON.stringify({ t: Date.now(), v: myCode, tok: pathTok, region: S.region, n: G.edges.a.length, sel, routes, lost, searched, hint: hint || [], path: light }, (k, v) => PLACE_SKIP.has(k) ? undefined : v)); } catch {}
}
addEventListener('pagehide', placeWrite); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') placeWrite(); });
// Called once, when the first map is ready. True when it put a route back on the screen.
function placeBack() {
  if (path.length) return false; history.scrollRestoration = 'manual'; const p = placeOld; placeOld = null; placeStale = false;
  const fresh = () => { path = [{ k: 'open', s: placeSnap() }]; pathAt = 0; history.replaceState(placeState(0), ''); return false; };
  if (!p || p.region !== S.region || p.n !== G.edges.a.length || !(Date.now() - p.t < PLACE_FOR)) return fresh();
  try {
    routes = p.routes; placeStale = p.v !== myCode; for (const r of routes) { r.cum = cumul(r.P); if (!r.ways?.L) r.ways = undefined; } lost = p.lost; searched = p.searched; hint = p.hint; undo = []; sel = p.sel; const last = p.path.at(-1), same = history.state?.tok === p.tok && history.state.i < p.path.length;
    // Same tab reloaded: its history is still there, so entries keep their numbers. Otherwise the way back is laid again.
    const L = p.path.map(({ k, s }) => ({ k: k.replace(/\|(photo|pop|edit)/g, ''), s: { ...placeSnap(), ...s, ...(s.own || !/^(results|detail)$/.test(s.screen) ? {} : { screen: 'plan', opening: true }) } })).filter((z, i, a) => same || !i || z.k !== 'wait' && z.k !== a[i - 1].k);
    path = L; pathAt = L.length - 1; if (same) { pathTok = p.tok; const d = pathAt - history.state.i; if (d > 0) { path.splice(history.state.i, d); pathAt = history.state.i; } } else { history.replaceState(placeState(0), ''); pathOwed = pathAt; }
    screen = last.s.screen; opening = false; sec = screen === 'detail' && SECS[last.s.sec] ? last.s.sec : ''; render(); if (sec === 'work') stepShow(); requestAnimationFrame(() => { size(); fit(screen === 'detail' ? R().P : routes.flatMap(q => q.P)); }); return true;
  } catch { placeStale = false; path = []; routes = []; sel = -1; sec = ''; screen = 'plan'; opening = true; pathOwed = 0; return fresh(); }
}
// Routes that an older copy of the app planned are planned again once the map is ready, and the one on screen is found among the new ones.
// A route that is saved, named, edited, or made for a workout is left as it is.
let placeStale = false;
async function placeFresh() {
  if (!placeStale || busy) return; placeStale = false; const r = R(), on = screen; if (!r || on !== 'results' && on !== 'detail' || r.id || r.name || r.note || r.wk || !(r.want || r.pick) || !!r.fin !== oneWay()) return;
  const keepR = { routes, sel, lost, searched, hint }, miles = S.miles, i = r.ways?.i || 0, car = i ? r.ways.L[0] : r, was = sec; if (car.want) S.miles = car.want; sec = ''; let ok = false;
  try { await findLoops(); ok = screen === 'results' && routes.length > 0; } catch { } S.miles = miles; keep();
  if (!ok) { busy = false; ({ routes, sel, lost, searched, hint } = keepR); msg = ''; go(on); sec = was; render(); requestAnimationFrame(() => fit(on === 'detail' ? R().P : routes.flatMap(q => q.P))); return tip('This route was planned by an older version of the app. Find routes again for a fresh one.'); }
  if (car.mins && car.spot) for (const q of routes) if (!q.mins && hyp2(...q.P[0], ...car.P[0]) < 250) Object.assign(q, { mins: car.mins, spot: car.spot, spotSoft: car.spotSoft, spotInfo: car.spotInfo, from: car.from, fromN: car.fromN, ways: undefined }); // planned from the lot: still a drive
  const same = q => (trailKey(q.trailOf || q.trailName) === trailKey(car.trailOf || car.trailName) ? 2 : 0) + (!q.mins === !car.mins ? 1 : 0) + (q.pick === car.pick ? .5 : 0) + (hyp2(...q.P[0], ...car.P[0]) < 250 ? 1 : 0) - Math.abs(q.miles - car.miles) / 10, L = routes.map((q, j) => [same(q), j]).sort((a, b) => b[0] - a[0]);
  if (on === 'detail' && L[0][0] >= 2.5) { sel = L[0][1]; go('detail'); if (i) { await waysAsk(); const w = R().ways; if (w?.L) wayTo(Math.min(i, w.L.length - 1)); } requestAnimationFrame(() => fit(R().P)); }
  tip('The app was updated, so this was planned again.');
}
function mapReady(id) { if (id !== S.region) return; placeFresh(); waysAsk(); }
// The route screen's own Back: to the list it came from.
function placeFrom(r) { const L = path.slice(0, pathAt + 1).map(p => p.k), a = L.lastIndexOf('saved'), b = L.lastIndexOf('results'); return a > b || b < 0 && r.id ? 'saved' : b >= 0 ? 'results' : 'plan'; }
addEventListener('click', placeOwed, true);
new MutationObserver(placeSync).observe(view, { childList: true }); new MutationObserver(placeSync).observe($('#sv'), { attributes: true, attributeFilter: ['hidden'] });
// ---- website only: how close a route is to what was asked, routes that were left out and can still be opened, and the bar shown while a route is edited.
// A route keeps the distance it was searched for in r.want (miles). Off by more than a tenth of a mile, or two minutes when planning by time, is said in a few words.
const missBy = (r, want = r?.want) => { if (!r || !want) return null; const d = r.miles - want; return byTime() ? { d, n: Math.round(Math.abs(d) * S.pace), u: ' min', min: 2 } : { d, n: Math.round(Math.abs(d) * 10) / 10, u: '', min: .15 }; };
function missOf(r, want) { const m = missBy(r, want); if (!m || (byTime() ? m.n < m.min : Math.abs(m.d) < m.min)) return ''; return `${byTime() ? m.n : m.n.toFixed(1)}${m.u} ${m.d > 0 ? 'over' : 'short'}`; }
const missTag = r => { const t = missOf(r); return t ? `<small class="miss">${t}</small>` : ''; };
// ---- a route that was left out can be opened: it joins the list, at the end.
view.addEventListener('click', e => {
  const b = e.target.closest('[data-lost]'); if (!b) return; const l = lost[+b.dataset.lost]; if (!l?.r) return;
  const r = take(l.r, l.r); r.leftOut = l.why; lost.splice(+b.dataset.lost, 1); routes.push(r); sel = routes.length - 1; openSec.add('weak'); go('detail'); requestAnimationFrame(() => fit(r.P));
});
// ---- editing: a bar at the top of the map with the miles as they change, how far that is from what was asked, Undo and Done.
const ebar = document.createElement('div'); ebar.id = 'ebar'; ebar.hidden = true; ebar.setAttribute('role', 'status'); tipEl.parentNode.append(ebar);
let ghost = null, ghostBusy = false, ghostNext = null, ghostTok = 0;
function ebarShow() {
  const r = R(), on = edit && !!r; ebar.hidden = !on; document.body.classList.toggle('editing', on); if (!on) { ghost = null; return; }
  const g = ghost || r, want = r.want || (r.wk || r.id ? 0 : S.miles), t = missOf(g, want), was = ghost && Math.abs(ghost.miles - r.miles) >= .05;
  ebar.innerHTML = `<b>${g.miles.toFixed(1)}<small> mi</small></b><span class="${t ? 'off' : ''}">${t ? `${t}<br>your ${byTime() ? S.time + ' min' : want}` : was ? `was ${r.miles.toFixed(1)}` : want ? 'on your distance' : 'Drag any dot'}</span><i></i><button class="eu" data-a="undo" ${undo.length ? '' : 'disabled'}>Undo</button><button class="ed" data-a="edit">Done</button>`;
}
ebar.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.a === 'undo') { routes[sel] = undo.pop(); ghost = null; render(); ebarShow(); draw(); } else view.querySelector('[data-a=edit]')?.click(); });
// While a dot is held, the route it would make is worked out again and again, one at a time, so the miles follow the finger.
async function ghostAsk() {
  if (ghostBusy || !ghostNext) return; const [x, y, d] = ghostNext, old = R(), tok = ghostTok; ghostNext = null; ghostBusy = true;
  try { const r = await ask('drag', { E: old.E, s: old.s, d, x, y, o: prefs() }); if (tok === ghostTok && edit && r) { ghost = r; ebarShow(); draw(); } } catch {} ghostBusy = false; if (tok === ghostTok) ghostAsk();
}
cv.addEventListener('pointermove', () => { if (edit && dragPt) { ghostNext = [dragPt[0], dragPt[1], dragD]; ghostAsk(); } });
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { ghostTok++; ghostNext = null; if (ghost) { ghost = null; ebarShow(); } }, true);
// ---- asked for hills where there are none: say so, with the most climbing found.
function hillSay() { if (S.hills !== 'hilly' || !routes.length || routes.some(r => r.wk)) return ''; const b = routes.reduce((a, r) => r.climb / r.miles > a.climb / a.miles ? r : a); return b.climb / b.miles < 60 ? `No real hills within reach. The hilliest route here climbs ${Math.round(b.climb)} ft in ${b.miles.toFixed(1)} miles.` : ''; }
// ---- how lit a route is. Each street carries lit, not lit, or nothing recorded. Where most of a route has nothing recorded, no share is given.
// Shown when the run would be in the dark, or lit streets are switched on.
function litOf(r) {
  if (r.litOf === r.E) return r.lit_; const f = G.edges.f, c = r.cum, T = c.at(-1), dark = []; let lit = 0, no = 0;
  r.E.forEach((e, i) => { const a = c[r.at[i]], b = c[r.at[i + 1]], z = f[e] >> 2 & 3; if (z === 1) lit += b - a; else { if (z === 2) no += b - a; const q = dark.at(-1); q && a - q[1] < 40 ? q[1] = b : dark.push([a, b]); } });
  const D = dark.filter(z => z[1] - z[0] > 60), un = D.reduce((a, z) => a + z[1] - z[0], 0); r.litOf = r.E; return r.lit_ = { lit: lit / T, known: (lit + no) / T, dark: D, un, long: [...D].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0] };
}
const litOn = r => night() || !!darkRun(r), litKnown = r => litOf(r).known >= .5;
// One line for the route page, and a few words for the list.
function litSay(r) {
  if (!litOn(r)) return ''; const l = litOf(r); if (!litKnown(r)) return LITGUESS ? litGuess(r) : 'Lighting isn’t on the map here, so don’t count on it.';
  if (!l.dark.length) return '<b class="lit1">Lit all the way</b>'; return `<b class="${l.un / r.cum.at(-1) > .25 ? 'miss' : 'lit1'}">Lit ${pc(1 - l.un / r.cum.at(-1))}</b> · unlit at mile ${l.dark.length > 3 ? `${litAt(l.long)} and ${l.dark.length - 1} shorter stretches` : l.dark.map(litAt).join(', ').replace(/, ([^,]*)$/, ' and $1')}`;
}
const litAt = z => { const a = (z[0] / MI).toFixed(1), b = (z[1] / MI).toFixed(1); return a === b ? a : `${a} to ${b}`; };
const litShort = r => !litOn(r) || !litKnown(r) ? '' : litOf(r).dark.length ? `Lit ${pc(1 - litOf(r).un / r.cum.at(-1))}` : 'Lit';
const litBadge = r => { const t = litShort(r); return t ? `<small class="litb${litOf(r).un / r.cum.at(-1) > .25 ? ' miss' : ''}">${t}</small>` : ''; };
// Where nothing is recorded: streets with houses are probably lit, paths and trails probably not. Said in words, never as a share.
const LITGUESS = true;
function litGuess(r) { const T = r.cum.at(-1), path = (wayLen(r, 0)) / T; return `${path > .85 ? 'Probably dark: it’s nearly all path' : path < .15 ? 'Streets are probably lit' : 'Streets probably lit, the path probably dark'}. ${litOf(r).known >= .25 ? 'Lighting is on the map for only part of this route' : 'Lighting isn’t on the map here'}.`; }
// When lit streets were asked for and no route is mostly lit, say so above the list.
function litNone() { if (!night() || !routes.length || routes.some(r => r.wk)) return ''; const K = routes.filter(litKnown); if (!K.length) return ''; const b = Math.max(...K.map(r => 1 - litOf(r).un / r.cum.at(-1))); return b < .6 ? `No well-lit route of this length from here. The best is lit ${pc(b)}.` : ''; }
// On the map: unlit stretches of the open route are dotted dark over the line, with a moon tag on the longest.
function litDraw(r) {
  if (!r || screen !== 'detail' || edit || !litOn(r) || !litKnown(r)) return; const l = litOf(r); if (!l.dark.length) return; const ink = dark() ? '#0b0b1c' : '#1b1b3a';
  for (const [a, b] of l.dark) { const P = []; for (let d = a; d < b; d += Math.max(8, 4 / scale)) P.push(at(r, d)); P.push(at(r, b)); cx.lineCap = 'round'; line(P, 10, '#fff'); line(P, 6, ink, 1, [1, 10]); cx.lineCap = 'butt'; }
  const put = []; cx.font = '700 12.5px Barlow,sans-serif'; cx.textAlign = 'left'; cx.textBaseline = 'middle';
  for (const z of [...l.dark].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, 5)) { // a tag on each stretch, the longest first; one that would sit on another is skipped
    const m = at(r, (z[0] + z[1]) / 2), t = `☾ Unlit, mile ${litAt(z)}`, w = cx.measureText(t).width + 16, X = sx(m[0]) + 12, Y = sy(m[1]) - 11; if (put.some(q => Math.abs(q[0] - X) < Math.max(w, q[2]) && Math.abs(q[1] - Y) < 26)) continue; put.push([X, Y, w]);
    cx.fillStyle = ink; cx.beginPath(); cx.roundRect(X, Y, w, 22, 11); cx.fill(); cx.fillStyle = '#fff'; cx.fillText(t, X + 8, Y + 11.5); }
}
// ---- what other runners said about the ground: one line with how many and how lately, and each report with its date on a tap.
// Only words a runner tapped are shown, never the app's own guess.
const CWORD = Object.fromEntries([...SMALL, ...NICE, ...ROWS.wet[1], ['uneven', 'Uneven footing'], ['rough', 'Rough footing'], ['close', 'Cars too close'], ['crowded', 'Crowded']]);
const crowdWords = z => [z.say?.wet, ['uneven', 'rough'].includes(z.say?.foot) && z.say.foot, z.say?.cars === 'close' && 'close', z.say?.ppl === 'crowded' && 'crowded', ...(z.why || [])].filter(k => k && CWORD[k]).filter((k, i, a) => a.indexOf(k) === i);
const crowdDay = day => { const n = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5) - day, d = new Date(day * 864e5 + 432e5); return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : d.toLocaleDateString('en-US', n < 7 ? { weekday: 'short', month: 'short', day: 'numeric' } : n < 300 ? { month: 'short', day: 'numeric' } : { month: 'short', year: 'numeric' }); };
function crowdLine(names, at) {
  const c = crowd(names.filter(Boolean).map(tKey), at); if (!c?.L?.length) return ''; const L = [...c.L].sort((a, b) => b.day - a.day), today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), wk = L.filter(z => today - z.day < 7), use = wk.length ? wk : L;
  const n = {}; for (const z of use) for (const k of crowdWords(z)) n[k] = (n[k] || 0) + 1; const top = Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => CWORD[e[0]].toLowerCase()), up = use.reduce((a, z) => a + z.up, 0) / use.length;
  const who = `${use.length} runner${use.length > 1 ? 's' : ''}${wk.length ? ' this week' : ', last ' + crowdDay(L[0].day).replace(/^[A-Z]/, c => /Today|Yesterday/.test(crowdDay(L[0].day)) ? c.toLowerCase() : 'on ' + c)}`, sum = top.join(', ') || (up > .33 ? 'liked it' : up < -.33 ? 'didn’t like it' : 'it was OK');
  return `<details class="crw2"><summary><b>${who}:</b> ${sum}<span class="more">${L.length > 1 ? 'See all ' + L.length : 'See it'}</span></summary><ul>${L.slice(0, 12).map(z => `<li><b>${crowdDay(z.day)}</b> · ${z.up > 0 ? 'Great' : z.up < 0 ? 'Bad' : 'OK'}${crowdWords(z).length ? ' · ' + crowdWords(z).map(k => CWORD[k]).join(', ') : ''}</li>`).join('')}</ul><p class="dim">From runners using this app, for the whole trail. No names are kept.</p></details>`;
}
// ---- photos that fail. A photo that doesn't load leaves the row. A Street View tile is checked with Google first (its free "is there a photo here" lookup):
// no photo, no tile; a photo, and the tile says its year. If the lookup isn't switched on for the key, tiles stay as they were.
view.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.closest('[data-pic]')?.remove(); }, true);
const svSeen = LS.get('svseen', {}); let svOff = false, svSaveT = 0;
async function svHas(la, lo) {
  const k = (+la).toFixed(4) + ',' + (+lo).toFixed(4); if (k in svSeen) return svSeen[k]; if (svOff || !SVKEY || !navigator.onLine) return null;
  try { const a = await fetch(`https://maps.googleapis.com/maps/api/streetview/metadata?location=${la},${lo}&radius=80&source=outdoor&key=${SVKEY}`, { signal: AbortSignal.timeout(6000) }), j = await a.json();
    if (j.status === 'OK') svSeen[k] = (j.date || '').slice(0, 4) || 1; else if (j.status === 'ZERO_RESULTS' || j.status === 'NOT_FOUND') svSeen[k] = 0; else { svOff = true; return null; }
    clearTimeout(svSaveT); svSaveT = setTimeout(() => { const K = Object.keys(svSeen); for (const x of K.slice(0, Math.max(0, K.length - 400))) delete svSeen[x]; LS.set('svseen', svSeen); }, 2000); return svSeen[k];
  } catch { return null; }
}
function svMark(b, v) {
  if (v === 0) { const on = b.getAttribute('aria-pressed') === 'true', next = b.nextElementSibling || b.previousElementSibling, box = b.parentNode; b.remove(); if (b.dataset.lk && on) next?.dataset.lk ? next.click() : (box.previousElementSibling?.id === 'look' && box.previousElementSibling.remove(), box.remove()); }
  else if (v > 1 && b.classList.contains('svt') && !b.querySelector('i')) b.querySelector('b').insertAdjacentHTML('beforeend', `<i> ${v}</i>`);
}
function svTidy() { for (const b of view.querySelectorAll('.svt:not([data-ck]), [data-lk]:not([data-ck])')) { b.dataset.ck = 1; const [la, lo] = (b.dataset.svt || b.dataset.lk).split(','); svHas(la, lo).then(v => { if (v != null && b.isConnected) svMark(b, v); }); } }
new MutationObserver(svTidy).observe(view, { childList: true, subtree: true });

// ---- Type an exact distance (13.1, 26.2) or time: tap the number. The − and + buttons still move by halves.
function typeDist(num) {
  if (num.querySelector('input')) return;
  const t = byTime(), sp = num.querySelector('#mi'), was = t ? S.time : S.miles, big = num.closest('.big');
  sp.innerHTML = `<input class="typ" type="text" inputmode="decimal" enterkeyhint="done" maxlength="5" value="${was}" aria-label="${t ? 'Minutes' : 'Miles'}">`;
  if (t && $('#miu')) $('#miu').textContent = 'min';
  const f = sp.firstChild; let done = false; f.focus(); f.select();
  const end = ok => {
    if (done) return; done = true;
    const v = parseFloat(f.value.replace(',', '.'));
    if (ok && v > 0 && v !== was) { if (t) setMin(Math.round(v)); else { S.miles = Math.max(LO_MI, Math.min(HI_MI, Math.round(v * 100) / 100)); keep(); } }
    msg = ''; plan(); if (big) view.querySelector('.big .num')?.focus?.();
  };
  f.addEventListener('keydown', e => { if (e.key === 'Enter') end(true); else if (e.key === 'Escape') end(false); e.stopPropagation(); });
  f.addEventListener('blur', () => end(true));
  f.addEventListener('click', e => e.stopPropagation());
}
view.addEventListener('click', e => { const n = e.target.closest('.dist .num'); if (n && !e.target.closest('button')) { e.stopPropagation(); typeDist(n); } }, true);

// ---- When the run is. Everything about light (lit streets, dark stretches, trails that close at sunset) follows this time, not the clock. A time that has passed falls back to now.
const dayIso = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function runAt() { const w = S.when; if (!w) return new Date(); const d = new Date(w.d + 'T00:00'); d.setMinutes(w.m); if (isNaN(d) || +d < Date.now() - 18e5) { S.when = null; keep(); return new Date(); } return d; }
const hmOf = m => new Date(2000, 0, 1, 0, m).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const whenText = () => { runAt(); const w = S.when; return w ? `${w.d === dayIso(0) ? 'Today' : 'Tomorrow'}, ${hmOf(w.m)}` : 'Now'; };
function whenPick(day, m) { // day: -1 now, 0 today, 1 tomorrow
  if (day < 0) S.when = null; else {
    const now = new Date(), cur = now.getHours() * 60 + now.getMinutes(); m ??= S.when?.m ?? S.usual ?? 420;
    if (!day && m <= cur) m = Math.min(1425, Math.ceil((cur + 30) / 30) * 30); S.when = { d: dayIso(day), m };
  }
  litOff = 0; LS.set('litoff', 0); keep();
}
function whenRow() {
  runAt(); const w = S.when, open = rowOpen === 'when', day = !w ? -1 : w.d === dayIso(0) ? 0 : 1, t = w ? `${String(Math.floor(w.m / 60)).padStart(2, '0')}:${String(w.m % 60).padStart(2, '0')}` : '';
  return `<div class="drv whn">${rowBtn('When', open ? '' : whenText(), 'when', `When you’ll run: ${whenText()}`)}${open ? `<div class="seg" role="group" aria-label="Which day">${[[-1, 'Now'], [0, 'Today'], [1, 'Tomorrow']].map(([k, n]) => `<button data-wd="${k}" aria-pressed="${k === day}">${n}</button>`).join('')}</div>${w ? `<label class="wht"><span>Start at</span><input type="time" id="wht" step="300" value="${t}" aria-label="Start time"></label>` : ''}` : ''}</div>`;
}
view.addEventListener('click', e => { const b = e.target.closest('[data-wd]'); if (!b) return; whenPick(+b.dataset.wd); if (+b.dataset.wd < 0) rowOpen = ''; msg = ''; plan(); });
view.addEventListener('change', e => { if (e.target.id !== 'wht' || !S.when) return; const [h, m] = e.target.value.split(':').map(Number); if (isNaN(h) || isNaN(m)) return; S.usual = h * 60 + m; whenPick(S.when.d === dayIso(0) ? 0 : 1, S.usual); plan(); });
// ---- website only: the few points worth a checkpoint on the watch. COROS reads <wpt> in a route file as checkpoints: it counts down to the next one
// and buzzes on reaching it, sometimes as "check point 3" without the name, so the list is kept short, in running order, and each kind means "something to do here".
// One checkpoint a place: a spot passed twice (out and back, laps) is sent once, since nobody has yet seen what the watch does with two on one spot.
// The buzz comes on reaching a checkpoint, so a crossing's is put about 100 m before it (the simulated runners all said a buzz at the kerb is too late).
const WPT_MAX = 8, WPT_EARLY = 100, WPT_KINDS = [['wc', 'Bathrooms'], ['water', 'Water'], ['turn', 'Turnaround'], ['busy', 'Busy crossings'], ['work', 'Workout start and end']];
const wptOn = k => LS.get('wpt', {})[k]; // all off until switched on in Settings (A's choice, 2026-12-26)
function watchPts(r) {
  const T = (r.cum ||= cumul(r.P)).at(-1), far = r.ob ? T / 2 : T, L = [], add = (k, d, n, rank) => { if (wptOn(k) && d > 150 && d < T - 150) L.push({ k, d, n, rank }); };
  if (r.ob) add('turn', T / 2, 'Turn around', 0);
  for (const g of xPlaces(r).busy) add('busy', Math.max(160, Math.min(...g.at) - WPT_EARLY), g.z.name && g.z.name !== 'a main road' ? 'Cross ' + g.z.name : 'Busy crossing', 1);
  if (r.wk && r.wk.kind !== 'track') { add('work', r.wk.d0, r.wk.kind === 'hill' ? 'Hill repeats start' : 'Fast part starts', 2); if (r.wk.d1 < T - 300) add('work', r.wk.d1, r.wk.kind === 'hill' ? 'Hill repeats end' : 'Fast part ends', 2); }
  // bathrooms and water: none in the first mile, then one of each every two miles or so, a named one before a nameless one
  const every = (k, t, word, rank) => { let last = 0; const S = (r.stops || []).filter(z => z.t === t && z.d <= far + 30); for (let i = 0; i < S.length; i++) { const z = S[i]; if (z.d - last < 1609) continue; const better = S.slice(i + 1).find(q => q.n && !z.n && q.d - z.d < 500); const p = better || z; add(k, p.d, word, rank); last = p.d + 1609; } };
  every('wc', 1, 'Bathroom', 3); every('water', 0, 'Water', 4);
  // two within 80 m are one buzz: keep the one that matters more; then the cap, dropping from the least important
  let o = []; for (const p of L.sort((a, b) => a.rank - b.rank || a.d - b.d)) if (!o.some(q => Math.abs(q.d - p.d) < 80)) o.push(p);
  o = o.slice(0, WPT_MAX).sort((a, b) => a.d - b.d); for (const p of o) [p.x, p.y] = at(r, p.d);
  return o;
}
const wptXml = r => watchPts(r).map(p => { const [a, b] = ll(p.x, p.y); return `<wpt lat="${a.toFixed(6)}" lon="${b.toFixed(6)}"><name>${esc(p.n)}</name><type>${p.k}</type></wpt>`; }).join('');
// said after sending, so the numbers on the watch can be matched to what they are
const wptSay = r => { const L = watchPts(r); return L.length ? ` ${L.length} waypoint${L.length > 1 ? 's' : ''}: ${L.map((p, i) => `${i + 1} ${p.n.replace(/^Cross /, 'cross ')} at ${(p.d / MI).toFixed(1)} mi`).join(', ')}.` : ''; };
// Settings: which kinds go to the watch. All off to begin with.
const wptRow = () => `<h2>Waypoints on the watch</h2><div class="chips">${WPT_KINDS.map(([k, t]) => `<button data-wp="${k}" aria-pressed="${!!wptOn(k)}">${t}</button>`).join('')}</div><p class="dim">Pick what Send to watch marks on the route. The watch shows the distance to the next one and buzzes there. Bathrooms and water come about every two miles. Some watches show a number, not the name.</p>`;
view.addEventListener('click', e => { const k = e.target.closest('button')?.dataset.wp; if (!k) return; const o = LS.get('wpt', {}); o[k] ? delete o[k] : o[k] = 1; LS.set('wpt', o); e.target.closest('button').setAttribute('aria-pressed', !!o[k]); });
// ---- website only: keeping what's saved. It all lives in this browser's storage for the site, which Safari may clear when the site goes unused,
// and which goes with the Home Screen icon if that is deleted. Two defences: ask the browser to protect the storage as soon as there is something
// to lose (Safari tends to agree for a Home Screen app), and remind about a copy when there are new things no copy holds. Nothing leaves the phone.
const keepN = () => ['routes', 'places'].reduce((n, c) => n + Object.keys(saved[c] || {}).length, 0), KEEP_NEW = 3, KEEP_GAP = 7 * 864e5;
let kept = null; // true once the browser has agreed not to clear the storage
async function keepAsk() { try { if (!keepN() || !navigator.storage?.persist) return; kept = await navigator.storage.persisted() || await navigator.storage.persist(); } catch {} }
const keepDue = () => { const b = LS.get('bak', {}), n = keepN() - (b.n || 0); return n >= KEEP_NEW && Date.now() - (b.ask || 0) > KEEP_GAP ? n : 0; };
const keepAgo = t => { const d = Math.floor((Date.now() - t) / 864e5); return d < 1 ? 'today' : d === 1 ? 'yesterday' : d < 60 ? `${d} days ago` : `${Math.round(d / 30)} months ago`; };
// one line for Settings: what protects the saved things, and how old the copy is
function keepSay() {
  const b = LS.get('bak', {}), n = keepN(), fresh = Math.max(0, n - (b.n || 0));
  const copy = !n ? '' : b.t ? ` Last copy: ${keepAgo(b.t)}${fresh ? `, ${fresh} new since` : ''}.` : ' No copy made yet.';
  return `Everything is saved on this phone only.${kept ? ` ${keepWho()} has agreed not to clear it.` : n ? ` ${keepWho()} can clear it if the app goes unused for weeks.` : ''}${n ? ' Deleting the app’s icon erases it.' : ''}${copy}`;
}
function keepNudge() { const n = keepDue(); if (!n) return; LS.set('bak', { ...LS.get('bak', {}), ask: Date.now() }); const c = k => Object.keys(saved[k] || {}).length, w = (k, t) => c(k) ? [`${c(k)} ${t}${c(k) > 1 ? 's' : ''}`] : [], L = [...w('routes', 'route'), ...w('places', 'place')]; if (!L.length) return; keepUp = true; tip(`${L.join(' and ')} ${L.length > 1 || c('routes') + c('places') > 1 ? 'are' : 'is'} saved on this phone only${(LS.get('bak', {}).n || 0) ? `, ${n} since your last copy` : ''}.`, 'Save a copy', () => { keepUp = false; tip(''); keepDone(); backup(); }, true); }
let keepUp = false; // the reminder belongs to the Saved screen: it goes when you leave
const keepDone = () => LS.set('bak', { t: Date.now(), n: keepN(), ask: Date.now() }), keepWho = () => iPhone ? 'Safari' : 'The browser';
{ const put = store.put.bind(store); store.put = (c, id, v) => { const first = !keepN(); put(c, id, v); if (first || kept === null) keepAsk(); }; }
view.addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (!d) return; if (keepUp && d.a !== 'saved') { keepUp = false; tip(''); } if (d.w === 'backup') keepDone(); if (d.a === 'saved' || d.w === 'settings' || d.w === 'backup') setTimeout(() => { if (d.a === 'saved') keepNudge(); const el = document.getElementById('keepsay'); if (el) el.textContent = keepSay(); }, 60); });
keepAsk().then(() => { const el = document.getElementById('keepsay'); if (el) el.textContent = keepSay(); });
// ---- start
(async () => {
  try {
    view.innerHTML = '<h1>Plan a loop</h1><p class="dim">Loading streets, parks and sidewalks. This takes a few seconds the first time.</p>';
    W = new Worker('engine-bad9d3d1.js'); W.onmessage = ({ data: m }) => { const j = jobs[m.id]; if (!j) return; if (m.p != null) return j.onp?.(m.p); delete jobs[m.id]; m.err ? j.no(new Error(m.err)) : j.ok(m.r); };
    await boot();
  } catch (err) { console.error(err); G = null; view.innerHTML = '<h1>The map didn’t load</h1><p>Check your connection and reopen this page.</p>'; tip(''); }
})();
}
