/* 빠른 기록 창(시안 ⑪, Ctrl+Alt+J): 적고 Ctrl+Enter 하면 고른 곳에 담고 창이 숨습니다 */
(function () {
  const T = window.Tiptap;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = 'jcs2-quick-target';
  let target = localStorage.getItem(LS) || 'inbox';
  let ed = null;
  let toastT = 0;
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); }
  if (!Desk.isApp) document.body.classList.add('web');

  /* 담을 곳: 수집함 · 메모장 · 아이디어노트 (+ 다른 메뉴) */
  function targets() {
    const menus = Store.menus().filter((m) => !m.hidden && !m.locked);
    const inbox = menus.find((m) => m.id === Store.INBOX);
    const idea = menus.find((m) => m.name === '아이디어노트');
    const main = [inbox && { id: inbox.id, name: '수집함' }, { id: Store.MEMO, name: '메모장' }, { id: Store.TODO, name: '✅ 할 일' }, idea && { id: idea.id, name: idea.name }].filter(Boolean);
    const rest = menus.filter((m) => m.id !== Store.INBOX && (!idea || m.id !== idea.id)).map((m) => ({ id: m.id, name: m.name }));
    return { main, rest };
  }
  function paintTargets() {
    const { main, rest } = targets();
    if (![...main, ...rest].some((t) => t.id === target)) target = main[0].id;
    const restOn = rest.find((t) => t.id === target);
    $('#qTo').innerHTML = main.map((t) => `<button type="button" role="radio" aria-checked="${t.id === target}" class="tp${t.id === target ? ' on' : ''}" data-to="${t.id}">${esc(t.name)}</button>`).join('')
      + (rest.length ? `<label class="tp more${restOn ? ' on' : ''}"><span>${restOn ? esc(restOn.name) : '다른 곳'} ▾</span><select id="qMore" aria-label="다른 곳"><option value="">다른 곳…</option>${rest.map((t) => `<option value="${t.id}"${t.id === target ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>` : '');
    $$('[data-to]').forEach((b) => { b.onclick = () => { target = b.dataset.to; localStorage.setItem(LS, target); paintTargets(); ed && ed.commands.focus(); }; });
    const mo = $('#qMore'); if (mo) mo.onchange = () => { if (mo.value) { target = mo.value; localStorage.setItem(LS, target); paintTargets(); } };
    $('#qSave').textContent = target === Store.TODO ? '할 일에 담기' : '담기';
    paintFound();
  }

  /* 할 일: 줄마다 할 일 하나, 날짜·시간·반복·#분류를 알아서 찾아요 */
  const K = window.TodoKit;
  function todoLines() { return plain(ed ? ed.getHTML() : '').split('\n').map((l) => l.replace(/^[-*•☐☑\s]+/, '').trim()).filter(Boolean); }
  function paintFound() {
    const box = $('#qFound'); if (!box) return;
    if (target !== Store.TODO || !ed) { box.hidden = true; return; }
    const lines = todoLines(); const cats = Store.categoriesOf(Store.TODO);
    const r = lines.length ? K.parse(lines[0], cats) : null;
    const bits = [];
    const range = r && K.rangeLabel(r, true);
    if (range) bits.push(`<span class="fp">${K.ic('cal', 13, '#6A5CFF')}${esc(range)}</span>`);
    if (!range && r && r.due) bits.push(`<span class="fp">${K.ic('cal', 13, '#6A5CFF')}${esc(K.dueLabel(r.due, true))}</span>`);
    if (!range && r && r.time) bits.push(`<span class="fp">${K.ic('clock', 13, '#6A5CFF')}${esc(K.timeLabel(r.time))}</span>`);
    if (r && r.repeat) bits.push(`<span class="fp">${K.ic('rep', 13, '#6A5CFF')}${esc(K.repeatLabel(r))}</span>`);
    const c = r && r.categoryId && Store.category(r.categoryId);
    if (c) bits.push(`<span class="fc" style="--c:${esc(c.color)}"><i></i>${esc(c.name)}</span>`);
    box.hidden = false;
    box.innerHTML = lines.length > 1 ? `<span class="lb">할 일 ${lines.length}개로 나눠 담아요</span>${bits.join('')}<span class="grow"></span><span class="hint">한 줄에 하나씩</span>`
      : bits.length ? `<span class="lb">알아서 넣었어요</span>${bits.join('')}<span class="grow"></span><span class="hint">예) 내일 3시 · 매주 월요일 · #약속</span>`
      : `<span class="lb">날짜 없이 담아요</span><span class="grow"></span><span class="hint">예) 내일 3시 치과 #약속</span>`;
  }

  /* 편집 도구 */
  const tb = (attrs, inner, label) => `<button type="button" class="tb" ${attrs} aria-label="${label}" title="${label}">${inner}</button>`;
  const SEP = '<span class="sep"></span>';
  $('#qTools').innerHTML = tb('data-a="bold"', '<b style="font-family:Inter">B</b>', '굵게 (Ctrl+B)') + tb('data-a="italic"', '<i style="font-family:Hahmlet;font-weight:600">I</i>', '기울임 (Ctrl+I)') + tb('data-a="underline"', '<u style="font-family:Inter">U</u>', '밑줄 (Ctrl+U)')
    + `<label class="tb ca" title="글자색"><span class="cA">A<i id="qFg" style="background:#E5484D"></i></span><input type="color" id="qFgIn" value="#E5484D" aria-label="글자색"></label>`
    + tb('data-a="hl"', IC('hl', 16), '형광펜') + SEP
    + tb('data-a="bullet"', IC('list', 16), '목록') + tb('data-a="task"', IC('check', 16), '할 일') + SEP
    + tb('data-a="table"', IC('table', 16), '표 넣기') + tb('data-a="image"', IC('image', 16), '그림') + tb('data-a="link"', IC('link', 16), '링크') + tb('data-a="file"', IC('clip', 16), '파일')
    + '<span class="grow"></span>' + tb('data-a="mic"', IC('mic', 16), '말로 입력');

  function act(a) {
    const c = ed.chain().focus();
    if (a === 'bold') c.toggleBold().run();
    else if (a === 'italic') c.toggleItalic().run();
    else if (a === 'underline') c.toggleUnderline().run();
    else if (a === 'hl') (ed.isActive('textStyle', { backgroundColor: '#FFE25C' }) ? c.unsetBackgroundColor() : c.setBackgroundColor('#FFE25C')).run();
    else if (a === 'bullet') c.toggleBulletList().run();
    else if (a === 'task') c.toggleTaskList().run();
    else if (a === 'table') c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
    else if (a === 'image') { $('#qFile').accept = 'image/*'; $('#qFile').click(); }
    else if (a === 'file') { $('#qFile').accept = ''; $('#qFile').click(); }
    else if (a === 'link') {
      const { from, to } = ed.state.selection; const selText = ed.state.doc.textBetween(from, to).trim();
      const url = /^https?:\/\//.test(selText) ? selText : (window.prompt('링크 주소', 'https://') || '').trim();
      if (!/^https?:\/\/\S+$/.test(url)) return;
      if (from !== to) c.setLink({ href: url }).run(); else c.insertContent(`<a href="${esc(url)}">${esc(url)}</a> `).run();
    } else if (a === 'mic') listen();
    paintTools();
  }
  function paintTools() {
    if (!ed) return;
    const on = { bold: ed.isActive('bold'), italic: ed.isActive('italic'), underline: ed.isActive('underline'), bullet: ed.isActive('bulletList'), task: ed.isActive('taskList'), table: ed.isActive('table'), link: ed.isActive('link') };
    $$('[data-a]').forEach((b) => b.classList.toggle('on', !!on[b.dataset.a]));
  }
  $('#qTools').addEventListener('mousedown', (e) => { if (e.target.closest('[data-a]')) e.preventDefault(); });
  $('#qTools').addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a); });
  $('#qFgIn').addEventListener('input', (e) => { $('#qFg').style.background = e.target.value; ed.chain().focus().setColor(e.target.value).run(); });

  function listen() {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) { toast('여기선 말로 입력이 안 돼요. Win+H 받아쓰기를 써 보세요.'); return; }
    const r = new R(); r.lang = 'ko-KR'; r.interimResults = false;
    r.onresult = (e) => { ed.chain().focus().insertContent(e.results[0][0].transcript + ' ').run(); };
    r.onerror = () => toast('말을 알아듣지 못했어요. Win+H 받아쓰기도 돼요.');
    try { r.start(); toast('말씀하세요…'); } catch (e) { toast('말로 입력을 시작하지 못했어요.'); }
  }

  /* 그림·파일 */
  function readUrl(file) { return new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(file); }); }
  async function imageUrl(file) {
    const src = await readUrl(file);
    return new Promise((res) => {
      const img = new Image();
      img.onload = () => { const k = Math.min(1, 1600 / Math.max(img.width, img.height)); if (k === 1 && file.size < 600000) return res(src); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.86)); };
      img.onerror = () => res(src); img.src = src;
    });
  }
  const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB');
  async function addFiles(files) {
    for (const f of files) {
      if (f.type.startsWith('image/')) { const src = await imageUrl(f); ed.chain().focus().setImage({ src, alt: f.name || '그림', title: `${f.name || 'image'} · ${kb(f.size)}` }).run(); continue; }
      if (f.size > 3 * 1048576) { toast(`「${f.name}」은(는) 3MB가 넘어서 못 담아요.`); continue; }
      const url = await readUrl(f);
      ed.chain().focus().insertContent(`<p>📄 <a href="${url}" download="${esc(f.name)}">${esc(f.name)}</a> · ${kb(f.size)}</p>`).run();
    }
  }
  $('#qFile').onchange = (e) => { addFiles(Array.from(e.target.files)); e.target.value = ''; };
  const drop = $('#qDrop');
  ['dragenter', 'dragover'].forEach((t) => document.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((t) => document.addEventListener(t, () => drop.classList.remove('over')));
  document.addEventListener('drop', (e) => { if (e.defaultPrevented) return; const f = Array.from(e.dataTransfer.files || []); if (f.length) { e.preventDefault(); addFiles(f); } });

  /* 편집기 */
  ed = new T.Editor({
    element: $('#qEd'),
    extensions: [
      T.StarterKit.configure({ link: { openOnClick: false, autolink: true, defaultProtocol: 'https' }, heading: { levels: [2, 3] } }),
      T.TextStyle, T.Color, T.BackgroundColor,
      T.Image.configure({ allowBase64: true }),
      T.TableKit.configure({ table: { resizable: false } }),
      T.TaskList, T.TaskItem.configure({ nested: true }),
      T.Placeholder.configure({ placeholder: '떠오른 생각, 링크, 표, 그림… 무엇이든 적거나 붙여 넣으세요. #태그도 돼요.' }),
    ],
    editorProps: {
      attributes: { class: 'qc', 'aria-label': '빠른 기록 내용' },
      handlePaste: (v, e) => { const f = Array.from((e.clipboardData && e.clipboardData.files) || []); if (!f.length || (e.clipboardData.getData('text/html') || '').includes('<table')) return false; addFiles(f); return true; },
      handleDrop: (v, e) => { const f = Array.from((e.dataTransfer && e.dataTransfer.files) || []); if (!f.length) return false; e.preventDefault(); addFiles(f); return true; },
      handleKeyDown: (v, e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); return true; } return false; },
      handleClickOn: (v, pos, node, npos, e) => { const a = e.target.closest && e.target.closest('a[href^="http"]'); if (a && (e.ctrlKey || e.metaKey)) { Desk.openUrl(a.href); return true; } return false; },
    },
    onSelectionUpdate: paintTools, onTransaction: paintTools, onUpdate: () => paintFound(),
  });

  /* 담기 */
  const hide = () => (Desk.isApp ? Desk.invoke('hide_me') : null);
  function plain(html) { const d = document.createElement('div'); d.innerHTML = html; $$('p,li,div,tr,h2,h3', d).forEach((x) => x.append('\n')); return d.textContent.replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim(); }
  async function save() {
    const html = ed.getHTML();
    const text = plain(html);
    const rich = /<(img|table)\b/i.test(html) || /download=/.test(html);
    if (!text && !rich) { toast('적은 내용이 없어요.'); return; }
    const tags = Array.from(new Set((text.match(/(^|\s)#([^\s#.,!?]{1,20})/g) || []).map((t) => t.trim().slice(1))));
    const firstLine = (text.split('\n').find((l) => l.trim()) || '').replace(/(^|\s)#[^\s#]+/g, '').trim();
    const url = (/https?:\/\/[^\s<]+/.exec(text) || [])[0] || null;
    let title = firstLine.slice(0, 60);
    if (!title && url) { try { title = new URL(url).hostname.replace(/^www\./, ''); } catch (e) { title = url.slice(0, 60); } }
    if (!title) title = rich ? (/<table/i.test(html) ? '붙여넣은 표' : '붙여넣은 그림') : '빠른 기록';
    if (target === Store.TODO) {
      const lines = todoLines(); const cats = Store.categoriesOf(Store.TODO);
      lines.forEach((l) => {
        const r = K.parse(l, cats);
        Store.newTodo({ title: r.title || l, due: r.due || (r.repeat ? Store.ymd(new Date()) : ''), time: r.time, start: r.start, startTime: r.startTime, repeat: r.repeat, categoryId: r.categoryId, tags: r.tags });
      });
      await Store.save(true);
      ed.commands.clearContent(); toast(lines.length > 1 ? `할 일 ${lines.length}개를 담았어요.` : '할 일에 담았어요.'); paintFound();
      setTimeout(hide, 500);
      return;
    }
    if (target === Store.MEMO) {
      const m = Store.newMemo(text || title, { v2: true, color: 'butter' });
      const rest = html.replace(/^<p>[\s\S]*?<\/p>/, (p) => (plain(p) === firstLine || plain(p).startsWith(firstLine) ? '' : p));
      Store.updatePost(m.id, { title, html: rest || '<p></p>', text: (title + '\n' + plain(rest)).trim(), v2: true, tags });
    } else {
      const p = Store.newPost(target);
      Store.updatePost(p.id, { title, html, url, tags, quick: true });
    }
    await Store.save(true);
    const name = target === Store.MEMO ? '메모장' : (target === Store.INBOX ? '수집함' : (Store.menu(target) || {}).name);
    ed.commands.clearContent(); toast(`「${name}」에 담았어요.`);
    setTimeout(hide, 500);
  }
  $('#qSave').onclick = save;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { if (e.defaultPrevented) return; e.preventDefault(); save(); }
    else if (e.key === 'Escape') { e.preventDefault(); hide(); }
  });
  Desk.catchLinks();

  Store.load().then(() => {
    paintTargets();
    Store.onChange((info) => { if (info && info.external) paintTargets(); });
    Desk.listen('quick-show', () => { paintTargets(); setTimeout(() => ed.commands.focus('end'), 30); });
    ed.commands.focus('end');
  });
})();
