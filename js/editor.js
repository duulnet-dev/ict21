/* 글쓰기 화면: Tiptap 편집기 위에 우리 도구 모음과 종이 배경을 올립니다. */
(function () {
  const { esc, $, $$ } = UI;
  const T = window.Tiptap;
  let post = null; let view = null; let paper = null; let tools = null; let editor = null;
  let saveTimer = null; let isNew = false;

  const BGS = [['none', '없음'], ['line', '줄'], ['grid', '모눈'], ['manuscript', '원고지']];
  const BG_SIZE_LABEL = [['s', '작게'], ['m', '보통'], ['l', '크게']];
  const SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 40, 48];
  const SPACING = [['', '1.6 (기본)'], ['1', '1.0'], ['1.3', '1.3'], ['1.5', '1.5'], ['1.8', '1.8'], ['2', '2.0'], ['2.5', '2.5'], ['3', '3.0']];
  const ICON = {
    undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
    left: 'M4 6h16M4 10h10M4 14h16M4 18h10', center: 'M4 6h16M7 10h10M4 14h16M7 18h10', right: 'M4 6h16M10 10h10M4 14h16M10 18h10',
    list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', olist: 'M10 6h10M10 12h10M10 18h10M4 5h1.5v4M4 9h3M4 14.5a1.5 1.5 0 013 0c0 1.5-3 2-3 3.5h3',
    task: 'M4 5h5v5H4zM5.5 7.5l1 1 1.5-2M4 14h5v5H4zM12 7.5h8M12 16.5h8', radio: 'M4 7.5a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0M4 16.5a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0M12 7.5h8M12 16.5h8',
    photo: 'M3 5h18v14H3zM21 16l-5-5-8 8M8.5 10a1.5 1.5 0 100-.01', draw: 'M3 21c3 0 4-2 5-4s3-3 5-1-1 5 2 5 4-4 6-7M14 4l6 6',
    table: 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v14M15 5v14', link: 'M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1',
    sticker: 'M4 4h11l5 5v11H4zM15 4v5h5M9 14c1 1.5 4 1.5 5 0M9 10h.01M14 10h.01', char: 'M5 18h4l-1-3a5 5 0 118 0l-1 3h4', hr: 'M3 12h18M7 7h10M7 17h10',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', spacing: 'M10 6h10M10 12h10M10 18h10M5 4v16M3 6l2-2 2 2M3 18l2 2 2-2',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;

  // ---- 우리만의 확장 ----
  // 문단별 줄간격
  const ParagraphSpacing = T.Extension.create({
    name: 'paragraphSpacing',
    addGlobalAttributes() {
      return [{ types: ['paragraph', 'heading'], attributes: { lineHeight: { default: null, parseHTML: (el) => el.style.lineHeight || null, renderHTML: (a) => (a.lineHeight ? { style: `line-height: ${a.lineHeight}` } : {}) } } }];
    },
    addCommands() {
      return { setParagraphSpacing: (v) => ({ commands }) => ['paragraph', 'heading'].map((t) => commands.updateAttributes(t, { lineHeight: v || null })).some(Boolean) };
    },
  });
  // 사진: 예전 글의 % 너비도 읽어 들입니다
  const Picture = T.Image.extend({
    addAttributes() {
      const p = this.parent ? this.parent() : {};
      return Object.assign({}, p, {
        width: {
          default: null,
          parseHTML: (el) => { const w = el.getAttribute('width'); if (w) return parseInt(w, 10); const s = el.style.width || ''; if (/%$/.test(s)) return Math.round(parseFloat(s) * 7.5); if (/px$/.test(s)) return parseInt(s, 10); return null; },
          renderHTML: (a) => (a.width ? { width: a.width } : {}),
        },
        height: { default: null, parseHTML: () => null, renderHTML: () => ({}) },
      });
    },
  });
  // 스티커: 글자 사이에 들어가는 작은 그림
  const Sticker = T.Node.create({
    name: 'sticker', group: 'inline', inline: true, atom: true, draggable: true, selectable: true, priority: 110,
    addAttributes() { return { src: { default: null }, alt: { default: '' } }; },
    parseHTML() { return [{ tag: 'img.sticker' }]; },
    renderHTML({ HTMLAttributes }) { return ['img', T.mergeAttributes({ class: 'sticker' }, HTMLAttributes)]; },
  });
  // 라디오버튼 목록: 같은 목록 안에서 하나만 고를 수 있어요
  const RadioList = T.TaskList.extend({
    name: 'radioList',
    addOptions() { return { itemTypeName: 'radioItem', HTMLAttributes: {} }; },
    addCommands() { return { toggleRadioList: () => ({ commands }) => commands.toggleList(this.name, this.options.itemTypeName) }; },
    addKeyboardShortcuts() { return {}; },
    markdownTokenizer: undefined, parseMarkdown: undefined, renderMarkdown: undefined,
  });
  const RadioItem = T.TaskItem.extend({
    name: 'radioItem',
    addOptions() { const p = this.parent ? this.parent() : {}; return Object.assign({}, p, { taskListTypeName: 'radioList', nested: false, a11y: { checkboxLabel: (n, on) => `${on ? '고름' : '안 고름'}: ${n.textContent || ''}` } }); },
    addInputRules() { return []; },
    parseMarkdown: undefined, renderMarkdown: undefined,
    renderHTML({ node, HTMLAttributes }) {
      return ['li', T.mergeAttributes(HTMLAttributes, { 'data-type': this.name }), ['label', ['input', { type: 'radio', checked: node.attrs.checked ? 'checked' : null }], ['span']], ['div', 0]];
    },
    addNodeView() {
      const make = this.parent();
      return (props) => {
        const nv = make(props);
        const input = nv.dom.querySelector('input'); input.type = 'radio'; nv.dom.setAttribute('data-type', 'radioItem');
        input.addEventListener('change', () => {
          const { editor: ed, getPos } = props;
          if (typeof getPos !== 'function') return;
          setTimeout(() => ed.chain().command(({ tr }) => {
            const pos = getPos(); if (typeof pos !== 'number') return false;
            const $pos = tr.doc.resolve(pos); const list = $pos.parent; const start = $pos.start();
            list.forEach((child, offset) => { const p = start + offset; if (p !== pos && child.attrs.checked) tr.setNodeMarkup(p, undefined, Object.assign({}, child.attrs, { checked: false })); });
            return true;
          }).run(), 0);
        });
        return nv;
      };
    },
  });

  function render(v, postId, fresh) {
    destroy();
    view = v; post = Store.post(postId); isNew = !!fresh;
    if (!post || post.deletedAt) { location.hash = '#/'; return; }
    const menus = Store.menus();
    const m0 = Store.menu(post.menuId) || {};
    const cat0 = post.categoryId && Store.category(post.categoryId);
    const AL = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="${({ left: 'M4 6h16M4 10h10M4 14h16M4 18h10', center: 'M4 6h16M7 10h10M4 14h16M7 18h10', right: 'M4 6h16M10 10h10M4 14h16M10 18h10', justify: 'M4 6h16M4 10h16M4 14h16M4 18h16' })[k]}"/></svg>`;
    const G = (items, label) => `<div class="rg"><div class="ri">${items}</div><span class="rl">${label}</span></div>`;
    const B = (attrs, inner, label, w) => `<button type="button" class="rb" ${attrs} aria-label="${label}" title="${label}"${w ? ` style="min-width:${w}px"` : ''}>${inner}</button>`;
    const d0 = new Date(post.createdAt);
    view.innerHTML = `<div class="docv" id="docv">
      <div class="dbar">
        <a href="#/menu/${post.menuId}" class="back" id="edBack"><span class="logo" style="width:30px;height:30px"><b style="width:18px;height:18px;font-size:10px">정</b></span><span>← ${esc(m0.name || '목록')}</span></a>
        <span class="vl"></span>
        <b class="dt" id="docTitle">${esc(post.title || '제목 없음')}</b><button type="button" class="star${post.starred ? ' on' : ''}" id="edStar" aria-label="별표">${post.starred ? '★' : '☆'}</button>
        <label class="where">${esc(Home.iconOf(m0))} <select id="edMenu" aria-label="메뉴">${menus.map((m) => `<option value="${m.id}" ${m.id === post.menuId ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>${cat0 ? ` › ${esc(cat0.name)}` : ''}</label>
        <span class="grow"></span>
        <span class="sv" id="edStatus">${post.updatedAt !== post.createdAt ? '✓ 자동 저장됨 · ' + UI.fmtTime(post.updatedAt) : ''}</span>
        <button type="button" class="db" id="edPdf" data-save="pdf" title="PDF로 저장">PDF 저장</button>
        <button type="button" class="db" id="edDoc" data-save="docx" title="워드·한글에서 열리는 문서(DOCX)로 저장">DOC 저장</button>
        <button type="button" class="db sq" id="edDelete" aria-label="휴지통으로" title="휴지통으로">🗑️</button>
        <button type="button" class="db sq" id="edLockNow" aria-label="잠그기" title="지금 잠그기">🔒</button>
        <button type="button" class="dgo" id="edDone">완료</button>
      </div>
      <div class="dtabs" role="tablist">${['홈', '넣기', '그리기', '쪽 모양', '보기'].map((t, i) => `<button type="button" role="tab" data-rtab="${i}" class="${i === 0 ? 'on' : ''}">${t}</button>`).join('')}<span class="grow"></span><span class="hint">펜을 대면 「그리기」로 손그림을 넣어요</span></div>
      <div class="ribbon" id="edTools">
        <div class="rpane on" data-rp="0">
          ${G(B('data-act="undo"', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/></svg>', '되돌리기') + B('data-act="redo"', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 000 10h3"/></svg>', '다시'), '되돌리기')}
          ${G(`<select class="rd" id="edStyle" style="width:96px" aria-label="문단 모양"><option value="p">본문</option><option value="1">제목 1</option><option value="2">제목 2</option><option value="3">제목 3</option></select>
            <button type="button" class="rd" data-pop="font" aria-haspopup="true" style="width:120px"><span id="fontLabel"></span><span class="ar">▼</span></button>
            <select class="rd" id="edSize" aria-label="글자 크기" style="width:64px"><option value="">크기</option>${SIZES.map((x) => `<option value="${x}">${x}</option>`).join('')}<option value="unset">기본</option></select>`
            + B('data-grow="1"', '<b>가<sup style="font-size:9px">+</sup></b>', '크게') + B('data-grow="-1"', '<b style="font-size:12px">가<sup style="font-size:8px">−</sup></b>', '작게'), '글자')}
          ${G(B('data-act="bold" data-mark="bold"', '<b>B</b>', '굵게') + B('data-act="italic" data-mark="italic"', '<i style="font-family:serif">I</i>', '기울임') + B('data-act="underline" data-mark="underline"', '<u>U</u>', '밑줄') + B('data-act="strike" data-mark="strike"', '<s>S</s>', '취소선')
            + `<label class="rb rc" title="글자색" style="min-width:44px"><span class="cv"><b>A</b><i id="fgBar" style="background:#FF5D5D"></i></span> ▾<input type="color" id="fgColor" value="#FF5D5D" aria-label="글자색"></label>`
            + `<label class="rb rc" title="형광펜" style="min-width:44px"><span class="cv">🖍<i id="hlBar" style="background:#FFE25C"></i></span> ▾<input type="color" id="hlColor" value="#FFE25C" aria-label="형광펜"></label>`
            + B('data-act="clearColor"', '<span style="font-size:11px">색 지움</span>', '색 지우기', 48), '꾸미기')}
          ${G(B('data-align="left"', AL('left'), '왼쪽') + B('data-align="center"', AL('center'), '가운데') + B('data-align="right"', AL('right'), '오른쪽') + B('data-align="justify"', AL('justify'), '양쪽')
            + `<select class="rd" id="edSpacing" aria-label="줄간격" style="width:128px">${SPACING.map(([v, l]) => `<option value="${v}">줄간격 ${l}</option>`).join('')}</select>`, '문단')}
          ${G(B('data-act="bullet" data-node="bulletList"', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>', '점 목록')
            + B('data-act="ordered" data-node="orderedList"', '<span style="font-size:12px;font-weight:700">1.</span>', '번호 목록') + B('data-act="task" data-node="taskList"', '☑', '할 일 목록')
            + B('data-act="indent"', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M10 12h10M10 18h10M4 10l3 3-3 3"/></svg>', '들여쓰기'), '목록')}
          ${G(B('data-pop="table"', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/></svg>', '표') + B('data-proxy="insPhoto"', '🖼', '그림') + B('data-proxy="insLink"', '🔗', '링크') + B('data-pop="sticker"', '😊', '스티커') + B('data-pop="char"', '※', '특수문자'), '자주 넣기')}
          ${G(B('id="edFind"', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>', '찾기/바꾸기', 40), '찾기')}
        </div>
        <div class="rpane" data-rp="1">
          ${G(B('id="insPhoto"', '🖼 <span class="t">사진</span>', '사진', 64) + B('id="insDraw"', '✏️ <span class="t">손그림</span>', '손그림', 72) + B('data-pop="table"', '▦ <span class="t">표</span>', '표', 56) + B('id="insLink"', '🔗 <span class="t">링크</span>', '링크', 64), '넣기')}
          ${G(B('data-pop="sticker"', '😊 <span class="t">스티커</span>', '스티커', 76) + B('data-pop="char"', '※ <span class="t">특수문자</span>', '특수문자', 84) + B('data-act="hr"', '― <span class="t">구분선</span>', '구분선', 72), '꾸밈')}
          ${G(B('data-act="radio" data-node="radioList"', '◉ <span class="t">고르기</span>', '하나만 고르는 목록', 76) + B('data-act="task" data-node="taskList"', '☑ <span class="t">할 일</span>', '할 일 목록', 64), '목록')}
        </div>
        <div class="rpane" data-rp="2">
          ${window.DrawBoard ? DrawBoard.ribbonHtml(G, B, (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`) : ''}
        </div>
        <div class="rpane" data-rp="3">
          ${G(BGS.map(([k, l]) => `<button type="button" class="rb bg-pick" data-bg="${k}" aria-pressed="false" style="min-width:58px"><i class="bg-${k}"></i>${l}</button>`).join(''), '종이 배경')}
          ${G(B('data-save="pdf"', '📄 <span class="t">PDF 저장</span>', 'PDF로 저장', 92) + B('data-save="docx"', '📝 <span class="t">DOC 저장</span>', '워드·한글에서 열리는 문서(DOCX)로 저장', 96), '문서로 저장')}
          ${G(`<div class="rseg">${BG_SIZE_LABEL.map(([k, l]) => `<button type="button" data-bgsize="${k}" aria-pressed="false">${l}</button>`).join('')}</div>`, '배경 칸 크기')}
        </div>
        <div class="rpane" data-rp="4">
          ${G(B('data-zoom="-10"', '−', '작게') + `<span class="zv" id="zoomV">100%</span>` + B('data-zoom="10"', '+', '크게') + B('data-zoom="0"', '<span style="font-size:12px">100%</span>', '원래대로', 48), '확대')}
          ${G(B('id="tgOutline"', '<span style="font-size:12px">목차</span>', '목차 보이기', 52) + B('id="tgPages"', '<span style="font-size:12px">쪽</span>', '쪽 보이기', 40), '보기')}
        </div>
        <input type="file" id="photoFile" accept="image/*" multiple hidden>
      </div>
      <div class="dmain">
        <aside class="dleft" id="dLeft"><div class="h">목차</div><div id="dOutline"></div>
          <div class="info"><div class="h" style="margin:0">이 문서</div><div>📁 ${esc(m0.name || '')}${cat0 ? ' › ' + esc(cat0.name) : ''}</div><div>🏷️ ${(post.tags || []).length ? post.tags.map((t) => '#' + esc(t)).join(' ') : '태그 없음'}</div><div>🕘 ${UI.fmtLong(post.createdAt)}</div></div></aside>
        <main class="dcenter" id="dCenter"><div class="ruler"><div class="m"></div>${Array.from({ length: 41 }, (_, i) => `<i style="left:${(i + 1) * 5}mm;height:${i % 2 ? 8 : 4}px"></i>`).join('')}<i class="tl"></i><i class="tr"></i></div>
          <div class="pagew" id="pageW"><div class="paper" id="paper"><div id="sheets" aria-hidden="true"></div>
            <input class="title" id="edTitle" type="text" placeholder="제목" value="${esc(post.title)}" aria-label="제목">
            <div class="when">${d0.getFullYear()}년 ${d0.getMonth() + 1}월 ${d0.getDate()}일${Store.state.settings.userName ? ' · ' + esc(Store.state.settings.userName) : ''}${(post.tags || []).map((t) => ` · <span style="color:#5546E8">#${esc(t)}</span>`).join('')}</div>
            <div id="editorHost"></div></div></div></main>
        <aside class="dright" id="dRight"><div class="h">쪽</div><div id="dThumbs"></div>
          <div class="bgbox"><div class="h" style="margin:0 0 8px">종이 배경</div><div class="bgp">${BGS.map(([k, l]) => `<button type="button" class="pill" data-bg2="${k}">${l}</button>`).join('')}</div></div></aside>
      </div>
      <div class="dstat"><span id="stPage">1 / 1쪽</span><span id="stChars">글자 0</span><span class="sdraw" id="stDraw"></span><span>A4 210×297mm · 좌우 여백 15mm</span><span class="grow"></span><span id="stHint">한글 입력</span><span class="zs">− <input type="range" id="zoomR" min="50" max="200" step="10" value="100" aria-label="확대"> + <b id="zoomV2">100%</b></span></div>
    </div>`;
    paper = $('#paper'); tools = $('#edTools');
    applyLook();
    editor = new T.Editor({
      element: $('#editorHost'),
      extensions: [
        T.StarterKit.configure({ link: { openOnClick: false, autolink: true, defaultProtocol: 'https' }, heading: { levels: [1, 2, 3] } }),
        T.TextStyle, T.Color, T.FontFamily, T.FontSize, T.BackgroundColor,
        T.TextAlign.configure({ types: ['heading', 'paragraph'] }),
        ParagraphSpacing, Pager.Ext,
        Picture.configure({ allowBase64: true, resize: { enabled: true, directions: ['top-left', 'top-right', 'bottom-left', 'bottom-right'], minWidth: 40, alwaysPreserveAspectRatio: true } }),
        Sticker,
        T.TableKit, TableTools.Ext, // 크기 조절은 우리 것(tabletools.js)을 써요
        T.TaskList, T.TaskItem.configure({ nested: true, a11y: { checkboxLabel: (n, on) => `${on ? '완료' : '할 일'}: ${n.textContent || ''}` } }),
        RadioList, RadioItem,
        T.Placeholder.configure({ placeholder: '여기에 내용을 적어 보세요.' }),
      ],
      content: post.html || '',
      editorProps: {
        attributes: { class: 'content', 'aria-label': '본문' },
        handlePaste: (v2, e) => { const f = Array.from((e.clipboardData && e.clipboardData.files) || []).filter((x) => x.type.startsWith('image/')); if (!f.length) return false; f.forEach(insertImageFile); return true; },
        handleDrop: (v2, e) => { const f = Array.from((e.dataTransfer && e.dataTransfer.files) || []).filter((x) => x.type.startsWith('image/')); if (!f.length) return false; e.preventDefault(); f.forEach(insertImageFile); return true; },
        handleKeyDown: (v2, e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); saveNow(); UI.toast('저장했어요.'); return true; } return false; },
      },
      onUpdate: markDirty,
      onSelectionUpdate: paintState,
      onTransaction: paintState,
    });
    window.currentEditor = editor;
    bind();
    Pager.bind(editor, post, () => { if (window.DocUI) DocUI.pages(); if (window.DrawBoard && DrawBoard.isOpen()) DrawBoard.place(); });
    if (window.DocUI) DocUI.bind(editor, post, view, { saveNow, applyLook });
    if (window.DrawBoard) DrawBoard.bind(editor, view, { saveNow });
    paintState();
    if (isNew) setTimeout(() => $('#edTitle').focus(), 50);
  }

  function applyLook() {
    UI.loadPostFonts(post);
    paper.className = 'paper bg-' + post.bg + (paper.classList.contains('single') ? ' single' : '');
    paper.style.fontFamily = UI.fontCss(post.font);
    UI.paperVars(post).split(';').forEach((x) => { const [k, v] = x.split(':'); if (k) paper.style.setProperty(k, v); });
    if (editor) Pager.refresh();
    $('#fontLabel').textContent = UI.fontName(post.font); $('#fontLabel').style.fontFamily = UI.fontCss(post.font);
    $$('[data-bg]', tools).forEach((b) => b.setAttribute('aria-pressed', b.dataset.bg === post.bg));
    $$('[data-bgsize]', tools).forEach((b) => b.setAttribute('aria-pressed', b.dataset.bgsize === (post.bgSize || 'm')));
  }
  function paintState() {
    if (!editor || !tools) return;
    $$('[data-mark]', tools).forEach((b) => b.setAttribute('aria-pressed', editor.isActive(b.dataset.mark)));
    $$('[data-node]', tools).forEach((b) => b.setAttribute('aria-pressed', editor.isActive(b.dataset.node)));
    $$('[data-align]', tools).forEach((b) => b.setAttribute('aria-pressed', editor.isActive({ textAlign: b.dataset.align })));
    const hint = $('#stHint'); if (hint) hint.textContent = TableTools.inTable(editor) ? '표: 끌거나 F5로 셀 선택 · 테두리를 끌거나 Ctrl+방향키로 크기' : '한글 입력';
    const lh = editor.getAttributes('paragraph').lineHeight || editor.getAttributes('heading').lineHeight || '';
    const sel = $('#edSpacing'); if (sel && document.activeElement !== sel) sel.value = SPACING.some(([v]) => v === String(lh)) ? String(lh) : '';
  }

  // ---- 저장 ----
  function markDirty() { const st = $('#edStatus'); if (st) st.textContent = '저장 중…'; clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 600); }
  function saveNow() {
    clearTimeout(saveTimer);
    if (!post || !editor) return;
    Store.updatePost(post.id, { title: $('#edTitle').value.trim(), html: editor.getHTML() });
    const st = $('#edStatus'); if (st) st.textContent = '✓ 자동 저장됨 · ' + UI.fmtTime(new Date().toISOString()); if (window.DocUI) DocUI.refresh();
  }
  function destroy() { Pager.leave(); if (editor) { editor.destroy(); editor = null; } closePop(); }
  // 화면을 떠날 때: 빈 새 글은 지웁니다
  function leave() {
    if (window.DrawBoard) DrawBoard.leave();
    if (!post) return;
    saveNow();
    const p = Store.post(post.id);
    if (p && !p.title && editor && editor.isEmpty) Store.purgePosts([p.id]);
    destroy(); post = null;
    Store.save(true);
  }

  // ---- 연결 ----
  const c = () => editor.chain().focus();
  // 그림·스티커가 골라져 있을 때 새로 넣으면 바꿔치지 않고 그 뒤에 넣어요
  const c2 = () => { const sel = editor.state.selection; return sel.node ? c().setTextSelection(sel.to) : c(); };
  const ACT = {
    undo: () => c().undo().run(), redo: () => c().redo().run(),
    bold: () => c().toggleBold().run(), italic: () => c().toggleItalic().run(), underline: () => c().toggleUnderline().run(), strike: () => c().toggleStrike().run(),
    clearColor: () => c().unsetColor().unsetBackgroundColor().run(),
    bullet: () => c().toggleBulletList().run(), ordered: () => c().toggleOrderedList().run(),
    task: () => c().toggleTaskList().run(), radio: () => c().toggleRadioList().run(),
    hr: () => c().setHorizontalRule().run(),
    indent: () => (editor.can().sinkListItem('listItem') ? c().sinkListItem('listItem').run() : editor.can().sinkListItem('taskItem') ? c().sinkListItem('taskItem').run() : c().insertContent('\u3000\u3000').run()),
  };
  function bind() {
    $('#edTitle').addEventListener('input', markDirty);
    $('#edTitle').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); editor.commands.focus('start'); } });
    $('#edDone').onclick = async () => { saveNow(); await Store.save(true); UI.toast('저장했어요.'); location.hash = '#/menu/' + post.menuId; };
    $('#edBack').onclick = () => saveNow();
    $('#edDelete').onclick = async () => {
      if (await UI.confirm('이 글을 휴지통으로 옮길까요?', '휴지통에서 다시 복원할 수 있어요.', '휴지통으로')) {
        const mid = post.menuId; saveNow(); Store.trashPosts([post.id]); destroy(); post = null; App.renderNav(); location.hash = '#/menu/' + mid; UI.toast('휴지통으로 옮겼어요.');
      }
    };
    $('#edMenu').onchange = (e) => { saveNow(); Store.movePosts([post.id], e.target.value); post = Store.post(post.id); $('#edBack').href = '#/menu/' + post.menuId; App.renderNav(); UI.toast(Store.menu(post.menuId).name + '(으)로 옮겼어요.'); };

    tools.addEventListener('mousedown', (e) => { if (e.target.closest('button') && !e.target.closest('input,select')) e.preventDefault(); });
    $$('[data-act]', tools).forEach((b) => { b.onclick = () => ACT[b.dataset.act](); });
    $$('[data-align]', tools).forEach((b) => { b.onclick = () => c().setTextAlign(b.dataset.align).run(); });
    $('#edSize').onchange = (e) => { const v = e.target.value; if (v === 'unset') c().unsetFontSize().run(); else if (v) c().setFontSize(v + 'px').run(); e.target.value = ''; };
    $('#edSpacing').onchange = (e) => { c().setParagraphSpacing(e.target.value).run(); };
    $('#fgColor').addEventListener('input', (e) => { $('#fgBar').style.background = e.target.value; });
    $('#fgColor').addEventListener('change', (e) => c().setColor(e.target.value).run());
    $('#hlColor').addEventListener('input', (e) => { $('#hlBar').style.background = e.target.value; });
    $('#hlColor').addEventListener('change', (e) => c().setBackgroundColor(e.target.value).run());
    $$('[data-bg]', tools).forEach((b) => { b.onclick = () => { post.bg = b.dataset.bg; Store.updatePost(post.id, { bg: post.bg }); applyLook(); }; });
    $$('[data-bgsize]', tools).forEach((b) => { b.onclick = () => { post.bgSize = b.dataset.bgsize; Store.updatePost(post.id, { bgSize: post.bgSize }); applyLook(); }; });
    $$('[data-pop]', tools).forEach((b) => { b.onclick = () => togglePop(b.dataset.pop, b); });
    $('#insPhoto').onclick = () => $('#photoFile').click();
    $('#photoFile').onchange = async (e) => { for (const f of e.target.files) await insertImageFile(f); e.target.value = ''; };
    $('#insDraw').onclick = () => { if (window.DrawBoard) DrawBoard.insertNew(); };
    $('#insLink').onclick = linkFlow;
  }
  const hostWidth = () => ($('#editorHost') && $('#editorHost').getBoundingClientRect().width) || 700;

  // ---- 팝오버 (글꼴, 표, 스티커, 특수문자) ----
  let popEl = null; let popKind = null;
  function closePop() { if (popEl) popEl.remove(); popEl = null; popKind = null; document.removeEventListener('mousedown', outside, true); document.removeEventListener('keydown', escClose); }
  function outside(e) { if (popEl && !popEl.contains(e.target) && !e.target.closest('[data-pop]')) closePop(); }
  function escClose(e) { if (e.key === 'Escape') closePop(); }
  function togglePop(kind, btn) {
    if (popKind === kind) return closePop();
    closePop();
    popKind = kind; popEl = document.createElement('div'); popEl.className = 'pop'; popEl.setAttribute('role', 'dialog');
    popEl.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
    ({ font: buildFont, table: buildTable, sticker: () => buildSticker(UI.STICKER_CATS[0]), char: () => buildChars(Object.keys(UI.CHARS)[0]) })[kind]();
    tools.appendChild(popEl);
    const tb = tools.getBoundingClientRect(); const br = btn.getBoundingClientRect();
    popEl.style.top = (br.bottom - tb.top + 6) + 'px';
    popEl.style.left = Math.max(8, Math.min(br.left - tb.left, tb.width - popEl.offsetWidth - 8)) + 'px';
    setTimeout(() => { document.addEventListener('mousedown', outside, true); document.addEventListener('keydown', escClose); }, 0);
  }
  function buildFont() {
    UI.loadFontPreviews();
    popEl.setAttribute('aria-label', '글꼴 선택');
    popEl.innerHTML = `<h4>글꼴 20종<small>글자를 고르고 누르면 그 부분만, 아니면 글 전체가 바뀌어요</small></h4><div class="font-grid">${UI.FONTS.map(([f, n, k]) => `<button type="button" data-font="${f}" aria-pressed="${post.font === f}"><span class="n" style="font-family:'${f}','pv ${f}',${UI.fontCss(f)}">${n}</span><span class="k">${k}</span></button>`).join('')}</div>`;
    $$('[data-font]', popEl).forEach((b) => {
      b.onclick = () => {
        const f = b.dataset.font;
        UI.loadFonts([f]);
        if (!editor.state.selection.empty) c().setFontFamily(`'${f}'`).run();
        else { post.font = f; Store.updatePost(post.id, { font: f }); applyLook(); }
        closePop();
      };
    });
  }
  function buildTable() {
    popEl.setAttribute('aria-label', '표');
    popEl.innerHTML = `<h4>표 넣기 <small id="tblSize">칸 수를 고르세요</small></h4><div class="table-pick">${Array.from({ length: 36 }, (_, i) => `<span data-r="${Math.floor(i / 6) + 1}" data-c="${(i % 6) + 1}"></span>`).join('')}</div>
      <div class="row"><button type="button" class="btn small" data-t="addRowAfter">아래에 행 추가</button><button type="button" class="btn small" data-t="addColumnAfter">오른쪽에 열 추가</button><button type="button" class="btn small" data-t="deleteRow">행 삭제</button><button type="button" class="btn small" data-t="deleteColumn">열 삭제</button><button type="button" class="btn small" data-t="toggleHeaderRow">머리 행</button><button type="button" class="btn small" data-t="mergeOrSplit">칸 합치기/나누기</button><button type="button" class="btn small danger" data-t="deleteTable">표 삭제</button></div>`;
    const cells = $$('.table-pick span', popEl);
    $('.table-pick', popEl).addEventListener('mouseover', (e) => { const s = e.target.closest('span'); if (!s) return; cells.forEach((x) => x.classList.toggle('on', +x.dataset.r <= +s.dataset.r && +x.dataset.c <= +s.dataset.c)); $('#tblSize', popEl).textContent = `${s.dataset.r} × ${s.dataset.c}`; });
    $('.table-pick', popEl).addEventListener('click', (e) => { const s = e.target.closest('span'); if (!s) return; c().insertTable({ rows: +s.dataset.r, cols: +s.dataset.c, withHeaderRow: false }).run(); closePop(); });
    $$('[data-t]', popEl).forEach((b) => { b.onclick = () => { if (!c()[b.dataset.t]().run()) UI.toast('먼저 표 안의 칸을 눌러 주세요.'); }; });
  }
  function buildSticker(cat) {
    popEl.setAttribute('aria-label', '스티커');
    const list = UI.STICKERS.map((s, i) => [s, i]).filter(([s]) => s.cat === cat);
    popEl.innerHTML = `<h4>스티커 <small>모두 ${UI.STICKERS.length}개</small></h4><div class="sticker-tabs char-tabs">${UI.STICKER_CATS.map((k) => `<button type="button" data-stab="${k}" aria-pressed="${k === cat}">${k}</button>`).join('')}</div>
      <div class="sticker-grid">${list.map(([s, i]) => `<button type="button" data-s="${i}" aria-label="${esc(s.name)}" title="${esc(s.name)}"><img src="${UI.stickerSrc(s)}" alt=""></button>`).join('')}</div>`;
    $$('[data-stab]', popEl).forEach((b) => { b.onclick = () => buildSticker(b.dataset.stab); });
    $$('[data-s]', popEl).forEach((b) => { b.onclick = () => { const s = UI.STICKERS[+b.dataset.s]; c2().insertContent({ type: 'sticker', attrs: { src: UI.stickerSrc(s), alt: s.name } }).run(); }; });
  }
  function buildChars(tab) {
    popEl.setAttribute('aria-label', '특수문자');
    popEl.innerHTML = `<div class="char-tabs">${Object.keys(UI.CHARS).map((k) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${k}</button>`).join('')}</div><div class="char-grid">${UI.CHARS[tab].map((ch) => `<button type="button" data-ch="${esc(ch)}">${esc(ch)}</button>`).join('')}</div>`;
    $$('[data-tab]', popEl).forEach((b) => { b.onclick = () => buildChars(b.dataset.tab); });
    $$('[data-ch]', popEl).forEach((b) => { b.onclick = () => c2().insertContent(b.dataset.ch).run(); });
  }

  // ---- 링크 ----
  async function linkFlow() {
    const { from, to } = editor.state.selection; const hasSel = from !== to;
    const prev = editor.getAttributes('link').href || '';
    const r = await UI.modal({
      title: '링크 넣기',
      body: `<form><label class="field">주소<input type="url" name="u" placeholder="https://" value="${esc(prev)}"></label>${hasSel || prev ? '' : '<label class="field">보일 글자<input type="text" name="t" placeholder="비워 두면 주소가 보여요"></label>'}</form>`,
      buttons: [{ label: '취소', value: null }, ...(prev ? [{ label: '링크 지우기', value: { remove: true } }] : []), { label: '넣기', kind: 'primary', value: (root) => ({ u: $('[name=u]', root).value.trim(), t: ($('[name=t]', root) || {}).value }) }],
    });
    if (!r) return;
    if (r.remove) { c().extendMarkRange('link').unsetLink().run(); return; }
    if (!r.u) return;
    const href = /^(https?:|mailto:|tel:)/i.test(r.u) ? r.u : 'https://' + r.u;
    if (hasSel || prev) c().extendMarkRange('link').setLink({ href }).run();
    else c().insertContent({ type: 'text', text: r.t || href, marks: [{ type: 'link', attrs: { href } }] }).insertContent(' ').run();
  }

  // ---- 사진 ----
  function readAsDataURL(file) { return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(file); }); }
  function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
  async function shrink(file) {
    const src = await readAsDataURL(file);
    if (file.type === 'image/gif' || file.type === 'image/svg+xml') return src;
    const img = await loadImg(src); const max = 1600;
    if (img.width <= max && file.size < 900000) return src;
    const k = Math.min(1, max / img.width); const cv = document.createElement('canvas');
    cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return file.type === 'image/png' ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.85);
  }
  async function insertImageFile(file) {
    try { const src = await shrink(file); c2().setImage({ src, width: Math.round(hostWidth() * 0.6) }).run(); }
    catch (e) { UI.toast('사진을 넣지 못했어요.'); }
  }

  window.Editor = { render, leave, saveNow };
})();
