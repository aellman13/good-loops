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
  return `<div class="row sp"><h1 id="wttl">${stepTitle(r)}</h1><button class="txt" data-sec="">Back</button></div><div id="wscrub">${wbar(r.wk.w, r)}<span id="whead" hidden></span></div>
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
