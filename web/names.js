// ---- website only: names that say where a route goes and what shape it is, and never the same name twice in one list.
// What the route runs through, longest first: parks, then named trails outside them, then neighborhoods.
function areasOf(r) {
  const A = {}, q = G.edges.q, f = G.edges.f, nm = G.edges.n, big = (M.parkNames || []).filter(p => !p[4] && p[3] > 40000 && !/Cemetery|Golf|Estuarine/.test(p[0])).map(p => ({ n: p[0], x: p[1], y: p[2], r: Math.sqrt(p[3] / Math.PI) })), add = (n, l, k, p) => { const a = A[n] ||= { n, l: 0, k, far: p }; a.l += l; };
  r.E.forEach((e, i) => { const l = r.cum[r.at[i + 1]] - r.cum[r.at[i]], p = r.P[(r.at[i] + r.at[i + 1]) >> 1], t = f[e] >> 12 & 1 ? (G.names[nm[e]] || '').replace(/^The /, '') : ''; let b = null, bd = 1.45;
    if (q[e] / 40 >= 4) for (const z of big) { const d = Math.hypot(z.x - p[0], z.y - p[1]) / z.r; if (d < bd) { bd = d; b = z; } }
    if (b && !/Trail|Aqueduct|Greenway|Path$|Boardwalk/.test(t)) add(b.n, l, 'park', p); else if (t) add(t, l, 'trail', p); else add(homeTown(...p), l, 'town', p); });
  return Object.values(A).sort((a, b) => b.l - a.l);
}
function routeName(r) {
  const T = r.cum.at(-1), A = areasOf(r), L = A.filter(a => a.k !== 'town'), s = r.P[0], F = r.P.reduce((b, p) => Math.hypot(p[0] - s[0], p[1] - s[1]) > Math.hypot(b[0] - s[0], b[1] - s[1]) ? p : b, s), far = homeTown(...F), home = homeTown(...s);
  const main = L[0]?.l > T * .22 ? L[0] : null, has = n => n === home || main && (main.n.includes(n) || n.includes(main.n)), clip = n => n.replace(/ State Park| County Park/, ' Park');
  if (!main) { const on = r.top[0], w = A[0]?.n; return r.ob ? `${on || w || 'Route'} out and back` : far !== home ? `${home} to ${far} loop` : on ? `${far} loop by ${on}` : `${far} loop`; }
  if (main.l > T * .7) return `${clip(main.n)} ${r.ob ? 'out and back' : 'loop'}`;
  const two = L.find(a => a !== main && a.l > T * .12), also = two ? two.n : A.find(a => a.k === 'town' && a.n === far && a.l > T * .08 && !has(a.n))?.n || A.find(a => a.k === 'town' && a.l > T * .12 && !has(a.n))?.n;
  // the title has room for one line, so the second place goes first, then the shape
  const one = clip(main.n), both = also && `${one} and ${clip(also)}`, fits = n => n && n.length <= 36;
  // a name must not claim the whole run for a park or trail that holds little more than half of it
  const rest = A.reduce((t, a) => t + (a.k === 'town' ? a.l : 0), 0) > T * .3 && `${one} and streets`; if (!r.ob) return fits(both) ? both : rest || `${one} loop`;
  return fits(both && both + ', out and back') ? both + ', out and back' : both && both.length <= 40 ? both : rest || `${one} out and back`;
}
const ownName = r => finLabel(r) || r.lapName || r.trailOf || PICK[r.pick] && PICK[r.pick].n + (PICK[r.pick].kind === 'laps' && r.laps > 1 ? `, ${r.laps} laps` : ''), nameOf = r => ownName(r) || (r.nick ||= routeName(r));
// Two routes with one name: say which street or trail only this one uses, or else which way it heads.
function label(r, i) {
  const n = nameOf(r), twins = ownName(r) ? [] : routes.filter(q => q !== r && nameOf(q) === n); if (!twins.length || !routes.includes(r)) return n;
  const only = r.top.find(t => !n.includes(t.replace(/^The /, '')) && !twins.some(q => q.top.includes(t))); if (only) return `${n} by ${only}`;
  const way = q => { let x = 0, y = 0; for (const p of q.P) { x += p[0] - q.P[0][0]; y += p[1] - q.P[0][1]; } return ['east', 'north', 'west', 'south'][Math.round(Math.atan2(y, x) / Math.PI * 2 + 4) % 4]; }, w = way(r);
  return twins.every(q => way(q) !== w) ? `${n}, ${w} side` : `${n}, ${r.miles.toFixed(1)} mi${twins.some(q => q.miles.toFixed(1) === r.miles.toFixed(1)) ? ` (${i + 1})` : ''}`;
}
// The same trail listed twice, once driven to and once run to from the start: the title says which is which.
// Only for titles on screen, so the name saved or sent to the watch stays plain.
const trailBase = r => nameOf(r).replace(/^The /, '').replace(/,? (out and back|((upper|lower|east|west) )?loop|\d+ (outside )?laps?)\b.*$/, '');
function wayTag(r) {
  if (!routes.includes(r)) return ''; const a = trailBase(r), same = (p, q) => p === q || p.startsWith(q + ' to ');
  return routes.some(q => !q.mins !== !r.mins && (same(a, trailBase(q)) || same(trailBase(q), a))) ? r.mins ? ' (drive)' : ' (run)' : '';
}
// Why a route that runners recommend still scores low here.
function lowWhy(r) {
  if (!PICK[r.pick] || (match(r) ?? 99) >= 50) return ''; const s = stopsPer(r), t = r.turns.length / r.miles, up = r.climb / r.miles;
  return [[s / 2.5, `${Math.round(s)} stops a mile`], [r.loud / .3, pc(r.loud) + ' beside a highway'], [t / 3.5, `${Math.round(t)} turns a mile`], [up / 90, 'Hilly'], [r.dirt / .4, 'Rough footing'], [(r.mins || 0) / 20, `${r.mins} min drive`], [.4, r.ob ? 'Same way back' : 'Mostly on streets']].sort((a, b) => b[0] - a[0])[0][1];
}
