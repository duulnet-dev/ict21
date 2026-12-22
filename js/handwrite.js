/* 손글씨 → 글자: 획의 점 위치만 구글 글자 인식 서비스로 보내고, 받은 글자를 고쳐서 넣을 수 있게 해요.
   구글이 공식으로 약속한 서비스는 아니라서, 막히면 그림은 그대로 두고 알려만 줘요. */
(function () {
  const { esc, $, $$ } = UI;
  const OK = 'jcs2-hand-ok';
  const API = 'https://inputtools.google.com/request?itc=ko-t-i0-handwrit&num=5&cp=0&cs=1&ie=utf-8&oe=utf-8&app=jcs';

  // 반듯한 도형으로 바뀐 획(ㅇ, ㅡ, ㅣ, ㅁ)도 다시 점으로 풀어요
  function strokeOf(it) {
    if (it.t === 'path') return it.pts.map((p) => [p[0], p[1]]);
    const x0 = Math.min(it.x1, it.x2); const x1 = Math.max(it.x1, it.x2); const y0 = Math.min(it.y1, it.y2); const y1 = Math.max(it.y1, it.y2);
    if (it.t === 'line') return Array.from({ length: 9 }, (_, i) => [it.x1 + (it.x2 - it.x1) * i / 8, it.y1 + (it.y2 - it.y1) * i / 8]);
    if (it.t === 'ellipse') return Array.from({ length: 25 }, (_, i) => { const a = -Math.PI / 2 - i / 24 * Math.PI * 2; return [(x0 + x1) / 2 + Math.cos(a) * (x1 - x0) / 2, (y0 + y1) / 2 + Math.sin(a) * (y1 - y0) / 2]; });
    if (it.t === 'rect') { const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]; return c.slice(1).flatMap((p, i) => Array.from({ length: 6 }, (_, k) => [c[i][0] + (p[0] - c[i][0]) * k / 5, c[i][1] + (p[1] - c[i][1]) * k / 5])); }
    return null;
  }
  // 위아래로 빈 곳을 찾아 줄로 나눠요
  function linesOf(strokes) {
    const s = strokes.map((pts, i) => ({ pts, i, y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])) })).sort((a, b) => a.y0 - b.y0);
    const tall = Math.max(...s.map((x) => x.y1 - x.y0)); const gap = Math.max(8, tall * 0.4);
    const out = []; let cur = null;
    s.forEach((x) => { if (cur && x.y0 - cur.y1 < gap) { cur.list.push(x); cur.y1 = Math.max(cur.y1, x.y1); } else { cur = { y1: x.y1, list: [x] }; out.push(cur); } });
    return out.map((l) => l.list.sort((a, b) => a.i - b.i).map((x) => x.pts));
  }
  async function ask(strokes) {
    const all = strokes.flat(); const x0 = Math.min(...all.map((p) => p[0])); const y0 = Math.min(...all.map((p) => p[1]));
    const w = Math.max(...all.map((p) => p[0])) - x0; const h = Math.max(...all.map((p) => p[1])) - y0;
    const r = (n) => Math.round(n);
    const body = { app_version: 0.4, api_level: '537.36', device: 'web', input_type: 0, options: 'enable_pre_space', requests: [{ writing_guide: { writing_area_width: r(w + 20), writing_area_height: r(h + 20) }, pre_context: '', max_num_results: 5, max_completions: 0, language: 'ko', ink: strokes.map((s) => [s.map((p) => r(p[0] - x0 + 10)), s.map((p) => r(p[1] - y0 + 10)), []]) }] };
    const stop = new AbortController(); const t = setTimeout(() => stop.abort(), 12000);
    try {
      const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body), signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      const j = await res.json(); const c = j && j[0] === 'SUCCESS' && j[1] && j[1][0] && j[1][0][1];
      if (!c || !c.length) throw new Error('none'); return c.slice(0, 5);
    } finally { clearTimeout(t); }
  }
  async function consent() {
    if (localStorage.getItem(OK)) return true;
    const ok = await UI.modal({ title: '손글씨를 글자로 바꿀까요?', body: '<p>글자를 알아보려고 <b>손글씨의 획 모양만</b> 구글의 글자 인식 서비스로 보내요. 글 내용, 사진, 이름은 보내지 않아요.</p><p>인터넷이 연결되어 있어야 해요. 이 안내는 이 기기에서 한 번만 나와요.</p>', buttons: [{ label: '취소', value: false }, { label: '동의하고 바꾸기', value: true, kind: 'primary' }] });
    if (ok) localStorage.setItem(OK, '1'); return !!ok;
  }
  /* 결과: null(그만둠) 또는 줄마다의 글자 */
  async function run(items) {
    const strokes = items.map(strokeOf).filter((s) => s && s.length);
    if (!strokes.length) { UI.toast('바꿀 손글씨가 없어요. 먼저 펜으로 써 주세요.'); return null; }
    if (!(await consent())) return null;
    if (!navigator.onLine) { UI.toast('인터넷에 연결되어 있어야 바꿀 수 있어요.'); return null; }
    UI.toast('손글씨를 읽는 중이에요…');
    let lines;
    try { lines = await Promise.all(linesOf(strokes).map(ask)); } catch (e) { UI.toast(e.message === 'none' ? '글자를 알아보지 못했어요. 조금 더 또박또박 써 보세요.' : '글자 인식 서비스에 닿지 못했어요. 그림은 그대로 있어요.'); return null; }
    const vals = (root) => $$('.hwl input', root).map((i) => i.value.trim()).filter(Boolean);
    return UI.modal({
      title: '이렇게 읽었어요', text: '틀린 글자는 고치거나, 아래 후보를 눌러 바꿔 주세요.',
      body: `<div class="hwl">${lines.map((c, i) => `<div class="ln"><input value="${esc(c[0])}" data-hl="${i}" aria-label="${i + 1}번째 줄">${c.length > 1 ? `<div class="cd">${c.map((x) => `<button type="button" class="pill" data-hc="${i}">${esc(x)}</button>`).join('')}</div>` : ''}</div>`).join('')}</div>`,
      buttons: [{ label: '취소', value: null }, { label: '그림 아래에 넣기', kind: 'primary', value: vals }],
      onOpen: (root) => $$('[data-hc]', root).forEach((b) => { b.onclick = () => { $(`[data-hl="${b.dataset.hc}"]`, root).value = b.textContent; }; }),
    });
  }
  window.HandWrite = { run, linesOf, strokeOf };
})();
