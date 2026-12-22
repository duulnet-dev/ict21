/* 정창실 2.0 — 앱 시작, 위쪽 바·사이드바(시안 공통), 화면 이동 */
(function () {
  const { esc, $, $$ } = UI;
  let route = '';
  const CHEV = (open) => `<svg class="chev${open ? ' open' : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>`;

  // 지금 보고 있는 메뉴와 분류 (#/menu/메뉴ID/c/분류ID, #/edit/글ID)
  function current() {
    const p = route.slice(2).split('/');
    if (p[0] === 'menu') return { menuId: p[1], catId: p[2] === 'c' ? p[3] : undefined };
    if (p[0] === 'new') return { menuId: p[1], catId: p[2] };
    if (p[0] === 'edit' && Store.post(p[1])) { const x = Store.post(p[1]); return { menuId: x.menuId, catId: x.categoryId || undefined, editing: true }; }
    if (p[0] === 'memo') return { menuId: Store.MEMO, catId: p[1] === 'c' ? p[2] : undefined };
    return {};
  }
  const diaryMenu = () => Store.menus().find((m) => m.locked) || Store.menus().find((m) => m.name === '일기');

  function tree(menuId, cur, items) {
    const count = (id) => Store.inCategory(items, id).length;
    const base = menuId === Store.MEMO ? '#/memo/c/' : `#/menu/${menuId}/c/`;
    const rows = Store.categoryTree(menuId).map((n) => {
      const kidsOpen = n.children.some((k) => k.id === cur.catId) || n.cat.id === cur.catId;
      const r = (c, sub, hasKids) => `<a class="ti${sub ? ' sub' : ''}${cur.catId === c.id ? ' on' : ''}" href="${base}${c.id}">${hasKids ? CHEV(kidsOpen) : '<span class="sp"></span>'}<i class="sw" style="background:${esc(c.color || '#6A5CFF')}"></i><span class="n">${esc(c.name)}</span><span class="k">${count(c.id)}</span></a>`;
      return r(n.cat, false, n.children.length) + (kidsOpen ? n.children.map((k) => r(k, true)).join('') : '');
    }).join('');
    const none = count(null);
    return `<div class="tree">${rows}${Store.categoriesOf(menuId).length && none ? `<a class="ti${cur.catId === 'none' ? ' on' : ''}" href="${base}none"><span class="sp"></span><i class="sw" style="background:#B8BBD0"></i><span class="n">분류 없음</span><span class="k">${none}</span></a>` : ''}<button type="button" class="ti add" data-add-cat="${menuId}">+ 분류 추가</button></div>`;
  }

  function renderNav() {
    const cur = current();
    const r = route || '#/';
    const item = (href, icon, name, count, on, expandable, open, extra) => `<a class="ni${on ? ' on' : ''}${open && !on ? ' open' : ''}" href="${href}"${extra || ''}>${expandable ? CHEV(open) : '<span class="sp"></span>'}<span class="e" aria-hidden="true">${icon}</span><span class="n">${esc(name)}</span>${count ? `<span class="c">${count}</span>` : ''}</a>`;
    const menus = Store.menus().filter((m) => !m.hidden);
    let todoDone = false;
    const todoItem = () => item('#/todo', '✅', '할 일', Todo.todayLeft() || '', r.startsWith('#/todo'), false);
    let html = item('#/', '🏠', '홈', '', r === '#/', false);
    menus.forEach((m) => {
      const posts = Store.postsOf(m.id);
      const open = cur.menuId === m.id && !m.locked;
      const on = r === '#/menu/' + m.id;
      html += `<div data-sort-id="${m.id}">${item(m.locked ? '#/menu/' + m.id : '#/menu/' + m.id, Home.iconOf(m), m.name, posts.length || '', on, !m.locked, open)}${open ? tree(m.id, cur, posts) : ''}</div>`;
      if (m.kind === 'inbox') { html += todoItem(); todoDone = true; }
    });
    if (!todoDone) html = html.replace(/^(<a[^>]*>.*?<\/a>)/, (x) => x + todoItem());
    const memos = Store.memos();
    const memoOpen = cur.menuId === Store.MEMO;
    html += item('#/memo', '🗒️', '메모장', memos.length || '', r === '#/memo', true, memoOpen) + (memoOpen ? tree(Store.MEMO, cur, memos) : '');
    const stars = Store.state.posts.filter((p) => !p.deletedAt && p.starred && p.menuId !== Store.TODO && !(Store.menu(p.menuId) || {}).locked).length;
    html += item('#/star', '⭐', '별표', stars || '', r === '#/star', false);
    html += item('#/quotes', '✨', '오늘의 명언', '', r.startsWith('#/quotes'), false);
    html += item('#/settings/trash', '🗑️', '휴지통', Store.trash().length || '', r === '#/settings/trash', false);
    $('#navList').innerHTML = html;

    const diary = diaryMenu();
    $('#diaryCard').hidden = !diary;
    if (diary) {
      $('#diaryCard').href = '#/new/' + diary.id;
      const today = new Date().toDateString();
      const wrote = Store.postsOf(diary.id).some((p) => new Date(p.createdAt).toDateString() === today);
      const d = new Date();
      $('#diaryCardSub').textContent = `${d.getMonth() + 1}월 ${d.getDate()}일 · ${wrote ? '오늘 썼어요' : '아직 안 썼어요'}`;
      if (wrote) $('#diaryCard').href = '#/menu/' + diary.id;
    }
    // 태그: 많이 쓴 순서로 8개
    const tc = {};
    Store.state.posts.forEach((p) => { if (!p.deletedAt && !(Store.menu(p.menuId) || {}).locked) (p.tags || []).forEach((t) => { tc[t] = (tc[t] || 0) + 1; }); });
    const tags = Object.keys(tc).sort((a, b) => tc[b] - tc[a]).slice(0, 8);
    $('#tagBox').hidden = !tags.length;
    $('#tagList').innerHTML = tags.map((t, i) => `<a class="tag tg${i % 5}" href="#/search/${encodeURIComponent('#' + t)}">#${esc(t)}</a>`).join('');
    $('#lockNow').hidden = !Store.state.settings.pinHash;
  }

  async function addCategoryFlow(menuId) { CatManage.open(menuId, () => { renderNav(); go(true); }, true); }
  // 「+ 새 글」: 지금 보는 메뉴(없으면 첫 문서형 메뉴)에, 보고 있는 분류로
  function newPostFlow() {
    const cur = current();
    const m = (cur.menuId && Store.menu(cur.menuId)) || Store.menus().find((x) => x.kind === 'doc' && !x.locked && !x.hidden) || Store.menus()[0];
    if (!m) return;
    location.hash = '#/new/' + m.id + (cur.catId && cur.catId !== 'none' && cur.menuId === m.id ? '/' + cur.catId : '');
  }
  async function addMenuFlow() {
    const name = await UI.ask('새 메뉴', '메뉴 이름', '', '추가');
    if (!name) return;
    const m = Store.addMenu(name); renderNav(); UI.toast(`「${m.name}」 메뉴를 만들었어요.`);
    location.hash = '#/menu/' + m.id;
  }

  // 오늘의 명언(시안 ⑧)은 2차에서 만들어요 — 그동안은 보관함 목록만
  function renderQuotesSoon(view) {
    const qs = Store.quotes();
    view.innerHTML = `<div class="ph"><div><div class="crumb">매일 아침 하나씩, 홈에도 보여요</div><h1>오늘의 명언 <span class="cn">${qs.length}</span></h1></div></div>
      <div class="grid4" style="grid-template-columns:repeat(3,minmax(0,1fr))">${qs.length ? qs.map((q) => `<div class="cardv" style="padding:16px 18px;gap:10px"><p style="margin:0;font-family:var(--serif);font-size:15px;line-height:1.6;letter-spacing:-0.02em">“${esc(q.text)}”</p><span class="m">${esc(q.author || '')}</span></div>`).join('') : '<div class="empty4">홈의 명언 띠에서 ♡를 누르면 여기에 모여요. 명언 화면은 곧 시안대로 만들어요.</div>'}</div>`;
  }

  // 잠긴 메뉴(일기 등) 안인지: 들어갈 때 따로 4자리
  const lockedId = (id) => { const m = Store.menu(id); return !!(m && m.locked); };
  const inDiary = (r) => { const p = (r || '').slice(2).split('/'); return (p[0] === 'menu' || p[0] === 'new') ? lockedId(p[1]) : p[0] === 'edit' && !!Store.post(p[1]) && lockedId(Store.post(p[1]).menuId); };

  async function go(keep) {
    const prev = route; route = location.hash || '#/';
    if (!keep && (prev.startsWith('#/edit/') || prev.startsWith('#/new/'))) Editor.leave();
    if (prev.startsWith('#/memo') && !(location.hash || '').startsWith('#/memo')) Memo.leave();
    if (prev.startsWith('#/todo') && !(location.hash || '').startsWith('#/todo')) Todo.leave();
    $('#app').classList.remove('side-open');
    // 일기: 들어갈 때 따로 4자리, 나가면 다시 잠금
    if (inDiary(route)) {
      if (!(await Lock.diaryUnlock())) { history.replaceState(null, '', inDiary(prev) || !prev ? '#/' : prev); route = location.hash || '#/'; }
    } else if (inDiary(prev)) Lock.diaryClose();
    const view = $('#view'); const parts = route.slice(2).split('/');
    if (!keep) window.scrollTo(0, 0);
    const mainStyle = ['edit', 'new', 'settings'].includes(parts[0]);
    view.classList.toggle('legacy', mainStyle);
    if (parts[0] === 'menu') Home.renderMenu(view, parts[1], parts[2] === 'c' ? parts[3] : undefined);
    else if (parts[0] === 'new') {
      if (!Store.menu(parts[1])) { location.hash = '#/'; return; }
      const p = Store.newPost(parts[1]); if (parts[2] && Store.category(parts[2])) Store.updatePost(p.id, { categoryId: parts[2] }); history.replaceState(null, '', '#/edit/' + p.id); route = '#/edit/' + p.id; Editor.render(view, p.id, true);
    } else if (parts[0] === 'edit') Editor.render(view, parts[1]);
    else if (parts[0] === 'memo') Memo.render(view, parts[1] === 'c' ? null : parts[1], parts[1] === 'c' ? parts[2] : undefined);
    else if (parts[0] === 'settings') Settings.render(view, parts[1]);
    else if (parts[0] === 'search') Home.renderSearch(view, decodeURIComponent(parts.slice(1).join('/')));
    else if (parts[0] === 'star') Home.renderStar(view);
    else if (parts[0] === 'quotes') Home.renderQuotes(view);
    else if (parts[0] === 'todo') Todo.render(view, parts[1], parts[2]);
    else Home.renderHome(view);
    renderNav();
  }

  function paintSync() {
    const b = $('#syncBtn');
    const st = !Sync.cfg.connected ? 'off' : (Sync.status === 'error' || Sync.status === 'login') ? 'err' : (Sync.status === 'syncing' || Sync.status === 'offline') ? 'wait' : '';
    b.className = 'pill hide-sm ' + st;
    $('#syncLabel').textContent = !Sync.cfg.connected ? '드라이브 연결 안 됨' : Sync.status === 'ok' ? '드라이브 동기화됨' : Sync.label();
    b.title = Sync.error || (Sync.cfg.lastSyncAt ? '마지막 동기화 ' + UI.fmtTime(Sync.cfg.lastSyncAt) : '설정 › 동기화·백업에서 연결해요');
    if (route.startsWith('#/settings')) { const el = $('#syncState'); if (el) el.textContent = Sync.label() + (Sync.error ? ' · ' + Sync.error : ''); }
  }

  async function start() {
    await Store.load();
    Settings.applyScale();
    await Lock.unlock();
    $('#app').hidden = false;
    Sortable($('#navList'), (ids) => { Store.reorderMenus(ids); renderNav(); if (route === '#/' || route === '') go(true); });
    $('#navAdd').onclick = addMenuFlow;
    $('#newPost').onclick = newPostFlow;
    $('#navList').addEventListener('click', (e) => { const b = e.target.closest('[data-add-cat]'); if (b) { e.preventDefault(); addCategoryFlow(b.dataset.addCat); } });
    $('#lockNow').onclick = () => { if (route.startsWith('#/edit/')) Editor.saveNow(); Lock.diaryClose(); Lock.lockNow(); };
    document.addEventListener('click', (e) => { if (e.target.closest('[data-open-side]')) $('#app').classList.add('side-open'); });
    $('#scrim').onclick = () => $('#app').classList.remove('side-open');
    let st; $('#search').addEventListener('input', (e) => { clearTimeout(st); const q = e.target.value.trim(); st = setTimeout(() => { location.hash = q ? '#/search/' + encodeURIComponent(q) : '#/'; }, 300); });
    document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#search').focus(); $('#search').select(); } });
    window.addEventListener('hashchange', () => go());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { if (route.startsWith('#/edit/')) Editor.saveNow(); Store.save(true); } });
    window.addEventListener('pagehide', () => { if (route.startsWith('#/edit/')) Editor.saveNow(); Store.save(true); });
    Sync.start();
    Sync.onStatus(paintSync); paintSync();
    $('#syncBtn').onclick = () => (Sync.cfg.connected ? Sync.syncNow(true) : (location.hash = '#/settings/sync'));
    go();
    Todo.start(); Weekly.start();
    // 상주 프로그램: 바깥 링크는 브라우저로, 빠른 기록·포스트잇에서 「열기」를 누르면 그 화면으로
    Desk.catchLinks();
    Desk.listen('go', (hash) => { if (hash && hash !== location.hash) location.hash = hash; });
    // 다른 창(빠른 기록·포스트잇)에서 바꾸면 지금 화면을 다시 그려요. 글을 쓰는 중이나 대화상자가 열려 있으면 그대로 둬요.
    Store.onChange((info) => {
      if (!info || !info.external) return;
      renderNav();
      if (route.startsWith('#/edit/') || route.startsWith('#/new/') || document.querySelector('.modal-back, .cm-back')) return;
      if (route.startsWith('#/todo') && document.activeElement && document.activeElement.closest('.tdpage') && document.activeElement.matches('input,textarea,select')) return;
      const y = window.scrollY; go(true); window.scrollTo(0, y);
    });
    if (Desk.isApp) document.documentElement.classList.add('in-app');
    if (!Desk.isApp && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) { navigator.serviceWorker.register('sw.js').catch(() => {}); navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && typeof e.data.go === 'string' && e.data.go.startsWith('#/')) location.hash = e.data.go; }); }
  }

  window.App = { renderNav, addMenuFlow, go };
  start().catch((e) => { console.error(e); document.body.innerHTML = '<p style="padding:24px">앱을 시작하지 못했어요: ' + esc(e.message) + '</p>'; });
})();
