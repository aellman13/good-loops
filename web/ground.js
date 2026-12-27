// ---- website only: the ground under a trail today. Recent rain, and what you said about a trail after running it.
// Rain is only used to judge the ground: no forecast is fetched or shown. Open-Meteo is free and needs no key.
// It gets places rounded to about 5 miles, never the exact start. With no answer the app works as if it were dry and says nothing.
const MUD = 4, DRAIN = .6 ** (1 / 24); // mm of water still in the top of the ground that makes it muddy; what is left after an hour of draining (40% goes in a day)
let rain = LS.get('rain', {}), rainJob = null, rainNo = 0; // cell -> { t: when asked, w: mm still held, d: the start of the last hour of a rainy day }
const rainCell = (la, lo) => (Math.round(la * 10) / 10).toFixed(1) + ',' + (Math.round(lo * 10) / 10).toFixed(1), rainOld = k => !(rain[k] && Date.now() - rain[k].t < 36e5);
// Hours of rain and drying up to now: the ground takes the rain in, drains, and dries as fast as the sun and wind allow, so mud lasts longer in winter.
function soak(h, off, now = Date.now()) {
  let w = 0, last = 0; const day = new Map(); h.time.forEach((t, i) => { if (t * 1e3 > now) return; const p = h.precipitation[i] || 0; w = Math.max(0, Math.min(30, w + p) * DRAIN - (h.et0_fao_evapotranspiration[i] || 0)); const k = Math.floor((t - 1 + off) / 86400), s = (day.get(k) || 0) + p; day.set(k, s); if (s >= 2.5) last = Math.max(last, t); });
  // snow lying now, and ice: the ground was wet or snowy and it has been below freezing since
  const T = h.temperature_2m, D = h.snow_depth; let sn = 0, tn = null, lo = 99, p3 = 0;
  if (T || D) h.time.forEach((t, i) => { if (t * 1e3 > now) return; if (D?.[i] != null) sn = D[i] * 100; if (T?.[i] != null) { tn = T[i]; if (now - t * 1e3 < 36 * 36e5) lo = Math.min(lo, T[i]); } if (now - t * 1e3 < 72 * 36e5) p3 += h.precipitation[i] || 0; });
  return { w: Math.round(w * 10) / 10, d: last * 1e3, sn: Math.round(sn), ice: tn != null && tn < 2 && lo < -.5 && (p3 > 1 || sn > 0 || w >= MUD / 2) ? 1 : 0 };
}
// Snow or ice here, in a few words, or ''. Under an inch of snow is left alone.
function snowAt(la, lo) { const z = rain[rainCell(la, lo)]; if (!z || Date.now() - z.t > 216e5) return ''; return z.sn >= 3 ? `Snow on the ground, about ${Math.max(1, Math.round(z.sn / 2.54))} in` : z.ice ? 'Icy patches likely: wet ground, below freezing' : ''; }
async function rainAsk(pts) { // fills in the cells that are missing or over an hour old
  const need = [...new Set(pts.map(p => rainCell(...p)))].filter(rainOld).slice(0, 100); if (!need.length || !navigator.onLine || Date.now() < rainNo) return false; const c = need.map(k => k.split(','));
  try {
    const stop = new AbortController(), tm = setTimeout(() => stop.abort(), 8000), r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.map(z => z[0])}&longitude=${c.map(z => z[1])}&hourly=precipitation,et0_fao_evapotranspiration,snow_depth,temperature_2m&past_days=7&forecast_days=1&timezone=auto&timeformat=unixtime`, { signal: stop.signal }).finally(() => clearTimeout(tm)); if (!r.ok) throw 0;
    const L = [await r.json()].flat(); L.forEach((j, i) => { rain[need[i]] = { t: Date.now(), ...soak(j.hourly, j.utc_offset_seconds || 0) }; }); for (const [k, z] of Object.entries(rain)) if (Date.now() - z.t > 864e5) delete rain[k]; LS.set('rain', rain); return true;
  } catch { rainNo = Date.now() + 6e5; return false; }
}
// One question at a time. A search waits for it, but never more than 2.5 seconds.
const rainGet = pts => rainJob = (rainJob || Promise.resolve()).then(() => rainAsk(pts)), rainSoon = pts => Promise.race([rainGet(pts), new Promise(ok => setTimeout(ok, 2500))]);
// Is the ground wet here? What to say about it, or ''.
function wetAt(la, lo) {
  const z = rain[rainCell(la, lo)]; if (!z || Date.now() - z.t > 216e5 || z.w < MUD) return ''; const n = z.d ? Math.round((new Date().setHours(0, 0, 0, 0) - new Date(z.d - 1).setHours(0, 0, 0, 0)) / 864e5) : 9;
  return n < 1 ? 'rained today' : n === 1 ? 'rained yesterday' : n < 7 ? 'rained ' + new Date(z.d - 1).toLocaleDateString('en-US', { weekday: 'long' }) : 'wet week';
}
const wetHere = () => S.start ? wetAt(...ll(...S.start)) : '';
// A route is judged by the rain at its own middle, which can be a drive away from the start you typed. If nobody asked about that place yet, ask and redraw.
const routeMid = r => ll(...at(r, (r.cum ||= cumul(r.P)).at(-1) / 2)), wetOf = r => { const p = routeMid(r); if (rainOld(rainCell(...p))) rainLate(p); return wetAt(...p); };
let lateP = [], lateT = 0;
function rainLate(p) { lateP.push(p); lateT ||= setTimeout(async () => { const L = lateP; lateP = []; const ok = await rainGet(L); lateT = 0; if (ok && !busy && !pop && (screen === 'detail' || screen === 'results')) { const y = $('#sheet').scrollTop; render(); $('#sheet').scrollTop = y; } }, 50); }

// ---- what you said about a trail. Kept on this phone. It comes from rated runs (saved.runs) and from trail pages (saved.tfb), and holds for the whole trail.
// { up: -1 bad, 0 OK, 1 great; say: rows the runner set; was: what the app thought; why: small things tapped; off: small things the app guessed that weren't so }
const ROWS = {
  surf: ['Surface', [['paved', 'Paved'], ['gravel', 'Gravel'], ['dirt', 'Dirt'], ['grass', 'Grass']]], // any number of these
  wet: ['Ground', [['dry', 'Dry'], ['damp', 'Damp'], ['muddy', 'Muddy']]],
  foot: ['Footing', [['smooth', 'Smooth'], ['uneven', 'Uneven'], ['rough', 'Rough']]],
  hill: ['Hills', [['flat', 'Flat'], ['rolling', 'Rolling'], ['hilly', 'Hilly'], ['steep', 'Steep']]],
  cars: ['Cars', [['none', 'None'], ['few', 'A few'], ['close', 'Too close']]],
  ppl: ['People', [['quiet', 'Quiet'], ['some', 'Some'], ['crowded', 'Crowded']]]
};
const SMALL = [['rock', 'Rocks or roots'], ['slip', 'Slippery'], ['loose', 'Loose gravel'], ['narrow', 'Narrow'], ['stops', 'Many stops'], ['lost', 'Hard to follow'], ['dogs', 'Loose dogs'], ['dark', 'Too dark'], ['unsafe', 'Felt unsafe'], ['closed', 'Closed or blocked'], ['nolot', 'Bad parking'], ['dull', 'Boring'], ['dist', 'Distance was off']], NICE = [['pretty', 'Beautiful'], ['shade', 'Shady'], ['soft', 'Soft underfoot'], ['fast', 'Good for speed'], ['lot', 'Easy parking'], ['safe', 'Felt safe'], ['lit', 'Well lit']];
const BADROW = { foot: ['rough'], hill: ['hilly', 'steep'], cars: ['close'], ppl: ['crowded'], surf: ['grass'] }, ROWSAY = { cars: { none: 'no cars', few: 'a few cars', close: 'cars too close' }, ppl: { some: 'some people' }, foot: { smooth: 'smooth footing', rough: 'rough footing' }, wet: { dry: 'dry ground' } };
const LIKED2 = (up, n, all) => n ? [`${n > 1 && !all ? 'Most of ' : ''}${n} runner${n > 1 ? 's' : ''} ${up > 0 ? 'liked this' : up < 0 ? 'didn’t like this' : 'said OK'}`, up > 0 ? 'ok' : up < 0 ? 'bad' : 'dim'] : up > 0 ? [LIKED, 'ok'] : up < 0 ? [NOPE, 'bad'] : ['You said OK', 'dim'];
const WHYNAME = Object.fromEntries([...SMALL, ...NICE]);
const allOf = z => ({ ...(z.was || {}), ...(z.say || {}) }), whyOf = z => [...new Set([...(z.why || []), ...(z.was?.why || []).filter(k => !z.off?.includes(k))])];
// What was said, in words: what the runner set or changed, and mud either way.
function whySay(z) { const a = Object.entries(z.say || {}).flatMap(([k, v]) => [v].flat().map(q => ROWSAY[k]?.[q] || q)), all = allOf(z); if (z.up < 0 && all.wet === 'muddy' && !z.say?.wet) a.unshift('muddy'); const w = [...a, ...(z.why || []).map(k => WHYNAME[k]?.toLowerCase())].filter(Boolean).join(', '); return w && cap(w); }
const tKey = n => siteKey(n || '').trim(), tNear = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos(a[0] * Math.PI / 180)) * 111.1;
let saidV = '', saidL = [], tfbV = 0;
function said() { if (!FEEDBACK) return []; // newest first: { up, why, t, ks: names it holds for, at: [lat, lon] }
  const v = runsV + '|' + tfbV; if (saidV !== v) { saidV = v; saidL = [...runsAll().filter(([, q]) => q.ks?.length && q.pts?.length).map(([, q]) => ({ ...q, at: q.pts[0] })), ...Object.values(saved.tfb || {})].sort((a, b) => b.t - a.t); } return saidL;
}
// A name like "Blue Trail" is used in many parks, so it only counts close by.
const saidOf = (names, at) => { const K = names.filter(Boolean).map(tKey); return said().find(z => z.ks.some(k => K.includes(k) && nearBy(k, z.at, at))) || crowd(K, at); }, nearBy = (k, a, b) => tNear(a, b) < (COLOR1.test(k) ? 3 : 30), COLOR1 = /^(red|blue|yellow|white|green|orange|purple|pink|black|brown|loop|main|nature|river|lake|connector)( (trail|path|loop))?$/;
// How far an opinion moves a trail: 0 is no change, and .5 is about 27 match points. Mud and slipping count only while the ground is wet.
// One marked bad only for mud is left alone on a dry day; one marked bad for no clear reason just ranks lower.
function saidCost(z, wet) { return z?.crowd ? cost1(z, wet) * (z.crowd > 1 ? .8 : .5) : cost1(z, wet); } // one stranger's word counts half
function cost1(z, wet) {
  if (!z || !z.up) return 0; if (z.up > 0) return -.05; const y = z.say || {}, hard = Object.entries(BADROW).filter(([k, L]) => [y[k]].flat().some(v => L.includes(v))).length + (z.why || []).filter(k => k !== 'slip' && !NICE.some(n => n[0] === k)).length, mud = saidMud(z) === 1;
  const dry = z.why?.some(k => k === 'closed' || k === 'unsafe') ? .5 : hard ? Math.min(.4, .2 + .06 * hard) : y.wet === 'muddy' || z.why?.includes('slip') ? 0 : .25; return Math.max(dry, wet && mud ? .45 : 0);
}
const mudOnly = z => z.up < 0 && saidMud(z) === 1 && !saidCost(z, '');
const saidMud = z => { if (!z) return null; const a = allOf(z); return a.wet === 'muddy' || whyOf(z).includes('slip') ? 1 : z.say?.wet === 'dry' && z.was?.wet !== 'dry' && z.was?.wet ? 0 : null; }; // 1 it gets muddy, 0 it stayed dry when mud was expected, null no word
// The trail as the runner found it: a corrected surface, footing or hills replaces what the map says.
let seenV = '', seenM = new WeakMap();
function seen(t) {
  if (!said().length && !crowdN) return t; const v = saidV + '|' + crowdV; if (seenV !== v) { seenV = v; seenM = new WeakMap(); } let o = seenM.get(t); if (o) return o; o = t; const z = trailSaid(t), y = z?.crowd === 1 ? null : z?.say;
  if (y && (y.surf?.length || y.foot || y.hill)) o = { ...t, ...(y.surf?.length ? { s: y.surf.map(k => k === 'gravel' ? 'packed gravel' : k), q: 0, u: 0 } : {}), ...(y.foot ? { hard: { smooth: 0, uneven: .25, rough: .6 }[y.foot] } : {}), ...(y.hill ? { ft: { flat: 15, rolling: 45, hilly: 110, steep: 210 }[y.hill] } : {}) }; seenM.set(t, o); return o;
}
const saidLine = z => { if (!z || z.crowd) return ''; // what other runners said has its own line, crowdLine
  const [t, c] = LIKED2(z.up, z.crowd, z.all), w = whySay(z); return `<p class="ranl${z.crowd ? ' crw' : ''}"><span class="${c}">${z.up ? thumb(z.up, 18) : ''} ${t}${z.crowd ? '' : ', ' + runDay(z.t)}</span>${w ? `<span class="dim">${w}</span>` : ''}</p>`; };

// ---- trails in the list. How much of it turns to mud: grass, dirt, and anything the map doesn't describe.
const trailSaid = t => saidOf([t.n, t.osm, t.within], [t.la, t.lo]), trailWet = t => wetAt(t.la, t.lo);
function softOf(t) { t = seen(t); const m = saidMud(trailSaid(t)); if (m != null) return m; if (OFTENWET.test(t.n)) return 1; const s = t.s || [], firm = k => k === 'paved' || k === 'packed gravel'; return !s.length ? 1 : firm(s[0]) ? s.length > 1 && !firm(s[1]) ? .3 : 0 : s.length > 1 && firm(s[1]) ? .7 : 1; }
const OFTENWET = /croton aqueduct/i; // packed dirt that counts as good footing when it's dry
const trailMud = t => { const w = trailWet(t), s = w && softOf(t); return s ? { all: s > .5, say: `${s > .5 ? 'Likely muddy' : 'Muddy in places'}, ${w}` } : null; };
const mudChip = t => { const m = trailMud(t), sn = snowAt(t.la, t.lo); return (sn ? `<span class="mud">${esc(sn)}</span>` : '') + (m ? `<span class="mud">${DROP}${m.say}</span>` : ''); };
const DROP = '<svg class="bi drop" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/></svg>';
const wetHead = L => { const w = [...new Set(L.map(trailWet))]; return `Likely muddy today${w.length === 1 ? ', ' + w[0] : ''}`; };
const saidShort = z => { if (!z) return ''; const [t, c] = LIKED2(z.up, z.crowd, z.all), w = whySay(z).toLowerCase(); return `<span class="tf ${c}">${t}${w ? ': ' + w : ''}</span>`; };
// ---- routes
// The named paths that make up much of a route, with the share of it they cover. Many good paths ("Poet's Walk") aren't counted as trails by the engine, so this goes by name.
function pathsOf(r) {
  if (r.pathE === r.E) return r.paths; r.pathE = r.E; const E = G.edges, by = new Map(); let T = 0; for (const e of r.E) { T += E.l[e]; const n = E.k[e] === 0 && G.names[E.n[e]]; if (n) by.set(n, (by.get(n) || 0) + E.l[e]); }
  const L = [...by].filter(z => z[1] > .25 * T).sort((a, b) => b[1] - a[1]); if (r.trail > .3 && r.trailName && !by.has(r.trailName)) L.push([r.trailName, r.trail * T]); return r.paths = { names: L.map(z => z[0]), share: Math.min(1, L.reduce((a, z) => a + z[1], 0) / (T || 1)) };
}
const routeNames = r => [...pathsOf(r).names, r.trailOf].filter(Boolean);
const routeSaid = r => G && (said().length || crowdN) ? saidOf(routeNames(r), ll(...r.P[Math.floor(r.P.length / 2)])) : null;
function routeMud(r) { // metres of the route that are likely muddy
  if (!wetOf(r)) return 0; const T = r.cum.at(-1), share = pathsOf(r).share, m = saidMud(routeSaid(r)), soft = und(r, 3) + und(r, 6); return m === 1 || OFTENWET.test(r.trailName || '') ? Math.max(soft, share * T) : m === 0 ? Math.max(0, soft - share * T) : soft;
}
const snowOf = r => { wetOf(r); return snowAt(...routeMid(r)); }, snowDeep = r => /^Snow/.test(snowOf(r));
// Streets get ploughed and paths mostly don't, so snow counts against a route by how much of it is path or trail.
const snowSay = r => { const t = snowOf(r); return !t ? '' : snowDeep(r) ? `${t}${r.trail > .15 ? '. Paths and trails are probably not cleared' : ''}` : t; }, snowCost = r => snowDeep(r) ? .1 + .5 * (r.trail || 0) : snowOf(r) ? .12 : 0;
const mudSay = r => { const T = r.cum.at(-1), l = routeMud(r); return l < Math.max(150, .08 * T) ? '' : `Likely muddy${l / T > .7 ? '' : ` for ${mi(l)}`}, ${wetOf(r)}`; };
// The engine already steers off soft ground in the wet. This adds what only the app knows: your word on a trail, and trails that count as firm but aren't.
function groundCost(r) { const z = routeSaid(r), w = wetOf(r), c = saidCost(z, w), hid = w && OFTENWET.test(r.trailName || '') && saidMud(z) !== 0 ? .35 * r.trail : 0; return (c > 0 ? c * Math.min(1, pathsOf(r).share * 1.3) : c) + (c > .4 ? 0 : hid) + snowCost(r) + (routeAvoided(r) ? .8 : 0); }

// ---- what the app thinks a trail or route is like, to fill the sheet in before the runner sees it. Rows it can't judge stay empty.
const guessWet = (w, soft, p) => w ? soft > .5 ? 'muddy' : soft ? 'damp' : 'dry' : rain[rainCell(...p)] ? 'dry' : '';
function trailGuess(t) {
  const s = t.s || [], w = trailWet(t), grass = s[0] === 'grass', wet = guessWet(w, softOf(t), [t.la, t.lo]);
  return tidyRows({ surf: s.map(k => k === 'packed gravel' ? 'gravel' : k).filter(k => k !== 'unpaved'), wet, foot: t.hard > .5 ? 'rough' : t.hard > .1 || grass ? 'uneven' : s.length && s[0] !== 'unpaved' ? 'smooth' : '', hill: hilly(t), cars: 'none', why: [t.hard > .1 && 'rock', wet === 'muddy' && (grass || t.ft >= 60) && 'slip'].filter(Boolean) });
}
function routeGuess(r) {
  const T = r.cum.at(-1), K = pathsOf(r).names.map(tKey), at0 = ll(...r.P[0]), q = SITES.find(z => z.s && K.some(k => k === z.k || trailKey(r.trailOf || '') === trailKey(z.n || '')) && Math.hypot(z.at[0] - at0[0], z.at[1] - at0[1]) < .25), sh = [['paved', und(r, 0) + und(r, 1) + und(r, 4) + und(r, 5)], ['gravel', und(r, 2)], ['dirt', und(r, 3)]].filter(z => z[1] > .15 * T).sort((a, b) => b[1] - a[1]).map(z => z[0]);
  const surf = q ? q.s.map(k => k === 'packed gravel' ? 'gravel' : k) : sh, up = r.climb / r.miles, l = routeMud(r) / T, wet = guessWet(wetOf(r), l, routeMid(r)), street = 1 - r.off, soft = und(r, 3) > .4 * T;
  return tidyRows({ surf, wet, foot: soft ? 'uneven' : und(r, 6) > .3 * T ? '' : 'smooth', hill: hilly({ ft: up }), cars: street < .05 ? 'none' : und(r, 4) > .15 * T || r.busy > .3 ? 'close' : 'few', ppl: crowdLen(r) > .2 * T ? 'some' : '', why: [wet === 'muddy' && up >= 60 && 'slip', (r.lights + r.crossings) / r.miles > 3 && 'stops'].filter(Boolean) });
}
const tidyRows = g => Object.fromEntries(Object.entries(g).filter(([, v]) => v?.length));

// ---- one sheet for "How was it?": the app's guesses are outlined, so only what's wrong needs a tap. Every tap is saved at once.
// fb: { name, up, say, was, why, off, set(x), spot() opens the map to mark a stretch, gone() }
// Short sheet: Bad, OK or Great, then a few chips that fit the answer and the place. The full sheet is behind "More detail".
// A chip is a small thing (why) or one value of a row (k, v); on: shown only where it can apply.
const GOODQ = [{ t: 'Beautiful', why: 'pretty' }, { t: 'Dry and firm', k: 'wet', v: 'dry', on: 'soft' }, { t: 'Quiet', k: 'ppl', v: 'quiet' }, { t: 'No cars', k: 'cars', v: 'none' }, { t: 'Felt safe', why: 'safe' }, { t: 'Smooth footing', k: 'foot', v: 'smooth' }, { t: 'Shady', why: 'shade' }, { t: 'Well lit', why: 'lit' }, { t: 'Good for speed', why: 'fast' }, { t: 'Soft underfoot', why: 'soft', on: 'soft' }, { t: 'Easy parking', why: 'lot', on: 'lot' }];
const BADQ = [{ t: 'Muddy', k: 'wet', v: 'muddy', on: 'soft' }, { t: 'Slippery', why: 'slip' }, { t: 'Rocks or roots', why: 'rock', on: 'soft' }, { t: 'Cars too close', k: 'cars', v: 'close', on: 'street' }, { t: 'Felt unsafe', why: 'unsafe' }, { t: 'Many stops', why: 'stops', on: 'street' }, { t: 'Crowded', k: 'ppl', v: 'crowded' }, { t: 'Hard to follow', why: 'lost' }, { t: 'Distance was off', why: 'dist' }, { t: 'Too dark', why: 'dark' }, { t: 'Closed or blocked', why: 'closed' }, { t: 'Bad parking', why: 'nolot', on: 'lot' }, { t: 'Boring', why: 'dull' }];
const quick = up => up == null ? [] : (up > 0 ? GOODQ : BADQ).filter(c => !c.on || fb[c.on]).slice(0, 8), qOn = c => c.why ? fb.why.includes(c.why) : fb.say[c.k] === c.v;
let fb = null; const fbOpen = f => { const w = f.was || {}; fb = { up: null, say: {}, was: {}, why: [], off: [], soft: !w.surf || w.surf.some(k => k !== 'paved'), street: w.cars !== 'none', ...f }; if (fb.up != null) fb.t0 = Date.now(); askEl.scrollTop = 0; fbShow(); };
const segRow = (k, n, L, on, mine) => `<div class="fr" role="group" aria-label="${n}"><span>${n}</span><div class="seg">${L.map(([v, t]) => `<button data-fk="${k}" data-fv="${v}" aria-pressed="${on.includes(v)}"${on.includes(v) && !mine ? ' class="gs"' : ''}>${t}</button>`).join('')}</div></div>`;
const UPS = [[-1, 'Bad'], [0, 'OK'], [1, 'Great']];
function fbShow() {
  askEl.hidden = !fb; if (!fb) return askShow(); const y = askEl.scrollTop, any = Object.keys(fb.was).length, chip = ([k, t]) => { const g = fb.was.why?.includes(k) && !fb.off.includes(k), m = fb.why.includes(k); return `<button data-why="${k}" aria-pressed="${g || m}"${g && !m ? ' class="gs"' : ''}>${t}</button>`; };
  const shn = SHARE && fb.share ? '<p class="dim shn">Shared with other runners, without your name.</p>' : '';
  if (fb.full) askEl.innerHTML = `<b>How was ${esc(fb.name)}?</b>${segRow('up', 'Overall', UPS, [fb.up], 1)}
  ${any ? '<p class="gkey"><i></i>Outlined is the app’s guess. Filled is your answer. Tap only what’s wrong.</p>' : ''}${Object.entries(ROWS).map(([k, [n, L]]) => segRow(k, n, L, [fb.say[k] ?? fb.was[k] ?? []].flat(), fb.say[k] != null)).join('')}
  <p class="whyh">Problems</p><div class="chips whyc" role="group" aria-label="Problems">${SMALL.map(chip).join('')}</div><p class="whyh">Good things</p><div class="chips whyc" role="group" aria-label="Good things">${NICE.map(chip).join('')}</div>
  ${shn}<div class="row fbend">${fb.spot && fb.up < 0 ? '<button class="alt" data-fu="spot">Mark a spot</button>' : ''}<button class="go" data-fu="done">Done</button></div>`;
  else {
    const qc = c => `<button ${c.why ? `data-why="${c.why}"` : `data-fk="${c.k}" data-fv="${c.v}"`} aria-pressed="${qOn(c)}">${c.t}</button>`, box = L => `<div class="chips whyc fbq${Date.now() - fb.t0 < 80 ? ' fbnew' : ''}" role="group" aria-label="Why"${fb.h ? ` style="min-height:${fb.h}px"` : ''}>${L.map(qc).join('')}</div>`, picked = fb.up != null;
    askEl.innerHTML = `<b>How was ${esc(fb.name)}?</b><div class="row two fb3" role="group" aria-label="Overall">${UPS.map(([u, t]) => `<button class="alt" data-fk="up" data-fv="${u}" aria-pressed="${fb.up === u}">${t}</button>`).join('')}</div>
    ${picked ? `<p class="whyh">${fb.up > 0 ? 'What made it great?' : fb.up < 0 ? 'What was wrong?' : 'Anything off?'} You can skip this.</p>${box(quick(fb.up))}${fb.spot ? `<button class="txt fbsp" data-fu="spot"${fb.up < 0 ? '' : ' style="visibility:hidden" tabindex="-1" aria-hidden="true"'}>Mark the bad stretch on the map</button>` : ''}${shn}` : ''}
    <div class="row fbend"><button class="alt" data-fu="${picked ? 'more' : 'x'}">${picked ? 'More detail' : 'Not now'}</button><button class="go" data-fu="done"${picked ? '' : ' disabled'}>Done</button></div>`;
    if (picked && !fb.h) { const q = askEl.querySelector('.fbq'), now = q.innerHTML; fb.h = Math.max(...[-1, 0, 1].map(u => { q.innerHTML = quick(u).map(qc).join(''); return q.offsetHeight; })); q.innerHTML = now; q.style.minHeight = fb.h + 'px'; } // Bad, OK and Great take the same room, so nothing moves when the answer changes
  }
  askEl.scrollTop = y;
}
function fbTap(d) {
  if (d.fu === 'x') { fb = null; return fbShow(); } if (d.fu === 'spot') { const f = fb.spot; fb = null; fbShow(); return f(); }
  if (d.fu === 'done') { const f = fb; fb = null; fbShow(); f.gone?.(); return tip(fbNote(f)); }
  if (d.fu === 'more') { fb.full = 1; askEl.scrollTop = 0; return fbShow(); }
  if (d.fk !== 'up' && Date.now() - fb.t0 < 400) return; // the sheet has just grown: a second tap meant for Bad, OK or Great must not land on a chip
  if (d.why) { const k = d.why, g = fb.was.why?.includes(k), m = fb.why.includes(k); if (m) { fb.why = fb.why.filter(z => z !== k); if (g && fb.full) fb.off = [...new Set([...fb.off, k])]; } else if (g && fb.full) fb.off = whyFlip(fb.off, k); else { fb.why = [...fb.why, k]; fb.off = fb.off.filter(z => z !== k); } }
  else if (d.fk === 'up') {
    const was = fb.up, up = +d.fv; if (was == null) fb.t0 = Date.now();
    if (was != null && !fb.full && (was > 0) !== (up > 0)) { const keep = quick(up); for (const c of quick(was)) if (qOn(c) && !keep.includes(c)) { if (c.why) fb.why = fb.why.filter(z => z !== c.why); else { fb.say = { ...fb.say }; delete fb.say[c.k]; } } } // praise doesn't ride along with Bad
    fb.up = up;
  }
  else if (d.fk === 'surf') { fb.say = { ...fb.say, surf: whyFlip(fb.say.surf ?? fb.was.surf ?? [], d.fv) }; if (!fb.say.surf.length) delete fb.say.surf; }
  else if (d.fk) { const say = { ...fb.say }; if (say[d.fk] === d.fv) delete say[d.fk]; else say[d.fk] = d.fv; fb.say = say; }
  fb.touched = 1; fb.set({ up: fb.up ?? 0, say: fb.say, was: fb.was, why: fb.why, off: fb.off }); fbShow();
}
const whyFlip = (L = [], k) => L.includes(k) ? L.filter(z => z !== k) : [...L, k];
const fbNote = f => `Thanks, got it. This helps the app pick better runs${SHARE && f.share ? ' for everyone' : ''}.`;
// What a verdict on a whole trail needs to be kept: its names and where it is.
const trailRec = t => ({ id: tKey(t.within ? t.within + ' ' + t.n : t.n).replace(/[^\w]+/g, '-'), n: t.n, ks: [...new Set([t.n, t.osm, ...(t.subs || []).map(q => q.n)].filter(Boolean).map(tKey))], at: [t.la, t.lo], run: t.more?.run ? t.more.run.run / MI : t.mi });
function fbTrail({ id, n, ks, at }, up, was, day = Date.now()) { // from a trail's own page, or when the app asks after a run; no route needed
  const q = saved.tfb?.[id], set = x => { store.put('tfb', id, { n, ks, at, t: day, ...x }); tfbV++; }; if (up != null) set({ up, say: {}, was, why: [], off: [] });
  fbOpen({ name: n, share: 1, lot: 1, was, ...(up != null ? { up, touched: 1 } : q ? { up: q.up, say: q.say, was: q.was, why: q.why, off: q.off } : {}), set, gone: () => { shareIt(saved.tfb[id]); render(); draw(); } });
}
function fbRoute(r) { const q = runNow(r), old = q && Date.now() - q.t < 1728e5 ? q : null; fbOpen({ name: r.name || label(r, sel), share: runNames(r).length, lot: !!r.spot, was: routeGuess(r), ...(old ? { up: old.up, say: old.say || {}, was: old.was || {}, why: old.why || [], off: old.off || [] } : {}), set: x => rate1(r, x), spot: () => { shareIt(runNow(r)); sec = 'ran'; render(); draw(); }, gone: () => { shareIt(runNow(r)); render(); draw(); } }); }
view.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return; if (d.w === 'tran' && tIt) return fbTrail(trailRec(tIt), null, trailGuess(tIt)); if (d.w === 'rran' && R()) return fbRoute(R());
  if (d.tfx) { const q = saved.tfb[d.tfx]; store.del('tfb', d.tfx); tfbV++; shareIt(q, 1); render(); tip('Deleted.', 'Undo', () => { store.put('tfb', d.tfx, q); tfbV++; shareIt(q); render(); tip(''); }); }
});
const tfbList = () => { const L = Object.entries(FEEDBACK && saved.tfb || {}).sort((a, b) => b[1].t - a[1].t); return L.length ? det('tfb', `Trails you rated (${L.length})`, `<ul class="list">${L.map(([id, q]) => `<li><span class="${LIKED2(q.up)[1]}">${q.up ? thumb(q.up, 18) : ''}</span> <b>${esc(q.n)}</b>, ${runDay(q.t)}${whySay(q) ? '<br>' + whySay(q) : ''}<br><button class="txt" data-tfx="${esc(id)}">Delete</button></li>`).join('')}</ul>`) : ''; };

// ---- "Avoid this" on a trail. The one piece of the runner's own word that is kept: a trail marked here goes to the end of the Trails list
// and routes that use it rank lower and say so. Kept on this phone. A stretch of a route is avoided from the map (tap the line, Avoid this).
let tAvoid = LS.get('tavoid', {});
const tAvoidKey = t => tKey(t.osm || t.n || ''), tAvoided = t => !!tAvoid[tAvoidKey(t)], routeAvoided = r => typeof G !== 'undefined' && G && r?.E ? routeNames(r).find(n => tAvoid[tKey(n)]) || '' : '';
view.addEventListener('click', e => {
  if (e.target.closest('button')?.dataset.w !== 'tavoid' || !tIt) return; const k = tAvoidKey(tIt), on = !tAvoid[k]; if (on) tAvoid[k] = Date.now(); else delete tAvoid[k]; LS.set('tavoid', tAvoid); render();
  tip(on ? 'Avoiding this trail. It goes last in Trails, and routes on it rank lower.' : 'No longer avoiding this trail.', 'Undo', () => { if (on) delete tAvoid[k]; else tAvoid[k] = Date.now(); LS.set('tavoid', tAvoid); tip(''); render(); });
});
