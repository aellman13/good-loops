// ---- website only: a route you drive to can be switched to a run from your door, at the distance you set or a longer one that keeps the trail miles.
// r.ways holds the other choices: L is [the drive, run, longer run] with a gap where the one on show belongs, so nothing points back at itself.
// Where no run there works, it holds only the reason (why).
// Where the runner would set out from: where this route was planned from, the start before it was moved to a lot, the start as it is now, or Home.
const baseNow = () => S.base && kmApart(ll(...S.start), S.base.at) < .7 ? S.base : null;
function homeOf(r) {
  const s = ll(...r.P[0]), pin = pinOf('home')?.[1], b = baseNow(), L = [r.from && { p: r.from, n: r.fromN }, b, S.start && !b && { p: ll(...S.start), n: S.startName }, pin && { p: [pin.la, pin.lo], n: pin.n }];
  return L.find(z => z && z.p[0] != null && kmApart(z.p, s) > 1) || null;
}
// Routes found from a lot, or opened from Saved, don't say they are a drive away. Those within 45 minutes get their drive here. True when any did.
function waysTag() {
  let hit = false; for (const r of routes) { if (r.mins || r.fin || r.wk || r.ways !== undefined || r.want && !baseNow()) continue; const h = homeOf(r); if (!h) continue; const m = minsFrom(h.p, ...ll(...r.P[0])); if (m > 45) continue; const z = startBy(r); Object.assign(r, { mins: m, from: h.p, fromN: h.n }, z ? { spot: z[0], spotSoft: z[3] || 0, spotInfo: z[5] || '' } : {}); hit = true; }
  return hit;
}
let waysBusy = false;
async function waysAsk() {
  if (waysBusy || busy || !G || screen !== 'results' && screen !== 'detail') return; const m = G; waysBusy = true;
  try {
    for (let r; m === G && !busy && (r = [R(), ...routes].find(q => q?.mins && q.ways === undefined && q.E && !q.wk && !q.fin));) {
      const home = homeOf(r), park = r.laps > 1 || !r.trailOf && !r.ob, nm = nameOf(r).replace(/, \d+ laps?\b.*$/, ''); r.ways = null; if (home) r.fromN = home.n; // laps of a park keep to the route's own paths, since no one trail is the point of it
      if (!home) { r.ways = { why: 'home' }; waysShow(); continue; }
      const q = await ask('runto', { o: { ...prefs(), start: toXY(...home.p), include: [], area: null, miles: r.want || S.miles, E: r.E, s: r.s, keep: r.miles, names: park ? [] : [...new Set([...namesOf(r.trailOf || r.trailName || ''), r.trailName, r.trailOf])].filter(Boolean) } });
      if (m !== G) break; if (!q.routes) r.ways = q.near ? q : { ...q, near: kmApart(home.p, ll(...r.P[0])) * 1000, least: 1 }; else r.ways = { i: 0, L: [null, ...q.routes.map(f => { const w = f.want, z = take(f, f); return Object.assign(z, { want: w, trailOf: nm, whole: park || f.whole ? 1 : 0, sc: r.sc }); })] };
      waysShow();
    }
  } catch { } finally { waysBusy = false; }
}
const wayMi = m => (m / MI).toFixed(1), wayAt = (r, i) => i === r.ways.i ? r : r.ways.L[i];
// What running there costs next to driving: the points the way there loses, and why no shorter run is offered.
function wayCost(r) {
  const car = r.ways.L[0], a = ten(car), b = ten(r), key = t => t.replace(/[\d.]+/g, '').replace(/stops?\b/, 'stop').replace(/lights?\b/, 'light').replace(/crossings?\b/, 'crossing').replace(/^ *mi /, ''), was = new Map(lossOf(car).map(z => [key(z[0]), z[1]]));
  const L = b < a ? lossOf(r).map(([t, v]) => [t, v - (was.get(key(t)) || 0)]).filter(z => z[1] >= .3).sort((x, y) => y[1] - x[1]).slice(0, 2).map(z => /busy crossing/.test(z[0]) ? `${busySay(r)}${/,/.test(busySay(r)) ? ',' : ''} with no light` : z[0]) : [], want = car.want || S.miles, left = want - 2 * r.to / MI;
  return (L.length ? ` <b>${b}/10, not ${a}/10,</b> for ${L.join(' and ')}.` : '') + (r.ways.L.every((q, i) => !i || (q || r).want > want + .4) ? ` ${byTime() ? 'A run as short as you set' : `At ${want} mi, a run from home`} ${left > .1 ? `would have only ${left.toFixed(1)} mi on the trail` : 'wouldn’t reach the trail'}.` : '');
}
function waysRow(r) {
  if (edit) return ''; if (!r.ways?.L) return whyNoRun(r); const btn = (_, i) => { const q = wayAt(r, i), t = byTime() ? dur(q.miles * S.pace) : q.miles.toFixed(1) + ' mi'; return `<button data-way="${i}" aria-pressed="${i === r.ways.i}"><b>${i ? 'Run ' + t : `Drive ${q.mins} min`}</b><small>${i ? wayMi(q.on) + (q.whole ? ' mi there' : ' mi on trail') : t + ' run'}</small></button>`; };
  return `<div class="seg ways" role="group" aria-label="How to get to the trail">${r.ways.L.map(btn).join('')}</div>${r.ways.i ? `<p class="dim wayt">${wayMi(r.to)} mi to ${r.whole ? 'the route' : 'the trail'}, ${wayMi(r.on)} mi ${r.whole ? 'around it' : 'on it'}, then home the way you came.${wayCost(r)}</p>` : ''}`;
}
const wayLink = r => r.ways?.L && !r.ways.i ? ` <button class="txt" data-way="1">Run there instead</button>` : '';
const waySpot = i => `<span class="wayl" data-wi="${i}">${wayLink(routes[i])}</span>`;
// Fills the two places in, without redrawing the screen under a finger.
function waysShow() { const r = R(), a = $('#ways'); if (a && r && screen === 'detail') a.innerHTML = waysRow(r); if (screen === 'results') view.querySelectorAll('.wayl').forEach(b => { const q = routes[+b.dataset.wi]; if (q) b.innerHTML = wayLink(q); }); }
// Why there is no run to this trail, where the choice would have been.
function whyNoRun(r) {
  const w = r.ways; if (!r.mins || !w?.why) return ''; const from = r.fromN ? ` from ${esc(r.fromN)}` : '', want = r.want || S.miles, set = byTime() ? 'the time you set' : `a ${+want.toFixed(1)} mi run`;
  if (w.why === 'home') return '<p class="dim wayt">Run there instead? The app doesn’t know where you’d set out from. Choose your own start, then plan this trail again. <button class="txt" data-a="plan">Choose a start</button></p>';
  return `<p class="dim wayt"><b>No run there${from}:</b> ${{ road: `the way there has ${mi(w.m || 0)} on ${w.fast ? 'a fast road' : 'roads'} with no sidewalk.`, short: `the trail is too short for ${set}.` }[w.why] || `${w.least ? 'at least' : 'about'} ${wayMi(w.near)} mi each way, too far for ${set}.`}</p>`;
}
view.addEventListener('click', e => {
  const b = e.target.closest('[data-way]'); if (!b) return; const wi = b.closest('[data-wi]'); if (wi) sel = +wi.dataset.wi; const r = R(), i = +b.dataset.way, w = r?.ways; if (!w?.L || i === w.i && screen === 'detail') return;
  const q = w.L[i], L = [...w.L]; if (!q) return; r.ways = undefined; L[w.i] = r; L[i] = null; q.cum ||= cumul(q.P); q.ways = { i, L }; q.lit_ = undefined; routes[sel] = q; undo = []; if (xsel) xcard(null);
  const y = screen === 'detail' ? sheetEl.scrollTop : 0; if (screen === 'detail') { render(); draw(); } else go('detail'); sheetEl.scrollTop = y; requestAnimationFrame(() => fit(q.P));
});
{ const base = render; render = function () { const o = base.apply(this, arguments); if ((screen === 'results' || screen === 'detail') && !busy && G && waysTag()) base.apply(this, arguments); waysAsk(); return o; }; }
// On the map: where the run joins the trail.
function joinMark(r) {
  if (!r.ways?.i || !(r.to > 150)) return; const [x, y] = at(r, r.to), X = sx(x), Y = sy(y), t = `${r.whole ? 'Route' : 'Trail'} starts, mile ${wayMi(r.to)}`; cx.font = '700 12.5px Barlow,sans-serif'; const w = cx.measureText(t).width + 18;
  cx.beginPath(); cx.arc(X, Y, 7, 0, 7); cx.fillStyle = '#2e9b46'; cx.fill(); cx.lineWidth = 2.5; cx.strokeStyle = '#fff'; cx.stroke(); pinHits.push([X, Y, 9, null]);
  const s = [[X + 14, Y - 11], [X - w - 14, Y - 11], [X - w / 2, Y - 36], [X - w / 2, Y + 14]].find(([a, b]) => freeAt(a, b, w)); if (s) { pill(t, s[0], s[1], w, '#fff', '#13201b', '#2e9b46'); hitPill(s[0], s[1], w); }
}
// ---- an app left open keeps running last week's code. Coming back to it, look for an update and load it; the place on screen is kept.
let awayAt = 0; const myCode = document.querySelector('script[src*="app-"]')?.getAttribute('src');
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'hidden') { awayAt = Date.now(); return; } if (!myCode || !awayAt || Date.now() - awayAt < 30000 || !navigator.onLine) return;
  try { const t = await (await fetch('index.html', { cache: 'no-cache' })).text(), now = /app-[0-9a-f]{8}\.js/.exec(t)?.[0]; if (!now || myCode.endsWith(now) || busy || edit || waits || mode || meWatch != null || sec === 'work' || !$('#sv').hidden || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return; placeWrite(); location.reload(); } catch { }
});
