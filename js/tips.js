/* 비법 카드: 큰 제목 + 번호 목록. 기본 카드는 tips-data.js, 담거나 고치거나 새로 쓴 카드는 명언 보관함(quotes)에 함께 저장돼 드라이브로 맞춰져요. */
(function () {
  const { esc, $, $$ } = UI;
  const BASE = window.JCS2_TIPS || []; const PER = 12;
  const TOPIC = { 돈: '#D9740B', 사람: '#3D6BE0', 인생: '#7A5CF0', 마음: '#D63F5B', 건강: '#2F8F5B', 피부: '#0B8A8A', 기타: '#5B6078' };
  const NUM = ['#3D6BE0', '#0B8A8A', '#D9740B', '#7A5CF0', '#2F8F5B', '#0B8A8A', '#D63F5B', '#D9740B', '#3D6BE0', '#2F8F5B'];
  const colorOf = (t) => TOPIC[t.topic] || TOPIC['기타'];
  const DRAFT = 'jcs2-tip-draft';
  let filter = 'all';

  // 기본 카드 위에 내가 고친 내용(tip)과 담기(liked)를 겹쳐 보여요
  function all() {
    const mine = Store.tips(); const over = new Map(mine.filter((q) => q.tipId).map((q) => [q.tipId, q]));
    const own = mine.filter((q) => !q.tipId && q.tip).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((q) => Object.assign({}, q.tip, { id: q.id, rec: q, liked: !!q.liked, mine: true }));
    return own.concat(BASE.map((b) => { const q = over.get(b.id); return Object.assign({}, b, q && q.tip, { id: b.id, rec: q || null, liked: !!(q && q.liked), edited: !!(q && q.tip) }); }));
  }
  const find = (id) => all().find((t) => t.id === id);
  // 담기·고치기를 저장할 자리(기본 카드는 처음 담거나 고칠 때 만들어요)
  function put(t, patch) {
    if (t.rec) Store.updateQuote(t.rec.id, patch);
    else Store.addQuote(Object.assign({ kind: '비법', tipId: t.id, text: t.ko, source: 'base', liked: false }, patch));
  }
  const like = (t) => { put(t, { liked: !t.liked }); UI.toast(t.liked ? '담기에서 뺐어요.' : '비법을 담았어요.'); };

  // 글로 복사: 고른 보기(한글+영문/한글/영문)대로
  function textOf(t, lang) {
    const ko = lang !== 'en'; const en = lang !== 'ko'; const out = [];
    const two = (a, b) => { if (ko && a) out.push(a); if (en && b) out.push(b); if (!ko && !b && a) out.push(a); };
    two(t.ko, t.en); two(t.subKo, t.subEn); out.push('');
    t.items.forEach((x, i) => {
      const L = []; const add = (h, d) => { if (h) L.push(h + (d ? ' - ' + d : '')); };
      if (ko || !x[2]) add(x[0], x[1]); if (en) add(x[2], x[3]);
      L.forEach((l, k) => out.push((k ? '   ' : `${i + 1}. `) + l));
    });
    const ks = t.keys.map((k) => (ko && en ? [k[0], k[1]].filter(Boolean).join(' ') : ko ? k[0] : k[1] || k[0])).filter(Boolean);
    if (ks.length) out.push('', (ko ? '핵심 포인트: ' : 'Key points: ') + ks.join(' · '));
    if (t.endKo || t.endEn) { out.push(''); two(t.endKo, t.endEn); }
    return out.join('\n').trim();
  }
  const copy = (t) => navigator.clipboard && navigator.clipboard.writeText(textOf(t, QLang.get())).then(() => UI.toast('카드 전체를 복사했어요.')).catch(() => UI.toast('복사하지 못했어요.'));

  const tabs = () => `<div class="seg qtabs" role="group" aria-label="종류"><a href="#/quotes">명언·속담</a><a class="on" href="#/quotes/tips" aria-current="page">비법 카드</a></div>`;
  const pair = (ko, en, lang, k, e) => ((lang !== 'en' || !en) && ko ? k(ko) : '') + (lang !== 'ko' && en ? e(en) : '');

  function cardOf(t) {
    const lang = QLang.get();
    return `<a class="tpc" href="#/quotes/tips/${encodeURIComponent(t.id)}" style="--c:${colorOf(t)}"><span class="k">${esc(t.topic || '기타')}${t.mine ? ' · 내가 쓴 비법' : t.edited ? ' · 고친 카드' : ''}<span>${t.items.length}가지${t.liked ? ' <i aria-label="담음">♥</i>' : ''}</span></span>
      ${pair(t.ko, t.en, lang, (x) => `<b class="t">${esc(x)}</b>`, (x) => `<span class="${lang === 'en' ? 't' : 'e'}" lang="en">${esc(x)}</span>`)}
      <ol>${t.items.slice(0, 2).map((x, i) => `<li><b>${i + 1}</b>${esc(lang === 'en' && x[2] ? x[2] : x[0])}</li>`).join('')}</ol></a>`;
  }
  function renderList(view) {
    const list0 = all(); const topics = Object.keys(TOPIC).filter((k) => list0.some((t) => (t.topic || '기타') === k));
    if (!/^(all|liked|mine)$/.test(filter) && !topics.includes(filter)) filter = 'all';
    const by = { all: list0, liked: list0.filter((t) => t.liked), mine: list0.filter((t) => t.mine || t.edited) };
    const list = by[filter] || list0.filter((t) => (t.topic || '기타') === filter);
    const chip = (k, t, n) => `<button type="button" class="pill${filter === k ? ' dark' : ''}" data-tf="${k}">${t} ${n}</button>`;
    const key = 'tips/' + filter; const n = More.count(key, PER);
    view.innerHTML = `<div class="ph"><div><div class="crumb">인포그래픽에 바로 쓰는 긴 글</div><h1>비법 카드</h1></div><a class="bt-d" href="#/quotes/tips/new">+ 내 비법 추가</a></div>
      <div class="qtop">${tabs()}<span class="grow"></span>${QLang.html()}</div>
      <div class="qbar"><b>주제</b>${chip('all', '전체', list0.length)}${topics.map((k) => chip(k, k, list0.filter((t) => (t.topic || '기타') === k).length)).join('')}${chip('liked', '담은 것', by.liked.length)}${chip('mine', '내가 쓴 비법', by.mine.length)}<button type="button" class="pill" id="tpShort">한 줄 비법 보기 ›</button></div>
      <div class="tpg" id="tpg">${list.length ? list.slice(0, n).map(cardOf).join('') : `<div class="empty4">${filter === 'liked' ? '카드를 열고 「담기」를 누르면 여기에 모여요.' : '아직 없어요. 「+ 내 비법 추가」로 써 보세요.'}</div>`}</div>`;
    $$('[data-tf]', view).forEach((b) => { b.onclick = () => { filter = b.dataset.tf; More.reset('tips/' + filter); renderList(view); }; });
    $('#tpShort').onclick = () => { Home.quoteFilter('qc-2'); location.hash = '#/quotes'; };
    QLang.bind(view, () => renderList(view));
    const box = $('#tpg'); More.attach({ key, box, total: list.length, per: PER, add: (a, b) => box.insertAdjacentHTML('beforeend', list.slice(a, b).map(cardOf).join('')) });
  }

  function renderOne(view, id) {
    const t = find(id); if (!t) { location.replace('#/quotes/tips'); return; }
    const lang = QLang.get(); const again = () => renderOne(view, id);
    const [src, url] = String(t.src || '').split('|'); const safe = /^https:\/\//.test(url || '') ? url : '';
    const it = (x, i) => `<div class="it" style="--c:${NUM[i % NUM.length]}"><i>${i + 1}</i><div>${pair(x[0], x[2], lang, (h) => `<b>${esc(h)}</b>${x[1] ? `<p>${esc(x[1])}</p>` : ''}`, (h) => `<div class="en${lang === 'en' ? ' big' : ''}" lang="en"><b>${esc(h)}</b>${x[3] ? `<p>${esc(x[3])}</p>` : ''}</div>`)}</div></div>`;
    view.innerHTML = `<div class="crumb tpb"><a href="#/quotes/tips">‹ 비법 카드</a> › ${esc(t.topic || '기타')}</div>
      <div class="qtop">${QLang.html()}<span class="grow"></span><button type="button" class="bt-o" id="tpLike" aria-pressed="${t.liked}">${IC('heart', 14, 2, t.liked ? 'currentColor' : 'none')} ${t.liked ? '담았어요' : '담기'}</button><a class="bt-o" href="#/quotes/tips/edit/${encodeURIComponent(t.id)}">${IC('pen', 14, 2)} 고치기</a>${t.mine ? `<button type="button" class="bt-o" id="tpDel">${IC('trash', 14)} 지우기</button>` : t.edited ? '<button type="button" class="bt-o" id="tpBack">처음 글로</button>' : ''}<button type="button" class="bt-d" id="tpCopy">전체 복사</button></div>
      <article class="tps"><header>${pair(t.ko, t.en, lang, (x) => `<h1>${esc(x)}</h1>`, (x) => (lang === 'en' ? `<h1 lang="en">${esc(x)}</h1>` : `<div class="te" lang="en">${esc(x)}</div>`))}${pair(t.subKo, t.subEn, lang, (x) => `<div class="su">${esc(x)}</div>`, (x) => `<div class="su" lang="en">${esc(x)}</div>`)}</header>
        <div class="its" style="--rows:${Math.ceil(t.items.length / 2)}">${t.items.map(it).join('')}</div>
        ${t.keys.length ? `<div class="kw"><b>${lang === 'en' ? 'Key points' : '핵심 포인트'}</b>${t.keys.map((k) => `<span>${esc(lang === 'both' ? [k[0], k[1]].filter(Boolean).join(' ') : lang === 'en' ? k[1] || k[0] : k[0])}</span>`).join('')}</div>` : ''}
        ${t.endKo || t.endEn ? `<div class="end">${pair(t.endKo, t.endEn, lang, (x) => `<b>${esc(x)}</b>`, (x) => `<span lang="en">${esc(x)}</span>`)}</div>` : ''}</article>
      <div class="tpsrc">${t.mine ? '내가 쓴 비법' : src ? `출처: ${esc(src)}${safe ? ` <a href="${esc(safe)}" target="_blank" rel="noopener noreferrer">자료 보기</a>` : ''}` : '출처: 정창실에서 새로 쓴 글'}${t.topic === '건강' && !t.mine ? '<br>건강을 돕는 일반 정보예요. 아픈 곳이 있거나 약을 드시면 의사와 먼저 상의하세요.' : ''}</div>`;
    QLang.bind(view, again);
    $('#tpLike').onclick = () => { like(t); again(); };
    $('#tpCopy').onclick = () => copy(t);
    const d = $('#tpDel'); if (d) d.onclick = async () => { if (await UI.confirm('이 비법을 지울까요?', '지운 비법은 되돌릴 수 없어요.', '지우기', true)) { Store.updateQuote(t.id, { deletedAt: new Date().toISOString() }); UI.toast('비법을 지웠어요.'); location.replace('#/quotes/tips'); } };
    const b = $('#tpBack'); if (b) b.onclick = async () => { if (await UI.confirm('처음 글로 되돌릴까요?', '고친 내용은 사라져요.', '되돌리기', true)) { put(t, { tip: null, text: (BASE.find((x) => x.id === t.id) || t).ko }); again(); } };
  }

  // ---- 새로 쓰기·고치기. 쓰던 글은 이 기기에 잠시 맡아 둬요 ----
  const blank = () => ({ topic: '인생', ko: '', en: '', subKo: '', subEn: '', items: [['', '', '', ''], ['', '', '', ''], ['', '', '', '']], keys: [], endKo: '', endEn: '' });
  const pick = (t) => ({ topic: t.topic || '기타', ko: t.ko, en: t.en, subKo: t.subKo, subEn: t.subEn, items: t.items.map((x) => x.slice()), keys: t.keys.map((k) => k.slice()), endKo: t.endKo, endEn: t.endEn });
  function renderEdit(view, id) {
    const t = id ? find(id) : null; if (id && !t) { location.replace('#/quotes/tips'); return; }
    let d = null; try { const s = JSON.parse(localStorage.getItem(DRAFT) || 'null'); if (s && s.id === (id || '') && s.data && Array.isArray(s.data.items)) d = s.data; } catch (_) { d = null; }
    const had = !!d; d = d || (t ? pick(t) : blank());
    const back = t ? '#/quotes/tips/' + encodeURIComponent(t.id) : '#/quotes/tips';
    const keep = () => localStorage.setItem(DRAFT, JSON.stringify({ id: id || '', data: d }));
    const inp = (k, label, ph) => `<label class="tff">${label}<input data-k="${k}" value="${esc(d[k])}" placeholder="${esc(ph)}"></label>`;
    const row = (x, i) => `<div class="tfi" data-i="${i}"><i>${i + 1}</i><div class="g">${[['소제목', '나가는 돈부터 적어라'], ['한 줄 설명', '새는 곳이 보여야 막을 수 있다.'], ['영문 소제목', 'Track every expense'], ['영문 설명', "You can't fix a leak you can't see."]].map(([l, ph], j) => `<input data-j="${j}" value="${esc(x[j] || '')}" aria-label="${i + 1}번 ${l}" placeholder="${l}${i ? '' : ' (예: ' + esc(ph) + ')'}">`).join('')}</div>
      <span class="b"><button type="button" data-up title="위로" aria-label="${i + 1}번 위로" ${i ? '' : 'disabled'}>${IC('up', 15, 2.2)}</button><button type="button" data-rm title="빼기" aria-label="${i + 1}번 빼기">${IC('trash', 15)}</button></span></div>`;
    view.innerHTML = `<div class="crumb tpb"><a href="${back}">‹ ${t ? '카드로 돌아가기' : '비법 카드'}</a></div><div class="ph"><h1>${t ? '비법 고치기' : '내 비법 추가'}</h1></div>
      <form class="tpf" id="tpf" autocomplete="off">${had ? '<div class="tfd">쓰던 글을 이어서 열었어요. <button type="button" id="tfNew">처음부터 다시</button></div>' : ''}
        <label class="tff">주제<select data-k="topic">${Object.keys(TOPIC).map((k) => `<option ${d.topic === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
        <div class="two">${inp('ko', '제목', '5년 안에 부자가 되는 방법')}${inp('en', '영문 제목', 'How to Build Wealth in 5 Years')}${inp('subKo', '작은 제목', '오늘 시작하는 돈 습관 10가지')}${inp('subEn', '영문 작은 제목', '10 Money Habits to Start Today')}</div>
        <h2>항목 <small>7~10가지가 보기 좋아요. 영문은 비워 두어도 돼요.</small></h2><div id="tfItems"></div><button type="button" class="bt-o" id="tfAdd">+ 항목 추가</button>
        <h2>마무리</h2><label class="tff">핵심 포인트 <small>쉼표로 나누고, 영문은 / 뒤에 적어요</small><input id="tfKeys" value="${esc(d.keys.map((k) => k.filter(Boolean).join('/')).join(', '))}" placeholder="기록/Track, 저축/Save"></label>
        <div class="two">${inp('endKo', '마무리 문장', '습관은 오늘 시작된다.')}${inp('endEn', '영문 마무리 문장', 'The habit starts today.')}</div>
        <p class="nt">다른 곳의 글을 그대로 옮기지 말고, 직접 쓴 글만 담아 주세요.</p>
        <div class="ac"><a class="bt-o" href="${back}" id="tfCancel">취소</a><button type="submit" class="bt-d">저장</button></div></form>`;
    const box = $('#tfItems'); const paint = () => { box.innerHTML = d.items.map(row).join(''); }; paint();
    $('#tpf').addEventListener('input', (e) => {
      const el = e.target; const r = el.closest('.tfi');
      if (r) d.items[+r.dataset.i][+el.dataset.j] = el.value;
      else if (el.id === 'tfKeys') d.keys = el.value.split(',').map((k) => k.split('/').map((x) => x.trim())).filter((k) => k[0]).map((k) => [k[0], k[1] || '']);
      else if (el.dataset.k) d[el.dataset.k] = el.value;
      keep();
    });
    box.addEventListener('click', (e) => {
      const r = e.target.closest('.tfi'); if (!r) return; const i = +r.dataset.i;
      if (e.target.closest('[data-up]')) [d.items[i - 1], d.items[i]] = [d.items[i], d.items[i - 1]];
      else if (e.target.closest('[data-rm]')) d.items.splice(i, 1); else return;
      keep(); paint();
    });
    $('#tfAdd').onclick = () => { d.items.push(['', '', '', '']); keep(); paint(); $('.tfi:last-child input', box).focus(); };
    const nw = $('#tfNew'); if (nw) nw.onclick = () => { localStorage.removeItem(DRAFT); renderEdit(view, id); };
    $('#tfCancel').onclick = () => localStorage.removeItem(DRAFT);
    $('#tpf').onsubmit = (e) => {
      e.preventDefault();
      const c = pick(d); ['ko', 'en', 'subKo', 'subEn', 'endKo', 'endEn'].forEach((k) => { c[k] = (c[k] || '').trim(); });
      c.items = c.items.map((x) => x.map((s) => (s || '').trim())).filter((x) => x[0] || x[2]);
      if (!c.ko && !c.en) { UI.toast('제목을 적어 주세요.'); $('[data-k=ko]').focus(); return; }
      if (!c.items.length) { UI.toast('항목을 하나 이상 적어 주세요.'); return; }
      let to = id;
      if (t) put(t, { tip: c, text: c.ko || c.en }); else to = Store.addQuote({ kind: '비법', tip: c, text: c.ko || c.en, source: 'mine', liked: true }).id;
      localStorage.removeItem(DRAFT); UI.toast('비법을 저장했어요.'); location.replace('#/quotes/tips/' + encodeURIComponent(to));
    };
  }
  function render(view, a, b) {
    const id = (s) => { try { return decodeURIComponent(s); } catch (_) { return s; } };
    if (!a) renderList(view); else if (a === 'new') renderEdit(view); else if (a === 'edit' && b) renderEdit(view, id(b)); else renderOne(view, id(a));
  }
  window.Tips = { render, textOf, all };
})();
