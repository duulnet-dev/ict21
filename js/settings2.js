/* 정창실 2.0 — 설정(시안 ⑦): 왼쪽 탭 + 메뉴 관리. 나머지 탭은 1.0 설정 칸을 그대로 씁니다. */
(function () {
  const { esc, $, $$ } = UI;
  const TABS = [['menus', '🧭', '메뉴 관리'], ['lock', '🔒', '잠금·암호'], ['sticky', '🗒️', '포스트잇 모양'], ['alarm', '🔔', '알림'], ['catch', '📲', '폰·아이패드에서 담기'], ['keys', '⌨️', '단축키'], ['sync', '☁️', '동기화·백업'], ['font', '🔤', '글꼴·화면'], ['trash', '🗑️', '휴지통']];
  const OLD = { lock: ['lock'], sync: ['drive', 'backup'], trash: ['trash'], drive: ['drive'], backup: ['backup'] };
  const EMOS = ['📚', '🎬', '🍳', '✈️', '💼', '🎵', '🌱', '🧠', '📁', '📝', '🎨', '💰'];
  const KINDS = [['doc', '문서형', '쪽 단위 문서창 (아이디어노트처럼)'], ['scrap', '스크랩형', '링크·사진 카드 (스크랩처럼)'], ['memo', '메모형', '짧은 포스트잇 (메모장처럼)']];
  let form = null; // 새 메뉴 만들기 칸 { icon, name, kind, locked }
  let editing = null;

  const patchMenu = (id, patch) => { const m = Store.menu(id); if (!m) return; Object.assign(m, patch, { updatedAt: Store.now() }); Store.save(); };
  const toggle = (on, attrs) => `<button type="button" class="tgl${on ? ' on' : ''}" role="switch" aria-checked="${on}" ${attrs}><i></i></button>`;

  function menuRows() {
    const menus = Store.menus();
    const row = (m) => {
      const fixed = m.system || m.id === Store.INBOX || m.locked;
      const cats = Store.categoriesOf(m.id).length;
      const ed = editing === m.id;
      return `<div class="srow${m.hidden ? ' off' : ''}" data-sort-id="${m.id}"><span class="grip handle" tabindex="0" role="button" aria-label="${esc(m.name)} 순서 바꾸기">${IC('grip', 16)}</span><span class="e">${esc(Home.iconOf(m))}</span>
        <span class="nm">${ed ? `<input value="${esc(m.name)}" maxlength="30" data-rename="${m.id}" aria-label="메뉴 이름">` : esc(m.name)}${fixed ? ' <small>기본 메뉴</small>' : ''}${m.locked ? ` <span class="lk">${IC('lock', 11, 2.2)} 암호</span>` : ''}</span>
        <span class="ct">분류 ${cats}</span><span class="sm">보이기</span>${toggle(!m.hidden, `data-vis="${m.id}" aria-label="${esc(m.name)} 보이기"`)}
        <button type="button" class="ib" data-ren="${m.id}" title="이름 바꾸기">${IC('edit', 15)}</button><button type="button" class="ib" data-delm="${m.id}" title="지우기" ${fixed ? 'disabled' : ''}>${IC('trash', 15)}</button></div>`;
    };
    const fixedRow = (e, name, menuId) => `<div class="srow"><span class="grip" style="opacity:.3">${IC('grip', 16)}</span><span class="e">${e}</span><span class="nm">${name} <small>기본 메뉴</small></span><span class="ct">분류 ${Store.categoriesOf(menuId).length}</span><span class="sm" style="visibility:hidden">보이기</span>${toggle(true, 'disabled aria-label="항상 보여요"')}<button type="button" class="ib" disabled>${IC('edit', 15)}</button><button type="button" class="ib" disabled>${IC('trash', 15)}</button></div>`;
    return `<div id="sMenus">${menus.map(row).join('')}</div>${fixedRow('✅', '할 일', Store.TODO)}${fixedRow('🗒️', '메모장', Store.MEMO)}${fixedRow('✨', '오늘의 명언', Store.QUOTES)}`;
  }
  function menusTab() {
    return `<section class="scard"><div class="sh"><div><b>메뉴 관리</b><div class="d">끌어서 순서를 바꾸고, 쓰지 않는 메뉴는 숨겨요.</div></div><span class="grow"></span><button type="button" class="bt-d" id="sNew" style="height:34px;padding:0 12px">+ 새 메뉴</button></div>${menuRows()}</section>
      ${form ? `<section class="scard sform"><b style="font-size:14px;letter-spacing:-0.03em">새 메뉴 만들기</b>
        <div class="r1"><div class="f"><span class="l">아이콘</span><div class="emos">${EMOS.map((e) => `<button type="button" data-emo="${e}" class="${form.icon === e ? 'on' : ''}">${e}</button>`).join('')}</div></div>
          <div class="f" style="flex:1"><span class="l">이름</span><input id="fName" value="${esc(form.name)}" maxlength="30" placeholder="예: 독서 기록"></div></div>
        <div class="f"><span class="l">어떤 모양으로 쓸까요?</span><div class="kinds">${KINDS.map(([k, t, d]) => `<button type="button" data-kind="${k}" class="${form.kind === k ? 'on' : ''}"><b>${t}</b><span>${d}</span></button>`).join('')}</div></div>
        <div class="r2"><label><span class="cb${form.locked ? ' on' : ''}" id="fLock" role="checkbox" aria-checked="${form.locked}" tabindex="0"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></span> 이 메뉴도 암호로 잠그기</label><span class="grow"></span><button type="button" class="cn" id="fCancel">취소</button><button type="button" class="bt-g" id="fMake" style="height:34px;padding:0 16px">만들기</button></div></section>` : ''}
      <section class="scard sinfo"><div><b>🔒 잠금</b><span>정창실을 열 때마다 4자리 · <em>${Store.state.settings.pinHash ? '켜짐' : '꺼짐'}</em><br>일기는 따로 4자리 · <em>${Store.state.settings.diaryPinHash ? '켜짐' : '꺼짐'}</em></span></div>
        <div><b>🗒️ 포스트잇 모양</b><div style="display:flex;gap:6px">${skinPills()}</div></div></section>`;
  }
  const SKINS = [['paper', '종이'], ['glass', '유리'], ['stack', '겹친 종이']];
  const skinPills = () => SKINS.map(([k, t]) => `<button type="button" class="pill${(Store.state.settings.stickySkin || 'paper') === k ? ' dark' : ''}" data-skin="${k}">${t}</button>`).join('');

  function simpleTab(tab) {
    if (tab === 'sticky') return `<section class="scard sp"><b>포스트잇 모양</b><div class="d">윈도우 화면에 붙이는 포스트잇(Ctrl+Alt+M)의 모양이에요.</div><div style="display:flex;gap:8px;margin-top:12px">${skinPills()}</div></section>`;
    if (tab === 'alarm') {
      const w = Weekly.conf(); const perm = Desk.isApp ? '' : !('Notification' in window) ? '이 브라우저는 알림을 띄울 수 없어요. 홈 화면의 띠로만 알려요.' : Notification.permission === 'granted' ? '' : Notification.permission === 'denied' ? '브라우저 설정에서 이 사이트의 알림이 막혀 있어요. 지금은 홈 화면의 띠로만 알려요.' : '알림을 허락하면 화면 알림도 떠요.';
      return `<section class="scard sp"><div class="alh"><div><b>수집함 주간 정리 알림</b><div class="d">일주일에 한 번, 수집함에 담아 둔 것이 있으면 알려요. 비어 있으면 알리지 않아요.</div></div>${toggle(w.on, 'id="wkOn" aria-label="수집함 주간 정리 알림"')}</div>
        <div class="f" style="margin-top:14px"><span class="l">요일</span><div class="alr">${['일', '월', '화', '수', '목', '금', '토'].map((d, i) => `<button type="button" class="pill${w.day === i ? ' dark' : ''}" data-wd="${i}">${d}</button>`).join('')}</div></div>
        <div class="f" style="margin-top:12px;max-width:180px"><span class="l">시간</span><input type="time" id="wkTime" value="${esc(w.time)}"></div>
        ${perm ? `<div class="d" style="margin-top:12px">${perm}</div>${!Desk.isApp && 'Notification' in window && Notification.permission === 'default' ? '<button type="button" class="pill" id="wkPerm" style="margin-top:8px">화면 알림 허락하기</button>' : ''}` : ''}
        <div class="d" style="margin-top:12px">${Desk.isApp ? '프로그램이 켜져 있으면(작은 아이콘으로 숨어 있어도) 윈도우 알림이 떠요.' : '웹에서는 정창실이 열려 있을 때 알림이 떠요.'} 꺼져 있었다면 다음에 열 때 알려요. 이 설정은 기기마다 따로예요.</div></section>`;
    }
    if (tab === 'catch') {
      const base = 'https://duulnet-dev.github.io/ict21/';
      return `<section class="scard sp"><b>갤럭시 (안드로이드)</b><div class="d">유튜브·인터넷·갤러리에서 「공유하기」를 누르고 정창실을 고르면 수집함에 담겨요.</div>
        <ol class="ctl"><li>크롬으로 <a href="${base}" target="_blank" rel="noopener">정창실 주소</a>를 열어요.</li><li>오른쪽 위 ⋮ › 「홈 화면에 추가」 › 「설치」를 눌러요.</li><li>이제 다른 앱에서 공유하기 › 「정보창조실천」을 고르면 끝이에요. 글·링크·사진을 담을 수 있어요.</li></ol>
        <div class="d">예전에 설치해 두었는데 공유 목록에 안 보이면, 홈 화면의 앱을 지우고 다시 설치해 주세요. 지우기 전에 드라이브 동기화가 되어 있는지 꼭 확인해 주세요.</div></section>
      <section class="scard sp"><b>아이패드·아이폰</b><div class="d">애플 기기는 웹앱이 공유 목록에 바로 나올 수 없어서, 「단축어」 앱으로 한 번만 만들어 두어요.</div>
        <ol class="ctl"><li>「단축어」 앱에서 + 를 누르고 이름을 「정창실에 담기」로 정해요.</li><li>단축어 정보(ⓘ)에서 「공유 시트에서 보기」를 켜요. 받는 종류는 URL과 텍스트만 남겨요.</li><li>동작 추가 › 「URL 인코딩」을 넣고, 넣을 내용은 「단축어 입력」으로 해요.</li><li>동작 추가 › 「텍스트」를 넣고 아래 주소를 붙여 넣은 다음, 바로 뒤에 「URL로 인코딩된 텍스트」를 이어 붙여요.</li><li>동작 추가 › 「URL 열기」를 넣으면 끝이에요. 사파리에서 공유 › 「정창실에 담기」를 눌러 보세요.</li></ol>
        <div class="ctc"><code id="ctUrl">${base}share.html#text=</code><button type="button" class="pill" id="ctCopy">주소 복사</button></div>
        <div class="d">단축어는 사파리로 열려요. 사파리와 홈 화면에 추가한 앱은 저장 공간이 서로 달라서, 사파리에서 연 정창실에도 드라이브를 연결해 두어야 다른 기기로 넘어가요. 사진은 이 방법으로 담을 수 없어요.</div></section>`;
    }
    if (tab === 'keys') return `<section class="scard sp"><b>단축키</b><div class="d">PC 프로그램(정창실 2.0)이 켜져 있으면 어느 화면에서든 돼요.</div>
      <div class="keysl">${[['Ctrl Alt J', '빠른 기록 창 열기'], ['Ctrl Alt M', '윈도우 포스트잇 열기·닫기'], ['Ctrl K', '찾기'], ['Ctrl S', '지금 저장'], ['Alt ↑ / Alt ↓', '목록에서 순서 바꾸기'], ['Delete', '고른 글 휴지통으로']].map(([k, t]) => `<div><span class="kbd">${k}</span><span>${t}</span></div>`).join('')}</div></section>`;
    if (tab === 'font') {
      const s = Store.state.settings;
      return `<section class="scard sp"><b>글꼴·화면</b><div class="d">내 이름은 홈 인사말에 나와요. 글자 크기는 화면 전체에 적용돼요.</div>
        <div class="f" style="margin-top:12px;max-width:360px"><span class="l">부를 이름</span><input id="uName" value="${esc(s.userName || '')}" maxlength="12" placeholder="예: 승호"></div>
        <div class="f" style="margin-top:12px"><span class="l">글자 크기</span><div style="display:flex;gap:6px">${[[0.92, '조금 작게'], [1, '보통'], [1.08, '조금 크게']].map(([v, t]) => `<button type="button" class="pill${(s.fontScale || 1) === v ? ' dark' : ''}" data-fs="${v}">${t}</button>`).join('')}</div></div></section>`;
    }
    return '';
  }

  function render(view, section) {
    const tab = section === 'drive' || section === 'backup' ? 'sync' : TABS.some((t) => t[0] === section) ? section : 'menus';
    view.innerHTML = `<div><div class="crumb2">정창실을 내 방식대로</div><h1 class="h24">설정</h1></div>
      <div class="sgrid"><nav class="stabs">${TABS.map(([k, e, t]) => `<a href="#/settings/${k}" class="${k === tab ? 'on' : ''}"><span>${e}</span>${t}</a>`).join('')}</nav>
      <div class="sbody" id="sBody">${tab === 'menus' ? menusTab() : OLD[tab] ? '' : simpleTab(tab)}</div></div>`;
    const body = $('#sBody');
    if (OLD[tab]) {
      window.SettingsHook = (v) => {
        $$('.page-head', v).forEach((x) => x.remove());
        $$('.panel', v).forEach((p) => { if (!OLD[tab].includes(p.id.replace('sec-', ''))) p.remove(); });
        if (tab === 'lock') {
          const s = Store.state.settings;
          const d = document.createElement('section'); d.className = 'panel';
          d.innerHTML = `<div class="panel-head"><div><h2>일기 암호</h2><p class="desc" style="margin:0">일기 메뉴에 들어갈 때 따로 숫자 4자리를 눌러요. 일기에서 나가면 다시 잠겨요.</p></div>
            <div style="display:flex;gap:10px;align-items:center">${s.diaryPinHash ? '<button type="button" class="btn" id="dPinOff">끄기</button>' : ''}<button type="button" class="btn primary" id="dPinSet">${s.diaryPinHash ? '바꾸기' : '정하기'}</button></div></div>`;
          v.querySelector('.set-grid').appendChild(d);
          $('#dPinSet').onclick = async () => { if (await Lock.setDiaryPin()) render(view, 'lock'); };
          const off = $('#dPinOff'); if (off) off.onclick = async () => { if (await UI.confirm('일기 암호를 끌까요?', '일기를 열 때 암호를 묻지 않아요.', '끄기')) { s.diaryPinHash = null; await Store.save(true); render(view, 'lock'); } };
        }
      };
      SettingsOld.render(body, OLD[tab][0]);
      return;
    }
    if (tab === 'menus') bindMenus(view);
    $$('[data-skin]', view).forEach((b) => { b.onclick = async () => { Store.state.settings.stickySkin = b.dataset.skin; await Store.save(true); render(view, tab); UI.toast('포스트잇 모양을 바꿨어요.'); }; });
    $$('[data-fs]', view).forEach((b) => { b.onclick = async () => { Store.state.settings.fontScale = +b.dataset.fs; await Store.save(true); applyScale(); render(view, tab); }; });
    const wk = $('#wkOn');
    if (wk) {
      const again = () => render(view, 'alarm');
      wk.onclick = async () => { await Weekly.set({ on: !Weekly.conf().on }); again(); };
      $$('[data-wd]', view).forEach((b) => { b.onclick = async () => { await Weekly.set({ day: +b.dataset.wd }); again(); }; });
      $('#wkTime').onchange = async (e) => { if (e.target.value) { await Weekly.set({ time: e.target.value }); UI.toast('알림 시간을 바꿨어요.'); } };
      const pm = $('#wkPerm'); if (pm) pm.onclick = async () => { await Notification.requestPermission(); again(); };
    }
    const cc = $('#ctCopy'); if (cc) cc.onclick = () => navigator.clipboard.writeText($('#ctUrl').textContent).then(() => UI.toast('주소를 복사했어요.'));
    const un = $('#uName'); if (un) un.onchange = async () => { Store.state.settings.userName = un.value.trim(); await Store.save(true); UI.toast('이름을 저장했어요.'); };
  }
  function applyScale() { document.documentElement.style.zoom = String(Store.state.settings.fontScale || 1); }

  function bindMenus(view) {
    const again = () => { App.renderNav(); render(view, 'menus'); };
    Sortable($('#sMenus'), (ids) => { Store.reorderMenus(ids); App.renderNav(); });
    $('#sNew').onclick = () => { form = form || { icon: '📚', name: '', kind: 'doc', locked: false }; render(view, 'menus'); setTimeout(() => { const n = $('#fName'); if (n) n.focus(); }, 30); };
    $$('[data-vis]', view).forEach((b) => { b.onclick = () => { const m = Store.menu(b.dataset.vis); patchMenu(m.id, { hidden: !m.hidden }); again(); }; });
    $$('[data-ren]', view).forEach((b) => { b.onclick = () => { editing = editing === b.dataset.ren ? null : b.dataset.ren; render(view, 'menus'); const i = $('[data-rename]', view); if (i) { i.focus(); i.select(); } }; });
    const ri = $('[data-rename]', view);
    if (ri) { const done = () => { const v = ri.value.trim(); if (v) Store.renameMenu(ri.dataset.rename, v); editing = null; again(); }; ri.onkeydown = (e) => { if (e.key === 'Enter') done(); if (e.key === 'Escape') { editing = null; again(); } }; ri.onblur = done; }
    $$('[data-delm]', view).forEach((b) => {
      b.onclick = async () => {
        const m = Store.menu(b.dataset.delm); const n = Store.postsOf(m.id).length;
        if (await UI.confirm(`「${m.name}」 메뉴를 지울까요?`, n ? `안의 글 ${n}개는 휴지통으로 옮겨져요. 휴지통에서 되살릴 수 있어요.` : '빈 메뉴예요.', '지우기', true)) { Store.deleteMenu(m.id); UI.toast('메뉴를 지웠어요.'); again(); }
      };
    });
    if (!form) return;
    $('#fName').oninput = (e) => { form.name = e.target.value; };
    $('#fName').onkeydown = (e) => { if (e.key === 'Enter') $('#fMake').click(); };
    $$('[data-emo]', view).forEach((b) => { b.onclick = () => { form.icon = b.dataset.emo; render(view, 'menus'); }; });
    $$('[data-kind]', view).forEach((b) => { b.onclick = () => { form.kind = b.dataset.kind; render(view, 'menus'); }; });
    const lk = $('#fLock'); lk.onclick = () => { form.locked = !form.locked; render(view, 'menus'); };
    lk.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); lk.click(); } };
    $('#fCancel').onclick = () => { form = null; render(view, 'menus'); };
    $('#fMake').onclick = () => {
      const name = (form.name || '').trim(); if (!name) { UI.toast('메뉴 이름을 적어 주세요.'); $('#fName').focus(); return; }
      const m = Store.addMenu(name); patchMenu(m.id, { icon: form.icon, kind: form.kind, locked: form.locked });
      if (form.locked && !Store.state.settings.diaryPinHash) UI.toast('잠금 메뉴는 「잠금·암호」에서 정한 일기 암호로 열려요.');
      form = null; UI.toast(`「${name}」 메뉴를 만들었어요.`); again();
    };
  }

  window.Settings = { render, applyScale };
})();
