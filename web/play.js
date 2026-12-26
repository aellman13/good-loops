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
