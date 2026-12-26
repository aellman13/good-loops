// Shared trail feedback for Good Loops: what runners tapped about a trail, with no name, account or run attached.
// A Cloudflare Pages worker with a D1 database (binding DB). Runs inside the free plan, which stops at its limit instead of charging.
const SITES = ['https://aellman13.github.io'], PER_DAY = 40, PER_CELL = 600;
const ROWS = { wet: ['dry', 'damp', 'muddy'], foot: ['smooth', 'uneven', 'rough'], hill: ['flat', 'rolling', 'hilly', 'steep'], cars: ['none', 'few', 'close'], ppl: ['quiet', 'some', 'crowded'] };
const SURF = ['paved', 'gravel', 'dirt', 'grass'], WHY = ['rock', 'slip', 'loose', 'narrow', 'stops', 'lost', 'dogs', 'dark', 'unsafe', 'closed', 'nolot', 'dull', 'pretty', 'shade', 'soft', 'fast', 'lot', 'safe', 'lit', 'dist'];
const pick = (v, L) => Array.isArray(v) ? L.filter(k => v.includes(k)) : [], num = (v, m) => typeof v === 'number' && Math.abs(v) <= m;
const row = z => { const o = {}; for (const k in ROWS) if (ROWS[k].includes(z?.[k])) o[k] = z[k]; const s = pick(z?.surf, SURF); if (s.length) o.surf = s; return o; };
// Only known words get through, so nothing anyone sends can show up as text in the app.
export function clean(b) {
  if (!b || !/^[a-z0-9]{16,40}$/.test(b.id) || ![-1, 0, 1].includes(b.up) || !num(b.la, 90) || !num(b.lo, 180) || !Array.isArray(b.ks)) return null;
  const ks = [...new Set(b.ks.filter(k => typeof k === 'string' && k.length > 1 && k.length <= 60 && /^[\p{L}\p{N}][\p{L}\p{N} .&/()-]*$/u.test(k)))].slice(0, 12); if (!ks.length) return null;
  return { id: b.id, la: Math.round(b.la * 100) / 100, lo: Math.round(b.lo * 100) / 100, body: { ks, up: b.up, say: row(b.say), was: { ...row(b.was), why: pick(b.was?.why, WHY) }, why: pick(b.why, WHY), off: pick(b.off, WHY) } };
}
const today = () => Math.floor(Date.now() / 864e5);
// One day's count per caller. The address is hashed with a random value that is thrown away the next day.
async function allowed(DB, ip) {
  const d = today(); let s = (await DB.prepare('SELECT s FROM salt WHERE day = ?').bind(d).first())?.s;
  if (!s) { await DB.batch([DB.prepare('DELETE FROM salt WHERE day < ?').bind(d), DB.prepare('DELETE FROM calls WHERE day < ?').bind(d), DB.prepare('INSERT OR IGNORE INTO salt (day, s) VALUES (?, ?)').bind(d, crypto.randomUUID())]); s = (await DB.prepare('SELECT s FROM salt WHERE day = ?').bind(d).first()).s; }
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s + ip)))].slice(0, 12).map(v => v.toString(16).padStart(2, '0')).join('');
  return (await DB.prepare('INSERT INTO calls (who, day, n) VALUES (?, ?, 1) ON CONFLICT (who, day) DO UPDATE SET n = n + 1 RETURNING n').bind(h, d).first()).n <= PER_DAY;
}
export default {
  async fetch(q, env) {
    const u = new URL(q.url), o = q.headers.get('origin') || '', ok = SITES.includes(o) || env.LOCAL && /^http:\/\/localhost(:\d+)?$/.test(o), H = { 'access-control-allow-origin': ok ? o : SITES[0], vary: 'origin', 'content-type': 'application/json' }, out = (v, s = 200, h = {}) => new Response(JSON.stringify(v), { status: s, headers: { ...H, ...h } });
    if (q.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...H, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
    try {
      if (q.method === 'GET' && u.pathname === '/near') { // c=41,-74 is the one-degree square whose south-west corner that is
        const c = (u.searchParams.get('c') || '').match(/^(-?\d{1,3}),(-?\d{1,3})$/); if (!c) return out({ error: 'c' }, 400); const [la, lo] = [+c[1], +c[2]];
        const { results } = await env.DB.prepare('SELECT la, lo, day, body FROM said WHERE cell = ? ORDER BY day DESC LIMIT ?').bind(la + ',' + lo, PER_CELL).all();
        return out(results.map(r => ({ at: [r.la, r.lo], day: r.day, ...JSON.parse(r.body) })), 200, { 'cache-control': 'public, max-age=600' });
      }
      if (q.method === 'POST' && u.pathname === '/say') {
        if (!ok) return out({ error: 'site' }, 403); const t = await q.text(); if (t.length > 4000) return out({ error: 'size' }, 413); let b = null; try { b = JSON.parse(t); } catch { } const z = b?.gone ? null : clean(b);
        if (!z && !(b?.gone && /^[a-z0-9]{16,40}$/.test(b.id))) return out({ error: 'words' }, 400); if (!await allowed(env.DB, q.headers.get('cf-connecting-ip') || '')) return out({ error: 'many' }, 429);
        if (!z) await env.DB.prepare('DELETE FROM said WHERE id = ?').bind(b.id).run();
        else await env.DB.prepare('INSERT INTO said (id, cell, la, lo, day, body) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT (id) DO UPDATE SET cell = ?2, la = ?3, lo = ?4, day = ?5, body = ?6').bind(z.id, Math.floor(z.la) + ',' + Math.floor(z.lo), z.la, z.lo, today(), JSON.stringify(z.body)).run();
        return out({ ok: 1 });
      }
      return out({ error: 'path' }, 404);
    } catch (e) { console.error(e); return out({ error: 'busy' }, 503); }
  }
};
