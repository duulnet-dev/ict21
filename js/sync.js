/* 구글 드라이브 동기화
   - 글은 언제나 이 기기에 먼저 저장되고, 연결되어 있으면 드라이브의 「정보창조실천」 폴더에 있는 data.json과 맞춥니다.
   - 권한은 drive.file: 이 앱이 만든 파일만 보고 고칠 수 있어요. 드라이브의 다른 파일은 건드리지 않아요.
   - 두 기기에서 같은 글을 고쳤다면 나중에 저장한 쪽이 남고, 다른 쪽은 휴지통에 「다른 기기 판」으로 보관해요.
   - 웹: 구글 로그인은 https 주소에서만 되고 약 1시간 유지돼요. 끊기면 화면을 누를 때 조용히 다시 이어 붙여요.
   - PC 프로그램: 처음 한 번 브라우저로 로그인하면 프로그램이 갱신 토큰으로 로그인을 계속 이어 가요(버튼 필요 없음).
   - 고치면 1.5초 뒤 바로 올리고, 화면이 켜져 있는 동안 15초마다 드라이브 파일의 판 번호만 가볍게 확인해요. */
(function () {
  const CFG_KEY = 'ict-sync';
  const SCOPE = 'https://www.googleapis.com/auth/drive.file';
  const FOLDER = '정보창조실천';
  const FILE = 'data.json';
  const API = 'https://www.googleapis.com/drive/v3';
  const UP = 'https://www.googleapis.com/upload/drive/v3';

  let cfg = {};
  try { cfg = JSON.parse(localStorage.getItem(CFG_KEY) || '{}'); } catch (_) { cfg = {}; }
  cfg = Object.assign({ clientId: '', clientSecret: '', connected: false, fileId: null, base: {}, lastSyncAt: null, lastVersion: null }, cfg);
  const DESK = !!(window.__TAURI__ && window.__TAURI__.core);
  const invoke = (c, a) => window.__TAURI__.core.invoke(c, a || {});
  const CHECK_MS = 15000;
  let dirty = true; // 이 기기에서 바뀐 게 아직 안 올라갔는지
  const saveCfg = () => localStorage.setItem(CFG_KEY, JSON.stringify(cfg));

  let token = null, tokenExp = 0, tokenClient = null, gisPromise = null;
  let busy = false, again = false, timer = null;
  let status = 'off', lastError = '';
  const watchers = new Set();

  const isHttps = () => DESK || location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  const hasToken = () => token && Date.now() < tokenExp - 60000;
  function setStatus(s, err) { status = s; lastError = err || ''; watchers.forEach((fn) => fn()); }
  function label() {
    if (!cfg.connected) return '드라이브 연결 안 함';
    return ({ off: '드라이브 연결 안 함', login: '드라이브 연결 (눌러서)', syncing: '동기화 중…', ok: '동기화됨', offline: '인터넷 없음 · 기기에 저장됨', error: '동기화 오류 (눌러서 다시)', wait: '동기화 대기 중' })[status] || '';
  }

  // ---- 구글 로그인 ----
  function loadGis() {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    if (gisPromise) return gisPromise;
    gisPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => resolve(); s.onerror = () => { gisPromise = null; reject(new Error('구글 로그인 도구를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.')); };
      document.head.appendChild(s);
    });
    return gisPromise;
  }
  const takeToken = (r) => { token = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000; };
  async function deskLogin(firstTime) {
    try {
      if (firstTime) takeToken(await invoke('google_login', { clientId: cfg.clientId, clientSecret: cfg.clientSecret }));
      else takeToken(await invoke('google_token'));
    } catch (e) {
      const m = String((e && e.message) || e);
      const err = new Error(m === 'login' ? '구글 로그인이 끝났어요. 설정 › 동기화·백업에서 다시 연결해 주세요.' : m);
      if (m === 'login') err.relogin = true;
      throw err;
    }
  }
  // 웹: 이미 허락한 계정이면 창이 잠깐 떴다 사라지며 토큰만 다시 받아요(사용자 동작이 있을 때만 가능)
  let silentTried = 0;
  function webSilent() {
    if (DESK || !cfg.connected || hasToken() || !tokenClient || Date.now() - silentTried < 60000) return;
    silentTried = Date.now();
    try { tokenClient.requestAccessToken({ prompt: '' }); } catch (_) {}
  }
  async function login(firstTime) {
    if (DESK) return deskLogin(firstTime);
    if (!isHttps()) throw new Error('구글 로그인은 https 주소에서만 돼요. 인터넷 주소로 연 앱에서 연결해 주세요.');
    if (!cfg.clientId) throw new Error('먼저 설정 > 구글 드라이브에서 클라이언트 ID를 넣어 주세요.');
    await loadGis();
    return new Promise((resolve, reject) => {
      tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: cfg.clientId, scope: SCOPE,
        callback: (r) => {
          if (r.error) return reject(new Error('구글 연결이 취소되었거나 실패했어요. (' + r.error + ')'));
          if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return reject(new Error('드라이브 권한에 체크해 주셔야 동기화할 수 있어요.'));
          takeToken(r); resolve(); if (cfg.connected) schedule(300);
        },
        error_callback: (e) => reject(new Error(e && e.type === 'popup_closed' ? '로그인 창이 닫혔어요.' : '로그인 창을 열지 못했어요. 팝업 차단을 풀어 주세요.')),
      });
      tokenClient.requestAccessToken({ prompt: firstTime ? 'consent' : '' });
    });
  }

  // ---- 드라이브 파일 ----
  async function api(url, opts) {
    const res = await fetch(url, Object.assign({}, opts, { headers: Object.assign({ Authorization: 'Bearer ' + token }, (opts || {}).headers) }));
    if (res.status === 401) { token = null; const e = new Error('login'); e.login = true; throw e; }
    if (!res.ok) throw new Error('드라이브 응답 오류 ' + res.status);
    return res;
  }
  async function findOne(q) {
    const r = await (await api(API + '/files?spaces=drive&fields=files(id,version)&q=' + encodeURIComponent(q + ' and trashed=false'))).json();
    return r.files && r.files[0] ? r.files[0] : null;
  }
  async function ensureFile() {
    if (cfg.fileId) {
      try { const m = await (await api(API + '/files/' + cfg.fileId + '?fields=id,version,trashed')).json(); if (!m.trashed) return cfg.fileId; } catch (e) { if (e.login) throw e; }
      cfg.fileId = null;
    }
    let folder = await findOne(`name='${FOLDER}' and mimeType='application/vnd.google-apps.folder'`);
    if (!folder) folder = await (await api(API + '/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: FOLDER, mimeType: 'application/vnd.google-apps.folder' }) })).json();
    let file = await findOne(`name='${FILE}' and '${folder.id}' in parents`);
    if (!file) {
      const meta = { name: FILE, parents: [folder.id], mimeType: 'application/json', description: '정보, 창조 그리고 실천 앱의 동기화 파일이에요. 지우거나 고치지 마세요.' };
      const b = 'ict' + Math.random().toString(36).slice(2);
      const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n{}\r\n--${b}--`;
      file = await (await api(UP + '/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body })).json();
    }
    cfg.fileId = file.id; cfg.folderId = folder.id; saveCfg(); return file.id;
  }
  // ---- 사진 따로 저장 ----
  // 글 속 큰 사진(data URL)은 드라이브 「정보창조실천/사진」 폴더에 한 장씩 올리고, data.json의 글에는 jcs2img:이름 만 남겨요.
  // 받는 쪽은 이미 가진 사진은 그대로 쓰고, 없는 사진만 내려받아 글에 다시 붙여요. (기기 안의 글은 지금처럼 사진을 품은 그대로)
  const IMG_FOLDER = '사진';
  const MIN_IMG = 3000; // 이보다 짧은(작은) 그림은 글에 그대로 둠 (스티커 등)
  const EXT = { png: 'png', jpeg: 'jpg', jpg: 'jpg', gif: 'gif', webp: 'webp', 'svg+xml': 'svg', bmp: 'bmp' };
  const MIME = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp' };
  const IMG_RE = /src="data:image\/([a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)"/g;
  const REF_RE = /jcs2img:([0-9a-z]+\.[a-z]+)/g;
  const imgCache = new Map();   // 이름 → data URL
  const stripCache = new Map(); // 글 id → { u, html, names }
  if (!cfg.imgs) cfg.imgs = {};  // 이름 → 드라이브 파일 id
  function cyrb(str, seed) {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  const imgName = (b64, sub) => cyrb(b64, 1) + cyrb(b64, 7) + b64.length.toString(36) + '.' + (EXT[sub] || 'bin');
  function stripPost(p) {
    const html = p.html || '';
    if (html.indexOf('data:image') < 0) return p;
    const c = stripCache.get(p.id);
    if (c && c.u === p.updatedAt && c.src === html.length) return Object.assign({}, p, { html: c.html });
    const out = html.replace(IMG_RE, (all, sub, b64) => {
      if (b64.length < MIN_IMG || !EXT[sub]) return all;
      const name = imgName(b64, sub);
      if (!imgCache.has(name)) imgCache.set(name, all.slice(5, -1));
      return 'src="jcs2img:' + name + '"';
    });
    stripCache.set(p.id, { u: p.updatedAt, src: html.length, html: out });
    return Object.assign({}, p, { html: out });
  }
  const refsOf = (posts) => { const set = new Set(); posts.forEach((p) => { let m; REF_RE.lastIndex = 0; while ((m = REF_RE.exec(p.html || ''))) set.add(m[1]); }); return set; };
  async function imgFolder() {
    if (cfg.imgFolderId) return cfg.imgFolderId;
    let parent = cfg.folderId;
    if (!parent) { const m = await (await api(API + '/files/' + cfg.fileId + '?fields=parents')).json(); parent = (m.parents || [])[0]; cfg.folderId = parent; }
    let f = await findOne(`name='${IMG_FOLDER}' and '${parent}' in parents and mimeType='application/vnd.google-apps.folder'`);
    if (!f) f = await (await api(API + '/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: IMG_FOLDER, parents: [parent], mimeType: 'application/vnd.google-apps.folder' }) })).json();
    cfg.imgFolderId = f.id; saveCfg(); return f.id;
  }
  const b64ToBytes = (b64) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const bytesToB64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  async function uploadImg(name) {
    const url = imgCache.get(name); if (!url) return null;
    const ext = name.split('.').pop(), mime = MIME[ext] || 'application/octet-stream';
    const folder = await imgFolder();
    const b = 'img' + Math.random().toString(36).slice(2);
    const meta = JSON.stringify({ name, parents: [folder], mimeType: mime });
    const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${b}\r\nContent-Type: ${mime}\r\n\r\n`, b64ToBytes(url.slice(url.indexOf(',') + 1)), `\r\n--${b}--`]);
    const f = await (await api(UP + '/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body })).json();
    return f.id;
  }
  async function downloadImg(name, id) {
    if (!id) { const f = await findOne(`name='${name}' and '${await imgFolder()}' in parents`); if (!f) return null; id = f.id; }
    let res;
    try { res = await api(API + '/files/' + id + '?alt=media'); } catch (e) { if (e.login) throw e; if (/ 404$/.test(e.message)) return null; throw e; }
    const ext = name.split('.').pop();
    const url = 'data:' + (MIME[ext] || 'application/octet-stream') + ';base64,' + bytesToB64(new Uint8Array(await res.arrayBuffer()));
    imgCache.set(name, url); cfg.imgs[name] = id; return url;
  }
  // 드라이브에서 받은 글의 jcs2img:이름 을 실제 사진으로 바꿔요
  async function hydrate(posts, images) {
    const need = [...refsOf(posts)].filter((n) => !imgCache.has(n));
    for (const n of need) { setStatus('syncing'); await downloadImg(n, (images || {})[n] || cfg.imgs[n]); }
    return posts.map((p) => ((p.html || '').indexOf('jcs2img:') < 0 ? p : Object.assign({}, p, { html: p.html.replace(REF_RE, (all, n) => (imgCache.has(n) ? imgCache.get(n) : all)) })));
  }
  // 올릴 글에서 사진을 떼어 내고, 드라이브에 아직 없는 사진만 올려요
  async function prepareUpload(posts, images) {
    const out = posts.map(stripPost);
    const map = {}; // 지금 글에 쓰인 사진만 적어요
    for (const n of refsOf(out)) {
      if (images && images[n]) { map[n] = images[n]; continue; }
      if (cfg.imgs[n] && await imgAlive(cfg.imgs[n])) { map[n] = cfg.imgs[n]; continue; }
      const id = await uploadImg(n);
      if (id) { map[n] = id; cfg.imgs[n] = id; alive.add(id); saveCfg(); }
    }
    return { posts: out, images: map };
  }
  // 예전에 올린 사진이 정리되어 휴지통에 갔다면 다시 올려야 해요
  const alive = new Set();
  async function imgAlive(id) {
    if (alive.has(id)) return true;
    try { const m = await (await api(API + '/files/' + id + '?fields=id,trashed')).json(); if (m.trashed) return false; alive.add(id); return true; } catch (e) { if (/ 404$/.test(e.message)) return false; throw e; }
  }

  // ---- 안 쓰는 사진 정리 ----
  // 어느 글에도(앱 휴지통의 글 포함) 쓰이지 않는 사진만 드라이브 휴지통으로 옮겨요. 드라이브 휴지통에서 30일 동안 되살릴 수 있어요.
  // 올린 지 하루가 안 된 사진은 다른 기기가 막 올리는 중일 수 있어 그대로 둬요.
  const DAY = 864e5;
  async function usedOnDrive() {
    const r = JSON.parse(await (await api(API + '/files/' + cfg.fileId + '?alt=media')).text());
    if (!r.imagesSeparate || !Array.isArray(r.posts)) throw new Error('드라이브의 글 목록을 읽지 못해 사진 정리를 건너뛰었어요.');
    return refsOf(r.posts);
  }
  const setTrashed = (id, on) => api(API + '/files/' + id + '?fields=id', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: on }) });
  async function cleanImages() {
    const used = await usedOnDrive();
    refsOf(Store.state.posts.map(stripPost)).forEach((n) => used.add(n));
    const q = `'${await imgFolder()}' in parents and trashed=false and createdTime < '${new Date(Date.now() - DAY).toISOString()}'`;
    const spare = []; let page = '';
    do {
      const r = await (await api(API + '/files?spaces=drive&pageSize=1000&fields=nextPageToken,files(id,name)&q=' + encodeURIComponent(q) + (page ? '&pageToken=' + encodeURIComponent(page) : ''))).json();
      (r.files || []).forEach((x) => { if (/^[0-9a-z]+\.[a-z]+$/.test(x.name) && !used.has(x.name)) spare.push(x); });
      page = r.nextPageToken || '';
    } while (page);
    for (const x of spare) { await setTrashed(x.id, true); alive.delete(x.id); if (cfg.imgs[x.name] === x.id) delete cfg.imgs[x.name]; }
    let n = spare.length;
    if (n) { // 정리하는 사이 다른 기기가 그 사진을 다시 썼다면 되돌려요
      const again = await usedOnDrive();
      for (const x of spare) if (again.has(x.name)) { await setTrashed(x.id, false); n--; }
    }
    cfg.cleanAt = Date.now(); cfg.cleanCount = n; saveCfg();
    return n;
  }
  async function cleanNow() {
    if (!cfg.connected) throw new Error('먼저 드라이브에 연결해 주세요.');
    await syncNow(true);
    if (status !== 'ok') throw new Error(lastError || '동기화를 먼저 마쳐야 해요. 잠시 뒤 다시 눌러 주세요.');
    busy = true; try { return await cleanImages(); } finally { busy = false; }
  }

  const version = async (id) => (await (await api(API + '/files/' + id + '?fields=version')).json()).version;

  // ---- 합치기 ----
  const stamp = (x) => (x.orderAt && x.orderAt > x.updatedAt ? x.orderAt : x.updatedAt) || '';
  const sig = (list) => list.map((x) => x.id + '@' + stamp(x) + (x.deletedAt ? 'd' : '')).sort().join('|');

  function merge(local, remote) {
    const firstTime = !Object.keys(cfg.base).length;
    const tombs = Object.assign({}, remote.tombs || {});
    Object.entries(local.tombs || {}).forEach(([id, t]) => { if (!tombs[id] || tombs[id] < t) tombs[id] = t; });
    let lMenus = local.menus.map((m) => Object.assign({}, m));
    let lPosts = local.posts.map((p) => Object.assign({}, p));
    const rMenus = remote.menus || [], rPosts = remote.posts || [];

    // 처음 연결하는 기기: 이름이 같은 메뉴는 하나로, 내용이 똑같은 글(예: 환영 글)은 한 번만 남겨요
    if (firstTime && (rMenus.length || rPosts.length)) {
      const remap = {};
      lMenus = lMenus.filter((m) => { const twin = rMenus.find((r) => r.name === m.name && r.id !== m.id); if (twin) { remap[m.id] = twin.id; return false; } return true; });
      lPosts.forEach((p) => { if (remap[p.menuId]) p.menuId = remap[p.menuId]; });
      lPosts = lPosts.filter((p) => !rPosts.some((r) => r.id !== p.id && r.title === p.title && r.html === p.html && r.menuId === p.menuId));
    }

    const conflicts = [];
    function mergeList(lList, rList, isPost) {
      const byId = new Map();
      lList.forEach((x) => byId.set(x.id, { l: x }));
      rList.forEach((x) => { const e = byId.get(x.id) || {}; e.r = x; byId.set(x.id, e); });
      const out = [];
      byId.forEach(({ l, r }, id) => {
        if (tombs[id]) return;
        if (!l || !r) { out.push(l || r); return; }
        if (stamp(l) === stamp(r) && l.updatedAt === r.updatedAt) { out.push(l); return; }
        const win = stamp(l) >= stamp(r) ? l : r, lose = win === l ? r : l;
        const base = cfg.base[id];
        if (isPost && base && l.updatedAt !== r.updatedAt && l.updatedAt !== base && r.updatedAt !== base && (l.html !== r.html || l.title !== r.title || l.text !== r.text)) {
          const t = new Date().toISOString();
          conflicts.push(Object.assign({}, lose, { id: Store.uid(lose.menuId === Store.MEMO ? 'n' : 'p'), title: (lose.title || '제목 없음') + ' (다른 기기 판)', deletedAt: t, updatedAt: t, conflictOf: id }));
        }
        out.push(win);
      });
      return out;
    }
    const menus = mergeList(lMenus, rMenus, false);
    const posts = mergeList(lPosts, rPosts, true).concat(conflicts);
    const categories = mergeList((local.categories || []).map((x) => Object.assign({}, x)), remote.categories || [], false);
    const quotes = mergeList((local.quotes || []).map((x) => Object.assign({}, x)), remote.quotes || [], false);
    // 오래된 삭제 기록(90일)은 정리
    const old = new Date(Date.now() - 90 * 864e5).toISOString();
    Object.keys(tombs).forEach((id) => { if (tombs[id] < old) delete tombs[id]; });
    return { menus, posts, categories, quotes, tombs, conflicts: conflicts.length };
  }

  // 하루에 한 번, 동기화가 끝난 뒤 조용히 정리해요. 실패해도 동기화에는 영향이 없어요.
  async function dailyClean() {
    if (Date.now() - (cfg.cleanAt || 0) < DAY || dirty) return;
    try { await cleanImages(); } catch (e) { console.warn('사진 정리', e.message); cfg.cleanAt = Date.now() - DAY + 36e5; saveCfg(); }
  }

  // ---- 동기화 한 번 ----
  const blocked = () => /^#\/(edit|new)\//.test(location.hash) || document.querySelector('#modalRoot > *');
  async function syncNow(interactive) {
    if (!cfg.connected) return;
    if (busy) { again = true; return; }
    if (!navigator.onLine) { setStatus('offline'); return; }
    if (!hasToken()) {
      if (DESK && !interactive) { try { await deskLogin(false); } catch (e) { setStatus(e.relogin ? 'login' : (navigator.onLine ? 'error' : 'offline'), e.message); return; } }
      else if (!interactive) { setStatus('login'); return; }
      else try { await login(false); } catch (e) { setStatus('login', e.message); if (interactive) UI.toast(e.message); return; }
    }
    if (!interactive && blocked()) { setStatus('wait'); schedule(5000); return; }
    busy = true;
    try {
      if (window.Editor && /^#\/edit\//.test(location.hash)) Editor.saveNow();
      const id = await ensureFile();
      // 가벼운 확인: 드라이브 판 번호가 그대로이고 이 기기도 바뀐 게 없으면 내려받지 않아요
      if (!interactive && !dirty && cfg.lastVersion && (await version(id)) === cfg.lastVersion) { setStatus('ok'); await dailyClean(); return; }
      dirty = false; setStatus('syncing');
      let result;
      for (let tries = 0; tries < 3; tries++) {
        const v = await version(id);
        const text = await (await api(API + '/files/' + id + '?alt=media')).text();
        let remote = {}; try { remote = JSON.parse(text || '{}'); } catch (_) { remote = {}; }
        const s = Store.state;
        s.posts.forEach(stripPost); // 이 기기가 가진 사진을 먼저 알아 두기
        if (remote.posts) remote.posts = await hydrate(remote.posts, remote.images);
        result = merge(s, remote);
        const localChanged = sig(result.posts) !== sig(s.posts) || sig(result.menus) !== sig(s.menus) || sig(result.categories) !== sig(s.categories || []) || sig(result.quotes) !== sig(s.quotes || []) || JSON.stringify(result.tombs) !== JSON.stringify(s.tombs || {});
        const used = refsOf(result.posts.map(stripPost));
        const remoteChanged = Object.keys(remote.images || {}).some((n) => !used.has(n)) || (!remote.imagesSeparate && (remote.posts || []).some((p) => (p.html || '').indexOf('data:image') >= 0)) || sig(result.posts) !== sig(remote.posts || []) || sig(result.menus) !== sig(remote.menus || []) || sig(result.categories) !== sig(remote.categories || []) || sig(result.quotes) !== sig(remote.quotes || []) || JSON.stringify(result.tombs) !== JSON.stringify(remote.tombs || {});
        if (remoteChanged) {
          if (await version(id) !== v) continue; // 그 사이 다른 기기가 올렸으면 다시 받아서 합치기
          const up0 = await prepareUpload(result.posts, remote.images);
          if (await version(id) !== v) continue;
          const body = JSON.stringify({ app: '정보, 창조 그리고 실천', format: 'ict-notes-sync', version: 2, imagesSeparate: true, savedAt: new Date().toISOString(), menus: result.menus, posts: up0.posts, images: up0.images, categories: result.categories, quotes: result.quotes, tombs: result.tombs });
          const up = await (await api(UP + '/files/' + id + '?uploadType=media&fields=version', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body })).json();
          cfg.lastVersion = up.version;
        } else cfg.lastVersion = v;
        if (localChanged) {
          await Store.applySynced(result.menus, result.posts, result.tombs, { categories: result.categories, quotes: result.quotes });
          if (window.App) { App.renderNav(); if (!/^#\/(edit|new)\//.test(location.hash)) App.go(); }
        }
        break;
      }
      cfg.base = {}; result.posts.concat(result.menus, result.categories, result.quotes).forEach((x) => { cfg.base[x.id] = x.updatedAt; });
      cfg.lastSyncAt = new Date().toISOString(); saveCfg();
      setStatus('ok');
      if (result.conflicts) UI.toast(`다른 기기에서 같은 글을 고쳐서, 예전 판 ${result.conflicts}개를 휴지통에 보관했어요.`);
    } catch (e) {
      console.error(e);
      dirty = true;
      if (e.login) setStatus('login'); else if (!navigator.onLine) setStatus('offline'); else setStatus('error', e.message);
      if (interactive && !e.login) UI.toast('동기화하지 못했어요: ' + e.message);
    } finally {
      busy = false;
      if (again) { again = false; schedule(1500); }
    }
  }
  function schedule(ms) { clearTimeout(timer); if (cfg.connected) timer = setTimeout(() => syncNow(false), ms); }

  // ---- 연결·끊기 ----
  async function connect(clientId, clientSecret) {
    cfg.clientId = (clientId || cfg.clientId || '').trim();
    if (DESK) cfg.clientSecret = (clientSecret || cfg.clientSecret || '').trim();
    saveCfg();
    await login(true);
    cfg.connected = true; cfg.base = {}; cfg.fileId = null; cfg.folderId = null; cfg.imgFolderId = null; cfg.lastVersion = null; dirty = true; saveCfg();
    await syncNow(true);
  }
  function disconnect() {
    if (DESK) invoke('google_logout').catch(() => {});
    else if (token && window.google && google.accounts) { try { google.accounts.oauth2.revoke(token, () => {}); } catch (_) {} }
    token = null; cfg.connected = false; cfg.fileId = null; cfg.folderId = null; cfg.imgFolderId = null; cfg.base = {}; cfg.lastVersion = null; saveCfg(); setStatus('off');
  }

  function start() {
    Store.onChange(() => { dirty = true; if (cfg.connected && (hasToken() || DESK)) { setStatus('wait'); schedule(1500); } });
    window.addEventListener('online', () => schedule(1000));
    window.addEventListener('offline', () => { if (cfg.connected) setStatus('offline'); });
    window.addEventListener('hashchange', () => { if (status === 'wait') schedule(1500); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(500); else if (cfg.connected && hasToken() && status === 'wait') syncNow(false); });
    setInterval(() => { if (document.visibilityState === 'visible' && (hasToken() || DESK)) syncNow(false); }, CHECK_MS);
    // 웹: 로그인이 끊긴 뒤 화면을 누르거나 글을 쓰면 조용히 다시 이어 붙여요
    if (!DESK) ['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, webSilent, { capture: true, passive: true }));
    setStatus(cfg.connected ? 'login' : 'off');
    if (cfg.connected) {
      if (DESK) schedule(800);
      else if (cfg.clientId && isHttps()) loadGis().then(() => {
        tokenClient = google.accounts.oauth2.initTokenClient({ client_id: cfg.clientId, scope: SCOPE, callback: (r) => { if (!r.error && google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) { takeToken(r); schedule(300); } }, error_callback: () => {} });
      }).catch(() => {});
    }
  }

  window.Sync = {
    start, connect, disconnect, syncNow, cleanNow, isHttps, label, isDesk: DESK,
    get status() { return status; }, get error() { return lastError; }, get cfg() { return cfg; },
    onStatus: (fn) => watchers.add(fn),
  };
})();
