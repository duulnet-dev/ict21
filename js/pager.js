/* 쪽 나누기: 아래한글·워드처럼 A4 한 장마다 위아래 여백을 두고 글을 나눠 보여 줘요.
   글 내용은 그대로 두고, 쪽이 넘어가는 자리에 빈칸(장식)만 끼워 넣어요. 그래서 저장·동기화되는 글에는 아무 표시도 남지 않아요. */
(function () {
  const T = window.Tiptap;
  const MM = 96 / 25.4; // 1mm가 화면에서 몇 px인지
  const PH = 297 * MM, MARGIN = 25.4 * MM, GAP = 24, CH = PH - MARGIN * 2, STEP = PH + GAP; // A4 세로 297mm, 위아래 여백 25.4mm, 쪽 사이. 가로 210mm와 좌우 여백은 app.css의 --a4w, --mx
  const KEY = new T.PluginKey('jcs2pager');
  const small = window.matchMedia('(max-width:760px)');
  const $ = (s) => document.querySelector(s);
  let ed = null, post = null, onLayout = null, raf = 0, timer = 0, count = 1, lastSig = '', ro = null;

  const Ext = T.Extension.create({
    name: 'jcs2pager',
    addProseMirrorPlugins() {
      return [new T.Plugin({
        key: KEY,
        state: {
          init: () => T.DecorationSet.empty,
          apply: (tr, set) => { const m = tr.getMeta(KEY); return m ? T.DecorationSet.create(tr.doc, m) : tr.docChanged ? set.map(tr.mapping, tr.doc) : set; },
        },
        props: { decorations(state) { return KEY.getState(state); } },
      })];
    },
  });

  // 끼워 넣을 빈칸. 표 안에서는 줄(tr), 문단 안에서는 한 줄짜리 빈칸, 나머지는 덩어리
  function gapDom(b) {
    if (b.kind === 'row') {
      const tr = document.createElement('tr'); tr.className = 'pgap'; tr.contentEditable = 'false';
      const td = document.createElement('td'); td.colSpan = b.cols; td.style.height = b.h + 'px'; tr.appendChild(td); return tr;
    }
    const el = document.createElement(b.kind === 'text' ? 'span' : 'div');
    el.className = 'pgap' + (b.kind === 'text' ? ' in' : ''); el.contentEditable = 'false'; el.style.height = b.h + 'px';
    if (b.mask != null) el.style.backgroundImage = `linear-gradient(to bottom,#fff ${b.mask}px,#EEF0F8 ${b.mask}px ${b.mask + GAP}px,#fff ${b.mask + GAP}px)`;
    return el;
  }

  function measure() {
    const paper = $('#paper'); const view = ed.view; const doc = ed.state.doc;
    const pr = paper.getBoundingClientRect(); const s = pr.width / paper.offsetWidth || 1;
    const Y = (v) => (v - pr.top) / s;
    const line = post.bg === 'line';
    const breaks = []; let page = 0, shift = 0;
    const topOf = (i) => i * STEP + MARGIN, endOf = (i) => topOf(i) + CH;
    const rectOf = (pos) => { const d = view.nodeDOM(pos); if (!d || d.nodeType !== 1) return null; const r = d.getBoundingClientRect(); return { dom: d, top: Y(r.top), bottom: Y(r.bottom) }; };
    const catchUp = (y) => { while (y + shift >= topOf(page + 1) - 1) page++; };

    function breakAt(at) { // at: {pos, kind, cols, top, dom}. 쪽 맨 위라 더 못 밀면 false
      catchUp(at.top);
      if (at.top + shift <= topOf(page) + 2) return false;
      if (at.pos <= 0) return false;
      let h = topOf(page + 1) - (at.top + shift); const move = h; let extra = 0;
      if (at.kind === 'block') {
        let prev = at.dom.previousElementSibling; while (prev && prev.classList.contains('pgap')) prev = prev.previousElementSibling;
        if (prev) { const gap = at.top - Y(prev.getBoundingClientRect().bottom); extra = gap - (parseFloat(getComputedStyle(prev).marginBottom) || 0) - (parseFloat(getComputedStyle(at.dom).marginTop) || 0); }
      }
      h = Math.max(0, h + extra);
      breaks.push({ pos: at.pos, kind: at.kind, cols: at.cols, h: Math.round(h * 100) / 100 });
      shift += move; page++; return true;
    }
    function splitText(node, pos, r, at) {
      const lh = parseFloat(getComputedStyle(r.dom).lineHeight) || 28;
      const end = pos + 1 + node.content.size; let from = pos + 1;
      const lineAt = (p) => { const c = view.coordsAtPos(p, 1); const mid = (Y(c.top) + Y(c.bottom)) / 2; const hh = Math.max(lh, (c.bottom - c.top) / s) / 2; return { top: mid - hh, bottom: mid + hh }; };
      for (let guard = 0; guard < 200; guard++) {
        const over = (p) => lineAt(p).bottom + shift > endOf(page) + 1;
        if (!over(end)) return;
        let lo = from, hi = end; while (lo < hi) { const m = (lo + hi) >> 1; if (over(m)) hi = m; else lo = m + 1; }
        const L = lineAt(lo);
        if (L.top <= r.top + 3) { if (!breakAt(at)) page++; continue; }
        if (L.top + shift <= topOf(page) + 2) { page++; continue; } // 한 줄이 한 쪽보다 큰 경우
        let h = topOf(page + 1) - (L.top + shift);
        if (line) h = Math.max(lh, Math.round(h / lh) * lh); // 줄 배경의 줄과 글이 어긋나지 않게
        breaks.push({ pos: lo, kind: 'text', h: Math.round(h * 100) / 100, mask: line ? Math.round((page * STEP + PH - (L.top + shift)) * 100) / 100 : null });
        shift += h; page++; from = lo;
      }
    }
    function walk(parent, base, first, depth) {
      let prev = null;
      parent.forEach((node, offset, i) => {
        const pos = base + offset; const r = rectOf(pos); if (!r) return;
        const isRow = node.type.name === 'tableRow';
        let at = { pos, kind: isRow ? 'row' : 'block', cols: isRow ? cols(node) : 0, top: r.top, dom: r.dom };
        if (i === 0 && first) at = first;                                             // 첫 아이는 바깥 덩어리째로 밀기
        else if (depth === 0 && prev && prev.node.type.name === 'heading') at = prev.at; // 제목만 쪽 끝에 남지 않게
        catchUp(r.top);
        if (r.bottom + shift > endOf(page) + 1) {
          if (node.isTextblock && node.content.size) splitText(node, pos, r, at);
          else if (!isRow && !node.isLeaf && !node.isTextblock && node.childCount) walk(node, pos + 1, at, depth + 1);
          else breakAt(at);
        }
        prev = { node, at: { pos, kind: 'block', top: r.top, dom: r.dom } };
      });
    }
    walk(doc, 0, null, 0);
    const last = doc.lastChild && rectOf(doc.content.size - doc.lastChild.nodeSize);
    if (last) while (last.bottom + shift > endOf(page) + 1) page++;
    return { breaks, pages: page + 1 };
  }
  const cols = (row) => { let n = 0; row.forEach((c) => { n += c.attrs.colspan || 1; }); return n || 1; };

  function sheets(n) {
    const box = $('#sheets'), paper = $('#paper'), c = $('#editorHost'); if (!box) return;
    const single = small.matches;
    while (box.children.length > n) box.lastChild.remove();
    while (box.children.length < n) { const d = document.createElement('div'); d.className = 'sheet'; d.innerHTML = '<i class="ink"></i>'; box.appendChild(d); }
    Array.from(box.children).forEach((d, i) => { d.style.top = i * STEP + 'px'; d.firstChild.style.top = (i === 0 ? c.offsetTop : MARGIN) + 'px'; });
    paper.style.minHeight = single ? '' : n * STEP - GAP + 'px';
    paper.classList.toggle('single', single);
  }

  function layout() {
    raf = 0; if (!ed || ed.isDestroyed || !$('#paper')) return;
    if (ed.view.composing) { later(200); return; } // 한글을 조합하는 중에는 건드리지 않아요
    let res = { breaks: [], pages: 1 };
    if (!small.matches) {
      const paper = $('#paper'), sc = $('#dCenter'); const y = sc.scrollTop, x = sc.scrollLeft;
      paper.classList.add('measuring');
      try { res = measure(); } catch (e) { console.warn('쪽 나누기 실패', e); }
      paper.classList.remove('measuring');
      sc.scrollTop = y; sc.scrollLeft = x;
    }
    count = res.pages; sheets(count);
    const sig = JSON.stringify(res.breaks);
    const now = KEY.getState(ed.state).find().map((d) => d.from).join();
    if (sig !== lastSig || now !== res.breaks.map((b) => b.pos).join()) {
      lastSig = sig;
      const decos = res.breaks.map((b, i) => T.Decoration.widget(b.pos, () => gapDom(b), { side: -1, ignoreSelection: true, key: `pg${i}:${b.kind}:${b.h}:${b.mask}:${b.cols}` }));
      ed.view.dispatch(ed.state.tr.setMeta(KEY, decos).setMeta('addToHistory', false));
    }
    if (onLayout) onLayout();
  }
  const soon = () => { if (!raf) raf = requestAnimationFrame(layout); };
  const later = (ms) => { clearTimeout(timer); timer = setTimeout(soon, ms); };

  function bind(editor, p, cb) {
    ed = editor; post = p; onLayout = cb; lastSig = ''; count = 1;
    ed.on('update', soon);
    const host = $('#editorHost');
    host.addEventListener('compositionend', () => later(30));
    host.addEventListener('load', () => later(30), true); // 사진이 늦게 뜰 때
    if (ro) ro.disconnect();
    ro = new ResizeObserver(() => later(60)); ro.observe($('#edTitle')); ro.observe($('#dCenter'));
    if (document.fonts) { document.fonts.ready.then(() => later(30)); }
    layout();
  }
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { if (ed) later(60); });

  window.Pager = { Ext, bind, refresh: soon, layout, STEP, PH, MARGIN, get count() { return count; }, leave() { ed = null; if (ro) ro.disconnect(); } };
})();
