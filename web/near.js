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
function hillSay() { if (S.hills !== 'hilly' || !routes.length || routes.some(r => r.wk)) return ''; const b = routes.reduce((a, r) => r.climb / r.miles > a.climb / a.miles ? r : a); return b.climb / b.miles < 60 ? `No real hills within reach. The hilliest route here climbs ${Math.round(b.climb)} ft in ${b.miles.toFixed(1)} miles.` : ''; }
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
  if (!l.dark.length) return '<b class="lit1">Lit all the way</b>'; return `<b class="${l.un / r.cum.at(-1) > .25 ? 'miss' : 'lit1'}">Lit ${pc(1 - l.un / r.cum.at(-1))}</b> · unlit at mile ${l.dark.length > 3 ? `${litAt(l.long)} and ${l.dark.length - 1} shorter stretches` : l.dark.map(litAt).join(', ').replace(/, ([^,]*)$/, ' and $1')}`;
}
const litAt = z => { const a = (z[0] / MI).toFixed(1), b = (z[1] / MI).toFixed(1); return a === b ? a : `${a} to ${b}`; };
const litShort = r => !litOn(r) || !litKnown(r) ? '' : litOf(r).dark.length ? `Lit ${pc(1 - litOf(r).un / r.cum.at(-1))}` : 'Lit';
const litBadge = r => { const t = litShort(r); return t ? `<small class="litb${litOf(r).un / r.cum.at(-1) > .25 ? ' miss' : ''}">${t}</small>` : ''; };
// Where nothing is recorded: streets with houses are probably lit, paths and trails probably not. Said in words, never as a share.
const LITGUESS = true;
function litGuess(r) { const T = r.cum.at(-1), path = (wayLen(r, 0)) / T; return `${path > .85 ? 'Probably dark: it’s nearly all path' : path < .15 ? 'Streets are probably lit' : 'Streets probably lit, the path probably dark'}. ${litOf(r).known >= .25 ? 'Lighting is on the map for only part of this route' : 'Lighting isn’t on the map here'}.`; }
// When lit streets were asked for and no route is mostly lit, say so above the list.
function litNone() { if (!night() || !routes.length || routes.some(r => r.wk)) return ''; const K = routes.filter(litKnown); if (!K.length) return ''; const b = Math.max(...K.map(r => 1 - litOf(r).un / r.cum.at(-1))); return b < .6 ? `No well-lit route of this length from here. The best is lit ${pc(b)}.` : ''; }
// On the map: unlit stretches of the open route are dotted dark over the line, with a moon tag on the longest.
function litDraw(r) {
  if (!r || screen !== 'detail' || edit || !litOn(r) || !litKnown(r)) return; const l = litOf(r); if (!l.dark.length) return; const ink = dark() ? '#0b0b1c' : '#1b1b3a';
  for (const [a, b] of l.dark) { const P = []; for (let d = a; d < b; d += Math.max(8, 4 / scale)) P.push(at(r, d)); P.push(at(r, b)); cx.lineCap = 'round'; line(P, 10, '#fff'); line(P, 6, ink, 1, [1, 10]); cx.lineCap = 'butt'; }
  const put = []; cx.font = '700 12.5px Barlow,sans-serif'; cx.textAlign = 'left'; cx.textBaseline = 'middle';
  for (const z of [...l.dark].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, 5)) { // a tag on each stretch, the longest first; one that would sit on another is skipped
    const m = at(r, (z[0] + z[1]) / 2), t = `☾ Unlit, mile ${litAt(z)}`, w = cx.measureText(t).width + 16, X = sx(m[0]) + 12, Y = sy(m[1]) - 11; if (put.some(q => Math.abs(q[0] - X) < Math.max(w, q[2]) && Math.abs(q[1] - Y) < 26)) continue; put.push([X, Y, w]);
    cx.fillStyle = ink; cx.beginPath(); cx.roundRect(X, Y, w, 22, 11); cx.fill(); cx.fillStyle = '#fff'; cx.fillText(t, X + 8, Y + 11.5); }
}
// ---- what other runners said about the ground: one line with how many and how lately, and each report with its date on a tap.
// Only words a runner tapped are shown, never the app's own guess.
const CWORD = Object.fromEntries([...SMALL, ...NICE, ...ROWS.wet[1], ['uneven', 'Uneven footing'], ['rough', 'Rough footing'], ['close', 'Cars too close'], ['crowded', 'Crowded']]);
const crowdWords = z => [z.say?.wet, ['uneven', 'rough'].includes(z.say?.foot) && z.say.foot, z.say?.cars === 'close' && 'close', z.say?.ppl === 'crowded' && 'crowded', ...(z.why || [])].filter(k => k && CWORD[k]).filter((k, i, a) => a.indexOf(k) === i);
const crowdDay = day => { const n = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5) - day, d = new Date(day * 864e5 + 432e5); return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : d.toLocaleDateString('en-US', n < 7 ? { weekday: 'short', month: 'short', day: 'numeric' } : n < 300 ? { month: 'short', day: 'numeric' } : { month: 'short', year: 'numeric' }); };
function crowdLine(names, at) {
  const c = crowd(names.filter(Boolean).map(tKey), at); if (!c?.L?.length) return ''; const L = [...c.L].sort((a, b) => b.day - a.day), today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), wk = L.filter(z => today - z.day < 7), use = wk.length ? wk : L;
  const n = {}; for (const z of use) for (const k of crowdWords(z)) n[k] = (n[k] || 0) + 1; const top = Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => CWORD[e[0]].toLowerCase()), up = use.reduce((a, z) => a + z.up, 0) / use.length;
  const who = `${use.length} runner${use.length > 1 ? 's' : ''}${wk.length ? ' this week' : ', last ' + crowdDay(L[0].day).replace(/^[A-Z]/, c => /Today|Yesterday/.test(crowdDay(L[0].day)) ? c.toLowerCase() : 'on ' + c)}`, sum = top.join(', ') || (up > .33 ? 'liked it' : up < -.33 ? 'didn’t like it' : 'it was OK');
  return `<details class="crw2"><summary><b>${who}:</b> ${sum}<span class="more">${L.length > 1 ? 'See all ' + L.length : 'See it'}</span></summary><ul>${L.slice(0, 12).map(z => `<li><b>${crowdDay(z.day)}</b> · ${z.up > 0 ? 'Great' : z.up < 0 ? 'Bad' : 'OK'}${crowdWords(z).length ? ' · ' + crowdWords(z).map(k => CWORD[k]).join(', ') : ''}</li>`).join('')}</ul><p class="dim">From runners using this app, for the whole trail. No names are kept.</p></details>`;
}
// ---- photos that fail. A photo that doesn't load leaves the row. A Street View tile is checked with Google first (its free "is there a photo here" lookup):
// no photo, no tile; a photo, and the tile says its year. If the lookup isn't switched on for the key, tiles stay as they were.
view.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.closest('[data-pic]')?.remove(); }, true);
const svSeen = LS.get('svseen', {}); let svOff = false, svSaveT = 0;
async function svHas(la, lo) {
  const k = (+la).toFixed(4) + ',' + (+lo).toFixed(4); if (k in svSeen) return svSeen[k]; if (svOff || !SVKEY || !navigator.onLine) return null;
  try { const a = await fetch(`https://maps.googleapis.com/maps/api/streetview/metadata?location=${la},${lo}&radius=80&source=outdoor&key=${SVKEY}`, { signal: AbortSignal.timeout(6000) }), j = await a.json();
    if (j.status === 'OK') svSeen[k] = (j.date || '').slice(0, 4) || 1; else if (j.status === 'ZERO_RESULTS' || j.status === 'NOT_FOUND') svSeen[k] = 0; else { svOff = true; return null; }
    clearTimeout(svSaveT); svSaveT = setTimeout(() => { const K = Object.keys(svSeen); for (const x of K.slice(0, Math.max(0, K.length - 400))) delete svSeen[x]; LS.set('svseen', svSeen); }, 2000); return svSeen[k];
  } catch { return null; }
}
function svMark(b, v) {
  if (v === 0) { const on = b.getAttribute('aria-pressed') === 'true', next = b.nextElementSibling || b.previousElementSibling, box = b.parentNode; b.remove(); if (b.dataset.lk && on) next?.dataset.lk ? next.click() : (box.previousElementSibling?.id === 'look' && box.previousElementSibling.remove(), box.remove()); }
  else if (v > 1 && b.classList.contains('svt') && !b.querySelector('i')) b.querySelector('b').insertAdjacentHTML('beforeend', `<i> ${v}</i>`);
}
function svTidy() { for (const b of view.querySelectorAll('.svt:not([data-ck]), [data-lk]:not([data-ck])')) { b.dataset.ck = 1; const [la, lo] = (b.dataset.svt || b.dataset.lk).split(','); svHas(la, lo).then(v => { if (v != null && b.isConnected) svMark(b, v); }); } }
new MutationObserver(svTidy).observe(view, { childList: true, subtree: true });

