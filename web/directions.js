// ---- website only: spoken directions. Google Maps picks its own way between stops, so the stops are
// placed where its shortest walk would leave the planned route. Its links take at most nine.
const nets = new WeakMap();
function net(g) { // streets by corner, built once per map
  if (nets.has(g)) return nets.get(g); const { a, b } = g.edges, N = g.nodes.x.length, off = new Int32Array(N + 1);
  for (let i = 0; i < a.length; i++) { off[a[i] + 1]++; off[b[i] + 1]++; } for (let i = 0; i < N; i++) off[i + 1] += off[i];
  const p = off.slice(), adj = new Int32Array(2 * a.length); for (let i = 0; i < a.length; i++) { adj[p[a[i]]++] = i; adj[p[b[i]]++] = i; }
  const o = { off, adj }; nets.set(g, o); return o;
}
// Shortest walk from s to t as a list of corners. Streets on the route count slightly longer, so a tie goes against us.
function walk(g, s, t, on) {
  const { off, adj } = net(g), { a, b, l } = g.edges, X = g.nodes.x, Y = g.nodes.y, far = v => Math.hypot(X[v] - X[t], Y[v] - Y[t]) / 2, D = new Map([[s, 0]]), from = new Map(), done = new Set(), H = [[far(s), s]];
  const push = z => { let i = H.push(z) - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= z[0]) break; H[i] = H[p]; i = p; } H[i] = z; };
  const pop = () => { const top = H[0], z = H.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= z[0]) break; H[i] = H[c]; i = c; } H[i] = z; } return top; };
  while (H.length) {
    const v = pop()[1]; if (done.has(v)) continue; done.add(v); if (v === t) break;
    for (let j = off[v]; j < off[v + 1]; j++) { const e = adj[j], u = a[e] === v ? b[e] : a[e], d = D.get(v) + l[e] * (on.has(e) ? 1.03 : 1); if (d < (D.get(u) ?? Infinity)) { D.set(u, d); from.set(u, v); push([d + far(u), u]); } }
  }
  const o = [t]; while (o.at(-1) !== s && from.has(o.at(-1))) o.push(from.get(o.at(-1))); return o.reverse();
}
function stopsFor(g, E, s, max = 9) {
  const X = g.nodes.x, Y = g.nodes.y, V = [s], on = new Set(E); for (const e of E) V.push(g.edges.a[e] === V.at(-1) ? g.edges.b[e] : g.edges.a[e]);
  const gap = (v, W) => { let m = Infinity; for (let i = 0; i < W.length; i++) { const x = X[v] / 2, y = Y[v] / 2, p = W[i], q = W[Math.min(i + 1, W.length - 1)], ax = X[p] / 2, ay = Y[p] / 2, dx = X[q] / 2 - ax, dy = Y[q] / 2 - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0; m = Math.min(m, Math.hypot(x - ax - t * dx, y - ay - t * dy)); } return m; };
  const len = [0]; for (const e of E) len.push(len.at(-1) + g.edges.l[e]);
  const leg = (i, j) => { const W = walk(g, V[i], V[j], on), o = { i, j, k: -1, d: 0, off: 0 }; let was = 0; for (let k = i + 1; k <= j; k++) { const d = k < j ? gap(V[k], W) : 0; if (d > o.d) { o.d = d; o.k = k; } if (d > 40 || was > 40) o.off += len[k] - len[k - 1]; was = d; } return o; };
  let L = [leg(0, V.length - 1)];
  // Out-and-backs hide the way back under the way out, so the far end is always a stop.
  if (V[0] === V.at(-1) && V.length > 3) { let k = 1; for (let q = 1; q < V.length; q++) if (Math.hypot(X[V[q]] - X[s], Y[V[q]] - Y[s]) > Math.hypot(X[V[k]] - X[s], Y[V[k]] - Y[s])) k = q; L = [leg(0, k), leg(k, V.length - 1)]; }
  while (L.length <= max) { const w = L.reduce((a, b) => b.d > a.d ? b : a); if (w.d < 40 || w.k < 0) break; L.splice(L.indexOf(w), 1, leg(w.i, w.k), leg(w.k, w.j)); }
  return { stops: L.slice(1).map(z => V[z.i]), kept: 1 - L.reduce((a, z) => a + z.off, 0) / (len.at(-1) || 1) };
}
// A long or winding route gets split, so each part has enough stops to stay on course.
function partsFor(g, E, s) {
  const len = [0], V = [s]; for (const e of E) { len.push(len.at(-1) + g.edges.l[e]); V.push(g.edges.a[e] === V.at(-1) ? g.edges.b[e] : g.edges.a[e]); }
  let best; for (let n = 1; n <= 4; n++) { const cut = [0]; for (let k = 1; k < n; k++) cut.push(len.findIndex(d => d >= len.at(-1) * k / n)); cut.push(E.length); if (cut.some((c, i) => i && c <= cut[i - 1])) break;
    const P = cut.slice(1).map((c, i) => ({ from: V[cut[i]], to: V[c], a: len[cut[i]], b: len[c], ...stopsFor(g, E.slice(cut[i], c), V[cut[i]]) })), kept = P.reduce((q, z) => q + z.kept * (z.b - z.a), 0) / len.at(-1);
    if (!best || kept > best.kept + .03) best = { P, kept }; if (kept >= .95) break; }
  return best;
}
function spoken(r) {
  if (!r.gm) { const p = v => ll(G.nodes.x[v] / 2, G.nodes.y[v] / 2).map(z => z.toFixed(6)).join(','), { P, kept } = partsFor(G, r.E, r.s); r.gm = { kept, L: P.map(z => ({ a: z.a, b: z.b, u: 'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: 1, origin: p(z.from), destination: p(z.to), ...(z.stops.length ? { waypoints: z.stops.map(p).join('|') } : {}), travelmode: 'walking', dir_action: 'navigate' }) })) }; }
  return r.gm;
}
function spokenRow(r) {
  const { L, kept } = spoken(r), a = (z, t) => `<a href="${esc(z.u)}" target="_blank" rel="noopener">${t}</a>`;
  return `<p id="spoken">${L.length === 1 ? a(L[0], 'Spoken directions in Google Maps') : `Spoken directions in Google Maps: ${L.map(z => a(z, `mile ${(z.a / MI).toFixed(1)} to ${(z.b / MI).toFixed(1)}`)).join(' ')}`}${r.trail > .5 || kept < .9 ? '<br><span class="dim">Google may leave this route in places. The COROS file follows it exactly.</span>' : ''}</p>`;
}
