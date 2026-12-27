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
sf = here / 'share-url.txt'; SHARE = sf.read_text().strip() if sf.exists() else '' # where shared trail feedback lives; empty keeps it all on the phone
assert not SHARE or SHARE.startswith(('https://', 'http://localhost')) and not set(SHARE) & set('\'"`\\ '), 'odd address'
mf = here / 'mapillary-key.txt'; MLY = mf.read_text().strip() if mf.exists() else ''
assert not MLY or all(c.isalnum() or c in '|' for c in MLY), 'odd Mapillary key'
def patch(name, reps):
    s = (out / name).read_text()
    for a, b in reps:
        assert s.count(a) == 1, f'{name}: {s.count(a)} matches for {a[:70]!r}'
        s = s.replace(a, b)
    (out / name).write_text(s)
ico = lambda d: f'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">{d}</svg>'
patch('index.html', [
  ('content="width=device-width,initial-scale=1"', 'content="width=device-width,initial-scale=1,viewport-fit=cover"'),
  ('<link rel="stylesheet" href="https://fonts', '<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png"><meta name="theme-color" content="#13201b"><meta name="referrer" content="strict-origin-when-cross-origin"><link rel="stylesheet" href="vendor/maplibre-gl.css"><link rel="stylesheet" href="https://fonts'),
  ('#credit a{color:inherit}\n', '''#credit a{color:inherit}
#gl{position:absolute!important;inset:0}#gl:not([hidden])~#credit{background:var(--bg);color:var(--ink);padding:0 6px;border-radius:6px;font-size:12px;right:4px;bottom:4px}.top .bar{display:flex;gap:8px}.top .bar input{flex:1}.top .bar button{flex:none;width:46px;height:46px;border:0;border-radius:10px;background:var(--bg);box-shadow:0 1px 6px #0004;display:grid;place-items:center;padding:0}.top .bar button[aria-pressed=true]{background:var(--ink);color:var(--bg)}
#nav{position:absolute;left:12px;right:88px;top:70px;max-width:420px;background:var(--bg);border-radius:12px;box-shadow:0 2px 10px #0005;padding:10px 8px 10px 14px;z-index:2;display:flex;gap:6px;align-items:center}#nav[hidden]{display:none}#navt{flex:1;min-width:0;display:grid;gap:1px}#nav b{font:700 22px/1.15 "Barlow Semi Condensed",Barlow,sans-serif}
html,body,button,a,label,summary,input,select{touch-action:manipulation}input[type=range]{touch-action:pan-y}.dist{gap:8px}.dist .num{font-size:36px;min-width:58px;text-align:start;white-space:nowrap}.dist .step{flex:none;width:44px;height:44px}.dist input{flex:1;min-width:0;height:44px;margin:0}button{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.drv{grid-auto-columns:1fr;grid-template-columns:auto;align-items:center}.drv span{font-size:13px;line-height:1.15;padding:0 8px 0 9px;color:var(--dim)}.drv button{padding:0}
.unit{flex:none;width:46px;height:44px;border:1.5px solid var(--line);border-radius:10px;background:none;padding:2px;display:grid;font-size:13px;line-height:1}.unit b{display:grid;place-items:center;border-radius:7px;font-weight:600;color:var(--dim)}.unit .on{background:var(--ink);color:var(--bg)}.go small{font-size:16px;font-weight:600}.fin button{font-size:15px}.rt .park.ride b{background:none;color:inherit;font-size:18px}.fin button{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.two{flex-wrap:nowrap;gap:8px;margin:6px 0 8px}.two .alt{display:flex;align-items:center;justify-content:center;gap:7px;min-height:50px;padding:0 6px}.two [aria-pressed=true]{background:var(--ink);color:var(--bg)}.ranl{margin:0 0 6px;display:flex;gap:8px;font-size:15px;white-space:nowrap;overflow:hidden}.ranl button{border:0;background:none;padding:0;font-weight:600;flex:none}.ranl svg{vertical-align:-3px}.ranl span{overflow:hidden;text-overflow:ellipsis}#ran svg{vertical-align:-3px}
#ranq{position:fixed;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));max-width:420px;margin:auto;background:var(--bg);border-radius:14px;box-shadow:0 2px 24px #0009;padding:14px 16px 6px;z-index:8}#ranq b{display:block;font-size:18px;line-height:1.25}
.mkbar i{display:block;height:12px;border-radius:6px;background:var(--soft);overflow:hidden;margin:18px 0 10px}.mkbar i b{display:block;height:100%;background:var(--red);transition:width .3s}#mk .num{font-size:28px;margin-inline-end:8px}
#look{border-radius:14px;overflow:hidden;background:var(--soft);height:min(46vh,340px);margin:10px 0}#look iframe,#sv iframe{width:100%;height:100%;border:0;display:block}#sv{position:fixed;inset:0;z-index:9;background:var(--bg);display:flex;flex-direction:column}#sv iframe{flex:1}.svbar{display:flex;align-items:center;gap:16px;padding:max(8px,env(safe-area-inset-top)) 8px 8px 16px}.svbar b{flex:1}.svbar a{color:inherit}.svbar .x{width:46px;height:46px;border:0;background:none;font-size:28px;color:inherit}
.pics{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x proximity;margin:8px -16px;padding:0 16px}.pics a{flex:0 0 72%;max-width:280px;scroll-snap-align:center;color:inherit;text-decoration:none;font-size:14px}.pics img{display:block;width:100%;height:170px;object-fit:cover;border-radius:12px;background:var(--soft);margin-bottom:4px}.pics b,.pics span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pics span{color:var(--dim)}.bigpic{flex:1;min-height:0;display:flex;background:#000}.bigpic img{width:100%;height:100%;object-fit:contain}.piccap{display:flex;align-items:center;gap:12px;padding:8px 12px max(8px,env(safe-area-inset-bottom))}.piccap a{flex:1;text-align:center;color:var(--dim);font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.piccap button{flex:0 0 52px;width:52px;font-size:24px;line-height:1}
#lay{position:absolute;top:66px;right:12px;left:12px;max-width:350px;margin-inline-start:auto;max-height:calc(100% - 74px);overflow-y:auto;background:var(--bg);border-radius:12px;box-shadow:0 2px 12px #0006;padding:8px;z-index:5}#lay .seg button{min-height:38px}.lays{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-top:8px}.lays button{display:flex;align-items:center;justify-content:center;gap:5px;border:2px solid var(--soft);border-radius:10px;background:none;padding:0 2px;min-height:42px;font-size:14px;font-weight:600}.lays [aria-pressed=true]{background:var(--soft);border-color:var(--ink)}#lay p{display:flex;flex-wrap:wrap;justify-content:center;gap:2px 14px;margin:8px 0 2px;font-size:13px}#lay p i{display:inline-block;width:18px;height:6px;border-radius:3px;margin-inline-end:5px;vertical-align:2px}[data-s=detail] #lay{top:12px;right:66px;max-height:calc(100% - 24px)}
#map #xc{right:12px;padding:10px 14px}#map #xc p{margin:2px 0 6px}#map #xc p a{min-height:32px}#map #xc div{gap:10px}#map #xc div:empty{display:none}
.top{pointer-events:none;z-index:3}.top>*{pointer-events:auto}
.rail{top:66px}.rail[hidden],#adjm[hidden]{display:none}#adj{justify-self:end}#adjm{position:absolute;top:46px;right:0;width:max-content;display:grid;background:var(--bg);border-radius:12px;box-shadow:0 2px 12px #0006;padding:4px;z-index:4}#adjm button{box-shadow:none;height:44px;text-align:start}.keyrow{width:100%;min-height:42px;margin-top:8px;border:0;border-radius:10px;background:var(--soft);font-weight:600;font-size:14px}.kx{float:inline-end;width:40px;height:40px;margin:-8px -10px 0 8px;border:0;background:none;font-size:24px;color:var(--ink)}#key{z-index:5}.lit{font-size:15px;margin:8px 0}.lit .txt{padding:0}.pace{border-top:1px solid var(--line);margin-top:16px;padding-top:12px}.pace .row{flex-wrap:nowrap;align-items:center}.pace small{font-weight:400}
[data-s=detail] #q{display:none}[data-s=detail] .top{left:auto}[data-s=detail] .top .bar{flex-direction:column}[data-s=detail] #nav{top:12px;right:70px}
.rt h1{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;line-height:1.2}.rt h1.long{font-size:20px;white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}.rt .row:has(.long)+.sub{margin-top:0}.rt .row{flex-wrap:nowrap}.rt .sub{margin:-6px 0 4px}.rt .gist{margin:4px 0 8px}#view .gist a{margin:0;text-underline-offset:3px}
.chart{display:block;width:100%;border:0;background:none;padding:0;text-align:start}.chart #prof{height:calc(32px + var(--f)*clamp(70px,13dvh,120px))}#prof.big{height:calc(32px + var(--f)*170px)}.pfw{display:flex;align-items:center;gap:10px}.pfb{flex:none;width:46px;height:46px;border:0;border-radius:50%;padding:0;display:grid;place-items:center;background:var(--ink);color:var(--bg)}.pfc{position:relative;flex:1;min-width:0;touch-action:pan-y;cursor:pointer}.pfh{position:absolute;top:0;bottom:20px;width:3px;margin-left:-1.5px;border-radius:2px;background:var(--ink);pointer-events:none}.pfi{position:absolute;left:0;right:0;bottom:0;height:20px;display:flex;gap:6px;align-items:center;background:var(--bg);font-size:13px;line-height:20px;white-space:nowrap;pointer-events:none}.pfi[hidden]{display:none}.pfi span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}.pfi em{font-style:normal;color:var(--dim)}
.tags{display:flex;flex-wrap:wrap;gap:6px;width:100%;border:0;background:none;padding:8px 0;text-align:start}.sq{display:inline-block;width:12px;height:12px;border-radius:3px;margin-inline-end:6px;vertical-align:-1px}.sq.thin{height:5px;border-radius:2px;vertical-align:2px}.tags span{background:var(--soft);border-radius:8px;padding:3px 9px;font-size:15px}
.thumbs{display:flex;gap:6px;overflow-x:auto;margin:0 -16px 8px;padding:0 16px;scrollbar-width:none}.thumbs:empty{display:none}.thumbs::-webkit-scrollbar{display:none}.thumbs button{position:relative;flex:0 0 96px;height:68px;border:0;padding:0;border-radius:10px;overflow:hidden;background:var(--soft)}.thumbs img{width:100%;height:100%;object-fit:cover;display:block}.thumbs span{position:absolute;left:4px;bottom:4px;background:#000a;color:#fff;font-size:12px;font-weight:600;border-radius:6px;padding:1px 5px}.thumbs .svt{background:#13201b;color:#fff;font-size:13px}.thumbs .svt b{display:block;margin-top:-12px}.thumbs p{margin:0;height:68px;display:flex;align-items:center}.fx3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:4px 0 8px}.fx3>*{display:block;border:0;background:var(--soft);border-radius:10px;padding:5px 9px 6px;text-align:start;line-height:1.2;min-height:54px;color:inherit;text-decoration:none}.fx3 span{display:block;font-size:12.5px;color:var(--dim);margin-bottom:1px}.fx3 b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:15px}.fx3 .w b{color:var(--warn)}.fx3 a b{text-decoration:underline;text-underline-offset:3px}#view .fx3 a{margin:0;font-weight:inherit}.satv{flex:1;overflow:auto;background:#222;-webkit-overflow-scrolling:touch}.satv div{position:relative}.satv img,.satv svg{position:absolute;left:0;top:0;display:block;max-width:none}.satc{margin:0;padding:6px 14px max(6px,env(safe-area-inset-bottom));font-size:13px;color:var(--dim)}.thumbs .sat img{position:absolute;width:128px;height:128px;max-width:none;object-fit:fill}.thumbs .sat i{position:absolute;left:50%;top:50%;width:10px;height:10px;margin:-7px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1.5px #13201b}.secs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.secs button{height:44px;padding:0 4px;border:1.5px solid var(--line);border-radius:10px;background:none;font-weight:600;font-size:15px;white-space:nowrap}
.reci{width:20px;height:20px;vertical-align:-4px;margin-inline-end:5px;fill:#b3261e;flex:none}.reci .h{fill:#fff}.reci path{fill:none;stroke:#fff;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}.recn{margin:8px 0;font-size:14px}.rec{position:relative;border:0;background:none;padding:0;margin-inline-start:8px;color:var(--ink);font-weight:600;text-decoration:underline;text-underline-offset:3px;white-space:nowrap}.rec::after{content:'';position:absolute;inset:-12px -8px}
.cmp{table-layout:fixed;margin:0 -8px;width:calc(100% + 16px)}.cmp th,.cmp td{padding:0;white-space:nowrap;border:0;min-width:0}.cmp th{font-size:12.5px;font-weight:500;color:var(--dim);line-height:1.15;padding-bottom:6px}.cmp .watch{text-align:end;padding-inline-end:8px}.cmp td.watch{font-size:14px;font-weight:600;color:var(--warn);}.cmp td.watch span{display:flex;justify-content:flex-end}.cmp tbody{border-top:1px solid var(--line)}.cmp tbody.on{background:var(--soft)}.cmp tbody tr:first-child td{white-space:normal;padding:0}.cmp .nums td{font-size:16px;line-height:20px;padding-bottom:3px}.cmp .low .nums td:not(.watch),.cmp .low .cn b{color:var(--dim)}.ok{color:light-dark(#1b7434,#7ddb96)}.bad{color:var(--warn)}.cmp .bar{display:block;width:calc(100% - 8px);height:7px;border-radius:4px;margin:2px 0 7px}.top1{margin:2px 0 10px;font-size:15px}.bkey{display:flex;gap:14px;margin:0 0 8px;font-size:14px}.bkey .sq{height:7px;width:16px;border-radius:4px;vertical-align:2px}.wher{display:flex;gap:8px;margin:8px 0}.wher button{flex:none;min-height:46px;border-radius:23px;border:1.5px solid var(--line);background:none;padding:0 16px;font-weight:600}.wher [aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}.tag1{background:var(--soft);border-radius:8px;padding:4px 9px}.weak{border-top:1px solid var(--line)}.weak summary{color:var(--dim);font-weight:500;list-style:none;display:flex;justify-content:space-between;min-height:44px;align-items:center}.weak summary::-webkit-details-marker{display:none}.weak summary::after{content:"›";font-size:20px;color:var(--ink)}.weak[open] summary::after{transform:rotate(-90deg)}.weak[open] .shut1,.weak:not([open]) .open1{display:none}.weak+details,.cmp+details{border-top:1px solid var(--line)}
#allnum summary{text-decoration:underline;text-underline-offset:3px}
.strip{display:block;width:100%;height:13px}.strip.big{height:24px;margin-top:10px}
.cn{display:flex;gap:10px;align-items:flex-start;width:100%;min-height:34px;border:0;background:none;padding:6px 8px 1px;text-align:start}.cn i{flex:none;display:grid;place-items:center;width:24px;height:24px;margin-inline-end:-4px;border-radius:50%;border:2.5px solid;background:var(--bg);font:700 13px Barlow,sans-serif}.on .cn i{background:var(--ink);color:var(--bg)}.cn span{flex:1;min-width:0;display:flex;flex-wrap:wrap;gap:0 8px;align-items:center;min-height:24px}.cn b{font-weight:600;font-size:17px;line-height:1.25}.cn small{font-size:14px;font-weight:600}.cn em small{font:500 14px Barlow,sans-serif;margin-inline-end:5px}.cn em{white-space:nowrap;font:700 24px/1 "Barlow Semi Condensed",Barlow,sans-serif}
.wks{display:flex;gap:10px;align-items:center;background:var(--soft);border-radius:10px;padding:4px 6px 4px 12px}.wks button:first-child{flex:1;border:0;background:none;padding:0;text-align:start;min-height:44px;line-height:1.25}.wks button b,.wks button span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wks svg{margin-inline-end:6px}.wks .alt{flex:none;min-height:40px}.wks .wbar{height:20px;margin:2px 0}
.wbar{display:flex;align-items:flex-end;gap:1.5px;width:100%;height:52px;margin:10px 0 4px}.wbar i{flex:1 1 0;min-width:2px;border-radius:3px 3px 0 0}.wbar .e{height:34%}.wbar .j{height:26%}.wbar.up .f{clip-path:polygon(0 75%,100% 0,100% 100%,0 100%);border-radius:0}.wbar .f,.wkeys .f{background:#c2187a}.wbar .j,.wkeys .j{background:#f2b134}.wbar .e,.wkeys .e{background:#3d7edb}
#wscrub{position:relative;touch-action:none;cursor:pointer;margin:0 0 6px;padding:10px 0 0}#wscrub .wbar{height:58px;margin:0}.wbar.pick i{opacity:.3}.wbar.pick .cur{opacity:1}#whead{position:absolute;top:0;bottom:0;width:3px;margin-left:-1.5px;border-radius:2px;background:var(--ink);pointer-events:none}#whead::before{content:'';position:absolute;left:-5.5px;top:0;width:14px;height:14px;box-sizing:border-box;border-radius:50%;background:var(--ink);border:2.5px solid var(--bg)}
.wctl{gap:8px;margin:4px 0}.wctl .alt{display:grid;place-items:center;padding:0 10px}.wctl .alt:last-child{flex:1 0 auto}#wttl i{display:inline-block;width:16px;height:16px;border-radius:4px;margin-inline-end:8px}.wctl .on{background:var(--ink);color:var(--bg)}.wat{margin:8px 0 0}#winfo{min-height:106px}#winfo .tags{padding:6px 0}.wlk{margin:0}.wlk .txt{font-weight:600;color:inherit}
.wsay{display:flex;justify-content:space-between;gap:8px;font-size:13px;max-width:none;margin:0 0 10px;color:var(--dim)}.wsay b{color:light-dark(#b3126e,#ff8cc8);text-align:center}
.wkeys{display:flex;gap:16px;list-style:none;margin:4px 0 0;padding:0;font-size:14px}.wkeys i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-inline-end:6px;vertical-align:-1px}
.wcards{list-style:none;margin:10px 0;padding:0;display:grid;gap:12px}.wcard{background:var(--soft);border-radius:14px;padding:12px 14px 14px}.wtop{display:flex;gap:12px;align-items:center}.wtop>div{min-width:0;line-height:1.25}.wtop>div>b{display:block;font-size:18px;overflow-wrap:anywhere}.wday{flex:none;width:50px;border-radius:10px;background:var(--bg);text-align:center;font-size:12px;line-height:1.2;padding:5px 0}.wday b{display:block;font:700 22px/1 "Barlow Semi Condensed",Barlow,sans-serif}.wcard .alt.on{background:var(--ink);color:var(--bg)}
.acts{position:sticky;bottom:0;background:var(--bg);padding:10px 0 max(12px,env(safe-area-inset-bottom));z-index:2}.acts{gap:8px}.acts .alt{flex:1 0 auto;padding:0 10px}.acts .go{flex:3 1 120px;white-space:nowrap;width:auto;min-height:50px}#sheet.min .acts{position:static}[data-s=detail] #sheet{padding-bottom:0}
@media(max-height:700px){.thumbs button{height:50px;flex-basis:76px}.thumbs p{height:50px}.secs button{height:40px}.secs{gap:6px}}
@media(max-width:859px){#grab,#view h1,.sub{touch-action:none}#view h1,.sub{-webkit-user-select:none;user-select:none}.grab::after{background:var(--dim)!important}[data-s=results] #sheet:has(.weak[open]){max-height:71dvh}[data-s=detail] #sheet{max-height:max(50dvh,390px)}[data-s=detail] #sheet:has(.wks){max-height:max(50dvh,446px)}#sheet.sized:not(.min){height:var(--sh)!important;max-height:none!important}[data-s=detail] .sec #sheet{height:var(--h);padding-bottom:20px}[data-s=detail] .sec.wk #sheet:not(.min){height:auto;max-height:60dvh;padding-bottom:max(10px,env(safe-area-inset-bottom))}[data-s=detail] #sheet.min{max-height:112px}[data-s=detail] .grab{height:22px}}
'''),
  ('<div id="map"><canvas', '<div id="map"><div id="gl" hidden></div><canvas'),
  ('<input id="q" type="search" placeholder="Start: park, café or street & street" autocomplete="off" aria-label="Search for a start or a place">', '<div class="bar"><input id="q" type="search" placeholder="Start: any address or park" autocomplete="off" aria-label="Search for a start or a place"><button id="mapsel" aria-pressed="false" aria-label="Map layers and style">' + ico('<path d="M12 3 2 8l10 5 10-5zM2 12.5l10 5 10-5M2 17l10 5 10-5"/>') + '</button><button id="me" aria-pressed="false" aria-label="Show where I am">' + ico('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/>') + '</button></div>'),
  ('<div id="xc" hidden></div>', '<div id="nav" hidden><div id="navt" role="status"></div><button id="navx">Stop</button></div>\n<div id="lay" role="dialog" aria-label="Map layers" hidden></div>\n<div id="xc" hidden></div>'),
  ('<main id="sheet">', '<div id="sv" role="dialog" aria-label="Street View" hidden></div><main id="sheet">'),
  ('<div class="rail" id="rail"><button data-mode="place" aria-pressed="false">Go via</button><button data-mode="area" aria-pressed="false">Stay in</button><button data-mode="block" aria-pressed="false">Block</button><a id="heat" href="https://www.strava.com/maps/global-heatmap?sport=Run">Strava heat</a><button id="keyb" aria-pressed="false">Key</button></div>', '<button id="keyb" hidden></button><div class="rail" id="rail" hidden><button id="adj" aria-expanded="false" aria-controls="adjm">' + ico('<path d="M4 8h8M17.5 8H20M4 16h2.5M12 16h8"/><circle cx="14.7" cy="8" r="2.7"/><circle cx="9.2" cy="16" r="2.7"/>').replace('22', '19') + 'Avoid or include</button><div id="adjm" hidden><button data-mode="place" aria-pressed="false">Go through a place</button><button data-mode="area" aria-pressed="false">Stay inside an area</button><button data-mode="block" aria-pressed="false">Block an area</button></div></div>'),
  ('<script src="app.js">', '<script src="shim.js"></script><script src="app.js">'),
])
# the route screen is rewritten in route.js, so the app's own version is cut out first
def cut(name, a, b):
    s = (out / name).read_text(); assert s.count(a) == 1 and s.count(b) == 1, f'{name}: {a!r} to {b!r}'
    i, j = s.index(a), s.index(b); assert i < j; (out / name).write_text(s[:i] + s[j:])
