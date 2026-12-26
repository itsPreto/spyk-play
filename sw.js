// answers the game's own requests with unsealed files. The key never leaves the device
const DB = () => new Promise((y, n) => { const r = indexedDB.open('play', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); });
const get = async k => { const d = await DB(); return new Promise((y, n) => { const r = d.transaction('k').objectStore('k').get(k); r.onsuccess = () => { d.close(); y(r.result); }; r.onerror = () => n(r.error); }); };
const root = new URL('./', self.location).pathname; let S = null, wait = null;
const state = () => S ? Promise.resolve(S) : wait || (wait = Promise.race([get('s').catch(() => null), new Promise(y => setTimeout(y, 5000, null))]).then(s => { wait = null; return S = s && s.raw ? s : null; }));
self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => { const o = e.data && e.data.open, p = e.ports && e.ports[0]; if (!o || !o.raw) { p && p.postMessage('empty'); return; } S = o; p && p.postMessage('ok');
  e.waitUntil(caches.keys().then(a => Promise.all(a.filter(x => x !== o.build).map(x => caches.delete(x)))).catch(() => {})); });
const keyOf = s => s.k || (s.k = crypto.subtle.importKey('raw', s.raw, 'AES-GCM', false, ['decrypt']));
const open = async (s, id, gz) => { const c = await caches.open(s.build), u = root + 'd/' + id; let r = await c.match(u); if (!r) { r = await fetch(u); if (!r.ok) throw new Error('fetch ' + r.status); c.put(u, r.clone()).catch(() => {}); } const b = await r.arrayBuffer(); const o = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await keyOf(s), b.slice(12)); return gz ? new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : o; };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (u.origin !== self.location.origin || !u.pathname.startsWith(root) || e.request.method !== 'GET') return;
  const p = decodeURIComponent(u.pathname.slice(root.length)); if (p === 'm.json' || p === 'sw.js' || p === 'robots.txt' || p.startsWith('d/') || ((p === '' || p === 'index.html') && !u.searchParams.has('play'))) return;
  e.respondWith((async () => {
    const s = await state(); if (!s) return p === '' || p === 'index.html' ? Response.redirect(root + '?locked') : new Response('locked', { status: 403 });
    const f = s.map[p === '' ? 'index.html' : p]; if (!f) return new Response('not found', { status: 404 });
    const b = await open(s, f[0], f[3]), H = { 'Content-Type': f[1], 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' }, m = /^bytes=(\d*)-(\d*)$/.exec(e.request.headers.get('range') || '');
    if (m && (m[1] || m[2])) { const n = b.byteLength, a = m[1] ? +m[1] : Math.max(0, n - +m[2]), z = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1; if (a > z) return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + n } }); return new Response(b.slice(a, z + 1), { status: 206, headers: { ...H, 'Content-Range': `bytes ${a}-${z}/${n}`, 'Content-Length': String(z - a + 1) } }); }
    return new Response(b, { headers: { ...H, 'Content-Length': String(b.byteLength) } });
  })().catch(() => new Response('could not open', { status: 502 })));
});
