// ---- website only: how close a route is to what was asked, routes that were left out and can still be opened, and the bar shown while a route is edited.
// A route keeps the distance it was searched for in r.want (miles). Off by more than a tenth of a mile, or two minutes when planning by time, is said in a few words.
const missBy = (r, want = r?.want) => { if (!r || !want) return null; const d = r.miles - want; return byTime() ? { d, n: Math.round(Math.abs(d) * S.pace), u: ' min', min: 2 } : { d, n: Math.round(Math.abs(d) * 10) / 10, u: '', min: .15 }; };
function missOf(r, want) { const m = missBy(r, want); if (!m || (byTime() ? m.n < m.min : Math.abs(m.d) < m.min)) return ''; return `${byTime() ? m.n : m.n.toFixed(1)}${m.u} ${m.d > 0 ? 'over' : 'short'}`; }
const missTag = r => { const t = missOf(r); return t ? `<small class="miss">${t}</small>` : ''; };
// ---- a route that was left out can be opened: it joins the list, at the end.
view.addEventListener('click', e => {
  const b = e.target.closest('[data-lost]'); if (!b) return; const l = lost[+b.dataset.lost]; if (!l?.r) return;
  const r = take(l.r, l.r); r.leftOut = l.why; lost.splice(+b.dataset.lost, 1); routes.push(r); sel = routes.length - 1; openSec.add('weak'); go('detail'); requestAnimationFrame(() => fit(r.P));
});
// ---- editing: a bar at the top of the map with the miles as they change, how far that is from what was asked, Undo and Done.
const ebar = document.createElement('div'); ebar.id = 'ebar'; ebar.hidden = true; ebar.setAttribute('role', 'status'); tipEl.parentNode.append(ebar);
let ghost = null, ghostBusy = false, ghostNext = null, ghostTok = 0;
function ebarShow() {
  const r = R(), on = edit && !!r; ebar.hidden = !on; document.body.classList.toggle('editing', on); if (!on) { ghost = null; return; }
  const g = ghost || r, want = r.want || (r.wk || r.id ? 0 : S.miles), t = missOf(g, want), was = ghost && Math.abs(ghost.miles - r.miles) >= .05;
  ebar.innerHTML = `<b>${g.miles.toFixed(1)}<small> mi</small></b><span class="${t ? 'off' : ''}">${t ? `${t}<br>your ${byTime() ? S.time + ' min' : want}` : was ? `was ${r.miles.toFixed(1)}` : want ? 'on your distance' : 'Drag any dot'}</span><i></i><button class="eu" data-a="undo" ${undo.length ? '' : 'disabled'}>Undo</button><button class="ed" data-a="edit">Done</button>`;
}
ebar.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.a === 'undo') { routes[sel] = undo.pop(); ghost = null; render(); ebarShow(); draw(); } else view.querySelector('[data-a=edit]')?.click(); });
// While a dot is held, the route it would make is worked out again and again, one at a time, so the miles follow the finger.
async function ghostAsk() {
  if (ghostBusy || !ghostNext) return; const [x, y, d] = ghostNext, old = R(), tok = ghostTok; ghostNext = null; ghostBusy = true;
  try { const r = await ask('drag', { E: old.E, s: old.s, d, x, y, o: prefs() }); if (tok === ghostTok && edit && r) { ghost = r; ebarShow(); draw(); } } catch {} ghostBusy = false; if (tok === ghostTok) ghostAsk();
}
cv.addEventListener('pointermove', () => { if (edit && dragPt) { ghostNext = [dragPt[0], dragPt[1], dragD]; ghostAsk(); } });
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { ghostTok++; ghostNext = null; if (ghost) { ghost = null; ebarShow(); } }, true);
// ---- asked for hills where there are none: say so, with the most climbing found.
function hillSay() { if (S.hills !== 'hilly' || !routes.length || routes.some(r => r.wk)) return ''; const b = routes.reduce((a, r) => r.climb / r.miles > a.climb / a.miles ? r : a); return b.climb / b.miles < 35 ? `No real hills within reach. The hilliest route here climbs ${Math.round(b.climb)} ft in ${b.miles.toFixed(1)} miles.` : ''; }
