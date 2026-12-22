/* 무한 스크롤(내리면 저절로 이어지는 목록)과 한글·영문 보기 고르기 */
(function () {
  let cur = null; let top = null; let ticking = false;
  const counts = {}; // 목록마다 펼쳐 둔 개수(글을 열었다 돌아와도 그대로)
  function topBtn() {
    if (top) return top;
    top = document.createElement('button'); top.type = 'button'; top.className = 'totop'; top.hidden = true;
    top.onclick = () => window.scrollTo(0, 0);
    document.body.appendChild(top); return top;
  }
  // 화면 맨 아래에 걸친 글이 몇 번째인지(줄 순서대로 놓인 목록)
  function posIn(box) {
    const els = box.children; let lo = 0; let hi = els.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (els[m].getBoundingClientRect().top < window.innerHeight - 40) lo = m + 1; else hi = m; }
    return lo;
  }
  function paint() {
    ticking = false;
    if (cur && !document.contains(cur.end)) { cur.io.disconnect(); cur = null; }
    const b = topBtn(); b.hidden = !cur || window.scrollY < 700;
    if (!b.hidden) b.innerHTML = `<b>${cur.pos ? cur.pos() : Math.min(cur.total, Math.max(1, posIn(cur.box)))} / ${cur.total}</b> ↑ 맨 위로`;
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }, { passive: true });
  const count = (key, per) => counts[key] || per;
  const reset = (key) => { delete counts[key]; };
  /* box 뒤에 이어 붙이기. add(from, to)가 그 사이 항목을 화면에 더해요. pos는 순서대로 놓이지 않은 목록에서 위치를 알려 줄 때만 써요. */
  function attach({ key, box, total, per, add, pos }) {
    if (cur) cur.io.disconnect();
    const end = document.createElement('div'); end.className = 'mend'; box.after(end);
    const me = { box, total, end, pos, io: null }; let n = Math.min(count(key, per), total);
    const label = () => { end.textContent = n < total ? `${n} / ${total}` : total > per ? `${total}개를 모두 봤어요` : ''; };
    me.io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting) || n >= total || !document.contains(end)) return;
      const to = Math.min(total, n + per); add(n, to); n = to; counts[key] = n; label();
      me.io.unobserve(end); if (n < total) me.io.observe(end); // 아직 화면이 비어 있으면 한 번 더 이어져요
    }, { rootMargin: '600px 0px' });
    cur = me; label(); if (n < total) me.io.observe(end); paint();
  }
  window.More = { attach, count, reset, paint };

  // 명언·비법을 한글+영문 / 한글 / 영문 중 어떻게 볼지(기기마다 기억)
  const KEY = 'jcs2-qlang'; const L = [['both', '한글+영문'], ['ko', '한글'], ['en', '영문']];
  const get = () => { const v = localStorage.getItem(KEY); return L.some((x) => x[0] === v) ? v : 'both'; };
  window.QLang = {
    get,
    html: () => `<div class="seg qlang" role="group" aria-label="한글·영문 고르기">${L.map(([k, t]) => `<button type="button" data-lang="${k}" class="${get() === k ? 'on' : ''}" aria-pressed="${get() === k}">${t}</button>`).join('')}</div>`,
    bind(root, again) { root.querySelectorAll('[data-lang]').forEach((b) => { b.onclick = () => { localStorage.setItem(KEY, b.dataset.lang); again(); }; }); },
  };
})();
