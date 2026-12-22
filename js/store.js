/* 저장소: 기기 안(IndexedDB)에 모든 데이터를 저장합니다.
   나중에 구글 드라이브 동기화를 붙일 수 있도록 모든 항목에 id와 updatedAt을 둡니다. */
(function () {
  const DB_NAME = 'jcs2';
  const OLD_DB = 'ict-notes'; // 정창실 1.0 — 읽기만 하고 절대 바꾸지 않아요
  const STORE = 'kv';
  const KEY = 'state';
  let db = null;
  let state = null;
  let saveTimer = null;
  const listeners = new Set();

  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }
  function now() { return new Date().toISOString(); }

  function openDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('no indexedDB'));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function idbGet() {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const r = tx.objectStore(STORE).get(KEY);
      r.onsuccess = () => resolve(r.result || null);
      r.onerror = () => reject(r.error);
    });
  }
  function idbPut(value, key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key || KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function seed() {
    const t = now();
    const menus = ['일기', '아이디어노트', '스크랩'].map((name, i) => ({ id: uid('m'), name, order: i, createdAt: t, updatedAt: t }));
    const welcome = {
      id: uid('p'), menuId: menus[0].id, title: '환영합니다',
      html: '<p>이곳은 <b>정보, 창조 그리고 실천</b>의 첫 글이에요.</p><p>위쪽 도구 모음에서 글꼴, 글쓰기 배경(줄, 모눈, 원고지), 줄간격을 바꿔 보세요. 사진과 손그림, 표, 스티커, 특수문자도 넣을 수 있어요.</p><p>설정에서 비밀번호 잠금과 백업을 켜 두면 더 안심하고 쓸 수 있어요.</p>',
      bg: 'line', font: 'Gowun Batang', lineHeight: 34, bgSize: 'm', order: 0, createdAt: t, updatedAt: t, deletedAt: null,
    };
    return { version: 1, menus, posts: [welcome], settings: { pinHash: null, lastBackupAt: null, backupReminder: true } };
  }

  const INBOX = 'inbox';
  const QUOTES = 'quotes';
  // 오늘의 명언 기본 분류(종류 > 분야). 고정 id라 여러 기기에서 겹치지 않아요. 사용자가 고치고 지울 수 있어요.
  const QUOTE_CATS = [
    ['명언', '#6A5CFF', ['삶', '용기', '배움', '일과 실천', '창작', '시간', '관계', '마음']],
    ['감성문구', '#E0679B', ['아침', '밤', '봄', '여름', '가을', '겨울', '위로', '설렘', '그리움', '감사']],
    ['비법', '#2E9D8F', ['정리·기록', '공부', '집중', '건강', '돈', '글쓰기', '디자인']],
    ['속담', '#D9820B', ['한국', '중국', '일본', '아시아·중동', '아프리카', '유럽', '중남미·오세아니아']],
  ];
  function seedQuoteCategories(s) {
    // 처음엔 모두, 이미 쓰던 분에게는 나중에 생긴 「속담」만 한 번 넣어요(지운 분류는 되살리지 않아요)
    const from = !s.settings.quoteCatsSeeded ? 0 : !s.settings.proverbCatsSeeded ? 3 : QUOTE_CATS.length;
    const t = '2026-12-19T00:00:00.000Z';
    QUOTE_CATS.forEach(([name, color, subs], i) => {
      if (i < from) return;
      const pid = 'qc-' + i;
      if (!s.categories.some((c) => c.id === pid) && !s.tombs[pid]) s.categories.push({ id: pid, menuId: QUOTES, parentId: null, name, color, order: i, createdAt: t, updatedAt: t });
      subs.forEach((sub, j) => { const id = pid + '-' + j; if (!s.categories.some((c) => c.id === id) && !s.tombs[id]) s.categories.push({ id, menuId: QUOTES, parentId: pid, name: sub, color, order: j, createdAt: t, updatedAt: t }); });
    });
    s.settings.quoteCatsSeeded = true; s.settings.proverbCatsSeeded = true;
  }

  // 할 일 기본 분류(고정 id라 여러 기기에서 겹치지 않아요). 사용자가 고치고 지울 수 있어요.
  const TODO = 'todo';
  const TODO_CATS = [['정창실', '#6A5CFF'], ['wall4k', '#FF8A4C'], ['집안일', '#22B38A'], ['약속', '#E5484D']];
  function seedTodoCategories(s) {
    if (s.settings.todoCatsSeeded) return;
    const t = '2026-12-22T00:00:00.000Z';
    TODO_CATS.forEach(([name, color], i) => { const id = 'tc-' + i; if (!s.categories.some((c) => c.id === id) && !s.tombs[id]) s.categories.push({ id, menuId: TODO, parentId: null, name, color, order: i, createdAt: t, updatedAt: t }); });
    s.settings.todoCatsSeeded = true;
  }

  function normalize(s) {
    s.version = s.version || 1;
    s.menus = Array.isArray(s.menus) ? s.menus : [];
    s.posts = Array.isArray(s.posts) ? s.posts : [];
    s.tombs = s.tombs && typeof s.tombs === 'object' ? s.tombs : {};
    s.settings = Object.assign({ pinHash: null, lastBackupAt: null, backupReminder: true, diaryPinHash: null, stickySkin: 'paper', fontScale: 1 }, s.settings || {});
    s.categories = Array.isArray(s.categories) ? s.categories : [];
    s.quotes = Array.isArray(s.quotes) ? s.quotes : [];
    s.menus.forEach((m, i) => {
      if (m.order == null) m.order = i;
      // 2.0 메뉴 정보: 종류(doc 문서형 / scrap 스크랩형 / memo 메모형 / inbox 수집함), 숨김, 따로 잠금(일기)
      if (!m.kind) m.kind = m.id === INBOX ? 'inbox' : /스크랩/.test(m.name) ? 'scrap' : 'doc';
      if (m.hidden == null) m.hidden = false;
      if (m.locked == null) m.locked = m.name === '일기';
    });
    // 수집함: 모든 기기에서 같은 id를 써서 동기화할 때 두 개로 갈라지지 않게 합니다
    if (!s.menus.some((m) => m.id === INBOX) && !(s.tombs && s.tombs[INBOX])) {
      s.menus.forEach((m) => { m.order += 1; });
      const t = now(); s.menus.push({ id: INBOX, name: '수집함', kind: 'inbox', system: true, hidden: false, locked: false, order: 0, createdAt: t, updatedAt: t });
    }
    seedQuoteCategories(s);
    seedTodoCategories(s);
    s.categories.forEach((c, i) => { if (c.order == null) c.order = i; if (c.parentId === undefined) c.parentId = null; });
    s.posts.forEach((p, i) => {
      if (p.order == null) p.order = i;
      if (p.deletedAt === undefined) p.deletedAt = null;
      p.bg = p.bg || 'line'; p.font = p.font || 'Gowun Batang'; p.lineHeight = p.lineHeight || 34;
      if (p.menuId === 'memo' && p.text == null) { const d = document.createElement('div'); d.innerHTML = (p.html || '').replace(/<\/p>/g, '</p>\n'); p.text = d.textContent.replace(/\n$/, ''); }
      if (!p.bgSize) p.bgSize = p.lineHeight <= 28 ? 's' : p.lineHeight >= 42 ? 'l' : 'm';
      if (p.categoryId === undefined) p.categoryId = null;
      if (p.starred == null) p.starred = false;
      if (!Array.isArray(p.tags)) p.tags = [];
    });
    s.version = 2;
    return s;
  }

  // 정창실 1.0 저장소를 읽기 전용으로 엽니다. 없으면 만들지 않고 그냥 넘어가요.
  async function readOldDB() {
    try {
      if (indexedDB.databases) { const list = await indexedDB.databases(); if (!list.some((d) => d.name === OLD_DB)) return null; }
      const odb = await new Promise((res, rej) => { const r = indexedDB.open(OLD_DB); r.onupgradeneeded = () => { r.transaction.abort(); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      if (!odb.objectStoreNames.contains(STORE)) { odb.close(); return null; }
      const v = await new Promise((res, rej) => { const g = odb.transaction(STORE, 'readonly').objectStore(STORE).get(KEY); g.onsuccess = () => res(g.result || null); g.onerror = () => rej(g.error); });
      odb.close(); return v;
    } catch (e) { try { return JSON.parse(localStorage.getItem(OLD_DB) || 'null'); } catch (_) { return null; } }
  }

  async function load() {
    try {
      db = await openDB();
      state = await idbGet();
    } catch (e) {
      db = null;
      try { state = JSON.parse(localStorage.getItem(DB_NAME) || 'null'); } catch (_) { state = null; }
    }
    if (!state) {
      // 처음 열 때: 같은 주소에 정창실 1.0 자료가 있으면 그대로 복사해 옵니다(1.0 자료는 그대로 둠)
      const old = await readOldDB();
      state = old ? JSON.parse(JSON.stringify(old)) : seed();
      if (old) state.settings = Object.assign({}, state.settings, { importedFromV1At: now() });
      await persist();
    }
    // 프로그램에 함께 담긴 백업: 아직 내가 쓴 글이 하나도 없을 때만 한 번 불러와요
    state.settings = state.settings || {};
    if (!state.settings.packChecked) {
      const mine = (state.posts || []).filter((p) => !p.deletedAt && !p.sample && p.title !== '환영합니다');
      const packed = mine.length ? null : await readPackedBackup();
      if (packed) state = Object.assign(packed, { settings: Object.assign({ pinHash: null, lastBackupAt: null, backupReminder: true }, packed.settings, { pinHash: state.settings.pinHash || null, importedFromBackupAt: now() }) });
      if (packed || mine.length) { state.settings.packChecked = now(); await persist(); }
    }
    // 2.0 구조로 처음 바꿀 때 바꾸기 전 내용을 그대로 한 벌 남겨 둡니다
    if ((state.version || 1) < 2) {
      const before = JSON.parse(JSON.stringify(state));
      try { if (db) await idbPut(before, 'backup-v1'); else localStorage.setItem(DB_NAME + '-backup-v1', JSON.stringify(before)); } catch (e) { console.warn('v1 백업 실패', e); }
      normalize(state); await persist();
    }
    normalize(state);
    if (!state.settings.samplesAdded && window.JCS2_SAMPLES) { addSamples(window.JCS2_SAMPLES); state.settings.samplesAdded = now(); await persist(); }
    return state;
  }

  // 프로그램에 함께 담긴 백업(seed/restore.zip)이 있으면 처음 열 때 그걸로 시작해요
  async function readPackedBackup() {
    try {
      if (!window.Zip) return null;
      const r = await fetch('seed/restore.zip', { cache: 'no-store' }); if (!r.ok) return null;
      const entries = await Zip.read(await r.arrayBuffer()); if (!entries['data.json']) return null;
      const data = JSON.parse(new TextDecoder().decode(entries['data.json']));
      if (!Array.isArray(data.menus) || !Array.isArray(data.posts)) return null;
      const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp' };
      const toUrl = (b, mime) => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return `data:${mime};base64,${btoa(s)}`; };
      data.posts.forEach((p) => { p.html = (p.html || '').replace(/src="(images\/[^"]+)"/g, (all, name) => { const b = entries[name]; if (!b) return all; return `src="${toUrl(b, MIME[name.split('.').pop().toLowerCase()] || 'application/octet-stream')}"`; }); });
      return { version: data.version || 1, menus: data.menus, posts: data.posts, categories: data.categories || [], quotes: data.quotes || [], settings: Object.assign({}, data.settings || {}) };
    } catch (e) { console.warn('함께 담긴 백업을 읽지 못했어요', e); return null; }
  }
  // 샘플 글: 메뉴마다 3개 (처음 한 번만)
  function addSamples(S) {
    const t0 = Date.now();
    let k = 0; const ts = () => new Date(t0 - (k++) * 3600 * 1000).toISOString();
    const findMenu = (key) => (key === 'inbox' ? state.menus.find((m) => m.id === INBOX) : state.menus.find((m) => m.name === key && !m.deletedAt));
    Object.keys(S).forEach((key) => {
      if (key === 'quotes') {
        S.quotes.forEach((q) => { if (!state.quotes.some((x) => x.text === q.text)) { const t = ts(); state.quotes.push(Object.assign({ id: uid('q'), kind: '명언', categoryId: null, text: '', author: '', work: '', source: 'mine', lang: 'ko', tags: [], liked: false, wallpaper: null, shownOn: null, order: state.quotes.length, createdAt: t, updatedAt: t, deletedAt: null, sample: true }, q)); } });
        return;
      }
      if (key === 'memo') {
        S.memo.forEach((m, i) => {
          const d = document.createElement('div'); d.innerHTML = m.html; d.querySelectorAll('p,li').forEach((x) => x.append('\n'));
          const text = (m.title + '\n' + d.textContent).trim(); const t = ts();
          state.posts.push(Object.assign({ id: uid('n'), menuId: MEMO, color: 'butter', pinned: false, starred: false, bg: 'none', font: 'Noto Sans KR', lineHeight: 34, bgSize: 'm', order: i, createdAt: t, updatedAt: t, deletedAt: null }, memoFields(text), { v2: true, title: m.title, html: m.html, text, sample: true }, { color: m.color || 'butter', pinned: !!m.pinned }));
        });
        return;
      }
      const menu = findMenu(key); if (!menu) return;
      const n = S[key].length;
      state.posts.filter((p) => p.menuId === menu.id).forEach((p) => { p.order = (p.order || 0) + n; });
      S[key].forEach((it, i) => { const t = ts(); state.posts.push({ id: uid('p'), menuId: menu.id, title: it.title, html: it.html, url: it.url || null, tags: it.tags || [], bg: it.bg || 'line', font: 'Gowun Batang', lineHeight: 34, bgSize: 'm', order: i, createdAt: t, updatedAt: t, deletedAt: null, quick: key === 'inbox' || undefined, sample: true }); });
    });
    normalize(state);
  }

  // 여러 창(본 창·빠른 기록·포스트잇)이 같은 저장소를 씁니다. 한 창이 저장하면 다른 창에 알려 다시 읽게 합니다.
  const WIN_ID = uid('w');
  const chan = ('BroadcastChannel' in window) ? new BroadcastChannel('jcs2') : null;
  async function persist() {
    const copy = JSON.parse(JSON.stringify(state));
    if (db) await idbPut(copy);
    else localStorage.setItem(DB_NAME, JSON.stringify(copy));
    if (chan) chan.postMessage({ type: 'changed', from: WIN_ID });
  }
  async function reload() {
    let s = null;
    try { s = db ? await idbGet() : JSON.parse(localStorage.getItem(DB_NAME) || 'null'); } catch (_) { s = null; }
    if (!s) return;
    clearTimeout(saveTimer);
    state = normalize(s);
    listeners.forEach((fn) => fn({ external: true }));
  }
  if (chan) chan.onmessage = (e) => { if (e.data && e.data.type === 'changed' && e.data.from !== WIN_ID) reload(); };

  function save(immediate) {
    clearTimeout(saveTimer);
    if (immediate) { listeners.forEach((fn) => fn()); return persist(); }
    saveTimer = setTimeout(() => persist().catch((e) => console.error(e)), 400);
    listeners.forEach((fn) => fn());
    return Promise.resolve();
  }

  // ---- 메뉴 ----
  const menus = () => state.menus.slice().sort((a, b) => a.order - b.order);
  const menu = (id) => state.menus.find((m) => m.id === id);
  function addMenu(name) {
    const t = now();
    const m = { id: uid('m'), name, order: state.menus.length ? Math.max(...state.menus.map((x) => x.order)) + 1 : 0, createdAt: t, updatedAt: t };
    state.menus.push(m); save(); return m;
  }
  function renameMenu(id, name) { const m = menu(id); if (m) { m.name = name; m.updatedAt = now(); save(); } }
  function reorderMenus(ids) { ids.forEach((id, i) => { const m = menu(id); if (m) { m.order = i; m.updatedAt = now(); } }); save(); }
  function deleteMenu(id) {
    const t = now();
    state.posts.forEach((p) => { if (p.menuId === id && !p.deletedAt) { p.deletedAt = t; p.updatedAt = t; p.deletedMenuName = menu(id).name; } });
    state.menus = state.menus.filter((m) => m.id !== id);
    state.tombs[id] = t;
    save();
  }

  // ---- 글 ----
  const post = (id) => state.posts.find((p) => p.id === id);
  function postsOf(menuId, sort) {
    const list = state.posts.filter((p) => p.menuId === menuId && !p.deletedAt);
    if (sort === 'new') return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (sort === 'old') return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return list.sort((a, b) => a.order - b.order);
  }
  const trash = () => state.posts.filter((p) => p.deletedAt).sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
  function newPost(menuId) {
    const t = now();
    const others = postsOf(menuId);
    others.forEach((p) => { p.order += 1; });
    const p = { id: uid('p'), menuId, title: '', html: '', bg: 'line', font: 'Gowun Batang', lineHeight: 34, bgSize: 'm', order: 0, createdAt: t, updatedAt: t, deletedAt: null };
    state.posts.push(p); save(); return p;
  }
  function updatePost(id, patch) { const p = post(id); if (p) { Object.assign(p, patch, { updatedAt: now() }); save(); } return p; }
  function reorderPosts(ids) { const t = now(); ids.forEach((id, i) => { const p = post(id); if (p && p.order !== i) { p.order = i; p.orderAt = t; } }); save(); }
  function movePosts(ids, menuId) {
    const base = postsOf(menuId).length;
    ids.forEach((id, i) => { const p = post(id); if (p) { p.menuId = menuId; p.order = base + i; p.updatedAt = now(); } });
    save();
  }
  function copyPosts(ids, menuId) {
    const t = now(); const base = postsOf(menuId).length;
    ids.forEach((id, i) => {
      const p = post(id); if (!p) return;
      state.posts.push(Object.assign({}, p, { id: uid('p'), menuId, order: base + i, title: p.title + (p.menuId === menuId ? ' (복사본)' : ''), createdAt: t, updatedAt: t, deletedAt: null }));
    });
    save();
  }
  function trashPosts(ids) { const t = now(); ids.forEach((id) => { const p = post(id); if (p) { p.deletedAt = t; p.updatedAt = t; } }); save(); }
  function restorePosts(ids) {
    ids.forEach((id) => {
      const p = post(id); if (!p) return;
      if (p.menuId !== MEMO && p.menuId !== TODO && !menu(p.menuId)) {
        let m = menus().find((x) => x.name === p.deletedMenuName);
        if (!m) m = p.deletedMenuName ? addMenu(p.deletedMenuName) : menus()[0] || addMenu('일기');
        p.menuId = m.id;
      }
      p.deletedAt = null; p.order = -1; p.updatedAt = now(); delete p.deletedMenuName;
    });
    save();
  }
  function purgePosts(ids) { const set = new Set(ids); const t = now(); ids.forEach((id) => { state.tombs[id] = t; }); state.posts = state.posts.filter((p) => !set.has(p.id)); save(); }

  // ---- 메모장: 글자만 적는 짧은 메모. 글과 같은 목록에 menuId 'memo'로 저장해서 휴지통·검색·백업을 함께 씁니다 ----
  const MEMO = 'memo';
  const MEMO_COLORS = ['paper', 'green', 'yellow', 'orange', 'pink', 'purple', 'blue', 'gray'];
  function memoHtml(text) {
    const e = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return text.split('\n').map((l) => `<p>${e(l)}</p>`).join('');
  }
  function memoFields(text) { const t = text.replace(/\r/g, ''); return { text: t, title: (t.split('\n').find((l) => l.trim()) || '').trim().slice(0, 60), html: memoHtml(t) }; }
  function memos() { return state.posts.filter((p) => p.menuId === MEMO && !p.deletedAt); }
  function newMemo(text, extra) {
    const t = now();
    const p = Object.assign({ id: uid('n'), menuId: MEMO, color: 'paper', pinned: false, starred: false, bg: 'none', font: 'Noto Sans KR', lineHeight: 34, bgSize: 'm', order: 0, createdAt: t, updatedAt: t, deletedAt: null }, memoFields(text), extra || {});
    state.posts.push(p); save(); return p;
  }
  function updateMemo(id, patch) {
    const p = post(id); if (!p) return null;
    if (patch.text != null) { if (patch.text === p.text) delete patch.text; else Object.assign(patch, memoFields(patch.text)); }
    Object.assign(p, patch, { updatedAt: now() });
    save(); return p;
  }

  // ---- 할 일: menuId 'todo'로 글과 같은 목록에 저장(휴지통·검색·백업·동기화를 함께 씀) ----
  // 필드: title, done, doneAt, due('YYYY-MM-DD'|''), time('HH:MM'|''), remind(분 전, -1=없음), repeat(null|{kind:'daily'|'weekdays'|'weekly'|'monthly'|'yearly', day}), start·startTime(시작, 없으면 ''; due·time이 종료),
  //       starred, categoryId, subs[{id,t,done}], note, linkId(연결된 글 id), order
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const esc0 = (t) => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function todoText(p) { return [p.title, ...(p.subs || []).map((x) => x.t), p.note].filter(Boolean).join('\n'); }
  function todos() { return state.posts.filter((p) => p.menuId === TODO && !p.deletedAt); }
  function newTodo(fields) {
    const t = now(); const list = todos();
    const p = Object.assign({ id: uid('t'), menuId: TODO, title: '', done: false, doneAt: null, start: '', startTime: '', due: '', time: '', remind: 10, repeat: null, starred: false, categoryId: null, subs: [], note: '', linkId: null, tags: [],
      order: list.length ? Math.min(...list.map((x) => x.order || 0)) - 1 : 0, createdAt: t, updatedAt: t, deletedAt: null }, fields || {});
    p.text = todoText(p); p.html = '<p>' + esc0(p.title) + '</p>';
    state.posts.push(p); save(); return p;
  }
  function updateTodo(id, patch) {
    const p = post(id); if (!p) return null;
    Object.assign(p, patch, { updatedAt: now() });
    p.text = todoText(p); p.html = '<p>' + esc0(p.title) + '</p>';
    save(); return p;
  }
  // 반복 할 일의 다음 날짜
  function nextDue(p) {
    const r = p.repeat; if (!r) return '';
    const base = p.due ? new Date(p.due + 'T00:00:00') : new Date(); const d = new Date(base);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const step = () => {
      if (r.kind === 'daily') d.setDate(d.getDate() + 1);
      else if (r.kind === 'weekdays') { do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6); }
      else if (r.kind === 'weekly') d.setDate(d.getDate() + 7);
      else if (r.kind === 'yearly') { const day = r.day || base.getDate(); const m = base.getMonth(); d.setDate(1); d.setFullYear(d.getFullYear() + 1); d.setMonth(m); d.setDate(Math.min(day, new Date(d.getFullYear(), m + 1, 0).getDate())); }
      else if (r.kind === 'monthly') { const day = r.day || base.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
    };
    step(); while (d < today) step();
    return ymd(d);
  }
  // 했어요/다시 할 일로. 반복 할 일은 했어요 하면 다음 날짜로 새 할 일이 생겨요(했던 건 완료에 남음)
  function toggleTodo(id, done) {
    const p = post(id); if (!p) return null;
    const on = done == null ? !p.done : !!done;
    updateTodo(id, { done: on, doneAt: on ? now() : null });
    if (on && p.repeat && !p.spawned) {
      p.spawned = true;
      const next = nextDue(p); let start = '';
      if (p.start) { const gap = Math.round((new Date((p.due || p.start) + 'T00:00:00') - new Date(p.start + 'T00:00:00')) / 864e5); const d = new Date(next + 'T00:00:00'); d.setDate(d.getDate() - gap); start = ymd(d); }
      const rep = /^(monthly|yearly)$/.test(p.repeat.kind) && p.due ? Object.assign({}, p.repeat, { day: p.repeat.day || +p.due.slice(8) }) : p.repeat;
      newTodo({ title: p.title, due: next, start, startTime: p.startTime || '', time: p.time, remind: p.remind, repeat: rep, starred: p.starred, categoryId: p.categoryId, note: p.note, linkId: p.linkId, tags: (p.tags || []).slice(), subs: (p.subs || []).map((x) => ({ id: uid('s'), t: x.t, done: false })), order: p.order });
    }
    return p;
  }

  // ---- 분류: 메뉴마다(메모장 'memo', 수집함 'inbox', 오늘의 명언 'quotes' 포함) 한 단계 하위 분류까지 ----
  const category = (id) => state.categories.find((c) => c.id === id);
  function categoriesOf(menuId, parentId) {
    return state.categories.filter((c) => c.menuId === menuId && (parentId === undefined || c.parentId === (parentId || null))).sort((a, b) => a.order - b.order);
  }
  function categoryTree(menuId) { return categoriesOf(menuId, null).map((c) => ({ cat: c, children: categoriesOf(menuId, c.id) })); }
  function addCategory(menuId, name, parentId, color) {
    const t = now(); const sib = categoriesOf(menuId, parentId || null);
    const c = { id: uid('c'), menuId, parentId: parentId || null, name, color: color || '#6A5CFF', order: sib.length ? Math.max(...sib.map((x) => x.order)) + 1 : 0, createdAt: t, updatedAt: t };
    state.categories.push(c); save(); return c;
  }
  function updateCategory(id, patch) { const c = category(id); if (c) { Object.assign(c, patch, { updatedAt: now() }); save(); } return c; }
  // 같은 층 안에서 순서 바꾸기(끌기·화살표·번호 모두 이걸로)
  function reorderCategories(ids) { const t = now(); ids.forEach((id, i) => { const c = category(id); if (c && c.order !== i) { c.order = i; c.updatedAt = t; } }); save(); }
  // 다른 분류 아래로 옮기기(parentId null = 맨 위 층). 하위 분류가 있는 분류는 다른 분류 아래로 못 들어가요(한 단계만)
  function moveCategory(id, parentId) {
    const c = category(id); if (!c) return false;
    parentId = parentId || null;
    if (parentId) { const p = category(parentId); if (!p || p.parentId || p.id === id || p.menuId !== c.menuId || categoriesOf(c.menuId, id).length) return false; }
    const sib = categoriesOf(c.menuId, parentId).filter((x) => x.id !== id);
    c.parentId = parentId; c.order = sib.length ? Math.max(...sib.map((x) => x.order)) + 1 : 0; c.updatedAt = now(); save(); return true;
  }
  // 지우면 하위 분류도 함께 지우고, 그 안의 글은 「분류 없음」으로
  function deleteCategory(id) {
    const c = category(id); if (!c) return;
    const t = now(); const ids = new Set([id, ...categoriesOf(c.menuId, id).map((x) => x.id)]);
    state.posts.forEach((p) => { if (ids.has(p.categoryId)) { p.categoryId = null; p.updatedAt = t; } });
    state.quotes.forEach((q) => { if (ids.has(q.categoryId)) { q.categoryId = null; q.updatedAt = t; } });
    state.categories = state.categories.filter((x) => !ids.has(x.id));
    ids.forEach((x) => { state.tombs[x] = t; });
    save();
  }
  function setCategory(ids, categoryId) { const t = now(); ids.forEach((id) => { const p = post(id) || state.quotes.find((q) => q.id === id); if (p) { p.categoryId = categoryId || null; p.updatedAt = t; } }); save(); }
  // 분류 하나에 든 글(하위 분류 글 포함). categoryId null = 분류 없음
  function inCategory(list, categoryId) {
    if (categoryId === undefined) return list;
    if (categoryId === null) return list.filter((p) => !p.categoryId);
    const ids = new Set([categoryId, ...state.categories.filter((c) => c.parentId === categoryId).map((c) => c.id)]);
    return list.filter((p) => ids.has(p.categoryId));
  }

  // ---- 오늘의 명언 ----
  const quotes = () => state.quotes.filter((q) => !q.deletedAt && !q.tip && !q.tipId);
  const tips = () => state.quotes.filter((q) => !q.deletedAt && (q.tip || q.tipId)); // 비법 카드(담기·고침·내가 쓴 것)
  function addQuote(fields) {
    const t = now();
    const q = Object.assign({ id: uid('q'), kind: '명언', categoryId: null, text: '', author: '', work: '', source: 'mine', lang: 'ko', tags: [], liked: false, wallpaper: null, shownOn: null, order: state.quotes.length, createdAt: t, updatedAt: t, deletedAt: null }, fields);
    state.quotes.push(q); save(); return q;
  }
  function updateQuote(id, patch) { const q = state.quotes.find((x) => x.id === id); if (q) { Object.assign(q, patch, { updatedAt: now() }); save(); } return q; }

  function search(q) {
    q = q.trim().toLowerCase(); if (!q) return [];
    const div = document.createElement('div');
    return state.posts.filter((p) => {
      if (p.deletedAt) return false;
      div.innerHTML = p.html;
      return (p.title + ' ' + div.textContent).toLowerCase().includes(q);
    }).slice(0, 50);
  }

  function replaceAll(newState) {
    // 예전 백업(분류 없음)을 되살리면 명언 기본 분류를 다시 넣어요
    if (newState.settings && !(newState.categories || []).some((c) => c.menuId === QUOTES)) newState.settings.quoteCatsSeeded = false;
    if (newState.settings && !(newState.categories || []).some((c) => c.id === 'qc-3')) newState.settings.proverbCatsSeeded = false;
    state = normalize(newState); return save(true);
  }
  // 드라이브에서 맞춘 내용을 넣을 때: 변경 알림 없이 저장만 합니다 (동기화가 다시 돌지 않게)
  function applySynced(menus, posts, tombs, extra) { state.menus = menus; state.posts = posts; state.tombs = tombs; if (extra) { if (extra.categories) state.categories = extra.categories; if (extra.quotes) state.quotes = extra.quotes; } normalize(state); clearTimeout(saveTimer); return persist(); }

  window.Store = {
    load, save, reload, uid, now, get state() { return state; }, onChange: (fn) => listeners.add(fn),
    menus, menu, addMenu, renameMenu, reorderMenus, deleteMenu,
    post, postsOf, trash, newPost, updatePost, reorderPosts, movePosts, copyPosts, trashPosts, restorePosts, purgePosts,
    search, replaceAll, applySynced, MEMO, MEMO_COLORS, memos, newMemo, updateMemo,
    TODO, todos, newTodo, updateTodo, toggleTodo, nextDue, ymd,
    INBOX, QUOTES, category, categoriesOf, categoryTree, addCategory, updateCategory, reorderCategories, moveCategory, deleteCategory, setCategory, inCategory,
    quotes, tips, addQuote, updateQuote,
  };
})();
