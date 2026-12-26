// ---- website only: a drive limit means "up to", so routes on foot and trails to drive to compete.
// Beyond the map on the phone, a light search finds long trails; the full map is fetched only for the one you pick.
const driveMin = km => { const road = km * 1.3 / 1.609; return Math.round(3 + 60 * road / Math.min(45, 26 + .7 * road)); }; // estimate, no traffic
const driveKm = min => { let k = 1; while (k < 35 && driveMin(k + 1) <= min) k++; return k; };
const kind = t => [t.s?.join(' and '), t.w ? `${t.w[0] === t.w[1] ? t.w[0] : t.w.join(' to ')} ft wide` : '', t.lit != null ? t.lit > .8 ? 'lit' : t.lit < .2 ? 'no lights' : 'partly lit' : '', t.rough ? 'rough in places' : ''].filter(Boolean).join(', ');
const DRIVES = [0, 10, 15, 20, 30, 45], COST = .008; // what a minute of driving costs in the ranking: about 4 match points per 10 minutes
const driveSeg = () => `<div class="seg drv" role="group" aria-label="Most you’d drive, in minutes"><span>Drive up to<br>(minutes)</span>${DRIVES.map(q => `<button data-dr="${q}" aria-pressed="${q ? !!S.drive && S.mins === q : !S.drive}">${q}</button>`).join('')}</div>`;
const trailKey = n => (n || '').toLowerCase().replace(/^the /, '').replace(/ \(.*\)$/, '');
let far = { key: '', L: null, err: '' };
function farFind() { // trails past the edge of this map
  const [la, lo] = ll(...S.start), c = [Math.round(la * 20) / 20, Math.round(lo * 20) / 20], key = c + '|' + S.mins; if (far.key === key && !far.err) return;
  const f = far = { key, L: null, err: '' }, w = new Worker('builder.js'), done = () => { w.terminate(); if (far !== f || !(screen === 'far' || screen === 'results' && S.drive)) return; const y = $('#sheet').scrollTop; render(); $('#sheet').scrollTop = y; };
  w.onerror = () => { f.err = 'The search for farther trails broke.'; done(); }; w.onmessage = ({ data: m }) => { if (m.err) f.err = navigator.onLine ? 'The free map server is busy, so farther trails aren’t shown.' : 'Finding farther trails needs a signal.'; else f.L = m.r; done(); };
  w.postMessage({ center: c, wide: driveKm(S.mins) + 3 });
}
// A guess at the match before the trail is mapped. Trails long enough for the run scored 84 to 96 in the hand-built towns, short ones much less.
const guess = t => Math.round(45 + 43 * Math.min(1, 2 * t.mi / S.miles) - (t.s?.[0] === 'dirt' ? 12 : 0) - (t.rough ? 6 : 0) - t.m * COST * 55);
function farList() {
  const [la, lo] = ll(...S.start), k = Math.cos(la * Math.PI / 180), have = new Set(routes.filter(r => r.mins).map(r => trailKey(r.trailOf)));
  return (far.L || []).map((t, i) => ({ ...t, i, m: driveMin(Math.hypot(t.la - la, (t.lo - lo) * k) * 111.1) })).filter(t => t.m <= S.mins && t.m > 4 && !have.has(trailKey(t.n)) && !routes.some(r => !r.mins && r.trail > .5 && trailKey(r.trailName) === trailKey(t.n))).map(t => ({ ...t, g: guess(t) })).sort((a, b) => b.g - a.g);
}
// Only the farther trails, for a workout with nowhere good nearby
function farScreen() { go('far'); farFind(); farView(); }
function farView() {
  const L = farList().slice(0, 12);
  view.innerHTML = `<div class="row sp"><h1>Trails to drive to</h1><button class="txt" data-a="plan">Back</button></div><p class="dim">Within about ${S.mins} min of ${esc(S.startName)}, best first. Drive times are estimates.</p>${far.err ? `<p class="w" role="alert">${far.err}</p><button class="alt" data-w="faragain" style="width:100%">Try again</button>` : !far.L ? '<p>Searching for trails…</p>' : L.length ? `<ul class="list">${L.map(t => `<li><button class="txt" data-w="farpick" data-i="${t.i}">${esc(t.n)}</button><br>${[t.m + ' min drive', t.mi + ' mi', kind(t)].filter(Boolean).join(', ')}</li>`).join('')}</ul>` : '<p>No long trails recorded that close.</p>'}`;
}
// Everything in reach, best first: finished routes with their match, and farther trails with an estimate.
function reachBox() {
  if (!S.drive || !REG[S.region].dyn || R()?.wk) return ''; if (far.err) return `<p class="dim">${far.err} <button class="txt" data-w="faragain">Try again</button></p>`; if (!far.L) return '<p class="dim" id="farwait">Looking for trails farther out…</p>';
  const F = farList().slice(0, 6); if (!F.length) return ''; const L = [...routes.map((r, i) => ({ r, i, g: match(r) ?? 0 })), ...F.map(t => ({ t, g: t.g }))].sort((a, b) => b.g - a.g); while (L.length > 8) L.splice(L.findLastIndex(z => z.t || z.r.mins), 1); // routes on foot stay
  return `<div class="box"><b>Best first</b><ul class="list">${L.map(({ r, i, t, g }) => r ? `<li><button class="txt" data-ro="${i}">${recIcon(r)}${i + 1}. ${esc(label(r, i))}</button><br>${g} match, ${r.mins ? r.mins + ' min drive' : 'on foot'}</li>` : `<li><button class="txt" data-w="farpick" data-i="${t.i}">${esc(t.n)}</button><br>About ${g} match, ${t.m} min drive, ${[t.mi + ' mi', t.s?.join(' and ')].filter(Boolean).join(', ')}</li>`).join('')}</ul><p class="dim">“About” means not mapped yet. Tap one to map it and plan ${S.miles} mi there.</p></div>`;
}
async function mixLoops() {
  if (!await enough()) return; busy = true; msg = ''; render(); litSaid = litNote(); const o = prefs(), tok = ++hintTok; hint = []; o.places = undefined;
  if (S.coffee) { const c = M.places.filter(p => p[0] === 2).map(p => [Math.hypot(p[2] - o.start[0], p[3] - o.start[1]), p]).filter(p => p[0] > 60).sort((a, b) => a[0] - b[0])[0]; if (c && c[0] < 1200) o.end = [c[1][2], c[1][3]]; }
  const spots = (M.trails || []).filter(t => !(t.ft >= 220) && !(t.mi < 1.5)).flatMap(t => t.starts.map(z => ({ n: z[0], t: t.n, p: [z[1], z[2]], m: mins(z) })).sort((a, b) => a.m - b.m).slice(0, 2)).filter(z => z.m > 4 && z.m <= S.mins).sort((a, b) => a.m - b.m).slice(0, 18);
  const say = (t, a, b) => p => { const el = view.querySelector('.go'); if (el && busy) el.textContent = `${t} ${Math.round((a + (b - a) * p) * 100)}%`; }, cut = spots.length ? .3 : 1; if (REG[S.region].dyn) farFind();
  try {
    const foot = await ask('loops', { o }, say('Comparing routes on foot…', 0, cut)), car = spots.length ? await ask('drive', { o: { ...o, spots, mix: 1 } }, say('Checking trailheads…', cut, 1)) : { error: 1 }, rec = await recs(o, S.mins), liked = await likedBack(o, S.mins); busy = false; if (tok !== hintTok) return;
    const A = foot.error ? [] : foot.routes, C = (car.routes || []).filter(q => !A.some(r => r.trail > .5 && trailKey(r.trailName) === trailKey(q.trailOf) && r.score <= q.score + q.mins * COST)), cost = q => q.score + (q.mins || 0) * COST, by = (a, b) => cost(a) - cost(b);
    const must = [...[...A].sort(by).slice(0, 2), ...[...C].sort(by).slice(0, 1)], L = [...must, ...[...A, ...C].sort(by).filter(q => !must.includes(q)).slice(0, 5 - must.length)].sort(by); // always the best two on foot and the best drive
    if (!L.length && !rec.length && !liked.length) { msg = foot.error; go('plan'); return; }
    routes = L.map(q => take(q, q)); for (const r of routes) r.sc = cost(r); mixRecs(rec); mixRan(liked); lost = [...(car.lost || []), ...(foot.lost || [])].slice(0, 6); searched = `On foot or up to ${S.mins} min drive from ${S.startName}. A drive lowers the match a little.`; sel = 0; undo = []; go('results');
    if (foot.risky && !routes[0].mins) tip('No clean route on foot from here. It uses roads without sidewalks, so check the flags.', 'OK', () => tip(''), true); requestAnimationFrame(() => fit(routes.flatMap(q => q.P)));
  } catch { busy = false; msg = 'Something broke while comparing routes. Try again.'; render(); }
}
async function farPick(t) {
  S.drive = false; if (!await arrive(t.la, t.lo, t.n)) return; // then start from the closest parking recorded beside the trail
  const T = (M.trails || []).filter(z => trailKey(z.n) === trailKey(t.n)).flatMap(z => z.starts), P = T.sort((a, b) => Math.hypot(a[1] - S.start[0], a[2] - S.start[1]) - Math.hypot(b[1] - S.start[0], b[2] - S.start[1]))[0];
  if (P && Math.hypot(P[1] - S.start[0], P[2] - S.start[1]) < 6000) { off = [P[1], P[2]]; setStart(P[1], P[2], P[0]); }
  await findLoops(); if (!P && screen === 'results') tip('No parking is recorded by this trail, so check before you drive.', 'OK', () => tip(''), true);
}
view.addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (d?.w === 'faragain') { far.key = ''; farFind(); render(); } if (d?.w === 'farpick') farPick(far.L[d.i]); });
