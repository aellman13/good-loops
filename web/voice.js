// ---- website only: spoken turns while following a route. Off until you turn it on, then remembered. Works only while the page is open and the screen is on.
const canSay = 'speechSynthesis' in window; let voice = canSay && LS.get('voice', false), said = null, offSaid = 0, offCount = 0;
function say(t) { if (!voice) return; try { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; say.now = u; speechSynthesis.resume(); speechSynthesis.speak(u); } catch {} } // say.now keeps the phrase from being dropped halfway
const sayFeet = m => { const f = m * 3.281; return (f > 100 ? Math.round(f / 50) * 50 : Math.max(20, Math.round(f / 10) * 10)) + ' feet'; };
const sayTurn = (q, on) => q.dir === 'Turn around' ? 'turn around' : `turn ${q.dir.toLowerCase()}${on ? ' onto ' + q.on : ''}`;
function voiceBtn() { const b = $('#say'); b.hidden = !canSay; b.setAttribute('aria-pressed', !!voice); b.setAttribute('aria-label', voice ? 'Turn the voice off' : 'Speak the turns'); }
function voiceSet(on) { voice = on; LS.set('voice', on); if (on) say('Voice on.'); else { try { speechSynthesis.cancel(); } catch {} } voiceBtn(); }
// Phones only let a page speak after a tap has made it speak once, so starting to follow says a word.
function voiceStart() { said = null; if (voice) say('Finding you.'); }
// d is how far along the route you are, or null when you are off it.
function voiceAt(r, d) {
  if (!voice) return; if (said?.r !== r) { said = { r, did: new Set() }; offCount = 0; offSaid = 0; if (d != null) say(`Following ${label(r, sel)}.`); } const did = said.did, once = (k, t) => { if (!did.has(k)) { did.add(k); say(t); } };
  if (d == null) { if (offCount < 3 && Date.now() - offSaid > 60000) { offSaid = Date.now(); offCount++; say('You’re off the route.'); } return; }
  if (offCount) { offCount = 0; offSaid = 0; say('Back on the route.'); }
  const T = r.cum.at(-1), v = me.v > .8 ? Math.min(6, me.v) : 3, lead = Math.max(50, Math.min(100, v * 20)), now = Math.max(18, v * 6), i = r.turns.findIndex(q => q.d > d + 4 && q.d < T);
  const z = r.xings.find(z => !z.light && z.d > d && z.d - d < lead + 20); if (z) once('x' + Math.round(z.d), `Busy crossing ahead, ${/^unnamed/i.test(z.name || 'unnamed') ? '' : z.name + ', '}no light.`);
  if (i >= 0) { const q = r.turns[i], g = q.d - d, n = r.turns[i + 1], then = n && n.d - q.d < 50 ? `, then ${sayTurn(n)}` : '';
    if (g <= now) { if (!did.has('n' + i)) { const known = did.has('a' + i); did.add('a' + i); once('n' + i, cap(sayTurn(q, !known)) + (known ? '' : then) + '.'); } } else if (g <= lead) once('a' + i, `In ${sayFeet(g)}, ${sayTurn(q, true)}${then}.`); }
  if (d > T * .5) said.half = true; if (said.half && T - d < 25) once('end', `You’re done. ${r.miles.toFixed(1)} miles.`);
}
$('#say').onclick = () => voiceSet(!voice); voiceBtn();
const voiceRow = () => canSay ? `<button class="alt" data-w="say" style="width:100%">${bi('say')}${voice && meWatch != null ? 'Stop speaking turns' : 'Speak turns as you run'}</button><p class="dim">Keep this page open with the screen on.</p>` : '';
view.addEventListener('click', e => { if (e.target.closest('button')?.dataset.w !== 'say') return; if (voice && meWatch != null) { voiceSet(false); return render(); } voiceSet(true); sec = ''; render(); if (meWatch == null) startMe(); });
