// ---- website only: one search box. Before you type it lists Near me, saved places and recent searches. While you type it
// suggests places, nearest first: Google's suggestions when the site's key allows Places, with what is already on this map
// shown at once. Without Google, the keyboard's search key asks the free OpenStreetMap address service, once per press as it requires.
{ const q = $('#q'), h = $('#hits'); let L = [], seq = 0, wait = 0, tok = '', gOff = !SVKEY, gUsed = false;
  const recent = () => LS.get('recent', []);
  const bias = () => me ? [me.la, me.lo] : !opening && S.start && M ? ll(...S.start) : recent()[0] ? [recent()[0].la, recent()[0].lo] : null;
  const gap = (la, lo) => { const b = bias(); return b ? Math.hypot((la - b[0]) * 111132, (lo - b[1]) * 111132 * Math.cos(b[0] * Math.PI / 180)) : null; };
  const far = m => m == null || m < 150 ? '' : m < 16093 ? (m / MI).toFixed(1) + ' mi' : Math.round(m / MI).toLocaleString() + ' mi';
  const corner = t => t.replace(/\s+(and|at)\s+|\s*@\s*/gi, ' & ');
  const hide = () => { h.hidden = true; L = []; };
  function show(rows, note) {
    L = rows.filter(r => !r.head); let i = 0; h.hidden = !rows.length && !note; h.scrollTop = 0;
    h.innerHTML = rows.map(r => r.head ? `<li class="hh">${r.head}</li>` : `<li><button class="hit" data-i="${i++}">${bi(r.k)}<span><b>${esc(r.n)}</b>${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span>${far(r.d) ? `<small class="hd">${far(r.d)}</small>` : ''}</button></li>`).join('') + (note ? `<li class="hn">${note}</li>` : '');
  }
  const keepRecent = r => LS.set('recent', [r, ...recent().filter(z => z.n !== r.n)].slice(0, 6));
  // Arriving somewhere picked from the list.
  function land(la, lo, n, sub) {
    hide(); q.value = ''; q.blur();
    if (mode === 'place') { const [X, Y] = toXY(la, lo); const far = Math.hypot(X - S.start[0], Y - S.start[1]); if (finPick ? far > FIN_MAX - 800 : far > reach() * 1.6) return tip(finPick ? `That’s ${(far / MI).toFixed(1)} mi away in a straight line. Pick a finish within 5 miles.` : 'That’s too far for this run.'); return addPlace(X, Y, n); }
    keepRecent({ n, sub: sub || '', la, lo }); if (screen !== 'plan') go('plan'); arrive(la, lo, n);
  }
  const onMap = (n, x, y) => ({ k: 'pin', n, sub: townIn(M, x, y, REG[S.region].n), d: gap(...ll(x, y)), run() { const [la, lo] = ll(x, y); hide(); q.value = ''; q.blur(); if (mode === 'place') return addPlace(x, y, n); keepRecent({ n, sub: this.sub, la, lo }); going++; opening = false; S.auto = false; off = [x, y]; scale = Math.max(scale, .15); if (screen !== 'plan') go('plan'); setStart(x, y, n); } });
  const isCorner = t => /\S\s+(and|at|&|@)\s+\S/i.test(t);
  function local(t) { if (!G) return []; let r = find(t); if (!r.length && /^\d+\s+\D/.test(t)) r = find(t.replace(/^\d+\s+/, '')); for (let w = t.split(/\s+/), i = 0; !r.length && isCorner(t) && i < 4 && w.length > 2; i++) { const [x, y] = corner(w.join(' ')).split('&').map(z => z.trim()); r = find(x + ' & ' + y); for (const d of ['north ', 'south ', 'east ', 'west ']) if (!r.length && y) r = [...find(x + ' & ' + d + y), ...find(d + x + ' & ' + y)]; w.pop(); } return r.map(z => onMap(...z)); } // a corner typed with its town still matches the streets on this map
  const kept = t => mode === 'place' ? [] : spotsKept().filter(([, p]) => !t || p.n.toLowerCase().includes(t.toLowerCase())).sort((a, b) => !!b[1].pin - !!a[1].pin).map(([id, p]) => ({ k: p.pin === 'home' ? 'home' : 'save', n: p.n, sub: placeTown(p), run() { hide(); q.value = ''; q.blur(); if (screen !== 'plan') go('plan'); toSpot(id); } }));
  function empty() {
    if (mode === 'place') return hide(); const P = pinning ? [] : kept(''), R = recent().filter(r => !P.some(p => p.n === r.n));
    show([...(pinning ? [{ head: pinning === 'home' ? 'Set Home: type the address, or pick Near me' : 'Second place: type its address, or pick Near me' }] : []), { k: 'gps', n: 'Near me', sub: 'Use my location', run() { hide(); q.blur(); nearMe(); } }, ...(P.length ? [{ head: 'Saved places' }, ...P] : []), ...(R.length && !pinning ? [{ head: 'Recent' }, ...R.map(r => ({ k: 'clock', n: r.n, sub: r.sub, d: gap(r.la, r.lo), run: () => land(r.la, r.lo, r.n, r.sub) }))] : [])]);
  }
  // Google's suggestions. One session covers the typing and the pick, which is how Google counts a search.
  const gAsk = (u, o = {}) => fetch('https://places.googleapis.com/v1/' + u, { ...o, headers: { 'X-Goog-Api-Key': SVKEY, 'Content-Type': 'application/json', ...o.headers } });
  const gIcon = T => T.some(t => /park|trail|natural|campground|forest/.test(t)) ? 'tree' : T.some(t => /station|transit/.test(t)) ? 'map' : 'pin';
  async function google(t) {
    tok ||= crypto.randomUUID(); const b = bias(), at = b && { latitude: b[0], longitude: b[1] };
    const r = await gAsk('places:autocomplete', { method: 'POST', body: JSON.stringify({ input: t, sessionToken: tok, ...(at ? { origin: at, locationBias: { circle: { center: at, radius: 50000 } } } : {}) }) });
    if (r.status === 403) gOff = true; if (!r.ok) throw new Error('google'); gUsed = true;
    return ((await r.json()).suggestions || []).filter(s => s.placePrediction).slice(0, 5).map(({ placePrediction: p }) => { const n = p.structuredFormat?.mainText?.text || p.text?.text || '', sub = (p.structuredFormat?.secondaryText?.text || '').replace(/, (USA|United States)$/, '');
      return { k: gIcon(p.types || []), n, sub, d: p.distanceMeters, async run() { h.innerHTML = '<li class="hn">Opening…</li>'; try { const z = await gAsk(`places/${encodeURIComponent(p.placeId)}?sessionToken=${tok}`, { headers: { 'X-Goog-FieldMask': 'location' } }); tok = ''; if (!z.ok) throw 0; const { location: c } = await z.json(); land(c.latitude, c.longitude, n, sub); } catch { show([], 'That place didn’t open. Try again.'); } } }; });
  }
  // The free address service, for when Google isn't switched on. It asks not to be called on every letter.
  async function world() {
    const t = q.value.trim(), my = ++seq; if (t.length < 3) return; clearTimeout(wait); show(L, 'Searching…');
    try { const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'jsonv2', limit: 6, q: corner(t) })); if (!r.ok) throw 0; const J = await r.json(); if (my !== seq) return;
      const rows = J.map(x => { const P = x.display_name.split(', '), n = x.name || P.slice(0, 2).join(' & '), sub = P.filter(z => z !== n && !/^\d/.test(z)).slice(x.name ? 0 : 2, x.name ? 3 : 5).join(', '); return { k: /park|forest|path|nature/.test(x.type + x.category) ? 'tree' : 'pin', n, sub, d: gap(+x.lat, +x.lon), run: () => land(+x.lat, +x.lon, n, sub) }; }).filter((r, i, A) => A.findIndex(z => z.n === r.n && z.sub === r.sub) === i);
      if (bias()) rows.sort((a, b) => a.d - b.d); show([...kept(t), ...rows], rows.length ? '' : 'Nothing found. Try adding the town.');
    } catch { if (my === seq) show(L, 'Search needs a signal. Try again.'); }
  }
  function typed() {
    const t = q.value.trim(), my = ++seq; clearTimeout(wait); if (!t) return document.activeElement === q ? empty() : hide(); if (t.length < 2) return hide();
    const K = pinning ? [] : kept(t), loc = local(t), off = gOff || !navigator.onLine; show([...K, ...loc], off ? (loc.length || K.length ? '' : 'Nothing on this map.') + (navigator.onLine && t.length > 2 ? ' Press search on the keyboard to look everywhere.' : '') : '');
    if (!off && t.length > 2) wait = setTimeout(async () => { try { const g = await google(t); if (my !== seq) return; const near = g.filter(r => r.d != null && r.d < 80000), G2 = bias() ? [...near, ...g.filter(r => !near.includes(r))] : g; const C = isCorner(t) ? loc.slice(0, 2) : []; show([...K, ...C, ...(g.length ? G2.filter(r => !C.some(c => c.n.toLowerCase() === r.n.toLowerCase())) : C.length ? [] : loc)], g.length ? 'Powered by Google' : 'Nothing found. Try adding the town.'); } catch { if (my === seq) typed(); } }, 220);
  }
  q.oninput = typed; q.addEventListener('focus', typed);
  q.addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); if (gOff || !gUsed) return world(); L[0]?.run(); });
  h.onclick = e => { const b = e.target.closest('[data-i]'); if (b) L[b.dataset.i]?.run(); };
}
