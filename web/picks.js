// ---- website only: routes that runners and running groups recommend, mixed in with the normal results and marked with a small icon
const PICKS = __PICKS__, PICKED = 'December 2026', PICK = Object.fromEntries(PICKS.map(p => [p.id, p])), toMap = q => [(q[1] - M.origin[0]) * M.origin[2], (q[0] - M.origin[1]) * M.origin[3]];
const recIcon = (r, t = 'Recommended by runners') => PICK[r.pick] ? `<svg class="reci" viewBox="0 0 24 24" role="img" aria-label="${t}"><circle cx="12" cy="12" r="12"/><circle class="h" cx="14.8" cy="5.4" r="1.9"/><path d="M7.6 10.4l3-2.4 3.2 1-2 4.4 2.9 2.2-.8 4M11.4 13.8l-1.7 2.8-3.6.3M13.8 9l1.8 2.5 2.7.1"/></svg>` : '';
// Recommended routes that fit this distance: on foot from the start, or from their own start when it is within lim minutes.
async function recs(o, lim) {
  if (o.include?.length || o.area || o.end) return [];
  const L = PICKS.map(p => { const at = toMap(p.at), m = mins([0, ...at]); return { ...p, at, pts: p.pts.map(toMap), m, far: m > 4 && m <= lim }; }).filter(p => p.far || Math.hypot(p.at[0] - o.start[0], p.at[1] - o.start[1]) < o.miles * MI);
  if (!L.length) return []; try { return (await ask('picks', { o: { ...o, picks: L.map(({ id, kind, mi, min, only, at, pts, m, far, park }) => ({ id, kind, mi, min, only, at, pts, m, far, park })) } })) || []; } catch { return []; }
}
const drivenCost = q => q.score + (q.mins || 0) * COST;
// A route already in the list that is the same run gets the icon. Up to two others join, in order of their match.
function mixRecs(rec) {
  const dots = P => { const o = []; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 25)); for (let j = 0; j < n; j++) o.push([a + (c - a) * j / n, b + (d - b) * j / n]); } return o; }, cell = (x, y) => Math.floor(x / 35) + '_' + Math.floor(y / 35);
  const shape = P => { const D = dots(P), near = new Set(); for (const [x, y] of D) for (const i of [-35, 0, 35]) for (const j of [-35, 0, 35]) near.add(cell(x + i, y + j)); return { D, near }; }, on = (a, b) => a.D.filter(p => b.near.has(cell(...p))).length / Math.max(1, a.D.length); // the two sides of a park drive count as the same road
  const S = routes.map(r => shape(r.P)), n = routes.length, done = new Set(), add = [];
  for (const q of [...rec].sort((a, b) => drivenCost(a) - drivenCost(b))) {
    if (done.has(q.pick)) continue; const s = shape(q.P), line = shape(q.line), loop = PICK[q.pick].kind !== 'ob'; let same = false; // any stretch of a recommended trail counts, but a loop has to be the whole loop
    for (let i = 0; i < n; i++) if (on(S[i], line) > .75 && (!loop || on(line, S[i]) > .85)) { routes[i].pick ||= q.pick; same = true; }
    if (!same && add.length < 2 && drivenCost(q) < 1.65) { const r = take(q, q); r.sc = drivenCost(q); add.push(r); same = true; } if (same) done.add(q.pick); // below about 25 match it isn't worth showing
  }
  routes = [...routes, ...add].sort((a, b) => a.sc - b.sc);
  // laps of one park from two starts are one choice: keep the nearer start
  routes = routes.filter((r, i) => !r.lapName && PICK[r.pick]?.kind !== 'laps' || !routes.some((q, j) => q !== r && nameOf(q) === nameOf(r) && ((q.mins || 0) < (r.mins || 0) || (q.mins || 0) === (r.mins || 0) && j < i)));
}
const recNote = () => routes.some(r => PICK[r.pick]) ? `<p class="dim recn">${recIcon(routes.find(r => PICK[r.pick]))} Recommended by local runners, a club or a running guide</p>` : '';
const recRow = r => PICK[r.pick] ? ` <button class="rec" data-sec="pick" aria-label="Why runners recommend this route">${recIcon(r, '')}Runners’ pick</button>` : '';
function recBox(r) {
  const p = PICK[r.pick]; if (!p) return ''; const part = p.kind === 'ob' ? ' It’s cut to fit your distance.' : '';
  return `<h2 style="margin-top:4px">${recIcon(r)} ${esc(p.n)}</h2><p><b>Recommended by ${esc(p.by)}.</b> ${esc(p.why)}</p>${p.meet ? `<p>${esc(p.meet)}</p>` : ''}<h2>Where this comes from</h2><ul class="list">${p.src.map(([n, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('')}</ul><p class="dim">Checked ${PICKED}. The line is drawn from those descriptions on this app’s streets and trails, so it can differ a little from what they run.${part}</p>`;
}
