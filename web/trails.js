// ---- website only: the Trails list. Every trail, and every park with trails, within a drive of the start, with a picture of its shape, and a page for the whole trail.
// The search (around() in builder.js) looks around the start itself, not at the map on the phone, so it works in any place.
const SITES = __SITES__, TMINS = [15, 30, 45], TSORT = [['best', 'Best for running'], ['near', 'Nearest'], ['long', 'Longest'], ['flat', 'Flattest']], TLINE = '#1b7434';
let tl = { key: '', c: null, km: 0, L: null, err: '', p: '' }, tMins = 30, tSort = 'best', tHikes = false, tIt = null, tPar = null, tShow = 20;
const onTrails = () => screen === 'trails' || screen === 'trail';
const trailWork = (m, ms = 60000, say) => new Promise((ok, no) => { const w = new Worker('builder.js'), end = f => { clearTimeout(t); w.terminate(); f(); }, t = setTimeout(() => end(() => no(new Error('slow'))), ms); w.onerror = () => end(() => no(new Error('broke'))); w.onmessage = ({ data: d }) => d.p != null && !d.r ? say?.(d.p, d.t) : d.err ? end(() => no(new Error(d.err))) : end(() => ok(d.r)); w.postMessage(m); });
const flatPts = l => { const o = []; for (let i = 0; i < l.length; i += 2) o.push([l[i], l[i + 1]]); return o; };
const kmTo = (la, lo) => { const [a, b] = ll(...S.start); return Math.hypot(la - a, (lo - b) * Math.cos(a * Math.PI / 180)) * 111.1; };
// ---- the search. The map server sees a rounded centre, never the exact start. What it finds stays on the phone for a month.
const trailBox = () => caches.open('gl-trails'), trailUrl = k => new URL('gl-trail/' + encodeURIComponent(k) + '.json', location.href).href;
const TV = 4; // raise it when the search learns to read more, so what phones have kept is looked up again
async function trailsFind() {
  const c = ll(...S.start).map(v => Math.round(v * 20) / 20), want = driveKm(tMins) + 4, key = c.join(','); if (tl.key === key && tl.km >= want && !tl.err) return;
  const f = tl = { key, c, km: want, L: tl.key === key ? tl.L : null, err: '', p: '' }, show = () => { if (tl === f && screen === 'trails') { const y = $('#sheet').scrollTop; f.bg = 1; render(); f.bg = 0; $('#sheet').scrollTop = y; draw(); } }, name = [1, 2, 3].map(i => key + '|' + (driveKm(TMINS[i - 1]) + 4)); let old = null;
  try { const b = await trailBox(); for (const n of name) { const r = await b.match(trailUrl(n)), j = r && await r.json(); if (j && j.v >= 3 && j.km >= want) { old = j; break; } } } catch {}
  const use = (L, km, part) => { f.part = !!part; if (part) f.wasPart = 1; f.km = km; f.L = L.map(tidyTrail); if (part) for (const t of f.L) if (!t.park && t.g.some(l => { for (let i = 0; i < l.length; i += 2) if (Math.abs(l[i] - c[0]) * 111 > 6.5 || Math.abs(l[i + 1] - c[1]) * 111 * Math.cos(c[0] * Math.PI / 180) > 6.5) return true; })) t.plus = 1; f.p = ''; show(); rainGet(f.L.map(t => [t.la, t.lo])).then(ok => ok && show()); if (S.start) crowdGet(...ll(...S.start)).then(ok => ok && show()); if (tl === f && screen === 'trails' && !$('#sheet').scrollTop) trailsFit(); };
  if (old) { use(old.L, old.km); if (old.v === TV && Date.now() - old.t < (old.sv ? 1 : 30) * 864e5 || !navigator.onLine) return; } // an older search, or one whose surveys didn't answer, shows while a new one runs
  try {
    const say = (p, t) => { f.p = t; const e = $('#tlp'); if (e && tl === f && !f.L) e.textContent = t + '…'; };
    if (!f.L && want > 14) use(await trailWork({ around: 8, center: c }, 60000, say), want, true); // a big city takes a while, so the closest ones show first
    const L = await trailWork({ around: want, center: c }, 150000, say); if (tl !== f && tl.key === key && tl.km > want) return;
    use(L, want); try { const b = await trailBox(); await b.put(trailUrl(key + '|' + want), new Response(JSON.stringify({ v: TV, sv: L.sv || 0, t: Date.now(), km: want, L }))); const K = await b.keys(); for (const k of K.slice(0, Math.max(0, K.length - 8))) await b.delete(k); } catch {}
  } catch { if (!old) { f.part = false; f.err = f.L ? 'The free map server is busy, so only the closest trails are here.' : navigator.onLine ? 'The free map server is busy, so the trails didn’t load.' : 'Finding trails needs a signal the first time.'; show(); } }
}
const siteKey = n => n.toLowerCase().replace(/^the /, '').replace(/ \(.*?\)/g, '').replace(/[-–]/g, ' ').replace(/[’']/g, '');
const siteSurf = q => ({ ...(q.s ? { s: q.s, q: 0, u: 0 } : {}), ...(q.q ? { q: q.q } : {}), ...(q.fd ? { fd: 1 } : {}) }); // surfaces read from an official page, over what the map says
function tidyTrail(o) { const site = n => SITES.find(z => z.k === siteKey(n) && Math.hypot(z.at[0] - o.la, z.at[1] - o.lo) < .25), q = site(o.n), t = { ...o, n: o.n.replace(/^The /, ''), ...(o.subs ? { subs: o.subs.map(x => { const z = site(x.n); return z ? { ...x, ...siteSurf(z) } : x; }) } : {}) }; return q ? { ...t, ...(q.n ? { n: q.n, osm: o.n } : {}), url: q.url, note: q.note, ...siteSurf(q), ...(q.wet ? { wet: q.wet } : {}), ...(q.hard != null ? { hard: q.hard } : {}), ...(q.lap ? { lap: q.lap, lapn: q.lapn } : {}), ...(q.whole ? { whole: 1 } : {}) } : t; }
// How far a trail is: from the start to the closest point anywhere on it, not to one of its ends, so a long trail that passes your door counts as near.
const trailKm = t => { const k = S.start[0] + ',' + S.start[1]; if (t.dkK !== k) { let m = kmTo(t.la, t.lo); for (const l of t.g) for (let i = 0; i < l.length; i += 2) { const d = kmTo(l[i], l[i + 1]); if (d < m) m = d; } t.dkK = k; t.dk = m; } return t.dk; };
const trailMin = t => { const k = trailKm(t); return k < 1.2 ? 0 : driveMin(k); };
// The drive shown for a trail, the same on its card and its page: to the lot once the lot is known, else to the closest point of the trail.
const trailDrive = t => { const z = trailLot(t); return trailKm(t) < 1.2 ? 0 : z ? kmTo(z[1], z[2]) < 1.2 ? 0 : driveMin(kmTo(z[1], z[2])) : trailMin(t); };
// How good a trail is to run on: 4 Great, 3 Good, 2 OK, 1 Rough. It means the same everywhere, so distance from you is left out.
// Smooth dirt counts the same as gravel or pavement. Steady climbs and some rocky footing take a step or two off, and ground
// you'd have to scramble over is Rough. Mostly grass is OK at best, because it turns slick. A trail under a mile, or one whose
// surface is only recorded as "unpaved" or not at all, is Good at best. `ft` is the climb per mile. Weather isn't in here.
const RATES = [null, ['Poor', '#b5532a'], ['OK', '#e8a317'], ['Good', '#7ab648'], ['Great', '#1b7434']];
// The score out of 10, built only from things the map can back up, each with its reason: how sure the surface is, grass, rocky footing,
// climbs steep enough to walk, and how far you can run without a break. Hills that are only hilly cost nothing (A's choice): they show in the climb and the chart.
// Mud, road crossings and other runners' reports are not in it. The words follow the route score's cutoffs (tenWord in compare.js).
// How far you can run on it without a break, in miles. Pieces whose ends are within 150 m count as joined: a road crossing or a break in the mapping
// doesn't stop a run. A park whose running loop is a road (lap in trail-sites.json) can be lapped, so it counts as long as you like.
function unbroken(t) {
  if (t.un != null) return t.un; if (t.lap) return t.un = 99; if (t.whole) return t.un = t.mi; /* `whole` in trail-sites.json: its keeper says it is one unbroken trail */ const E = [], kx = Math.cos(t.g[0][0] * Math.PI / 180), par = [], len = [], find = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  t.g.forEach((l, i) => { par.push(i); len.push(geoCum(flatPts(l)).at(-1)); E.push([l[0], l[1], i], [l.at(-2), l.at(-1), i]); });
  for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) { if (E[i][2] === E[j][2] || Math.hypot(E[i][0] - E[j][0], (E[i][1] - E[j][1]) * kx) * 111132 > 150) continue; const a = find(E[i][2]), b = find(E[j][2]); if (a !== b) { par[b] = a; len[a] += len[b]; } }
  return t.un = Math.round(Math.max(...t.g.map((_, i) => len[find(i)])) / 160.9344) / 10;
}
function rateScore(t0) {
  const t = seen(t0), s = t.s || [], ft = t.ft || 0, w = []; let v = 10; const d = (n, why) => { v -= n; w.push([n, why]); };
  if (!s.length) d(3, 'surface not confirmed'); else if (s[0] === 'unpaved') d(3, 'unpaved, type unknown'); else if (t.u > .5) d(2, 'most of the surface not confirmed'); else if (s.includes('unpaved') || t.u > .3) d(1, 'part of the surface not confirmed');
  if (s[0] === 'grass') d(3, 'mostly grass'); else if (s.includes('grass')) d(2, 'some grass');
  if (t.hard > .5) d(6, 'mostly rocky'); else if (t.hard > .2) d(3, 'rocky stretches'); else if (t.hard > .05) d(1, 'a little rocky');
  if (ft >= 320) d(6, 'very steep'); else if (ft >= 200) d(4, 'steep, expect to walk parts'); else if (ft >= 120) d(2, 'steady climbing');
  if (!t0.lap && s.length && s[0] !== 'unpaved' && !s.includes('grass') && !s.every(q => q === 'paved' || q === 'packed gravel')) d(1, s[0] === 'dirt' ? t.fd ? 'packed dirt underfoot' : 'dirt underfoot' : 'part dirt'); // A runs fast and steady: firm ground first
  const u = unbroken(t0), cut = u >= 10 ? 0 : u >= 6 ? 1 : u >= 3 ? 2 : u >= 2 ? 3 : u >= 1 ? 4 : 5; if (cut) d(cut, t0.mi > u * 1.3 ? `${u} mi before a gap` : `only ${t0.mi} mi`);
  for (const z of t0.xp || []) d(z[0], z[1]); // cars beside you, lights and busy crossings, from the street map when it covers this trail (trailTrace)
  return { n: Math.max(1, Math.min(10, Math.round(v))), why: w.filter(z => z[0] >= .5).sort((a, b) => b[0] - a[0]).map(z => z[1]) };
}
const rateTen = t => rateScore(t).n;
// For a route on a named trail: the rocks and grass the route's own map data can't see, from trail-sites.json, which is always loaded.
// Returns points and words like rateScore's; the caller scales them by how much of the route is on that trail.
// One tap to what real people say about the trail or park a route is on: a page that holds reviews (rev in trail-sites.json), else the place on Google Maps.
// Only for a route that is mostly on a named trail or park: a street loop has no reviews, so it gets no link.
function revLink(r) {
  if (typeof G === 'undefined' || !G || !r?.P) return ''; const [la, lo] = ll(...r.P[r.P.length >> 1]), N = [r.trailOf, r.trail > .15 && r.trailName, ...pathsOf(r).names].filter(Boolean);
  for (const n of N) { const q = SITES.find(z => z.rev && z.k === siteKey(n) && Math.hypot(z.at[0] - la, z.at[1] - lo) < .25); if (q) { const h = host(q.rev); return `<p class="revl">${lk(esc(q.rev), `Reviews on ${h.includes('google') ? 'Google Maps' : h.includes('traillink') ? 'TrailLink' : esc(h)}`)}</p>`; } }
  const n = r.trailOf || r.trail > .3 && r.trailName; return n && !COLORY.test(n) ? `<p class="revl">${lk(`https://www.google.com/maps/search/${encodeURIComponent(n)}/@${la},${lo},14z`, `Reviews on Google Maps`)}</p>` : '';
}
function footOf(name, la, lo) { const q = SITES.find(z => z.k === siteKey(name || '') && Math.hypot(z.at[0] - la, z.at[1] - lo) < .25), s = q?.s || [], o = []; if (!q) return o;
  if (s[0] === 'grass') o.push([3, 'mostly grass']); else if (s.includes('grass')) o.push([2, 'some grass']); if (q.hard > .5) o.push([6, 'mostly rocky']); else if (q.hard > .2) o.push([3, 'rocky stretches']); else if (q.hard > .05) o.push([1, 'a little rocky']); return o; }
// A short trail, or one the map shows in separate stretches, is said beside the score but costs no points: the score is about the place, the same as for a route on it.
const shortNote = t => t.lap ? `${t.lap} mi loop on ${t.lapn || 'the park road'}` : '';
// The same parts a route's score counts for cars and stops (placeParts in compare.js), found by tracing the trail onto the street map. Only where that map covers the trail.
let traceLine = Promise.resolve();
function trailTrace(t, done) {
  if (t.xp || t.xAsk || t.park || t.mi > 15 || typeof G === 'undefined' || !G || trailKm(t) > 6) return; const T = cardHills(t).T; if (!T) return; t.xAsk = 1;
  traceLine = traceLine.then(async () => { const key = S.region; if (!trailMapped(t)) return; const p = T.parts[0], P = (p.run > 1.9 * p.L ? cutAt(p.P, p.run / 2) : p.P).map(q => toXY(...q)); const r = await ask('match', { P, o: prefs() }); if (!r || key !== S.region || away(r, P) > .25) return;
    t.xp = (placeParts(r) || []).filter(z => /street|sidewalk|highway|traffic light|busy crossing/.test(z[1])); done?.(); }).catch(() => {});
}
const scoreNote = t => t.xp ? '' : 'Road crossings and traffic aren’t counted in this score: the street map isn’t loaded here.';
function rateOf(t) { const n = rateTen(t); return n >= 9 ? 4 : n >= 7 ? 3 : n >= 5 ? 2 : 1; }
// What it's good for, so "Great" on a flat rail trail and on a ridge don't read as the same thing. Hills are described here, never marked down.
const rateFor = t0 => { const t = seen(t0), h = hilly(t), up = h === 'hilly' || h === 'steep', s = t.s || [], firm = s.length && s.every(q => q === 'paved' || q === 'packed gravel'); const stops = (t0.xp || []).filter(z => /light|crossing/.test(z[1])).reduce((n, z) => n + z[0], 0); return rateOf(t0) < 2 && !stops ? 'more a hike than a run' : stops >= 1.5 ? 'for running with stops at lights and crossings' : t0.mi < 2 ? up ? 'for a short hilly run' : 'for a short easy run' : up ? firm ? 'for hilly running' : 'for hilly trail running' : firm ? h === 'rolling' ? 'for steady, rolling running' : 'for fast, steady running' : s.includes('paved') ? 'for easy running' : 'for easy trail running'; };
const rateWhy = t0 => { const t = seen(t0); return [groundOf(t) || 'surface not confirmed', hilly(t), t.hard > .5 ? 'rocky' : t.hard > .2 ? 'some rocky footing' : '', t.wet || '', t.mi < 1 ? 'short' : ''].filter(Boolean).join(', '); };
const rateBar = t => { const n = rateOf(t); return `<span class="rate"><span class="rs" style="--c:${RATES[n][1]}" aria-hidden="true">${[1, 2, 3, 4].map(i => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}</span><b>${RATES[n][0]} ${rateTen(t)}/10</b><em>${rateFor(t)[0].toUpperCase() + rateFor(t).slice(1)}: ${[...rateScore(t).why, shortNote(t)].filter(Boolean).join(', ') || rateWhy(t)}</em></span>`; };
const isHike = t => rateOf(t) < 2 || rateOf(t) < 3 && (seen(t).ft >= 175 || seen(t).hard > .2);
// Best for running first: the rating, then enough length, a short drive and gentle ground.
const trailScore = t => 25 * rateOf(t) + 40 * Math.sqrt(Math.min(1, t.mi / 5)) - .8 * trailMin(t) - Math.min(10, (t.ft || 0) / 10) - (t.park && !t.named ? 15 : 0) - (seen(t).s?.length && seen(t).s[0] !== 'unpaved' ? 0 : 12) - 100 * saidCost(trailSaid(t), trailWet(t));
const hilly = t => t.ft == null ? '' : t.ft < 25 ? 'flat' : t.ft < 60 ? 'rolling' : t.ft < 175 ? 'hilly' : 'steep';
// The ground in words. A guess says so, the way routes do, and so does the part with nothing recorded.
const groundOf = t => {
  const s = t.s || []; if (!s.length) return ''; const one = k => k === 'paved' ? t.q === 1 ? 'probably paved' : k : k === 'packed gravel' ? t.q === k ? 'gravel (not confirmed)' : 'gravel' : k === 'dirt' && t.fd ? 'packed dirt' : k === 'unpaved' && s.length < 2 ? 'unpaved, type unknown' : k;
  return s.map(one).join(' and ') + (s.join() === 'unpaved' ? '' : t.u > .5 ? ', mostly not confirmed' : t.u > .3 ? ', part not confirmed' : '');
};
function trailLists() {
  const by = { best: (a, b) => trailScore(b) - trailScore(a), near: (a, b) => trailKm(a) - trailKm(b), long: (a, b) => b.mi - a.mi, flat: (a, b) => (a.ft ?? 999) - (b.ft ?? 999) }[tSort], L0 = (tl.L || []).filter(t => trailMin(t) <= tMins).sort(by), L = [...L0.filter(t => !tAvoided(t)), ...L0.filter(tAvoided)]; return [L.filter(t => !isHike(t)), L.filter(isHike)]; // trails you avoid go last
}
// ---- pictures: an aerial photo with the trail drawn on it, or a plain green card where there is no aerial photo (outside the US, or no signal)
const AIR = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/', inUS = (la, lo) => la > 24.4 && la < 49.4 && lo > -124.9 && lo < -66.9 || la > 51 && la < 71.5 && lo < -129.9 || la > 18.8 && la < 22.3 && lo > -160.4 && lo < -154.7;
const merc = (la, lo, z) => { const n = 256 * 2 ** z; return [(lo + 180) / 360 * n, (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * n]; };
function trailPic(t, w = 370, h = 150) {
  const P = t.g.map(flatPts), all = P.flat(), La = all.map(p => p[0]), Lo = all.map(p => p[1]), lim = (a, f) => a.reduce((x, y) => f(x, y)), n = lim(La, Math.max), s = lim(La, Math.min), e = lim(Lo, Math.max), o = lim(Lo, Math.min); let z = 16, a, b; for (; z > 6; z--) { a = merc(n, o, z); b = merc(s, e, z); if (b[0] - a[0] < w - 36 && b[1] - a[1] < h - 26) break; }
  const k2 = z < 11 ? Math.min(2, 11 - z) : 0, T = 256 / 2 ** k2, x0 = (a[0] + b[0] - w) / 2, y0 = (a[1] + b[1] - h) / 2, us = inUS(all[0][0], all[0][1]) && navigator.onLine; let im = '';
  if (us) for (let x = Math.floor(x0 / T); x <= Math.floor((x0 + w) / T); x++) for (let y = Math.floor(y0 / T); y <= Math.floor((y0 + h) / T); y++) im += `<image href="${AIR}${z + k2}/${y}/${x}" x="${(x * T - x0).toFixed(1)}" y="${(y * T - y0).toFixed(1)}" width="${T + .6}" height="${T + .6}"/>`;
  const d = P.map(l => l.map((p, i) => { const [x, y] = merc(p[0], p[1], z); return (i ? 'L' : 'M') + (x - x0).toFixed(1) + ' ' + (y - y0).toFixed(1); }).join('')).join(''), k = t.mi > 25 ? 2.2 : 3.6;
  return `<svg class="tpic${us ? '' : ' plain'}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${im}<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${us ? '#000a' : '#fff'}" stroke-width="${k + 2.6}"/><path d="${d}" stroke="${us ? '#fff' : TLINE}" stroke-width="${k}"/></g></svg>`;
}
// Pictures are drawn only as they come near the screen, so a long list doesn't load a hundred photos at once.
const picEye = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { picEye.unobserve(e.target); const t = tl.L?.find(q => trailId(q) === e.target.dataset.tp); if (t) { cardProf(t); cardPark(t); trailTrace(t, () => { const id = CSS.escape(trailId(t)), a = view.querySelector(`[data-tr="${id}"]`), b = view.querySelector(`[data-tw="${id}"]`); if (a) a.innerHTML = cardRate(t); if (b) b.innerHTML = cardWhy(t); }); } } }, { root: $('#sheet'), rootMargin: '300px' });
const trailId = t => (t.park ? 'p:' : 't:') + (t.osm || t.n) + (t.within || '') + '@' + t.g[0].slice(0, 2);
// ---- the list
// A card says what a runner asks first: how long, what's underfoot, how much climbing, how far to drive. The hills are drawn as a small chart.
// Every chart uses the same height for 300 ft, so a rail trail looks flat next to a ridge; only a trail with more than 300 ft between its low and high point fills the box.
const cardHills = t => { if (t.ch) return t.ch; let T = null, sub = t.park && t.subs?.[0]?.mi >= 1 ? t.subs[0] : null; try { T = sub ? trailTour(sub.g) : !t.park && t.mi <= 60 ? trailTour(t.g) : null; } catch {} if (!T) sub = null; return t.ch = { T, sub, // a park's chart is its longest named trail, and says so
  kind: t.park ? 'park' : !T ? '' : T.parts.every(p => p.run > 1.9 * p.L) ? 'one' : T.parts.every(p => p.run < 1.15 * p.L) ? 'loop' : '' }; };
