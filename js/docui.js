/* 문서창(시안 ③)의 화면 도구: 탭, 목차, 쪽 미리보기, 상태 줄, 확대, 찾기/바꾸기 */
(function () {
  const { esc, $, $$ } = UI;
  let ed = null; let post = null; let fns = null; let zoom = +(localStorage.getItem('jcs2-zoom') || 100);
  const PAGE_H = Pager.STEP;

  function setZoom(z) {
    zoom = Math.max(50, Math.min(200, z)); localStorage.setItem('jcs2-zoom', zoom);
    const w = $('#pageW'); if (w) w.style.zoom = zoom / 100;
    const r = $('#dCenter .ruler'); if (r) r.style.zoom = zoom / 100;
    ['#zoomV', '#zoomV2'].forEach((s) => { const e = $(s); if (e) e.textContent = zoom + '%'; });
    const rg = $('#zoomR'); if (rg) rg.value = zoom;
  }
  function outline() {
    const box = $('#dOutline'); if (!box || !ed) return;
    const items = [{ level: 0, text: ($('#edTitle').value || '제목 없음'), pos: -1 }];
    ed.state.doc.descendants((n, pos) => { if (n.type.name === 'heading') items.push({ level: n.attrs.level, text: n.textContent || '(빈 제목)', pos }); return n.type.name !== 'heading'; });
    const { from } = ed.state.selection;
    let cur = -1; items.forEach((it, i) => { if (it.pos >= 0 && it.pos <= from) cur = i; });
    box.innerHTML = items.map((it, i) => `<a href="#" data-opos="${it.pos}" class="${it.level === 0 ? 'top' : 'l' + it.level}${i === cur ? ' on' : ''}">${esc(it.text)}</a>`).join('');
  }
  function pages() {
    const p = $('#paper'); const t = $('#dThumbs'); if (!p || !t) return;
    const n = Pager.count;
    const c = $('#dCenter'); const z = zoom / 100;
    const curP = Math.min(n, Math.floor((c.scrollTop / z + Pager.PH / 3) / PAGE_H) + 1);
    const lines = '<i style="width:60%"></i><i style="width:90%"></i><i style="width:85%"></i><i style="width:92%"></i><i style="width:70%"></i><i style="width:88%"></i><i style="width:80%"></i>';
    t.innerHTML = Array.from({ length: n }, (_, i) => `<button type="button" class="th${i + 1 === curP ? ' on' : ''}" data-pg="${i}"><span class="pg">${lines}</span><span class="n">${i + 1}</span></button>`).join('');
    $('#stPage').textContent = `${curP} / ${n}쪽`;
  }
  function count() { const e = $('#stChars'); if (e && ed) e.textContent = '글자 ' + (ed.getText().replace(/\s/g, '').length + ($('#edTitle').value || '').replace(/\s/g, '').length).toLocaleString(); }
  function paintStyle() {
    const s = $('#edStyle'); if (!s || !ed || document.activeElement === s) return;
    s.value = [1, 2, 3].find((l) => ed.isActive('heading', { level: l })) ? String([1, 2, 3].find((l) => ed.isActive('heading', { level: l }))) : 'p';
    $$('[data-bg2]').forEach((b) => b.classList.toggle('dark', b.dataset.bg2 === (post.bg || 'none')));
  }
  function refresh() { outline(); pages(); count(); paintStyle(); }

  async function findReplace() {
    const r = await UI.modal({
      title: '찾기 · 바꾸기',
      body: `<form style="display:flex;flex-direction:column;gap:10px"><label class="field">찾을 말<input name="f" required></label><label class="field">바꿀 말 (비우면 찾기만)<input name="r"></label></form>`,
      buttons: [{ label: '닫기', value: null }, { label: '찾기·바꾸기', kind: 'primary', value: (root) => ({ f: $('[name=f]', root).value, r: $('[name=r]', root).value }) }],
    });
    if (!r || !r.f) return;
    const hits = [];
    ed.state.doc.descendants((n, pos) => { if (n.isText) { let i = n.text.indexOf(r.f); while (i >= 0) { hits.push(pos + i); i = n.text.indexOf(r.f, i + r.f.length); } } });
    if (!hits.length) { UI.toast(`「${r.f}」을(를) 찾지 못했어요.`); return; }
    if (!r.r) { ed.chain().focus().setTextSelection({ from: hits[0], to: hits[0] + r.f.length }).scrollIntoView().run(); UI.toast(`${hits.length}곳에서 찾았어요. 첫 번째를 골라 두었어요.`); return; }
    let tr = ed.state.tr;
    hits.slice().reverse().forEach((h) => { tr = tr.insertText(r.r, h, h + r.f.length); });
    ed.view.dispatch(tr);
    UI.toast(`${hits.length}곳을 바꿨어요.`);
  }

  function bind(editor, p, view, f) {
    ed = editor; post = p; fns = f;
    setZoom(zoom);
    $$('[data-rtab]', view).forEach((b) => { b.onclick = () => { $$('[data-rtab]', view).forEach((x) => x.classList.toggle('on', x === b)); $$('[data-rp]', view).forEach((x) => x.classList.toggle('on', x.dataset.rp === b.dataset.rtab)); }; });
    $$('[data-proxy]', view).forEach((b) => { b.onclick = () => { const t = $('#' + b.dataset.proxy); if (t) t.click(); }; });
    $('#edStyle').onchange = (e) => { const v = e.target.value; const c = ed.chain().focus(); (v === 'p' ? c.setParagraph() : c.setHeading({ level: +v })).run(); };
    $$('[data-grow]', view).forEach((b) => { b.onclick = () => { const cur = parseInt(ed.getAttributes('textStyle').fontSize || '16', 10); ed.chain().focus().setFontSize(Math.max(8, cur + 2 * (+b.dataset.grow)) + 'px').run(); }; });
    $('#edFind').onclick = findReplace;
    $('#edStar').onclick = () => { const v = !Store.post(post.id).starred; Store.updatePost(post.id, { starred: v }); const s = $('#edStar'); s.textContent = v ? '★' : '☆'; s.classList.toggle('on', v); };
    $('#edLockNow').onclick = () => { fns.saveNow(); Lock.diaryClose(); Lock.lockNow(); };
    $$('[data-save]', view).forEach((b) => { b.onclick = () => { fns.saveNow(); const x = [Store.post(post.id)]; if (b.dataset.save === 'pdf') Backup.savePdf(x); else Backup.saveDocx(x, x[0].title || '제목 없음'); }; });
    $('#edTitle').addEventListener('input', () => { $('#docTitle').textContent = $('#edTitle').value || '제목 없음'; outline(); count(); });
    $$('[data-bg2]', view).forEach((b) => { b.onclick = () => { const t = $(`#edTools [data-bg="${b.dataset.bg2}"]`); if (t) t.click(); paintStyle(); }; });
    $$('[data-zoom]', view).forEach((b) => { b.onclick = () => setZoom(+b.dataset.zoom === 0 ? 100 : zoom + (+b.dataset.zoom)); pages(); });
    $('#zoomR').oninput = (e) => { setZoom(+e.target.value); pages(); };
    $('#tgOutline').onclick = () => $('#dLeft').classList.toggle('hide');
    $('#tgPages').onclick = () => $('#dRight').classList.toggle('hide');
    $('#dOutline').onclick = (e) => {
      const a = e.target.closest('[data-opos]'); if (!a) return; e.preventDefault();
      const pos = +a.dataset.opos;
      if (pos < 0) { $('#dCenter').scrollTo({ top: 0, behavior: 'smooth' }); return; }
      const dom = ed.view.nodeDOM(pos); if (dom && dom.scrollIntoView) dom.scrollIntoView({ behavior: 'smooth', block: 'start' });
      ed.chain().focus().setTextSelection(pos + 1).run();
    };
    $('#dThumbs').onclick = (e) => { const b = e.target.closest('[data-pg]'); if (!b) return; $('#dCenter').scrollTo({ top: +b.dataset.pg * PAGE_H * zoom / 100, behavior: 'smooth' }); };
    let st; $('#dCenter').addEventListener('scroll', () => { clearTimeout(st); st = setTimeout(pages, 80); });
    ed.on('update', () => { clearTimeout(ut); ut = setTimeout(refresh, 200); });
    ed.on('selectionUpdate', () => { paintStyle(); outline(); });
    refresh();
  }
  let ut;
  window.DocUI = { bind, refresh, pages };
})();
