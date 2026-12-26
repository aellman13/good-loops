// ---- website only: the few points worth a checkpoint on the watch. COROS reads <wpt> in a route file as checkpoints: it counts down to the next one
// and buzzes on reaching it, sometimes as "check point 3" without the name, so the list is kept short, in running order, and each kind means "something to do here".
// One checkpoint a place: a spot passed twice (out and back, laps) is sent once, since nobody has yet seen what the watch does with two on one spot.
// The buzz comes on reaching a checkpoint, so a crossing's is put about 100 m before it (the simulated runners all said a buzz at the kerb is too late).
const WPT_MAX = 8, WPT_EARLY = 100, WPT_KINDS = [['wc', 'Bathrooms'], ['water', 'Water'], ['turn', 'Turnaround'], ['busy', 'Busy crossings'], ['work', 'Workout start and end']];
const wptOn = k => LS.get('wpt', {})[k]; // all off until switched on in Settings (A's choice, 2026-12-26)
function watchPts(r) {
  const T = (r.cum ||= cumul(r.P)).at(-1), far = r.ob ? T / 2 : T, L = [], add = (k, d, n, rank) => { if (wptOn(k) && d > 150 && d < T - 150) L.push({ k, d, n, rank }); };
  if (r.ob) add('turn', T / 2, 'Turn around', 0);
  for (const g of xPlaces(r).busy) add('busy', Math.max(160, Math.min(...g.at) - WPT_EARLY), g.z.name && g.z.name !== 'a main road' ? 'Cross ' + g.z.name : 'Busy crossing', 1);
  if (r.wk && r.wk.kind !== 'track') { add('work', r.wk.d0, r.wk.kind === 'hill' ? 'Hill repeats start' : 'Fast part starts', 2); if (r.wk.d1 < T - 300) add('work', r.wk.d1, r.wk.kind === 'hill' ? 'Hill repeats end' : 'Fast part ends', 2); }
  // bathrooms and water: none in the first mile, then one of each every two miles or so, a named one before a nameless one
  const every = (k, t, word, rank) => { let last = 0; const S = (r.stops || []).filter(z => z.t === t && z.d <= far + 30); for (let i = 0; i < S.length; i++) { const z = S[i]; if (z.d - last < 1609) continue; const better = S.slice(i + 1).find(q => q.n && !z.n && q.d - z.d < 500); const p = better || z; add(k, p.d, word, rank); last = p.d + 1609; } };
  every('wc', 1, 'Bathroom', 3); every('water', 0, 'Water', 4);
  // two within 80 m are one buzz: keep the one that matters more; then the cap, dropping from the least important
  let o = []; for (const p of L.sort((a, b) => a.rank - b.rank || a.d - b.d)) if (!o.some(q => Math.abs(q.d - p.d) < 80)) o.push(p);
  o = o.slice(0, WPT_MAX).sort((a, b) => a.d - b.d); for (const p of o) [p.x, p.y] = at(r, p.d);
  return o;
}
const wptXml = r => watchPts(r).map(p => { const [a, b] = ll(p.x, p.y); return `<wpt lat="${a.toFixed(6)}" lon="${b.toFixed(6)}"><name>${esc(p.n)}</name><type>${p.k}</type></wpt>`; }).join('');
// said after sending, so the numbers on the watch can be matched to what they are
const wptSay = r => { const L = watchPts(r); return L.length ? ` ${L.length} checkpoint${L.length > 1 ? 's' : ''}: ${L.map((p, i) => `${i + 1} ${p.n.replace(/^Cross /, 'cross ')} at ${(p.d / MI).toFixed(1)} mi`).join(', ')}.` : ''; };
// Settings: which kinds go to the watch. All off to begin with.
const wptRow = () => `<h2>Checkpoints on the watch</h2><div class="chips">${WPT_KINDS.map(([k, t]) => `<button data-wp="${k}" aria-pressed="${!!wptOn(k)}">${t}</button>`).join('')}</div><p class="dim">Pick what Send to watch marks on the route. The watch shows the distance to the next one and buzzes there. Bathrooms and water come about every two miles. Some watches show a number, not the name.</p>`;
view.addEventListener('click', e => { const k = e.target.closest('button')?.dataset.wp; if (!k) return; const o = LS.get('wpt', {}); o[k] ? delete o[k] : o[k] = 1; LS.set('wpt', o); e.target.closest('button').setAttribute('aria-pressed', !!o[k]); });
