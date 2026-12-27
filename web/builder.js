// Builds the street graph and map for any place, on the phone, from OpenStreetMap and elevation tiles.
// Same rules as the hand-run town builder (addplace.py), so routes behave the same everywhere.
// Runs as a Web Worker on the site and under Node for tests.
'use strict';
// Free public servers that any site may use. The first is split by continent (S, W, N, E); borders overlap, so a wrong guess finds nothing and the next is tried.
const DR = 'https://ovp.dresel.systems/api', WORLD = 'https://overpass.private.coffee/api/interpreter';
const LANDS = [['-na', 14, -180, 84, -50], ['', 27, -32, 82, 70], ['-ca', 7, -93, 28, -59], ['-sa', -57, -93, 14, -32], ['-as', -12, 25, 82, 180], ['-af', -36, -26, 38, 64], ['-oc', -56, 92, 29, 180], ['-oc', -56, -180, 29, -120]];
const landsFor = (la, lo) => LANDS.filter(([, s, w, n, e]) => la > s && la < n && lo > w && lo < e).map(z => [DR + z[0] + '/interpreter', WORLD]).concat([[WORLD]]);
const CLASS = { residential: 1, living_street: 1, unclassified: 1, service: 2, tertiary: 3, tertiary_link: 3, secondary: 4, secondary_link: 4, primary: 5, primary_link: 5, trunk: 6, trunk_link: 6 };
const S = (...a) => new Set(a);
const PAVED = S('asphalt', 'concrete', 'paved', 'paving_stones', 'bricks', 'wood', 'concrete:plates', 'metal', 'chipseal'), PACK = S('fine_gravel', 'compacted', 'gravel', 'crushed_stone', 'pebblestone');
const NAME = /rail[ -]?trail|greenline|greenway|linear park|promenade|walkway|empire state|carriage|river-to-ridge|towpath|trailway|pathway|aqueduct|bridge path|riverwalk|river walk|lakefront|jogging|esplanade|bikeway|bike path/i, SOFT = /aqueduct|rail[ -]?trail|river trail/i;
const pause = ms => new Promise(r => setTimeout(r, ms));

// ---- download
async function overpass(q, opt) {
  let last; for (let i = 0; i < (opt.tries || 6); i++) { let hold = 0;
    const c = new AbortController(), t = setTimeout(() => c.abort(), 100000);
    try {
      const r = await opt.fetch(opt.hosts[i % opt.hosts.length], { method: 'POST', body: new URLSearchParams({ data: q }), signal: c.signal });
      if (r.ok) { const j = await r.json(); if (!/error|timed out/i.test(j.remark || '')) return j.elements; last = new Error(j.remark); } else { last = new Error('map server ' + r.status); hold = Math.min(30, +r.headers.get('retry-after') || (r.status === 429 ? 12 : 0)) * 1000; if (r.status === 400) throw Object.assign(last, { stop: 1 }); }
    } catch (e) { last = e; if (e.stop) throw e; } finally { clearTimeout(t); }
    await pause(opt.hosts.length > 1 && i % 2 === 0 ? 500 : Math.max(hold, 4000 * (1 + (i >> 1))));
  }
  throw last;
}
const boxStr = b => b.map(v => v.toFixed(5)).join(',');
async function download(bbox, opt) {
  const [s, w, n, e] = bbox, km = (n - s) * 111.1, k = Math.max(1, Math.ceil(km / 7.2)), tiles = [];
  for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) tiles.push([s + (n - s) * i / k, w + (e - w) * j / k, s + (n - s) * (i + 1) / k, w + (e - w) * (j + 1) / k]);
  const ways = new Map(); let done = 0; const step = () => opt.progress?.(.62 * ++done / (tiles.length + 1), 'Downloading streets');
  const other = overpass(`[out:json][timeout:90][bbox:${boxStr(bbox)}];(way[natural~"^(water|coastline)$"];way[waterway~"^(riverbank|river|stream|canal)$"];way[leisure~"^(park|nature_reserve|recreation_ground|golf_course|track)$"];way[landuse~"^(cemetery|industrial|residential|commercial|retail|military|recreation_ground)$"];way[amenity~"^(school|university|college|hospital|parking|toilets)$"];way[railway~"^(rail|light_rail)$"][!service];node[amenity~"^(drinking_water|toilets|cafe|restaurant|bar|pub|ice_cream|library|theatre|parking)$"];node[tourism~"^(attraction|artwork|viewpoint|museum|gallery)$"];node[historic];node[highway~"^(traffic_signals|trailhead|stop)$"];node["crossing:signals"=yes];node[crossing=traffic_signals];node[natural=peak][name];node[place~"^(city|town|village|suburb|neighbourhood|hamlet)$"][name];);out tags geom(${boxStr(bbox)}) qt;rel[natural=water];out geom(${boxStr(bbox)}) qt;rel[type=route][route~"^(running|foot|walking|hiking|fitness_trail)$"][name];out geom(${boxStr(bbox)}) qt;(rel[leisure~"^(park|nature_reserve|golf_course|track)$"];rel[landuse~"^(cemetery|industrial|military)$"];);out geom qt;`, opt).then(r => { step(); return r; });
  const queue = opt.only ? [] : tiles.slice(), run = async () => { for (let t; (t = queue.shift());) { for (const x of await overpass(`[out:json][timeout:90][bbox:${boxStr(t)}];way[highway][highway!~"^(proposed|construction|platform|raceway|bus_guideway|corridor|elevator|razed|abandoned)$"][!service];out tags geom qt;`, opt)) if (!ways.has(x.id)) ways.set(x.id, x); step(); } };
  other.catch(() => {}); await Promise.all([run(), other.then(run)]); return { ways: [...ways.values()], other: await other };
}

// Where a ride back can start: trains, subway, light rail, ferries and bus stations, as [name, lat, lon, kind]. Pieces of one station are merged.
async function stations(bbox, opt) {
  const q = `[out:json][timeout:60][bbox:${boxStr(bbox)}];(nwr[railway~"^(station|halt)$"];nwr[amenity~"^(bus_station|ferry_terminal)$"][name];);out tags center qt;`; let L = null;
  for (const hosts of opt.hosts ? [opt.hosts] : landsFor((bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2)) { L = await overpass(q, { ...opt, hosts }); if (L.length) break; }
  const o = [], C = Math.cos(bbox[0] * Math.PI / 180);
  L.sort((a, b) => !!a.tags?.amenity - !!b.tags?.amenity); // trains first, so a bus stop outside a station doesn't take its name
  for (const x of L) {
    const t = x.tags || {}, n = t.name, la = x.lat ?? x.center?.lat, lo = x.lon ?? x.center?.lon; if (!n || la == null || /^(private|no)$/.test(t.access || '') || /^(tourism|military)$/.test(t.usage || '') || /^(miniature|funicular)$/.test(t.station || '') || t.disused === 'yes' || t.abandoned === 'yes' || /depot|cruise|sightseeing|water taxi|lane [a-z]$/i.test(n)) continue;
    const k = t.amenity === 'bus_station' ? 'bus' : t.amenity === 'ferry_terminal' ? 'ferry' : t.station === 'subway' || t.subway === 'yes' ? 'subway' : t.station === 'light_rail' || t.light_rail === 'yes' ? 'light rail' : 'train';
    if (!o.some(z => hyp((z[1] - la) * 111132, (z[2] - lo) * 111132 * C) < (z[0] === n ? 300 : z[3] === k ? 40 : 0))) o.push([n, Math.round(la * 1e5) / 1e5, Math.round(lo * 1e5) / 1e5, k]);
  }
  return o;
}

// ---- parking for trails
// What the map says about a lot, in a few words: "6 spaces, gravel, free".
function lotInfo(t) {
  const s = t.surface || '', n = +t.capacity, h = t.opening_hours || '';
  return [n > 0 ? `${n} space${n === 1 ? '' : 's'}` : '', /^(street_side|lane|on_kerb|half_on_kerb|shoulder)$/.test(t.parking || '') ? 'roadside' : /^(multi-storey|underground)$/.test(t.parking || '') ? 'garage' : '', PAVED.has(s) ? 'paved' : s === 'gravel' || s === 'fine_gravel' || s === 'compacted' ? 'gravel' : s && s !== 'grass' ? 'unpaved' : s, t.fee === 'no' ? 'free' : t.fee && t.fee !== 'unknown' ? 'has a fee' : '', h && h !== '24/7' && h.length < 32 ? 'open ' + h : ''].filter(Boolean).join(', ');
}
const SHUT = /^(private|customers|no|permit|residents|employees|delivery)$/, isLot = n => /\b(parking|lot|p\.?l\.?)(\W|$)/i.test(n);
// The US Geological Survey's list of official trailheads, [name, lat, lon]. Best in national forests, thin in the Northeast. Missing it is fine.
const TIDY = { TH: 'Trailhead', MTN: 'Mountain', MT: 'Mt', 'P.L.': 'Parking Lot', PL: 'Parking Lot', CR: 'Creek', CG: 'Campground', RD: 'Road' };
const tidy = n => /_/.test(n) ? '' : (n = n.trim().replace(/\s+/g, ' ')) !== n.toUpperCase() ? n : n.replace(/\bT\.H\./g, 'TH').replace(/[^\s/()-]+/g, w => TIDY[w] || (/^(US|NH|NF|FS|FR|II|III|IV|[NSEW]|[NS][EW])$|\d/.test(w) ? w : w[0] + w.slice(1).toLowerCase()));
async function official([s, w, n, e], opt) {
  if (!STATES.some(z => n > +z[1] && s < +z[2] && e > +z[3] && w < +z[4])) return []; const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
  try {
    const r = await opt.fetch('https://carto.nationalmap.gov/arcgis/rest/services/structures/MapServer/26/query?' + new URLSearchParams({ where: '1=1', geometry: [w, s, e, n].map(v => v.toFixed(3)).join(','), geometryType: 'esriGeometryEnvelope', inSR: 4326, outSR: 4326, outFields: 'NAME', geometryPrecision: 5, f: 'json' }), { signal: c.signal });
    return ((await r.json()).features || []).map(f => [f.attributes.NAME ?? f.attributes.name, f.geometry]).filter(z => z[0] && z[1]).map(([n, g]) => [tidy(n), g.y, g.x]); // the server answers with the field name in lower case
  } catch { return []; } finally { clearTimeout(t); }
}
// Every lot along one trail within the box, not only near its middle: [name, lat, lon, 0 or .5 for a trailhead with no lot listed, km of trail within reach, info], and the names the trail goes by.
// A long trail is often drawn in pieces with different spellings, so the marked walking route it belongs to ties them together.
async function trailLots(name, [LA, LO], bbox, near, opt) {
  const q = name.replace(/["\\]/g, '\\$&'), C = Math.cos(LA * Math.PI / 180), P = (la, lo) => [(lo - LO) * 111320 * C, (la - LA) * 111132], box = boxStr(bbox);
  const Q = `[out:json][timeout:40][bbox:${box}];way[highway][name="${q}"]->.a;rel(bw.a)[route~"^(running|foot|walking|hiking)$"]->.r;way(r.r)[highway~"^(path|footway|cycleway|track|bridleway)$"]->.b;(.a;.b;)->.t;.t out tags geom qt;(nwr[amenity=parking][access!~"^(private|customers|no|permit)$"](around.t:150);nwr[highway=trailhead](around.t:150);)->.p;.p out tags center qt;way(around.p:150)[highway~"^(residential|unclassified|tertiary|secondary|primary)$"][name];out tags geom qt;`;
  const off = official(bbox, opt); let R = []; for (const hosts of opt.hosts ? [opt.hosts] : landsFor(LA, LO)) { R = await overpass(Q, { ...opt, hosts }); if (R.length) break; }
  const S_ = new Segs(60), roads = new Segs(60), bits = [], names = new Set([name]), cand = [], out = [], isRoad = t => /^(residential|unclassified|tertiary|secondary|primary)$/.test(t.highway) && t.name !== name;
  for (const x of R) if (x.geometry && isRoad(x.tags)) roads.line(x.geometry.map(p => P(p.lat, p.lon)), x.tags.name);
  const by = (x, y, soft) => { const q = roads.nearest(x, y, 200); return (soft ? 'Trailhead' : 'Lot') + (q ? ' by ' + roads.o[q.id] : ' on the trail'); };
  for (const x of R) if (x.geometry && !isRoad(x.tags)) { if (x.tags.name) names.add(x.tags.name); if (/^(private|no)$/.test(x.tags.access || '') || /^(private|no)$/.test(x.tags.foot || '')) continue; const g = x.geometry.map(p => P(p.lat, p.lon)); S_.line(g); for (let i = 1; i < g.length; i++) bits.push([(g[i][0] + g[i - 1][0]) / 2, (g[i][1] + g[i - 1][1]) / 2, hyp(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1])]); }
  for (const x of R) { const t = x.tags || {}, c = x.center || x; if (x.geometry || c.lat == null || SHUT.test(t.access || '')) continue; const lot = t.amenity === 'parking'; cand.push([t.name || '', c.lat, c.lon, lot ? 0 : .5, lotInfo(t), lot ? 150 : 100]); }
  for (const z of opt.known || []) if (!z.no && names.has(z.trail)) cand.unshift([z.n, z.at[0], z.at[1], 0, z.info || '', 400]);
  for (const z of await off) cand.push([z[0], z[1], z[2], isLot(z[0]) ? 0 : .5, '', 150]);
  cand.sort((a, b) => a[3] - b[3] || !a[0] - !b[0]);
  for (const [n, la, lo, soft, info, r] of cand) { const [x, y] = P(la, lo); if (!S_.within(x, y, r) || out.some(z => hyp(z.x - x, z.y - y) < 250)) continue; let L = 0; for (const b of bits) if (hyp(b[0] - x, b[1] - y) < near) L += b[2]; out.push({ x, y, z: [n || by(x, y, soft), la, lo, soft, Math.round(L / 10) / 100, info] }); }
  return { names: [...names], lots: out.map(o => o.z) };
}

// ---- small geometry kit, metres
const hyp = Math.hypot;
class Segs { // line pieces in a grid, for "how near" questions
  constructor(cell = 60) { this.c = cell; this.m = new Map(); this.s = []; this.o = []; this.seen = []; this.tick = 0; }
  key(i, j) { return i * 100003 + j; }
  add(x, y, X, Y, own = 0) {
    const id = this.o.length, c = this.c, L = hyp(X - x, Y - y), n = Math.max(1, Math.ceil(L / c * 2)); this.s.push(x, y, X, Y); this.o.push(own); this.seen.push(0); let pk = null;
    for (let q = 0; q <= n; q++) { const k = this.key(Math.floor((x + (X - x) * q / n) / c), Math.floor((y + (Y - y) * q / n) / c)); if (k === pk) continue; pk = k; const l = this.m.get(k); if (!l) this.m.set(k, [id]); else if (l[l.length - 1] !== id) l.push(id); }
  }
  line(P, own) { for (let i = 1; i < P.length; i++) this.add(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], own); }
  each(x, y, r, fn) { const c = this.c, t = ++this.tick, p = r + c / 2; for (let i = Math.floor((x - p) / c); i <= Math.floor((x + p) / c); i++) for (let j = Math.floor((y - p) / c); j <= Math.floor((y + p) / c); j++) { const l = this.m.get(this.key(i, j)); if (l) for (const id of l) if (this.seen[id] !== t) { this.seen[id] = t; if (fn(id) === true) return true; } } return false; }
  d(id, x, y) { const s = this.s, i = id * 4, dx = s[i + 2] - s[i], dy = s[i + 3] - s[i + 1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((x - s[i]) * dx + (y - s[i + 1]) * dy) / L)) : 0; this.t = t; return hyp(x - s[i] - t * dx, y - s[i + 1] - t * dy); }
  within(x, y, r) { return this.each(x, y, r, id => this.d(id, x, y) <= r); }
  nearest(x, y, r) { let b = r, o = null; this.each(x, y, r, id => { const d = this.d(id, x, y); if (d <= b) { b = d; o = { id, d, t: this.t }; } }); return o; }
}
const ringArea = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; };
const inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const inPolyg = (p, x, y) => inRing(p.o, x, y) && !p.h.some(h => inRing(h, x, y));
class Polys { // is this point in any of these areas
  constructor(L, cell = 250) { this.c = cell; this.m = new Map(); for (const p of L) { const [a, b, c, d] = p.b; for (let i = Math.floor(a / cell); i <= Math.floor(c / cell); i++) for (let j = Math.floor(b / cell); j <= Math.floor(d / cell); j++) { const k = i * 100003 + j, l = this.m.get(k); l ? l.push(p) : this.m.set(k, [p]); } } }
  has(x, y) { const l = this.m.get(Math.floor(x / this.c) * 100003 + Math.floor(y / this.c)); return !!l && l.some(p => x >= p.b[0] && x <= p.b[2] && y >= p.b[1] && y <= p.b[3] && inPolyg(p, x, y)); }
}
const poly = (o, h = []) => { const X = o.map(p => p[0]), Y = o.map(p => p[1]); let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const v of X) { if (v < a) a = v; if (v > c) c = v; } for (const v of Y) { if (v < b) b = v; if (v > d) d = v; } return { o, h, b: [a, b, c, d], a: Math.abs(ringArea(o)) - h.reduce((s, r) => s + Math.abs(ringArea(r)), 0) }; };
function rings(lines) { // join pieces of an outline end to end; pieces cut off at the edge of the area stay open
  const L = lines.filter(l => l.length > 1).map(l => l.slice()), done = [], open = [], k = p => p[0].toFixed(1) + ',' + p[1].toFixed(1);
  while (L.length) { let r = L.pop(), go = true; while (go && k(r[0]) !== k(r[r.length - 1])) { go = false; for (let i = 0; i < L.length; i++) { const l = L[i], e = k(r[r.length - 1]), s = k(r[0]); if (k(l[0]) === e) r = r.concat(l.slice(1)); else if (k(l[l.length - 1]) === e) r = r.concat(l.slice(0, -1).reverse()); else if (k(l[l.length - 1]) === s) r = l.slice(0, -1).concat(r); else if (k(l[0]) === s) r = l.slice(1).reverse().concat(r); else continue; L.splice(i, 1); go = true; break; } } (r.length > 3 && k(r[0]) === k(r[r.length - 1]) ? done : open).push(r); }
  return { done: done.map(r => r.slice(0, -1)), open };
}
function simplify(P, tol) { if (P.length < 3) return P; const keep = new Uint8Array(P.length), st = [[0, P.length - 1]]; keep[0] = keep[P.length - 1] = 1; while (st.length) { const [a, b] = st.pop(), [x, y] = P[a], dx = P[b][0] - x, dy = P[b][1] - y, L = dx * dx + dy * dy; let m = tol, mi = -1; for (let i = a + 1; i < b; i++) { const t = L ? Math.max(0, Math.min(1, ((P[i][0] - x) * dx + (P[i][1] - y) * dy) / L)) : 0, d = hyp(P[i][0] - x - t * dx, P[i][1] - y - t * dy); if (d > m) { m = d; mi = i; } } if (mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); } } return P.filter((_, i) => keep[i]); }
const plen = P => { let l = 0; for (let i = 1; i < P.length; i++) l += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return l; };
function along(P, L, fr) { // points at these fractions, with heading
  const o = []; let i = 1, s = 0, d = hyp(P[1][0] - P[0][0], P[1][1] - P[0][1]); for (const f of fr) { const t = f * L; while (i < P.length - 1 && s + d < t) { s += d; i++; d = hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); } const q = d ? Math.min(1, (t - s) / d) : 0, a = P[i - 1], b = P[i]; o.push([a[0] + q * (b[0] - a[0]), a[1] + q * (b[1] - a[1]), Math.atan2(b[1] - a[1], b[0] - a[0])]); } return o; }
