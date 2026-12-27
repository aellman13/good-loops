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
