/* 상주 프로그램(Tauri) 연결 도구. 웹 브라우저에서 열면 아무 일도 하지 않습니다. */
(function () {
  const T = window.__TAURI__ || null;
  const invoke = (cmd, args) => (T ? T.core.invoke(cmd, args || {}) : Promise.resolve(null));
  const listen = (ev, fn) => (T ? T.event.listen(ev, (e) => fn(e.payload)) : Promise.resolve(() => {}));
  function openUrl(url) {
    if (T) return invoke('plugin:opener|open_url', { url });
    window.open(url, '_blank', 'noopener');
    return Promise.resolve();
  }
  // 링크 열기: 글을 고치는 중에도 링크를 누르거나 Ctrl+클릭하면 새 창으로 열어요(끌어서 글자를 고를 때는 그대로).
  // 상주 프로그램에서는 바깥 주소를 늘 평소 쓰는 브라우저로 열어요.
  function catchLinks(root) {
    (root || document).addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href]'); if (!a || e.button !== 0) return;
      const editing = !!a.closest('[contenteditable="true"]');
      if (!T && !editing) return; // 웹 브라우저의 보통 링크는 원래대로
      const href = a.getAttribute('href') || ''; if (!/^(https?:|mailto:|tel:)/i.test(href)) return;
      const sel = window.getSelection();
      if (editing && !(e.ctrlKey || e.metaKey) && (e.shiftKey || (sel && !sel.isCollapsed))) return;
      e.preventDefault(); openUrl(href);
    });
  }
  // 글 속의 주소를 눌리는 링크로 바꿉니다 (이미 HTML 이스케이프된 글에 씀)
  const linkify = (escaped) => escaped.replace(/\bhttps?:\/\/[^\s<]+[^\s<.,)\]}'"!?]/g, (u) => `<a href="${u}">${u}</a>`);
  // 알림: PC 프로그램은 윈도우 알림, 웹은 브라우저 알림(폰은 서비스 워커를 통해야 떠요)
  async function notify(title, body, tag, hash) {
    if (T) return invoke('plugin:notification|notify', { options: { title, body } }).catch(() => {});
    if (!('Notification' in window) || Notification.permission !== 'granted') return null;
    try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg && reg.showNotification) return await reg.showNotification(title, { body, tag, icon: 'icons/icon-192.png', data: { hash: hash || '#/' } }); } catch (_) { /* 아래 방법으로 */ }
    try { const n = new Notification(title, { body, tag }); n.onclick = () => { window.focus(); if (hash) location.hash = hash; }; } catch (_) { /* 이 브라우저는 안 돼요 */ }
    return null;
  }
  window.Desk = { isApp: !!T, invoke, listen, openUrl, catchLinks, linkify, notify };
})();