// ---- Type an exact distance (13.1, 26.2) or time: tap the number. The − and + buttons still move by halves.
function typeDist(num) {
  if (num.querySelector('input')) return;
  const t = byTime(), sp = num.querySelector('#mi'), was = t ? S.time : S.miles, big = num.closest('.big');
  sp.innerHTML = `<input class="typ" type="text" inputmode="decimal" enterkeyhint="done" maxlength="5" value="${was}" aria-label="${t ? 'Minutes' : 'Miles'}">`;
  if (t && $('#miu')) $('#miu').textContent = 'min';
  const f = sp.firstChild; let done = false; f.focus(); f.select();
  const end = ok => {
    if (done) return; done = true;
    const v = parseFloat(f.value.replace(',', '.'));
    if (ok && v > 0 && v !== was) { if (t) setMin(Math.round(v)); else { S.miles = Math.max(LO_MI, Math.min(HI_MI, Math.round(v * 100) / 100)); keep(); } }
    msg = ''; plan(); if (big) view.querySelector('.big .num')?.focus?.();
  };
  f.addEventListener('keydown', e => { if (e.key === 'Enter') end(true); else if (e.key === 'Escape') end(false); e.stopPropagation(); });
  f.addEventListener('blur', () => end(true));
  f.addEventListener('click', e => e.stopPropagation());
}
view.addEventListener('click', e => { const n = e.target.closest('.dist .num'); if (n && !e.target.closest('button')) { e.stopPropagation(); typeDist(n); } }, true);

