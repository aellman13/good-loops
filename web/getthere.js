// ---- website only: a route you drive to can be switched to a run from your door, at the distance you set or a longer one that keeps the trail miles.
// r.ways holds the other choices: L is [the drive, run, longer run] with a gap where the one on show belongs, so nothing points back at itself.
// Where no run there works, it holds only the reason (why).
const homeOf = r => { const p = r.from ? toXY(...r.from) : S.start; return p && hyp2(...p, ...r.P[0]) > 400 ? p : null; };
let waysBusy = false;
async function waysAsk() {
  if (waysBusy || busy || !G || screen !== 'results' && screen !== 'detail') return; const m = G; waysBusy = true;
  try {
    for (let r; m === G && !busy && (r = [R(), ...routes].find(q => q?.mins && q.ways === undefined && q.E && !q.wk));) {
      const home = homeOf(r), park = r.laps > 1 || !r.trailOf && !r.ob, nm = nameOf(r).replace(/, \d+ laps?\b.*$/, ''); r.ways = null; // laps of a park keep to the route's own paths, since no one trail is the point of it
      if (!home) continue;
      const q = await ask('runto', { o: { ...prefs(), start: home, include: [], area: null, miles: r.want || S.miles, E: r.E, s: r.s, keep: r.miles, names: park ? [] : [...new Set([...namesOf(r.trailOf || r.trailName || ''), r.trailName, r.trailOf])].filter(Boolean) } });
      if (m !== G) break; if (!q.routes) r.ways = q; else r.ways = { i: 0, L: [null, ...q.routes.map(f => { const w = f.want, z = take(f, f); return Object.assign(z, { want: w, trailOf: nm, whole: park || f.whole ? 1 : 0, sc: r.sc }); })] };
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
  if (!r.ways?.L || edit) return ''; const btn = (_, i) => { const q = wayAt(r, i), t = byTime() ? dur(q.miles * S.pace) : q.miles.toFixed(1) + ' mi'; return `<button data-way="${i}" aria-pressed="${i === r.ways.i}"><b>${i ? 'Run ' + t : `Drive ${q.mins} min`}</b><small>${i ? wayMi(q.on) + (q.whole ? ' mi there' : ' mi on trail') : t + ' run'}</small></button>`; };
  return `<div class="seg ways" role="group" aria-label="How to get to the trail">${r.ways.L.map(btn).join('')}</div>${r.ways.i ? `<p class="dim wayt">${wayMi(r.to)} mi to ${r.whole ? 'the route' : 'the trail'}, ${wayMi(r.on)} mi ${r.whole ? 'around it' : 'on it'}, then home the way you came.${wayCost(r)}</p>` : ''}`;
}
const wayLink = r => r.ways?.L && !r.ways.i ? ` <button class="txt" data-way="1">Run there instead</button>` : '';
// Fills the two places in, without redrawing the screen under a finger.
function waysShow() { const r = R(); if (!r) return; const a = $('#ways'), b = $('#wayl'); if (a && screen === 'detail') a.innerHTML = waysRow(r); if (b && screen === 'results') b.innerHTML = wayLink(r); }
// Why there is no run to this trail, for "Where to start".
function whyNoRun(r) {
  const w = r.ways; if (!r.mins || !w?.why) return ''; const far = w.near ? `, about ${wayMi(w.near)} mi each way` : '';
  return `<p class="dim">${{ road: `Not offered as a run from home: the way there has ${mi(w.m || 0)} on ${w.fast ? 'a fast road' : 'roads'} with no sidewalk.`, short: 'Not offered as a run from home: this trail is too short for the distance you set.' }[w.why] || `Too far to run there from home at the distance you set${far}.`}</p>`;
}
view.addEventListener('click', e => {
  const b = e.target.closest('[data-way]'); if (!b) return; const r = R(), i = +b.dataset.way, w = r?.ways; if (!w?.L || i === w.i && screen === 'detail') return;
  const q = w.L[i], L = [...w.L]; if (!q) return; r.ways = undefined; L[w.i] = r; L[i] = null; q.cum ||= cumul(q.P); q.ways = { i, L }; q.lit_ = undefined; routes[sel] = q; undo = []; if (xsel) xcard(null);
  const y = screen === 'detail' ? sheetEl.scrollTop : 0; if (screen === 'detail') { render(); draw(); } else go('detail'); sheetEl.scrollTop = y; requestAnimationFrame(() => fit(q.P));
});
{ const base = render; render = function () { const o = base.apply(this, arguments); waysAsk(); return o; }; }
// On the map: where the run joins the trail.
function joinMark(r) {
  if (!r.ways?.i || !(r.to > 150)) return; const [x, y] = at(r, r.to), X = sx(x), Y = sy(y), t = `${r.whole ? 'Route' : 'Trail'} starts, mile ${wayMi(r.to)}`; cx.font = '700 12.5px Barlow,sans-serif'; const w = cx.measureText(t).width + 18;
  cx.beginPath(); cx.arc(X, Y, 7, 0, 7); cx.fillStyle = '#2e9b46'; cx.fill(); cx.lineWidth = 2.5; cx.strokeStyle = '#fff'; cx.stroke(); pinHits.push([X, Y, 9, null]);
  const s = [[X + 14, Y - 11], [X - w - 14, Y - 11], [X - w / 2, Y - 36], [X - w / 2, Y + 14]].find(([a, b]) => freeAt(a, b, w)); if (s) { pill(t, s[0], s[1], w, '#fff', '#13201b', '#2e9b46'); hitPill(s[0], s[1], w); }
}
