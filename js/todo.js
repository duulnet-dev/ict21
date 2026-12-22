/* 정창실 2.0 — 할 일(ToDo): 날짜별 목록, 빠른 추가, 상세 칸, 반복·알림, 홈 카드 */
(function () {
  const { esc, $, $$ } = UI;
  const K = window.TodoKit;
  const ic = K.ic;
  const V = '#6A5CFF';
  const VIEWS = [['today', '오늘', 'sun', '#FF8A4C'], ['week', '예정 (7일)', 'week', '#3D8BFF'], ['all', '모든 할 일', 'all', V], ['rep', '매월·매년', 'rep', '#E0679B'], ['star', '중요', 'star', '#FFB020'], ['done', '완료', 'done', '#22B38A']];
  const st = { view: 'today', cat: undefined, sel: null, addDue: 'auto', addRepeat: '', addCat: '' };
  let viewEl = null;

  const cats = () => Store.categoriesOf(Store.TODO);
  const catOf = (p) => (p.categoryId && Store.category(p.categoryId)) || null;
  const isTodayIso = (iso) => iso && new Date(iso).toDateString() === new Date().toDateString();
  const todayYmd = () => K.ymd(K.today0());
  const open = () => Store.todos().filter((p) => !p.done);
  function todayStats() {
    const all = Store.todos();
    const left = all.filter((p) => !p.done && K.dayOf(p) != null && K.dayOf(p) <= 0);
    const doneToday = all.filter((p) => p.done && isTodayIso(p.doneAt) && (K.dayOf(p) == null || K.dayOf(p) <= 0));
    return { left: left.length, done: doneToday.length, total: left.length + doneToday.length, late: left.filter((p) => K.dayOf(p) < 0).length, tomorrow: all.filter((p) => !p.done && K.dayOf(p) === 1).length };
  }
  const chip = (c, small) => c ? `<span class="tdchip${small ? ' s' : ''}" style="--c:${esc(c.color || V)}"><i></i>${esc(c.name)}</span>` : '';
  const circle = (p, late) => `<button type="button" class="tck${p.done ? ' on' : ''}${late ? ' late' : ''}" data-act="check" aria-label="${p.done ? '다시 할 일로' : '했어요'}">${p.done ? ic('tick', 12, '#fff', 'none', 3.2) : ''}</button>`;
  const sortKey = (a, b) => (a.done - b.done) || ((a.time ? 0 : 1) - (b.time ? 0 : 1)) || (a.time || '').localeCompare(b.time || '') || ((a.order || 0) - (b.order || 0));

  // ---- 지금 보기에 들어갈 할 일 ----
  function listFor() {
    const all = Store.todos();
    if (st.cat !== undefined) return Store.inCategory(all.filter((p) => !p.done), st.cat === 'none' ? null : st.cat);
    if (st.view === 'today') return all.filter((p) => (!p.done && K.dayOf(p) != null && K.dayOf(p) <= 0) || (p.done && isTodayIso(p.doneAt) && (K.dayOf(p) == null || K.dayOf(p) <= 0)));
    if (st.view === 'week') return all.filter((p) => !p.done && K.dayOf(p) >= 1 && K.dayOf(p) <= 7);
    if (st.view === 'rep') return all.filter((p) => !p.done && K.isPeriodic(p));
    if (st.view === 'star') return all.filter((p) => !p.done && p.starred);
    if (st.view === 'done') return all.filter((p) => p.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
    return all.filter((p) => !p.done && !K.isPeriodic(p));
  }
  function groups(list) {
    if (st.view === 'done' && st.cat === undefined) {
      const by = {};
      list.forEach((p) => { const k = (p.doneAt || '').slice(0, 10); (by[k] = by[k] || []).push(p); });
      return Object.keys(by).sort().reverse().map((k) => ({ key: 'd' + k, title: k ? K.dueLabel(K.ymd(new Date(by[k][0].doneAt))) || k : '날짜 없음', items: by[k], muted: true }));
    }
    if (st.view === 'rep' && st.cat === undefined) {
      const md = (p) => (p.due || '').slice(5);
      return [['monthly', '매월'], ['yearly', '매년']].map(([k, t]) => ({ key: k, title: t, items: list.filter((p) => p.repeat.kind === k).sort((a, b) => (k === 'monthly' ? (a.due || '').slice(8).localeCompare((b.due || '').slice(8)) : md(a).localeCompare(md(b)))) })).filter((g) => g.items.length);
    }
    const d = new Date();
    const T = { late: '지난 일', today: `오늘 · ${d.getMonth() + 1}월 ${d.getDate()}일 ${K.DAYS[d.getDay()]}요일`, tomorrow: '', week: '이번 주', later: '나중에', none: '언젠가' };
    const tm = K.addDays(K.today0(), 1); T.tomorrow = `내일 · ${tm.getMonth() + 1}월 ${tm.getDate()}일`;
    const by = {};
    list.forEach((p) => { const b = p.done ? 'today' : K.bucket(p); (by[b] = by[b] || []).push(p); });
    return ['late', 'today', 'tomorrow', 'week', 'later', 'none'].filter((k) => by[k]).map((k) => ({ key: k, title: T[k], items: by[k].sort(k === 'later' || k === 'week' ? (a, b) => K.anchor(a).localeCompare(K.anchor(b)) || sortKey(a, b) : sortKey), late: k === 'late' }));
  }

  // ---- 한 줄 ----
  function row(p, late) {
    const c = catOf(p); const bits = [];
    if (c) bits.push(chip(c, true));
    const inToday = K.dayOf(p) === 0;
    const range = K.rangeLabel(p);
    if (range) bits.push(`<span class="tm${late ? ' late' : ''}">${ic('cal', 12)}${esc(range)}</span>`);
    if (!range && p.due && (!inToday || st.view !== 'today') && !(st.view === 'today' && K.dayOf(p) <= 0 && !late)) bits.push(`<span class="tm${late ? ' late' : ''}">${ic('cal', 12)}${esc(K.dueLabel(p.due))}</span>`);
    if (!range && p.time) bits.push(`<span class="tm">${ic('clock', 12)}${esc(K.timeLabel(p.time))}</span>`);
    if (p.repeat) bits.push(`<span class="tm">${ic('rep', 12)}${esc(K.repeatLabel(p))}</span>`);
    if ((p.subs || []).length) bits.push(`<span class="tm">${ic('sub', 12)}${p.subs.filter((x) => x.done).length}/${p.subs.length}</span>`);
    if (p.linkId && Store.post(p.linkId)) bits.push(`<span class="tm">${ic('doc', 12)}글</span>`);
    if (p.note) bits.push(`<span class="tm">${ic('note', 12)}</span>`);
    return `<div class="trow${p.done ? ' done' : ''}${st.sel === p.id ? ' sel' : ''}" data-sort-id="${p.id}" data-id="${p.id}">
      <span class="handle" aria-label="끌어서 순서 바꾸기">${ic('drag', 14)}</span>${circle(p, late)}
      <div class="tbd"><span class="tt">${esc(p.title || '제목 없음')}</span>${bits.length ? `<span class="tms">${bits.join('')}</span>` : ''}</div>
      <button type="button" class="tstar${p.starred ? ' on' : ''}" data-act="star" aria-label="${p.starred ? '중요 풀기' : '중요'}">${ic('star', 17, p.starred ? '#FFB020' : 'currentColor', p.starred ? '#FFB020' : 'none')}</button></div>`;
  }

  function title() {
    if (st.cat !== undefined) { const c = st.cat === 'none' ? { name: '분류 없음', color: '#B8BBD0' } : Store.category(st.cat); return c ? `<i class="sw" style="background:${esc(c.color)}"></i>${esc(c.name)}` : '할 일'; }
    return ({ today: '오늘 할 일', week: '예정', all: '모든 할 일', rep: '매월·매년 반복', star: '중요', done: '완료' })[st.view];
  }

  // ---- 화면 ----
  function render(view, a, b) {
    viewEl = view;
    if (a === 'v' && VIEWS.some((v) => v[0] === b)) { st.view = b; st.cat = undefined; }
    else if (a === 'c') { st.cat = b || 'none'; }
    else if (a === 'i' && Store.post(b)) { st.sel = b; const p = Store.post(b); st.cat = undefined; st.view = p.done ? 'done' : (K.dayOf(p) != null && K.dayOf(p) <= 0) ? 'today' : K.isPeriodic(p) ? 'rep' : 'all'; }
    else if (!a) { st.cat = undefined; if (st.view === 'rep') st.view = 'today'; }
    if (st.sel && !Store.post(st.sel)) st.sel = null;
    const s = todayStats(); const d = new Date();
    const pct = s.total ? Math.round(s.done / s.total * 100) : 0;
    const count = listFor().filter((p) => !p.done).length;
    view.innerHTML = `<div class="tdpage">
      <div class="tdhead"><div><div class="crumb">${d.getMonth() + 1}월 ${d.getDate()}일 ${K.DAYS[d.getDay()]}요일</div><h1>${title()} <span class="cnt">${st.view === 'done' && st.cat === undefined ? listFor().length : count}</span></h1></div>
        <div class="tdprog"><span class="ring" style="--p:${pct}"><b>${pct}%</b></span><span><b>${s.total ? `오늘 ${s.total}개 중 ${s.done}개 했어요` : '오늘 할 일이 없어요'}</b><br><span>${s.late ? `지난 일 ${s.late}개 · ` : ''}내일 ${s.tomorrow}개</span></span></div></div>
      <div class="tdx"><aside class="tdl" id="tdLeft"></aside><section class="tdc"><div id="tdAdd"></div><div id="tdList"></div></section><aside class="tdd" id="tdDetail"></aside></div></div>
      <div class="tdsheet-back" id="tdBack"></div><button type="button" class="tdfab" id="tdFab" aria-label="할 일 추가">${ic('plus', 26, '#fff', 'none', 2.4)}</button>`;
    renderLeft(); renderAdd(); renderList(); renderDetail();
    $('#tdBack').onclick = () => { st.sel = null; renderList(); renderDetail(); };
    $('#tdFab').onclick = () => { const i = $('#tdAddIn'); if (!i) { location.hash = '#/todo/v/today'; return; } i.scrollIntoView({ block: 'center', behavior: 'smooth' }); i.focus(); };
    askMemoMove();
  }
  function renderLeft() {
    const el = $('#tdLeft'); if (!el) return;
    const all = Store.todos();
    const n = { today: all.filter((p) => !p.done && K.dayOf(p) != null && K.dayOf(p) <= 0).length, week: all.filter((p) => !p.done && K.dayOf(p) >= 1 && K.dayOf(p) <= 7).length, all: open().filter((p) => !K.isPeriodic(p)).length, rep: open().filter(K.isPeriodic).length, star: all.filter((p) => !p.done && p.starred).length, done: all.filter((p) => p.done).length };
    const cs = cats(); const noneN = open().filter((p) => !p.categoryId).length;
    el.innerHTML = `<nav class="tdlists">${VIEWS.map(([k, name, icn, col]) => `<a class="tl${st.cat === undefined && st.view === k ? ' on' : ''}" href="#/todo/v/${k}">${ic(icn, 16, col, k === 'star' ? col : 'none')}<span>${name}</span>${n[k] ? `<b>${n[k]}</b>` : ''}</a>`).join('')}</nav>
      <div class="tdcats"><div class="h"><span>분류</span><button type="button" data-act="cats">관리</button></div>
        ${cs.map((c) => `<a class="tc${st.cat === c.id ? ' on' : ''}" href="#/todo/c/${c.id}"><i style="background:${esc(c.color)}"></i><span>${esc(c.name)}</span><em>${Store.inCategory(open(), c.id).length || ''}</em></a>`).join('')}
        ${cs.length && noneN ? `<a class="tc${st.cat === 'none' ? ' on' : ''}" href="#/todo/c/none"><i style="background:#B8BBD0"></i><span>분류 없음</span><em>${noneN}</em></a>` : ''}
        <button type="button" class="tc add" data-act="catadd">+ 분류 추가</button></div>
      <div class="tdtabs">${VIEWS.filter((v) => v[0] !== 'star').map(([k, name]) => `<a class="${st.cat === undefined && st.view === k ? 'on' : ''}" href="#/todo/v/${k}">${name.replace(' (7일)', '')}${n[k] && k !== 'done' ? ' ' + n[k] : ''}</a>`).join('')}</div>`;
    el.onclick = (e) => { const a = e.target.closest('[data-act="cats"],[data-act="catadd"]'); if (a) CatManage.open(Store.TODO, () => { App.renderNav(); render(viewEl); }, a.dataset.act === 'catadd'); };
  }

  // ---- 추가 칸 ----
  function defaultDue() {
    if (st.addDue !== 'auto') return st.addDue;
    if (st.cat !== undefined || st.view === 'all' || st.view === 'star') return ''; if (st.view === 'rep') return todayYmd();
    return st.view === 'week' ? K.ymd(K.addDays(K.today0(), 1)) : todayYmd();
  }
  function renderAdd() {
    const el = $('#tdAdd'); if (!el) return;
    if (st.view === 'done' && st.cat === undefined) { el.innerHTML = ''; return; }
    const due = defaultDue();
    const dueName = !due ? '날짜 없음' : K.dueLabel(due);
    const rep = st.addRepeat || (st.view === 'rep' && st.cat === undefined ? 'monthly' : '');
    const catSel = st.addCat || (st.cat && st.cat !== 'none' ? st.cat : '');
    el.innerHTML = `<form class="tdadd" id="tdAddForm"><span class="dash"></span>
      <input id="tdAddIn" type="text" autocomplete="off" placeholder="${st.view === 'rep' && st.cat === undefined ? '반복할 일 추가 · 예) 매월 25일 월세, 매년 3월 5일 결혼기념일' : '할 일 추가 · 예) 내일 3시 치과, 3시~5시 회의'}" aria-label="할 일 추가">
      <label class="pl">${ic('cal', 13)}<span>${esc(dueName)}</span><select id="tdAddDue" aria-label="날짜"><option value="auto">${esc(dueName)}</option><option value="">날짜 없음</option><option value="${todayYmd()}">오늘</option><option value="${K.ymd(K.addDays(K.today0(), 1))}">내일</option><option value="${K.ymd(K.addDays(K.today0(), (6 - K.today0().getDay() + 7) % 7 || 7))}">이번 주말</option><option value="${K.ymd(K.addDays(K.today0(), ((8 - K.today0().getDay()) % 7) || 7))}">다음 주 월요일</option><option value="pick">날짜 고르기…</option></select><input type="date" id="tdAddPick" tabindex="-1" aria-hidden="true"></label>
      <label class="pl">${ic('rep', 13)}<span>${rep ? K.REPEATS.find((r) => r[0] === rep)[1] : '반복'}</span><select id="tdAddRep" aria-label="반복">${K.REPEATS.map(([k, n]) => `<option value="${k}"${rep === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="pl"><i class="dot" style="background:${esc((Store.category(catSel) || {}).color || '#B8BBD0')}"></i><span>${esc((Store.category(catSel) || {}).name || '분류')}</span><select id="tdAddCat" aria-label="분류"><option value="">분류 없음</option>${cats().map((c) => `<option value="${c.id}"${catSel === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <button type="submit" class="go">추가</button></form><div class="tdfound" id="tdFound"></div>`;
    const inp = $('#tdAddIn');
    inp.oninput = () => {
      const r = K.parse(inp.value, cats()); const f = $('#tdFound');
      const bits = [];
      const range = K.rangeLabel(r, true);
      if (range) bits.push(`${ic('cal', 12, V)}${esc(range)}`);
      if (!range && r.due) bits.push(`${ic('cal', 12, V)}${esc(K.dueLabel(r.due, true))}`);
      if (!range && r.time) bits.push(`${ic('clock', 12, V)}${esc(K.timeLabel(r.time))}`);
      if (r.repeat) bits.push(`${ic('rep', 12, V)}${esc(K.repeatLabel(r))}`);
      if (r.categoryId) bits.push(chip(Store.category(r.categoryId), true));
      f.innerHTML = bits.length ? `<span class="lb">알아서 넣을게요</span>${bits.map((b) => `<span class="fp">${b}</span>`).join('')}` : '';
    };
    $('#tdAddDue').onchange = (e) => { if (e.target.value === 'pick') { const p = $('#tdAddPick'); p.onchange = () => { if (p.value) st.addDue = p.value; renderAdd(); $('#tdAddIn').focus(); }; try { p.showPicker(); } catch (_) { p.click(); } return; } st.addDue = e.target.value; renderAdd(); $('#tdAddIn').focus(); };
    $('#tdAddRep').onchange = (e) => { st.addRepeat = e.target.value; renderAdd(); $('#tdAddIn').focus(); };
    $('#tdAddCat').onchange = (e) => { st.addCat = e.target.value; renderAdd(); $('#tdAddIn').focus(); };
    $('#tdAddForm').onsubmit = (e) => {
      e.preventDefault();
      const v = inp.value.trim(); if (!v) return;
      const p = add(v, { due: defaultDue(), repeat: rep, categoryId: catSel });
      inp.value = ''; $('#tdFound').innerHTML = '';
      refresh(); $('#tdAddIn').focus();
      if (p && p.time) askNotify();
    };
  }
  // 글 한 줄로 할 일 만들기 (빠른 기록·포스트잇도 씀)
  function add(text, defaults) {
    const d = defaults || {};
    const r = K.parse(text, cats());
    if (!r.title) r.title = text.trim();
    const repeat = r.repeat || (d.repeat ? { kind: d.repeat } : null);
    let due = r.due || d.due || '';
    if (repeat && !due) due = todayYmd();
    return Store.newTodo({ title: r.title, due, time: r.time, start: r.start, startTime: r.startTime, repeat, categoryId: r.categoryId || d.categoryId || null, tags: r.tags });
  }

  // ---- 목록 ----
  function renderList() {
    const el = $('#tdList'); if (!el) return;
    const gs = groups(listFor());
    if (!gs.length) {
      const msg = st.view === 'today' && st.cat === undefined ? '오늘 할 일을 다 했어요 🎉<br><span>위 칸에 적고 Enter를 누르면 추가돼요.</span>' : st.view === 'done' ? '아직 끝낸 할 일이 없어요.' : '여기에는 할 일이 없어요.';
      el.innerHTML = `<div class="tdempty">${msg}</div>`; return;
    }
    el.innerHTML = gs.map((g) => `<section class="tgrp"><div class="gh${g.late ? ' late' : ''}"><b>${esc(g.title)}</b><span>${g.items.length}</span><i></i></div><div class="gl" data-grp="${g.key}">${g.items.map((p) => row(p, g.late)).join('')}</div></section>`).join('');
    $$('.gl', el).forEach((box) => Sortable(box, (ids) => { const list = ids.map((id) => Store.post(id)).filter(Boolean); const base = Math.min(...list.map((p) => p.order || 0)); list.forEach((p, i) => { p.order = base + i; p.updatedAt = Store.now(); }); Store.save(); }));
    el.onclick = (e) => {
      const r = e.target.closest('.trow'); if (!r) return;
      const id = r.dataset.id; const act = e.target.closest('[data-act]');
      if (act && act.dataset.act === 'check') { check(id, r); return; }
      if (act && act.dataset.act === 'star') { const p = Store.post(id); Store.updateTodo(id, { starred: !p.starred }); refresh(); return; }
      if (e.target.closest('.handle')) return;
      st.sel = st.sel === id ? null : id; renderList(); renderDetail();
    };
  }
  function check(id, rowEl) {
    const p = Store.post(id); const was = p.done;
    if (rowEl && !was) { rowEl.classList.add('done', 'pop'); }
    setTimeout(() => {
      Store.toggleTodo(id);
      if (!was && p.repeat) UI.toast(`다음 할 일을 ${K.dueLabel(Store.nextDue(p))}에 만들었어요.`);
      refresh();
    }, rowEl && !was ? 260 : 0);
  }
  function refresh() { renderLeft(); renderList(); renderDetail(true); const h = $('.tdhead'); if (h && viewEl) { const keep = $('#tdAddIn') && document.activeElement === $('#tdAddIn'); const s = todayStats(); const pct = s.total ? Math.round(s.done / s.total * 100) : 0; $('.tdprog', viewEl).innerHTML = `<span class="ring" style="--p:${pct}"><b>${pct}%</b></span><span><b>${s.total ? `오늘 ${s.total}개 중 ${s.done}개 했어요` : '오늘 할 일이 없어요'}</b><br><span>${s.late ? `지난 일 ${s.late}개 · ` : ''}내일 ${s.tomorrow}개</span></span>`; $('.tdhead h1 .cnt', viewEl).textContent = st.view === 'done' && st.cat === undefined ? listFor().length : listFor().filter((x) => !x.done).length; if (keep) $('#tdAddIn').focus(); } App.renderNav(); }

  // ---- 상세 칸 ----
  let saveT = null;
  function renderDetail(soft) {
    const el = $('#tdDetail'); if (!el) return;
    const p = st.sel && Store.post(st.sel);
    document.body.classList.toggle('td-sheet', !!p);
    if (!p) { el.innerHTML = `<div class="tddempty">${ic('done', 34, '#C9C2FF')}<b>할 일을 누르면<br>여기서 자세히 고칠 수 있어요</b><span>날짜·시간·반복·분류·하위 할 일·메모·연결된 글</span></div>`; return; }
    if (soft && el.dataset.id === p.id && el.contains(document.activeElement) && document.activeElement.matches('input,textarea,select')) { paintSubsHead(p); return; }
    el.dataset.id = p.id;
    const c = catOf(p); const link = p.linkId && Store.post(p.linkId);
    const linkMenu = link ? (Store.menu(link.menuId) || {}).name || (link.menuId === Store.MEMO ? '메모장' : '') : '';
    const remindOpts = [[-1, '알림 없음'], [0, '정시에'], [5, '5분 전'], [10, '10분 전'], [30, '30분 전'], [60, '1시간 전']];
    el.innerHTML = `<div class="dh"><span>할 일 자세히</span><span class="acts"><button type="button" data-act="del" aria-label="휴지통으로">${ic('trash', 16)}</button><button type="button" data-act="close" aria-label="닫기">${ic('x', 16)}</button></span></div>
      <div class="dt">${circle(p)}<textarea id="tdTitle" rows="1" aria-label="할 일 제목">${esc(p.title)}</textarea><button type="button" class="tstar${p.starred ? ' on' : ''}" data-act="star" aria-label="중요">${ic('star', 20, p.starred ? '#FFB020' : 'currentColor', p.starred ? '#FFB020' : 'none')}</button></div>
      <div class="dr"><span class="k">시작</span><label class="dv">${p.start ? esc(K.dueLabel(p.start)) : '<em>날짜</em>'}<input type="date" id="tdStart" value="${esc(p.start || '')}" aria-label="시작 날짜"></label><label class="dv t">${p.startTime ? esc(K.timeLabel(p.startTime)) : '<em>시간</em>'}<input type="time" id="tdStartTime" value="${esc(p.startTime || '')}" aria-label="시작 시간"></label>${p.start || p.startTime ? `<button type="button" data-act="nostart" aria-label="시작 지우기">${ic('x', 13)}</button>` : '<span class="xx"></span>'}</div>
      <div class="dr"><span class="k">종료</span><label class="dv">${p.due ? esc(K.dueLabel(p.due)) : '<em>날짜</em>'}<input type="date" id="tdDue" value="${esc(p.due || '')}" aria-label="종료 날짜"></label><label class="dv t">${p.time ? esc(K.timeLabel(p.time)) : '<em>시간</em>'}<input type="time" id="tdTime" value="${esc(p.time || '')}" aria-label="종료 시간"></label>${p.due || p.time ? `<button type="button" data-act="nodue" aria-label="종료 지우기">${ic('x', 13)}</button>` : '<span class="xx"></span>'}</div>
      <div class="dq">${[['오늘', todayYmd()], ['내일', K.ymd(K.addDays(K.today0(), 1))], ['다음 주', K.ymd(K.addDays(K.today0(), ((8 - K.today0().getDay()) % 7) || 7))], ['지우기', '']].map(([n, v]) => `<button type="button" data-due="${v}"${(p.due || '') === v && v ? ' class="on"' : ''}>${n}</button>`).join('')}</div>
      ${p.time || p.startTime ? `<label class="df">${ic('bell', 15, V)}<span class="k">${p.startTime ? '시작 알림' : '알림'}</span><select id="tdRemind">${remindOpts.map(([v, n]) => `<option value="${v}"${(p.remind == null ? 10 : p.remind) === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
      <label class="df">${ic('rep', 15, V)}<span class="k">반복</span><select id="tdRep">${K.REPEATS.map(([k, n]) => `<option value="${k}"${(p.repeat ? p.repeat.kind : '') === k ? ' selected' : ''}>${k === 'weekly' && p.due ? '매주 ' + K.DAYS[K.parseYmd(p.due).getDay()] + '요일' : k === 'monthly' && p.due ? '매월 ' + K.parseYmd(p.due).getDate() + '일' : k === 'yearly' && p.due ? `매년 ${K.parseYmd(p.due).getMonth() + 1}월 ${K.parseYmd(p.due).getDate()}일` : n}</option>`).join('')}</select></label>
      <label class="df"><span class="ci"><i style="background:${esc((c || {}).color || '#B8BBD0')}"></i></span><span class="k">분류</span><select id="tdCat"><option value="">분류 없음</option>${cats().map((x) => `<option value="${x.id}"${p.categoryId === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      <div class="ds"><div class="sh" id="tdSubsHead"></div><div id="tdSubs">${(p.subs || []).map((x) => `<div class="si${x.done ? ' done' : ''}" data-sid="${x.id}"><button type="button" class="sck${x.done ? ' on' : ''}" data-act="sub" aria-label="${x.done ? '다시' : '했어요'}">${x.done ? ic('tick', 10, '#fff', 'none', 3.4) : ''}</button><input type="text" value="${esc(x.t)}" aria-label="하위 할 일"><button type="button" class="sx" data-act="subdel" aria-label="지우기">${ic('x', 13)}</button></div>`).join('')}</div>
        <form id="tdSubAdd" class="sadd"><span>+</span><input type="text" placeholder="하위 할 일 추가" aria-label="하위 할 일 추가"></form></div>
      <div class="ds"><div class="sh">${ic('note', 14, V)}메모</div><textarea id="tdNote" class="note" rows="3" placeholder="짧게 적어 두기">${esc(p.note || '')}</textarea></div>
      <div class="ds"><div class="sh">${ic('doc', 14, V)}연결된 글</div>${link ? `<div class="lk"><a href="${link.menuId === Store.MEMO ? '#/memo/' + link.id : '#/edit/' + link.id}"><span class="e">${link.menuId === Store.MEMO ? '🗒️' : Home.iconOf(Store.menu(link.menuId))}</span><span class="t"><b>${esc(link.title || '제목 없음')}</b><span>${esc(linkMenu)}</span></span>${ic('ext', 14)}</a><button type="button" data-act="unlink" aria-label="연결 풀기">${ic('x', 13)}</button></div>` : `<button type="button" class="lkadd" data-act="link">+ 글 연결하기</button>`}</div>
      <div class="dbtns"><button type="button" data-act="later">내일로 미루기</button><button type="button" class="ok" data-act="check">${p.done ? '다시 할 일로' : '했어요'}</button></div>
      <div class="dfoot">${p.done ? `${UI.fmtShort(p.doneAt)} ${UI.fmtTime(p.doneAt)}에 했어요` : `만든 날 ${UI.fmtShort(p.createdAt)}`} · 고치면 바로 저장</div>`;
    paintSubsHead(p);
    const save = (patch, full) => { Store.updateTodo(p.id, patch); if (full) { refresh(); renderDetail(); } else { renderLeft(); renderList(); } };
    const ta = $('#tdTitle'); const grow = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; }; grow();
    ta.oninput = () => { grow(); clearTimeout(saveT); saveT = setTimeout(() => save({ title: ta.value.replace(/\n/g, ' ').trim() }), 400); };
    ta.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); ta.blur(); } };
    // 종료가 시작보다 앞서지 않게 맞추고, 날짜를 바꾸면 매월·매년 반복 날도 함께 바꿔요
    const when = (patch) => {
      const x = Object.assign({ start: p.start || '', startTime: p.startTime || '', due: p.due || '', time: p.time || '' }, patch);
      if (x.startTime && !x.start) x.start = x.due || todayYmd();
      if (x.time && !x.due) x.due = x.start || todayYmd();
      if (x.start && !x.due) x.due = x.start;
      if (x.start && x.due < x.start) { if ('due' in patch) x.start = x.due; else x.due = x.start; }
      if (x.start && x.due === x.start && x.startTime && x.time && x.time < x.startTime) { if ('time' in patch) x.startTime = x.time; else x.time = x.startTime; }
      if (p.repeat && p.repeat.day && x.due !== p.due) x.repeat = { kind: p.repeat.kind };
      save(x, true); if (x.time || x.startTime) askNotify();
    };
    $('#tdStart').onchange = (e) => when(e.target.value ? { start: e.target.value } : { start: '', startTime: '' });
    $('#tdStartTime').onchange = (e) => when({ startTime: e.target.value });
    $('#tdDue').onchange = (e) => when(e.target.value ? { due: e.target.value } : { due: '', time: '', start: '', startTime: '' });
    $('#tdTime').onchange = (e) => when({ time: e.target.value });
    $$('.dr input', el).forEach((i) => { i.onclick = () => { try { i.showPicker(); } catch (_) { /* 기기가 알아서 엶 */ } }; });
    const rm = $('#tdRemind'); if (rm) rm.onchange = (e) => save({ remind: +e.target.value }, true);
    $('#tdRep').onchange = (e) => save({ repeat: e.target.value ? { kind: e.target.value } : null, due: p.due || (e.target.value ? todayYmd() : '') }, true);
    $('#tdCat').onchange = (e) => save({ categoryId: e.target.value || null }, true);
    const note = $('#tdNote'); note.oninput = () => { clearTimeout(saveT); saveT = setTimeout(() => save({ note: note.value }), 500); };
    $('#tdSubAdd').onsubmit = (e) => { e.preventDefault(); const i = $('input', e.target); const t = i.value.trim(); if (!t) return; save({ subs: (p.subs || []).concat({ id: Store.uid('s'), t, done: false }) }, true); setTimeout(() => $('#tdSubAdd input').focus(), 0); };
    $$('#tdSubs input').forEach((i) => { i.onchange = () => { const sid = i.closest('[data-sid]').dataset.sid; save({ subs: p.subs.map((x) => (x.id === sid ? Object.assign({}, x, { t: i.value.trim() }) : x)).filter((x) => x.t) }, true); }; });
    el.onclick = (e) => {
      const a = e.target.closest('[data-act],[data-due]'); if (!a) return;
      if (a.dataset.due !== undefined) { if (!a.dataset.due) when({ due: '', time: '', start: '', startTime: '' }); else if (p.start) { const gap = K.diffDays(p.due) - K.diffDays(p.start); when({ start: a.dataset.due, due: K.ymd(K.addDays(K.parseYmd(a.dataset.due), Math.max(0, gap))) }); } else when({ due: a.dataset.due }); return; }
      const act = a.dataset.act;
      if (act === 'check') { check(p.id); if (window.matchMedia('(max-width:1100px)').matches) { st.sel = null; setTimeout(renderDetail, 280); } }
      else if (act === 'star') save({ starred: !p.starred }, true);
      else if (act === 'close') { st.sel = null; renderList(); renderDetail(); }
      else if (act === 'del') { Store.trashPosts([p.id]); st.sel = null; UI.toast('휴지통으로 옮겼어요.'); refresh(); renderDetail(); }
      else if (act === 'nostart') when({ start: '', startTime: '' });
      else if (act === 'nodue') when({ due: '', time: '', start: '', startTime: '' });
      else if (act === 'later') { const tm = K.addDays(K.dayOf(p) > 0 ? K.parseYmd(K.anchor(p)) : K.today0(), 1); const gap = p.start && p.due ? K.diffDays(p.due) - K.diffDays(p.start) : 0; save(p.start ? { start: K.ymd(tm), due: K.ymd(K.addDays(tm, gap)) } : { due: K.ymd(tm) }, true); st.sel = null; renderList(); renderDetail(); UI.toast('내일로 미뤘어요.'); }
      else if (act === 'sub' || act === 'subdel') { const sid = a.closest('[data-sid]').dataset.sid; save({ subs: act === 'subdel' ? p.subs.filter((x) => x.id !== sid) : p.subs.map((x) => (x.id === sid ? Object.assign({}, x, { done: !x.done }) : x)) }, true); }
      else if (act === 'unlink') save({ linkId: null }, true);
      else if (act === 'link') pickPost().then((id) => { if (id) save({ linkId: id }, true); });
    };
  }
  function paintSubsHead(p) {
    const h = $('#tdSubsHead'); if (!h) return;
    const n = (p.subs || []).length, d = (p.subs || []).filter((x) => x.done).length;
    h.innerHTML = `${ic('sub', 14, V)}하위 할 일${n ? ` <em>${d}/${n}</em><i class="bar"><i style="width:${Math.round(d / n * 100)}%"></i></i>` : ''}`;
  }
  // 연결할 글 고르기
  function pickPost() {
    const lockedMenu = (id) => { const m = Store.menu(id); return !!(m && m.locked); };
    const list = Store.state.posts.filter((p) => !p.deletedAt && p.menuId !== Store.TODO && !lockedMenu(p.menuId)).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    const rowsOf = (q) => list.filter((p) => !q || (p.title || '').toLowerCase().includes(q.toLowerCase())).slice(0, 40).map((p) => `<label><input type="radio" name="pp" class="chk" value="${p.id}">${esc(p.title || '제목 없음')} <span style="color:var(--muted);font-size:12px">· ${esc(p.menuId === Store.MEMO ? '메모장' : (Store.menu(p.menuId) || {}).name || '')}</span></label>`).join('') || '<div style="color:var(--muted);padding:10px">찾는 글이 없어요.</div>';
    return UI.modal({ title: '연결할 글 고르기', body: `<input type="search" class="field-in" id="ppQ" placeholder="제목으로 찾기" style="width:100%;height:38px;border:1px solid var(--line);border-radius:10px;padding:0 12px;font:inherit;margin-bottom:10px;box-sizing:border-box"><div class="choice-list" id="ppList" style="max-height:320px;overflow:auto">${rowsOf('')}</div>`,
      buttons: [{ label: '취소', value: null }, { label: '연결', kind: 'primary', value: (root) => ($('input[name=pp]:checked', root) || {}).value || null }],
      onOpen: (root) => { const q = $('#ppQ', root); q.oninput = () => { $('#ppList', root).innerHTML = rowsOf(q.value.trim()); }; } });
  }

  // ---- 메모장의 「할 일」 분류 → 할 일로 (처음 한 번만 묻기) ----
  async function askMemoMove() {
    const s = Store.state.settings; if (s.todoMemoAsked) return;
    const mc = Store.categoriesOf(Store.MEMO).find((c) => c.name === '할 일');
    const ms = mc ? Store.inCategory(Store.memos(), mc.id) : [];
    if (!ms.length) { s.todoMemoAsked = true; Store.save(); return; }
    s.todoMemoAsked = true; Store.save();
    const ok = await UI.confirm('메모장의 「할 일」 메모를 할 일로 옮길까요?', `메모 ${ms.length}개를 할 일로 만들어요. 원래 메모는 메모장에 그대로 남아요.`, '옮기기');
    if (!ok) return;
    const scratch = document.createElement('div');
    ms.forEach((m) => {
      scratch.innerHTML = m.html || '';
      const subs = $$('li[data-type="taskItem"]', scratch).map((li) => ({ id: Store.uid('s'), t: li.textContent.trim(), done: li.getAttribute('data-checked') === 'true' })).filter((x) => x.t);
      Store.newTodo({ title: m.title || (m.text || '').split('\n')[0] || '메모에서 온 할 일', done: !!m.done, doneAt: m.done ? Store.now() : null, subs, linkId: m.id, starred: !!m.starred });
    });
    UI.toast(`할 일 ${ms.length}개를 만들었어요.`); refresh();
  }

  // ---- 알림 ----
  async function askNotify() {
    if (Desk.isApp || !('Notification' in window) || Notification.permission !== 'default' || Store.state.settings.todoNotifyAsked) return;
    Store.state.settings.todoNotifyAsked = true; Store.save();
    try { await Notification.requestPermission(); } catch (_) { /* 브라우저가 안 물어봄 */ }
  }
  function notify(p) {
    const body = `${K.timeLabel(p.startTime || p.time)}${p.startTime ? ' 시작' : ''} · ${p.title}`;
    Desk.notify('정창실 할 일', body, p.id, '#/todo/i/' + p.id);
    UI.toast('⏰ ' + body);
  }
  function tick() {
    const now = Date.now(); let sent = {};
    try { sent = JSON.parse(localStorage.getItem('jcs2-todo-notified') || '{}'); } catch (_) { sent = {}; }
    let changed = false;
    Store.todos().forEach((p) => {
      const day = p.startTime ? p.start : p.due; const time = p.startTime || p.time;
      if (p.done || !day || !time || p.remind == null || p.remind < 0) return;
      const at = new Date(day + 'T' + time + ':00').getTime() - p.remind * 60000;
      const key = p.id + '@' + day + time + p.remind;
      if (now >= at && now - at < 15 * 60000 && !sent[key]) { sent[key] = now; changed = true; notify(p); }
    });
    if (changed) { Object.keys(sent).forEach((k) => { if (now - sent[k] > 3 * 864e5) delete sent[k]; }); localStorage.setItem('jcs2-todo-notified', JSON.stringify(sent)); }
  }
  function start() { tick(); setInterval(tick, 30000); }

  // ---- 홈 카드 ----
  function homeCard() {
    const s = todayStats();
    const items = Store.todos().filter((p) => !p.done && K.dayOf(p) != null && K.dayOf(p) <= 0).sort((a, b) => (K.dayOf(a) - K.dayOf(b)) || sortKey(a, b));
    const shown = items.slice(0, 12);
    const pct = s.total ? Math.round(s.done / s.total * 100) : 0;
    return `<section class="sec"><div class="h"><h2>✅ 오늘 할 일</h2><span class="cnt">${s.left}</span><span class="grow"></span><a class="all" href="#/todo">모두 보기 ›</a></div>
      <div class="tdhome" id="tdHome"><div class="pg"><i style="--p:${pct}%"></i><span>${s.done}/${s.total}</span></div>
      ${shown.length ? '<div class="hg">' + shown.map((p) => `<div class="hr" data-id="${p.id}">${circle(p, K.dayOf(p) < 0)}<a href="#/todo/i/${p.id}">${esc(p.title)}</a><span${K.dayOf(p) < 0 ? ' class="lt"' : ''}>${esc(K.dayOf(p) < 0 ? K.dueLabel(p.due) + ' 못 한 일' : p.start ? K.rangeLabel(p) : p.time ? K.timeLabel(p.time) : p.repeat ? K.repeatLabel(p) : '')}</span></div>`).join('') + '</div>' : `<div class="none">${s.total ? '오늘 할 일을 다 했어요 🎉' : '오늘 할 일이 없어요. <a href="#/todo">할 일 추가</a>'}</div>`}
      ${items.length > shown.length ? `<a class="late" style="color:var(--v)" href="#/todo">+ ${items.length - shown.length}개 더 보기</a>` : ''}</div></section>`;
  }
  function bindHome(root, rerender) {
    const el = $('#tdHome', root); if (!el) return;
    el.onclick = (e) => { const b = e.target.closest('[data-act="check"]'); if (!b) return; e.preventDefault(); const id = b.closest('[data-id]').dataset.id; b.classList.add('on'); setTimeout(() => { Store.toggleTodo(id); App.renderNav(); rerender(); }, 220); };
  }
  function todayLeft() { return todayStats().left; }

  window.Todo = { render, add, start, homeCard, bindHome, todayLeft, leave() { st.sel = null; document.body.classList.remove('td-sheet'); } };
})();
