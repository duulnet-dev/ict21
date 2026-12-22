/* 정창실 2.0 — 홈(시안 ①), 분류 목록(시안 ②), 별표·검색 */
(function () {
  const { esc, $, $$ } = UI;
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const GRADS = ['linear-gradient(135deg,#E3DEFF,#D7EEFF)', 'linear-gradient(135deg,#D5F5EA,#D7EEFF)', 'linear-gradient(135deg,#FFE3D6,#FFF3C8)', 'linear-gradient(135deg,#FFF3C8,#E3DEFF)',
    'linear-gradient(135deg,#E3F3FF,#D5F5EA)', 'linear-gradient(135deg,#E2F8F1,#FFF3C8)', 'linear-gradient(135deg,#FFF5D9,#FFE3D6)', 'linear-gradient(135deg,#E3DEFF,#FFE3EC)'];
  const LINKG = ['linear-gradient(135deg,#4FA8FF,#7B6CFF)', 'linear-gradient(135deg,#22C39A,#4FA8FF)', 'linear-gradient(135deg,#23263A,#5A6BFF)', 'linear-gradient(135deg,#8A63FF,#4FA8FF)'];
  const YTG = ['linear-gradient(135deg,#FF8A65,#FF5D7A)', 'linear-gradient(135deg,#B36BFF,#FF5D7A)'];
  // 기본 명언(저작권이 끝난 옛 문장, 번역은 새로 함). 내 명언이 생기면 그쪽을 먼저 보여요.
  const BASE_QUOTES = [
    ['천 리 길도 한 걸음부터 시작된다.', '노자, 『도덕경』'], ['배우고 때때로 익히면 또한 기쁘지 아니한가.', '공자, 『논어』'],
    ['오늘 할 수 있는 일을 내일로 미루지 마라.', '벤저민 프랭클린'], ['나 자신을 알라.', '델포이 신전의 글귀'],
    ['아는 것을 안다 하고, 모르는 것을 모른다 하는 것이 참으로 아는 것이다.', '공자, 『논어』'], ['시작이 반이다.', '아리스토텔레스'],
    ['물은 다투지 않으면서 만물을 이롭게 한다.', '노자, 『도덕경』'], ['우리가 반복하는 것이 곧 우리 자신이다.', '아리스토텔레스'],
  ];

  const hashN = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const iconOf = (m) => (m && (m.icon || ({ inbox: '📥' })[m.kind] || ({ '일기': '📔', '아이디어노트': '💡', '스크랩': '📎' })[m.name])) || '📁';
  const isMemo = (p) => p.menuId === Store.MEMO;
  const lockedMenu = (id) => { const m = Store.menu(id); return !!(m && m.locked); };
  const hrefOf = (p) => isMemo(p) ? '#/memo/' + p.id : p.menuId === Store.TODO ? '#/todo/i/' + p.id : '#/edit/' + p.id;
  const linkOf = (p) => p.url || ((/href="(https?:[^"]+)"/.exec(p.html || '') || [])[1]) || '';
  const isYT = (u) => /youtu\.?be/.test(u);
  function ago(iso) {
    const d = new Date(iso); const s = (Date.now() - d) / 1000;
    if (s < 90) return '방금';
    if (s < 3600) return Math.floor(s / 60) + '분 전';
    if (s < 86400 && d.getDate() === new Date().getDate()) return Math.floor(s / 3600) + '시간 전';
    const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86400000);
    if (days === 1) return '어제';
    if (days < 7) return days + '일 전';
    return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  }
  const shortDate = (iso) => { const d = new Date(iso); const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86400000); return days === 0 ? '오늘' : days === 1 ? '어제' : `${d.getMonth() + 1}/${d.getDate()}`; };
  function catChip(p) { const c = p.categoryId && Store.category(p.categoryId); return c ? `<span class="chipc"><i style="background:${esc(c.color || '#6A5CFF')}"></i>${esc(c.name)}</span>` : ''; }

  // ---- 카드(홈 ①, 카드 보기) ----
  function thumb(p) {
    const img = UI.firstImage(p.html);
    if (img) return `<div class="th img" style="background-image:url('${img}')"></div>`;
    const link = linkOf(p); const h = hashN(p.id);
    if (link && isYT(link)) return `<div class="th" style="background:${YTG[h % 2]}"><span class="play">▶</span></div>`;
    if (link) return `<div class="th" style="background:${LINKG[h % 4]}"><span class="site">🌐</span></div>`;
    if (isMemo(p) || p.menuId === Store.INBOX) return `<div class="th txt">“${esc(UI.excerpt(p.html, 40))}”</div>`;
    const em = p.starred ? '⭐' : p.kind === 'draw' ? '✏️' : (Store.menu(p.menuId) || {}).name === '아이디어노트' ? '💡' : '📄';
    return `<div class="th" style="background:${GRADS[h % GRADS.length]}"><div class="sheet"><i style="width:70%"></i><i style="width:92%"></i><i style="width:84%"></i></div><span class="em">${em}</span></div>`;
  }
  function metaOf(p, where) {
    const link = linkOf(p);
    if (where) return isMemo(p) ? '메모장' : p.menuId === Store.TODO ? '할 일' + (p.done ? ' · 했어요' : '') : esc((Store.menu(p.menuId) || {}).name || '');
    if (link) return (isYT(link) ? '유튜브' : '사이트') + ' · ' + ago(p.createdAt);
    return ago(p.updatedAt || p.createdAt) + (p.kind === 'draw' ? ' · 그리기' : '');
  }
  const card = (p, where) => `<a class="cardv" href="${hrefOf(p)}">${thumb(p)}<div class="bd">${catChip(p)}<b>${esc(p.title || UI.excerpt(p.html, 30) || '제목 없음')}</b><span class="m">${metaOf(p, where)}</span></div></a>`;
  function sec(title, list, all, note, empty, where) {
    return `<section class="sec"><div class="h"><h2>${esc(title)}</h2><span class="cnt">${list.length}</span>${note ? `<span class="note">· ${esc(note)}</span>` : ''}<span class="grow"></span>${all ? `<a class="all" href="${all}">모두 보기 ›</a>` : ''}</div>
      <div class="grid4">${list.length ? list.slice(0, 4).map((p) => card(p, where)).join('') : `<div class="empty4">${empty}</div>`}</div></section>`;
  }

  // ---- 오늘의 명언 띠 ----
  let qShift = 0; let pinnedText = null;
  function todaysQuote() {
    const mine = Store.quotes();
    // 기본 명언 + 내가 담은 명언(같은 문장은 한 번만)
    const fmt = (q) => ({ id: q.id, text: q.text, by: [q.author, q.work && `『${q.work}』`].filter(Boolean).join(', '), liked: q.liked });
    const byText = new Map(mine.map((q) => [q.text, q]));
    const baseSet = new Set(BASE_QUOTES.map((b) => b[0]));
    const pool = BASE_QUOTES.map(([text, by], i) => (byText.has(text) ? fmt(byText.get(text)) : { id: 'base-' + i, text, by, liked: false }))
      .concat(mine.filter((q) => !baseSet.has(q.text)).map(fmt));
    const day = Math.floor((Date.now() + 9 * 3600000) / 86400000);
    const pick = pool[(day + qShift) % pool.length];
    if (pinnedText) { const same = pool.find((q) => q.text === pinnedText); if (same) return same; }
    return pick;
  }
  function quoteBand() {
    const q = todaysQuote();
    return `<a class="qband" href="#/quotes" id="qband"><span class="k">오늘의 명언</span><span class="bar"></span>
      <span class="q">“${esc(q.text)}”</span><span class="a">${esc(q.by)}</span>
      <span class="bt"><button type="button" data-q="like" title="저장" class="${q.liked ? 'on' : ''}">${IC('heart', 14, 2, q.liked ? 'currentColor' : 'none')}</button><button type="button" data-q="next" title="다른 명언">${IC('refresh', 14, 2)}</button><button type="button" data-q="copy" title="복사">${IC('share', 14, 2)}</button></span>
      <span class="orb" aria-hidden="true"></span></a>`;
  }

  function greet() {
    const h = new Date().getHours();
    const name = Store.state.settings.userName;
    const hi = h < 5 ? '늦은 밤이에요' : h < 11 ? '좋은 아침이에요' : h < 17 ? '좋은 오후예요' : '좋은 저녁이에요';
    return `${hi}${name ? ', ' + esc(name) + '님' : ''} ${h >= 5 && h < 17 ? '☀️' : '🌙'}`;
  }

  // 담기: 글·링크를 수집함으로
  function capture(text) {
    text = text.trim(); if (!text) return;
    const url = /^https?:\/\/\S+$/.test(text) ? text : ((/https?:\/\/\S+/.exec(text) || [])[0] || '');
    const p = Store.newPost(Store.INBOX);
    const e = (t) => esc(t);
    const html = url ? text.split(url).map(e).join(`<a href="${e(url)}">${e(url)}</a>`) : e(text);
    let title = text.replace(url, '').trim().slice(0, 60);
    if (!title && url) { try { title = new URL(url).hostname.replace(/^www\./, ''); } catch (_) { title = url.slice(0, 60); } }
    Store.updatePost(p.id, { title, html: `<p>${html}</p>`, url: url || null, quick: true });
    UI.toast('수집함에 담았어요.');
  }
  function listen(input) {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) { UI.toast('이 기기에서는 말로 입력을 쓸 수 없어요.'); return; }
    const r = new R(); r.lang = 'ko-KR'; r.interimResults = false;
    r.onresult = (e) => { input.value = (input.value ? input.value + ' ' : '') + e.results[0][0].transcript; input.focus(); };
    r.onerror = () => UI.toast('말을 알아듣지 못했어요.');
    r.start(); UI.toast('말씀하세요…');
  }

  function renderHome(view) {
    const visible = Store.state.posts.filter((p) => !p.deletedAt && !lockedMenu(p.menuId) && p.menuId !== Store.TODO);
    const recent = visible.filter((p) => !isMemo(p) && p.menuId !== Store.INBOX).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    const inbox = Store.postsOf(Store.INBOX, 'new');
    const stars = visible.filter((p) => p.starred).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    const menus = Store.menus().filter((m) => !m.hidden && !m.locked && m.id !== Store.INBOX);
    const d = new Date();
    const firstDoc = menus[0];
    view.innerHTML = `<div class="hello"><div class="l"><h1>${greet()}</h1><span class="d">${d.getMonth() + 1}월 ${d.getDate()}일 ${DAYS[d.getDay()]} · 수집함 ${inbox.length}개</span></div>
        <form class="cap" id="capForm"><span class="s" aria-hidden="true">✦</span><input id="capIn" type="text" autocomplete="off" placeholder="떠오른 생각이나 링크·사진을 붙여넣고 Enter" aria-label="수집함에 담기"><span class="kbd">Ctrl Alt J</span><button type="button" class="mic" id="capMic" aria-label="말로 입력">${IC('mic', 16)}</button><button type="submit" class="go">담기</button></form></div>
      ${quoteBand()}
      ${Todo.homeCard()}
      ${sec('이어서 쓰기', recent.slice(0, 4), firstDoc ? '#/menu/' + firstDoc.id : '', '', '아직 쓴 글이 없어요. 위쪽 「+ 새 글」로 시작해 보세요.')}
      ${sec('수집함', inbox, '#/menu/' + Store.INBOX, '주말에 정리해요', '떠오르는 생각을 위 칸에 적고 Enter를 누르면 여기에 모여요.')}
      ${sec('별표', stars, '#/star', '', '글이나 메모에서 ☆를 누르면 여기에 모여요.', true)}
      ${menus.map((m) => sec(m.name, Store.postsOf(m.id, 'new'), '#/menu/' + m.id, '', `<a href="#/new/${m.id}" style="color:var(--v);font-weight:600">첫 글 쓰기</a>`)).join('')}`;
    $('#capForm').onsubmit = (e) => { e.preventDefault(); const i = $('#capIn'); if (!i.value.trim()) return; capture(i.value); i.value = ''; App.renderNav(); renderHome(view); };
    $('#capIn').addEventListener('paste', (e) => {
      const f = Array.from(e.clipboardData.files || []).find((x) => /^image\//.test(x.type));
      if (!f) return; e.preventDefault();
      const r = new FileReader(); r.onload = () => { const p = Store.newPost(Store.INBOX); Store.updatePost(p.id, { title: '붙여넣은 사진', html: `<p><img src="${r.result}"></p>`, quick: true }); UI.toast('사진을 수집함에 담았어요.'); App.renderNav(); renderHome(view); }; r.readAsDataURL(f);
    });
    $('#capMic').onclick = () => listen($('#capIn'));
    Todo.bindHome(view, () => renderHome(view));
    $('#qband').addEventListener('click', (e) => {
      const b = e.target.closest('[data-q]'); if (!b) return;
      e.preventDefault(); e.stopPropagation();
      const q = todaysQuote();
      if (b.dataset.q === 'next') { qShift++; pinnedText = null; renderHome(view); return; }
      if (b.dataset.q === 'copy') { navigator.clipboard && navigator.clipboard.writeText(`“${q.text}” ${q.by}`).then(() => UI.toast('복사했어요.')); return; }
      if (b.dataset.q === 'like') {
        pinnedText = q.text; if (q.id.startsWith('base-')) { const [text, by] = BASE_QUOTES[+q.id.slice(5)]; Store.addQuote({ text, author: by, source: 'public', liked: true }); UI.toast('명언 보관함에 담았어요.'); }
        else Store.updateQuote(q.id, { liked: !q.liked });
        renderHome(view);
      }
    });
  }

  // ---- 분류 목록 ② ----
  const L = { menuId: null, sel: new Set(), q: '', tag: '', period: '', order: 'manual', layout: localStorage.getItem('jcs2-layout') || 'two', per: +(localStorage.getItem('jcs2-per') || 12), page: 1 };
  const PERIODS = [['', '기간 전체'], ['7', '최근 7일'], ['30', '최근 30일'], ['year', '올해']];
  const ORDERS = [['manual', '순서: 직접 정하기'], ['new', '순서: 최신순'], ['old', '순서: 오래된순'], ['name', '순서: 이름순']];

  function filtered(menuId, catId) {
    let list = Store.postsOf(menuId, L.order === 'new' || L.order === 'old' ? L.order : null);
    if (L.order === 'name') list = list.slice().sort((a, b) => (a.title || '').localeCompare(b.title || '', 'ko'));
    list = Store.inCategory(list, catId === 'none' ? null : catId);
    if (L.q) { const q = L.q.toLowerCase(); list = list.filter((p) => ((p.title || '') + ' ' + UI.excerpt(p.html, 400)).toLowerCase().includes(q)); }
    if (L.tag) list = list.filter((p) => (p.tags || []).includes(L.tag));
    if (L.period) {
      const from = L.period === 'year' ? new Date(new Date().getFullYear(), 0, 1).getTime() : Date.now() - (+L.period) * 86400000;
      list = list.filter((p) => new Date(p.createdAt).getTime() >= from);
    }
    return list;
  }
  // 보이는 몇 개의 순서만 바뀌어도 메뉴 전체 순서에 끼워 넣어요
  function applyOrder(menuId, subsetIds) {
    const full = Store.postsOf(menuId).map((p) => p.id);
    const set = new Set(subsetIds);
    const slots = full.map((id, i) => (set.has(id) ? i : -1)).filter((i) => i >= 0);
    slots.forEach((slot, k) => { full[slot] = subsetIds[k]; });
    Store.reorderPosts(full);
  }
  function moveIds(list, ids, how, to) {
    let order = list.map((p) => p.id);
    const pick = order.filter((id) => ids.includes(id));
    if (how === 'top' || how === 'bottom' || how === 'to') {
      const rest = order.filter((id) => !ids.includes(id));
      const at = how === 'top' ? 0 : how === 'bottom' ? rest.length : Math.max(0, Math.min(rest.length, to));
      order = rest.slice(0, at).concat(pick, rest.slice(at));
    } else {
      const up = how === 'up';
      const idx = order.map((id, i) => (ids.includes(id) ? i : -1)).filter((i) => i >= 0);
      if (up ? idx[0] === 0 : idx[idx.length - 1] === order.length - 1) return null;
      (up ? idx : idx.reverse()).forEach((i) => { const j = up ? i - 1 : i + 1; [order[i], order[j]] = [order[j], order[i]]; });
    }
    return order;
  }

  function chooseCategory(menuId, count) {
    const tree = Store.categoryTree(menuId);
    const row = (c, sub) => `<label style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;${sub ? 'margin-left:22px;' : ''}cursor:pointer"><input type="radio" name="c" value="${c.id}"><i style="width:9px;height:9px;border-radius:3px;background:${esc(c.color)}"></i>${esc(c.name)}</label>`;
    return UI.modal({
      title: `${count}개를 어느 분류로 옮길까요?`,
      body: `<div style="display:flex;flex-direction:column;max-height:50vh;overflow:auto">${tree.map((n) => row(n.cat) + n.children.map((k) => row(k, true)).join('')).join('')}<label style="display:flex;align-items:center;gap:8px;padding:8px 10px;cursor:pointer;color:var(--muted)"><input type="radio" name="c" value="none"><i style="width:9px;height:9px;border-radius:3px;background:#B8BBD0"></i>분류 없음</label></div>`,
      buttons: [{ label: '취소', value: null }, { label: '옮기기', kind: 'primary', value: (root) => ($('input:checked', root) || {}).value || null }],
    });
  }

  function itemRow(p, n, manual) {
    const draw = p.kind === 'draw';
    const prev = UI.excerpt(p.html, 40) || (draw ? '그리기' : '내용 없음');
    return `<div class="li${L.sel.has(p.id) ? ' sel' : ''}" data-sort-id="${p.id}" tabindex="-1">
      ${manual ? `<span class="grip handle" role="button" tabindex="0" aria-label="끌어서 순서 바꾸기 (화살표 키)">${IC('grip', 16)}</span>` : ''}
      <button type="button" class="no" data-no="${n}" title="번호를 바꾸면 그 자리로 옮겨져요" ${manual ? '' : 'disabled'}>${String(n).padStart(2, '0')}</button>
      <span class="cb${L.sel.has(p.id) ? ' on' : ''}" role="checkbox" aria-checked="${L.sel.has(p.id)}" tabindex="0" data-sel aria-label="선택"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></span>
      <span class="kd${draw ? ' draw' : ''}">${IC(draw ? 'pen' : 'doc', 14)}</span>
      <a class="tx" href="${hrefOf(p)}"><b>${esc(p.title || '제목 없음')}</b><span>${esc(prev)} · <span style="font-family:Inter">${shortDate(p.createdAt)}</span></span></a>
      <button type="button" class="st${p.starred ? ' on' : ''}" data-star title="별표">${IC('star', 14, 1.8, p.starred ? 'currentColor' : 'none')}</button>
      ${manual ? `<span class="ud"><button type="button" data-mv="up" title="위로">${IC('up', 15, 2.2)}</button><button type="button" data-mv="down" title="아래로">${IC('down', 15, 2.2)}</button></span>` : ''}
      <button type="button" class="tr" data-del title="삭제(휴지통으로)">${IC('trash', 15)}</button></div>`;
  }

  function renderMenu(view, menuId, catId) {
    const m = Store.menu(menuId);
    if (!m) { location.hash = '#/'; return; }
    if (L.menuId !== menuId + '/' + (catId || '')) { L.menuId = menuId + '/' + (catId || ''); L.sel.clear(); L.q = ''; L.tag = ''; L.period = ''; L.page = 1; }
    const cat = catId && catId !== 'none' ? Store.category(catId) : null;
    if (catId && catId !== 'none' && !cat) { location.hash = '#/menu/' + menuId; return; }
    const all = Store.postsOf(menuId);
    const list = filtered(menuId, catId);
    for (const id of Array.from(L.sel)) if (!list.find((p) => p.id === id)) L.sel.delete(id);
    const manual = L.order === 'manual';
    const pages = Math.max(1, Math.ceil(list.length / L.per));
    L.page = Math.min(L.page, pages);
    const start = (L.page - 1) * L.per;
    const shown = list.slice(start, start + L.per);
    const tree = Store.categoryTree(menuId);
    const none = Store.inCategory(all, null).length;
    const activeTop = cat ? (cat.parentId ? Store.category(cat.parentId) : cat) : null;
    const chip = (href, name, color, n, on) => `<a class="chp${on ? ' on' : ''}" href="${href}"><i style="background:${esc(color)}"></i>${esc(name)}<span class="k">${n}</span></a>`;
    const base = '#/menu/' + menuId;
    const kids = activeTop ? Store.categoriesOf(menuId, activeTop.id) : [];
    const tags = Array.from(new Set(all.flatMap((p) => p.tags || []))).sort();
    const title = catId === 'none' ? '분류 없음' : cat ? cat.name : m.name;
    const color = catId === 'none' ? '#B8BBD0' : cat ? cat.color : null;
    const rows = Math.ceil(shown.length / 2);
    view.innerHTML = `<div class="ph"><div><div class="crumb">${iconOf(m)} ${esc(m.name)}${cat && cat.parentId ? ` <span style="opacity:.5">›</span> ${esc(Store.category(cat.parentId).name)}` : ''}${catId ? ` <span style="opacity:.5">›</span> ${esc(title)}` : ''}</div>
        <h1>${color ? `<i class="sw" style="background:${esc(color)}"></i>` : ''}${esc(title)} <span class="cn">${list.length}</span></h1></div>
        <div class="acts"><button type="button" class="bt-o" id="catManage">${IC('folder', 14)} 분류 관리</button><a class="bt-g" href="#/new/${menuId}${cat ? '/' + cat.id : ''}">+ 새 글</a></div></div>
      <div class="chips">${chip(base, '전체', '#23263A', all.length, !catId)}${tree.map((nd) => chip(base + '/c/' + nd.cat.id, nd.cat.name, nd.cat.color, Store.inCategory(all, nd.cat.id).length, activeTop && activeTop.id === nd.cat.id)).join('')}${tree.length && none ? chip(base + '/c/none', '분류 없음', '#B8BBD0', none, catId === 'none') : ''}<button type="button" class="chp add" id="chipAdd">+ 분류 추가</button></div>
      ${kids.length ? `<div class="chips" style="margin-top:-12px;padding-left:12px">${kids.map((k) => chip(base + '/c/' + k.id, k.name, k.color, Store.inCategory(all, k.id).length, cat && cat.id === k.id)).join('')}</div>` : ''}
      <div class="fbar"><label class="fsearch">${IC('search', 14)}<input type="search" id="lq" value="${esc(L.q)}" placeholder="${esc(title)} 안에서 찾기"></label>
        <select class="fsel" id="ltag" aria-label="태그"><option value="">태그 전체</option>${tags.map((t) => `<option ${L.tag === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
        <select class="fsel" id="lper" aria-label="기간">${PERIODS.map(([v, t]) => `<option value="${v}" ${L.period === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <span class="grow"></span>
        <select class="ordp" id="lord" aria-label="순서">${ORDERS.map(([v, t]) => `<option value="${v}" ${L.order === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <div class="seg" role="group" aria-label="보기">${[['two', '2단 목록'], ['one', '1단 목록'], ['cards', '카드']].map(([v, t]) => `<button type="button" data-lay="${v}" class="${L.layout === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      ${L.sel.size ? `<div class="selb"><b>${L.sel.size}개 선택</b><span class="bar">|</span>
        ${manual ? `<button type="button" data-bulk="top">${IC('top', 13, 2)} 맨 위로</button><button type="button" data-bulk="up">${IC('up', 13, 2)} 위로</button><button type="button" data-bulk="down">${IC('down', 13, 2)} 아래로</button>` : ''}
        <button type="button" data-bulk="cat">${IC('folder', 13, 2)} 분류 옮기기</button><button type="button" class="plain" data-bulk="copy">복사</button><button type="button" class="plain" data-bulk="star">별표</button>
        <span class="grow"></span><button type="button" class="del" data-bulk="del">${IC('trash', 13)} 삭제</button><button type="button" class="plain" data-bulk="clear" aria-label="선택 풀기" style="opacity:.6">✕</button></div>` : ''}
      ${!list.length ? `<div class="empty4">${L.q || L.tag || L.period ? '조건에 맞는 글이 없어요.' : `아직 글이 없어요. <a href="#/new/${menuId}${cat ? '/' + cat.id : ''}" style="color:var(--v);font-weight:600">첫 글 쓰기</a>`}</div>`
        : L.layout === 'cards' ? `<div class="lgrid cards">${shown.map((p) => card(p)).join('')}</div>`
        : `<div class="lgrid ${L.layout === 'one' ? 'one' : 'two'}" id="lgrid" style="--rows:${rows}">${shown.map((p, i) => itemRow(p, start + i + 1, manual)).join('')}</div>`}
      <div class="lfoot"><span>${manual ? '끌기 · ↑↓ 화살표 · 번호 바꾸기로 순서를 정해요. 키보드: Alt+↑ / Alt+↓, Delete 삭제(휴지통으로)' : '순서를 직접 정하려면 「순서: 직접 정하기」를 고르세요.'}</span>
        <span style="display:flex;align-items:center;gap:8px">한 쪽에 <select class="fsel" id="lpp">${[12, 24, 48].map((n) => `<option value="${n}" ${L.per === n ? 'selected' : ''}>${n}개</option>`).join('')}</select>
        <span class="pages"><button type="button" data-pg="${L.page - 1}" ${L.page <= 1 ? 'disabled' : ''} aria-label="이전 쪽">‹</button>${Array.from({ length: pages }, (_, i) => `<button type="button" data-pg="${i + 1}" class="${L.page === i + 1 ? 'on' : ''}">${i + 1}</button>`).join('')}<button type="button" data-pg="${L.page + 1}" ${L.page >= pages ? 'disabled' : ''} aria-label="다음 쪽">›</button></span></span></div>`;

    const again = () => { App.renderNav(); renderMenu(view, menuId, catId); };
    const reorder = (how, ids, to) => { const o = moveIds(list, ids, how, to); if (o) { applyOrder(menuId, o); again(); } };
    const del = (ids) => { Store.trashPosts(ids); ids.forEach((id) => L.sel.delete(id)); UI.toast(`${ids.length}개를 휴지통으로 옮겼어요.`); again(); };
    $('#catManage').onclick = () => CatManage.open(menuId, again);
    $('#chipAdd').onclick = () => CatManage.open(menuId, again, true);
    let qt; $('#lq').oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { L.q = e.target.value.trim(); L.page = 1; renderMenu(view, menuId, catId); const i = $('#lq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
    $('#ltag').onchange = (e) => { L.tag = e.target.value; L.page = 1; again(); };
    $('#lper').onchange = (e) => { L.period = e.target.value; L.page = 1; again(); };
    $('#lord').onchange = (e) => { L.order = e.target.value; again(); };
    $('#lpp').onchange = (e) => { L.per = +e.target.value; localStorage.setItem('jcs2-per', L.per); L.page = 1; again(); };
    $$('[data-lay]', view).forEach((b) => { b.onclick = () => { L.layout = b.dataset.lay; localStorage.setItem('jcs2-layout', L.layout); again(); }; });
    $$('[data-pg]', view).forEach((b) => { b.onclick = () => { L.page = +b.dataset.pg; again(); window.scrollTo(0, 0); }; });
    $$('[data-bulk]', view).forEach((b) => {
      b.onclick = async () => {
        const ids = list.filter((p) => L.sel.has(p.id)).map((p) => p.id);
        const k = b.dataset.bulk;
        if (k === 'clear') { L.sel.clear(); again(); }
        else if (k === 'top' || k === 'up' || k === 'down') reorder(k, ids);
        else if (k === 'cat') { const c = await chooseCategory(menuId, ids.length); if (c) { Store.setCategory(ids, c === 'none' ? null : c); UI.toast('분류를 옮겼어요.'); again(); } }
        else if (k === 'copy') { const to = await UI.chooseMenu(`${ids.length}개를 어디에 복사할까요?`); if (to) { Store.copyPosts(ids, to); UI.toast(`${Store.menu(to).name}에 복사했어요.`); again(); } }
        else if (k === 'star') { const on = !ids.every((id) => Store.post(id).starred); ids.forEach((id) => Store.updatePost(id, { starred: on })); again(); }
        else if (k === 'del') del(ids);
      };
    });
    const grid = $('#lgrid');
    if (!grid) return;
    if (manual) Sortable(grid, (ids) => { applyOrder(menuId, ids); again(); });
    grid.addEventListener('click', (e) => {
      const li = e.target.closest('.li'); if (!li) return;
      const id = li.dataset.sortId;
      if (e.target.closest('[data-sel]')) { L.sel.has(id) ? L.sel.delete(id) : L.sel.add(id); again(); return; }
      if (e.target.closest('[data-star]')) { Store.updatePost(id, { starred: !Store.post(id).starred }); again(); return; }
      if (e.target.closest('[data-del]')) { del([id]); return; }
      const mv = e.target.closest('[data-mv]'); if (mv) { reorder(mv.dataset.mv, [id]); return; }
      const no = e.target.closest('[data-no]');
      if (no && manual) {
        $$('.numpop', view).forEach((x) => x.remove());
        const pop = document.createElement('div'); pop.className = 'numpop';
        pop.innerHTML = `<div class="h">몇 번째로 옮길까요?</div><form class="r"><input type="number" min="1" max="${list.length}" value="${no.dataset.no}" aria-label="옮길 번호"><button type="submit" class="bt-d" style="height:34px;padding:0 12px;font-size:12px">이동</button></form><div class="f"><button type="button" data-to="top">맨 위로</button>·<button type="button" data-to="bottom">맨 아래로</button></div>`;
        li.appendChild(pop);
        const inp = $('input', pop); inp.focus(); inp.select();
        $('form', pop).onsubmit = (ev) => { ev.preventDefault(); const n = parseInt(inp.value, 10); if (n >= 1) reorder('to', [id], n - 1); };
        pop.addEventListener('click', (ev) => { const t = ev.target.closest('[data-to]'); if (t) reorder(t.dataset.to, [id]); ev.stopPropagation(); });
        const off = (ev) => { if (!pop.contains(ev.target)) { pop.remove(); document.removeEventListener('pointerdown', off, true); } };
        setTimeout(() => document.addEventListener('pointerdown', off, true), 0);
      }
    });
    grid.addEventListener('keydown', (e) => {
      const li = e.target.closest('.li'); if (!li) return;
      const id = li.dataset.sortId;
      if (e.target.matches('[data-sel]') && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); L.sel.has(id) ? L.sel.delete(id) : L.sel.add(id); again(); return; }
      if (manual && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); reorder(e.key === 'ArrowUp' ? 'up' : 'down', L.sel.size ? Array.from(L.sel) : [id]); return; }
      if (e.key === 'Delete' && !e.target.matches('input')) { e.preventDefault(); del(L.sel.size ? Array.from(L.sel) : [id]); }
    });
  }

  // ---- 별표·검색 (카드로) ----
  function cardsPage(view, crumb, title, list, empty) {
    view.innerHTML = `<div class="ph"><div><div class="crumb">${crumb}</div><h1>${title} <span class="cn">${list.length}</span></h1></div></div>
      <div class="grid4">${list.length ? list.map((p) => card(p, true)).join('') : `<div class="empty4">${empty}</div>`}</div>`;
  }
  function renderStar(view) {
    const list = Store.state.posts.filter((p) => !p.deletedAt && p.starred && !lockedMenu(p.menuId) && p.menuId !== Store.TODO).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    cardsPage(view, '⭐ 보관함', '별표', list, '글이나 메모에서 ☆를 누르면 여기에 모여요.');
  }
  function renderSearch(view, q) {
    const tag = q.startsWith('#') ? q.slice(1) : null;
    const list = (tag ? Store.state.posts.filter((p) => !p.deletedAt && (p.tags || []).includes(tag)) : Store.search(q)).filter((p) => !lockedMenu(p.menuId));
    cardsPage(view, '🔍 찾기', `“${esc(q)}”`, list, '찾는 글이 없어요.');
  }


  // ---- 오늘의 명언 ⑧ ----
  let qFilter = null;
  async function addQuoteFlow(after) {
    const tree = Store.categoryTree(Store.QUOTES);
    const opts = tree.map((n) => `<option value="${n.cat.id}">${esc(n.cat.name)}</option>` + n.children.map((k) => `<option value="${k.id}">　${esc(n.cat.name)} › ${esc(k.name)}</option>`).join('')).join('');
    const r = await UI.modal({
      title: '내 명언 추가',
      body: `<form style="display:flex;flex-direction:column;gap:10px"><label class="field">문장<textarea name="t" rows="3" style="font-family:var(--serif);font-size:15px" required></textarea></label>
        <label class="field">누가 (없으면 비워 두세요)<input name="a" maxlength="40"></label><label class="field">책·작품<input name="w" maxlength="40"></label>
        <label class="field">분류<select name="c"><option value="">분류 없음</option>${opts}</select></label>
        <p class="desc" style="margin:0;font-size:12px;color:var(--muted)">저작권이 끝난 옛 문장, 직접 쓴 문장, 새로 번역한 문장만 담아 주세요.</p></form>`,
      buttons: [{ label: '취소', value: null }, { label: '담기', kind: 'primary', value: (root) => ({ t: $('[name=t]', root).value.trim(), a: $('[name=a]', root).value.trim(), w: $('[name=w]', root).value.trim(), c: $('[name=c]', root).value || null }) }],
    });
    if (!r || !r.t) return;
    const c = r.c && Store.category(r.c);
    Store.addQuote({ text: r.t, author: r.a, work: r.w, categoryId: r.c, kind: c ? (c.parentId ? Store.category(c.parentId).name : c.name) : '명언', source: 'mine', liked: true });
    UI.toast('명언을 담았어요.'); after();
  }
  function renderQuotes(view) {
    const q = todaysQuote(); const d = new Date();
    const all = Store.quotes();
    const liked = all.filter((x) => x.liked);
    if (qFilter === null) qFilter = liked.length ? 'liked' : 'all';
    const tops = Store.categoriesOf(Store.QUOTES, null);
    let shown = qFilter === 'liked' ? liked : qFilter === 'mine' ? all.filter((x) => x.source === 'mine') : qFilter === 'all' ? all : Store.inCategory(all, qFilter);
    const catName = (x) => { const c = x.categoryId && Store.category(x.categoryId); return c ? c.name : x.kind || '명언'; };
    const chip = (k, t, n) => `<button type="button" class="pill${qFilter === k ? ' dark' : ''}" data-qf="${k}">${esc(t)}${n != null ? ' ' + n : ''}</button>`;
    view.innerHTML = `<div class="ph"><div><div class="crumb">매일 아침 하나씩, 홈에도 보여요</div><h1>오늘의 명언</h1></div><button type="button" class="bt-d" id="qAdd">+ 내 명언 추가</button></div>
      <div class="qhero"><span class="o1"></span><span class="o2"></span>
        <div class="dt">${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${DAYS[d.getDay()]}요일</div><div class="mk">“</div>
        <p>${esc(q.text)}</p><div class="by"><span></span>${esc(q.by)}</div>
        <div class="bts"><button type="button" data-qh="like">${IC('heart', 14, 2, q.liked ? 'currentColor' : 'none')} ${q.liked ? '담았어요' : '마음에 담기'}</button><button type="button" data-qh="next">${IC('refresh', 14, 2)} 다른 명언</button><button type="button" data-qh="copy">${IC('share', 14, 2)} 복사</button><button type="button" data-qh="diary">${IC('pen', 14, 2)} 오늘 일기에 쓰기</button></div></div>
      <div class="qbar"><b>마음에 담은 명언</b>${chip('liked', '담은 것', liked.length)}${chip('all', '전체', all.length)}${tops.map((c) => chip(c.id, '#' + c.name)).join('')}${chip('mine', '내가 쓴 명언')}<span class="grow"></span><span class="n">명언 목록 ${all.length || BASE_QUOTES.length}개 · 매일 자동으로 바뀌어요</span></div>
      <div class="qgrid">${shown.length ? shown.map((x) => `<div class="qcard" data-qid="${x.id}"><span class="c">#${esc(catName(x))}</span><p>“${esc(x.text)}”</p><div class="f"><span>${esc([x.author, x.work && '『' + x.work + '』'].filter(Boolean).join(', '))}</span><button type="button" data-ql="${x.id}" class="${x.liked ? 'on' : ''}" title="${x.liked ? '담기 빼기' : '마음에 담기'}">${IC('heart', 14, 2, x.liked ? 'currentColor' : 'none')}</button></div></div>`).join('') : `<div class="empty4">${qFilter === 'liked' ? '위 명언에서 「마음에 담기」를 누르면 여기에 모여요.' : '아직 없어요. 「+ 내 명언 추가」로 담아 보세요.'}</div>`}</div>`;
    const again = () => renderQuotes(view);
    $('#qAdd').onclick = () => addQuoteFlow(again);
    $$('[data-qf]', view).forEach((b) => { b.onclick = () => { qFilter = b.dataset.qf; again(); }; });
    $$('[data-ql]', view).forEach((b) => { b.onclick = () => { const x = all.find((y) => y.id === b.dataset.ql); Store.updateQuote(x.id, { liked: !x.liked }); again(); }; });
    $$('[data-qh]', view).forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.qh;
        if (k === 'next') { qShift++; pinnedText = null; again(); }
        else if (k === 'copy') navigator.clipboard && navigator.clipboard.writeText(`“${q.text}” ${q.by}`).then(() => UI.toast('복사했어요.'));
        else if (k === 'like') { pinnedText = q.text; if (q.id.startsWith('base-')) { const [text, by] = BASE_QUOTES[+q.id.slice(5)]; Store.addQuote({ text, author: by, source: 'public', liked: true }); } else Store.updateQuote(q.id, { liked: !q.liked }); again(); }
        else if (k === 'diary') {
          const dm = Store.menus().find((m) => m.locked) || Store.menus().find((m) => m.name === '일기');
          if (!dm) { UI.toast('일기 메뉴가 없어요.'); return; }
          const p = Store.newPost(dm.id); Store.updatePost(p.id, { title: `${d.getMonth() + 1}월 ${d.getDate()}일`, html: `<blockquote><p>“${esc(q.text)}” — ${esc(q.by)}</p></blockquote><p></p>` });
          location.hash = '#/edit/' + p.id;
        }
      };
    });
  }

  window.Home = { renderHome, renderMenu, renderSearch, renderStar, renderQuotes, iconOf, card };
})();