const cardChart = h => { const P = h.prof, w = 340, H = 46, lo = Math.min(...P), hi = Math.max(...P), top = lo + Math.max(300, hi - lo), n = P.length - 1, d = P.map((z, i) => `${(i / n * w).toFixed(1)},${(H - 3 - (z - lo) / (top - lo) * (H - 8)).toFixed(1)}`).join('L'); return `<svg viewBox="0 0 ${w} ${H}" preserveAspectRatio="none" role="img" aria-label="Hills along the trail, from ${Math.round(lo)} to ${Math.round(hi)} feet above sea level"><path d="M0,${H}L${d}L${w},${H}Z" fill="var(--ac)" opacity=".2"/><path d="M${d}" fill="none" stroke="var(--ac)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; };
// How much of a park's trails join into one piece you can run without leaving the trails, in miles. Pieces meet where they share an end point.
function joined(t) { if (t.jn != null) return t.jn; const id = new Map(), par = [], len = [], find = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, node = k => { if (!id.has(k)) { id.set(k, par.length); par.push(par.length); len.push(0); } return id.get(k); };
  for (const l of t.g) { const a = find(node(l[0] + ',' + l[1])), b = find(node(l.at(-2) + ',' + l.at(-1))), L = geoCum(flatPts(l)).at(-1); if (a !== b) { par[b] = a; len[a] += len[b]; } len[a] += L; } return t.jn = Math.round(Math.max(0, ...len) / 160.9344) / 10; }
const cardLong = h => `${esc(h.sub.n)} (longest): ${h.sub.mi} mi${h.T.parts.every(p => p.run > 1.9 * p.L) ? ' one way' : ''}${h.up >= 20 ? `, ${Math.round(h.up / 10) * 10} ft climb` : ''}`;
const cardClimb = t => { const h = cardHills(t), w = !h.sub && h.up != null && h.mi > .2 ? hilly({ ft: h.up / h.mi }) : hilly(seen(t)), W = w ? w[0].toUpperCase() + w.slice(1) : ''; return !h.sub && (h.up >= 20 || h.up != null && !W) ? `${W ? W + ', ' : ''}${Math.round(h.up / 10) * 10} ft` : W || 'Not known'; };
function cardProf(t) {
  const h = cardHills(t); if (!h.T || h.ask) return; h.ask = 1; const line = h.T.parts.map(p => p.run > 1.9 * p.L ? cutAt(p.P, p.run / 2) : p.P), len = line.reduce((a, P) => a + geoCum(P).at(-1), 0), pts = [], step = Math.max(35, len / 160);
  for (const P of line) { const c = geoCum(P); let i = 1; for (let d = 0; d < c.at(-1); d += step) { while (c[i] < d) i++; const q = (d - c[i - 1]) / (c[i] - c[i - 1] || 1); pts.push([P[i - 1][0] + q * (P[i][0] - P[i - 1][0]), P[i - 1][1] + q * (P[i][1] - P[i - 1][1])]); } } if (pts.length < 4) return;
  const k = /rail[ -]?trail/i.test(h.sub?.n || t.n) ? 5 : 1; trailWork({ heights: pts }, 45000).then(Z => { h.prof = Z.map((_, i) => { const z = Z.slice(Math.max(0, i - k), i + k + 1); return z.reduce((a, b) => a + b, 0) / z.length * 3.281; });
    let up = 0, base = h.prof[0]; for (const z of h.prof) { if (z < base) base = z; else if (z > base + 10) { up += z - base; base = z; } } h.up = up; h.mi = len / 1609.344; // rises of 10 ft or more, so bumps in the height data don't add up
    const id = CSS.escape(trailId(t)), a = view.querySelector(`[data-tp="${id}"]`), b = view.querySelector(`[data-tc="${id}"]`); if (a) a.innerHTML = cardChart(h); if (b) b.textContent = cardClimb(t); const c = view.querySelector(`[data-tl="${id}"]`); if (c) c.innerHTML = cardLong(h); }, () => { h.ask = 0; });
}
const cardWhy = t => { const w = [...rateScore(t).why.slice(0, 2), shortNote(t)].filter(Boolean); return `${rateFor(t)[0].toUpperCase() + rateFor(t).slice(1)}${w.length ? `<em>${esc(w.join(', '))}</em>` : ''}`; };
const cardRate = (t, n = rateOf(t)) => `<span class="rs" style="--c:${RATES[n][1]}" aria-hidden="true">${[1, 2, 3, 4].map(i => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}</span><b>${tAvoided(t) ? 'You avoid this' : `${RATES[n][0]} ${rateTen(t)}/10`}</b>`;
const trailCardBig = (t, told) => { const m = trailMin(t), h = cardHills(t), id = esc(trailId(t)), n = rateOf(t), q = seen(t), g = groundOf(q), cell = (a, v, x = '') => `<span><i>${a}</i><b${x}>${v}</b></span>`, why = q.wet || '';
  return `<li><button class="tcard tc2" data-tt="${id}"><span class="tn"><b>${esc(t.n)}</b><span class="rate" data-tr="${id}">${cardRate(t)}</span></span><span class="tf" data-tw="${id}">${cardWhy(t)}</span>${h.T ? `<span class="tpc" data-tp="${id}">${h.prof ? cardChart(h) : ''}</span>${h.sub ? `<span class="tf tcap" data-tl="${id}">${cardLong(h)}</span>` : ''}` : ''}<span class="tfx">${cell(h.kind === 'park' ? (t.subs?.length > 1 ? t.subs.length + ' trails' : 'All trails') : h.kind === 'one' ? 'End to end' : h.kind === 'loop' ? 'Loop' : 'Length', `${t.mi}${t.plus ? '+' : ''} mi`)}${cell('Surface', esc(g ? g[0].toUpperCase() + g.slice(1) : 'Not confirmed'))}${cell(h.T && !h.sub ? h.kind === 'one' ? 'Climb one way' : 'Climb' : 'Hills', cardClimb(t), ` data-tc="${id}"`)}${cell('Drive', trailDrive(t) ? trailDrive(t) + ' min' : 'Near you', ` data-td="${id}"`)}</span>${why ? `<span class="tf">${esc(why[0].toUpperCase() + why.slice(1))}</span>` : ''}${t.park && t.mi >= 3 && joined(t) < t.mi * .95 ? `<span class="tf tcap">${joined(t)} mi is the biggest connected set of trails</span>` : ''}${m ? `<span class="tf tcap" data-tk="${id}"${h.T ? '' : ` data-tp="${id}"`}>${cardLot(t)}</span>` : ''}${told ? '' : mudChip(t)}${saidShort(trailSaid(t))}</button></li>`; };
function trailsView() {
  const [A0, H] = tl.L ? trailLists() : [[], []], best = tSort === 'best', wet = best ? A0.filter(t => trailMud(t)?.all) : [], A = wet.length ? [...A0.filter(t => !wet.includes(t)), ...wet] : A0, dry = A.length - wet.length, cards = L => L.map(t => trailCardBig(t, wet.includes(t))).join(''), here = /^your location$/i.test(S.startName) ? 'you' : S.startName;
  // Rain, other runners' reports and the wider search all arrive after the list is up. They fill in where they are, but nothing changes place under a finger:
  // the order on screen is kept, and one button brings the new order when the runner asks for it.
  let held = null, fresh = 0; { const fk = tl.key + '|' + tMins + tSort + tHikes, hk = t => (t.park ? 'p:' : 't:') + (t.osm || t.n), ids = A.map(hk); // a trail keeps its name between looks, but not its first point
    if (tl.bg && tl.froze?.length && tl.fk === fk && tl.froze.map(z => z[0]).join('\n') !== ids.join('\n')) { const left = new Set(A); held = tl.froze.map(([k, la, lo]) => { let b = null, m = 1e9; for (const t of left) if (hk(t) === k) { const d = Math.hypot(t.la - la, t.lo - lo); if (d < m) { m = d; b = t; } } if (b) left.delete(b); return b; }).filter(Boolean); fresh = A.length - held.length; if (!held.length) held = null; }
    if (!held) { tl.froze = A.map(t => [hk(t), t.la, t.lo]); tl.fk = fk; } }
  const body = held ? `<ul class="tlist">${held.slice(0, tShow).map(t => trailCardBig(t)).join('')}</ul>${held.length > tShow ? `<button class="alt" data-w="tmore" style="width:100%">Show ${Math.min(20, held.length - tShow)} more</button>` : ''}<button class="alt tfresh" data-w="tfresh">${fresh > 0 ? `${fresh} more found. ` : ''}Update the list</button>` : ''; // the button floats at the foot of the panel, so its arrival moves nothing
  view.innerHTML = `<div class="row sp"><h1>Trails near ${esc(here)}</h1><button class="txt" data-a="plan">Back</button></div>
  <div class="seg" role="group" aria-label="Most you’d drive, in minutes">${TMINS.map(m => `<button data-tm="${m}" aria-pressed="${m === tMins}">${m} min drive</button>`).join('')}</div>
  <div class="chips tsort" role="group" aria-label="Order">${TSORT.map(([k, n]) => `<button data-tord="${k}" aria-pressed="${k === tSort}">${n}</button>`).join('')}</div>
  ${tl.err ? `<p class="w" role="alert">${tl.err}</p><button class="alt" data-w="tagain" style="width:100%">Try again</button>` : ''}${!tl.L ? tl.err ? '' : `<p id="tlp" role="status">${tl.p || 'Looking for trails'}…</p><p class="dim">The first look at a new place can take half a minute.</p>` : `${tl.part ? `<p role="status">Only nearby trails so far. Looking farther out…</p>` : held && tl.wasPart ? `<p role="status">Only nearby trails so far.</p>` : ''}${held ? body : A.length ? `<ul class="tlist">${cards(A.slice(0, Math.min(dry, tShow)))}</ul>${wet.length && tShow > dry ? `<h2 class="weth">${DROP}${wetHead(wet)}</h2><ul class="tlist">${cards(A.slice(dry, tShow))}</ul>` : ''}${A.length > tShow ? `<button class="alt" data-w="tmore" style="width:100%">Show ${Math.min(20, A.length - tShow)} more</button>` : ''}` : `<p>No trails over a mile are recorded within ${tMins} minutes.</p>`}
  ${H.length ? `<button class="rowb hik" data-w="thikes" aria-expanded="${tHikes}"><span>Rough or steep hikes</span><b>${H.length}</b>${bi('down')}</button>${tHikes ? `<ul class="tlist">${H.map(t => trailCardBig(t)).join('')}</ul>` : ''}` : ''}<p class="dim">Drive times are estimates. Trails come from OpenStreetMap, and surfaces from there and from official trail surveys. Where neither says, it reads not confirmed. Mud is a guess from recent rain, by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>.</p>`}`;
  view.querySelectorAll('[data-tp]').forEach(e => picEye.observe(e));
}
// ---- the whole trail as one line: every piece once, doubling back only where there is no other way
function trailTour(g) {
  const id = new Map(), E = [], at = [], node = (la, lo) => { const k = la + ',' + lo; if (!id.has(k)) { id.set(k, at.length); at.push([la, lo]); } return id.get(k); }, kx = Math.cos(g[0][0] * Math.PI / 180) * 111132;
  for (const l of g) { const P = flatPts(l); let L = 0; for (let i = 1; i < P.length; i++) L += Math.hypot((P[i][0] - P[i - 1][0]) * 111132, (P[i][1] - P[i - 1][1]) * kx); if (L > 0) E.push({ a: node(...P[0]), b: node(...P.at(-1)), L, P }); }
  // a footbridge or a road crossing under another name leaves a small gap: close it with a straight step
  { const deg = at.map(() => 0); for (const e of E) { deg[e.a]++; deg[e.b]++; } for (let v = 0; v < at.length; v++) { if (deg[v] !== 1) continue; const own = E.find(e => e.a === v || e.b === v), u = own.a === v ? own.b : own.a; let b = -1, m = 40; for (let q = 0; q < at.length; q++) { if (q === v || q === u && own.L < 80) continue; const d = Math.hypot((at[q][0] - at[v][0]) * 111132, (at[q][1] - at[v][1]) * kx); if (d < m) { m = d; b = q; } } if (b >= 0) { E.push({ a: v, b, L: Math.max(.1, m), P: [at[v], at[b]] }); deg[v]++; deg[b]++; } } }
  const adj = at.map(() => []); E.forEach((e, i) => { adj[e.a].push(i); if (e.b !== e.a) adj[e.b].push(i); }); const all = E.reduce((s, e) => s + e.L, 0), seen = new Set(), out = [];
  for (let s = 0; s < at.length; s++) {
    if (seen.has(s)) continue; const V = [s]; seen.add(s); for (const v of V) for (const i of adj[v]) { const u = E[i].a === v ? E[i].b : E[i].a; if (!seen.has(u)) { seen.add(u); V.push(u); } }
    const own = [...new Set(V.flatMap(v => adj[v]))], L = own.reduce((a, i) => a + E[i].L, 0), deg = v => adj[v].reduce((a, i) => a + (E[i].a === E[i].b ? 2 : 1), 0), odd = V.filter(v => deg(v) % 2); if (L < all * .1) continue; if (odd.length > 24) return null;
    const use = own.map(i => i), left = new Set(odd); // pair up loose ends by the shortest way between them, and run that way twice
    while (left.size) {
      let best = null; for (const o of left) { const d = new Map([[o, 0]]), via = new Map(), done = new Set(); for (;;) { let v = -1, m = 1e9; for (const [k, x] of d) if (!done.has(k) && x < m) { m = x; v = k; } if (v < 0) break; done.add(v); if (v !== o && left.has(v)) { if (!best || m < best.m) { const w = []; for (let q = v; q !== o;) { const i = via.get(q); w.push(i); q = E[i].a === q ? E[i].b : E[i].a; } best = { m, o, v, w }; } break; } for (const i of adj[v]) { const u = E[i].a === v ? E[i].b : E[i].a, n = m + E[i].L; if (n < (d.get(u) ?? 1e9)) { d.set(u, n); via.set(u, i); } } } }
      if (!best) return null; use.push(...best.w); left.delete(best.o); left.delete(best.v);
    }
    const inc = new Map(V.map(v => [v, []])); use.forEach((i, k) => { inc.get(E[i].a).push(k); if (E[i].a !== E[i].b) inc.get(E[i].b).push(k); }); const spent = new Set(), st = [[odd.find(v => adj[v].length === 1) ?? s, -1]], walk = [];
    while (st.length) { const [v, k] = st.at(-1), L2 = inc.get(v); while (L2.length && spent.has(L2.at(-1))) L2.pop(); if (!L2.length) { walk.push([v, k]); st.pop(); } else { const n = L2.pop(); spent.add(n); const e = E[use[n]]; st.push([e.a === v ? e.b : e.a, n]); } }
    const P = [at[walk[0][0]]]; for (let i = 0; i < walk.length - 1; i++) { const e = E[use[walk[i][1]]], q = e.a === walk[i][0] && e.b === walk[i + 1][0] ? e.P : [...e.P].reverse(); P.push(...q.slice(1)); } out.push({ P, L, run: use.reduce((a, i) => a + E[i].L, 0) });
  }
  return out.length ? { parts: out.sort((a, b) => b.L - a.L), whole: out[0].L > all * .9 } : null;
}
const geoCum = P => { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot((P[i][0] - P[i - 1][0]) * 111132, (P[i][1] - P[i - 1][1]) * 111132 * Math.cos(P[0][0] * Math.PI / 180))); return c; };
const cutAt = (P, d) => { const c = geoCum(P), k = c.findIndex(v => v >= d); return k < 1 ? P : P.slice(0, k + 1); };
const lotsAsk = t => trailWork({ lotsBy: t.g, names: [t.n, t.osm, t.n.replace(/^/, 'The '), ...(t.subs || []).map(q => q.n)].filter(Boolean), known: LOTS }, 45000);
// Where to park, on the card of every trail you'd drive to. The free map server is asked for one trail at a time, as its card comes near the screen.
let lotLine = Promise.resolve();
const cardLot = t => { const z = trailLot(t); return t.cl || t.more?.lots ? z ? `${z[3] ? 'Parking likely' : 'Parking'}: ${esc(z[0])}` : 'Parking: none on the map' : t.clErr ? 'Parking: didn’t load' : 'Parking: looking…'; };
function cardPark(t) { if (t.cl || t.more?.lots || t.clAsk || !trailMin(t)) return; t.clAsk = 1; lotLine = lotLine.then(() => lotsAsk(t)).then(L => { t.cl = L; }, () => { t.clErr = 1; t.clAsk = 0; }).then(() => { const e = view.querySelector(`[data-tk="${CSS.escape(trailId(t))}"]`); if (e) e.innerHTML = cardLot(t); const b = view.querySelector(`[data-td="${CSS.escape(trailId(t))}"]`); if (b) b.textContent = trailDrive(t) ? trailDrive(t) + ' min' : 'Near you'; }); }
// What the page needs beyond the list, worked out once: the walk, the hills along it, the lots and the photos.
function trailMore(t) {
  if (t.more) return t.more; const m = t.more = { lots: null, prof: null }, T = t.mi <= 60 ? trailTour(t.g) : null, again = () => { if (tIt === t && screen === 'trail') { const y = $('#sheet').scrollTop, x = $('#tpics')?.scrollLeft; render(); $('#sheet').scrollTop = y; if (x) $('#tpics').scrollLeft = x; draw(); } };
  if (T) { m.oneWay = T.parts.every(p => p.run > 1.9 * p.L); m.run = T.whole ? T.parts[0] : null; m.line = T.parts.map(p => p.run > 1.9 * p.L ? cutAt(p.P, p.run / 2) : p.P); }
  if (t.cl) m.lots = t.cl; else lotsAsk(t).then(L => { m.lots = L; again(); }, () => { m.lots = []; m.lotErr = 1; again(); });
  if (m.line) { const len = m.line.reduce((a, P) => a + geoCum(P).at(-1), 0), pts = [], step = Math.max(35, len / 160); for (const P of m.line) { const c = geoCum(P); let i = 1; for (let d = 0; d < c.at(-1); d += step) { while (c[i] < d) i++; const q = (d - c[i - 1]) / (c[i] - c[i - 1] || 1); pts.push([P[i - 1][0] + q * (P[i][0] - P[i - 1][0]), P[i - 1][1] + q * (P[i][1] - P[i - 1][1])]); } } m.len = len; const k = /rail[ -]?trail/i.test(t.n) ? 5 : 1; if (pts.length > 3) trailWork({ heights: pts }, 45000).then(H => { m.prof = H.map((_, i) => { const z = H.slice(Math.max(0, i - k), i + k + 1); return z.reduce((a, b) => a + b, 0) / z.length * 3.281; }); again(); }, () => {}); }
  return m;
}
// The lot to use: the shortest drive, but one with plenty of the trail beside it.
const trailLot = t => { const L = t.more?.lots || t.cl || [], top = Math.max(.1, ...L.map(z => z[4])); return L.map(z => [driveMin(kmTo(z[1], z[2])) + 10 * (1 - z[4] / top) + (z[3] ? 6 : 0), z]).sort((a, b) => a[0] - b[0])[0]?.[1]; };
function trailChart(m) {
  const w = 340, H = 84, b = H - 18, lo = Math.min(...m.prof), hi = Math.max(...m.prof), top = lo + Math.max(100, hi - lo), n = m.prof.length - 1, p = m.prof.map((z, i) => `${(i / n * w).toFixed(1)},${(b - 3 - (z - lo) / (top - lo) * (b - 12)).toFixed(1)}`).join('L'), tx = (x, a, t) => `<text x="${x}" y="${H - 3}" text-anchor="${a}" font-size="12.5" fill="var(--dim)">${t}</text>`;
  return `<svg class="tprof" viewBox="0 0 ${w} ${H}" role="img" aria-label="Hills along the trail, ${Math.round(lo)} to ${Math.round(hi)} feet"><path d="M0,${b}L${p}L${w},${b}Z" fill="var(--ac)" opacity=".2"/><path d="M${p}" fill="none" stroke="var(--ac)" stroke-width="2.5"/>${tx(0, 'start', m.oneWay ? 'One end' : 'Start')}${tx(w / 2, 'middle', m.oneWay ? 'end to end' : 'all the way round')}${tx(w, 'end', `${Math.round(lo)} to ${Math.round(hi)} ft`)}</svg>`;
}
const host = u => { try { return new URL(u).hostname.replace(/^www\d?\./, ''); } catch { return ''; } }, webUrl = u => /^https?:\/\//i.test(u || '') ? u : u && /^[\w.-]+\.\w{2,}(\/|$)/.test(u) ? 'https://' + u : '';
function trailView() {
  const t = tIt; if (!t) { screen = 'trails'; trailsFind(); return trailsView(); } const m = trailMore(t), lot = trailLot(t), min = trailDrive(t), at = lot || [0, t.la, t.lo], g = guide(t.n), url = [webUrl(t.url), g?.u || ''].find(u => u && !/^(google\.[a-z.]+|maps\.google\.[a-z.]+|goo\.gl|maps\.app\.goo\.gl|g\.co|g\.page)$/.test(host(u))) || '', run = m.run && m.run.run / MI, whole = run && run <= 20 && run >= 1 && !(t.park && t.mi > 10);
  const rules = [t.w ? `${t.w[0] === t.w[1] ? t.w[0] : t.w.join(' to ')} ft wide` : '', t.lit != null ? t.lit > .8 ? 'Lit' : t.lit < .2 ? 'No lights' : 'Partly lit' : '', t.hard > .1 ? `${Math.round(t.hard * 100)}% rocky footing` : '', t.fee === 'yes' ? 'Fee' : t.fee === 'no' ? 'Free' : '', { yes: 'Dogs allowed', leashed: 'Dogs on leash', no: 'No dogs' }[t.dog], t.hours ? 'Hours: ' + t.hours : ''].filter(Boolean);
  const short1 = whole && S.miles > run * 1.3, times = short1 ? Math.round(S.miles / run) : 1, plan1 = !short1 ? `<button class="go" data-w="tplan">Plan ${S.miles} mi here</button>` : times > 1 && times < 5 ? `<button class="alt" data-w="twhole" data-n="${times}">${times === 2 ? 'Twice' : times + ' times'}, ${(run * times).toFixed(1)} mi</button>` : '', all = whole ? `<button class="${short1 ? 'go' : 'alt'}" data-w="twhole">Run it all, ${run.toFixed(1)} mi</button>` : ''; // a trail much shorter than the run you set leads with the whole trail, once or repeated to about your distance
  view.innerHTML = `<div class="rt"><div class="row sp"><h1${t.n.length > 20 ? ' class="long"' : ''}>${esc(t.n)}</h1><button class="alt rate1" data-w="tavoid" aria-pressed="${tAvoided(t)}">${tAvoided(t) ? 'Avoiding' : 'Avoid this'}</button><button class="txt" data-w="tback">Back</button></div>
  <p class="dim sub">${[t.park ? `${t.plus ? 'At least ' : ''}${t.mi} mi of trails` : t.plus ? `At least ${t.mi} mi, still looking farther out` : `Whole trail, ${t.mi} mi`, t.within ? 'in ' + esc(t.within) : ''].filter(Boolean).join(', ')}</p>${rateBar(t)}${scoreNote(t) ? `<p class="dim sub">${scoreNote(t)}</p>` : ''}${mudChip(t)}${saidLine(trailSaid(t))}${crowdLine([t.n, t.osm, t.within], [t.la, t.lo])}
  <div class="fx3"><a href="https://www.google.com/maps/dir/?api=1&destination=${at[1]},${at[2]}" target="_blank" rel="noopener"><span>${min ? `${min} min drive` : 'Near your start'}</span><b>Directions</b></a>${lot ? `<a href="https://www.google.com/maps/search/?api=1&query=${lot[1]},${lot[2]}" target="_blank" rel="noopener"><span>${lot[3] ? 'Parking likely' : 'Parking'}</span><b>${esc(lot[0])}</b></a>` : `<button data-w="tnolot"><span>Parking</span><b>${m.lots ? m.lotErr ? 'Didn’t load' : 'None on the map' : 'Looking…'}</b></button>`}<a href="${esc(url || trailMaps(t))}" target="_blank" rel="noopener"><span>${url ? 'Website' : 'Reviews, photos'}</span><b>${url ? esc(host(url)).replace(/\./g, '<wbr>.') : 'Google Maps'}</b></a></div>
  <div id="tpics" class="thumbs">${trailThumbs(t)}</div>
  ${m.prof ? trailChart(m) : ''}
  ${rules.length ? `<p class="tags">${rules.map(q => `<span>${esc(q)}</span>`).join('')}</p>` : ''}${t.note || g ? `<p class="tnote">${esc(t.note || g.t)}</p>` : ''}
  ${t.subs?.length ? `<h2>Trails here</h2><ul class="tsubs">${t.subs.map((q, i) => `<li><button class="rowb" data-tsub="${i}"><span><b>${esc(q.n)}</b>${rateBar(q)}</span><b>${q.mi} mi</b>${bi('next')}</button></li>`).join('')}</ul>` : ''}
  ${url ? `<p>${lk(esc(trailMaps(t)), 'Reviews and photos on Google Maps')}</p>` : ''}
  <div class="row acts">${short1 ? all + plan1 : plan1 + all}</div></div>`;
  trailPhotos(t);
}
const trailMaps = t => `https://www.google.com/maps/search/${encodeURIComponent(t.n + (t.within ? ' ' + t.within : ''))}/@${t.la},${t.lo},14z`;
// ---- photos, by the same search as the route page. tShot stands in for a route while the trail page is open.
const tShots = new WeakMap();
const trailShot = t => { let r = tShots.get(t); if (!r) { const P = (t.more?.line?.[0] || flatPts([...t.g].sort((a, b) => b.length - a.length)[0])).map(p => toXY(...p)); if (P.length < 2) P.push([P[0][0] + 1, P[0][1]]); tShots.set(t, r = { P, cum: cumul(P), trail: 1, trailName: t.park ? t.n : COLORY.test(t.n) ? t.within || t.n : t.n, ob: false }); } return r; };
const COLORY = /^(the )?(red|blue|yellow|white|green|orange|purple|pink|black|brown|loop|main|nature)\b/i;
const picOf = () => screen === 'trail' && tIt ? trailShot(tIt) : R();
function trailThumbs(t) {
  const job = picJobs.get(trailShot(t)), L = job ? picList(job) : [];
  return `<span class="tair">${trailPic(t, 130, 68)}</span>` + (L.map((z, i) => `<button data-pic="${i}" aria-label="Photo, ${esc(picCap(z)[0])}"><img src="${esc(z[1].i.small || z[1].i.thumburl)}" alt="" loading="lazy"><span>${z[0] == null ? 'Trail' : (z[0] / MI).toFixed(1) + ' mi'}</span></button>`).join('') || (job && !job.done ? '<p class="dim">Looking for photos…</p>' : ''));
}
function trailPhotos(t) { const r = trailShot(t); if (r.asked) return; r.asked = 1; findPics(r, () => { const e = $('#tpics'); if (tIt !== t || screen !== 'trail' || !e) return; const x = e.scrollLeft; e.innerHTML = trailThumbs(t); e.scrollLeft = x; }); }
// ---- opening things
function trailOpen(t, from = null) { tPar = from; tIt = t; xcard(null); go('trail'); requestAnimationFrame(() => { size(); trailFit(); }); }
const trailXY = t => { if (t.xyM !== M) { t.xyM = M; t.xy = t.g.map(l => flatPts(l).map(p => toXY(...p))); t.box = t.xy.flat().reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]); t.path = new Path2D; for (const P of t.xy) P.forEach((p, i) => i ? t.path.lineTo(...p) : t.path.moveTo(...p)); } return t.xy; };
const trailFit = () => tIt && fit(trailXY(tIt).flat());
function trailsFit() { const L = trailLists()[0].slice(0, 6); if (L.length) fit([S.start, ...L.map(t => toXY(t.la, t.lo))]); }
function trailsOpen() { tShow = 20; tHikes = false; tl.err = ''; go('trails'); trailsFind().catch(() => {}); if (tl.L) requestAnimationFrame(() => { size(); trailsFit(); }); }
function trailBack() { if (tPar) return trailOpen(tPar); go('trails'); requestAnimationFrame(() => { size(); trailsFit(); }); }
const trailNames = t => [t.n, t.osm, ...(t.subs || []).map(q => q.n)].filter(Boolean);
// Go to the trail's start on a map that has the trail. A hand-built town can reach across the river without having the trails there.
function trailMapped(t) {
  const near = trailXY(t).flat().filter(p => Math.hypot(p[0] - S.start[0], p[1] - S.start[1]) < 2000), pts = near.filter((_, i) => i % Math.ceil(near.length / 40) === 0); if (!pts.length) return true; const n = G.nodes, e = G.edges, hit = pts.map(() => false), R2 = 700;
  for (let i = 0; i < e.a.length; i++) { const x = n.x[e.a[i]] / 2, y = n.y[e.a[i]] / 2, X = n.x[e.b[i]] / 2, Y = n.y[e.b[i]] / 2; let L = null; pts.forEach((p, k) => { if (hit[k] || Math.min(Math.hypot(p[0] - x, p[1] - y), Math.hypot(p[0] - X, p[1] - Y)) > Math.max(R2, e.l[i])) return; L ||= edgeLine(i); if (gapTo(L, ...p) < 30) hit[k] = true; }); }
  return hit.filter(Boolean).length > pts.length * .7;
}
async function trailArrive(t, la, lo, name) {
  if (!await arrive(la, lo, name)) return false; if (trailMapped(t)) return true; const tok = ++going; placeWait();
  try { const id = await makeMap(la, lo, name); if (tok !== going) return false; await load(id); off = toXY(la, lo); setStart(...toXY(la, lo), name); return true; } catch (e) { if (tok === going) { render(); const m = mapErr(e); if (m) tip(m); } return false; } finally { placeDone(); }
}
// Plan the distance on the plan screen at this trail, starting from its lot.
async function trailPlan(t) {
  if (busy) return; const from = ll(...S.start), z = trailLot(t), m = Math.round(minsFrom(from, ...(z ? [z[1], z[2]] : [t.la, t.lo]))), near = kmTo(...(z ? [z[1], z[2]] : [t.la, t.lo])) < 1.2;
  if (!z && !t.park && !near) return farPick({ n: t.osm || t.n, la: t.la, lo: t.lo, m }); along = { n: t.n, from, keys: new Set(trailNames(t).map(trailKey)), lots: t.more?.lots || [] };
  driveOff(); const hadFin = S.way === 'one'; if (hadFin) S.way = 'loop'; const name = z?.[0] || t.n; if (!await trailArrive(t, z ? z[1] : t.la, z ? z[2] : t.lo, name)) return; const P = [name, ...S.start, z ? z[3] : 1, 0, z?.[5] || '']; await findLoops(); if (screen !== 'results' || !routes.length) return; if (!near) tagSpot(P, m, from);
  const i = routes.findIndex(r => along.keys.has(trailKey(r.trailName))); if (i >= 0) { sel = i; go('detail'); requestAnimationFrame(() => fit(R().P)); if (hadFin) tip('Planned as a run back to the start, to stay on this trail.'); } else tip('These start at the trail, but none stays on it for the whole distance.');
}
async function trailWhole(t, n = 1) {
  const P = t.more?.run?.P; if (!P) return; const z = trailLot(t), from = ll(...S.start), L = P.slice(0, -1); let k = 0; if (z) { const d = L.map(p => Math.hypot(p[0] - z[1], (p[1] - z[2]) * .75)); k = d.indexOf(Math.min(...d)); } const Q = [...L.slice(k), ...L.slice(0, k)]; const once = Q.slice(); for (let i = 1; i < n; i++) Q.push(...once); Q.push(Q[0]); // begin at the lot
  const m = z ? minsFrom(from, z[1], z[2]) : trailMin(t); await openRoute({ name: n > 1 ? `${t.n}, ${n === 2 ? 'twice' : n + ' times'}` : t.n, line: enc5(Q) }); const r = screen === 'detail' && R(); if (r) r.trailOf = t.n; if (r && z && m > 4) { Object.assign(r, { mins: m, spot: z[0], spotSoft: z[3] || 0, spotInfo: z[5] || '' }); render(); draw(); }
}
view.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.tm) { tMins = +d.tm; tShow = 20; render(); trailsFind().catch(() => {}); if (tl.L) trailsFit(); return; }
  if (d.tord) { tSort = d.tord; tShow = 20; render(); return trailsFit(); }
  if (d.tt) { const t = tl.L?.find(q => trailId(q) === d.tt); return t && trailOpen(t); }
  if (d.tsub) { const q = tIt.subs[+d.tsub]; return trailOpen(Object.assign(q, { within: tIt.n, la: q.g[0][0], lo: q.g[0][1] }), tIt); }
  if (d.w === 'where') return trailsOpen(); if (d.w === 'tback') return trailBack(); if (d.w === 'tagain') { tl.key = ''; tl.err = ''; render(); return trailsFind(); }
  if (d.w === 'tfresh') { tl.froze = null; render(); draw(); return; }
  if (d.w === 'tmore' || d.w === 'thikes') { if (d.w === 'tmore') tShow += 20; else tHikes = !tHikes; const y = $('#sheet').scrollTop; render(); $('#sheet').scrollTop = y; return draw(); }
  if (d.w === 'tplan') return trailPlan(tIt); if (d.w === 'twhole') return trailWhole(tIt, +d.n || 1); if (d.w === 'tnolot') return tip('No public lot is on the map beside this trail. Check Google Maps before you drive.');
});
// ---- on the map
// The app's own map only covers the place it was made for, so these screens borrow the streets map and give it back after.
let tTags = [], tSty = false;
function trailStyle() { if (onTrails()) { if (!styWant && !tSty && navigator.onLine) { tSty = true; setStyle('streets', true); } } else if (tSty) { tSty = false; if (styWant === 'streets') setStyle('', true); } }
function drawTrailList(C, T, U) {
  trailStyle(); if (!onTrails()) return; const [A, H] = tl.L ? trailLists() : [[], []], L = screen === 'trail' ? [tIt].filter(Boolean) : [...A, ...(tHikes ? H : [])], x0 = wx([0, 0]), x1 = wx([vw, 0]), y1 = wy([0, 0]), y0 = wy([0, vh]), w = screen === 'trail' ? 5 : Math.max(2, Math.min(4.5, scale * 60)); tTags = [];
  const vis = L.filter(t => { trailXY(t); return t.box[0] < x1 && t.box[2] > x0 && t.box[1] < y1 && t.box[3] > y0; }); T(); cx.lineCap = cx.lineJoin = 'round'; for (const [c, k] of [['#fff', w + 2], [TLINE, w]]) { cx.strokeStyle = c; cx.lineWidth = k / scale; for (const t of screen === 'trail' && tIt?.subs?.length ? [...vis, ...tIt.subs] : vis) { trailXY(t); if (c === TLINE) cx.strokeStyle = RATES[rateOf(t)][1]; cx.stroke(t.path); } } U();
  if (screen === 'trail') { const z = tIt && trailLot(tIt); if (z) { const [x, y] = toXY(z[1], z[2]), X = sx(x), Y = sy(y); cx.beginPath(); cx.roundRect(X - 11, Y - 11, 22, 22, 5); cx.fillStyle = LC.parking; cx.fill(); cx.lineWidth = 2.5; cx.strokeStyle = '#fff'; cx.stroke(); cx.fillStyle = '#fff'; cx.font = '700 14px Barlow,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('P', X, Y + .5); } return; }
  cx.font = '600 12.5px Barlow,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; const [hx, hy] = S.start, taken = [[sx(hx), sy(hy), 24, 24]];
  for (const t of vis) { if (tTags.length > 9) break; const n = t.n.length > 24 ? t.n.slice(0, 23).trim() + '…' : t.n, W = cx.measureText(n).width + 14, P = t.xy.flat(), at = [...[.5, .25, .75, 0, .99].map(f => P[Math.floor(f * (P.length - 1))])]; let b = null; for (const [x, y] of at) for (const up of [-16, 16]) { const X = sx(x), Y = sy(y) + up; if (b || X < W / 2 + 4 || X > vw - W / 2 - 4 || Y < 78 || Y > vh - 34 || taken.some(q => Math.abs(q[0] - X) < (q[2] + W) / 2 + 3 && Math.abs(q[1] - Y) < (q[3] + 20) / 2 + 3)) continue; b = [X, Y]; } if (!b) continue; taken.push([b[0], b[1], W, 20]); tTags.push([b[0], b[1], W, t]); cx.beginPath(); cx.roundRect(b[0] - W / 2, b[1] - 10, W, 20, 10); cx.fillStyle = C.bg; cx.fill(); cx.lineWidth = 1.5; cx.strokeStyle = RATES[rateOf(t)][1]; cx.stroke(); cx.fillStyle = C.ink; cx.fillText(n, b[0], b[1] + .5); }
}
// A tap on a line or a name opens that trail. True when these screens are open, so a tap never moves the start.
function trailListTap(x, y) {
  if (!onTrails()) return false; if (screen === 'trail') return true; const X = sx(x), Y = sy(y), g = tTags.find(q => Math.abs(q[0] - X) < q[2] / 2 + 4 && Math.abs(q[1] - Y) < 15); if (g) { trailOpen(g[3]); return true; }
  let b = null, bh = 16; const [A, H] = tl.L ? trailLists() : [[], []]; for (const t of [...A, ...(tHikes ? H : [])]) { trailXY(t); const p = 20 / scale; if (x < t.box[0] - p || x > t.box[2] + p || y < t.box[1] - p || y > t.box[3] + p) continue; for (const P of t.xy) { const h = onRoute({ P }, x, y).h; if (h < bh) { bh = h; b = t; } } } if (b) trailOpen(b); return true;
}
