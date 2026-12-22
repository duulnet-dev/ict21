/* 정창실 2.0 — 메모장(시안 ⑤ 포스트잇 모아 보기)과 메모 편집(시안 ⑥ 목록 + 편집 창) */
(function () {
  const { esc, $, $$ } = UI;
  const T = window.Tiptap;
  // 종이색(시안 6가지): [이름, 위쪽, 아래쪽, 접힌 모서리]
  const PAL = { butter: ['버터', '#FFF8D6', '#FFF1B8', '#F2DE8A'], lilac: ['라일락', '#F3F0FF', '#E9E3FF', '#CFC5F5'], sky: ['하늘', '#EAF5FF', '#DCEEFF', '#B9D9F5'],
    mint: ['민트', '#E9F8F1', '#DAF3E8', '#B5E2CD'], peach: ['복숭아', '#FFF0E8', '#FFE3D6', '#F2C3AE'], rose: ['장미', '#FFEFF4', '#FFE1EA', '#F2BCCB'] };
  // 1.0 색 이름은 가까운 새 종이색으로 보여요(저장된 값은 그대로)
  const OLD = { paper: 'butter', yellow: 'butter', gray: 'butter', purple: 'lilac', blue: 'sky', green: 'mint', orange: 'peach', pink: 'rose' };
  const colorOf = (m) => (PAL[m.color] ? m.color : OLD[m.color] || 'butter');
  const paper = (k) => `linear-gradient(180deg,${PAL[k][1]},${PAL[k][2]})`;
  const FAV = ['#6A5CFF', '#E5484D', '#7A2FB5', '#22B38A', '#3D8BFF', '#FF8A4C'];
  const hashN = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const CHECK = '<span class="cb on" style="pointer-events:none"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></span>';
  const UNCHECK = '<span class="cb" style="pointer-events:none"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></span>';

  const st = { filter: 'all', layout: 'grid', sort: 'updated', q: '', color: 'butter' };
  try { Object.assign(st, JSON.parse(localStorage.getItem('jcs2-memo') || '{}'), { q: '' }); } catch (e) { /* 기본값 */ }
  const keep = () => localStorage.setItem('jcs2-memo', JSON.stringify({ filter: st.filter, layout: st.layout, sort: st.sort, color: st.color }));

  // ---- 메모 내용 읽기: 1.0 메모(글자만)와 2.0 메모(서식) 모두 ----
  const scratch = document.createElement('div');
  function bodyHtml(m) {
    if (m.v2) return m.html || '';
    const lines = (m.text || '').split('\n'); lines.shift();
    const t = lines.join('\n').replace(/^\n+/, ''); return t ? t.split('\n').map((l) => `<p>${esc(l)}</p>`).join('') : '';
  }
  function parts(m) {
    scratch.innerHTML = bodyHtml(m);
    const checks = $$('li[data-type="taskItem"]', scratch).map((li) => ({ t: li.textContent.trim(), d: li.getAttribute('data-checked') === 'true' }));
    const links = $$('a[href]', scratch).map((a) => a.getAttribute('href')).filter((h) => /^https?:/.test(h));
    $$('ul[data-type="taskList"]', scratch).forEach((x) => x.remove());
    $$('p,li,div,br', scratch).forEach((e) => e.after(' '));
    const text = scratch.textContent.replace(/\s+/g, ' ').trim();
    return { checks, links: Array.from(new Set(links)), text };
  }
  const plainOf = (title, html) => { scratch.innerHTML = html; $$('p,li,div,tr,h1,h2,h3', scratch).forEach((e) => e.append('\n')); return (title + '\n' + scratch.textContent).replace(/\n{3,}/g, '\n\n').trim(); };
  const domain = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
  const stamp = (iso) => { const d = new Date(iso); const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86400000); const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; return days === 0 ? '오늘 ' + hm : days === 1 ? '어제' : `${d.getMonth() + 1}월 ${d.getDate()}일`; };
  const tagOf = (m) => (m.tags && m.tags[0] ? '#' + m.tags[0] : '');
  const hasTodo = (m) => parts(m).checks.some((c) => !c.d);

  function list(catId) {
    let l = Store.memos();
    if (catId) l = Store.inCategory(l, catId === 'none' ? null : catId);
    if (st.q) { const q = st.q.toLowerCase(); l = l.filter((m) => (m.text || '').toLowerCase().includes(q) || (m.title || '').toLowerCase().includes(q)); }
    const by = st.sort === 'created' ? (a, b) => b.createdAt.localeCompare(a.createdAt) : st.sort === 'old' ? (a, b) => a.createdAt.localeCompare(b.createdAt) : (a, b) => b.updatedAt.localeCompare(a.updatedAt);
    return l.sort((a, b) => (b.pinned - a.pinned) || by(a, b));
  }
  const FILTERS = [['all', '전체', () => true], ['pin', '고정', (m) => m.pinned], ['link', '링크', (m) => parts(m).links.length > 0], ['todo', '할 일', hasTodo]];

  // ---- 포스트잇 한 장 ----
  function postit(m) {
    const k = colorOf(m); const p = parts(m); const h = hashN(m.id);
    const rot = ((h % 15) - 7) / 10;
    const serif = h % 3 === 1;
    const links = p.links.slice(0, 2).map((u, i) => `<a class="lchip" href="${esc(u)}" target="_blank" rel="noopener noreferrer" title="${esc(u)} 열기"><span class="fv" style="background:${FAV[(h + i) % FAV.length]}">${esc(domain(u)[0] || '?').toUpperCase()}</span><span class="lt"><b>${esc(domain(u))}</b><span>${esc(u.replace(/^https?:\/\//, '').slice(0, 40))}</span></span>${IC('ext', 13)}</a>`).join('');
    return `<div class="pi" data-memo="${m.id}" style="transform:rotate(${rot}deg)">${m.pinned ? '<div class="pp" aria-label="고정됨"></div>' : `<div class="tp" aria-hidden="true" style="transform:rotate(${-rot * 3}deg)"></div>`}
      <div class="pa" style="background:${paper(k)}">
        <div class="tt${serif ? ' serif' : ''}">${esc(m.title || '빈 메모')}</div>
        ${p.text ? `<p class="bx">${esc(p.text.length > 160 ? p.text.slice(0, 160) + '…' : p.text)}</p>` : ''}
        ${p.checks.slice(0, 6).map((c) => `<div class="ck${c.d ? ' done' : ''}">${c.d ? CHECK : UNCHECK}<span>${esc(c.t)}</span></div>`).join('')}
        ${links}
        <div class="ft"><span class="m">${stamp(m.updatedAt)}</span>${tagOf(m) ? `<span class="tg">${esc(tagOf(m))}</span>` : ''}<span class="grow"></span>
          <button type="button" data-a="pin" class="${m.pinned ? 'pinned' : ''}" aria-label="고정" title="고정">${IC('pin', 14, 2, m.pinned ? 'currentColor' : 'none')}</button>
          <button type="button" data-a="link" aria-label="링크 넣기" title="링크 넣기">${IC('link', 14, 2)}</button>
          <button type="button" data-a="more" aria-label="더 보기" title="더 보기">${IC('more', 14, 2.4)}</button><span style="width:14px"></span></div>
        <div class="fold" aria-hidden="true" style="background:linear-gradient(315deg,#F4F5FB 0 50%,${PAL[k][3]} 50%)"></div>
      </div></div>`;
  }
  function row(m, on) {
    const k = colorOf(m); const p = parts(m);
    const prev = p.text || p.checks.map((c) => c.t).join(' · ');
    return `<a class="mrow${on ? ' on' : ''}" href="#/memo/${m.id}" data-memo="${m.id}"><i style="background:${PAL[k][3]}"></i><span class="c"><span class="t"><b>${esc(m.title || '빈 메모')}</b>${m.pinned ? `<span style="color:#E5484D;display:flex">${IC('pin', 12, 2, 'currentColor')}</span>` : ''}${p.links.length ? `<span style="color:#3D6FD6;display:flex">${IC('link', 12, 2)}</span>` : ''}</span><span class="p">${esc(prev.slice(0, 140))}</span><span class="d">${stamp(m.updatedAt)}</span></span></a>`;
  }

  // ---- 서식 도구 ----
  function tools(full) {
    const tb = (a, inner, label) => `<button type="button" class="tb" data-t="${a}" title="${label}" aria-label="${label}">${inner}</button>`;
    const S = '<span class="tsep"></span>';
    const A = '<span class="ca">A<i style="background:#E5484D"></i></span>';
    if (!full) return tb('bold', '<b style="font-family:Inter">B</b>', '굵게') + tb('underline', '<u style="font-family:Inter">U</u>', '밑줄') + tb('color', A, '글자색') + tb('hl', IC('hl'), '형광펜') + S + tb('task', IC('check'), '할 일') + tb('bullet', IC('list'), '목록') + S + tb('link', IC('link'), '링크') + tb('image', IC('image'), '그림') + tb('table', IC('table'), '표');
    return tb('undo', IC('undo'), '되돌리기') + S
      + `<select class="mdd" data-dd="font" aria-label="글꼴" style="width:96px"><option value="">Plex 고딕</option><option value="'Hahmlet',serif">함렛 명조</option><option value="'Gowun Batang',serif">고운바탕</option><option value="Inter">Inter</option></select>`
      + `<select class="mdd" data-dd="size" aria-label="글자 크기" style="width:52px;margin-left:4px">${['', '12px', '15px', '18px', '22px'].map((v) => `<option value="${v}">${v ? parseInt(v, 10) : '13'}</option>`).join('')}</select>` + S
      + tb('bold', '<b style="font-family:Inter">B</b>', '굵게') + tb('italic', '<i style="font-family:Hahmlet;font-weight:600">I</i>', '기울임') + tb('underline', '<u style="font-family:Inter">U</u>', '밑줄') + tb('strike', '<s style="font-family:Inter">S</s>', '취소선') + tb('color', A, '글자색') + tb('hl', IC('hl'), '형광펜') + S
      + tb('bullet', IC('list'), '점 목록') + tb('ordered', IC('olist'), '번호 목록') + tb('task', IC('check'), '할 일') + tb('quote', IC('quote'), '인용') + tb('align', IC('align'), '정렬') + S
      + tb('link', IC('link'), '링크') + tb('image', IC('image'), '그림') + tb('table', IC('table'), '표') + tb('sticker', IC('smile'), '스티커');
  }
  function makeEditor(el, html, placeholder, onUpdate, onKey) {
    return new T.Editor({
      element: el,
      extensions: [T.StarterKit.configure({ link: { openOnClick: false, autolink: true, defaultProtocol: 'https' }, heading: false }), T.TextStyle, T.Color, T.FontFamily, T.FontSize, T.BackgroundColor,
        T.TextAlign.configure({ types: ['paragraph'] }), T.Image.configure({ allowBase64: true }), T.TableKit.configure({ table: { resizable: false } }), T.TaskList, T.TaskItem.configure({ nested: false }),
        T.Placeholder.configure({ placeholder })],
      content: html || '',
      editorProps: {
        handleKeyDown: (v, e) => (onKey ? onKey(e) : false),
        handlePaste: (v, e) => { const f = Array.from((e.clipboardData && e.clipboardData.files) || []).filter((x) => x.type.startsWith('image/')); if (!f.length) return false; f.forEach((x) => readImg(x, (src) => edRef.get(el).chain().focus().setImage({ src }).run())); return true; },
      },
      onUpdate: onUpdate || (() => {}),
      onTransaction: () => paintTools(el.closest('[data-tools-root]'), edRef.get(el)),
    });
  }
  const edRef = new WeakMap();
  function readImg(file, cb) {
    const r = new FileReader();
    r.onload = () => { const img = new Image(); img.onload = () => { const s = Math.min(1, 1400 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); cb(c.toDataURL('image/jpeg', 0.86)); }; img.src = r.result; };
    r.readAsDataURL(file);
  }
  const ALIGNS = ['left', 'center', 'right'];
  async function runTool(ed, t, root) {
    const c = ed.chain().focus();
    if (t === 'undo') c.undo().run();
    else if (t === 'bold') c.toggleBold().run();
    else if (t === 'italic') c.toggleItalic().run();
    else if (t === 'underline') c.toggleUnderline().run();
    else if (t === 'strike') c.toggleStrike().run();
    else if (t === 'color') ed.isActive('textStyle', { color: '#E5484D' }) ? c.unsetColor().run() : c.setColor('#E5484D').run();
    else if (t === 'hl') ed.isActive('textStyle', { backgroundColor: '#FFF0A6' }) ? c.unsetBackgroundColor().run() : c.setBackgroundColor('#FFF0A6').run();
    else if (t === 'bullet') c.toggleBulletList().run();
    else if (t === 'ordered') c.toggleOrderedList().run();
    else if (t === 'task') c.toggleTaskList().run();
    else if (t === 'quote') c.toggleBlockquote().run();
    else if (t === 'align') { const cur = ALIGNS.findIndex((a) => ed.isActive({ textAlign: a })); c.setTextAlign(ALIGNS[(Math.max(0, cur) + 1) % 3]).run(); }
    else if (t === 'table') c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
    else if (t === 'sticker') { const s = await UI.modal({ title: '스티커', body: `<div style="display:flex;flex-wrap:wrap;gap:6px;font-size:22px">${'😀😊🥰😎🤔😴🎉✨⭐💡📌✅❤️🔥🌱☀️🌙📚☕🎵'.match(/\p{Extended_Pictographic}\uFE0F?/gu).map((e) => `<button type="button" class="tb" data-i="x" data-e="${e}" style="font-size:22px;width:40px;height:40px">${e}</button>`).join('')}</div>`, buttons: [{ label: '닫기', value: null }], onOpen: (back, close) => back.addEventListener('click', (ev) => { const b = ev.target.closest('[data-e]'); if (b) { ev.stopPropagation(); close(b.dataset.e); } }, true) }); if (s) ed.chain().focus().insertContent(s).run(); }
    else if (t === 'link') {
      const old = ed.getAttributes('link').href || '';
      const u = await UI.ask('링크', '주소 (https://…)', old, old ? '바꾸기' : '넣기');
      if (u === null) return;
      if (!u) ed.chain().focus().extendMarkRange('link').unsetLink().run();
      else { const href = /^https?:\/\//.test(u) ? u : 'https://' + u; if (ed.state.selection.empty && !old) ed.chain().focus().insertContent(`<a href="${esc(href)}">${esc(href)}</a> `).run(); else ed.chain().focus().extendMarkRange('link').setLink({ href }).run(); }
    } else if (t === 'image') {
      const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
      i.onchange = () => i.files[0] && readImg(i.files[0], (src) => ed.chain().focus().setImage({ src }).run()); i.click();
    }
    paintTools(root, ed);
  }
  function paintTools(root, ed) {
    if (!root || !ed) return;
    const on = { bold: ed.isActive('bold'), italic: ed.isActive('italic'), underline: ed.isActive('underline'), strike: ed.isActive('strike'), bullet: ed.isActive('bulletList'), ordered: ed.isActive('orderedList'), task: ed.isActive('taskList'), quote: ed.isActive('blockquote'), link: ed.isActive('link'), color: !!ed.getAttributes('textStyle').color, hl: !!ed.getAttributes('textStyle').backgroundColor };
    $$('[data-t]', root).forEach((b) => b.classList.toggle('on', !!on[b.dataset.t]));
  }
  function bindTools(root, ed) {
    root.setAttribute('data-tools-root', '');
    $$('[data-t]', root).forEach((b) => { b.onmousedown = (e) => e.preventDefault(); b.onclick = () => runTool(ed, b.dataset.t, root); });
    const f = $('[data-dd="font"]', root); if (f) f.onchange = () => { f.value ? ed.chain().focus().setFontFamily(f.value).run() : ed.chain().focus().unsetFontFamily().run(); };
    const s = $('[data-dd="size"]', root); if (s) s.onchange = () => { s.value ? ed.chain().focus().setFontSize(s.value).run() : ed.chain().focus().unsetFontSize().run(); };
  }

  function stickOnScreen() {
    if (Desk.isApp) Desk.invoke('open_sticky');
    else UI.toast('윈도우 화면에 붙이기는 PC 프로그램(정창실 2.0)에서 돼요. Ctrl+Alt+M');
  }
  function newMemoV2(title, html, extra) {
    const m = Store.newMemo(plainOf(title, html), Object.assign({ v2: true, color: st.color }, extra || {}));
    Store.updatePost(m.id, { title: title.slice(0, 60), html, text: plainOf(title, html), v2: true });
    return m;
  }
  // 1.0 메모를 고칠 때 2.0 모양(제목 + 서식 본문)으로 바꿔 저장해요
  function saveMemo(m, title, html) { Store.updatePost(m.id, { title: title.slice(0, 60), html, text: plainOf(title, html), v2: true }); }

  // ---- ⑤ 메모장 ----
  let composer = null;
  function render(view, id, catId) {
    if (composer) { composer.destroy(); composer = null; }
    if (editor) { flush(); editor.destroy(); editor = null; }
    if (id && Store.post(id)) return renderEdit(view, id);
    const all = list(catId);
    const cat = catId && catId !== 'none' ? Store.category(catId) : null;
    const flt = FILTERS.find((f) => f[0] === st.filter) || FILTERS[0];
    const shown = all.filter(flt[2]);
    view.innerHTML = `<div class="mh"><div><div class="s">${cat ? `🗒️ 메모장 › ${esc(cat.name)}` : catId === 'none' ? '🗒️ 메모장 › 분류 없음' : '짧게 적고, 화면에 붙여 두는 곳'}</div><h1>${cat ? esc(cat.name) : '메모장'} <span class="cn">${all.length}</span></h1></div>
        <button type="button" class="bt-win" id="mWin">${IC('window', 16)} 윈도우 화면에 붙이기 <span class="kbd">Ctrl Alt M</span></button></div>
      <div class="mcomp" id="mComp"><div class="tbx">${tools(false)}<span class="grow"></span><div class="cdots">${Object.entries(PAL).map(([k, v]) => `<button type="button" data-c="${k}" class="${st.color === k ? 'on' : ''}" style="background:${v[2]}" title="${v[0]}" aria-label="종이색 ${v[0]}"></button>`).join('')}</div></div>
        <div class="row"><div class="ed" id="mCompEd"></div><span class="hint">Enter 저장 · Shift+Enter 줄바꿈</span><button type="button" class="go" id="mGo">붙이기</button></div></div>
      <div class="mbar"><div class="mseg" role="group" aria-label="거르기">${FILTERS.map(([k, t, fn]) => `<button type="button" data-f="${k}" class="${st.filter === k ? 'on' : ''}">${t} ${all.filter(fn).length}</button>`).join('')}</div>
        <div style="display:flex;gap:8px;align-items:center"><div class="mseg" role="group" aria-label="보기"><button type="button" data-l="grid" class="${st.layout === 'grid' ? 'on' : ''}">${IC('grid', 14)}포스트잇</button><button type="button" data-l="list" class="${st.layout === 'list' ? 'on' : ''}">${IC('rows', 14)}목록</button></div>
        <select class="msort" id="mSort" aria-label="정렬"><option value="updated">최근 순 ▾</option><option value="created">만든 순 ▾</option><option value="old">오래된 순 ▾</option></select></div></div>
      <div id="mBody"></div>`;
    $('#mSort').value = st.sort;
    paintBody(view, shown);
    // 새 메모 칸
    const host = $('#mCompEd');
    composer = makeEditor(host, '', '새 메모를 적어 보세요. 링크를 붙여넣으면 미리보기가 생겨요.', null, (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !composer.isActive('taskList') && !composer.isActive('bulletList') && !composer.isActive('orderedList')) { e.preventDefault(); submit(); return true; }
      return false;
    });
    edRef.set(host, composer);
    bindTools($('#mComp'), composer);
    function submit() {
      if (composer.isEmpty) return;
      const html = composer.getHTML();
      scratch.innerHTML = html; const firstEl = scratch.firstElementChild;
      let title = ''; let body = html;
      if (firstEl && firstEl.tagName === 'P') {
        // 첫 줄(Shift+Enter 앞)은 제목, 나머지는 본문
        const segs = firstEl.innerHTML.split(/<br\s*\/?>/i);
        const t = document.createElement('div'); t.innerHTML = segs.shift(); title = t.textContent.trim();
        if (segs.length && segs.join('').trim()) firstEl.innerHTML = segs.join('<br>'); else firstEl.remove();
        body = scratch.innerHTML;
      }
      if (!title) title = (scratch.textContent || '').trim().slice(0, 40) || '새 메모';
      const extra = catId && catId !== 'none' ? { categoryId: catId } : {};
      newMemoV2(title, body, extra);
      composer.commands.clearContent();
      setTimeout(() => { App.renderNav(); render(view, null, catId); setTimeout(() => composer && composer.commands.focus(), 30); }, 0);
    }
    $('#mGo').onclick = submit;
    $('#mWin').onclick = stickOnScreen;
    $$('[data-c]', $('#mComp')).forEach((b) => { b.onclick = () => { st.color = b.dataset.c; keep(); $$('[data-c]', $('#mComp')).forEach((x) => x.classList.toggle('on', x === b)); }; });
    $$('[data-f]', view).forEach((b) => { b.onclick = () => { st.filter = b.dataset.f; keep(); render(view, null, catId); }; });
    $$('[data-l]', view).forEach((b) => { b.onclick = () => { st.layout = b.dataset.l; keep(); render(view, null, catId); }; });
    $('#mSort').onchange = (e) => { st.sort = e.target.value; keep(); render(view, null, catId); };
    clearTimeout(rt); window.onresize = () => { clearTimeout(rt); rt = setTimeout(() => { if ($('#mBody')) paintBody(view, list(catId).filter(flt[2])); More.paint(); }, 150); };
    function paintBody(v, items) {
      const body = $('#mBody', v);
      if (!items.length) { body.innerHTML = `<div class="empty4">${st.filter === 'all' ? '아직 메모가 없어요. 위 칸에 적고 Enter를 눌러 보세요.' : '여기에 해당하는 메모가 없어요.'}</div>`; return; }
      const mkey = `memo/${catId || ''}/${st.filter}/${st.sort}`; const n = More.count(mkey, 24);
      if (st.layout === 'list') { body.innerHTML = `<div class="mlist">${items.slice(0, n).map((m) => row(m)).join('')}</div>`; const box = body.firstElementChild; More.attach({ key: mkey, box, total: items.length, per: 24, add: (a, b) => box.insertAdjacentHTML('beforeend', items.slice(a, b).map((m) => row(m)).join('')) }); return; }
      const w = body.clientWidth || v.clientWidth; const cols = w > 1000 ? 4 : w > 720 ? 3 : w > 440 ? 2 : 1;
      const colsHtml = Array.from({ length: cols }, (_, c) => `<div>${items.slice(0, n).filter((_, i) => i % cols === c).map(postit).join('')}</div>`).join('');
      body.innerHTML = `<div class="mgrid" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${colsHtml}</div>`;
      // 쪽지는 세로 칸마다 나누어 놓여서, 이어지는 것도 차례대로 칸에 붙여요
      const box = body.firstElementChild; let put = Math.min(n, items.length);
      const pos = () => Math.min(items.length, Math.max(1, Array.from(box.querySelectorAll('.pi')).filter((x) => x.getBoundingClientRect().top < window.innerHeight - 40).length));
      More.attach({ key: mkey, box, total: items.length, per: 24, pos, add: (a, b) => { for (; put < b; put++) box.children[put % cols].insertAdjacentHTML('beforeend', postit(items[put])); } });
    }
    $('#mBody').addEventListener('click', async (e) => {
      const card = e.target.closest('.pi'); if (!card) return;
      if (e.target.closest('.lchip') || e.target.closest('.pmenu')) return;
      const m = Store.post(card.dataset.memo); const a = e.target.closest('[data-a]');
      const again = () => { App.renderNav(); render(view, null, catId); };
      if (!a) { location.hash = '#/memo/' + m.id; return; }
      e.stopPropagation();
      if (a.dataset.a === 'pin') { Store.updatePost(m.id, { pinned: !m.pinned }); again(); }
      else if (a.dataset.a === 'link') {
        const u = await UI.ask('링크 넣기', '주소 (https://…)', '', '넣기'); if (!u) return;
        const href = /^https?:\/\//.test(u) ? u : 'https://' + u;
        saveMemo(m, m.title || '', bodyHtml(m) + `<p><a href="${esc(href)}">${esc(href)}</a></p>`); again();
      } else if (a.dataset.a === 'more') {
        $$('.pmenu', view).forEach((x) => x.remove());
        const pm = document.createElement('div'); pm.className = 'pmenu';
        pm.innerHTML = `<div class="cdots">${Object.entries(PAL).map(([k, v]) => `<button type="button" data-pc="${k}" class="${colorOf(m) === k ? 'on' : ''}" style="background:${v[2]}" aria-label="${v[0]}"></button>`).join('')}</div>
          <button type="button" class="it" data-pm="open">${IC('edit', 14)} 열어서 고치기</button><button type="button" class="it" data-pm="star">${IC('star', 14)} ${m.starred ? '별표 빼기' : '별표'}</button>
          <button type="button" class="it" data-pm="win">${IC('window', 14)} 화면에 붙이기</button><button type="button" class="it" data-pm="copy">${IC('copy', 14)} 글자 복사</button><button type="button" class="it del" data-pm="del">${IC('trash', 14)} 휴지통</button>`;
        card.querySelector('.pa').appendChild(pm);
        pm.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const c = ev.target.closest('[data-pc]'); if (c) { Store.updatePost(m.id, { color: c.dataset.pc }); again(); return; }
          const b = ev.target.closest('[data-pm]'); if (!b) return;
          const k = b.dataset.pm;
          if (k === 'open') location.hash = '#/memo/' + m.id;
          else if (k === 'star') { Store.updatePost(m.id, { starred: !m.starred }); again(); }
          else if (k === 'win') stickOnScreen();
          else if (k === 'copy') navigator.clipboard && navigator.clipboard.writeText(m.text || '').then(() => UI.toast('복사했어요.'));
          else if (k === 'del') { Store.trashPosts([m.id]); UI.toast('휴지통으로 옮겼어요.'); again(); }
        });
        const off = (ev) => { if (!pm.contains(ev.target)) { pm.remove(); document.removeEventListener('pointerdown', off, true); } };
        setTimeout(() => document.addEventListener('pointerdown', off, true), 0);
      }
    });
  }
  let rt;

  // ---- ⑥ 메모 편집 ----
  let editor = null; let cur = null; let dirty = false; let saveT = null;
  function flush() { if (!editor || !cur || !dirty) return; const ti = $('#mTitle'); saveMemo(Store.post(cur), ti ? ti.value.trim() : '', editor.isEmpty ? '' : editor.getHTML()); dirty = false; const s = $('#mSaved'); if (s) s.textContent = '✓ 저장됨'; }
  function renderEdit(view, id) {
    window.onresize = null;
    const m = Store.post(id); cur = id; dirty = false;
    const k = colorOf(m);
    const rowsHtml = () => list().filter((x) => !st.q || true).map((x) => row(x, x.id === id)).join('');
    const d = new Date(m.createdAt);
    view.innerHTML = `<div class="mh"><div><div class="s">목록에서 고르면 오른쪽에서 바로 고쳐요</div><h1>메모장 <span class="cn">${Store.memos().length}</span></h1></div><a class="bt-o" href="#/memo">${IC('grid', 14)} 포스트잇으로 보기</a></div>
      <div class="med"><aside><label class="msearch">${IC('search', 15)}<input type="search" id="mq" placeholder="메모 안에서 찾기" value="${esc(st.q)}"></label><div class="rows" id="mRows">${rowsHtml()}</div></aside>
        <section>${m.pinned ? '<div class="pp" aria-label="고정됨"></div>' : ''}<div class="mpaper" id="mPaper" style="background:${paper(k)}">
          <div class="tbx">${tools(true)}</div>
          <div class="bd" id="mBd"><div class="mt">${tagOf(m) ? `<span class="tg">${esc(tagOf(m))}</span>` : ''}<span class="dt">${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}</span></div>
            <input class="ti" id="mTitle" value="${esc(m.title || '')}" placeholder="제목" aria-label="제목"><div id="mEd"></div></div>
          <div class="mft"><span class="sv" id="mSaved">✓ 저장됨</span><span style="font-family:Inter" id="mCount"></span><button type="button" class="pin${m.pinned ? ' on' : ''}" id="mPin">${IC('pin', 12, 2, m.pinned ? 'currentColor' : 'none')} ${m.pinned ? '고정됨' : '고정하기'}</button>
            <span class="grow"></span><span class="pcol">종이색 ${Object.entries(PAL).map(([kk, v]) => `<button type="button" data-pc="${kk}" class="${k === kk ? 'on' : ''}" style="background:${v[2]}" aria-label="${v[0]}"></button>`).join('')}</span>
            <button type="button" class="win" id="mWin">${IC('window', 14)} 화면에 붙이기</button><button type="button" id="mDel">${IC('trash', 14)} 휴지통</button></div></div></section></div>`;
    const host = $('#mEd');
    const count = () => { $('#mCount').textContent = (editor.getText().replace(/\s/g, '').length + $('#mTitle').value.replace(/\s/g, '').length) + '자'; };
    const mark = () => { dirty = true; $('#mSaved').textContent = '저장 중…'; clearTimeout(saveT); saveT = setTimeout(() => { flush(); const r = $(`#mRows [data-memo="${id}"]`); if (r) r.outerHTML = row(Store.post(id), true); }, 600); count(); };
    editor = makeEditor(host, bodyHtml(m), '내용을 적어 보세요.', mark, (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); flush(); return true; } return false; });
    edRef.set(host, editor);
    bindTools($('#mPaper'), editor);
    count();
    $('#mTitle').oninput = mark;
    $('#mTitle').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); editor.commands.focus('start'); } };
    $('#mPin').onclick = () => { flush(); Store.updatePost(id, { pinned: !Store.post(id).pinned }); render(view, id); App.renderNav(); };
    $$('[data-pc]', view).forEach((b) => { b.onclick = () => { Store.updatePost(id, { color: b.dataset.pc }); $('#mPaper').style.background = paper(b.dataset.pc); $$('[data-pc]', view).forEach((x) => x.classList.toggle('on', x === b)); const r = $(`#mRows [data-memo="${id}"]`); if (r) r.outerHTML = row(Store.post(id), true); }; });
    $('#mWin').onclick = () => { flush(); stickOnScreen(); };
    $('#mDel').onclick = () => { Store.trashPosts([id]); dirty = false; UI.toast('휴지통으로 옮겼어요.'); App.renderNav(); location.hash = '#/memo'; };
    let qt; $('#mq').oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { st.q = e.target.value.trim(); $('#mRows').innerHTML = list().map((x) => row(x, x.id === id)).join(''); }, 200); };
    $('#mRows').addEventListener('click', () => flush());
    // 링크 누르면 시안처럼 「열기 · 복사 · 수정」 말풍선
    $('#mBd').addEventListener('click', (e) => {
      $$('.lbub', view).forEach((x) => x.remove());
      const a = e.target.closest('.ProseMirror a[href]'); if (!a) return;
      e.preventDefault();
      const href = a.getAttribute('href');
      const bd = $('#mBd'); const r = a.getBoundingClientRect(); const br = bd.getBoundingClientRect();
      const bub = document.createElement('div'); bub.className = 'lbub';
      bub.style.left = Math.max(8, r.left - br.left + bd.scrollLeft) + 'px'; bub.style.top = (r.bottom - br.top + bd.scrollTop + 6) + 'px';
      bub.innerHTML = `<span class="u">${esc(href)}</span><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${IC('ext', 12, 2.2)} 열기</a><button type="button" data-lb="copy">복사</button><button type="button" data-lb="edit">수정</button>`;
      bd.appendChild(bub);
      bub.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-lb]'); if (!b) return; ev.stopPropagation();
        if (b.dataset.lb === 'copy') navigator.clipboard && navigator.clipboard.writeText(href).then(() => UI.toast('주소를 복사했어요.'));
        else runTool(editor, 'link', $('#mPaper'));
        bub.remove();
      });
    });
  }
  function leave() { clearTimeout(saveT); flush(); if (editor) { editor.destroy(); editor = null; } if (composer) { composer.destroy(); composer = null; } window.onresize = null; }

  // 예전 홈에서 쓰던 자리(2.0 홈에서는 안 씀)
  const homeSection = () => '';
  const bindHome = () => {};
  const open = (id) => { location.hash = '#/memo/' + id; };
  window.Memo = { render, renderEdit, leave, open, homeSection, bindHome, PAL, COLORS: PAL, IC: {} };
})();
