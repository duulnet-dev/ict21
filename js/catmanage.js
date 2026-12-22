/* 분류 관리 창(시안 ⑬): 끌어서 순서, 오른쪽으로 끌면 하위 분류, 이름·색 바꾸기, 지우기 */
(function () {
  const { esc, $, $$ } = UI;
  const COLORS = ['#6A5CFF', '#3D8BFF', '#22B38A', '#FF8A4C', '#E5A800', '#E5484D', '#8A63FF', '#B8BBD0'];
  const tabsOf = () => Store.menus().filter((m) => !m.hidden).map((m) => ({ id: m.id, name: m.name, icon: Home.iconOf(m) }))
    .concat([{ id: Store.TODO, name: '할 일', icon: '✅' }, { id: Store.MEMO, name: '메모장', icon: '🗒️' }, { id: Store.QUOTES, name: '오늘의 명언', icon: '✨' }]);
  const itemsOf = (menuId) => (menuId === Store.QUOTES ? Store.quotes() : Store.state.posts.filter((p) => p.menuId === menuId && !p.deletedAt));

  function open(menuId, onDone, addNow) {
    let cur = menuId; let editing = null;
    const back = document.createElement('div'); back.className = 'cm-back';
    document.body.appendChild(back);
    const close = () => { back.remove(); document.removeEventListener('keydown', onEsc); if (onDone) onDone(); };
    const onEsc = (e) => { if (e.key === 'Escape' && !editing) close(); };
    document.addEventListener('keydown', onEsc);
    back.addEventListener('click', (e) => { if (e.target === back) close(); });

    function addNew() { const c = Store.addCategory(cur, '새 분류', null, COLORS[Store.categoriesOf(cur, null).length % COLORS.length]); editing = c.id; paint(); }
    function paint() {
      const tab = tabsOf().find((t) => t.id === cur) || { name: '', icon: '📁' };
      const items = itemsOf(cur);
      const count = (id) => Store.inCategory(items, id).length;
      const row = (c, lv1) => {
        const ed = editing === c.id;
        return `<div class="cr${lv1 ? ' lv1' : ''}${ed ? ' edit' : ''}" data-id="${c.id}" data-lv="${lv1 ? 1 : 0}">
          <span class="grip" tabindex="0" role="button" aria-label="${esc(c.name)} 옮기기 (Alt+화살표)">${IC('grip', 16)}</span>${lv1 ? '<span class="el">└</span>' : ''}
          <button type="button" class="sq" data-color title="색 바꾸기" style="background:${esc(c.color || '#6A5CFF')};border:0;cursor:pointer"></button>
          <span class="nm">${ed ? `<input value="${esc(c.name)}" maxlength="30" aria-label="분류 이름">` : esc(c.name)}</span>
          <span class="k">${count(c.id)}</span>
          <button type="button" class="ib" data-edit title="이름 바꾸기">${IC('edit', 15)}</button><button type="button" class="ib del" data-del title="지우기">${IC('trash', 15)}</button></div>
          ${ed ? `<div class="colors">${COLORS.map((k) => `<button type="button" data-pick="${k}" class="${k === c.color ? 'on' : ''}" style="background:${k}" aria-label="색 ${k}"></button>`).join('')}</div>` : ''}`;
      };
      const tree = Store.categoryTree(cur);
      back.innerHTML = `<div class="cm" role="dialog" aria-label="분류 관리">
        <div class="hd"><div><div class="k">${tab.icon} ${esc(tab.name)}</div><h2>분류 관리</h2></div><span class="grow"></span>
          <div class="tabs">${tabsOf().map((t) => `<button type="button" data-tab="${t.id}" class="${t.id === cur ? 'on' : ''}">${esc(t.name)}</button>`).join('')}</div></div>
        <div class="ds">끌어서 순서를 바꾸고, 오른쪽으로 끌면 하위 분류가 돼요.</div>
        <div class="ls" id="cmList">${tree.map((n) => row(n.cat) + n.children.map((k) => row(k, true)).join('')).join('')}
          <div class="cr none"><span style="width:16px"></span><span class="sq" style="background:#ECEDF6;box-shadow:none"></span><span class="nm">분류 없음 <span style="font-size:11.5px">(지울 수 없어요)</span></span><span class="k">${count(null)}</span></div></div>
        <div class="ft"><button type="button" class="add" id="cmAdd">+ 분류 추가</button><span class="tip">분류를 지우면 안의 글은<br>「분류 없음」으로 옮겨져요</span><button type="button" class="done" id="cmDone">완료</button></div></div>`;
      const inp = $('.cr.edit input', back);
      if (inp) {
        inp.focus(); inp.select();
        const save = () => { const v = inp.value.trim(); if (v) Store.updateCategory(editing, { name: v }); };
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { save(); editing = null; paint(); } else if (e.key === 'Escape') { editing = null; paint(); } });
        inp.addEventListener('change', save);
      }
      bindDrag();
    }

    back.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-tab]'); if (t) { cur = t.dataset.tab; editing = null; paint(); return; }
      if (e.target.closest('#cmDone')) { const i = $('.cr.edit input', back); if (i && i.value.trim()) Store.updateCategory(editing, { name: i.value.trim() }); close(); return; }
      if (e.target.closest('#cmAdd')) { addNew(); return; }
      const pick = e.target.closest('[data-pick]'); if (pick) { Store.updateCategory(editing, { color: pick.dataset.pick }); paint(); return; }
      const r = e.target.closest('.cr[data-id]'); if (!r) return;
      const id = r.dataset.id;
      if (e.target.closest('[data-edit]') || e.target.closest('[data-color]')) { const i = $('.cr.edit input', back); if (i && i.value.trim()) Store.updateCategory(editing, { name: i.value.trim() }); editing = editing === id ? null : id; paint(); return; }
      if (e.target.closest('[data-del]')) {
        const c = Store.category(id); const kids = Store.categoriesOf(cur, id).length;
        if (await UI.confirm(`「${c.name}」 분류를 지울까요?`, `${kids ? `하위 분류 ${kids}개도 함께 지워져요. ` : ''}안의 글은 지워지지 않고 「분류 없음」으로 옮겨져요.`, '지우기', true)) { Store.deleteCategory(id); paint(); }
      }
    });

    // 끌기: 위아래로 순서, 오른쪽으로 하위 분류, 왼쪽으로 맨 위 층
    function bindDrag() {
      const list = $('#cmList', back);
      list.addEventListener('pointerdown', (e) => {
        const g = e.target.closest('.grip'); if (!g) return;
        const rowEl = g.closest('.cr'); e.preventDefault();
        const id = rowEl.dataset.id; const x0 = e.clientX;
        g.setPointerCapture && g.setPointerCapture(e.pointerId);
        rowEl.style.opacity = '.6';
        let target = null; let before = true;
        const rows = () => $$('.cr[data-id]', list).filter((r) => r !== rowEl);
        const clear = () => rows().forEach((r) => r.classList.remove('drop-before', 'drop-in'));
        const move = (ev) => {
          clear(); target = null;
          for (const r of rows()) { const b = r.getBoundingClientRect(); if (ev.clientY >= b.top && ev.clientY <= b.bottom) { target = r; before = ev.clientY < b.top + b.height / 2; break; } }
          rowEl.style.transform = `translateX(${Math.max(-40, Math.min(40, ev.clientX - x0))}px)`;
          if (target) target.classList.add('drop-before');
        };
        const up = (ev) => {
          g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up);
          clear(); rowEl.style.opacity = ''; rowEl.style.transform = '';
          drop(id, target && target.dataset.id, before, ev.clientX - x0);
        };
        g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
      });
      list.addEventListener('keydown', (e) => {
        const g = e.target.closest('.grip'); if (!g || !e.altKey) return;
        const id = g.closest('.cr').dataset.id; const c = Store.category(id);
        const sib = Store.categoriesOf(cur, c.parentId).map((x) => x.id); const i = sib.indexOf(id);
        if (e.key === 'ArrowUp' && i > 0) { [sib[i - 1], sib[i]] = [sib[i], sib[i - 1]]; Store.reorderCategories(sib); }
        else if (e.key === 'ArrowDown' && i < sib.length - 1) { [sib[i + 1], sib[i]] = [sib[i], sib[i + 1]]; Store.reorderCategories(sib); }
        else if (e.key === 'ArrowRight' && !c.parentId && i > 0) { if (!Store.moveCategory(id, sib[i - 1])) UI.toast('하위 분류가 있는 분류는 다른 분류 안으로 못 들어가요.'); }
        else if (e.key === 'ArrowLeft' && c.parentId) Store.moveCategory(id, null);
        else return;
        e.preventDefault(); paint(); const ng = $(`.cr[data-id="${id}"] .grip`, back); if (ng) ng.focus();
      });
    }
    function drop(id, targetId, before, dx) {
      const c = Store.category(id);
      // 오른쪽으로 끌기: 바로 위 맨 위 층 분류의 하위로
      if (dx > 36 && !c.parentId) {
        const top = Store.categoriesOf(cur, null).map((x) => x.id); const i = top.indexOf(id);
        if (i > 0) { if (!Store.moveCategory(id, top[i - 1])) UI.toast('하위 분류가 있는 분류는 다른 분류 안으로 못 들어가요.'); paint(); return; }
      }
      if (dx < -36 && c.parentId) { Store.moveCategory(id, null); paint(); return; }
      if (!targetId || targetId === id) return;
      const t = Store.category(targetId);
      // 다른 층 위에 놓으면 그 층으로 옮긴 뒤 자리를 맞춰요
      const parent = t.parentId || null;
      if ((c.parentId || null) !== parent) { if (!Store.moveCategory(id, parent)) { UI.toast('하위 분류가 있는 분류는 다른 분류 안으로 못 들어가요.'); return; } }
      const sib = Store.categoriesOf(cur, parent).map((x) => x.id).filter((x) => x !== id);
      const at = sib.indexOf(targetId) + (before ? 0 : 1);
      sib.splice(at, 0, id); Store.reorderCategories(sib); paint();
    }

    if (addNow) addNew(); else paint();
  }

  window.CatManage = { open };
})();
