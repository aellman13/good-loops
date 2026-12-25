"""Turn the Claude artifact's app files into the website.
usage: build.py <artifact app folder> <maplibre dist folder> <output folder>
Every patch must match exactly once, so a changed app fails loudly instead of half-patching."""
import sys, json, shutil, hashlib, pathlib
src, gl, out = map(pathlib.Path, sys.argv[1:4]); here = pathlib.Path(__file__).parent
shutil.rmtree(out, ignore_errors=True); shutil.copytree(src, out); (out / 'vendor').mkdir()
for f in ('maplibre-gl.mjs', 'maplibre-gl-shared.mjs', 'maplibre-gl-worker.mjs', 'maplibre-gl.css'): shutil.copy(gl / f, out / 'vendor' / f)
shutil.copy(gl.parent / 'LICENSE.txt', out / 'vendor' / 'maplibre-LICENSE.txt')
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
.pics{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x proximity;margin:8px -16px;padding:0 16px}.pics a{flex:0 0 72%;max-width:280px;scroll-snap-align:center;color:inherit;text-decoration:none;font-size:14px}.pics img{display:block;width:100%;height:170px;object-fit:cover;border-radius:12px;background:var(--soft);margin-bottom:4px}.pics b,.pics span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pics span{color:var(--dim)}
'''),
  ('<div id="map"><canvas', '<div id="map"><div id="gl" hidden></div><canvas'),
  ('<input id="q" type="search" placeholder="Start: park, café or street & street" autocomplete="off" aria-label="Search for a start or a place">', '<div class="bar"><input id="q" type="search" placeholder="Start: park, café, corner" autocomplete="off" aria-label="Search for a start or a place"><button id="mapsel" aria-pressed="false" aria-label="Change map style">' + ico('<path d="M12 3 2 8l10 5 10-5zM2 12.5l10 5 10-5M2 17l10 5 10-5"/>') + '</button><button id="me" aria-pressed="false" aria-label="Show where I am">' + ico('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/>') + '</button></div>'),
  ('<div id="xc" hidden></div>', '<div id="nav" role="status" hidden></div>\n<div id="xc" hidden></div>'),
  ('<script src="app.js">', '<script src="shim.js"></script><script src="app.js">'),
])
patch('app.js', [
  ("U(); cx.fillStyle = C.water; cx.fillRect(0, 0, vw, vh); T(); cx.lineCap", "const own = !web, photo = web === 'photo'; U(); if (own) { cx.fillStyle = C.water; cx.fillRect(0, 0, vw, vh); } else { cx.clearRect(0, 0, vw, vh); syncWeb(); } T(); cx.lineCap"),
  ("  cx.fillStyle = C.land; cx.fill(base.land, 'evenodd');", "  if (own) { cx.fillStyle = C.land; cx.fill(base.land, 'evenodd');"),
  ("cx.fill(base.parks, 'evenodd');\n", "cx.fill(base.parks, 'evenodd'); }\n"),
  ("  if (shade) {", "  if (shade && own) {"),
  ("  cx.fillStyle = C.water; cx.fill(base.lakes, 'evenodd');", "  if (own) { cx.fillStyle = C.water; cx.fill(base.lakes, 'evenodd');"),
  ("cx.stroke(base.streams);", "cx.stroke(base.streams); }"),
  ("  one(base.rail, C.rail,", "  if (own) one(base.rail, C.rail,"),
  ("; one(base.rail, C.land,", "; if (own) one(base.rail, C.land,"),
  ("  if (scale > .09) st(1, C.case,", "  if (own) { if (scale > .09) st(1, C.case,"),
  ("  if (scale > .07) st(0, C.path, px([.7, 2.5, 3]), [5, 3]);", "  if (scale > .07) st(0, C.path, px([.7, 2.5, 3]), [5, 3]); }"),
  ("if (quiet) { cx.globalAlpha = scale < .15 ? .5 : .22;", "if (quiet && !photo) { cx.globalAlpha = scale < .15 ? .5 : .22;"),
  ("const lab = (t, x, y, a, f, col) => {", "const lab = (t, x, y, a, f, col) => { if (!own && !photo) return false;"),
  ("  if (dragPt) { dot(dragPt[0], dragPt[1], 11, C.red, C.bg); }\n", "  if (dragPt) { dot(dragPt[0], dragPt[1], 11, C.red, C.bg); }\n  drawMe();\n"),
  ("placeholder=\"Name, like Kingston house\"", "placeholder=\"Name, like Home\""),
  ("<h2>Photos</h2><ul", "<h2>Photos</h2><div id=\"webpics\"><p class=\"dim\">Loading photos…</p></div><ul"),
  ("'<p>Loops you save will show up here with your notes.</p>'}`; }", "'<p>Loops you save will show up here with your notes.</p>'}<p class=\"dim\">Saved on this device only.</p><button class=\"txt\" data-w=\"backup\" style=\"margin-inline-end:20px\">Copy to another device</button><button class=\"txt\" data-w=\"restore\">Add from a file</button>`; }"),
  ("// ---- start\n", (here / 'extra.js').read_text() + "// ---- start\n"),
])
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
