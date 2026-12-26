// ---- website only: the ground under a trail today. Recent rain, and what you said about a trail after running it.
// Rain is only used to judge the ground: no forecast is fetched or shown. Open-Meteo is free and needs no key.
// It gets a place rounded to about 10 miles, never the exact start. With no answer the app works as if it were dry and says nothing.
const MUD = 4, DRAIN = .6 ** (1 / 24); // mm of water still in the top of the ground that makes it muddy; what is left after an hour of draining (40% goes in a day)
let rain = LS.get('rain', {}), rainJob = null, rainNo = 0; // cell -> { t: when asked, w: mm still held, d: the start of the last hour of a rainy day }
const rainCell = (la, lo) => (Math.round(la * 5) / 5).toFixed(1) + ',' + (Math.round(lo * 5) / 5).toFixed(1), rainOld = k => !(rain[k] && Date.now() - rain[k].t < 72e5);
// Hours of rain and drying up to now: the ground takes the rain in, drains, and dries as fast as the sun and wind allow, so mud lasts longer in winter.
function soak(h, off, now = Date.now()) {
  let w = 0, last = 0; const day = new Map(); h.time.forEach((t, i) => { if (t * 1e3 > now) return; const p = h.precipitation[i] || 0; w = Math.max(0, Math.min(30, w + p) * DRAIN - (h.et0_fao_evapotranspiration[i] || 0)); const k = Math.floor((t - 1 + off) / 86400), s = (day.get(k) || 0) + p; day.set(k, s); if (s >= 2.5) last = Math.max(last, t); });
  return { w: Math.round(w * 10) / 10, d: last * 1e3 };
}
async function rainAsk(pts) { // fills in the cells that are missing or over two hours old
  const need = [...new Set(pts.map(p => rainCell(...p)))].filter(rainOld).slice(0, 24); if (!need.length || !navigator.onLine || Date.now() < rainNo) return false; const c = need.map(k => k.split(','));
  try {
    const stop = new AbortController(), tm = setTimeout(() => stop.abort(), 8000), r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.map(z => z[0])}&longitude=${c.map(z => z[1])}&hourly=precipitation,et0_fao_evapotranspiration&past_days=7&forecast_days=1&timezone=auto&timeformat=unixtime`, { signal: stop.signal }).finally(() => clearTimeout(tm)); if (!r.ok) throw 0;
    const L = [await r.json()].flat(); L.forEach((j, i) => { rain[need[i]] = { t: Date.now(), ...soak(j.hourly, j.utc_offset_seconds || 0) }; }); for (const [k, z] of Object.entries(rain)) if (Date.now() - z.t > 864e5) delete rain[k]; LS.set('rain', rain); return true;
  } catch { rainNo = Date.now() + 6e5; return false; }
}
// One question at a time. A search waits for it, but never more than 2.5 seconds.
const rainGet = pts => rainJob = (rainJob || Promise.resolve()).then(() => rainAsk(pts)), rainSoon = pts => Promise.race([rainGet(pts), new Promise(ok => setTimeout(ok, 2500))]);
// Is the ground wet here? What to say about it, or ''.
function wetAt(la, lo) {
  const z = rain[rainCell(la, lo)]; if (!z || Date.now() - z.t > 432e5 || z.w < MUD) return ''; const n = z.d ? Math.round((new Date().setHours(0, 0, 0, 0) - new Date(z.d - 1).setHours(0, 0, 0, 0)) / 864e5) : 9;
  return n < 1 ? 'rained today' : n === 1 ? 'rained yesterday' : n < 7 ? 'rained ' + new Date(z.d - 1).toLocaleDateString('en-US', { weekday: 'long' }) : 'wet week';
}
const wetHere = () => S.start ? wetAt(...ll(...S.start)) : '';

// ---- what you said about a trail. Kept on this phone. It comes from rated runs (saved.runs) and from trail pages (saved.tfb), and holds for the whole trail.
const WHYS = {
  1: [['Ground', [['firm', 'Good footing'], ['dry', 'Dry after rain'], ['soft', 'Soft underfoot'], ['smooth', 'Smooth']]], ['Hills', [['flat', 'Nice and flat'], ['climb', 'Good hills']]], ['Around you', [['nocars', 'No cars'], ['quiet', 'Not crowded'], ['pretty', 'Beautiful'], ['shade', 'Shady'], ['safe', 'Felt safe'], ['lit', 'Well lit']]], ['Getting around', [['flow', 'Few stops'], ['clear', 'Easy to follow'], ['lot', 'Easy parking'], ['fast', 'Good for speed']]]],
  [-1]: [['Ground', [['mud', 'Muddy'], ['slip', 'Slippery'], ['grass', 'Grass'], ['rock', 'Rocks or roots'], ['loose', 'Loose gravel'], ['uneven', 'Uneven']]], ['Hills', [['hilly', 'Too hilly'], ['steep', 'Too steep']]], ['Around you', [['cars', 'Cars too close'], ['crowd', 'Crowded'], ['dogs', 'Loose dogs'], ['unsafe', 'Felt unsafe'], ['dark', 'Too dark'], ['dull', 'Boring']]], ['Getting around', [['stops', 'Too many stops'], ['lost', 'Hard to follow'], ['closed', 'Closed or blocked'], ['nolot', 'Bad parking'], ['wrong', 'Not as described']]]]
};
const WETWHY = new Set(['mud', 'slip']), WHYNAME = Object.fromEntries([1, -1].flatMap(u => WHYS[u].flatMap(g => g[1]))), whySay = L => (L || []).map(k => WHYNAME[k]).filter(Boolean).map((s, i) => i ? s.toLowerCase() : s).join(', ');
const whyChips = (up, on = []) => WHYS[up].map(([n, L]) => `<p class="whyh" id="wh-${n.replace(/\W/g, '')}">${n}</p><div class="chips whyc" role="group" aria-labelledby="wh-${n.replace(/\W/g, '')}">${L.map(([k, t]) => `<button data-why="${k}" aria-pressed="${on.includes(k)}">${t}</button>`).join('')}</div>`).join('');
const whyFlip = (L = [], k) => L.includes(k) ? L.filter(z => z !== k) : [...L, k];
const tKey = n => siteKey(n || '').trim(), tNear = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos(a[0] * Math.PI / 180)) * 111.1;
let saidV = '', saidL = [], tfbV = 0;
function said() { // newest first: { up, why, t, ks: names it holds for, at: [lat, lon] }
  const v = runsV + '|' + tfbV; if (saidV !== v) { saidV = v; saidL = [...runsAll().filter(([, q]) => q.ks?.length && q.pts?.length).map(([, q]) => ({ up: q.up, why: q.why || [], t: q.t, ks: q.ks, at: q.pts[0] })), ...Object.values(saved.tfb || {})].sort((a, b) => b.t - a.t); } return saidL;
}
// A name like "Blue Trail" is used in many parks, so it only counts close by.
const saidOf = (names, at) => { const K = names.filter(Boolean).map(tKey); return said().find(z => z.ks.some(k => K.includes(k) && tNear(z.at, at) < (COLOR1.test(k) ? 3 : 30))) || null; }, COLOR1 = /^(red|blue|yellow|white|green|orange|purple|pink|black|brown|loop|main|nature|river|lake|connector)( (trail|path|loop))?$/;
// How far an opinion moves a trail: 0 is no change, and .5 is about 27 match points. Mud and slipping count only while the ground is wet.
function saidCost(z, wet) { if (!z) return 0; if (z.up > 0) return z.why?.length ? -.05 : 0; const L = z.why || [], hard = L.filter(k => !WETWHY.has(k)); return Math.max(hard.some(k => k === 'closed' || k === 'unsafe') ? .5 : hard.length ? Math.min(.4, .2 + .06 * hard.length) : 0, wet && L.some(k => WETWHY.has(k)) ? .45 : 0); }
const saidMud = z => z?.why?.some(k => WETWHY.has(k)) ? 1 : z?.why?.includes('dry') ? 0 : null; // 1 it gets muddy, 0 it doesn't, null no word
const saidLine = z => !z ? '' : `<p class="ranl"><span class="${z.up > 0 ? 'ok' : 'bad'}">${thumb(z.up, 18)} ${z.up > 0 ? LIKED : NOPE}, ${runDay(z.t)}</span>${z.why?.length ? `<span class="dim">${whySay(z.why)}</span>` : ''}</p>`;

// ---- trails in the list. How much of it turns to mud: grass, dirt, and anything the map doesn't describe.
const trailSaid = t => saidOf([t.n, t.osm, t.within], [t.la, t.lo]), trailWet = t => wetAt(t.la, t.lo);
function softOf(t) { const m = saidMud(trailSaid(t)); if (m != null) return m; if (OFTENWET.test(t.n)) return 1; const s = t.s || [], firm = k => k === 'paved' || k === 'packed gravel'; return !s.length ? 1 : firm(s[0]) ? s.length > 1 && !firm(s[1]) ? .3 : 0 : s.length > 1 && firm(s[1]) ? .7 : 1; }
const OFTENWET = /croton aqueduct/i; // packed dirt that counts as good footing when it's dry
const trailMud = t => { const w = trailWet(t), s = w && softOf(t); return s ? { all: s > .5, say: `${s > .5 ? 'Likely muddy' : 'Muddy in places'}, ${w}` } : null; };
const mudChip = t => { const m = trailMud(t); return m ? `<span class="mud">${DROP}${m.say}</span>` : ''; };
const DROP = '<svg class="bi drop" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/></svg>';
const wetHead = L => { const w = [...new Set(L.map(trailWet))]; return `Likely muddy today${w.length === 1 ? ', ' + w[0] : ''}`; };
const saidShort = z => z ? `<span class="tf ${z.up > 0 ? 'ok' : 'bad'}">${z.up > 0 ? LIKED : NOPE}${z.why?.length ? ': ' + whySay(z.why).toLowerCase() : ''}</span>` : '';
// ---- routes
// The named paths that make up much of a route, with the share of it they cover. Many good paths ("Poet's Walk") aren't counted as trails by the engine, so this goes by name.
function pathsOf(r) {
  if (r.pathE === r.E) return r.paths; r.pathE = r.E; const E = G.edges, by = new Map(); let T = 0; for (const e of r.E) { T += E.l[e]; const n = E.k[e] === 0 && G.names[E.n[e]]; if (n) by.set(n, (by.get(n) || 0) + E.l[e]); }
  const L = [...by].filter(z => z[1] > .25 * T).sort((a, b) => b[1] - a[1]); if (r.trail > .3 && r.trailName && !by.has(r.trailName)) L.push([r.trailName, r.trail * T]); return r.paths = { names: L.map(z => z[0]), share: Math.min(1, L.reduce((a, z) => a + z[1], 0) / (T || 1)) };
}
const routeNames = r => [...pathsOf(r).names, r.trailOf].filter(Boolean);
const routeSaid = r => G && said().length ? saidOf(routeNames(r), ll(...r.P[Math.floor(r.P.length / 2)])) : null;
function routeMud(r) { // metres of the route that are likely muddy
  if (!wetHere()) return 0; const T = r.cum.at(-1), share = pathsOf(r).share, m = saidMud(routeSaid(r)), soft = und(r, 3) + und(r, 6); return m === 1 || OFTENWET.test(r.trailName || '') ? Math.max(soft, share * T) : m === 0 ? Math.max(0, soft - share * T) : soft;
}
const mudSay = r => { const T = r.cum.at(-1), l = routeMud(r); return l < Math.max(150, .08 * T) ? '' : `Likely muddy${l / T > .7 ? '' : ` for ${mi(l)}`}, ${wetHere()}`; };
// The engine already steers off soft ground in the wet. This adds what only the app knows: your word on a trail, and trails that count as firm but aren't.
function groundCost(r) { const z = routeSaid(r), w = wetHere(), c = saidCost(z, w), hid = w && OFTENWET.test(r.trailName || '') && saidMud(z) !== 0 ? .35 * r.trail : 0; return (c > 0 ? c * Math.min(1, pathsOf(r).share * 1.3) : c) + (c > .4 ? 0 : hid); }

// ---- one sheet for "How was it?": two taps are enough, and every tap is saved at once
// fb: { name, up, why, set(x), spot() opens the map to mark a stretch, gone() }
let fb = null;
function fbShow() {
  askEl.hidden = !fb; if (!fb) return askShow(); const y = askEl.scrollTop;
  askEl.innerHTML = `<b>How was ${esc(fb.name)}?</b><div class="row two">${[[1, 'Liked it'], [-1, 'Didn’t like it']].map(([u, t]) => `<button class="alt" data-fu="${u}" aria-pressed="${fb.up === u}">${thumb(u)} ${t}</button>`).join('')}</div>${fb.up ? `<p class="dim whyt">${fb.up > 0 ? 'What was good?' : 'What was wrong?'} Tap any that fit.</p>${whyChips(fb.up, fb.why)}<div class="row fbend">${fb.spot && fb.up < 0 ? '<button class="alt" data-fu="spot">Mark a spot</button>' : ''}<button class="go" data-fu="done">Done</button></div>` : '<button class="txt" data-fu="x">Not now</button>'}`; askEl.scrollTop = y;
}
function fbTap(d) {
  if (d.why) { fb.why = whyFlip(fb.why, d.why); fb.set({ up: fb.up, why: fb.why }); return fbShow(); }
  if (d.fu === 'x') { fb = null; return fbShow(); } if (d.fu === 'spot') { const f = fb.spot; fb = null; fbShow(); return f(); }
  if (d.fu === 'done') { const f = fb; fb = null; fbShow(); f.gone?.(); return tip(fbNote(f)); }
  const u = +d.fu; if (u !== fb.up) { fb.up = u; fb.why = []; fb.set({ up: u, why: [] }); } fbShow();
}
const fbNote = f => f.up > 0 ? 'Saved. It will rank a little higher.' : f.why.length && f.why.every(k => WETWHY.has(k)) ? 'Saved. It ranks lower whenever the ground is wet.' : f.why.length ? f.why.some(k => WETWHY.has(k)) ? 'Saved. It ranks lower, and lower still when it’s wet.' : 'Saved. It will rank lower from now on.' : 'Saved.';
function fbTrail(t) { // from a trail's own page, with no route needed
  const ks = [...new Set([t.n, t.osm, ...(t.subs || []).map(q => q.n)].filter(Boolean).map(tKey))], id = tKey(t.within ? t.within + ' ' + t.n : t.n).replace(/[^\w]+/g, '-'), q = saved.tfb?.[id];
  fb = { name: t.n, up: q?.up || 0, why: q?.why || [], set: x => { store.put('tfb', id, { n: t.n, ks, at: [t.la, t.lo], t: Date.now(), ...x }); tfbV++; }, gone: () => { render(); draw(); } }; fbShow();
}
view.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return; if (d.w === 'tran' && tIt) return fbTrail(tIt);
  if (d.tfx) { const q = saved.tfb[d.tfx]; store.del('tfb', d.tfx); tfbV++; render(); tip('Deleted.', 'Undo', () => { store.put('tfb', d.tfx, q); tfbV++; render(); tip(''); }); }
});
const tfbList = () => { const L = Object.entries(saved.tfb || {}).sort((a, b) => b[1].t - a[1].t); return L.length ? det('tfb', `Trails you rated (${L.length})`, `<ul class="list">${L.map(([id, q]) => `<li><span class="${q.up > 0 ? 'ok' : 'bad'}">${thumb(q.up, 18)}</span> <b>${esc(q.n)}</b>, ${runDay(q.t)}${q.why?.length ? '<br>' + whySay(q.why) : ''}<br><button class="txt" data-tfx="${esc(id)}">Delete</button></li>`).join('')}</ul>`) : ''; };
