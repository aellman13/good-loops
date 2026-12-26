// ---- website only: things set once. Home and a second place, the easy pace, the maps kept on this phone, and moving saved routes between phones.
function settingsView() {
  const P = spotsKept(), row = (k, word) => { const z = pinOf(k); return pickRow(word, z ? esc(z[1].addr || z[1].n) : 'Not set', 'pin' + k, word, [...(z ? [['p:' + z[0], z[1].n, true]] : [['', 'Not set', true]]), ...P.filter(([id]) => id !== z?.[0]).map(([id, p]) => ['p:' + id, p.n]), ['new', 'Search for an address…'], ...(z ? [['none', 'Remove']] : [])]); };
  view.innerHTML = `<div class="row sp"><h1>Settings</h1><button class="txt" data-a="saved">Back</button></div>
  <div class="grp setg">${row('home', 'Home')}${row('two', 'Second place')}</div><p class="dim">One tap from the opening screen. Home is also beside Near me.</p>
  ${paceRow()}${mapList()}<h2>Move to another phone</h2><div class="one"><button class="alt" data-w="backup">Copy to another device</button><button class="alt" data-w="restore">Add from a file</button></div><p class="dim">Everything is saved on this phone only.</p>`;
}
// The next workout on the plan screen, for people who have connected intervals.icu. Everyone else finds Workouts under More options.
function workRow() {
  if (!icu.key) return ''; if (Date.now() - icu.at > 36e5 && !icu.busy && navigator.onLine) { icu.at = Date.now(); icuLoad().then(() => { if (screen === 'plan' && !opening && !busy && !rowOpen) plan(); }); }
  const today = isoDay(new Date()), w = (icu.list || []).find(z => z.date.slice(0, 10) >= today), d = w && new Date(w.date), day = !w ? '' : w.date.slice(0, 10) === today ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' });
  return `<div class="wrow"><button class="rowb" data-w="work" aria-label="Workouts${w ? `. Next: ${esc(w.name)}` : ''}"><span>Workout</span><b>${w ? `${day}: ${esc(w.name)}` : 'None planned'}</b>${bi('next')}</button></div>`;
}
view.addEventListener('click', e => { if (e.target.closest('[data-w=settings]')) go('settings'); });
view.addEventListener('change', e => { const m = /^pin(home|two)$/.exec(e.target.id); if (!m) return; const k = m[1], v = e.target.value; if (v === 'new') { pinSet(k, null); return pinGo(k); } pinSet(k, v.startsWith('p:') ? v.slice(2) : null); settingsView(); });