// ---- When the run is. Everything about light (lit streets, dark stretches, trails that close at sunset) follows this time, not the clock. A time that has passed falls back to now.
const dayIso = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function runAt() { const w = S.when; if (!w) return new Date(); const d = new Date(w.d + 'T00:00'); d.setMinutes(w.m); if (isNaN(d) || +d < Date.now() - 18e5) { S.when = null; keep(); return new Date(); } return d; }
const hmOf = m => new Date(2000, 0, 1, 0, m).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const whenText = () => { runAt(); const w = S.when; return w ? `${w.d === dayIso(0) ? 'Today' : 'Tomorrow'}, ${hmOf(w.m)}` : 'Now'; };
function whenPick(day, m) { // day: -1 now, 0 today, 1 tomorrow
  if (day < 0) S.when = null; else {
    const now = new Date(), cur = now.getHours() * 60 + now.getMinutes(); m ??= S.when?.m ?? S.usual ?? 420;
    if (!day && m <= cur) m = Math.min(1425, Math.ceil((cur + 30) / 30) * 30); S.when = { d: dayIso(day), m };
  }
  litOff = 0; LS.set('litoff', 0); keep();
}
function whenRow() {
  runAt(); const w = S.when, open = rowOpen === 'when', day = !w ? -1 : w.d === dayIso(0) ? 0 : 1, t = w ? `${String(Math.floor(w.m / 60)).padStart(2, '0')}:${String(w.m % 60).padStart(2, '0')}` : '';
  return `<div class="drv whn">${rowBtn('When', open ? '' : whenText(), 'when', `When you’ll run: ${whenText()}`)}${open ? `<div class="seg" role="group" aria-label="Which day">${[[-1, 'Now'], [0, 'Today'], [1, 'Tomorrow']].map(([k, n]) => `<button data-wd="${k}" aria-pressed="${k === day}">${n}</button>`).join('')}</div>${w ? `<label class="wht"><span>Start at</span><input type="time" id="wht" step="300" value="${t}" aria-label="Start time"></label>` : ''}` : ''}</div>`;
}
view.addEventListener('click', e => { const b = e.target.closest('[data-wd]'); if (!b) return; whenPick(+b.dataset.wd); if (+b.dataset.wd < 0) rowOpen = ''; msg = ''; plan(); });
view.addEventListener('change', e => { if (e.target.id !== 'wht' || !S.when) return; const [h, m] = e.target.value.split(':').map(Number); if (isNaN(h) || isNaN(m)) return; S.usual = h * 60 + m; whenPick(S.when.d === dayIso(0) ? 0 : 1, S.usual); plan(); });
