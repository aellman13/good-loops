// ---- website only: trails to drive to, anywhere. A light search finds long trails; the full map is fetched only for the one you pick.
const driveMin = km => { const road = km * 1.3 / 1.609; return Math.round(3 + 60 * road / Math.min(45, 26 + .7 * road)); }; // estimate, no traffic
const driveKm = min => { let k = 1; while (k < 35 && driveMin(k + 1) <= min) k++; return k; };
const kind = t => [t.s?.join(' and '), t.w ? `${t.w[0] === t.w[1] ? t.w[0] : t.w.join(' to ')} ft wide` : '', t.lit != null ? t.lit > .8 ? 'lit' : t.lit < .2 ? 'no lights' : 'partly lit' : '', t.rough ? 'rough in places' : ''].filter(Boolean).join(', ');
let far = { key: '', L: null, err: '', from: null };
async function farFind() {
  const [la, lo] = ll(...S.start), c = [Math.round(la * 20) / 20, Math.round(lo * 20) / 20], key = c + '|' + S.mins; go('far'); if (far.key === key && far.L) return;
  far = { key, L: null, err: '', from: null }; render();
  const w = new Worker('builder.js'), done = f => { w.terminate(); if (far.key !== key) return; f(); if (screen === 'far') render(); };
  w.onerror = () => done(() => { far.err = 'That search broke. Try again.'; }); w.onmessage = ({ data: m }) => done(() => { if (m.err) far.err = navigator.onLine ? 'The free map server is busy. Try again in a minute.' : 'Finding trails needs a signal.'; else far.L = m.r; });
  w.postMessage({ center: c, wide: driveKm(S.mins) + 3 });
}
function farView() {
  const k = Math.cos(ll(...S.start)[0] * Math.PI / 180), [la, lo] = ll(...S.start), L = (far.L || []).map((t, i) => ({ ...t, i, m: driveMin(Math.hypot(t.la - la, (t.lo - lo) * k) * 111.1) })).filter(t => t.m <= S.mins).slice(0, 15);
  view.innerHTML = `<div class="row sp"><h1>Trails to drive to</h1><button class="txt" data-a="plan">Change</button></div><p class="dim">Within about ${S.mins} min of ${esc(S.startName)}, best for running first. Drive times are estimates.</p>${far.err ? `<p class="w" role="alert">${far.err}</p><button class="alt" data-w="faragain" style="width:100%">Try again</button>` : !far.L ? '<p id="farwait">Searching for trails…</p>' : L.length ? `<ul class="list">${L.map(t => `<li><b>${esc(t.n)}</b>, ${t.m} min<br>${[t.mi + ' mi', kind(t)].filter(Boolean).join(', ')}<br><button class="txt" data-w="farpick" data-i="${t.i}">Plan ${S.miles} mi here</button></li>`).join('')}</ul>` : '<p>No long trails recorded that close. Try a longer drive.</p>'}`;
}
async function farPick(t) {
  S.drive = false; if (!await arrive(t.la, t.lo, t.n)) return; // then start from the closest parking recorded beside the trail
  const key = n => n.toLowerCase().replace(/^the /, '').replace(/ \(.*\)$/, ''), T = (M.trails || []).filter(z => key(z.n) === key(t.n)).flatMap(z => z.starts), P = T.sort((a, b) => Math.hypot(a[1] - S.start[0], a[2] - S.start[1]) - Math.hypot(b[1] - S.start[0], b[2] - S.start[1]))[0];
  if (P && Math.hypot(P[1] - S.start[0], P[2] - S.start[1]) < 6000) { off = [P[1], P[2]]; setStart(P[1], P[2], P[0]); }
  await findLoops(); if (!P && screen === 'results') tip('No parking is recorded by this trail, so check before you drive.', 'OK', () => tip(''), true);
}
view.addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (d?.w === 'faragain') { far.key = ''; farFind(); } if (d?.w === 'farpick') farPick(far.L[d.i]); });