cut('app.js', 'function detail() {\n', 'const swatch = i =>')
cut('app.js', "$('#heat').addEventListener", "$('#keyb').onclick")
cut('app.js', 'function cond(r, end, s) {\n', 'function company(r) {\n')
cut('app.js', 'const HUNT = {', 'let ready = null, lost = [], hint = null, hintTok = 0, namin')
cut('app.js', 'const nx = r =>', 'const label = (r, i) =>')
cut('app.js', "  if (d.a === 'watch') {", "  if (d.r) return pick(+d.r);")
cut('app.js', "  if (scale > .045 && screen === 'plan') for (const p of (M.trails", '  let np = 0; for (const [n, x, y, ar, wt]')
patch('app.js', [
  # the route screen: single numbers move to the comparison table, one sentence instead of the verdict box
  (", ['Climb', r => Math.round(r.climb) + ' ft'], ['On trail'", ", ['Climb', r => Math.round(r.climb) + ' ft'], ['Run time', r => dur(r.miles * S.pace)], ['Turns', r => r.turns.length], ['Traffic lights', lightCell], ['Busy crossings', busyCell], ['On trail'"),
  (" ['Busy crossings', r => nx(r) || 'None'],", ""),
  ("'Red: no light, and '", "'Red: no traffic light, and '"), ("'Orange: no light on a busy street'", "'Orange: no traffic light on a busy street'"),
  ("['Stops per mile', r => ((r.lights + r.crossings) / r.miles).toFixed(1)],", "['Stops per mile', r => stopsPer(r).toFixed(1)],"),
  # likely crowds glow under the route, and while comparing it shows path, sidewalk or street
  ("line(slice(r, a, b), 6, UNDER[z][1], 1, UNDER[z][2]);", "{ const w = screen === 'results' && !r.wk && WAYS[wayOf(z)]; line(slice(r, a, b), 6, w ? w[1] : UNDER[z][1], 1, w ? [] : UNDER[z][2]); }"),
  ("<div>${dotm('#d22a20')}<span>No light, major", "<div><svg width=\"40\" height=\"16\"><rect y=\"1\" width=\"40\" height=\"14\" rx=\"7\" fill=\"${CROWD}\" opacity=\".5\"/></svg><span>Likely crowded (estimate)</span></div><div>${dotm('#d22a20')}<span>No light, major"),
  # fewer controls: see simple.js
  ("night: S.night, easy: S.easy, trails", "night: night(), mud: !!(screen === 'detail' && R() ? wetOf(R()) : wetHere()), easy: S.simple ? 95 : 60, trails"),
  ("['Dirt or rough', ", "['Dirt, grass or rough', "),
  # compare side by side: seven rows from compare.js, and no second set of scores out of 10
  ("<tbody>${col.map(([n, f]) =>", "<tbody>${cmpRows().map(([n, f]) =>"),
  ("wind: S.wind === '' ? null : +S.wind", "wind: null"),
  ("!!S.night + !!S.water", "night() + !!S.water"), (" + !S.trails + (S.wind !== '');", " + !S.trails;"),
  ("aria-pressed=\"${!!S[k]}\">${t}</button>`).join('')}</div>", "aria-pressed=\"${k === 'night' ? night() : !!S[k]}\">${t}</button>`).join('')}</div>"),
  ("  <label for=\"wind\">Wind from</label><select id=\"wind\"><option value=\"\">Doesn’t matter</option>${['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'].map((n, i) => `<option value=\"${i * 45}\" ${S.wind === String(i * 45) ? 'selected' : ''}>${n}</option>`).join('')}</select>\n", ""),
  ("  <label for=\"pace\">Easy pace (for run time only)</label><select id=\"pace\">${Array.from({ length: 31 }, (_, i) => 5.5 + i * .25).map(v => `<option value=\"${v}\" ${Math.abs(v - S.pace) < .13 ? 'selected' : ''}>${Math.floor(v)}:${String(Math.round(v % 1 * 60)).padStart(2, '0')} per mile</option>`).join('')}</select>\n", ""),
  ("if (t.id === 'wind') { S.wind = t.value; keep(); } if (t.id === 'pace') { S.pace = +t.value; keep(); }", ""),
  ("if (d.t) { S[d.t] = !S[d.t]; keep(); return plan(); }", "if (d.t) { if (d.t === 'night') litFlip(); else S[d.t] = !S[d.t]; keep(); return plan(); }"),
  ("p.t !== 4 && (p.t !== 2 || S.coffee) && put.every", "stopOn(p) && put.every"), ("p.t !== 4 && (p.t !== 2 || S.coffee) && Math.hypot(p.x - x", "stopOn(p) && Math.hypot(p.x - x"),
  # weak routes fold away on the map too, and each route has its own color
  ("routes.forEach((r, i) => { if (i !== sel) { line(r.P, 5, C.bg, .9); line(r.P, 3, C.alt, .8); } });", "{ const w = weakShut(); routes.forEach((r, i) => { if (i !== sel && !w.includes(i)) { line(r.P, 6.5, C.bg, .9); line(r.P, 4, lineCol(i)); } }); }"),
  ("const put = []; routes.forEach((q, i) => { const c = q.cum ||= cumul(q.P), on = i === sel; let b", "const put = [], w = weakShut(); routes.forEach((q, i) => { q.badge = null; if (w.includes(i)) return; const c = q.cum ||= cumul(q.P); let b"),
  ("dot(b[0], b[1], on ? 12 : 11, on ? C.ink : C.bg, on ? C.bg : C.ink, String(i + 1)); }); }", "badge(b, i); }); }"),
  ("let b = -1, bh = 24; routes.forEach((r, i) => {", "let b = -1, bh = 24; const w = weakShut(); routes.forEach((r, i) => { if (w.includes(i)) return;"),
  ("render(); return fit(routes.flatMap(q => q.P)); }", "render(); return fitAll(); }"),
  ("requestAnimationFrame(() => fit(routes.flatMap(q => q.P)));", "requestAnimationFrame(fitAll);"),
  # results: the table row already describes and opens each route
  ('  <div class="box"><b>${sel + 1}. ${esc(label(r0, sel))}</b>${r0.spot ? `<br><span class="dim">From ${esc(r0.spot)}</span>` : \'\'}${dl2(v.slice(0, 2).map(([a, b]) => [a, esc(b)]))}</div>\n  <button class="go" data-a="open">Open route ${sel + 1}</button>', '  ${recNote()}'),
  ("render(); const o = prefs(); o.places", "render(); litSaid = litTag(); const o = prefs(); o.places"),
  ("  ${msg ? `<p class=\"w\" role=\"alert\">${esc(msg)}</p>` : ''}\n", "  ${litNote() ? `<p class=\"lit\">${litNote()} <button class=\"txt\" data-w=\"litoff\">Turn off</button></p>` : ''}\n  ${msg ? `<p class=\"w\" role=\"alert\">${esc(msg)}</p>` : ''}\n"),
  # the short table comes first; the full one opens under it
  ('  <div class="scroll"><table><thead><tr><th></th>', '  ${shortTable()}${reachBox()}${det("allnum", "Compare side by side", `<div class="scroll"><table><thead><tr><th></th>'),
  ("/10</td>`).join('')}</tr>`).join('')}</tbody></table></div>", "/10</td>`).join('')}</tr>`).join('')}</tbody></table></div>`)}"),
  ("${rate(r0).map(([n], k) => `<tr><td class=\"name\">${n}</td>${routes.map((r, i) => `<td data-r=\"${i}\" class=\"${i === sel ? 'on' : ''}\">${rate(r)[k][1]}/10</td>`).join('')}</tr>`).join('')}</tbody>", "</tbody>"),
  (", r0 = R(), v = verdict(r0);", ", r0 = R();"),
  ("function go(s) { screen = s;", "function go(s) { sec = ''; screen = s;"),
  ("r.name = $('#nm').value.trim() || label(r, sel); r.note = $('#nt').value.trim();", "r.name = ($('#nm') ? $('#nm').value.trim() : r.name) || label(r, sel); r.note = $('#nt') ? $('#nt').value.trim() : r.note || '';"),
  ("pr = wide ? 100 : 84, pt = 78;", "one = screen === 'detail', pr = wide ? 100 : one ? 74 : 84, pt = one ? 34 : 78;"),
  ("U(); cx.fillStyle = C.water; cx.fillRect(0, 0, vw, vh); T(); cx.lineCap", "const own = !web, photo = web === 'photo'; U(); if (own) { cx.fillStyle = REG[S.region].dyn ? C.closed : C.water; cx.fillRect(0, 0, vw, vh); } else { cx.clearRect(0, 0, vw, vh); syncWeb(); } T(); cx.lineCap"),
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
  ("  if (dragPt) { dot(dragPt[0], dragPt[1], 11, C.red, C.bg); }\n", "  if (dragPt) { dot(dragPt[0], dragPt[1], 11, C.red, C.bg); }\n  ranMarks(); finMarks(C); litDraw(r); drawMe(); if (stepping()) stepTop(r, C); else { drawPics(); if (r) runTop(r); }\n"),
  ("  if (moved) return; tap(x, y);", "  if (moved) return; if (trailListTap(x, y) || stepTap(x, y) || ranTap(x, y) || pinTap(p)) return; tap(x, y);"),
  ("placeholder=\"Name, like Kingston house\"", "placeholder=\"Name, like Home\""),
  ("'<p>Loops you save will show up here with your notes.</p>'}`; }", "'<p>Loops you save will show up here with your notes.</p>'}${ranList()}${tfbList()}<p class=\"dim\">Saved on this phone only.</p>`; }"),
  ("<h1>Saved loops</h1>", "<h1>Saved routes</h1>"),
  ("<p>Loops you save will show up here with your notes.</p>", "<p>Routes you save will show up here with your notes.</p>"),
  # spoken directions, where to run, trips
  ('<h1>Plan a run</h1><button', '<h1>Plan a run</h1><button class="txt" data-w="where" style="margin-inline-start:auto">Trails</button><button'),
  ("detail, saved: savedView })", "detail, saved: savedView, settings: settingsView, work: workView, trip: tripView, far: farView, trails: trailsView, trail: trailView })"),
  ("const L = Object.entries(saved.routes).sort((a, b) => b[1].t - a[1].t); view.innerHTML", "const L = byTrip(Object.entries(saved.routes)); view.innerHTML"),
  ('data-a="plan">New loop</button></div>', 'data-a="plan">New loop</button></div><div class="two"><button class="alt" data-w="trip">Plan a trip</button><button class="alt" data-w="settings">Settings</button></div>'),
  ("L.map(([id, r]) => `<li><b>", "L.map(([id, r], i) => `${tripHead(L, i)}<li><b>"),
  ("  else rows.push(['How busy',", "  else { const t = r.trail > .3 && (M.trails || []).find(z => z.n.replace(/^The /, '') === (r.trailName || '').replace(/^The /, '')), w = t && (t.w ? `${t.w[0] === t.w[1] ? t.w[0] : t.w.join(' to ')} ft` : 'Not recorded'); if (REG[S.region].dyn && t) { rows.push(['Trail width', w]); if (t.lit != null) rows.push(['Trail lights', t.lit > .8 ? 'Lit' : t.lit < .2 ? 'None' : 'In places']); if (t.rough) rows.push(['Surface', 'Rough in places']); } }\n  if (!g) rows.push(['How busy',"),
  # workouts from intervals.icu
  ("function results() {\n", "function results() {\n  if (R()?.wk) return workResults();\n"),
  ("<button class=\"go\" data-a=\"find\" ${busy ? 'disabled' : ''}>${busy ? 'Looking…' : 'Find routes'}</button>", "<div class=\"row\" style=\"flex-wrap:nowrap\"><button class=\"go\" data-a=\"find\" style=\"flex:1;width:auto\" ${busy ? 'disabled' : ''}>${busy ? 'Looking…' : findWord()}</button></div>"),
  ("  if (r && screen !== 'plan') {\n    line(r.P, 10, C.ink);", "  if (stepping()) stepPaint(r, C); else if (r && screen !== 'plan') {\n    line(r.P, 10, C.ink);"),
  ("  if (S.start && !(r?.spot && screen === 'detail')) dot(", "  if (S.start && !opening && !(r && screen === 'detail')) dot("),
  ("{ nx = acc + 90; const X = (sx(a[0])", "{ nx = acc + (screen === 'detail' ? 150 : 90); const X = (sx(a[0])"),
  ("    line(r.P, 10, C.ink); line(r.P, 7.5, C.bg);", "    startPaint(r);\n    if (!r.wk) for (const [a, b] of crowds(r)) line(slice(r, a, b), 20, CROWD, .5);\n    line(r.P, 10, C.ink); line(r.P, 7.5, C.bg);"),
  ("if (h.h < 24) stretch(h.d); else if (pop)", "if (h.h < 24) R().wk && !edit && !pop ? stepOpen(h.d) : stretch(h.d); else if (pop)"),
  ("nx = 70, acc = 0;", "nx = 70, acc = 0; if (r.wk) workLines(r, C);"),
  ("if (acc > nx && d > 3) {", "if (acc > nx && d > 3 && !onWork(r, i)) {"),
  ("  if (r?.spot && screen !== 'plan') dot(", "  if (r?.wk && screen !== 'plan' && !(stepping() && wst.i != null)) workMarks(r, C);\n  if (r?.spot && screen !== 'plan') dot("),
  ("routes[sel] = take(r, old);", "routes[sel] = take(r, old); if (op !== 'reverse') routes[sel].pick = undefined; else if (old.fin) routes[sel].fin = { ...old.fin, rev: !old.fin.rev }; workKeep(routes[sel], old);"),
  ("region: S.region, t: Date.now(), map: M.date });", "region: S.region, t: Date.now(), map: M.date, pick: r.pick, fin: r.fin, ...lineSave(r), ...workSave(r) });"),
  # the back button, reopening, and saved routes on any map (history.js, lines.js)
  ("""const q = saved.routes[d.o]; try { if ((q.region || 'brooklyn') !== S.region) await load(q.region || 'brooklyn'); const r = await ask('describe', { E: JSON.parse(q.E), s: q.s, o: prefs() }); routes = [take(r, { name: q.name, note: q.note, id: d.o, laps: q.laps })]; sel = 0; undo = []; go('detail'); requestAnimationFrame(() => fit(R().P)); } catch { tip('That loop couldn’t be opened.'); } return; }""", "return openRoute(saved.routes[d.o], d.o); }"),
  ('>Open</button><button class="txt" data-x=', '>Open</button><button class="txt" data-w="slink" data-id="${esc(id)}">Send a link</button><button class="txt" data-x='),
  ("async function load(id) {\n", "async function load(id) {\n  const w = path.length > 0; if (w) placeWait(); try { await loadMap(id); } finally { if (w) placeDone(); }\n}\nasync function loadMap(id) {\n"),
  ("size(); tip(''); render(); draw(); if (!r.up)", "size(); tip(''); if (!placeBack()) render(); draw(); lineFill(id); if (!r.up)"),
  # the share sheet: say what to do inside COROS, and nothing when it was closed
  ("await dl.save({ filename: f, data: x }); tip('Open the file with the COROS app, save it, then sync it to your watch.', 'OK', () => tip(''), true); return;", "const how = await dl.save({ filename: f, data: x, share: !iPhone || LS.get('coros', '') === 'share' }); if (how !== 'closed') tip((how === 'shared' ? 'In COROS: tap Save, then open the route and tap Sync with Your Device.' : iPhone ? 'Tap Download, open the file from your downloads, then share it to COROS or your watch’s own app.' : 'Open the file with COROS or your watch’s own app, save it, then sync it to your watch.') + wptSay(r), 'OK', () => tip(''), true); return;"),
  ("undo = []; msg = ''; screen = 'plan'; pop = null; edit = false; prep();", "undo = []; msg = ''; screen = 'plan'; pop = null; edit = false; addTracks(id); prep();"),
  # a drive limit means "up to": routes on foot and trails to drive to, ranked together
  ("""<div class="seg" role="group" aria-label="How far you’ll travel to start"><button data-dr="0" aria-pressed="${!S.drive}">On foot</button>${[15, 30, 45].map(q => `<button data-dr="${q}" aria-pressed="${!!S.drive && S.mins === q}">Drive ${q}</button>`).join('')}</div>""", ""),
  # the start and every saved place sit in the dropdown above this row
  # the plan screen is one list: start, distance, drive, finish. Saving the start is in the start's own list
  ("""  <div class="chips one"><span class="from">From <b>${esc(S.startName)}</b></span>${myPlaces().filter(([, p]) => !same(p)).map(([id, p]) => `<button data-pl="${esc(id)}">${esc(p.n)}</button>`).join('')}${naming ? '' : myPlaces().some(([, p]) => same(p)) ? '<button data-a="unplace">Remove</button>' : '<button data-a="name">Save start</button>'}</div>\n""", ""),
  ("""<p class="dim">${esc(searched)}</p>\n""", """${topLine()}\n"""),
  ("const col = [['Match', r => match(r) ?? '–'],", "const col = [['Score', r => tenSay(r) || '–'], ...(routes.some(r => r.mins) ? [['Drive', r => r.mins ? r.mins + ' min' : 'On foot']] : []),"),
  (", ...(routes.some(r => r.mins) ? [['Drive', r => r.mins ? r.mins + ' min' : 'None']] : [])], r0", "], r0"),
  # places on the map as layers, in place of the list of tracks
  ("  // your areas\n", "  drawTrailList(C, T, U); drawLayers(C, T, U);\n  // your areas\n"),
  ("const boxes = [], hit =", "const boxes = layPts().filter(p => inView(p.x, p.y)).map(p => [sx(p.x), sy(p.y), p.k === 'tracks' ? 70 : 20, 20]), hit ="),
  ("return scard(p); }\n    if (xsel) return xcard(null); }", "return scard(p); }\n    if (!edit && layTap(x, y)) return; if (xsel) return xcard(null); }"),
  ("Parking${t ? ' for ' + esc(t) : ''}. Lot size and fees aren’t in the map data.`", "${z[3] === 1 ? 'Road access' : z[3] ? 'Trailhead' : 'Parking'}${t ? ' for ' + esc(t) : ''}${z[5] ? (z[3] ? '. ' : ': ') + esc(z[5]).replace(/\\.$/, '') : z[3] ? '. Parking isn’t confirmed' : ', with no details listed'}.`"),
  ("if (screen === 'plan' && scale > .045 && !mode) { let b = null, bd = 18; for (const t of M.trails || []) for (const z of t.starts) { const d = Math.hypot(z[1] - x, z[2] - y) * scale; if (d < bd) { bd = d; b = [z, t.n]; } } if (b) return pkcard(b[0], b[1], true); if", "if (screen === 'plan' && !mode) { if (layTap(x, y)) return; if"),
  ("  const tk = (M.tracks || []).map(t => [t, Math.hypot(t[1] - S.start[0], t[2] - S.start[1]) * 1.3]).sort((a, b) => a[1] - b[1]).slice(0, 4);\n", ""),
  ('${tk.length ? `<label>Track for a workout</label><ul class="list">${tk.map(([t, d]) => `<li><b>${esc(t[0])}</b>, ${(d / MI).toFixed(1)} mi away${t[3] ? ` (${t[3] === \'unconfirmed\' ? \'may not be a running track\' : \'access: \' + esc(t[3])})` : \'\'}<br><button class="txt" data-tv="${M.tracks.indexOf(t)}">Run there and back</button><button class="txt" data-tg="${M.tracks.indexOf(t)}">Start at the track</button></li>`).join(\'\')}</ul><p class="dim">Most tracks don’t record who may use them. School tracks are often closed in school hours.</p>` : \'\'}', ''),
  # routes runners recommend, among the normal results with a small icon
  ("for (const k of ['spot', 'trailOf', 'mins', 'lapName']) r[k]", "for (const k of ['spot', 'trailOf', 'mins', 'lapName', 'pick', 'fin']) r[k]"),
  ("const label = (r, i) => r.lapName || r.trailOf || r.trailName && r.trail > .4 && r.trailName.replace(/^The /, '') || r.top[0] || 'Route ' + (i + 1);", ""), # names.js
  ('aria-label="Open route ${i + 1}">${i + 1}.', 'aria-label="Open route ${i + 1}${PICK[r.pick] ? \', recommended by runners\' : \'\'}">${recIcon(r)}${i + 1}.'),
  ("Math.round(p * 100) + '%'; }); busy = false; if (r.error) {", "Math.round(p * 100) + '%'; }), rec = await recs(o, 30), liked = await likedBack(o, 0), near = rec.filter(q => !q.mins), away = rec.filter(q => q.mins && drivenCost(q) < 1.65 && !near.some(n => n.pick === q.pick && n.score < q.score + .25)).sort((a, b) => drivenCost(a) - drivenCost(b)).slice(0, 2); busy = false; if (tok !== hintTok) return; if (r.error && near.length + liked.length) Object.assign(r, { routes: [], error: null }); if (r.error) {"),
  ("routes = r.routes.map(q => take(q, q)); lost", "routes = r.routes.map(q => take(q, q)); await rainSoon([...routes, ...near, ...liked].map(routeMid)); if (tok !== hintTok) return; mixRecs(near); mixRan(liked); lost"),
  ("hint = (d.routes || []).filter(q => q.mins > 4 && q.score < routes[0].score - .2).slice(0, 3);", "hint = (d.routes || []).filter(q => q.mins > 4 && q.score < routes[0].score - .2).slice(0, 3); hint = [...hint.filter(q => !away.some(a => trailKey(PICK[a.pick].n) === trailKey(q.trailOf))), ...away];"),
  # "No drive" means no drive: nothing is looked up or offered a drive away
  ("if (!S.drive && !r.risky) { const sp = spots(", "if (false) { const sp = spots("), ("${hint === null && !S.drive && M.trails ? '<p class=\"dim\">Checking drive-to trails…</p>' : hint && hint.length ?", "${hint && hint.length ?"),
  ("<li><b>${esc(q.trailOf)}</b>, ${q.mins} min away", "<li>${recIcon(q)}<b>${esc(label(q, 0))}</b>, ${q.mins} min away"),
  # the drive-to suggestions speak the list's language: the same score, and a button that says what it does
  (", ${q.mins} min away, ${match({ sc: q.score })} match</li>", ", ${q.mins} min drive${tenSay(q) ? ', ' + tenSay(q) : ''}</li>"), ("<b>Worth the drive</b>", "<b>Better runs a short drive away</b>"), ('style="width:100%">Add to the table</button>', 'style="width:100%">Show these in the list</button>'),
  ("if (old === r) r.sc = r.score;", "r.sc = old !== r && old?.sc != null && old.score != null ? r.score + old.sc - old.score : r.score;"), # an edit keeps the cost of the drive
  ("ask(op, { E: old.E, s: old.s, ...x, o: prefs() })", "ask(op, { E: old.E, s: old.s, laps: old.laps, cir: !!old.lapName || PICK[old.pick]?.kind === 'laps', ...x, o: prefs() })"),
  # "Ran it": verdicts live beside the saved routes, and disliked stretches are avoided like marked ones
  ("COLS = ['routes', 'places',", "COLS = ['routes', 'places', 'runs', 'tfb',"), ("const rk = c => c === 'routes' ||", "const rk = c => c === 'runs' || c === 'tfb' || c === 'routes' ||"),
  (".flatMap(a => a.pts) })", ".flatMap(a => a.pts).concat(badPts()) })"),
  ("na = Object.keys(saved[rk('avoid')]).length", "na = Object.keys(saved[rk('avoid')]).length + badCount()"), ("case 'clrv': return clr('avoid');", "case 'clrv': forgetBad(); return clr('avoid');"),
  # one-way runs: the next tap or search picks the finish
  ("function addPlace(x, y, n) { ", "function addPlace(x, y, n) { if (finPick) return setFin(x, y, n); "),
  ("function setMode(m) { mode = m;", "function setMode(m) { finPick = false; $('#q').placeholder = 'Start: any address or park'; mode = m;"),
  # half-mile or five-minute steps
  ("if (d.d) { S.miles = Math.max(3, Math.min(20, S.miles + +d.d)); keep(); msg = ''; return plan(); }", "if (d.d) return stepDist(+d.d);"),
  ("""<div class="dist"><button class="step" data-d="-1" aria-label="One mile less">−</button><div class="num"><span id="mi">${S.miles}</span><small> mi</small></div><button class="step" data-d="1" aria-label="One mile more">+</button></div>""", ""),
  # any place, not only the three built towns
  ("function setStart(x, y, n) { ", "function setStart(x, y, n) { opening = false; "),
  ("if (!REG[S.region]) S.region = 'brooklyn';", "if (!REG[S.region] && !/^m/.test(S.region)) S.region = 'brooklyn';"),
  ("""<div class="seg" role="group" aria-label="Area">${Object.entries(REG).map(([k, r]) => `<button data-rg="${k}" aria-pressed="${k === S.region}">${r.n}</button>`).join('')}</div>""", "<div class=\"grp\">${startRow()}${distRow()}${oneWay() ? '' : driveRow()}${finRow()}${whenRow()}${workRow()}</div>"),
  ("if (d.rg) return d.rg !== S.region && load(d.rg);", "if (d.rg) { going++; opening = false; S.auto = false; keep(); return d.rg !== S.region ? load(d.rg) : render(); }"),
  ("have[id] ||= await Promise.all([r.g, r.m]", "have[id] ||= r.dyn ? await getMap(id) : await Promise.all([r.g, r.m]"),
  ("await ask('init', { graph: G, places: M.places, circuits: M.circuits }); }", "await ask('init', { graph: G, places: M.places, circuits: M.circuits }); r.ready = 1; } mapReady(id); if (r.dyn && LS.get('style', null) === null && !styWant) setStyle('streets', true);"),
  ("    await load(S.region);\n", "    await boot();\n"),
  ("zoom(Math.max(scale, s)); $('#sheet').classList.add('min'); draw();", "zoom(Math.max(scale, s)); draw();"),
  ("function render() { if (!G) return;", "function render() { if (!G || making) return; document.body.dataset.s = screen; panelH(); railH(); if (screen !== 'detail') $('#app').classList.remove('sec'); if (screen === 'results' || screen === 'detail') opening = false; if (opening && screen === 'plan') return openView();"),
  ("async function findLoops() {\n", "async function findLoops() {\n  if (oneWay()) return oneLoops();\n  if (S.drive) return mixLoops();\n  if (!await enough()) return;\n"),
  ("REG[r.region || 'brooklyn'].n}${r.note", "esc(r.town || (REG[r.region || 'brooklyn'] || { n: 'map not on this phone' }).n)}${r.note"),
  ("(73.95 + s * ha)", "(-REG[S.region].at[1] + s * ha)"),
  ("minute: '2-digit', timeZone: 'America/New_York' })", "minute: '2-digit', timeZone: REG[S.region].dyn ? undefined : 'America/New_York' })"),
  ("if (r.bridge) o.push(", "if (r.bridge && REG[S.region].river) o.push("),
  ("encodeURIComponent(n + ' ' + REG[S.region].n + ' NY')}\">Google reviews", "encodeURIComponent(n + ' ' + REG[S.region].n + (REG[S.region].dyn ? '' : ' NY'))}\">Google reviews"),
  ("encodeURIComponent(n + ' ' + REG[S.region].n + ' NY')}\">Photos of", "encodeURIComponent(n + ' ' + REG[S.region].n + (REG[S.region].dyn ? '' : ' NY'))}\">Photos of"),
  ("const guide = n => GUIDE.find(g => g.m.test(n));", "const guide = n => { const [a, b] = REG[S.region].at; return a > 40.9 && a < 42.2 && b > -74.6 && b < -73.7 ? GUIDE.find(g => g.m.test(n)) : undefined; };"),
  ("[10, 11, 0, 1, 2].includes(new Date().getMonth())", "Math.abs(REG[S.region].at[0]) > 38.8 && [10, 11, 0, 1, 2].includes((new Date().getMonth() + (REG[S.region].at[0] < 0 ? 6 : 0)) % 12)"),
  ("// ---- start\n", (here / 'controls.js').read_text() + (here / 'extra.js').read_text().replace('__MLYKEY__', MLY) + (here / 'places.js').read_text().replace('__LOTS__', json.dumps(json.loads((here / 'parking.json').read_text()), ensure_ascii=False)) + (here / 'route.js').read_text() + (here / 'start.js').read_text() + (here / 'time.js').read_text() + (here / 'finish.js').read_text().replace('__STATIONS__', (here / 'stations.json').read_text().strip()) + (here / 'compare.js').read_text() + (here / 'names.js').read_text() + (here / 'directions.js').read_text() + (here / 'drive.js').read_text() + (here / 'getthere.js').read_text() + (here / 'trips.js').read_text() + (here / 'workouts.js').read_text() + (here / 'typed.js').read_text() + (here / 'tracks.js').read_text().replace('__TRACKS__', (here / 'tracks.json').read_text()) + (here / 'steps.js').read_text() + (here / 'play.js').read_text() + (here / 'photos.js').read_text().replace('__SVKEY__', KEY) + (here / 'search.js').read_text() + (here / 'settings.js').read_text() + (here / 'picks.js').read_text().replace('__PICKS__', json.dumps(json.loads((here / 'picks.json').read_text()), ensure_ascii=False)) + (here / 'trails.js').read_text().replace('__SITES__', json.dumps(json.loads((here / 'trail-sites.json').read_text()), ensure_ascii=False)) + (here / 'layers.js').read_text() + (here / 'panel.js').read_text() + (here / 'simple.js').read_text() + (here / 'ran.js').read_text() + (here / 'ground.js').read_text() + (here / 'shared.js').read_text().replace('__SHARE__', SHARE) + (here / 'lines.js').read_text() + (here / 'history.js').read_text() + (here / 'near.js').read_text() + (here / 'watch.js').read_text() + (here / 'keep.js').read_text() + "// ---- start\n"),
])
patch('engine.js', [
  # after rain, dirt, grass and unrecorded paths cost twice as much, so routes keep to firm ground when they can
  ("spots: undefined, start: s.p,", "spots: undefined, mud: s.mud ?? o.mud, start: s.p,"), # each trailhead by its own rain
  ("[1, 1.6, 1.6, 1.04][sf]", "[1, 1.6, p.mud ? 3.2 : 1.6, 1.04][sf]"),
  # an edited, reversed or reopened route is scored again, so it never shows without a match
  ("      postMessage({ id: m.id, r });", "      if (r?.E && ['drag', 'around', 'reverse', 'describe', 'match'].includes(m.op)) r.score = E.rank({ E: r.E, R: r, L: E.L(r.E), laps: m.laps || 1, cir: m.cir }, o);\n      postMessage({ id: m.id, r });"),
  # with a drive limit, trails compete with routes on foot, so both go by the same score
  ("const fine = z => z.score - .6 * Math.min(1, z.park + z.water)", "const fine = z => o.mix ? z.score : z.score - .6 * Math.min(1, z.park + z.water)"),
  # stops near a route: look only at the route points around each place, which gives the same answer much faster
  ("const stops = []; for (const [t, n, x, y, q] of this.places || []) { let b = 1e9, bd = 0; for (let q = 0; q < P.length; q++) { const d = Math.hypot(P[q][0] - x, P[q][1] - y); if (d < b) { b = d; bd = cum[q]; } }",
   "const stops = [], cells = new Map(), cell = v => Math.floor(v / 70); P.forEach((p, q) => { const k = cell(p[0]) * 1e5 + cell(p[1]), c = cells.get(k); c ? c.push(q) : cells.set(k, [q]); }); for (const [t, n, x, y, q] of this.places || []) { let b = 1e9, bd = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of cells.get((cell(x) + i) * 1e5 + cell(y) + j) || []) { const d = Math.hypot(P[q][0] - x, P[q][1] - y); if (d < b || d === b && cum[q] < bd) { b = d; bd = cum[q]; } }"),
  ("Object.assign(this, { N, M, names: g.names });", "Object.assign(this, { N, M, names: g.names, trk: g.trk ?? M, tid: g.tid || [] });"),
  ("if (typeof module !== 'undefined')", (here / 'laps.js').read_text() + (here / 'spots.js').read_text() + (here / 'long.js').read_text() + (here / 'picked.js').read_text() + (here / 'oneway.js').read_text() + (here / 'runto.js').read_text() + (here / 'match.js').read_text() + "if (typeof module !== 'undefined')"),
  ("r = m.op === 'loops' ?", "r = m.op === 'runto' ? E.runto(o) : m.op === 'workout' ? E.workout(o, p => postMessage({ id: m.id, p })) : m.op === 'picks' ? E.picks(o) : m.op === 'oneway' ? E.oneway(o, p => postMessage({ id: m.id, p })) : m.op === 'match' ? E.match(m.P, o) : m.op === 'loops' ?"),
])
# plainer words for someone new
patch('app.js', [
  # the edit bar replaces the hint, and follows every change
  ("tip(edit ? 'Drag the red line where you want it.' : '', edit && 'Done', () => { edit = false; $('#sheet').classList.remove('min'); render(); tip(''); draw(); }, true); return draw();", "tip(''); ebarShow(); return draw();"),
  ("case 'undo': routes[sel] = undo.pop(); render(); return draw();", "case 'undo': routes[sel] = undo.pop(); render(); ebarShow(); return draw();"),
  ("screen = s; pop = null; edit = false; $('#sheet')", "screen = s; pop = null; edit = false; ebarShow(); $('#sheet')"),
  ("tip(op === 'reverse' ? 'Direction flipped.' : `Now ${r.miles.toFixed(1)} mi (${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}).`); render(); draw();", "tip(op === 'reverse' ? 'Direction flipped.' : edit ? '' : `Now ${r.miles.toFixed(1)} mi (${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}).`); render(); ebarShow(); draw();"),
  ("async function change(op, x) { const old = R(); tip('Rerouting…', '', null, true);", "async function change(op, x) { const old = R(); if (!edit) tip('Rerouting…', '', null, true);"),
  ("if (draft.length) line(draft, 3, C.ink);", "if (draft.length) line(draft, 3, C.ink); if (ghost && edit) line(ghost.P, 3, C.ink, 1, [7, 6]);"),
  ("</b><br>${esc(l.why)}</li>`).join('')}</ul>`) : ''}`;", "</b>${l.r ? ` <span class=\"dim\">${Math.round(l.r.climb)} ft climb, ${l.r.turns.length} turns</span>` : ''}<br>${esc(l.why)}${l.r ? ` <button class=\"txt\" data-lost=\"${lost.indexOf(l)}\">Open it</button>` : ''}</li>`).join('')}</ul>`) : ''}`;"),
  ("['On trail', r => pc(r.trail)]", "['Car-free path', r => pc(r.trail)]"),
  # the watch gets the name the app shows, in the route and in the file's name
  ("(r.name || r.top[0] || 'loop').replace(/[^\\w]+/g, '-')", "(r.name || label(r, sel)).replace(/[^\\p{L}\\p{N}]+/gu, '-').replace(/^-|-$/g, '')"),
  ("const n = esc(r.name || `${r.top[0] || REG[S.region].n} ${r.miles.toFixed(1)} mi`);", "const n = esc(r.name || label(r, routes.indexOf(r)));"),
  ("<metadata><name>${n}</name></metadata><trk>", "<metadata><name>${n}</name></metadata>${wptXml(r)}<trk>"), # checkpoints, watch.js
  ("`What lost (${lost.length})`", "`${lost.length} route${lost.length > 1 ? 's' : ''} left out, and why`"),
  ("['trails', 'Trails first']", "['trails', 'Prefer trails']"),
  ('<label for="easy">Easy to follow</label><input type="range" id="easy" min="0" max="100" value="${S.easy}"><div class="row sp dim"><span>Better streets</span><span>Fewer turns</span></div>', ""),
  ("['coffee', 'Coffee at the end']].map(", "['coffee', 'Coffee at the end'], ['simple', 'Fewer turns']].map("),
  ("`More options${on ? ` (${on} on)` : ''}`", "'More options'"),
  ("tip('Saved. It’s one tap from now on.')", "tip('Saved. It’s in the search box and the Start menu.')"),
  ("S.miles = Math.max(3, Math.min(20, Math.round(Math.hypot(t[1]", "S.miles = Math.max(LO_MI, Math.min(HI_MI, Math.round(Math.hypot(t[1]"),
  (" ft shoulder` : ''].filter(Boolean); return `<div", " ft shoulder` : '', crowds(R()).some(z => z[0] < pop.d1 && z[1] > pop.d0) ? 'likely crowded, with shops, cafés or sights close by' : ''].filter(Boolean); return `<div"),
  ("route${routes.length === 1 ? '' : 's'}</h1>", "route${routes.length === 1 ? '' : 's'}${routes.length > 1 && routes.every((r, i) => !i || (match(routes[i - 1]) ?? 0) >= (match(r) ?? 0)) ? ', best first' : ''}</h1>"),
])
# one look for every control: controls.css goes last, and the same words get the same icon or arrow on every screen
import re
def swap(rx, to):
    s = (out / 'app.js').read_text(); s, n = re.subn(rx, to, s); assert n, f'nothing matches {rx}'; (out / 'app.js').write_text(s)