const fracs = (k, lo = 0, hi = 1) => Array.from({ length: k }, (_, q) => lo + (hi - lo) * (q + .5) / k);

// ---- recorded trail details, and long trails within a drive
const feet = w => { const m = /^(\d+(?:\.\d+)?)\s*(.*)$/.exec(w || ''); if (!m) return 0; const f = /^('|ft|feet)/.test(m[2]) ? +m[1] : /^(m|)$/.test(m[2]) ? m[1] * 3.281 : 0; return f >= 2 && f <= 40 ? Math.round(f) : 0; };
const LOOSE = /^(red|blue|yellow|white|green|orange|purple|pink|black|brown|gray|grey|nature|loop|main|connector|access|service|unnamed)?\s*(trail|path|loop|road|connector)?$/i;
const newKind = () => ({ L: 0, paved: 0, 'packed gravel': 0, dirt: 0, grass: 0, unpaved: 0, lit: 0, dark: 0, rough: 0, guess: 0, firm: 0, w: [] });
function addKind(o, t, L, h) { // tally one stretch of trail
  o.L += L; const s = t.surface || ''; if (PAVED.has(s)) o.paved += L; else if (PACK.has(s)) o['packed gravel'] += L; else if (s === 'unpaved') o.unpaved += L; /* could be anything from gravel to mown grass */ else if (/^grass/.test(s)) o.grass += L; else if (s) o.dirt += L;
  if (t.lit === 'yes') o.lit += L; if (t.lit === 'no') o.dark += L; if (/bad|horrible|impassable/.test(t.smoothness || '')) o.rough += L; const f = feet(t.width); if (f) o.w.push([f, L]);
}
function kindOf(o) { // what is recorded, leaving out what isn't
  const w = o.w.sort((a, b) => a[0] - b[0]), W = w.reduce((a, z) => a + z[1], 0), r = {}; if (W > .3 * o.L) { const at = f => { let c = 0; return w.find(z => (c += z[1]) >= f * W)[0]; }; r.w = [at(.1), at(.9)]; }
  if (o.lit + o.dark > .5 * o.L) r.lit = Math.round(o.lit / (o.lit + o.dark) * 100) / 100; if (o.rough > .15 * o.L) r.rough = 1; return r;
}
const surfOf = o => ['paved', 'packed gravel', 'dirt', 'grass', 'unpaved'].filter(k => o[k] > .15 * o.L).sort((a, b) => o[b] - o[a]).slice(0, 2);
// How sure that is: q = paved is mostly a guess, u = the share with nothing recorded, fd = the dirt is mostly packed
const sureOf = o => { const u = 1 - (o.paved + o['packed gravel'] + o.dirt + o.grass + o.unpaved) / o.L; return { ...(o.guess > .5 * o.paved ? { q: 1 } : {}), ...(u > .15 ? { u: Math.round(u * 100) / 100 } : {}), ...(o.firm > .5 * o.dirt ? { fd: 1 } : {}) }; };
async function wide([LA, LO], km, opt) {
  const d = km / 111.1, e = d / Math.cos(LA * Math.PI / 180), box = boxStr([LA - d, LO - e, LA + d, LO + e]), keys = ['name', 'highway', 'surface', 'width', 'lit', 'smoothness'];
  const q = `[out:json][timeout:60][bbox:${box}];way[highway~"^(path|cycleway|footway|track|bridleway)$"][name][footway!~"."][!sac_scale][access!~"^(private|no)$"][foot!~"^(no|private)$"]->.t;.t convert way ::id=id(),::geom=center(geom()),${keys.map(k => `${k}=t["${k}"]`).join(',')},len=length();out center;`;
  let L = [], used; for (const hosts of opt.hosts ? [opt.hosts] : landsFor(LA, LO)) { L = await overpass(q, { ...opt, hosts: used = hosts }); if (L.length) break; }
  const m = new Map(); for (const x of L) {
    const t = x.tags, h = t.highway, n = t.name.replace(/ \(.*\)$/, ''), [lo, la] = x.geometry.coordinates; if (LOOSE.test(n) || /horrible|impassable|very_bad/.test(t.smoothness) || (h === 'track' && !NAME.test(n) && !/trail/i.test(n))) continue;
    const k = n.toLowerCase().replace(/^the /, ''); let o = m.get(k); if (!o) m.set(k, o = Object.assign(newKind(), { n, near: 1e9 })); (o.X ||= []).push([x.id, t, +t.len]); const g = hyp((la - LA) * 111.1, (lo - LO) * 111.1 * Math.cos(LA * Math.PI / 180)); if (g < o.near) Object.assign(o, { near: g, la, lo });
  }
  for (const o of m.values()) o.L = o.X.reduce((a, x) => a + x[2], 0); const big = [...m.values()].filter(o => o.L > 2400 && o.near < km), un = big.flatMap(o => o.X.filter(x => !x[1].surface || x[1].surface === 'unpaved')).sort((a, b) => b[2] - a[2]).slice(0, 600);
  if (un.length) try { // the shapes of the ones with no surface recorded, to hold against the surveys
    const [sv, G] = await Promise.all([surveyed([LA - d, LO - e, LA + d, LO + e], opt), overpass(`[out:json][timeout:25];way(id:${un.map(x => x[0]).join(',')});out skel geom qt;`, { ...opt, hosts: used, tries: 1 })]), kx = 111132 * Math.cos(LA * Math.PI / 180), P = p => [(p.lon - LO) * kx, (p.lat - LA) * 111132], S_ = surveyLines(sv.L, P), by = new Map(G.map(x => [x.id, (x.geometry || []).filter(Boolean).map(P)]));
    for (const x of un) { const g = by.get(x[0]), own = g?.length > 1 && fillBy(S_, x[1], g, plen(g)); if (own) x[1] = { ...x[1], surface: SVTAG[own] }; }
  } catch {}
  const K = pathKinds(big.flatMap(o => o.X.map(x => [x[1], x[2]]))); for (const o of big) { o.L = 0; for (const [, t, l] of o.X) { const g = !t.surface && likely(K, t); addKind(o, g ? { ...t, surface: 'asphalt' } : t, l, t.highway); if (g) o.guess += l; } }
  const good = o => Math.min(1, o.L / 9000) * (.35 + (o.paved + 1.15 * o['packed gravel'] + .3 * (o.dirt + o.grass) + .7 * o.unpaved + .35 * (o.L - o.paved - o['packed gravel'] - o.dirt - o.grass - o.unpaved)) / o.L) - o.near / 60;
  return big.filter(o => o.dirt + o.grass < .6 * o.L).sort((a, b) => good(b) - good(a)).slice(0, 40).map(o => ({ n: o.n, mi: Math.round(o.L / 160.9344) / 10, km: Math.round(o.near * 10) / 10, la: o.la, lo: o.lo, s: surfOf(o), ...kindOf(o), ...sureOf(o) }));
}

// ---- every trail and park with trails within a drive, for the Trails list
// A park is one entry holding all its paths. A long trail, or one outside any park, stands on its own.
// a path that only carries the name of the street it runs beside
const STREETY = /(v[äa]gen|gatan|stra(ß|ss)e|gade|vej|straat|laan|\b(street|avenue|boulevard))$/i;
const BADWALK = /^(mountain_hiking|demanding_mountain_hiking|alpine_hiking|demanding_alpine_hiking|difficult_alpine_hiking)$/, ROCKY = S('rock', 'stone', 'rocks', 'roots', 'scree', 'boulders'), LINEAR = /rail[ -]?trail|greenway|greenline|empire state|aqueduct|towpath|trailway|river-to-ridge|brickyard|long path|appalachian/i;
const COLORS = S(...'red blue yellow white green orange purple pink black brown gray grey violet light dark teal silver gold spur loop main nature connector access service unnamed park hiking bike old trail trails path road the to and lower upper north south east west inner outer'.split(' ')), COLOR = { test: n => n.toLowerCase().split(/[^a-z0-9]+/).every(w => w.length < 2 || COLORS.has(w) || /^\d+$/.test(w)) }; // a name that says nothing without its park
const plainName = n => n.replace(/ \(.*?\)/g, '').replace(/ [-–] (hiking|walking|foot|cycling)$/i, '').trim();
const nameKey = n => plainName(n).toLowerCase().replace(/^the /, '').replace(/[-–]/g, ' ').replace(/[’']/g, '');
async function around([LA, LO], km, opt) {
  const d = km / 111.1, e = d / Math.cos(LA * Math.PI / 180), box = boxStr([LA - d, LO - e, LA + d, LO + e]), K = 111132, kx = K * Math.cos(LA * Math.PI / 180), P = p => [(p.lon - LO) * kx, (p.lat - LA) * K], LL = ([x, y]) => [Math.round((y / K + LA) * 1e5) / 1e5, Math.round((x / kx + LO) * 1e5) / 1e5];
  const open = '[access!~"^(private|no)$"][foot!~"^(no|private)$"]', survey = surveyed([LA - d, LO - e, LA + d, LO + e], opt), head = `[out:json][timeout:90][bbox:${box}];`;
  const get = async hosts => { const o = { ...opt, hosts }, named = await overpass(`${head}way[highway~"^(path|cycleway|footway|track|bridleway)$"][name][footway!~"."]${open};out tags geom qt;`, o); return named.length && [named, ...await Promise.all([overpass(`${head}way[highway~"^(path|track|bridleway)$"][!name]${open};out tags geom qt;`, o), overpass(`${head}(wr[leisure~"^(park|nature_reserve)$"][name];);out geom qt;rel[route~"^(running|foot|walking|hiking|bicycle)$"][name][website];out tags;`, o)])]; };
  let R, used; for (const hosts of opt.hosts ? [opt.hosts] : landsFor(LA, LO)) if (R = await get(used = hosts)) break; if (!R) return [];
  opt.progress?.(.5, 'Sorting them into parks');
  const parks = [], sites = new Map(), info = (o, t) => { for (const [k, v] of [['url', t.website || t['contact:website']], ['hours', t.opening_hours], ['fee', t.fee], ['dog', t.dog]]) if (v && !o[k]) o[k] = v; return o; };
  for (const x of R[2]) {
    const t = x.tags; if (t.route) { if (!sites.has(nameKey(t.name))) sites.set(nameKey(t.name), t.website); continue; } if (/^(private|no)$/.test(t.access || '')) continue;
    const { done } = x.type === 'way' ? { done: x.geometry ? [x.geometry.map(P)] : [] } : rings((x.members || []).filter(m => m.role !== 'inner' && m.geometry).map(m => m.geometry.map(P)));
    for (const r of done) if (r.length > 2) { const p = poly(r); if (p.a < 150e6) parks.push(Object.assign(p, { t, id: x.id })); }
  }
  parks.sort((a, b) => b.a - a.a); const grid = new Map(), C = 1000; // the largest park at a spot wins, so a corner with its own name stays part of the whole
  for (const p of parks) for (let i = Math.floor(p.b[0] / C); i <= Math.floor(p.b[2] / C); i++) for (let j = Math.floor(p.b[1] / C); j <= Math.floor(p.b[3] / C); j++) { const k = i * 100003 + j, l = grid.get(k); l ? l.push(p) : grid.set(k, [p]); }
  const parkAt = ([x, y]) => (grid.get(Math.floor(x / C) * 100003 + Math.floor(y / C)) || []).find(p => x >= p.b[0] && x <= p.b[2] && y >= p.b[1] && y <= p.b[3] && inRing(p.o, x, y));
  const W = [], by = new Map();
  for (const x of [...R[0], ...R[1]]) {
    const t = x.tags, g = (x.geometry || []).filter(Boolean).map(P); if (g.length < 2 || /^\(|private|closed|^test$/i.test(t.name || '')) continue; const L = plen(g), n = t.name && plainName(t.name) || '', w = { t, g, L, n, k: nameKey(n), loose: !n || COLOR.test(n) }, v = new Map();
    for (const q of along(g, L, fracs(Math.min(9, 1 + Math.round(L / 300))))) { const p = parkAt(q); v.set(p, (v.get(p) || 0) + 1); } w.p = [...v].sort((a, b) => b[1] - a[1])[0][0]; w.far = Math.min(hyp(...g[0]), hyp(...g[g.length - 1])); W.push(w);
    if (!w.loose) { let o = by.get(w.k); if (!o) by.set(w.k, o = { L: 0, in: new Map() }); o.L += L; o.in.set(w.p?.id, (o.in.get(w.p?.id) || 0) + L); }
  }
  // the same checks as a mapped place: a survey fills in what the map leaves out, and a good guess is marked as one
  const sv = await survey, svS = surveyLines(sv.L, P), kindP = pathKinds(W.map(w => [w.t, w.L])), check = w => { const own = fillBy(svS, w.t, w.g, w.L); if (own) { w.t = { ...w.t, surface: SVTAG[own] }; w.firm = own === 'dirt' && SOFT.test(w.n); } else if (!w.t.surface && likely(kindP, w.t)) { w.t = { ...w.t, surface: 'asphalt' }; w.guess = 1; } }; W.forEach(check);
  const items = new Map(), add = (key, base, w) => { let o = items.get(key); if (!o) items.set(key, o = { ...base, W: [] }); o.W.push(w); };
  for (const w of W) {
    const o = by.get(w.k), [pid, l] = o ? [...o.in].sort((a, b) => b[1] - a[1])[0] : [], at = pid != null && parks.find(q => q.id === pid)?.b, off = at && (w.g[0][0] < at[0] - 2000 || w.g[0][1] < at[1] - 2000 || w.g[0][0] > at[2] + 2000 || w.g[0][1] > at[3] + 2000), own = o && (LINEAR.test(w.n) || pid == null || l < .6 * o.L || off); // off: another place's trail with the same name
    if (own) { if (STREETY.test(w.n)) continue; if (w.t.highway !== 'track' || NAME.test(w.n) || /trail/i.test(w.n)) add('t' + w.k, { n: w.n }, w); } else { const p = o ? parks.find(q => q.id === pid) : w.p; if (p) add('p' + nameKey(p.t.name), { n: p.t.name, park: p }, w); }
  }
  // one name on paths far apart ("Lit trail", "Nature Trail") is several trails
  for (const [k, o] of [...items]) if (k[0] === 't' && !LINEAR.test(o.n) && o.W.length > 1 && o.W.length < 400) {
    const left = new Set(o.W), sets = []; while (left.size) { const [a] = left, set = [a]; left.delete(a); for (let i = 0; i < set.length; i++) for (const w of left) if ([0, w.g.length >> 1, w.g.length - 1].some(q => [0, set[i].g.length >> 1, set[i].g.length - 1].some(z => hyp(w.g[q][0] - set[i].g[z][0], w.g[q][1] - set[i].g[z][1]) < 2000))) { left.delete(w); set.push(w); } sets.push(set); }
    if (sets.length > 1) { items.delete(k); sets.forEach((W, i) => items.set(`${k}#${i}`, { ...o, W })); }
  }
  // a trail that runs out of the search area is fetched to its real ends, so its miles are the whole trail's
  const X = km * 1000 - 1200, cutOff = [...items].filter(([k, o]) => k[0] === 't' && LINEAR.test(o.n) && !/long path|appalachian/i.test(o.n) && o.W.some(w => w.g.some(p => Math.abs(p[0]) > X || Math.abs(p[1]) > X))).slice(0, 6);
  if (cutOff.length) try {
    const have = new Set(R[0].map(x => x.id)), ask = cutOff.flatMap(([, o]) => { const out = o.W.flatMap(w => w.g).filter(p => Math.abs(p[0]) > X || Math.abs(p[1]) > X), far = out.filter((p, i) => out.findIndex(q => hyp(p[0] - q[0], p[1] - q[1]) < 8000) === i).slice(0, 2), names = [...new Set(o.W.map(w => w.t.name))].slice(0, 2); return far.flatMap(p => { const [la, lo] = LL(p); return names.map(n => `way[highway~"^(path|cycleway|footway|track|bridleway)$"][name="${n.replace(/["\\]/g, '\\$&')}"]${open}(${boxStr([la - .2, lo - .25, la + .2, lo + .25])});`); }); });
    const more = (await overpass(`[out:json][timeout:25];(${ask.slice(0, 10).join('')});out tags geom qt;`, { ...opt, hosts: used, tries: 1 })).filter(x => !have.has(x.id));
    const by2 = new Map(cutOff.map(([k, o]) => [k.slice(1), o])); let left = more.map(x => ({ t: x.tags, g: (x.geometry || []).filter(Boolean).map(P), n: plainName(x.tags.name), k: nameKey(plainName(x.tags.name)) })).filter(w => w.g.length > 1 && by2.has(w.k));
    for (let grew = true; grew && left.length;) { grew = false; const rest = []; for (const w of left) { const o = by2.get(w.k), ends = [w.g[0], w.g[w.g.length - 1]]; if (o.W.some(v => v.g.some(p => ends.some(q => hyp(p[0] - q[0], p[1] - q[1]) < 900)))) { w.L = plen(w.g); w.far = Math.min(hyp(...ends[0]), hyp(...ends[1])); check(w); o.W.push(w); grew = true; } else rest.push(w); } left = rest; } // only pieces that carry on from it, not a namesake elsewhere
  } catch {}
  // hills, from the same tiles the maps use, one step coarser
  const Z = 12, N2 = 2 ** Z, px = ([la, lo]) => [(lo + 180) / 360 * N2 * 256, (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * N2 * 256], need = new Map(); let L = [...items.values()].map(o => ({ ...o, L: o.W.reduce((a, w) => a + w.L, 0), far: Math.min(...o.W.map(w => w.far)) })).filter(o => o.L > 1450 && o.far < km * 1000);
  for (const o of L) for (const w of o.W) { w.s = along(w.g, w.L, fracs(Math.max(2, Math.round(w.L / 65)), 0, 1)).map(q => px(LL(q))); for (const [a, b] of w.s) need.set(Math.floor(a / 256) + '/' + Math.floor(b / 256), null); }
  if (opt.tile) { const q = [...need.keys()]; let n = 0; await Promise.all(Array.from({ length: 6 }, async () => { for (let k; (k = q.shift());) { try { need.set(k, await opt.tile(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${k}.png`)); } catch {} opt.progress?.(.55 + .45 * ++n / need.size, 'Measuring hills'); } })); }
  const ele = ([a, b]) => { const t = need.get(Math.floor(a / 256) + '/' + Math.floor(b / 256)); return t ? t[(Math.floor(b) & 255) * 256 + (Math.floor(a) & 255)] : null; };
  const rise = w => { const h = w.s.map(ele); if (h.some(v => v == null)) return null; if (w.t.bridge) return 0; const rail = /rail[ -]?trail/i.test(w.n), k = rail ? 10 : 1, m = h.map((_, i) => { const z = h.slice(Math.max(0, i - k), i + k + 1); return z.reduce((p, q) => p + q, 0) / z.length; }); let s = 0, a = m[0]; for (const v of m) if (Math.abs(v - a) > (rail ? 6 : 3)) // a railway's cuttings and banks fool the height tiles
     { s += Math.abs(v - a); a = v; } const end = Math.abs(m[m.length - 1] - a); return (s + (!rail && end > 1.5 ? end : 0)) / 2; };
  const rough = w => BADWALK.test(w.t.sac_scale || '') || /bad|horrible|impassable/.test(w.t.smoothness || '') || ROCKY.has(w.t.surface) || /^(bad|horrible|no)$/.test(w.t.trail_visibility || '') || /herd path/i.test(w.n) || (w.up != null && !PAVED.has(w.t.surface) && !PACK.has(w.t.surface) && w.up / w.L > .075 && w.L > 300);
  const pack = (n, G) => { const seen = new Map(), key = p => p[0].toFixed(1) + ',' + p[1].toFixed(1), g = []; for (const w of G) w.g.forEach((p, i) => seen.set(key(p), (seen.get(key(p)) || 0) + (i && i < w.g.length - 1 ? 1 : 2))); for (const w of G) { let a = 0; w.g.forEach((p, i) => { if (i && (i === w.g.length - 1 || seen.get(key(p)) > 1)) { g.push(simplify(w.g.slice(a, i + 1), 6).flatMap(LL)); a = i; } }); } const k = newKind(); let up = 0, hard = 0, known = 1; for (const w of G) { addKind(k, w.t, w.L, w.t.highway); if (w.up == null) known = 0; else up += w.up; if (w.hard) hard += w.L; if (w.guess) k.guess += w.L; if (w.firm) k.firm += w.L; } const kk = { ...kindOf(k), ...sureOf(k) }; delete kk.rough; return { n, mi: Math.round(k.L / 160.9344) / 10, s: surfOf(k), ...kk, ...(known ? { ft: Math.round(up * 3.281 / (k.L / 1609.344)) } : {}), hard: Math.round(hard / k.L * 100) / 100, g }; };
  return Object.assign(L.map(o => {
    for (const w of o.W) { w.up = rise(w); w.hard = rough(w); } const r = pack(o.n, o.W), near = o.W.reduce((a, w) => w.far < a.far ? w : a), [la, lo] = LL(hyp(...near.g[0]) < hyp(...near.g[near.g.length - 1]) ? near.g[0] : near.g[near.g.length - 1]); Object.assign(r, { la, lo, km: Math.round(o.far / 100) / 10 });
    if (o.park) { info(r, o.park.t); r.park = 1; const m = new Map(); for (const w of o.W) if (w.n) { const l = m.get(w.k); l ? l.push(w) : m.set(w.k, [w]); } r.named = [...m.values()].reduce((a, G) => a + G.reduce((b, w) => b + w.L, 0), 0) / (r.mi * 1609 || 1) > .2 ? 1 : 0; r.subs = [...m.values()].filter(G => G.reduce((a, w) => a + w.L, 0) > 400).map(G => pack(G[0].n, G)).sort((a, b) => b.mi - a.mi); }
    r.url ||= sites.get(nameKey(o.n)); if (!r.url) delete r.url; return r;
  }).sort((a, b) => a.km - b.km), { sv: sv.miss });
}

// Lots and trailheads beside one trail or park, given its lines: [name, lat, lon, 0 or .5 for a trailhead with no lot listed, km of trail within a mile and a half, info]
async function lotsBy(g, names, opt) {
  const all = g.flatMap(l => l.filter((_, i) => i % 2 === 0).map((la, i) => [la, l[i * 2 + 1]])), [LA, LO] = all[0], C = Math.cos(LA * Math.PI / 180), P = (la, lo) => [(lo - LO) * 111320 * C, (la - LA) * 111132], La = all.map(p => p[0]), Lo = all.map(p => p[1]), m = .003, lim = f => a => a.reduce((x, y) => f(x, y)), box = [lim(Math.min)(La) - m, lim(Math.min)(Lo) - m, lim(Math.max)(La) + m, lim(Math.max)(Lo) + m];
  const S_ = new Segs(150), bits = []; for (const l of g) { const q = []; for (let i = 0; i < l.length; i += 2) q.push(P(l[i], l[i + 1])); S_.line(q); for (let i = 1; i < q.length; i++) bits.push([(q[i][0] + q[i - 1][0]) / 2, (q[i][1] + q[i - 1][1]) / 2, hyp(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])]); }
  const off = official(box, opt); let R = []; for (const hosts of opt.hosts ? [opt.hosts] : landsFor(LA, LO)) { R = await overpass(`[out:json][timeout:40][bbox:${boxStr(box)}];(nwr[amenity=parking][access!~"^(private|customers|no|permit)$"][parking!~"^(street_side|lane|underground)$"];nwr[highway=trailhead];);out tags center qt;`, { ...opt, hosts }); if (R.length) break; }
  const cand = (opt.known || []).filter(z => !z.no && names.includes(z.trail)).map(z => [z.n, z.at[0], z.at[1], 0, z.info || '', 400]); for (const x of R) { const t = x.tags || {}, c = x.center || x; if (c.lat == null || SHUT.test(t.access || '')) continue; const lot = t.amenity === 'parking'; cand.push([t.name || '', c.lat, c.lon, lot ? 0 : .5, lotInfo(t), lot ? 150 : 100]); }
  for (const z of await off) cand.push([z[0], z[1], z[2], isLot(z[0]) ? 0 : .5, '', 150]); cand.sort((a, b) => a[3] - b[3] || !a[0] - !b[0]); const out = [];
  for (const [n, la, lo, soft, info, r] of cand) { const [x, y] = P(la, lo); if (!S_.within(x, y, r) || out.some(z => hyp(z.x - x, z.y - y) < 200)) continue; let L = 0; for (const b of bits) if (hyp(b[0] - x, b[1] - y) < 2400) L += b[2]; out.push({ x, y, z: [n || (soft ? 'Trailhead' : 'Lot') + ' beside the trail', la, lo, soft, Math.round(L / 10) / 100, info] }); }
  return out.map(o => o.z);
}
// Heights in metres at these [lat, lon] points
async function heights(L, opt) {
  const Z = 13, N = 2 ** Z, T = new Map(), at = L.map(([la, lo]) => { const a = (lo + 180) / 360 * N, b = (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * N, k = Math.floor(a) + '/' + Math.floor(b); T.set(k, null); return [k, Math.floor(b % 1 * 256) * 256 + Math.floor(a % 1 * 256)]; });
  await Promise.all([...T.keys()].map(async k => T.set(k, await opt.tile(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${k}.png`)))); return at.map(([k, i]) => T.get(k)[i]);
}

// ---- traffic counts for main roads in the US, from the Federal Highway Administration (public data, one table per state)
const STATES = 'AL 30.1 35.1 -88.5 -84.8,AK 51 71.5 -180 -129.9,AZ 31.3 37.1 -114.9 -109,AR 33 36.5 -94.7 -89.6,CA 32.5 42.1 -124.5 -114.1,CO 36.9 41.1 -109.1 -102,CT 40.9 42.1 -73.8 -71.7,DC 38.7 39 -77.2 -76.9,DE 38.4 39.9 -75.8 -75,FL 24.4 31.1 -87.7 -80,GA 30.3 35.1 -85.7 -80.8,HI 18.8 22.3 -160.3 -154.7,IA 40.3 43.6 -96.7 -90.1,ID 41.9 49.1 -117.3 -111,IL 36.9 42.6 -91.6 -87,IN 37.7 41.8 -88.2 -84.7,KS 36.9 40.1 -102.1 -94.5,KY 36.4 39.2 -89.6 -81.9,LA 28.9 33.1 -94.1 -88.8,MA 41.2 42.9 -73.6 -69.9,MD 37.8 39.8 -79.5 -75,ME 42.9 47.5 -71.2 -66.9,MI 41.6 48.4 -90.5 -82.3,MN 43.4 49.4 -97.3 -89.4,MO 35.9 40.7 -95.8 -89,MS 30.1 35.1 -91.7 -88,MT 44.3 49.1 -116.1 -104,NC 33.8 36.6 -84.4 -75.4,ND 45.9 49.1 -104.1 -96.5,NE 39.9 43.1 -104.1 -95.3,NH 42.6 45.4 -72.6 -70.6,NJ 38.9 41.4 -75.6 -73.8,NM 31.3 37.1 -109.1 -103,NV 35 42.1 -120.1 -114,NY 40.4 45.1 -79.8 -71.8,OH 38.4 42 -84.9 -80.5,OK 33.6 37.1 -103.1 -94.4,OR 41.9 46.4 -124.7 -116.4,PA 39.7 42.4 -80.6 -74.6,PR 17.8 18.6 -67.4 -65.2,RI 41.1 42.1 -71.9 -71.1,SC 32 35.3 -83.4 -78.5,SD 42.4 46 -104.1 -96.4,TN 34.9 36.7 -90.4 -81.6,TX 25.8 36.6 -106.7 -93.5,UT 36.9 42.1 -114.1 -109,VA 36.5 39.5 -83.7 -75.2,VT 42.7 45.1 -73.5 -71.4,WA 45.5 49.1 -124.8 -116.9,WI 42.4 47.4 -92.9 -86.7,WV 37.1 40.7 -82.7 -77.7,WY 40.9 45.1 -111.1 -104'.split(',').map(z => z.split(' ')), COUNTS = 2025;
async function counts([s, w, n, e], opt) { // [vehicles a day, shoulder in feet, line], or null when none loaded
  const L = [], stop = new AbortController(), t = setTimeout(() => stop.abort(), 45000);
  try {
    for (const [st] of STATES.filter(z => n > +z[1] && s < +z[2] && e > +z[3] && w < +z[4])) for (let from = 0; from < 10000; from += 2000) {
      const r = await opt.fetch(`https://geo.dot.gov/server/rest/services/Hosted/HPMS_FULL_${st}_${COUNTS}/FeatureServer/0/query?` + new URLSearchParams({ where: 'aadt>0 AND (f_system IS NULL OR f_system>2)', geometry: [w, s, e, n].map(v => v.toFixed(3)).join(','), geometryType: 'esriGeometryEnvelope', inSR: 4326, outSR: 4326, outFields: 'aadt,shoulder_width_r', geometryPrecision: 5, maxAllowableOffset: .00003, orderByFields: 'objectid', resultOffset: from, resultRecordCount: 2000, f: 'json' }), { signal: stop.signal });
      if (!r.ok) throw new Error('counts ' + r.status); const j = await r.json(); if (j.error) throw new Error(j.error.message); const F = j.features || [];
      for (const { attributes: a, geometry: g } of F) for (const p of g?.paths || []) L.push([a.aadt, a.shoulder_width_r || 0, p]); if (!j.exceededTransferLimit && F.length < 2000) break;
    }
  } catch { return null; } finally { clearTimeout(t); }
  return L.length ? L : null;
}

// The height tiles hold wild points over some water (the Hudson reads -10,000 ft). Anything below sea level by more than a little takes the nearest good height on its row.
function noHoles(o) { for (let r = 0; r < 256; r++) { let last = null; for (let i = r * 256; i < r * 256 + 256; i++) if (o[i] < -30) o[i] = last ?? NaN; else last = o[i]; last = 0; for (let i = r * 256 + 255; i >= r * 256; i--) if (Number.isNaN(o[i])) o[i] = last; else last = o[i]; } return o; }
// ---- the builder
const mph = t => { const m = /^(\d+)(.*)/.exec(t.maxspeed || ''); return m ? /mph/.test(m[2]) ? +m[1] : m[2].trim() === '' ? Math.round(m[1] * .6214) : 0 : 0; };
function isTrail(t, h) {
  const s = t.surface, b = t.bicycle === 'designated' || t.bicycle === 'yes', nm = t.name || '';
  if (!/^(cycleway|path|footway|track|pedestrian|bridleway)$/.test(h) || t.footway === 'sidewalk' || t.footway === 'crossing' || t.sac_scale) return false;
  if (/^(dirt|ground|grass|rock|mud|dirt;rock|sand)$/.test(s || '') && !(/^(dirt|ground)$/.test(s) && SOFT.test(nm))) return false;
  return NAME.test(nm) || (h === 'bridleway' && PACK.has(s) && t.foot !== 'no') || (b && h !== 'track' && (PAVED.has(s) || PACK.has(s))) || (h === 'track' && b && (s === 'compacted' || s === 'fine_gravel'));
}
// A running track's lap, measured in lane 1, and its shape: 64 points, anticlockwise, in half metres, each after the first relative to the last.
function oval(o, h, t = {}) {
  const len = r => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + hyp(q[0] - p[0], q[1] - p[1]); }, 0), open = r => hyp(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < .5 ? r.slice(0, -1) : r;
  let r = open(h || o), L = len(r); if (t.athletics && t.athletics !== 'running' || t.indoor === 'yes' || L < 150 || L > 600) return null;
  let side = 0; for (let a = 0; a < 180; a += 5) { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), v = r.map(p => p[0] * c + p[1] * s); side = Math.max(side, Math.max(...v) - Math.min(...v)); }
  if (side > L * .47) return null; // a straight, not a loop
  const std = h ? Math.abs(L - 398) <= 13 : L >= 390 && L <= 480 && side > 150 && side < 192, lap = std ? 400 : Math.round((L + (h ? 2 : 0)) / 5) * 5;
  let ar = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; ar += p[0] * q[1] - q[0] * p[1]; }); if (ar < 0) r = [...r].reverse();
  const pts = []; for (let k = 0, i = 0, d = 0; k < 64; k++) { const T = L * k / 64; for (;;) { const p = r[i % r.length], q = r[(i + 1) % r.length], l = hyp(q[0] - p[0], q[1] - p[1]); if (d + l >= T || i > r.length) { const f = l ? (T - d) / l : 0; pts.push([p[0] + f * (q[0] - p[0]), p[1] + f * (q[1] - p[1])]); break; } d += l; i++; } }
  const inn = (L - lap) / 2 / Math.PI, R = pts.map((p, i) => { const a = pts[(i + 63) % 64], b = pts[(i + 1) % 64], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / l * inn, p[1] + (b[0] - a[0]) / l * inn].map(v => Math.round(v * 2)); });
  return { lap, sure: h ? 1 : 0, lit: t.lit || '', surf: t.surface || '', ring: R.flatMap((p, i) => i ? [p[0] - R[i - 1][0], p[1] - R[i - 1][1]] : p) };
}
const HAS = S('yes', 'separate', 'lane');
function sidesOf(t) { // sidewalk tags: [left, right], 0 not known, 1 yes, 2 none
  const b = t.sidewalk, o = ['left', 'right'].map(s => { let v = t['sidewalk:' + s] || t['sidewalk:both']; if (v == null && b) v = ['both', 'yes', 'separate', s].includes(b) ? 'yes' : ['no', 'none', 'left', 'right'].includes(b) ? 'no' : null; return HAS.has(v) ? 1 : v === 'no' || v === 'none' ? 2 : 0; });
  return b === 'separate' && !t['sidewalk:left'] && !t['sidewalk:right'] && !t['sidewalk:both'] ? [0, 0] : o;
}
// Stop signs: which streets have to stop where they meet others. For each street piece, bit 0: its street stops at end a, bit 1: at end b.
// An all-way stop sets it for every street there. stops: [x, y, all-way]; ones: one-way streets as lines in driving order.
function stopMarks(R, stops, ones) {
  const road = R.map(r => r.k === 1 || (r.k >= 3 && r.k <= 6)), S_ = new Segs(60), O = new Segs(60), arms = new Map(), all = new Set(), end = new Uint8Array(R.length), out = new Uint8Array(R.length);
  R.forEach((r, i) => { if (!road[i] || r.a === r.b) return; S_.line(r.P, i); for (const v of [r.a, r.b]) arms.has(v) ? arms.get(v).push(i) : arms.set(v, [i]); }); for (const P of ones) O.line(P);
  const way = r => { const [x, y, a] = along(r.P, r.L, [.5])[0]; let b = 4, w = 0; O.each(x, y, 4, id => { const s = O.s, d = O.d(id, x, y), c = Math.cos(Math.atan2(s[id * 4 + 3] - s[id * 4 + 1], s[id * 4 + 2] - s[id * 4]) - a); if (d < b && Math.abs(c) > .8) { b = d; w = Math.sign(c); } }); return w; }; // 1 one-way a to b, -1 b to a, 0 both
  for (const [x, y, every] of stops) {
    const q = S_.nearest(x, y, 6); if (!q) continue; const i = S_.o[q.id], r = R[i]; let s = 0, best = 1e9, at = 0;
    for (let j = 1; j < r.P.length; j++) { const [X, Y] = r.P[j - 1], dx = r.P[j][0] - X, dy = r.P[j][1] - Y, l = hyp(dx, dy), t = l ? Math.max(0, Math.min(1, ((x - X) * dx + (y - Y) * dy) / l / l)) : 0, d = hyp(x - X - t * dx, y - Y - t * dy); if (d < best) { best = d; at = s + t * l; } s += l; }
    const w = way(r), n = v => arms.get(v).length >= 3, ds = [at, s - at], ok = z => ds[z] <= 45 && w !== (z ? -1 : 1); // a sign controls the junction just ahead of it
    let z = ds[0] <= ds[1] ? 0 : 1; if (!ok(z) || (ok(1 - z) && n(z ? r.a : r.b) && !n(z ? r.b : r.a))) z = 1 - z; if (!ok(z)) continue;
    const v = z ? r.b : r.a; if (every) all.add(v); else if (ds[z] >= 1.5) end[i] |= 1 << z;
  }
  for (const [v, L] of arms) {
    const bit = i => R[i].a === v ? 1 : 2, comes = i => way(R[i]) !== (R[i].a === v ? 1 : -1), seen = L.some(i => end[i] & bit(i)); if (!seen && !all.has(v)) continue;
    const inn = L.filter(comes), held = g => { const c = g.filter(comes); return c.length > 0 && c.every(i => end[i] & bit(i)); }, every = all.has(v) || (L.length >= 3 && held(inn));
    for (const i of L) if (every || held(R[i].n ? L.filter(j => R[j].n === R[i].n) : [i])) out[i] |= bit(i);
  }
  return [...out];
}
// ---- what official trail surveys say a path is made of. Free, no key, and open to any website. They fill blanks in OpenStreetMap and never replace a surface it records.
const madeOf = s => { // a survey's word for the ground, or '' when it says nothing exact: bare "unpaved" could be gravel or mown grass, and "aggregate" and "unpaved improved" were dirt on the map as often as gravel
  s = (s || '').trim().toLowerCase(); if (/[;/]/.test(s) && s !== 'u/n') { const k = new Set(s.split(/[;/]/).map(madeOf)); return k.size === 1 ? [...k][0] : ''; }
  return !s || /unk|u\/n|^(na|road|mixed)$|^unpaved(?! native)/.test(s) ? '' : /asphalt|(?<!un)paved|concrete|brick|paver|bitum|boardwalk|decking|stone and oil|plank|plastic|^wood$|wood \(/.test(s) ? 'paved' : /gravel|gavel|crushed|limestone|stone dust|compacted/.test(s) ? 'gravel' : /grass|vegetated/.test(s) ? 'grass' : /dirt|soil|natural|native|sand|chips|mud|rock|stone|shale/.test(s) ? 'dirt' : '';
};
const boxWkt = ([s, w, n, e]) => `'POLYGON((${[[w, s], [e, s], [e, n], [w, n], [w, s]].map(p => p.map(v => v.toFixed(3)).join(' ')).join(',')}))'`, socrata = (u, g) => b => `${u}?` + new URLSearchParams({ $select: `surface,${g}`, $where: `intersects(${g},${boxWkt(b)})`, $limit: 20000 }), rowsOf = g => j => j.map(r => [r.surface, r[g]]);
// A state's or county's own map server, a page of trails at a time.
const arc = (u, k, max, where = '', words) => [([s, w, n, e], at = 0) => `${u}/query?` + new URLSearchParams({ where: where || '1=1', geometry: [w, s, e, n].map(v => v.toFixed(3)).join(','), geometryType: 'esriGeometryEnvelope', inSR: 4326, outSR: 4326, outFields: k, geometryPrecision: 5, maxAllowableOffset: .00002, resultOffset: at, resultRecordCount: max, f: 'geojson' }), j => j.features.map(f => [words ? words[f.properties[k]] : f.properties[k], f.geometry]), max];
const SURVEYS = [
  [[40.47, -79.8, 45.05, -71.8], socrata('https://data.ny.gov/resource/7gkb-pzs9.json', 'the_geom'), rowsOf('the_geom')], // NY State Parks
  [[40.49, -74.27, 40.93, -73.69], socrata('https://data.cityofnewyork.us/resource/vjbm-hsyr.json', 'shape'), rowsOf('shape')], // NYC Parks, natural areas
  [[40.87, -74, 41.38, -73.47], ...arc('https://services.arcgis.com/XKEHpOulfycN9cGC/ArcGIS/rest/services/WC_Trail_System/FeatureServer/0', 'SURFACE_TY', 2000, "TYPE='offroad' AND TYPE2 IN ('Paved Path','Unpaved Trail')")], // Westchester County
  [[38.9, -75.6, 41.36, -73.88], ...arc('https://mapsdep.nj.gov/arcgis/rest/services/Features/Land_lu/MapServer/121', 'SURFACE', 2000)], // New Jersey, all trails; says only paved or unpaved
  [[39.6, -76.2, 40.7, -74.3], ...arc('https://arcgis.dvrpc.org/portal/rest/services/transportation/All_Trails/FeatureServer/0', 'surface', 2000, '', { P: 'paved', CSG: 'gravel' })], // around Philadelphia and Trenton; its "dirt" and "stone dust" were wrong too often
  [[39.7, -80.55, 42.3, -74.68], ...arc('https://www.gis.dcnr.state.pa.us/agsprod/rest/services/Parks/StateParkTrailsMASTER/MapServer/0', 'Surface', 10000)], // Pennsylvania state parks
  [[41.2, -73.55, 42.9, -69.9], ...arc('https://services1.arcgis.com/7iJyYTjCtKsZS1LR/arcgis/rest/services/DCR_Roads_and_Trails/FeatureServer/0', 'SURFACE', 1000)], // Massachusetts state parks and reservations
  [[40.95, -73.75, 42.06, -71.78], ...arc('https://services1.arcgis.com/FjPcSmEFuDYlIdKC/arcgis/rest/services/DEEP_Trails_Set/FeatureServer/3', 'TRAILSURF', 1000)], // Connecticut state land
  [[41.69, -90.5, 48.3, -82.1], ...arc('https://gisagoegle.state.mi.us/arcgis/rest/services/DNR/DNRTrailsOPENDATA/FeatureServer/2', 'SurfaceType', 2000)], // Michigan, hiking
  [[41.69, -90.5, 48.3, -82.1], ...arc('https://gisagoegle.state.mi.us/arcgis/rest/services/DNR/DNRTrailsOPENDATA/FeatureServer/3', 'SurfaceType', 2000)], // Michigan, biking
  [[37.77, -88.1, 41.77, -84.78], ...arc('https://gisdata.in.gov/server/rest/services/Hosted/Trails_AGOL_RO/FeatureServer/0', 'surface', 1000)], // Indiana
  [[43.49, -97.24, 49.39, -89.48], ...arc('https://enterprise.gisdata.mn.gov/aghost/rest/services/us_mn_state_dnr/trans_state_trails_minnesota/MapServer/0', 'surfacetyp', 2000)], // Minnesota state trails
  [[36.99, -109.06, 41.01, -102.04], ...arc('https://gis.colorado.gov/public/rest/services/OIT/Colorado_State_Basemap/MapServer/40', 'surface', 2000)], // Colorado, all trails (COTREX)
  [[36.99, -114.06, 42.01, -109.04], ...arc('https://services1.arcgis.com/99lidPhWCzftIe9K/ArcGIS/rest/services/TrailsAndPathways/FeatureServer/0', 'SurfaceType', 2000)], // Utah, all trails; says only paved or unpaved
  [[18, -180, 72, -64], ...arc('https://carto.nationalmap.gov/arcgis/rest/services/transportation/MapServer/37', 'trailsurface', 2000, "trailsurface IN ('Paved','Unpaved Native','Unpaved Improved')")] // the whole country: national parks and forests, and the states that send theirs in
];
const surveyLines = (L, P) => { const S_ = new Segs(40); for (const [m, l] of L) S_.line(l.map(p => P({ lon: p[0], lat: p[1] })), m); return S_; }, SVTAG = { paved: 'asphalt', gravel: 'gravel', dirt: 'dirt', grass: 'grass' };
// What a survey says of one path: only where the map has no surface, or a bare "unpaved" that the survey can narrow down, and only if one kind follows most of it.
function fillBy(S_, t, g, L) {
  if (t.surface && t.surface !== 'unpaved') return ''; const n = Math.max(1, Math.floor(L / 20)), c = {}, s = S_.s;
  for (const [x, y, a] of along(g, L, fracs(n))) { let b = 14, m = null; S_.each(x, y, 14, id => { const d = S_.d(id, x, y); if (d < b && Math.abs(Math.cos(Math.atan2(s[id * 4 + 3] - s[id * 4 + 1], s[id * 4 + 2] - s[id * 4]) - a)) > .88) { b = d; m = S_.o[id]; } }); if (m) c[m] = (c[m] || 0) + 1; }
  const o = Object.entries(c).sort((p, q) => q[1] - p[1])[0]; return o && o[1] >= .7 * n && !(t.surface && o[0] === 'paved') ? o[0] : '';
}
// Bike paths and footways here, and how much of what is recorded is paved: a path with nothing recorded is "probably paved" only where nearly all of its kind are.
const pathKind = t => t.highway === 'cycleway' ? 'c' : t.highway === 'footway' || t.highway === 'pedestrian' ? 'f' : '';
const pathKinds = L => { const K = {}; for (const [t, l] of L) { const q = t.surface && pathKind(t); if (!q) continue; const z = K[q] ||= [0, 0, 0]; z[0]++; z[1] += l; if (PAVED.has(t.surface)) z[2] += l; } return K; };
const likely = (K, t) => { const z = K[pathKind(t)]; return !!z && z[0] >= 30 && z[2] > .9 * z[1] && !/\btrail\b/i.test(t.name || ''); };
async function surveyed(box, opt) { // { L: [surface, line of [lon, lat]], miss: how many surveys didn't answer }
  const L = [], stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000); let miss = 0;
  const page = async (url, rows) => { const r = await opt.fetch(url, { signal: stop.signal }); if (!r.ok) throw 0; const R = rows(await r.json()); for (const [s, g] of R) { const m = madeOf(s); if (g) for (const l of g.type === 'MultiLineString' ? g.coordinates : [g.coordinates]) L.push([m, l]); } return R.length; };
  await Promise.all(SURVEYS.filter(([[s, w, n, e]]) => box[2] > s && box[0] < n && box[3] > w && box[1] < e).map(async ([, url, rows, max]) => { try { let full = await page(url(box), rows) === max; for (let at = max; full && at < 16 * max; at += 3 * max) full = (await Promise.all([0, 1, 2].map(i => page(url(box, at + i * max), rows))))[2] === max; } catch { miss++; } }));
  clearTimeout(t); return { L, miss };
}
async function build(center, half, opt) {
  const [LA, LO] = center, KX = 111320 * Math.cos(LA * Math.PI / 180), KY = 111132, bbox = [LA - half / KY, LO - half / KX, LA + half / KY, LO + half / KX], P = p => [(p.lon - LO) * KX, (p.lat - LA) * KY];
  const cars = opt.raw ? opt.cars : counts(bbox, opt); let raw = opt.raw; for (const hosts of raw ? [] : opt.hosts ? [opt.hosts] : landsFor(LA, LO)) { raw = await download(bbox, { ...opt, hosts }); if (raw.ways.length) break; }
  const rides = opt.raw ? null : Promise.race([stations(bbox, opt), pause(20000)]).catch(() => null); // if this misses, the app asks again when a one-way run needs it
  const heads = opt.raw ? opt.heads : official(bbox, opt);
  const survey = opt.raw && !opt.survey ? { L: [], miss: 0 } : surveyed(bbox, opt);
  const tell = (f, t) => opt.progress?.(f, t); tell(.64, 'Reading the map');
  // areas, water, places
  const A = {}, waterS = new Segs(100), streams = [], rail = [], shore = [], ptsRaw = [], sig = [], towns = [], peaks = [], tracks = [], runs = [], stops = [], ones = [], onRt = new Set(); // onRt: paths that belong to a marked running or walking route
  for (const e of raw.other) {
    const t = e.tags || {};
    if (e.type === 'node') {
      const [x, y] = P(e); if (Math.abs(x) > half || Math.abs(y) > half) continue;
      if (t.highway === 'traffic_signals' || t.crossing === 'traffic_signals' || t['crossing:signals'] === 'yes') sig.push([x, y]);
      if (t.highway === 'stop') { stops.push([x, y, t.stop === 'all']); continue; }
      if (t.natural === 'peak') { peaks.push([t.name, Math.round(x), Math.round(y)]); continue; }
      if (t.place) { towns.push(Object.assign([t.name, Math.round(x), Math.round(y), { city: 0, town: 1, village: 2, suburb: 2 }[t.place] ?? 3], { sub: /suburb|neigh/.test(t.place) })); continue; }
      const k = t.amenity || t.tourism || (t.historic ? 'historic' : t.highway === 'trailhead' ? 'trailhead' : ''); if (k) ptsRaw.push([k, t.name || '', x, y, t]); continue;
    }
    const cut = g => { const o = []; let r = []; for (const p of g || []) { if (p) r.push(P(p)); else if (r.length) { o.push(r); r = []; } } if (r.length) o.push(r); return o; };
    if (e.type === 'way' && t.natural !== 'water' && (t.natural === 'coastline' || (t.waterway && t.waterway !== 'riverbank') || t.railway)) { for (const g of cut(e.geometry)) { if (g.length < 2) continue; if (t.railway) { if (t.tunnel !== 'yes') rail.push(g); } else { if (t.natural === 'coastline' || t.waterway === 'river' || t.waterway === 'canal') waterS.line(g); (t.natural === 'coastline' ? shore : streams).push(g); } } continue; }
    if (t.type === 'route') { for (const m of e.members || []) if (m.type === 'way') onRt.add(m.ref);
      // marked for running or walking: its length on this map and its point nearest the middle
      let L = 0, m = null; const lines = [], got = new Set(); for (const w of e.members || []) if (w.type === 'way' && !got.has(w.ref)) { got.add(w.ref); for (const g of cut(w.geometry)) { if (g.length > 1 && g.some(p => Math.abs(p[0]) < half && Math.abs(p[1]) < half)) lines.push(simplify(g, 5).flatMap(p => p.map(Math.round))); g.forEach((p, i) => { if (Math.abs(p[0]) > half || Math.abs(p[1]) > half) return; if (i) L += hyp(p[0] - g[i - 1][0], p[1] - g[i - 1][1]); if (!m || hyp(...p) < hyp(...m)) m = p; }); } }
      if (m && L > 1200) runs.push({ n: t.name, mi: Math.round(L / 160.9344) / 10, run: +/^(running|fitness_trail)$/.test(t.route), x: Math.round(m[0]), y: Math.round(m[1]), g: lines }); continue;
    }
    let ps = [];
    if (e.type === 'way') { const g = cut(e.geometry); if (g.length === 1 && g[0].length > 3 && hyp(g[0][0][0] - g[0].at(-1)[0], g[0][0][1] - g[0].at(-1)[1]) < .5) ps = [poly(g[0].slice(0, -1))]; else if (t.natural === 'water' || t.waterway) for (const r of g) { shore.push(r); waterS.line(r); } }
    else { const o = [], h = []; for (const m of e.members || []) if (m.type === 'way') for (const g of cut(m.geometry)) (m.role === 'inner' ? h : o).push(g); const O = rings(o), H = rings(h).done; ps = O.done.map(r => poly(r, H.filter(q => inRing(r, q[0][0], q[0][1])))); if (t.natural === 'water') for (const r of O.open) { shore.push(r); waterS.line(r); } }
    if (t.leisure === 'track') { if (ps.length) { const c = ps[0].b; tracks.push([t.name || '', Math.round((c[0] + c[2]) / 2), Math.round((c[1] + c[3]) / 2), t, oval(ps[0].o, ps[0].h[0], t)]); } continue; }
    let k = t.leisure || t.landuse || t.natural || t.amenity || t.waterway; if (k === 'riverbank') k = 'water'; if (k) for (const p of ps) (A[k] ||= []).push(Object.assign(p, { n: t.name || '', t }));
  }
  raw.other = null; const all = (...k) => k.flatMap(z => A[z] || []);
  const water = all('water').filter(p => p.a > 4000), green = all('park', 'nature_reserve', 'recreation_ground').filter(p => p.t.access !== 'private' && p.t.access !== 'no' && p.a > 1500), closed = all('cemetery', 'golf_course', 'military').filter(p => p.a > 3000);
  for (const p of water) if (p.a > 8000) for (const r of [p.o, ...p.h]) waterS.line([...r, r[0]]);
  const Tg = new Polys(green), Tc = new Polys(closed), Tp = new Polys(all('residential', 'school', 'hospital', 'university', 'college', 'parking', 'retail', 'commercial').filter(p => p.a < 400000)), Ti = new Polys(all('industrial')), gEdge = new Segs(80); for (const p of green) for (const r of [p.o, ...p.h]) gEdge.line([...r, r[0]]);
  const part = (T, pts) => { let c = 0; for (const p of pts) if (T.has(p[0], p[1])) c++; return c / pts.length; };
  // ways worth running
  const nid = new Map(), XY = [], sw = new Segs(40), swn = new Set(), W = [], serv = [], trailS = new Segs(60), hwyS = new Segs(100), hwy = [];
  const nd = p => { const k = Math.round((p.lat - LA + 5) * 1e7) * 1e8 + Math.round((p.lon - LO + 5) * 1e7) % 1e8; let i = nid.get(k); if (i == null) { nid.set(k, i = XY.length); XY.push(P(p)); } return i; };
  // a street marked "not on foot" because its sidewalks are drawn on their own is still a street to run along
  const swAll = new Segs(40); for (const { tags: t, geometry: g } of raw.ways) if (t.footway === 'sidewalk' && g && !/^(no|private)$/.test(t.foot || t.access || '')) swAll.line(g.map(P));
  const besideWalk = g => { const p = along(g, plen(g), fracs(Math.max(3, Math.floor(plen(g) / 25) + 1))); return p.filter(q => swAll.within(q[0], q[1], 22)).length > p.length * .6; };
  for (const e of raw.ways) {
    const t = e.tags, h = t.highway, ft = t.footway, geo = e.geometry; if (!geo || geo.length < 2) continue;
    if (/^(motorway|trunk)(_link)?$/.test(h)) { const g = geo.map(P); if (t.tunnel !== 'yes') { hwyS.line(g); hwy.push(g); } }
    if (/^(private|no|customers)$/.test(t.access || '') && !/^(yes|designated|permissive)$/.test(t.foot || '')) continue;
    if (t.foot === 'private' || t.area === 'yes' || t.indoor === 'yes') continue;
    if (t.foot === 'no' && !(CLASS[h] && besideWalk(geo.map(P)))) continue;
    const named = t.bridge && t.name;
    if (h === 'footway' && /^(sidewalk|crossing|traffic_island|access_aisle)$/.test(ft || '')) { if (ft === 'sidewalk' && !named) sw.line(geo.map(P)); for (const p of geo) swn.add(nd(p)); if (!named) continue; }
    const tr = isTrail(t, h), pts = geo.map(P), g = part(Tg, pts); let k, uns = false; const byWater = () => g < .4 && pts.filter(p => waterS.within(p[0], p[1], 70)).length > pts.length * .6; if (!tr && part(Tc, pts) > .3) continue;
    if (h === 'service') { if (t.service && t.service !== 'parking_aisle') continue; serv.push([t, geo.map(nd), g]); continue; }
    if (CLASS[h]) { k = CLASS[h]; if (/^(yes|1|true|-1)$/.test(t.oneway || '')) ones.push(t.oneway === '-1' ? pts.slice().reverse() : pts); if (k === 6 && t.foot !== 'yes' && t.foot !== 'designated') continue; if (t.motor_vehicle === 'no' || t.motor_vehicle === 'private') k = 0; }
    else if (/^(footway|path|cycleway|pedestrian|track|bridleway)$/.test(h)) {
      if (h === 'bridleway' && !tr && t.foot !== 'yes' && t.foot !== 'designated' && !onRt.has(e.id)) continue; k = 0;
      if (!tr) { const sgn = t.bicycle === 'designated' || t.foot === 'designated' || (h === 'cycleway' && t.foot === 'yes') || onRt.has(e.id), wet = byWater(); if (g < .4 && !(t.name || sgn || wet)) continue; if (g < .4 && !sgn && !(wet && t.lit === 'yes') && part(Tp, pts) > .5) continue; if (h === 'track' && !t.name && !sgn && g < .6) continue; uns = !t.name && !sgn && g < .9; }
    } else if (h === 'steps') { if (g < .4 && !byWater()) continue; k = 7; } else continue;
    if (tr) trailS.line(pts); W.push({ t, k, ids: geo.map(nd), tr, uns });
  }
  raw.ways = null;
  for (const [t, ids, g] of serv) if (ids.length > 1 && ((g > .6 && !t.service) || ids.some(i => trailS.within(XY[i][0], XY[i][1], 60)))) W.push({ t, k: 2, ids, tr: false, uns: false });
  if (!W.length) throw new Error('empty'); tell(.7, 'Connecting streets and trails'); await pause(0);
  for (const w of W) { w.s = mph(w.t); w.sd = sidesOf(w.t); w.key = [w.k, w.t.name, w.t.surface, !!w.t.bridge, w.tr, w.uns, w.t.sidewalk, w.s].join('|'); }
  let prim = []; const isP = new Set(), isS = new Set(), trn = new Set(), deg = new Map(), inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  W.forEach((w, wi) => { for (let i = 1; i < w.ids.length; i++) { const a = w.ids[i - 1], b = w.ids[i]; if (a === b) continue; prim.push([a, b, wi]); inc(deg, a); inc(deg, b); const q = w.k === 0 || w.k === 7 ? isP : isS; q.add(a).add(b); if (w.tr) trn.add(a).add(b); } });
  // join paths that stop short of the street
  const st = new Segs(80); prim.forEach(([a, b, w], i) => { const k = W[w].k; if (k >= 1 && k <= 5 && !W[w].t.bridge) st.add(XY[a][0], XY[a][1], XY[b][0], XY[b][1], i); });
  const LK = W.length; W.push({ t: { highway: 'link' }, k: 8, ids: [], tr: false, uns: false, s: 0, sd: [0, 0], key: '8' }); const splits = new Map(), extra = [];
  const link = (v, reach) => { const q = st.nearest(XY[v][0], XY[v][1], reach); if (!q) return; const i = st.o[q.id], [a, b] = prim[i], L = hyp(XY[b][0] - XY[a][0], XY[b][1] - XY[a][1]), f = q.t * L; let u; if (f < 4) u = a; else if (f > L - 4) u = b; else { u = XY.length; XY.push([XY[a][0] + q.t * (XY[b][0] - XY[a][0]), XY[a][1] + q.t * (XY[b][1] - XY[a][1])]); splits.has(i) ? splits.get(i).push([f, u]) : splits.set(i, [[f, u]]); } if (u !== v) extra.push([v, u, LK]); return i; };
  { const up = [], f = i => { while ((up[i] ??= i) !== i) i = up[i] = up[up[i]] ?? up[i]; return i; }, len = new Map(); for (const [a, b] of prim) up[f(a)] = f(b);
    for (const v of isP) if (!isS.has(v) && (swn.has(v) || deg.get(v) === 1)) { const i = link(v, trn.has(v) ? 90 : 32); if (i != null) up[f(v)] = f(prim[i][0]); }
    // a trail that starts behind its own car park is still on no street: walk it to the nearest one, across the lot
    for (const [a, b, w] of prim) if (W[w].tr || (W[w].k === 0 && W[w].t.name)) { const k = f(a), z = len.get(k) || [0, []]; z[0] += hyp(XY[a][0] - XY[b][0], XY[a][1] - XY[b][1]); z[1].push(a, b); len.set(k, z); }
    const road = new Set(); for (const [a, , w] of prim) if (W[w].k >= 1 && W[w].k <= 5) road.add(f(a));
    for (const [k, [m, L]] of len) { if (m < 400 || road.has(k)) continue; let v = -1, best = 200; for (const i of new Set(L)) { const q = st.nearest(XY[i][0], XY[i][1], best); if (!q) continue; const [a, b] = prim[st.o[q.id]], d = hyp(XY[a][0] + q.t * (XY[b][0] - XY[a][0]) - XY[i][0], XY[a][1] + q.t * (XY[b][1] - XY[a][1]) - XY[i][1]); if (d < best) { best = d; v = i; } } if (v >= 0) link(v, best + 1); } }
  { const o = []; prim.forEach((p, i) => { const s = splits.get(i); if (!s) return o.push(p); let a = p[0]; for (const [, u] of s.sort((x, y) => x[0] - y[0])) { if (a !== u) o.push([a, u, p[2]]); a = u; } if (a !== p[1]) o.push([a, p[1], p[2]]); }); prim = o.concat(extra); }
  // keep the biggest connected piece
  { const up = Int32Array.from(XY, (_, i) => i), f = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (const [a, b] of prim) up[f(a)] = f(b); const c = new Map(); for (const [a] of prim) inc(c, f(a)); let big = -1, m = 0; for (const [k, v] of c) if (v > m) { m = v; big = k; } prim = prim.filter(p => f(p[0]) === big); }
  const adj = new Map(), put = (v, i) => { const l = adj.get(v); l ? l.push(i) : adj.set(v, [i]); }; prim.forEach(([a, b], i) => { put(a, i); put(b, i); });
  const isj = new Set(); for (const [v, l] of adj) if (l.length !== 2 || W[prim[l[0]][2]].key !== W[prim[l[1]][2]].key) isj.add(v);
  const used = new Uint8Array(prim.length); let E = []; const D = (a, b) => hyp(XY[a][0] - XY[b][0], XY[a][1] - XY[b][1]);
  const walk = (v, q) => { let ch = [v], h = [0, 0, 0, 0], cur = v, ce = q, d = 0; const w0 = prim[q][2], end = () => E.push({ c: ch, w: w0, h }); while (true) { used[ce] = 1; const [a, b, w] = prim[ce], fwd = a === cur, nx = fwd ? b : a, l = D(cur, nx), sd = W[w].sd; h[0] += l * (sd[fwd ? 0 : 1] === 1); h[1] += l * (sd[fwd ? 0 : 1] === 2); h[2] += l * (sd[fwd ? 1 : 0] === 1); h[3] += l * (sd[fwd ? 1 : 0] === 2); d += l; cur = nx; ch.push(cur); if (isj.has(cur)) break; if (d > 500) { end(); ch = [cur]; h = [0, 0, 0, 0]; d = 0; } const es = adj.get(cur); ce = es[0] === ce ? es[1] : es[0]; if (used[ce]) break; } if (ch.length > 1 && (ch[0] !== ch.at(-1) || ch.length > 3)) end(); };
  for (const v of isj) for (const q of adj.get(v)) if (!used[q]) walk(v, q);
  for (const e of E) e.L = plen(e.c.map(i => XY[i]));
  for (let r = 0; r < 4; r++) { const d = new Map(); for (const e of E) { inc(d, e.c[0]); inc(d, e.c.at(-1)); } E = E.filter(e => !((d.get(e.c[0]) === 1 || d.get(e.c.at(-1)) === 1) && [0, 2, 7, 8].includes(W[e.w].k) && e.L < 90 && !W[e.w].tr)); }
  E = E.filter(e => e.L > 0); tell(.76, 'Scoring streets'); await pause(0);
  // look at what's around each piece
  const funG = new Map(), FUN = S('cafe', 'restaurant', 'bar', 'pub', 'ice_cream', 'museum', 'gallery', 'attraction', 'artwork', 'viewpoint', 'historic', 'theatre', 'library'); for (const p of ptsRaw) if (FUN.has(p[0])) { const k = Math.floor(p[2] / 130) * 100003 + Math.floor(p[3] / 130); funG.has(k) ? funG.get(k).push(p) : funG.set(k, [p]); }
  const funN = (x, y) => { let c = 0; const i = Math.floor(x / 130), j = Math.floor(y / 130); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const p of funG.get(a * 100003 + b) || []) if (hyp(p[2] - x, p[3] - y) <= 130) c++; return c; };
  const roadS = new Segs(40); E.forEach((e, i) => { const k = W[e.w].k; if (k === 1 || (k >= 3 && k <= 6)) roadS.line(e.c.map(v => XY[v]), i); });
  const cross = (s, i, x, y, X, Y) => { const a = s[i], b = s[i + 1], c = s[i + 2] - a, d = s[i + 3] - b, ex = X - x, ey = Y - y, z = ex * d - ey * c; if (Math.abs(z) < 1e-9) return -1; const t = ((a - x) * d - (b - y) * c) / z, u = ((a - x) * ey - (b - y) * ex) / z; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1; };
  let ei = 0; for (const e of E) {
    if (++ei % 3000 === 0) { tell(.76 + .1 * ei / E.length, 'Scoring streets'); await pause(0); }
    const G = e.g = e.c.map(v => XY[v]), w = W[e.w], pp = along(G, e.L, fracs(Math.max(2, Math.floor(e.L / 30) + 1))); let pin = 0, pnr = 0, wf = 0, inf = 0, ld = 0;
    for (const [x, y] of pp) { const i = Tg.has(x, y); pin += i; pnr += i || gEdge.within(x, y, 28); wf += waterS.within(x, y, 80); inf += Ti.has(x, y); ld += hwyS.within(x, y, 60); }
    const n = pp.length; e.pin = pin / n; e.pnr = pnr / n; e.wf = wf / n; e.inf = inf / n; e.loud = ld / n; const road = w.k === 1 || (w.k >= 3 && w.k <= 6); e.side = 0; e.h2 = [0, 0];
    if (road) {
      const q = along(G, e.L, fracs(Math.max(2, Math.floor(e.L / 20) + 1), .2, .8)); e.side = q.filter(p => sw.within(p[0], p[1], 20)).length / q.length;
      if (e.side) { // sidewalks drawn on the map: which side are they on
        const s = along(G, e.L, fracs(Math.max(3, Math.floor(e.L / 15) + 1), .12, .88));
        for (const z of [0, 1]) { let hit = 0; for (const [x, y, a] of s) { const m = z ? -1 : 1, nx = -Math.sin(a) * m, ny = Math.cos(a) * m, X = x + nx * 22, Y = y + ny * 22; let best = 2; sw.each(x + nx * 11, y + ny * 11, 12, id => { const i = id * 4, S_ = sw.s, an = Math.atan2(S_[i + 3] - S_[i + 1], S_[i + 2] - S_[i]); let df = Math.abs(an - a) % Math.PI; df = Math.min(df, Math.PI - df); if (df > .52) return; const t = cross(S_, i, x + nx * 2.5, y + ny * 2.5, X, Y); if (t >= 0 && t < best) best = t; }); if (best > 1) continue; const d = 2.5 + best * 19.5; if (!roadS.each(x + nx * d / 2, y + ny * d / 2, d / 2, id => roadS.o[id] !== ei - 1 && cross(roadS.s, id * 4, x + nx * d * .12, y + ny * d * .12, x + nx * d, y + ny * d) >= 0)) hit++; } e.h2[z] = hit / s.length; }
      }
    }
  }
  // heights
  tell(.87, 'Measuring hills'); const Z = 13, sc = 2 ** Z, tile = ([x, y]) => { const lo = x / KX + LO, la = (y / KY + LA) * Math.PI / 180; return [(lo + 180) / 360 * sc, (1 - Math.asinh(Math.tan(la)) / Math.PI) / 2 * sc]; };
  const use = [...new Set(E.flatMap(e => [e.c[0], e.c.at(-1)]))], need = new Map(), tc = use.map(v => { const [a, b] = tile(XY[v]); need.set(Math.floor(a) + '/' + Math.floor(b), null); return [a, b]; });
  { const q = [...need.keys()]; let n = 0; await Promise.all(Array.from({ length: 6 }, async () => { for (let k; (k = q.shift());) { for (let i = 0; ; i++) try { need.set(k, await opt.tile(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${k}.png`)); break; } catch (e) { if (i > 2) throw new Error('hills'); await pause(800); } tell(.87 + .1 * ++n / need.size, 'Measuring hills'); } })); }
  const el = tc.map(([a, b]) => { const T = need.get(Math.floor(a) + '/' + Math.floor(b)), at = (x, y) => T[Math.max(0, Math.min(255, y)) * 256 + Math.max(0, Math.min(255, x))], px = a % 1 * 256 - .5, py = b % 1 * 256 - .5, x = Math.floor(px), y = Math.floor(py); let s = 0, ws = 0; for (let i = -1; i <= 2; i++) for (let j = -1; j <= 2; j++) { const g = Math.exp(-((x + i - px) ** 2 + (y + j - py) ** 2) / 1.2); s += g * at(x + i, y + j); ws += g; } return Math.max(0, s / ws); });
  // write it out in the app's format
  tell(.98, 'Finishing'); const idn = new Map(use.map((v, i) => [v, i])), names = [''], ni = new Map([['', 0]]), nm = s => { if (!ni.has(s)) { ni.set(s, names.length); names.push(s); } return ni.get(s); }, C = { a: [], b: [], g: [], l: [], k: [], n: [], f: [], q: [], v: [], w: [], z: [], h: [] }, dg = new Map(), rc = new Map(), pth = new Set(), tr = new Map();
  for (const e of E) { const k = W[e.w].k; for (const v of [e.c[0], e.c.at(-1)]) if (k >= 1 && k <= 6 && k !== 2) { inc(dg, v); rc.set(v, Math.max(rc.get(v) || 0, k)); } else if (k === 0) pth.add(v); }
  // counts sit on their own road lines, so match a street to the line running along it
  const CT = await cars, carS = new Segs(60), cl = []; for (const [v, sh, p] of CT || []) { const g = p.map(z => P({ lon: z[0], lat: z[1] })); if (g.length > 1) carS.line(g, cl.push([v, sh]) - 1); }
  const traffic = (e, k) => { // most of the street has to lie beside the same count
    if (!CT || k < 1 || k > 6 || k === 2) return [0, 0]; const got = new Map(), F = fracs(5), q = carS.s;
    for (const [x, y, a] of along(e.g, e.L, F)) { let b = 22, o = -1; carS.each(x, y, 22, id => { const d = carS.d(id, x, y), h = Math.atan2(q[id * 4 + 3] - q[id * 4 + 1], q[id * 4 + 2] - q[id * 4]); if (d < b && Math.abs(Math.sin(h - a)) < .42) { b = d; o = carS.o[id]; } }); if (o >= 0) got.set(cl[o][0], [(got.get(cl[o][0])?.[0] || 0) + 1, cl[o][1]]); }
    let n = 0, m = null; for (const [v, [c, sh]] of got) { n += c; if (!m || c > m[2]) m = [v, sh, c]; } return n >= 3 && m[0] <= [0, 8e3, 0, 25e3, 45e3, 7e4, 9e4][k] ? [m[0], m[1]] : [0, 0]; }; // a side street showing highway numbers is a mismatch
  // A path with no surface recorded takes the survey's, if one follows it. If none does, it is probably paved only where nearly all paths of its kind on this map are, and the route says it's a guess.
  const sv = await survey, svS = surveyLines(sv.L, P), kindP = pathKinds(E.filter(e => W[e.w].k === 0).map(e => [W[e.w].t, e.L]));
  for (const e of E) {
    const { t, k, tr: T, uns, s } = W[e.w], P2 = simplify(e.g, 1.5).map(p => [Math.round(p[0] * 2), Math.round(p[1] * 2)]), d = []; for (let i = 1; i < P2.length - 1; i++) d.push(P2[i][0] - P2[i - 1][0], P2[i][1] - P2[i - 1][1]);
    C.a.push(idn.get(e.c[0])); C.b.push(idn.get(e.c.at(-1))); C.g.push(d.length ? d : 0); C.l.push(Math.round(e.L * 10) / 10); C.k.push(k); C.n.push(nm(t.name || ''));
    const h = [0, 1].map(z => e.h[z * 2] >= .6 * e.L ? 1 : e.h[z * 2 + 1] >= .6 * e.L ? 2 : 0).map((v, z) => v !== 1 && e.h2[z] >= .5 ? 1 : v), sws = t.sidewalk || t['sidewalk:both'] || '', road = k === 1 || (k >= 3 && k <= 6);
    const sd = !(k >= 1 && k <= 6) ? 0 : /^(both|left|right|yes|separate)$/.test(sws) || e.side >= .4 || (road && h.includes(1)) ? 0 : k === 2 ? 1 : k === 1 && s < 40 && !(h[0] === 2 && h[1] === 2) ? 1 : 2;
    const own = k === 0 ? fillBy(svS, t, e.g, e.L) : '', guess = !t.surface && k === 0 && !own && likely(kindP, t), sf_ = SVTAG[own] || t.surface || (guess ? 'asphalt' : undefined), sf = /^(dirt|grass)$/.test(own) ? T && own === 'dirt' && SOFT.test(t.name || '') ? 3 : 2 : [1, 3, 4, 5, 8].includes(k) && !/^(gravel|dirt|unpaved|compacted)$/.test(sf_ || '') ? 0 : PAVED.has(sf_) ? 0 : /^(sett|cobblestone|unhewn_cobblestone)/.test(sf_ || '') ? 1 : PACK.has(sf_) || (T && sf_ !== 'unpaved' && (sf_ || t.highway === 'cycleway')) ? 3 : k === 0 || sf_ ? 2 : 0, lit = { yes: 1, no: 2 }[t.lit] || 0;
    C.f.push(sd | lit << 2 | sf << 4 | (k !== 8 && e.inf > .5 && !T) << 8 | uns << 9 | T << 10 | !!t.bridge << 11 | T << 12 | (s >= 45 && k >= 1) << 13 | +((sf === 2 || sf === 3) && (!sf_ || sf_ === 'unpaved')) << 14 /* no surface, or "unpaved" alone, says nothing about the footing: unknown, never a guess */ | +(sf === 3 && /^(dirt|ground)$/.test(sf_ || '')) << 15 /* firm dirt on an old aqueduct or rail line: "Packed dirt", not gravel */ | +guess << 16);
    const m = along(e.g, e.L, [.5])[0], nf = funN(m[0], m[1]); C.q.push(Math.round(Math.max(e.pin, e.pnr * (k ? .8 : 1)) * 9) * 40 + Math.round(e.wf * 9) * 4 + Math.min(3, (nf >= 2) + (nf >= 5) + (nf >= 10)));
    const [vd, sh] = traffic(e, k); C.v.push(Math.round(vd / 100)); C.w.push(sh); C.z.push(+(k !== 8 && e.loud > .5)); C.h.push(road ? h[0] | h[1] << 2 : 0);
    if (T && t.name) { const key = t.name.replace(/^The /, ''); let a = tr.get(key); if (!a) tr.set(key, a = { L: 0, s: {}, c: 0, S: new Segs(60), m, K: newKind(), N: new Set() }); addKind(a.K, t, e.L, t.highway); const l = { 0: 'paved', 2: 'dirt', 3: 'packed gravel' }[sf]; a.L += e.L; a.s[l] = (a.s[l] || 0) + e.L; a.c += Math.abs(el[idn.get(e.c[0])] - el[idn.get(e.c.at(-1))]); a.S.line(e.g); a.N.add(e.c[0]).add(e.c.at(-1)); }
  }
  C.t = stopMarks(E.map((e, i) => ({ a: C.a[i], b: C.b[i], P: e.g, L: e.L, n: C.n[i], k: C.k[i] })), stops, ones);
  const sigS = new Segs(60); for (const [x, y] of sig) sigS.add(x, y, x, y);
  const nodes = { x: use.map(v => Math.round(XY[v][0] * 2)), y: use.map(v => Math.round(XY[v][1] * 2)), e: el.map(v => Math.round(v * 2)), s: use.map(v => (dg.get(v) || 0) >= 3 || ((dg.get(v) || 0) >= 2 && rc.get(v) >= 3 && pth.has(v)) ? sigS.within(XY[v][0], XY[v][1], 28) ? 2 : 1 : 0) };
  // places, trailheads, tracks, drawing layers
  const nameS = new Segs(100); E.forEach((e, i) => { if (W[e.w].k >= 1 && W[e.w].k <= 5 && W[e.w].t.name) nameS.line(e.g, i); }); const by = (x, y) => { const q = nameS.nearest(x, y, 1500); return q ? W[E[nameS.o[q.id]].w].t.name : ''; };
  for (const k of ['toilets', 'parking']) for (const p of A[k] || []) ptsRaw.push([k, p.n, (p.b[0] + p.b[2]) / 2, (p.b[1] + p.b[3]) / 2, p.t]);
  for (const z of opt.known || []) { const [x, y] = P({ lat: z.at[0], lon: z.at[1] }); if (!z.no && Math.abs(x) < half && Math.abs(y) < half) ptsRaw.unshift(['parking', z.n, x, y, { info: z.info || '', reach: 400 }]); }
  for (const [n, la, lo] of await heads || []) { const [x, y] = P({ lat: la, lon: lo }); if (Math.abs(x) < half && Math.abs(y) < half && !ptsRaw.some(p => (p[0] === 'parking' || p[0] === 'trailhead') && !SHUT.test(p[4].access || '') && hyp(p[2] - x, p[3] - y) < 200)) ptsRaw.push([isLot(n) ? 'parking' : 'trailhead', n, x, y, { reach: 200 }]); }
  const trNear = new Segs(60); for (const e of E) if (W[e.w].tr) trNear.line(e.g); const places = [];
  for (const [a, n, x, y, t] of ptsRaw) { const k = { drinking_water: 0, toilets: 1, cafe: 2, viewpoint: 3, parking: 4, trailhead: 4 }[a]; if (k == null || /^(private|customers|no|permit)$/.test(t.access || '') || (k === 2 && !n) || (k === 4 && !trNear.within(x, y, t.reach || 130))) continue; places.push([k, n || (k === 4 ? (a === 'trailhead' ? 'Trailhead by ' : 'Lot by ') + (by(x, y) || 'the trail') : ''), Math.round(x), Math.round(y), ...(k === 4 ? [t.info ?? lotInfo(t), a === 'trailhead' ? .5 : 0, t.reach || 130] : [])]); }
  places.sort((a, b) => (a[5] || 0) - (b[5] || 0)); // lots before trailheads that have none listed
  // public lots away from any trail, as somewhere sure to park when a trail has no lot of its own
  const lots = []; for (const [a, n, x, y, t] of ptsRaw) if (a === 'parking' && lots.length < 60 && Math.abs(x) < half && Math.abs(y) < half && !/^(private|customers|no|permit)$/.test(t.access || '') && !trNear.within(x, y, 130) && lots.every(z => hyp(x - z[1], y - z[2]) > 150)) lots.push([n || 'Lot by ' + (by(x, y) || 'the road'), Math.round(x), Math.round(y), t.info ?? lotInfo(t)]);
  // Where a trail meets a public road is a way in when no lot is on the map. The fourth value marks it 1: a car can get there, parking isn't confirmed. An official trailhead with no lot listed is .5, and a lot 0.
  const noPark = (n, x, y) => (opt.known || []).find(z => z.no && z.n === n && hyp(...P({ lat: z.at[0], lon: z.at[1] }).map((v, i) => v - [x, y][i])) < 1500)?.info;
  const rdN = new Map(), lkN = new Map(); for (const e of E) { const w = W[e.w], u = e.c[0], v = e.c.at(-1); if (w.k === 8) { lkN.set(u, v); lkN.set(v, u); } else if (w.k === 1 || (w.k >= 3 && w.k <= 5)) for (const q of [u, v]) if (!rdN.get(q)) rdN.set(q, w.t.name || ''); }
  const trails = []; for (const [n, a] of tr) { if (a.L < 1500) continue; const starts = []; for (const p of places) if (p[0] === 4 && a.S.within(p[2], p[3], p[6]) && starts.every(z => hyp(p[2] - z[1], p[3] - z[2]) > (z[3] || p[5] ? 500 : 200))) starts.push([p[1], p[2], p[3], p[5], 0, p[4]]); for (const z of [...a.N].map(v => [rdN.get(v) ?? rdN.get(lkN.get(v)), v]).filter(z => z[0] != null).sort((x, y) => !x[0] - !y[0])) { const [x, y] = XY[z[1]]; if (starts.length < 8 && starts.every(q => hyp(x - q[1], y - q[2]) > 500)) starts.push([z[0] || 'the road', Math.round(x), Math.round(y), 1, 0, noPark(z[0], x, y) || '']); } trails.push({ n, mi: Math.round(a.L / 160.9344) / 10, s: Object.entries(a.s).sort((x, y) => y[1] - x[1]).filter(z => z[1] > .15 * a.L).slice(0, 2).map(z => z[0]), ft: Math.round(a.c * 3.281 / (a.L / 1609.344)), starts, fee: 0, ...kindOf(a.K), x: Math.round(a.m[0]), y: Math.round(a.m[1]) }); } trails.sort((a, b) => b.mi - a.mi);
  const flat = (r, tol) => { const s = simplify([...r, r[0]], tol).slice(0, -1); return s.length > 2 ? s.flatMap(p => [Math.round(p[0]), Math.round(p[1])]) : null; }, turn = (r, ccw) => ringArea(r) > 0 === ccw ? r : r.slice().reverse(), out = (L, tol, mn) => L.filter(p => p.a >= mn).map(p => [flat(turn(p.o, true), tol), ...p.h.filter(h => Math.abs(ringArea(h)) > mn).map(h => flat(turn(h, false), tol))].filter(Boolean)).filter(g => g.length), ln = (L, tol) => L.map(g => simplify(g, tol).flatMap(p => [Math.round(p[0]), Math.round(p[1])]));
  const parkNames = all('park', 'nature_reserve', 'cemetery', 'golf_course', 'water').filter(p => p.n && p.a > 40000).map(p => { let x = (p.b[0] + p.b[2]) / 2, y = (p.b[1] + p.b[3]) / 2; if (!inPolyg(p, x, y)) { const q = p.o[0]; [x, y] = q; } return [p.n, Math.round(x), Math.round(y), Math.round(p.a), +(p.t.natural === 'water' || !!p.t.waterway)]; });
  const TR = tracks.filter(([, , , t]) => !(t.athletics && t.athletics !== 'running')).filter(([, , , t]) => /running|athletics/.test(t.sport || '') || (!t.sport && !/^(gravel|dirt|grass|sand)$/.test(t.surface || ''))).map(([n, x, y, t, ov]) => { const sc = n ? null : all('school', 'college', 'university').find(p => p.n && inPolyg(p, x, y)), pk = green.find(p => inPolyg(p, x, y)); let b = null; for (const p of parkNames) { const d = hyp(p[1] - x, p[2] - y); if (d < Math.max(350, Math.sqrt(p[3]) * .7) && (!b || d < b[0])) b = [d, p[0]]; } return [n || sc?.n || (b ? 'Track at ' + b[1] : by(x, y) ? 'Track near ' + by(x, y) : 'Running track'), x, y, t.access || (t.sport ? '' : 'unconfirmed'), ov, sc ? 's' : pk ? 'p' : '']; });
  const H = half + 1500, near = towns.filter(t => !/historic district/i.test(t[0])).map(t => [t[0], hyp(t[1], t[2]) + [0, 0, 500, 1500][t[3]] - (t[3] === 0 ? 2000 : 0) + (t.sub ? 1e4 : 0)]).sort((a, b) => a[1] - b[1])[0];
  return { graph: { names, nodes, edges: C }, map: { nz: 1, sv: sv.miss, land: [[[-H, -H, H, -H, H, H, -H, H]]], parks: out(green, 8, 3000), closed: out(closed, 8, 4000), lakes: out(water, 7, 5000), parkNames, places, lots, trails, runs, tracks: TR, cars: CT ? COUNTS : 0, towns, peaks, stations: await rides || undefined, streams: ln([...streams, ...shore], 6), rail: ln(rail, 5), hwy: ln(hwy, 4), origin: [LO, LA, KX, KY], date: new Date().toISOString().slice(0, 10), town: near ? near[0] : '' } };
}
if (typeof module !== 'undefined') module.exports = { surveyed, build, around, lotsBy, heights, trailLots, official, lotInfo, tidy, stations, oval, wide, counts, download, simplify, rings, sidesOf, mph, stopMarks };
else {
  const tile = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(256, 256), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); const d = x.getImageData(0, 0, 256, 256).data, o = new Float32Array(65536); for (let i = 0; i < 65536; i++) o[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768; return noHoles(o); };
  onmessage = async ({ data: m }) => { try { if (m.stations) return postMessage({ r: await stations(m.stations, { fetch: (...a) => fetch(...a) }) }); if (m.along) return postMessage({ r: await trailLots(m.along, m.center, m.box, m.near, { known: m.known, fetch: (...a) => fetch(...a) }) }); if (m.lotsBy) return postMessage({ r: await lotsBy(m.lotsBy, m.names, { known: m.known, fetch: (...a) => fetch(...a) }) }); if (m.heights) return postMessage({ r: await heights(m.heights, { tile }) }); if (m.around) return postMessage({ r: await around(m.center, m.around, { fetch: (...a) => fetch(...a), tile, progress: (p, t) => postMessage({ p, t }) }) }); if (m.wide) return postMessage({ r: await wide(m.center, m.wide, { fetch: (...a) => fetch(...a) }) }); const r = await build(m.center, m.half, { known: m.known, fetch: (...a) => fetch(...a), tile, progress: (p, t) => postMessage({ p, t }) }); postMessage({ r }); } catch (e) { postMessage({ err: String(e && e.message || e) }); } };
}
