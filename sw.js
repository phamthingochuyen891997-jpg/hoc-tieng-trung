/* Học khi không có mạng. index.html quyết định phiên bản của từng tệp (?v=...); ở đây chỉ giữ bản đã tải. */
const C = 'hoc-tieng-trung';
const SHELL = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-180.png'];
const HOME = new URL('./', self.location).href;
const isFont = u => /(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);

self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

/* lưu bản mới, bỏ bản cũ của cùng một tệp */
const put = async (req, res) => {
  const c = await caches.open(C), u = new URL(req.url);
  await c.put(req, res);
  if (u.search) for (const k of await c.keys(req, { ignoreSearch: true })) if (k.url !== req.url) await c.delete(k);
};
const keep = (e, req, res) => { if (res.ok || res.type === 'opaque') e.waitUntil(put(req, res.clone()).catch(() => {})); return res; };

/* trang chính: lấy bản mới, mạng chậm quá 4 giây hoặc mất mạng thì dùng bản trong máy */
const page = e => {
  const net = fetch(e.request).then(r => keep(e, new Request(HOME), r));
  const old = caches.open(C).then(c => c.match(HOME));
  e.waitUntil(net.catch(() => {}));
  return old.then(o => o ? Promise.race([net.then(r => r.ok ? r : o), new Promise(ok => setTimeout(() => ok(o), 4000))]).catch(() => o) : net);
};
/* tệp khác: có đúng phiên bản trong máy thì dùng, không thì tải, tải không được thì dùng bản cũ */
const file = async e => {
  const c = await caches.open(C), hit = await c.match(e.request);
  if (hit) return hit;
  try { return keep(e, e.request, await fetch(e.request)); }
  catch (err) { const o = await c.match(e.request, { ignoreSearch: true }); if (o) return o; throw err; }
};
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !(u.href.startsWith(HOME) || isFont(u))) return;
  e.respondWith(e.request.mode === 'navigate' ? page(e) : file(e));
});
