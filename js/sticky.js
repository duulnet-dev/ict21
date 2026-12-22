/* 윈도우 포스트잇(시안 ⑫, Ctrl+Alt+M): 메모장의 메모를 화면 위에 붙여 둡니다.
   모양 3가지: A 종이(할 일 목록) · B 유리(분류 색 띠) · C 겹친 종이(한 장에 한 메모) */
(function () {
  const { $, $$, esc, toast } = UI;
  const pref = Object.assign({ top: true, page: 0 }, JSON.parse(localStorage.getItem('jcs2-sticky') || '{}'));
  const keep = () => localStorage.setItem('jcs2-sticky', JSON.stringify(pref));
  const skin = () => Store.state.settings.stickySkin || 'paper';
  const SYNC_KEY = 'ict-sync';
  let editing = null;
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const PAL = { butter: ['#FFF8D6', '#FFF1B8'], lilac: ['#F1E9FF', '#E3D7FF'], sky: ['#EAF5FF', '#DCEEFF'], mint: ['#D8F3E7', '#C4EBD9'], peach: ['#FFE3D3', '#FFD3BE'], rose: ['#FFEFF4', '#FFE1EA'] };
  const OLD = { paper: 'butter', yellow: 'butter', gray: 'butter', purple: 'lilac', blue: 'sky', green: 'mint', orange: 'peach', pink: 'rose' };
  const BAR = { butter: '#E0A800', lilac: '#6A5CFF', sky: '#3D8BFF', mint: '#22B38A', peach: '#FF8A4C', rose: '#E5487A' };
  const colorOf = (m) => (PAL[m.color] ? m.color : OLD[m.color] || 'butter');
  if (!Desk.isApp) document.body.classList.add('web');

  /* 메모 꺼내기 */
  const ordered = () => Store.memos().slice().sort((a, b) => (!!a.done - !!b.done) || (b.pinned - a.pinned) || (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  function titleOf(m) { if (m.title) return m.title; return ((m.text || '').split('\n').find((l) => l.trim()) || '').trim() || '(빈 메모)'; }
  function bodyOf(m) {
    if (m.v2 && m.html) { const d = document.createElement('div'); d.innerHTML = m.html; $$('p,li,div,h2,h3', d).forEach((x) => x.append('\n')); return d.textContent.replace(/\n{2,}/g, '\n').trim(); }
    const ls = (m.text || '').split('\n'); ls.shift(); return ls.join('\n').trim();
  }
  function linkOf(m) {
    const src = (m.html || '') + ' ' + (m.text || '');
    const u = (/https?:\/\/[^\s<"')]+/.exec(src) || [])[0]; if (!u) return null;
    let host = u; try { host = new URL(u).hostname.replace(/^www\./, ''); } catch (e) { /* 그대로 */ }
    return { u, host };
  }
  function catOf(m) { const c = m.categoryId && Store.category(m.categoryId); return c ? { name: c.name, color: c.color || BAR[colorOf(m)] } : { name: '메모', color: BAR[colorOf(m)] }; }
  const ck = (d, line, fill) => (d ? `<span class="ck on" style="background:${fill}">${'<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>'}</span>` : `<span class="ck" style="border-color:${line}"></span>`);
  const linkHtml = (l) => (l ? `<a class="lk" href="${esc(l.u)}" target="_blank" rel="noopener noreferrer">${esc(l.host)} ${IC('ext', 12, 2.2)}</a>` : '');
  const pinBall = '<div class="pinball" aria-hidden="true"><i></i></div>';
  const newBox = (ph) => `<input class="snew" id="sNew" placeholder="${ph}" aria-label="새 메모" autocomplete="off">`;

  /* A · 종이: 오늘 할 일(할 일 메뉴) */
  const K = window.TodoKit;
  function todayTodos() {
    const today = new Date().toDateString();
    return Store.todos().filter((p) => (!p.done && K.dayOf(p) != null && K.dayOf(p) <= 0) || (p.done && p.doneAt && new Date(p.doneAt).toDateString() === today && (K.dayOf(p) == null || K.dayOf(p) <= 0)))
      .sort((a, b) => (a.done - b.done) || (K.dayOf(a) - K.dayOf(b)) || ((a.time ? 0 : 1) - (b.time ? 0 : 1)) || (a.time || '').localeCompare(b.time || '') || ((a.order || 0) - (b.order || 0)));
  }
  function todoMeta(p) {
    const bits = [];
    if (K.dayOf(p) < 0) bits.push(`<span style="color:#C2410C">${esc(K.dueLabel(p.due))}</span>`);
    if (p.start) bits.push(esc(K.rangeLabel(p))); else if (p.time) bits.push(esc(K.timeLabel(p.time)));
    if (p.repeat) bits.push(esc(K.repeatLabel(p)));
    if ((p.subs || []).length) bits.push(`${p.subs.filter((x) => x.done).length}/${p.subs.length}`);
    if (p.starred) bits.push('★');
    return bits.join(' · ');
  }
  function paper() {
    const d = new Date(); const ts = todayTodos(); const done = ts.filter((p) => p.done).length;
    return `${pinBall}<div class="ppaper"><div class="ph"><span class="pt">오늘 할 일</span><span class="pd">${d.getMonth() + 1}.${d.getDate()} ${DAYS[d.getDay()]}${ts.length ? ` · ${done}/${ts.length}` : ''}</span></div>
      <div class="plist">${ts.length ? ts.map((p) => { const meta = todoMeta(p); return `<div class="pr${p.done ? ' done' : ''}" data-id="${p.id}" data-kind="todo"><button type="button" class="ckb" data-act="done" aria-label="${p.done ? '다시 할 일로' : '했어요'}">${ck(p.done, '#3A3320', '#3A3320')}</button><span class="tx"><span class="tt" data-act="edit">${esc(p.title || '제목 없음')}</span>${meta ? `<span class="pm">${meta}</span>` : ''}</span></div>`; }).join('') : '<div class="pempty">오늘 할 일이 없어요.<br>아래에 적고 Enter를 누르면 추가돼요.</div>'}
      ${newBox('＋ 할 일 적고 Enter')}</div></div>`;
  }
  /* B · 유리 */
  function glass(ms) {
    let synced = '이 기기에 저장됨'; try { if (JSON.parse(localStorage.getItem(SYNC_KEY) || '{}').lastSyncAt) synced = '<span style="color:#16906E">동기화됨</span>'; } catch (e) { /* 무시 */ }
    return `<div class="pglass"><div class="gh" data-tauri-drag-region><span class="gi">${IC('pin', 12, 2.4, '#fff', '#fff')}</span><b data-tauri-drag-region>메모</b><span class="grow" data-tauri-drag-region></span><button type="button" class="gb" id="gAdd" aria-label="새 메모">${IC('plus', 16, 2)}</button><button type="button" class="gb" id="gMore" aria-label="더 보기">${IC('more', 16, 2.4)}</button></div>
      ${newBox('새 메모…')}
      <div class="glist">${ms.map((m, i) => { const c = catOf(m); return `<div class="gr${i === 0 ? ' first' : ''}${m.done ? ' done' : ''}" data-id="${m.id}"><i class="bar" style="background:${esc(c.color)}"></i><span class="tx" data-act="edit"><span class="k" style="color:${esc(c.color)}">${esc(c.name)}</span><span class="tt">${esc(titleOf(m))}</span></span><button type="button" class="ckb" data-act="done" aria-label="${m.done ? '다시 할 일로' : '했어요'}">${ck(m.done, '#1E2030', '#6A5CFF')}</button></div>`; }).join('')}</div>
      <div class="gf"><span>${ms.length}개 · ${synced}</span><span style="font-family:Inter">Ctrl Alt M</span></div></div>`;
  }
  /* C · 겹친 종이 */
  function stack(ms) {
    if (!ms.length) return `<div class="pstack empty">${newBox('첫 메모를 적고 Enter')}</div>`;
    const n = ms.length; pref.page = ((pref.page % n) + n) % n;
    const at = (k) => ms[(pref.page + k) % n];
    const sheet = (m, cls) => { const k = colorOf(m); return `<div class="sh ${cls}" style="background:linear-gradient(172deg,${PAL[k][0]},${PAL[k][1]})"></div>`; };
    const m = at(0); const k = colorOf(m); const d = new Date(m.updatedAt || m.createdAt); const l = linkOf(m); const body = bodyOf(m);
    return `<div class="pstack">${n > 2 ? sheet(at(2), 's3') : ''}${n > 1 ? sheet(at(1), 's2') : ''}
      <div class="top" data-id="${m.id}">${pinBall}<div class="sh s1" style="background:linear-gradient(172deg,${PAL[k][0]},${PAL[k][1]})">
        <div class="st" data-act="edit">${esc(titleOf(m))}</div>${body ? `<div class="sb2">${esc(body.length > 140 ? body.slice(0, 140) + '…' : body)}</div>` : ''}
        <div class="sf"><span>${d.getMonth() + 1}월 ${d.getDate()}일${m.categoryId && Store.category(m.categoryId) ? ' · ' + esc(Store.category(m.categoryId).name) : ''}</span><span class="ic">${l ? `<a href="${esc(l.u)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(l.host)} 열기">${IC('link', 14, 2)}</a>` : ''}<button type="button" data-act="openmain" aria-label="정창실에서 열기">${IC('more', 14, 2.4)}</button></span></div></div></div>
      <div class="dots">${ms.slice(0, 8).map((_, i) => `<i class="${i === Math.min(pref.page, 7) ? 'on' : ''}"></i>`).join('')}<span>넘겨서 다음 메모</span></div>
      <div class="snav"><button type="button" data-flip="-1" aria-label="앞 메모">‹</button>${newBox('＋ 새 메모 적고 Enter')}<button type="button" data-flip="1" aria-label="다음 메모">›</button></div></div>`;
  }

  function render() {
    if (editing) return;
    const s = skin(); document.body.className = `spage skin-${s}${Desk.isApp ? '' : ' web'}`;
    const ms = ordered();
    $('#sBody').innerHTML = s === 'glass' ? glass(ms) : s === 'stack' ? stack(ms) : paper(ms);
    paintCtl(); bindNew();
  }
  function paintCtl() {
    $('#sTop').innerHTML = `${IC('pin', 11, 2.2, 'currentColor', pref.top ? 'currentColor' : 'none')}<span>항상 위</span>`;
    $('#sTop').setAttribute('aria-pressed', String(pref.top)); $('#sTop').classList.toggle('on', pref.top);
    $('#sSkin').innerHTML = IC('grid', 14, 2); $('#sOpen').innerHTML = IC('ext', 14, 2); $('#sClose').innerHTML = IC('x', 14, 2.2);
    $$('[data-skin]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.skin === skin())));
  }
  function bindNew() {
    const box = $('#sNew'); if (!box) return;
    box.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault(); const v = box.value.trim(); if (!v) return;
      if (skin() === 'paper') {
        const r = K.parse(v, Store.categoriesOf(Store.TODO));
        Store.newTodo({ title: r.title || v, due: r.due || Store.ymd(new Date()), time: r.time, start: r.start, startTime: r.startTime, repeat: r.repeat, categoryId: r.categoryId, tags: r.tags });
        if (r.due && K.dayOf(r) > 0) toast(`${K.dueLabel(K.anchor(r))} 할 일로 넣었어요.`);
        render(); const nb0 = $('#sNew'); if (nb0) nb0.focus(); return;
      }
      const m = Store.newMemo(v, { v2: true, color: 'butter' }); Store.updatePost(m.id, { title: v.slice(0, 60), html: '<p></p>', text: v, v2: true });
      pref.page = 0; keep(); render(); const nb = $('#sNew'); if (nb) nb.focus();
    });
    const add = $('#gAdd'); if (add) add.onclick = () => box.focus();
    const more = $('#gMore'); if (more) more.onclick = (e) => { e.stopPropagation(); $('#sSkins').hidden = !$('#sSkins').hidden; };
  }

  /* 제목 고치기: 그 자리에서 */
  function startEdit(row) {
    const m = Store.post(row.dataset.id); if (!m) return;
    const slot = $('[data-act="edit"]', row); if (!slot) return;
    editing = m.id;
    const isTodo = m.menuId === Store.TODO;
    const v1 = !m.v2 && !isTodo;
    const val = v1 ? (m.text || '') : titleOf(m);
    slot.outerHTML = v1 ? `<textarea class="sedit" aria-label="메모 고치기">${esc(val)}</textarea>` : `<input class="sedit" aria-label="메모 제목 고치기" value="${esc(val)}">`;
    const inp = $('.sedit', row); inp.focus(); const L = inp.value.length; inp.setSelectionRange(L, L);
    if (v1) { const fit = () => { inp.style.height = 'auto'; inp.style.height = inp.scrollHeight + 'px'; }; fit(); inp.addEventListener('input', fit); }
    const done = (save) => {
      if (editing !== m.id) return; editing = null;
      const v = inp.value.replace(/\s+$/, '');
      if (save && v && v !== val && isTodo) Store.updateTodo(m.id, { title: v.slice(0, 200) });
      else if (save && v && v !== val) { if (v1) Store.updateMemo(m.id, { text: v }); else Store.updatePost(m.id, { title: v.slice(0, 60), text: (v + '\n' + bodyOf(m)).trim() }); }
      render();
    };
    inp.addEventListener('blur', () => done(true));
    inp.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); done(false); } if (e.key === 'Enter' && !v1 && !e.isComposing) { e.preventDefault(); inp.blur(); } });
  }

  $('#sBody').addEventListener('click', (e) => {
    if (e.target.closest('a[href]')) { if (!Desk.isApp) return; e.preventDefault(); Desk.openUrl(e.target.closest('a[href]').href); return; }
    const flip = e.target.closest('[data-flip]'); if (flip) { pref.page += +flip.dataset.flip; keep(); render(); return; }
    const row = e.target.closest('[data-id]'); if (!row || editing) return;
    const a = e.target.closest('[data-act]'); if (!a) return;
    const m = Store.post(row.dataset.id); if (!m) return;
    if (a.dataset.act === 'done' && m.menuId === Store.TODO) { Store.toggleTodo(m.id); render(); }
    else if (a.dataset.act === 'done') { Store.updatePost(m.id, { done: !m.done }); render(); }
    else if (a.dataset.act === 'pin') { Store.updatePost(m.id, { pinned: !m.pinned }); render(); }
    else if (a.dataset.act === 'edit') startEdit(row);
    else if (a.dataset.act === 'openmain') openMain('#/memo/' + m.id);
  });
  $('#sBody').addEventListener('contextmenu', (e) => {
    const row = e.target.closest('[data-id]'); if (!row) return; e.preventDefault();
    const m = Store.post(row.dataset.id);
    if (window.confirm(`「${titleOf(m)}」 ${m.menuId === Store.TODO ? '할 일' : '메모'}를 휴지통으로 옮길까요?`)) { Store.trashPosts([m.id]); toast('휴지통으로 옮겼어요.'); render(); }
  });
  // 겹친 종이: 옆으로 밀어서 넘기기
  let sx = null;
  $('#sBody').addEventListener('pointerdown', (e) => { if (skin() === 'stack' && e.target.closest('.top')) sx = e.clientX; });
  $('#sBody').addEventListener('pointerup', (e) => { if (sx != null && Math.abs(e.clientX - sx) > 50) { pref.page += e.clientX < sx ? 1 : -1; keep(); render(); } sx = null; });
  document.addEventListener('keydown', (e) => {
    if (editing || (e.target.tagName || '').match(/INPUT|TEXTAREA/)) return;
    if (skin() === 'stack' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { pref.page += e.key === 'ArrowRight' ? 1 : -1; keep(); render(); }
  });

  function openMain(hash) { if (Desk.isApp) Desk.invoke('open_main', { hash }); else window.open('index.html' + hash, '_blank'); }
  function applyTop() { Desk.invoke('set_on_top', { on: pref.top }); }
  $('#sTop').onclick = () => { pref.top = !pref.top; keep(); applyTop(); paintCtl(); toast(pref.top ? '항상 위에 떠 있어요.' : '다른 창 뒤로도 가요.'); };
  $('#sSkin').onclick = (e) => { e.stopPropagation(); $('#sSkins').hidden = !$('#sSkins').hidden; };
  $('#sSkins').onclick = async (e) => { const b = e.target.closest('[data-skin]'); if (!b) return; Store.state.settings.stickySkin = b.dataset.skin; await Store.save(true); $('#sSkins').hidden = true; render(); };
  document.addEventListener('click', (e) => { if (!e.target.closest('#sSkins,#sSkin,#gMore')) $('#sSkins').hidden = true; });
  $('#sOpen').onclick = () => openMain(skin() === 'paper' ? '#/todo' : '#/memo');
  $('#sClose').onclick = () => (Desk.isApp ? Desk.invoke('hide_me') : toast('프로그램에서는 숨겨져요. Ctrl+Alt+M으로 다시 열어요.'));

  // 암호를 켜 두었으면 포스트잇도 열 때마다 묻습니다
  let locking = false;
  async function guard() { if (locking || !Store.state.settings.pinHash) return; locking = true; $('#sw').hidden = true; await Lock.unlock(); $('#sw').hidden = false; locking = false; render(); }
  let wasHidden = false;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { wasHidden = true; Store.save(true); if (Store.state.settings.pinHash) $('#sBody').innerHTML = ''; }
    else if (wasHidden) { wasHidden = false; guard(); }
  });

  Store.load().then(async () => {
    applyTop(); await guard(); render();
    Store.onChange((info) => { if (info && info.external) render(); });
  });
})();
