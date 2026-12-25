// ---- website only: running tracks as a place for a speed workout. Their laps are added to the map's network when it loads so a route can use them.
const TRACKS = __TRACKS__, ASK = 'Check it’s open to the public. School tracks often close in school hours.';
function addTracks(id) {
  if (G.trk != null) return; const n = G.nodes, e = G.edges, N0 = n.x.length; G.trk = e.a.length; G.tid = [];
  (M.tracks || []).forEach((t, i) => {
    t[4] ??= TRACKS[id]?.[i] || null; const o = t[4]; if (!o || ['no', 'private'].includes(t[3])) return; const P = []; for (let j = 0; j < 128; j += 2) P.push(j ? [P[P.length - 1][0] + o.ring[j], P[P.length - 1][1] + o.ring[j + 1]] : [o.ring[0], o.ring[1]]);
    // join it to the closest street or path that can be run on
    const by = v => Math.abs(n.x[v] - P[0][0]) < 900 && Math.abs(n.y[v] - P[0][1]) < 900, on = new Set(); for (let j = 0; j < G.trk; j++) if (e.k[j] <= 3 && (e.f[j] & 3) !== 2) { if (by(e.a[j])) on.add(e.a[j]); if (by(e.b[j])) on.add(e.b[j]); }
    let b = null; for (const v of on) for (let j = 0; j < 64; j += 4) { const d = Math.hypot(n.x[v] - P[j][0], n.y[v] - P[j][1]) / 2; if (!b || d < b[0]) b = [d, v, j]; } if (!b || b[0] > 250) return;
    const v0 = n.x.length, name = G.names.push(t[0]) - 1, add = (a, z, g, l, k, nm, f) => { for (const q of Object.keys(e)) e[q].push(0); const j = e.a.length - 1; e.a[j] = a; e.b[j] = z; e.g[j] = g; e.l[j] = l; e.k[j] = k; e.n[j] = nm; e.f[j] = f; G.tid.push(i); return j; };
    for (let q = 0; q < 16; q++) { const p = P[(b[2] + q * 4) % 64]; for (const z of Object.keys(n)) n[z].push(0); n.x[v0 + q] = p[0]; n.y[v0 + q] = p[1]; n.e[v0 + q] = n.e[b[1]]; }
    t.e = []; for (let q = 0; q < 16; q++) { const g = []; let c = P[(b[2] + q * 4) % 64]; for (let z = 1; z < 4; z++) { const p = P[(b[2] + q * 4 + z) % 64]; g.push(p[0] - c[0], p[1] - c[1]); c = p; } t.e.push(add(v0 + q, v0 + (q + 1) % 16, g, o.lap / 16, 0, name, (o.lit === 'yes' ? 1 : o.lit === 'no' ? 2 : 0) << 2)); }
    add(b[1], v0, 0, Math.max(1, b[0]), 8, 0, 0); t.v = v0;
  });
}
const lapLen = t => (t[4].lap === 400 && t[4].sure ? '' : 'About ') + t[4].lap + ' m';
function lapText(m, lap, about) { const q = Math.round(m / lap * 4) / 4, r = Math.round(m - q * lap); if (!q) return Math.round(m / 10) * 10 + ' m'; const w = `${Math.floor(q) || ''}${{ 0: '', .25: '¼', .5: '½', .75: '¾' }[q % 1]} lap${q > 1 ? 's' : ''}`; return about || Math.abs(r) > lap * .06 || lap !== 400 && Math.abs(r) > 4 ? 'about ' + w : w + (r > 4 ? ` plus ${r} m` : r < -4 ? ` less ${-r} m` : ''); }
const lapsOf = (w, lap) => lapText(w.rep, lap, w.timed);
const tracksNear = w => (M.tracks || []).map((t, i) => ({ t, i, d: Math.hypot(t[1] - S.start[0], t[2] - S.start[1]) * 1.3 })).filter(z => z.t.v != null).sort((a, b) => a.d - b.d).map(z => ({ ...z, ok: z.d < Math.max(1200, w.long ? Math.min(w.warm, w.cool + 2600) : w.warm * 1.12 + 250) }));
const trackRows = k => { const t = M.tracks[k.i], o = t[4]; return [['Lap', lapLen(t)], [k.w.mix ? 'Longest part' : k.w.n > 1 ? 'Each repeat' : 'Fast', lapsOf(k.w, k.len)], ['Surface', { tartan: 'Rubber', rubber: 'Rubber', mondotrack: 'Rubber', artificial_turf: 'Turf', compacted: 'Packed gravel' }[o.surf] || cap(esc(o.surf || 'not recorded').replace(/_/g, ' '))], ['Lit', { yes: 'Yes', no: 'No' }[o.lit] || 'Not recorded'], ['Access', t[3] === 'yes' ? 'Open' : t[3] && t[3] !== 'unconfirmed' ? cap(esc(t[3])) : 'Not recorded']]; };
const trackHow = (k, w) => `${w.mix ? 'Fast parts of ' + [...new Set(w.segs.filter(s => s[1]).map(s => lapText(s[0], k.len, w.timed)))].join(', ') : (w.n > 1 ? w.n + ' repeats, each ' : '') + lapsOf(w, k.len)} in lane 1${w.n > 1 && w.rec > 30 ? `. Jog ${lapText(w.rec, k.len, true)} between them` : ''}. One lap is ${lapLen(M.tracks[k.i]).toLowerCase()}${M.tracks[k.i][4].lap === 400 ? '' : ', judging by the map'}`;
function trackRow(w) { if (w.kind !== 'fast') return ''; const z = tracksNear(w).find(z => z.ok); return z ? `<div class="box"><b>Or use a track</b><br>${esc(z.t[0])}, ${(z.d / MI).toFixed(1)} mi away, ${lapLen(z.t).toLowerCase()} lap.<br><button class="txt" data-w="wtrack" data-id="${esc(w.id)}">Do it on a track</button></div>` : ''; }
