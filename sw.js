/* 오프라인에서도 열리도록 앱 파일과 글꼴을 저장해 둡니다. 앱 파일을 고치면 VERSION을 올리세요. */
const VERSION = 'jcs2-v9';
const SHARE = 'jcs2-share'; // 공유하기로 받은 것을 share.html이 꺼내 갈 때까지 맡아 두는 곳
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'css/app.css', 'css/desk2.css', 'css/share.css', 'quick.html', 'sticky.html', 'share.html', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/samples.js', 'js/quotes-data.js', 'js/quotes-en.js', 'js/quotes-world.js', 'js/tips-data.js', 'js/store.js', 'js/zip.js', 'js/ui.js', 'js/sortable.js', 'js/lock.js', 'js/icons.js', 'js/more.js', 'js/home.js', 'js/tips.js', 'js/catmanage.js', 'js/pager.js', 'js/tabletools.js', 'js/docui.js', 'js/handwrite.js', 'js/drawboard.js', 'js/editor.js', 'js/memo.js', 'js/backup.js', 'js/settings.js', 'js/settings2.js', 'js/quick.js', 'js/sticky.js', 'js/sync.js', 'js/desk.js', 'js/todokit.js', 'js/todo.js', 'js/weekly.js', 'js/share.js', 'js/app.js', 'js/vendor/docx.iife.js', 'js/vendor/tiptap.bundle.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== 'ict-fonts' && k !== SHARE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
// 갤럭시 「공유하기」: 받은 글·링크·사진을 맡아 두고 담는 화면으로 넘겨요
async function takeShare(req) {
  const f = await req.formData(); const box = await caches.open(SHARE);
  const files = f.getAll('files').filter((x) => x && x.size);
  await Promise.all(files.map((x, i) => box.put('file-' + i, new Response(x, { headers: { 'Content-Type': x.type || 'application/octet-stream', 'X-Name': encodeURIComponent(x.name || '') } }))));
  const s = (k) => String(f.get(k) || '');
  await box.put('meta', new Response(JSON.stringify({ title: s('title'), text: s('text'), url: s('url'), files: files.length, at: Date.now() })));
  return Response.redirect(new URL('share.html', self.registration.scope).href, 303);
}
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const hash = (e.notification.data || {}).hash || '#/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const w = list.find((c) => !/(share|quick|sticky)\.html/.test(c.url));
    if (w) return w.focus().then((c) => (c || w).postMessage({ go: hash })); return self.clients.openWindow('./' + hash);
  }));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.origin === location.origin && url.pathname.endsWith('/share.html')) { e.respondWith(takeShare(e.request)); return; }
  if (e.request.method !== 'GET') return;
  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    e.respondWith(caches.open('ict-fonts').then(async (c) => { const hit = await c.match(e.request); if (hit) return hit; const res = await fetch(e.request); if (res.ok || res.type === 'opaque') c.put(e.request, res.clone()); return res; }));
    return;
  }
  if (url.origin !== location.origin) return;
  // 앱 파일: 네트워크 먼저, 안 되면 저장본
  e.respondWith(fetch(e.request).then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); return res; }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});
