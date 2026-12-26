// ---- website only: one-way runs. Pick a kind of finish, or one place, and ride back.
const RIDES = __STATIONS__, FINS = [['station', 'Station', 'a station'], ['cafe', 'Café', 'a café'], ['trail', 'Trail lot', 'trail parking'], ['spot', 'My pick', '']];
S.way ??= 'loop'; S.fk ??= 'station'; S.fspot ??= null;
let finPick = false, finBox = []; // finBox: room the finish label takes, so other labels stay off it
 const oneWay = () => S.way === 'one';
const wayChip = () => `<button data-w="way" aria-pressed="${oneWay()}">One way</button>`;
const finSeg = () => `<div class="seg drv fin" role="group" aria-label="Where to finish"><span>Finish<br>at a</span>${FINS.map(([k, n]) => `<button data-fk="${k}" aria-pressed="${S.fk === k}">${k === 'spot' && S.fk === k && S.fspot ? esc(S.fspot.n) : n}</button>`).join('')}</div>`;
function pickFin() { setMode('place'); finPick = true; tip('Tap the map or search for where to finish.', 'Cancel', () => setMode(''), true); $('#q').placeholder = 'Finish: any address or place'; }
function setFin(x, y, n) { const [la, lo] = ll(x, y); S.fspot = { la, lo, n: n || 'the spot you tapped' }; S.fk = 'spot'; S.way = 'one'; keep(); setMode(''); if (screen !== 'plan') go('plan'); else render(); draw(); }
// Stations come with the map. For a map made before that, one small search finds them, and they're kept on the phone.
async function ridesHere() {
  if (M.stations) return M.stations; if (RIDES[S.region]) return M.stations = RIDES[S.region]; const id = S.region, m = M, kept = LS.get('rides', {}); if (kept[id]) return m.stations = kept[id];
  const g = maps.find(z => z.id === id), [la, lo] = g ? g.at : ll(...S.start), d = (g?.half || 6000) / 111132, e = d / Math.cos(la * Math.PI / 180);
  const L = await new Promise((ok, no) => { const w = new Worker('builder.js'), end = f => { clearTimeout(t); w.terminate(); f(); }, t = setTimeout(() => end(() => no(new Error('slow'))), 45000); w.onerror = () => end(() => no(new Error('broke'))); w.onmessage = ({ data: q }) => end(() => q.err ? no(new Error(q.err)) : ok(q.r)); w.postMessage({ stations: [la - d, lo - e, la + d, lo + e] }); });
  for (const k of Object.keys(kept)) if (!REG[k]) delete kept[k]; kept[id] = L; LS.set('rides', kept); return m.stations = L;
}
async function finEnds() {
  if (S.fk === 'spot') return [{ n: S.fspot.n, k: 'spot', p: toXY(S.fspot.la, S.fspot.lo) }];
  if (S.fk === 'cafe') return M.places.filter(p => p[0] === 2).map(p => ({ n: p[1] || 'Café', k: 'cafe', p: [p[2], p[3]] }));
  if (S.fk === 'trail') return (M.trails || []).flatMap(t => t.starts.map(z => ({ n: t.n, k: 'trail', p: [z[1], z[2]] })));
  const L = await ridesHere(), rail = L.filter(z => z[3] !== 'bus' && z[3] !== 'ferry'); // where there are plenty of trains, leave out coach stops and boats
  return (rail.length > 4 ? rail : L).map(([n, la, lo, k]) => ({ n, k, p: toXY(la, lo) }));
}
async function oneLoops() {
  if (S.fk === 'spot' && !S.fspot) return pickFin(); if (!await enough()) return;
  busy = true; msg = ''; lost = []; render(); litSaid = litNote(); const tok = ++hintTok, o = prefs(), say = t => { const b = view.querySelector('.go'); if (b && busy) b.textContent = t; }; hint = []; o.places = undefined;
  const fail = t => { busy = false; msg = t; go('plan'); }, kind = FINS.find(f => f[0] === S.fk); let ends;
  try { if (S.fk === 'station' && !M.stations && !RIDES[S.region]) say('Looking up stations…'); ends = await finEnds(); } catch { return tok === hintTok && fail(navigator.onLine ? 'The free map server is busy, so stations didn’t load. Try again in a minute, or pick another finish.' : 'Finding stations here needs a signal the first time.'); }
  if (tok !== hintTok) return; if (!ends.length) return fail({ station: 'No stations on this map. Try a café or pick a place.', cafe: 'No cafés recorded on this map. Try another finish.', trail: 'No trail parking recorded on this map. Try another finish.' }[S.fk]);
  try {
    const r = await ask('oneway', { o: { ...o, ends, fixed: S.fk === 'spot' } }, p => say(`Comparing routes… ${Math.round(p * 100)}%`)); busy = false; if (tok !== hintTok) return; if (r.error) return fail(r.error);
    routes = r.routes.map(q => take(q, q)); mixRan([]); sel = 0; undo = []; searched = `One way from ${S.startName} to ${S.fk === 'spot' ? S.fspot.n : kind[2]}.${r.need ? ` The shortest good way there is ${r.need.toFixed(1)} mi, so these are longer than you asked.` : ''}`; go('results');
    if (r.risky) tip('No clean route there. This one uses roads without sidewalks, so check the flags.', 'OK', () => tip(''), true); requestAnimationFrame(() => fit(routes.flatMap(q => q.P)));
  } catch { fail('Something broke while comparing routes. Try again.'); }
}
// ---- on a route
const finName = f => f.k === 'spot' || f.k === 'cafe' || f.k === 'trail' ? f.n : /(station|terminal|landing|pier|ferry)/i.test(f.n) ? f.n : `${f.n} ${f.k === 'bus' ? 'bus station' : f.k === 'ferry' ? 'ferry' : 'station'}`;
const finLabel = r => !r.fin ? '' : r.fin.k === 'spot' && routes.length > 1 && r.top?.[0] ? `Via ${r.top[0].replace(/^The /, '')}` : `${r.fin.rev ? 'From' : 'To'} ${finName(r.fin)}`;
const shapeOf = r => r.fin || Math.hypot(r.P[0][0] - r.P.at(-1)[0], r.P[0][1] - r.P.at(-1)[1]) > 200 ? 'one way' : r.ob ? 'out and back' : r.laps > 1 ? `in ${r.laps} laps` : 'loop';
// The ride home, or out first when the route has been reversed. Google Maps has the times, so none are shown here.
function rideRow(r) {
  if (!r.fin) return ''; const p = q => ll(...q).map(v => v.toFixed(6)).join(','), a = r.P.at(-1), b = r.P[0], out = r.fin.rev;
  return `<p class="park ride"><b>⇄</b><a href="https://www.google.com/maps/dir/?${esc(new URLSearchParams({ api: 1, origin: p(a), destination: p(b), travelmode: 'transit' }))}" target="_blank" rel="noopener">${out ? 'Ride out first to' : 'Ride back from'} ${esc(finName(r.fin))}</a></p>`;
}
// Finish flags on the map: the name for the route you're looking at, a small flag for the others.
function finMarks(C) {
  if (screen === 'plan') { if (oneWay() && S.fk === 'spot' && S.fspot) dot(...toXY(S.fspot.la, S.fspot.lo), 10, C.red, C.bg, 'F'); return; }
  finBox = []; const L = screen === 'results' ? routes : screen === 'detail' ? [R()] : [];
  for (const r of [...L.filter(q => q !== R()), R()]) {
    if (!r || !L.includes(r)) continue; const a = r.P[0], b = r.P.at(-1); if (!r.fin && Math.hypot(a[0] - b[0], a[1] - b[1]) < 60) continue; const on = r === R(); dot(b[0], b[1], on ? 10 : 7, on ? C.red : C.bg, on ? C.bg : C.red, on ? 'F' : ''); if (!on || !r.fin) continue;
    const t = r.fin.rev ? 'Finish' : r.fin.n.length > 24 ? r.fin.n.slice(0, 23).trim() + '…' : r.fin.n; cx.font = '700 12.5px Barlow,sans-serif'; const w = cx.measureText(t).width + 14, X = sx(b[0]), Y = sy(b[1]), l = X + 15 + w > vw - 8 ? X - 15 - w : X + 15; cx.beginPath(); cx.roundRect(l, Y - 11, w, 22, 11); cx.fillStyle = C.red; cx.fill(); cx.fillStyle = C.bg; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(t, l + 7, Y + .5); for (let q = 0; q <= w; q += 14) finBox.push([l + q, Y, 11, null]); finBox.push([X, Y, 10, null]);
  }
}
view.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.w === 'way') { S.way = oneWay() ? 'loop' : 'one'; keep(); msg = ''; plan(); draw(); }
  if (d.fk) { const again = d.fk === 'spot' && S.fk === 'spot'; S.fk = d.fk; keep(); msg = ''; plan(); draw(); if (d.fk === 'spot' && (again || !S.fspot)) pickFin(); } // tapping your place again changes it
});
