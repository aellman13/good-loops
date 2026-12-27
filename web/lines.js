// ---- website only: saved routes keep their line as places on the earth, so they open on any phone. The street numbers
// in `E` only fit the map they came from; on another map the line is traced onto its streets (match.js).
const enc5 = L => { let o = '', a = 0, b = 0; const put = v => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { o += String.fromCharCode((32 | v & 31) + 63); v >>= 5; } o += String.fromCharCode(v + 63); }; for (const p of L) { const y = Math.round(p[0] * 1e5), x = Math.round(p[1] * 1e5); put(y - a); put(x - b); a = y; b = x; } return o; };
function dec5(s) { const o = []; let i = 0, a = 0, b = 0; const get = () => { let r = 0, k = 0, c; do { c = s.charCodeAt(i++) - 63; if (!(c >= 0) || k > 30) throw new Error('line'); r |= (c & 31) << k; k += 5; } while (c >= 32); return r & 1 ? ~(r >> 1) : r >> 1; }; while (i < s.length) { a += get(); b += get(); o.push([a / 1e5, b / 1e5]); } return o; }
const lineOf = r => enc5(r.P.map(p => ll(...p))), lineSave = r => ({ line: lineOf(r), town: townIn(M, ...r.P[0], REG[S.region].n), tk: 1 });
// The town a saved route says it is in: the nearest city or town on its map, not the map's own name (the Kingston map reaches New Paltz and Rhinebeck).
function townIn(m, x, y, fb) { const T = m.towns || [], near = k => T.filter(t => t[3] < k).map(t => [Math.hypot(t[1] - x, t[2] - y), t[0]]).sort((a, b) => a[0] - b[0])[0], big = T.filter(t => t[3] < 2); return big.length === 1 && big[0][3] === 0 ? big[0][0] : (near(3) || [0, fb])[1]; } // a map of one city says the city; elsewhere the nearest town or village
// The line of a saved route from its street numbers, or null when they don't fit this map.
function chainOf(g, m, E, s) {
  const n = g.nodes, e = g.edges, o = [], put = (x, y) => o.push([y / m.origin[3] + m.origin[1], x / m.origin[2] + m.origin[0]]); let v = s; if (!E?.length || n.x[s] == null) return null; put(n.x[s] / 2, n.y[s] / 2);
  for (const i of E) { if (e.a[i] !== v && e.b[i] !== v) return null; const fwd = e.a[i] === v, P = []; let x = n.x[e.a[i]] / 2, y = n.y[e.a[i]] / 2; for (let j = 0, q = e.g[i] || []; j < q.length; j += 2) P.push([x += q[j] / 2, y += q[j + 1] / 2]); if (!fwd) P.reverse(); v = fwd ? e.b[i] : e.a[i]; P.push([n.x[v] / 2, n.y[v] / 2]); P.forEach(p => put(...p)); }
  return o;
}
// Routes and places saved before this had no line or position. Add them while the map they fit is at hand.
function lineFill(id, g = G, m = M) {
  for (const [k, r] of Object.entries(saved.routes)) if ((r.region || 'brooklyn') === id && (!r.line || !r.tk)) { try { const L = r.line ? dec5(r.line) : chainOf(g, m, JSON.parse(r.E), r.s); if (L) store.put('routes', k, { ...r, line: r.line || enc5(L), town: townIn(m, (L[0][1] - m.origin[0]) * m.origin[2], (L[0][0] - m.origin[1]) * m.origin[3], REG[id].n), tk: 1 }); } catch {} }
  for (const [k, p] of Object.entries(saved.places)) if ((p.la == null || !p.town) && p.region === id) store.put('places', k, { ...p, la: p.y / m.origin[3] + m.origin[1], lo: p.x / m.origin[2] + m.origin[0], town: townIn(m, p.x, p.y, REG[id].n) });
}
async function lineAll() { const ids = new Set([...Object.values(saved.routes).filter(r => !r.line).map(r => r.region || 'brooklyn'), ...Object.values(saved.places).filter(p => p.la == null).map(p => p.region)]); for (const id of ids) { const r = REG[id]; if (!r) continue; try { lineFill(id, ...(have[id] || (r.dyn ? await getMap(id) : await Promise.all([r.g, r.m].map(f => fetch(f).then(q => q.json())))))); } catch {} } }
const gapTo = (P, x, y) => { let b = 1e9; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], dx = P[i][0] - ax, dy = P[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); b = Math.min(b, Math.hypot(x - ax - t * dx, y - ay - t * dy)); } return b; };
// The share of line A that lies more than 30 m from line B.
const strayed = (A, B) => { let off = 0, all = 0; for (let i = 1; i < A.length; i++) { const l = Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1]); all += l; if (gapTo(B, (A[i][0] + A[i - 1][0]) / 2, (A[i][1] + A[i - 1][1]) / 2) > 30) off += l; } return off / (all || 1); };
const away = (r, X) => Math.max(strayed(X, r.P), strayed(r.P, X));
// A map on this phone that holds the whole line, or a new one.
async function mapForLine(L, name, skip) {
  const [la, lo] = L[0], k = 111132, wide = c => Math.max(...L.map(p => Math.max(Math.abs(p[0] - c[0]) * k, Math.abs(p[1] - c[1]) * k * Math.cos(c[0] * Math.PI / 180))));
  for (const [id, b] of Object.entries(BUILT)) if (id !== skip && L.every(p => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3])) try { const r = REG[id]; have[id] ||= await Promise.all([r.g, r.m].map(f => fetch(f).then(q => { if (!q.ok) throw 0; return q.json(); }))); if (covers(...have[id], la, lo)) return id; } catch {}
  const got = maps.filter(m => m.id !== skip && wide(m.at) + 100 <= m.half).sort((a, b) => b.t - a.t)[0]; return got ? got.id : makeMap(la, lo, name, wide(roundAt(la, lo)) + 600);
}
// A saved record ({ E, s, line, region, laps }) as a described route on the map that is loaded now, or null when it doesn't fit.
async function fitRoute(q) {
  const X = q.line ? dec5(q.line).map(p => toXY(...p)) : null; let E = null, r = null;
  if ((q.region || 'brooklyn') === S.region) { try { E = JSON.parse(q.E); } catch {} if (E && chainOf(G, M, E, q.s)) r = await ask('describe', { E, s: q.s, laps: q.laps, cir: q.laps > 1, o: { ...prefs(), cut: q.cut || 0 } }); if (r && (!X || away(r, X) <= .03)) return r; }
  if (!X) return null; r = await ask('match', { P: X, laps: q.laps, cir: q.laps > 1, o: prefs() }); if (!r) return null; const gap = away(r, X); return gap > (BUILT[S.region] ? .12 : .25) ? null : Object.assign(r, { traced: true, gap });
}
async function openRoute(q, id) {
  const tok = ++going; placeWait();
  try {
    const own = q.region || !q.line ? q.region || 'brooklyn' : null, L = q.line ? dec5(q.line) : null; let r = null, skip = null;
    if (REG[own]) { if (own !== S.region) await load(own); r = await fitRoute(q); if (!r) skip = own; }
    for (let n = 0; !r && L && n < 2; n++) {
      const to = await mapForLine(L, q.name, skip); if (tok !== going) return; const mine = to === S.region || !!S.per[to]?.start; if (to !== S.region) await load(to); r = await fitRoute(q); skip = to;
      if (r && !mine) { S.start = [...r.P[0]]; S.startName = 'the start of ' + q.name; keep(); }
    }
    if (tok !== going) return; if (!r) throw new Error('nofit');
    const { traced, gap } = r, z = { name: q.name, note: q.note, id, laps: q.laps, pick: q.pick, fin: q.fin && traced ? { ...q.fin, x: r.P.at(q.fin.rev ? 0 : -1)[0], y: r.P.at(q.fin.rev ? 0 : -1)[1] } : q.fin }; r = take(r, z); if (z.fin) r.fin = z.fin;
    if (q.wk) { const f = traced ? r.cum.at(-1) / cumul(L.map(p => toXY(...p))).at(-1) : 1; r.wk = { ...q.wk, d0: q.wk.d0 * f, d1: q.wk.d1 * f, way: q.wk.way * f, home: q.wk.home * f }; }
    if (traced && id) store.put('routes', id, { ...q, E: JSON.stringify(r.E), s: r.s, region: S.region, map: M.date, ...(z.fin ? { fin: z.fin } : {}), ...(r.wk ? { wk: r.wk } : {}) });
    routes = [r]; sel = 0; undo = []; lost = []; hint = []; searched = ''; opening = false; go('detail'); requestAnimationFrame(() => fit(R().P)); tip(gap > .03 ? 'The map here differs a little from where this was saved, so check the line.' : '');
  } catch (e) { if (tok !== going) return; const t = e.message === 'nofit' ? (q.line ? 'That route doesn’t fit the map here.' : 'That route needs the map it was saved on. Open it there once, then copy it over again.') : mapErr(e); render(); if (t) tip(t); }
  finally { placeDone(); }
}
// ---- a link that holds the route itself. The part after # never leaves the phone when the link is opened.
const thin = (P, t = 3) => { if (P.length < 3) return P; const keepP = new Uint8Array(P.length); keepP[0] = keepP[P.length - 1] = 1; const S2 = [[0, P.length - 1]]; while (S2.length) { const [a, b] = S2.pop(); let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = gapTo([P[a], P[b]], ...P[i]); if (d > m) { m = d; k = i; } } if (m > t) { keepP[k] = 1; S2.push([a, k], [k, b]); } } return P.filter((_, i) => keepP[i]); };
const linkOf = (line, name, laps) => { const L = dec5(line), k = 111132, kx = k * Math.cos(L[0][0] * Math.PI / 180), T = thin(L.map(p => [p[1] * kx, p[0] * k])).map(p => [p[1] / k, p[0] / kx]), b = new TextEncoder().encode(JSON.stringify([1, name.slice(0, 80), enc5(T), laps || 1])); return location.href.split('#')[0] + '#r=' + btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
function linkIn() {
  const m = /^#r=([\w-]{10,60000})$/.exec(location.hash); if (!m) return null; history.replaceState(history.state, '', location.href.split('#')[0]);
  try { const [v, name, line, laps] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))), L = dec5(String(line)); if (v !== 1 || L.length < 2 || L.length > 9000 || L.some(p => Math.abs(p[0]) > 85 || Math.abs(p[1]) > 180)) throw 0; return { name: String(name).slice(0, 80) || 'Shared route', line: String(line), laps: Math.max(1, Math.min(60, laps | 0)) }; } catch { setTimeout(() => tip('That route link is incomplete. Ask for it again.'), 500); return null; }
}
addEventListener('hashchange', () => { const q = G && linkIn(); if (q) openRoute(q); });
async function sendLink(line, name, laps) { const url = linkOf(line, name, laps); if (matchMedia('(pointer:coarse)').matches && navigator.share) { try { await navigator.share({ url }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(url); tip('Link copied. It opens this route on any device.'); } catch { tip('Couldn’t copy the link here.'); } }
view.addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (d?.w === 'rlink') { const r = R(); sendLink(lineOf(r), r.name || label(r, sel), r.laps); } if (d?.w === 'slink') { const q = saved.routes[d.id]; if (q?.line) sendLink(q.line, q.name, q.laps); else lineAll().then(() => { const z = saved.routes[d.id]; z?.line ? sendLink(z.line, z.name, z.laps) : tip('Open this route once first, then send it.'); }); } });
// ---- Send to COROS on an iPhone: a download, or the share list for phones set up to pass files on from there
const iPhone = /iPhone|iPad/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
const corosRow = () => iPhone ? `<label>Send to watch does this</label><div class="seg">${[['', 'Saves the file'], ['share', 'Opens the share sheet']].map(([k, t]) => `<button data-w="coros" data-v="${k}" aria-pressed="${LS.get('coros', '') === k}">${t}</button>`).join('')}</div>` : '';
// the watch-or-phone answer can be changed here later
const howRow = () => `<label>Main button on a route</label><div class="seg">${[['watch', 'Send to watch'], ['phone', 'Follow on phone']].map(([k, t]) => `<button data-w="howset" data-v="${k}" aria-pressed="${LS.get('how', '') === k}">${t}</button>`).join('')}</div>`;
view.addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (d?.w === 'howset') { LS.set('how', d.v); render(); } });
view.addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (d?.w === 'coros') { LS.set('coros', d.v); view.querySelectorAll('[data-w=coros]').forEach(b => b.setAttribute('aria-pressed', b === e.target.closest('button'))); } });
