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
const MLYKEY = '__MLYKEY__', mlyGet = q => fetch('https://graph.mapillary.com/images?' + new URLSearchParams({ access_token: MLYKEY, ...q })).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => j.data || []);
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
