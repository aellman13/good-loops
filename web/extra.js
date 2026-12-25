// ---- website only: current location, following a route, map styles, photos
const metres = m => m * 3.281 < 1000 ? Math.round(m * 3.281 / 10) * 10 + ' ft' : (m / MI).toFixed(1) + ' mi';
const toXY = (la, lo) => [(lo - M.origin[0]) * M.origin[2], (la - M.origin[1]) * M.origin[3]];
let me = null, meWatch = null, meFirst = false, lastD = null, offAt = 0, awake = null, track = false;
const navEl = $('#nav'), meBtn = $('#me'), mapBtn = $('#mapsel');
// Which built area holds this spot. Areas are only known once their map has loaded, so use the area centres.
const KM = 111.132, away = (id, la, lo) => { const [a, b] = REG[id].at; return Math.hypot((la - a) * KM, (lo - b) * KM * Math.cos(a * Math.PI / 180)); };
const nearest = (la, lo) => Object.keys(REG).map(id => [id, away(id, la, lo)]).sort((a, b) => a[1] - b[1])[0];
function nearNode(x, y) { const n = G.nodes; let b = 1e9; for (let i = 0; i < n.x.length; i++) { const d = Math.hypot(n.x[i] / 2 - x, n.y[i] / 2 - y); if (d < b) b = d; } return b; }
async function keepAwake(on) { try { if (on && !awake && document.visibilityState === 'visible') { awake = await navigator.wakeLock?.request('screen') || null; awake?.addEventListener('release', () => { awake = null; }); } else if (!on) { await awake?.release(); awake = null; } } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && meWatch != null) keepAwake(true); });
function stopMe() { if (meWatch != null) navigator.geolocation.clearWatch(meWatch); meWatch = null; me = null; lastD = null; navEl.hidden = true; meBtn.setAttribute('aria-pressed', false); keepAwake(false); draw(); }
function startMe() {
  if (!navigator.geolocation) return tip('This browser can’t share your location.');
  meFirst = track = true; lastD = null; meBtn.setAttribute('aria-pressed', true); tip('Finding you…', '', null, true); keepAwake(true);
  meWatch = navigator.geolocation.watchPosition(gotMe, e => { if (me && e.code !== 1) return; stopMe(); tip(e.code === 1 ? 'Location is off for this site. Turn it on in your browser settings.' : 'Couldn’t find you. Try again with a clear view of the sky.'); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
}
async function gotMe(p) {
  const c = p.coords; if (!G) return;
  me = { la: c.latitude, lo: c.longitude, acc: c.accuracy, h: c.speed > .5 && c.heading != null && !isNaN(c.heading) ? c.heading : null };
  if (meFirst) {
    meFirst = false; tip('');
    if (screen !== 'detail') {
      const [id, km] = nearest(me.la, me.lo);
      if (id !== S.region && km < 25 && km < away(S.region, me.la, me.lo) - 5) { try { await load(id); } catch { return tip('Couldn’t load ' + REG[id].n + '.'); } if (!me) return; }
      const [x, y] = toXY(me.la, me.lo);
      if (nearNode(x, y) > 400) { const n = REG[S.region].n; stopMe(); return tip(`You’re outside the mapped areas. The closest is ${REG[id].n}, about ${Math.round(km / 1.609)} mi away.`); }
      off = [x, y]; zoom(Math.max(scale, .15)); if (screen === 'plan') tip('You’re here.', 'Start here', () => { const q = me && toXY(me.la, me.lo); tip(''); if (q) setStart(q[0], q[1], 'your location'); }, true);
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
  const r = screen === 'detail' && !edit && R(); if (!me || !r) { navEl.hidden = true; lastD = null; return; }
  const [x, y] = toXY(me.la, me.lo), { h, d } = progress(r, x, y), T = r.cum.at(-1), slack = Math.max(40, Math.min(80, me.acc || 0));
  navEl.hidden = false;
  if (h > slack) { navEl.innerHTML = `<b class="w">${metres(h)} off the route</b><span>Head back to the colored line</span>`; if (Date.now() - offAt > 60000 && lastD != null) { offAt = Date.now(); navigator.vibrate?.([200, 100, 200]); } return; }
  offAt = 0; lastD = d;
  const turn = r.turns.find(q => q.d > d + 8), xr = r.xings.find(z => !z.light && z.d > d + 8), left = T - d;
  const next = turn && turn.d < T ? `<b>${metres(turn.d - d)}: ${esc(turn.dir)}</b>${turn.dir === 'Turn around' ? '' : `<span>onto ${esc(turn.on)}</span>`}` : `<b>${metres(left)} to the finish</b>`;
  navEl.innerHTML = `${next}${xr && xr.d - d < 200 ? `<span class="w">Busy crossing in ${metres(xr.d - d)}, no light</span>` : ''}<span class="dim">Mile ${(d / MI).toFixed(1)} of ${(T / MI).toFixed(1)}</span>`;
}
function drawMe() {
  if (!me) return; const [x, y] = toXY(me.la, me.lo), X = sx(x), Y = sy(y), blue = '#1a73e8', a = Math.min(400, me.acc * scale);
  if (a > 12) { cx.beginPath(); cx.arc(X, Y, a, 0, 7); cx.globalAlpha = .13; cx.fillStyle = blue; cx.fill(); cx.globalAlpha = 1; }
  if (me.h != null) { cx.save(); cx.translate(X, Y); cx.rotate(me.h * Math.PI / 180); cx.beginPath(); cx.moveTo(0, -19); cx.lineTo(7, -9); cx.lineTo(-7, -9); cx.closePath(); cx.fillStyle = blue; cx.fill(); cx.restore(); }
  cx.beginPath(); cx.arc(X, Y, 8, 0, 7); cx.fillStyle = blue; cx.fill(); cx.lineWidth = 3; cx.strokeStyle = '#fff'; cx.stroke();
}
meBtn.onclick = () => { if (!G) return; meWatch == null ? startMe() : me && Math.hypot(...toXY(me.la, me.lo).map((v, i) => v - off[i])) * scale > 60 ? (track = true, off = toXY(me.la, me.lo), draw()) : stopMe(); };
// ---- map styles: the app's own map, live streets, or aerial photos. The app's own map also works offline.
const STY = {
  streets: { n: 'Streets', c: '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', s: () => 'https://tiles.openfreemap.org/styles/liberty' },
  photo: { n: 'Aerial', c: 'Aerial: <a href="https://basemap.nationalmap.gov/">USGS</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', s: () => ({ version: 8, sources: { u: { type: 'raster', tiles: ['https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 16 } }, layers: [{ id: 'u', type: 'raster', source: 'u' }] }) }
};
let web = '', gmapGL = null, styTok = 0; const ownCredit = $('#credit').innerHTML;
function syncWeb() { if (!gmapGL) return; const [la, lo] = ll(...off); gmapGL.jumpTo({ center: [lo, la], zoom: Math.log2(scale * 40075016.686 * Math.cos(la * Math.PI / 180) / 512) }); }
async function setStyle(k, quiet) {
  const tok = ++styTok, back = () => { if (tok !== styTok) return; web = ''; $('#gl').hidden = true; $('#credit').innerHTML = ownCredit; mapBtn.setAttribute('aria-pressed', false); draw(); };
  if (!STY[k]) { LS.set('style', ''); return back(); }
  if (!quiet) tip('Loading ' + STY[k].n.toLowerCase() + ' map…', '', null, true);
  try {
    if (!gmapGL) { const { Map: GL } = await import('./vendor/maplibre-gl.mjs'); if (tok !== styTok) return; $('#gl').hidden = false; gmapGL = new GL({ container: 'gl', style: STY[k].s(), interactive: false, attributionControl: false, fadeDuration: 0, minZoom: 0, maxZoom: 22 }); }
    else { $('#gl').hidden = false; gmapGL.resize(); gmapGL.setStyle(STY[k].s()); }
    syncWeb();
    await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('slow')), 15000), chk = () => { if (tok !== styTok || gmapGL.isStyleLoaded() && gmapGL.areTilesLoaded()) { clearTimeout(t); gmapGL.off('idle', chk); ok(); } }; gmapGL.on('idle', chk); gmapGL.once('error', e => { if (!gmapGL.isStyleLoaded()) { clearTimeout(t); no(e.error); } }); });
    if (tok !== styTok) return; web = k; LS.set('style', k); $('#credit').innerHTML = STY[k].c; mapBtn.setAttribute('aria-pressed', true); if (!quiet) tip(STY[k].n + ' map.'); draw();
  } catch { back(); if (!quiet) tip('That map didn’t load. Back to the built-in one.'); }
}
mapBtn.onclick = () => { if (!G) return; const o = ['', 'streets', 'photo']; setStyle(o[(o.indexOf(web) + 1) % 3]); };
new ResizeObserver(() => gmapGL?.resize()).observe($('#map'));
// ---- photos near the route, from Wikimedia Commons. Loaded by the phone when the section is reached, never stored.
const picCache = new Map(), plain = h => new DOMParser().parseFromString(String(h || ''), 'text/html').body.textContent.trim().replace(/\s+/g, ' '), https = u => /^https:\/\//.test(u || '') ? u : '';
function near(la, lo) {
  const k = la.toFixed(3) + ',' + lo.toFixed(3); if (picCache.has(k)) return picCache.get(k);
  const q = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'geosearch', ggscoord: la.toFixed(5) + '|' + lo.toFixed(5), ggsradius: 300, ggslimit: 8, ggsnamespace: 6, prop: 'imageinfo', iiprop: 'url|mime|extmetadata', iiurlwidth: 480, iiextmetadatafilter: 'Artist|LicenseShortName|DateTimeOriginal' });
  const p = fetch('https://commons.wikimedia.org/w/api.php?' + q).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).map(g => ({ t: g.title.replace(/^File:|\.\w+$/g, ''), i: g.imageinfo?.[0] })).filter(g => g.i && /jpe?g|png|webp/.test(g.i.mime) && https(g.i.thumburl) && https(g.i.descriptionurl)));
  p.catch(() => picCache.delete(k)); picCache.set(k, p); return p;
}
async function photos(r) {
  const el = $('#webpics'); if (!el) return; el.dataset.on = 1; const seen = new Set(), out = [];
  try { for (const [d, w] of spots(r)) { const [x, y] = at(r, d), [la, lo] = ll(x, y); for (const g of (await near(la, lo)).slice(0, 4)) { if (seen.has(g.t) || out.length > 11) continue; seen.add(g.t); out.push([d, g]); } } } catch { if (!out.length) { if (el.isConnected) el.innerHTML = '<p class="dim">Photos didn’t load. The links below still work.</p>'; return; } }
  if (!el.isConnected) return;
  el.innerHTML = out.length ? `<div class="pics">${out.map(([d, g]) => { const m = g.i.extmetadata || {}, by = plain(m.Artist?.value).slice(0, 40), y = (plain(m.DateTimeOriginal?.value).match(/\b(19|20)\d\d\b/) || [])[0]; return `<a href="${esc(g.i.descriptionurl)}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(g.i.thumburl)}" alt="${esc(g.t)}"><b>Near mile ${(d / MI).toFixed(1)}${y ? ', ' + y : ''}</b><span>${esc([by, plain(m.LicenseShortName?.value)].filter(Boolean).join(', '))}</span></a>`; }).join('')}</div>` : '<p class="dim">No public photos near this route yet.</p>';
}
const picSeen = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && !e.target.dataset.on && R()) photos(R()); }, { root: $('#sheet'), rootMargin: '200px' });
new MutationObserver(() => { picSeen.disconnect(); const el = $('#webpics'); if (el && !el.dataset.on) picSeen.observe(el); follow(); }).observe(view, { childList: true });
// ---- saved items live in this browser only, so they can be carried to another device as a file
async function backup() { const o = { app: 'Good Loops', v: 1, saved: {} }; for (const c of COLS) o.saved[c] = saved[c]; try { await dl.save({ filename: 'good-loops-saved.json', data: JSON.stringify(o) }); } catch { tip('Couldn’t make the file here.'); } }
function restore() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { const o = JSON.parse(await i.files[0].text()); if (o.app !== 'Good Loops') throw 0; let n = 0; for (const c of COLS) for (const [id, v] of Object.entries(o.saved?.[c] || {})) { if (!/^[\w-]+$/.test(id) || !v || typeof v !== 'object') continue; if (!(id in saved[c])) n++; saved[c][id] = v; LS.set(c, saved[c]); } render(); draw(); tip(n ? `Added ${n} saved item${n === 1 ? '' : 's'}.` : 'Nothing new in that file.'); } catch { tip('That isn’t a Good Loops file.'); } }; i.click(); }
view.addEventListener('click', e => { const a = e.target.closest('button')?.dataset.w; if (a === 'backup') backup(); if (a === 'restore') restore(); });
if (LS.get('style', '')) setTimeout(() => setStyle(LS.get('style', ''), true), 1500);
