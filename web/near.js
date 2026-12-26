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
// ---- how lit a route is. Each street carries lit, not lit, or nothing recorded. Where most of a route has nothing recorded, no share is given.
// Shown when the run would be in the dark, or lit streets are switched on.
function litOf(r) {
  if (r.litOf === r.E) return r.lit_; const f = G.edges.f, c = r.cum, T = c.at(-1), dark = []; let lit = 0, no = 0;
  r.E.forEach((e, i) => { const a = c[r.at[i]], b = c[r.at[i + 1]], z = f[e] >> 2 & 3; if (z === 1) lit += b - a; else { if (z === 2) no += b - a; const q = dark.at(-1); q && a - q[1] < 40 ? q[1] = b : dark.push([a, b]); } });
  const D = dark.filter(z => z[1] - z[0] > 60), un = D.reduce((a, z) => a + z[1] - z[0], 0); r.litOf = r.E; return r.lit_ = { lit: lit / T, known: (lit + no) / T, dark: D, un, long: [...D].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0] };
}
const litOn = r => night() || !!darkRun(r), litKnown = r => litOf(r).known >= .5;
// One line for the route page, and a few words for the list.
function litSay(r) {
  if (!litOn(r)) return ''; const l = litOf(r); if (!litKnown(r)) return LITGUESS ? litGuess(r) : 'Lighting isn’t on the map here, so don’t count on it.';
  if (!l.dark.length) return '<b class="lit1">Lit all the way</b>'; return `<b class="${l.un / r.cum.at(-1) > .25 ? 'miss' : 'lit1'}">Lit ${pc(1 - l.un / r.cum.at(-1))}</b> · ${mi(l.un)} unlit${l.dark.length > 1 ? `, longest at mile ${(l.long[0] / MI).toFixed(1)}` : ` at mile ${(l.long[0] / MI).toFixed(1)}`}`;
}
const litShort = r => !litOn(r) || !litKnown(r) ? '' : litOf(r).dark.length ? `Lit ${pc(1 - litOf(r).un / r.cum.at(-1))}` : 'Lit';
const litBadge = r => { const t = litShort(r); return t ? `<small class="litb${litOf(r).un / r.cum.at(-1) > .25 ? ' miss' : ''}">${t}</small>` : ''; };
// Where nothing is recorded: streets with houses are probably lit, paths and trails probably not. Said in words, never as a share.
const LITGUESS = true;
function litGuess(r) { const T = r.cum.at(-1), path = (wayLen(r, 0)) / T; return `${path > .85 ? 'Probably dark: it’s nearly all path' : path < .15 ? 'Streets are probably lit' : 'Streets probably lit, the path probably dark'}. Lighting isn’t on the map here.`; }
// When lit streets were asked for and no route is mostly lit, say so above the list.
function litNone() { if (!night() || !routes.length || routes.some(r => r.wk)) return ''; const K = routes.filter(litKnown); if (!K.length) return ''; const b = Math.max(...K.map(r => 1 - litOf(r).un / r.cum.at(-1))); return b < .6 ? `No well-lit route of this length from here. The best is lit ${pc(b)}.` : ''; }
// On the map: unlit stretches of the open route are dotted dark over the line, with a moon tag on the longest.
function litDraw(r) {
  if (!r || screen !== 'detail' || edit || !litOn(r) || !litKnown(r)) return; const l = litOf(r); if (!l.dark.length) return; const ink = dark() ? '#0b0b1c' : '#1b1b3a';
  for (const [a, b] of l.dark) { const P = []; for (let d = a; d < b; d += Math.max(8, 4 / scale)) P.push(at(r, d)); P.push(at(r, b)); cx.lineCap = 'round'; line(P, 10, '#fff'); line(P, 6, ink, 1, [1, 10]); cx.lineCap = 'butt'; }
  const m = at(r, (l.long[0] + l.long[1]) / 2), t = `☾ Unlit ${mi(l.long[1] - l.long[0])}`; cx.font = '700 12.5px Barlow,sans-serif'; const w = cx.measureText(t).width + 16, X = sx(m[0]) + 12, Y = sy(m[1]) - 11;
  cx.fillStyle = ink; cx.beginPath(); cx.roundRect(X, Y, w, 22, 11); cx.fill(); cx.fillStyle = '#fff'; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(t, X + 8, Y + 11.5);
}
