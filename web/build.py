"""Turn the Claude artifact's app files into the website.
usage: build.py <artifact app folder> <maplibre dist folder> <output folder>
Every patch must match exactly once, so a changed app fails loudly instead of half-patching."""
import sys, json, shutil, hashlib, pathlib
src, gl, out = map(pathlib.Path, sys.argv[1:4]); here = pathlib.Path(__file__).parent
shutil.rmtree(out, ignore_errors=True); shutil.copytree(src, out); (out / 'vendor').mkdir()
for f in ('maplibre-gl.mjs', 'maplibre-gl-shared.mjs', 'maplibre-gl-worker.mjs', 'maplibre-gl.css'): shutil.copy(gl / f, out / 'vendor' / f)
shutil.copy(gl.parent / 'LICENSE.txt', out / 'vendor' / 'maplibre-LICENSE.txt')
# The Street View key is public by design and locked to the site's address in Google Cloud. No file, no Street View.
kf = here / 'streetview-key.txt'; KEY = kf.read_text().strip() if kf.exists() else ''
assert not KEY or all(c.isalnum() or c in '-_' for c in KEY), 'odd key'
def patch(name, reps):
    s = (out / name).read_text()
    for a, b in reps:
        assert s.count(a) == 1, f'{name}: {s.count(a)} matches for {a[:70]!r}'
        s = s.replace(a, b)
    (out / name).write_text(s)
