// Website stand-in for the file download the app used inside Claude, plus offline support.
// iPhones share a page's file without offering COROS (seen on a real phone, 2026-12-26), so there the route is downloaded unless sharing is picked.
(() => {
  const save = async ({ filename, data, share = true }) => {
    const f = new File([data], filename, { type: /gpx$/.test(filename) ? 'application/gpx+xml' : 'application/json' });
    if (share && matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'closed'; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return 'saved';
  };
  window.claude = { use: async n => n === 'downloads' ? { save } : null };
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
