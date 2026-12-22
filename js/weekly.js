/* 수집함 주간 정리 알림: 정한 요일·시간이 지나면 한 번 알리고, 홈 위쪽에 띠로 보여 줘요.
   꺼 둔 사이에 시간이 지났으면 다음에 열 때 알려요. 수집함이 비어 있으면 조용히 넘어가요. */
(function () {
  const KEY = 'jcs2-weekly';
  const DEF = { on: true, day: 0, time: '20:00' };
  const conf = () => Object.assign({}, DEF, Store.state.settings.weekly || {});
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (_) { return {}; } };
  const put = (o) => localStorage.setItem(KEY, JSON.stringify(Object.assign(load(), o)));
  const count = () => Store.postsOf(Store.INBOX).length;

  // 가장 최근에 지나간 알림 시각
  function lastDue(now) {
    const c = conf(); const [h, m] = c.time.split(':').map(Number); const d = new Date(now); d.setHours(h, m, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() - c.day + 7) % 7)); if (d.getTime() > now) d.setDate(d.getDate() - 7);
    return d.getTime();
  }
  function pending() { const s = load(); const t = lastDue(Date.now()); return conf().on && t > (s.since || 0) && t > (s.done || 0) && count() > 0; }
  function tick() {
    if (!load().since) put({ since: Date.now() });
    if (!pending()) return;
    const t = lastDue(Date.now()); if ((load().told || 0) >= t) return;
    put({ told: t });
    Desk.notify('수집함 정리할 시간이에요', `담아 둔 것이 ${count()}개 있어요. 10분만 정리해 볼까요?`, 'jcs2-weekly', '#/menu/' + Store.INBOX);
    if ((location.hash || '#/') === '#/') App.go(true);
  }
  function banner() {
    if (!pending()) return '';
    return `<div class="wkb" id="wkBand"><span class="e" aria-hidden="true">📥</span><div class="x"><b>수집함 정리할 시간이에요</b><span>담아 둔 것 ${count()}개를 분류하거나 버려 보세요.</span></div><button type="button" class="pill" data-wk="skip">이번 주는 넘기기</button><a class="bt-g" href="#/menu/${Store.INBOX}" data-wk="go">정리하기</a></div>`;
  }
  function bind(root, again) {
    root.querySelectorAll('[data-wk]').forEach((b) => { b.addEventListener('click', () => { put({ done: Date.now() }); if (b.dataset.wk === 'skip') again(); }); });
  }
  function start() { tick(); setInterval(tick, 60000); }
  window.Weekly = { start, banner, bind, conf, async set(patch) { Store.state.settings.weekly = Object.assign(conf(), patch); put({ since: Date.now() }); await Store.save(true); } };
})();