ico = lambda d: f'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">{d}</svg>'
patch('index.html', [
  ('<link rel="stylesheet" href="https://fonts', '<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png"><meta name="theme-color" content="#13201b"><meta name="referrer" content="strict-origin-when-cross-origin"><link rel="stylesheet" href="vendor/maplibre-gl.css"><link rel="stylesheet" href="https://fonts'),
  ('#credit a{color:inherit}\n', '''#credit a{color:inherit}
#gl{position:absolute!important;inset:0}#gl:not([hidden])~#credit{background:var(--bg);color:var(--ink);padding:0 6px;border-radius:6px;font-size:12px;right:4px;bottom:4px}.top .bar{display:flex;gap:8px}.top .bar input{flex:1}.top .bar button{flex:none;width:46px;height:46px;border:0;border-radius:10px;background:var(--bg);box-shadow:0 1px 6px #0004;display:grid;place-items:center;padding:0}.top .bar button[aria-pressed=true]{background:var(--ink);color:var(--bg)}
#nav{position:absolute;left:12px;right:88px;top:70px;max-width:420px;background:var(--bg);border-radius:12px;box-shadow:0 2px 10px #0005;padding:10px 14px;z-index:2;display:grid;gap:1px}#nav b{font:700 22px/1.15 "Barlow Semi Condensed",Barlow,sans-serif}
.mkbar i{display:block;height:12px;border-radius:6px;background:var(--soft);overflow:hidden;margin:18px 0 10px}.mkbar i b{display:block;height:100%;background:var(--red);transition:width .3s}#mk .num{font-size:28px;margin-inline-end:8px}
#look{border-radius:14px;overflow:hidden;background:var(--soft);height:min(46vh,340px);margin:10px 0}#look iframe,#sv iframe{width:100%;height:100%;border:0;display:block}#sv{position:fixed;inset:0;z-index:9;background:var(--bg);display:flex;flex-direction:column}#sv iframe{flex:1}.svbar{display:flex;align-items:center;gap:16px;padding:max(8px,env(safe-area-inset-top)) 8px 8px 16px}.svbar b{flex:1}.svbar a{color:inherit}.svbar .x{width:46px;height:46px;border:0;background:none;font-size:28px;color:inherit}
.pics{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x proximity;margin:8px -16px;padding:0 16px}.pics a{flex:0 0 72%;max-width:280px;scroll-snap-align:center;color:inherit;text-decoration:none;font-size:14px}.pics img{display:block;width:100%;height:170px;object-fit:cover;border-radius:12px;background:var(--soft);margin-bottom:4px}.pics b,.pics span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pics span{color:var(--dim)}
'''),
  ('<div id="map"><canvas', '<div id="map"><div id="gl" hidden></div><canvas'),
  ('<input id="q" type="search" placeholder="Start: park, café or street & street" autocomplete="off" aria-label="Search for a start or a place">', '<div class="bar"><input id="q" type="search" placeholder="Start: any address or park" autocomplete="off" aria-label="Search for a start or a place"><button id="mapsel" aria-pressed="false" aria-label="Change map style">' + ico('<path d="M12 3 2 8l10 5 10-5zM2 12.5l10 5 10-5M2 17l10 5 10-5"/>') + '</button><button id="me" aria-pressed="false" aria-label="Show where I am">' + ico('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/>') + '</button></div>'),
  ('<div id="xc" hidden></div>', '<div id="nav" role="status" hidden></div>\n<div id="xc" hidden></div>'),
  ('<main id="sheet">', '<div id="sv" role="dialog" aria-label="Street View" hidden></div><main id="sheet">'),
  ('<script src="app.js">', '<script src="shim.js"></script><script src="app.js">'),
])
patch('app.js', [
  ("U(); cx.fillStyle = C.water; cx.fillRect(0, 0, vw, vh); T(); cx.lineCap", "const own = !web, photo = web === 'photo'; U(); if (own) { cx.fillStyle = C.water; cx.fillRect(0, 0, vw, vh); } else { cx.clearRect(0, 0, vw, vh); syncWeb(); } T(); cx.lineCap"),
  ("  cx.fillStyle = C.land; cx.fill(base.land, 'evenodd');", "  const FR = M.nz ? 'nonzero' : 'evenodd'; if (own) { cx.fillStyle = C.land; cx.fill(base.land, FR);"),
  ("cx.fill(base.closed, 'evenodd')", "cx.fill(base.closed, FR)"),
  ("cx.fill(base.parks, 'evenodd');\n", "cx.fill(base.parks, FR); }\n"),
  ("  if (shade) {", "  if (shade && own) {"),
  ("  cx.fillStyle = C.water; cx.fill(base.lakes, 'evenodd');", "  if (own) { cx.fillStyle = C.water; cx.fill(base.lakes, FR);"),
  ("cx.stroke(base.streams);", "cx.stroke(base.streams); }"),
  ("  one(base.rail, C.rail,", "  if (own) one(base.rail, C.rail,"),
  ("; one(base.rail, C.land,", "; if (own) one(base.rail, C.land,"),
  ("  if (scale > .09) st(1, C.case,", "  if (own) { if (scale > .09) st(1, C.case,"),
  ("  if (scale > .07) st(0, C.path, px([.7, 2.5, 3]), [5, 3]);", "  if (scale > .07) st(0, C.path, px([.7, 2.5, 3]), [5, 3]); }"),
  ("if (quiet) { cx.globalAlpha = scale < .15 ? .5 : .22;", "if (quiet && !photo) { cx.globalAlpha = scale < .15 ? .5 : .22;"),
  ("const lab = (t, x, y, a, f, col) => {", "const lab = (t, x, y, a, f, col) => { if (!own && !photo) return false;"),
  ("  if (dragPt) { dot(dragPt[0], dragPt[1], 11, C.red, C.bg); }\n", "  if (dragPt) { dot(dragPt[0], dragPt[1], 11, C.red, C.bg); }\n  drawMe();\n"),
  ("placeholder=\"Name, like Kingston house\"", "placeholder=\"Name, like Home\""),
  ("'<p>Loops you save will show up here with your notes.</p>'}`; }", "'<p>Loops you save will show up here with your notes.</p>'}<p class=\"dim\">Saved on this device only.</p><button class=\"txt\" data-w=\"backup\" style=\"margin-inline-end:20px\">Copy to another device</button><button class=\"txt\" data-w=\"restore\">Add from a file</button>`; }"),
  # photos move up, above the terrain, with Street View on the page when there's a key
  ("  <h2>Photos</h2><ul class=\"list\">${spots(r).map(([d, w]) => `<li><b>Mile ${(d / MI).toFixed(1)}: ${esc(w)}</b><br>${pics(r, d)}</li>`).join('')}</ul>\n", ""),
  ("  <h2>Terrain and hills</h2>", "  <h2>Photos</h2>${lookBox(r) || `<ul class=\"list\">${spots(r).map(([d, w]) => `<li><b>Mile ${(d / MI).toFixed(1)}: ${esc(w)}</b><br>${pics(r, d)}</li>`).join('')}</ul>`}<div id=\"webpics\"></div>\n  <h2>Terrain and hills</h2>"),
  # spoken directions, where to run, trips
  ('data-a="undo">Undo</button>' + "' : ''}</div>\n", 'data-a="undo">Undo</button>' + "' : ''}</div>\n  ${spokenRow(r)}\n"),
  ('<h1>Plan a run</h1><button', '<h1>Plan a run</h1><button class="txt" data-w="where" style="margin-inline-start:auto">Where to run</button><button'),
  ("detail, saved: savedView })", "detail, saved: savedView, work: workView, where: whereView, trip: tripView, far: farView })"),
  ("const L = Object.entries(saved.routes).sort((a, b) => b[1].t - a[1].t); view.innerHTML", "const L = byTrip(Object.entries(saved.routes)); view.innerHTML"),
  ('data-a="plan">New loop</button></div>', 'data-a="plan">New loop</button></div><button class="alt" data-w="trip" style="width:100%">Plan a trip</button>'),
  ("L.map(([id, r]) => `<li><b>", "L.map(([id, r], i) => `${tripHead(L, i)}<li><b>"),
  ("  else rows.push(['How busy',", "  else { const t = r.trail > .3 && (M.trails || []).find(z => z.n.replace(/^The /, '') === (r.trailName || '').replace(/^The /, '')), w = t && (t.w ? `${t.w[0] === t.w[1] ? t.w[0] : t.w.join(' to ')} ft` : 'Not recorded'); if (REG[S.region].dyn && t) { rows.push(['Trail width', w]); if (t.lit != null) rows.push(['Trail lights', t.lit > .8 ? 'Lit' : t.lit < .2 ? 'None' : 'In places']); if (t.rough) rows.push(['Surface', 'Rough in places']); } }\n  if (!g) rows.push(['How busy',"),
  # workouts from intervals.icu
  ("function results() {\n", "function results() {\n  if (R()?.wk) return workResults();\n"),
  ("<button class=\"go\" data-a=\"find\" ${busy ? 'disabled' : ''}>${busy ? 'Looking…' : 'Find routes'}</button>", "<div class=\"row\" style=\"flex-wrap:nowrap\"><button class=\"go\" data-a=\"find\" style=\"flex:1;width:auto\" ${busy ? 'disabled' : ''}>${busy ? 'Looking…' : 'Find routes'}</button><button class=\"alt\" data-w=\"work\" style=\"flex:none;min-height:54px\">Workouts</button></div>"),
  ("  <div class=\"box\">${dl2(verdict(r)", "  ${workBox(r)}<div class=\"box\">${dl2(verdict(r)"),
  ("nx = 70, acc = 0;", "nx = 70, acc = 0; if (r.wk) workLines(r, C);"),
  ("if (acc > nx && d > 3) {", "if (acc > nx && d > 3 && !onWork(r, i)) {"),
  ("  if (r?.spot && screen !== 'plan') dot(", "  if (r?.wk && screen !== 'plan') workMarks(r, C);\n  if (r?.spot && screen !== 'plan') dot("),
  ("routes[sel] = take(r, old);", "routes[sel] = take(r, old); workKeep(routes[sel], old);"),
  ("region: S.region, t: Date.now(), map: M.date });", "region: S.region, t: Date.now(), map: M.date, ...workSave(r) });"),
  ("id: d.o, laps: q.laps })];", "id: d.o, laps: q.laps })]; if (q.wk) routes[0].wk = { ...q.wk };"),
  ("undo = []; msg = ''; screen = 'plan'; pop = null; edit = false; prep();", "undo = []; msg = ''; screen = 'plan'; pop = null; edit = false; addTracks(id); prep();"),
  # half-mile steps
  ("S.miles + +d.d)", "S.miles + d.d / 2)"), ('aria-label="One mile less"', 'aria-label="Half a mile less"'), ('aria-label="One mile more"', 'aria-label="Half a mile more"'),
  # any place, not only the three built towns
  ("function setStart(x, y, n) { ", "function setStart(x, y, n) { opening = false; "),
  ("if (!REG[S.region]) S.region = 'brooklyn';", "if (!REG[S.region] && !/^m/.test(S.region)) S.region = 'brooklyn';"),
  ("""<div class="seg" role="group" aria-label="Area">${Object.entries(REG).map(([k, r]) => `<button data-rg="${k}" aria-pressed="${k === S.region}">${r.n}</button>`).join('')}</div>""", "${regBar()}"),
  ("if (d.rg) return d.rg !== S.region && load(d.rg);", "if (d.rg) { going++; opening = false; S.auto = false; keep(); return d.rg !== S.region ? load(d.rg) : render(); }"),
  ("have[id] ||= await Promise.all([r.g, r.m]", "have[id] ||= r.dyn ? await getMap(id) : await Promise.all([r.g, r.m]"),
  ("await ask('init', { graph: G, places: M.places, circuits: M.circuits }); }", "await ask('init', { graph: G, places: M.places, circuits: M.circuits }); } if (r.dyn && LS.get('style', null) === null && navigator.onLine) setStyle('streets', true);"),
  ("    await load(S.region);\n", "    await boot();\n"),
  ("function render() { if (!G) return;", "function render() { if (!G || making) return; if (screen === 'results' || screen === 'detail') opening = false; if (opening && screen === 'plan') return openView();"),
  ("async function findLoops() {\n", "async function findLoops() {\n  if (S.drive && REG[S.region].dyn) return farFind();\n  if (!await enough()) return;\n"),
  ("REG[r.region || 'brooklyn'].n}${r.note", "(REG[r.region || 'brooklyn'] || { n: 'map not on this phone' }).n}${r.note"),
  ("<p class=\"dim\">Saved on this device only.</p>", "<p class=\"dim\">Saved on this device only.</p>${mapList()}"),
  ("(73.95 + s * ha)", "(-REG[S.region].at[1] + s * ha)"),
  ("minute: '2-digit', timeZone: 'America/New_York' })", "minute: '2-digit', timeZone: REG[S.region].dyn ? undefined : 'America/New_York' })"),
  ("if (r.bridge) o.push(", "if (r.bridge && REG[S.region].river) o.push("),
  ("encodeURIComponent(n + ' ' + REG[S.region].n + ' NY')}\">Google reviews", "encodeURIComponent(n + ' ' + REG[S.region].n + (REG[S.region].dyn ? '' : ' NY'))}\">Google reviews"),
  ("encodeURIComponent(n + ' ' + REG[S.region].n + ' NY')}\">Photos of", "encodeURIComponent(n + ' ' + REG[S.region].n + (REG[S.region].dyn ? '' : ' NY'))}\">Photos of"),
  ("const guide = n => GUIDE.find(g => g.m.test(n));", "const guide = n => { const [a, b] = REG[S.region].at; return a > 40.9 && a < 42.2 && b > -74.6 && b < -73.7 ? GUIDE.find(g => g.m.test(n)) : undefined; };"),
  ("[10, 11, 0, 1, 2].includes(new Date().getMonth())", "Math.abs(REG[S.region].at[0]) > 38.8 && [10, 11, 0, 1, 2].includes((new Date().getMonth() + (REG[S.region].at[0] < 0 ? 6 : 0)) % 12)"),
  ("// ---- start\n", (here / 'extra.js').read_text() + (here / 'places.js').read_text() + (here / 'directions.js').read_text() + (here / 'drive.js').read_text() + (here / 'trips.js').read_text() + (here / 'workouts.js').read_text() + (here / 'tracks.js').read_text().replace('__TRACKS__', (here / 'tracks.json').read_text()) + (here / 'photos.js').read_text().replace('__SVKEY__', KEY) + "// ---- start\n"),
])
patch('engine.js', [
  # stops near a route: look only at the route points around each place, which gives the same answer much faster
  ("const stops = []; for (const [t, n, x, y, q] of this.places || []) { let b = 1e9, bd = 0; for (let q = 0; q < P.length; q++) { const d = Math.hypot(P[q][0] - x, P[q][1] - y); if (d < b) { b = d; bd = cum[q]; } }",
   "const stops = [], cells = new Map(), cell = v => Math.floor(v / 70); P.forEach((p, q) => { const k = cell(p[0]) * 1e5 + cell(p[1]), c = cells.get(k); c ? c.push(q) : cells.set(k, [q]); }); for (const [t, n, x, y, q] of this.places || []) { let b = 1e9, bd = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of cells.get((cell(x) + i) * 1e5 + cell(y) + j) || []) { const d = Math.hypot(P[q][0] - x, P[q][1] - y); if (d < b || d === b && cum[q] < bd) { b = d; bd = cum[q]; } }"),
  ("Object.assign(this, { N, M, names: g.names });", "Object.assign(this, { N, M, names: g.names, trk: g.trk ?? M, tid: g.tid || [] });"),
  ("if (typeof module !== 'undefined')", (here / 'spots.js').read_text() + (here / 'long.js').read_text() + "if (typeof module !== 'undefined')"),
  ("r = m.op === 'loops' ?", "r = m.op === 'workout' ? E.workout(o, p => postMessage({ id: m.id, p })) : m.op === 'loops' ?"),
])
shutil.copy(here / 'builder.js', out / 'builder.js')
shutil.copy(here / 'shim.js', out / 'shim.js')
for n in ('icon-192.png', 'icon-512.png'): shutil.copy(here / n, out / n)
(out / 'manifest.webmanifest').write_text(json.dumps({'name': 'Good Loops', 'short_name': 'Good Loops', 'start_url': './', 'scope': './', 'display': 'standalone', 'background_color': '#13201b', 'theme_color': '#13201b', 'icons': [{'src': f'icon-{n}.png', 'sizes': f'{n}x{n}', 'type': 'image/png'} for n in (192, 512)]}))
(out / '.nojekyll').write_text('')
files = sorted(p.relative_to(out).as_posix() for p in out.rglob('*') if p.is_file() and p.name != '.nojekyll')
h = hashlib.sha256()
for f in files: h.update(f.encode() + (out / f).read_bytes())
sw = (here / 'sw.js').read_text(); h.update(sw.encode())
(out / 'sw.js').write_text(sw.replace('__VERSION__', h.hexdigest()[:12]).replace('__FILES__', json.dumps(['./'] + [f for f in files if f != 'index.html'])))
print('built', len(files) + 1, 'files, version', h.hexdigest()[:12])
