// ---- website only: drag the bottom panel to any height. The route screen and the list of routes each keep the height you leave them at, as a share of the screen.
const panelAt = LS.get('panel', {}), sheetEl = $('#sheet'), PMIN = 112, phoneLay = matchMedia('(max-width:859px)');
function panelSet(px) { sheetEl.classList.toggle('sized', px != null); if (px != null) sheetEl.style.setProperty('--sh', Math.round(px) + 'px'); }
const panelMax = () => $('#app').clientHeight - 150;
function panelH() { const f = panelAt[screen]; panelSet(f ? Math.max(PMIN, Math.min(panelMax(), f * $('#app').clientHeight)) : null); }
// Frame whatever this screen is about: the whole route, the part of a workout, or every route in the list.
function panelFit() { if (stepping()) return stepFit(R(), true); if (screen === 'detail') return fit(pop ? slice(R(), pop.d0, pop.d1) : R().P); if (screen === 'results') return fit(routes.flatMap(q => q.P)); }
// True when the map still shows its own framing. A map someone has moved by hand stays where they put it.
function panelAuto() {
  if (edit || !routes.length || screen !== 'detail' && screen !== 'results') return false; const o = [...off], s = scale; panelFit(); if (Math.abs(scale / s - 1) < .03 && Math.hypot(off[0] - o[0], off[1] - o[1]) * s < 12) return true;
  clearTimeout(fit.t); pendingFit = null; off = o; scale = s; draw(); return false;
}
let pdrag = null, pdragged = 0;
sheetEl.addEventListener('pointerdown', e => {
  if (!phoneLay.matches || !e.isPrimary || e.button || !e.target.closest('#grab,#view h1,#view .sub') || e.target.closest('a,#view button')) return;
  pdrag = { id: e.pointerId, y: e.clientY, h: sheetEl.offsetHeight, on: false };
});
addEventListener('pointermove', e => {
  if (!pdrag || e.pointerId !== pdrag.id) return; const dy = pdrag.y - e.clientY;
  if (!pdrag.on) { if (Math.abs(dy) < 6) return; pdrag.auto = panelAuto(); pdrag.on = true; sheetEl.setPointerCapture(e.pointerId); sheetEl.classList.remove('min'); panelSet(pdrag.h); pdrag.max = Math.min(panelMax(), Math.max(pdrag.h, $('#grab').offsetHeight + view.offsetHeight + 20)); }
  pdrag.px = Math.max(PMIN, Math.min(pdrag.max, pdrag.h + dy)); panelSet(pdrag.px); size(); if (pdrag.auto) panelFit();
});
function panelDrop(e) {
  if (!pdrag || e.pointerId !== pdrag.id) return; const p = pdrag; pdrag = null; if (!p.on) return; pdragged = Date.now(); if (p.px == null) return panelH();
  if (p.px < PMIN + 30) { sheetEl.classList.add('min'); sheetEl.scrollTop = 0; panelH(); } else { panelAt[screen] = p.px / $('#app').clientHeight; if (screen === 'detail' || screen === 'results') LS.set('panel', { detail: panelAt.detail, results: panelAt.results }); }
  size(); if (p.auto) panelFit();
}
addEventListener('pointerup', panelDrop); addEventListener('pointercancel', panelDrop);
// A tap on the handle folds the panel away or brings it back.
$('#grab').onclick = () => { if (Date.now() - pdragged < 400) return; const auto = panelAuto(); sheetEl.classList.toggle('min'); size(); if (auto) panelFit(); };
addEventListener('resize', () => { if (!pdrag && G) panelH(); });