swap(r'<button class="txt" ([^<>]*?)>(?:Back|Change|New loop)</button></div>', r'''<button class="bk" \1 aria-label="Back">${bi('back')}</button></div>''')
for word, name in (('Near me', 'gps'), ('Home', 'home'), ('Trails', 'tree'), ('Plan a trip', 'trip'), ('Settings', 'tune'), ('Send a link', 'link'), ('Reverse it', 'swap'), ('Delete', 'bin'), ('On the map', 'map'), ('Save', 'save'), ('Search', 'find'), ('Try again', 'again'), ('Copy to another device', 'copy'), ('Add from a file', 'file'), ('Avoid this', 'ban')): swap(rf'(<button [^<>]*)>{word}</button>', rf"\1>${{bi('{name}')}}{word}</button>")
patch('app.js', [("${edit ? 'Done' : 'Edit'}</button>", "${edit ? 'Done' : bi('edit') + 'Edit'}</button>"), ("${r.id ? 'Saved' : 'Save'}</button>", "${bi('save')}${r.id ? 'Saved' : 'Save'}</button>")])
swap(r'data-a="saved">Saved', r'''data-a="saved">${bi('save')}Saved''')
patch('index.html', [(".grab{display:none}}\n</style>", ".grab{display:none}}\n" + (here / 'controls.css').read_text() + "</style>")])
shutil.copy(here / 'builder.js', out / 'builder.js')
shutil.copy(here / 'shim.js', out / 'shim.js')
for n in ('icon-192.png', 'icon-512.png'): shutil.copy(here / n, out / n)
(out / 'manifest.webmanifest').write_text(json.dumps({'name': 'Good Loops', 'short_name': 'Good Loops', 'start_url': './', 'scope': './', 'display': 'standalone', 'background_color': '#13201b', 'theme_color': '#13201b', 'icons': [{'src': f'icon-{n}.png', 'sizes': f'{n}x{n}', 'type': 'image/png'} for n in (192, 512)]}))
(out / '.nojekyll').write_text('')
# Each update's code gets its own file names. The page itself always comes fresh, and an older offline copy on a phone would otherwise answer "app.js" with last week's code under this week's styles.
def stamp(names, users):
    for n in names:
        new = f"{n[:-3]}-{hashlib.sha256((out / n).read_bytes()).hexdigest()[:8]}.js"; (out / n).rename(out / new)
        for u in users:
            f = out / u; s = f.read_text(); s = re.sub(rf"""(['"]){re.escape(n)}\1""", lambda m: m[1] + new + m[1], s); f.write_text(s)
        assert any(new in (out / u).read_text() for u in users), f'nothing uses {n}'
stamp(['engine.js', 'builder.js'], ['app.js'])
stamp(['shim.js', 'app.js'], ['index.html'])
# when this copy was built, shown in Settings beside the code's name; in the page only, so the code keeps its name when nothing in it changed
import datetime
ix = (out / 'index.html').read_text(); assert ix.count('<meta name="theme-color"') == 1
(out / 'index.html').write_text(ix.replace('<meta name="theme-color"', f'<meta name="built" content="{datetime.datetime.now(datetime.timezone.utc):%Y-%m-%dT%H:%MZ}"><meta name="theme-color"'))
files = sorted(p.relative_to(out).as_posix() for p in out.rglob('*') if p.is_file() and p.name != '.nojekyll')
h = hashlib.sha256()
for f in files: h.update(f.encode() + (out / f).read_bytes())
sw = (here / 'sw.js').read_text(); h.update(sw.encode())
(out / 'sw.js').write_text(sw.replace('__VERSION__', h.hexdigest()[:12]).replace('__FILES__', json.dumps(['./'] + [f for f in files if f != 'index.html'])))
print('built', len(files) + 1, 'files, version', h.hexdigest()[:12])
