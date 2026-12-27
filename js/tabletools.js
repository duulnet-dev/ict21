/* 표 도구: 아래한글처럼 셀 고르기(끌기, F5, Shift+방향키, Ctrl+클릭), 테두리를 끌어 너비·높이 바꾸기, 고른 셀 위에 뜨는 도구 띠.
   글쓰기와 메모장이 함께 써요. 너비는 셀의 colwidth, 높이는 행의 height로 저장돼요. */
(function () {
  const T = window.Tiptap;
  const KEY = new T.PluginKey('jcs2table');
  const MINW = 28, MINH = 24, MAXH = 900, STEP = 8;
  const ARROW = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
  const isCells = (sel) => !!(sel.$anchorCell && sel.$headCell);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---- 표 읽기: 합친 칸까지 셈한 바둑판. pos는 문서 안 위치 ----
  function mapOf(node, tablePos) {
    const grid = Array.from({ length: node.childCount }, () => []); const cells = []; const rows = [];
    node.forEach((row, off, r) => {
      rows.push({ node: row, pos: tablePos + 1 + off }); let c = 0;
      row.forEach((cell, co) => {
        while (grid[r][c]) c++;
        const it = { node: cell, pos: tablePos + 1 + off + 1 + co, r, c, rs: cell.attrs.rowspan || 1, cs: cell.attrs.colspan || 1 };
        for (let i = 0; i < it.rs && r + i < grid.length; i++) for (let j = 0; j < it.cs; j++) grid[r + i][c + j] = it;
        cells.push(it); c += it.cs;
      });
    });
    return { node, pos: tablePos, grid, cells, rows, cols: Math.max(...grid.map((g) => g.length), 0) };
  }
  function tableAt($pos) {
    for (let d = $pos.depth; d > 0; d--) if ($pos.node(d).type.name === 'table') return mapOf($pos.node(d), $pos.before(d));
    return null;
  }
  const tableOf = (state) => tableAt(isCells(state.selection) ? state.selection.$headCell : state.selection.$from);
  const cellAt = (m, pos) => m.cells.find((x) => x.pos === pos);
  function cellIn($pos) { for (let d = $pos.depth; d > 0; d--) if (/^table(Cell|Header)$/.test($pos.node(d).type.name)) return $pos.before(d); return null; }
  // 고른 셀들이 차지한 범위
  function rectOf(state) {
    const m = tableOf(state); if (!m) return null; const sel = state.selection; const got = [];
    if (isCells(sel)) sel.ranges.forEach((x) => { const c = cellAt(m, x.$from.pos - 1); if (c) got.push(c); });
    else { const c = cellAt(m, cellIn(sel.$from)); if (c) got.push(c); }
    if (!got.length) return null;
    return { m, got, top: Math.min(...got.map((c) => c.r)), left: Math.min(...got.map((c) => c.c)), bottom: Math.max(...got.map((c) => c.r + c.rs)), right: Math.max(...got.map((c) => c.c + c.cs)) };
  }
  const domTable = (view, m) => { const d = view.nodeDOM(m.pos); return d && (d.tagName === 'TABLE' ? d : d.querySelector('table')); };
  const scaleOf = (el) => (el.getBoundingClientRect().width / el.offsetWidth) || 1; // 화면 확대 비율

  // ---- 너비·높이 재고 적기 ----
  // 정해 둔 너비(없으면 0)
  function savedOf(m) { const w = Array(m.cols).fill(0); m.cells.forEach((c) => { for (let k = 0; k < c.cs; k++) if (!w[c.c + k]) w[c.c + k] = (c.node.attrs.colwidth || [])[k] || 0; }); return w; }
  // 화면의 칸 너비를 글에 적힌 값과 맞추기(끌다 그만두거나 되돌렸을 때 끌던 너비가 남지 않게)
  function fitCols(view) {
    view.state.doc.descendants((n, pos) => {
      if (n.type.name !== 'table') return !n.isTextblock;
      const m = mapOf(n, pos); const t = domTable(view, m); if (!t) return false; const w = savedOf(m); const cols = t.querySelectorAll('colgroup col'); const all = w.length > 0 && w.every(Boolean);
      w.forEach((v, i) => { const x = v ? v + 'px' : ''; if (cols[i] && cols[i].style.width !== x) cols[i].style.width = x; });
      const tw = all ? w.reduce((a, b) => a + b, 0) + 'px' : ''; if (t.style.width !== tw) t.style.width = tw;
      return false;
    });
  }
  function widthsOf(view, m) {
    const saved = savedOf(m);
    const t = domTable(view, m); const s = scaleOf(t); const x0 = t.getBoundingClientRect().left; const edge = Array(m.cols + 1).fill(null); edge[0] = 0;
    m.cells.forEach((c) => { const d = view.nodeDOM(c.pos); if (!d || !d.getBoundingClientRect) return; const r = d.getBoundingClientRect(); edge[c.c + c.cs] = (r.right - x0) / s; if (edge[c.c] == null) edge[c.c] = (r.left - x0) / s; });
    for (let i = 1; i <= m.cols; i++) if (edge[i] == null) { let j = i; while (j < m.cols && edge[j] == null) j++; edge[i] = edge[i - 1] + ((edge[j] == null ? edge[i - 1] + MINW : edge[j]) - edge[i - 1]) / (j - i + 1); }
    const real = edge.slice(1).map((v, i) => Math.max(1, v - edge[i]));
    return saved.every((v, i) => v && Math.abs(v - real[i]) < 2) ? saved : real; // 테두리 두께 때문에 1px씩 밀리지 않게 적힌 값을 먼저
  }
  // 소수점을 정리하되 표 전체 너비는 그대로
  function whole(ws) { let acc = 0, put = 0; return ws.map((w) => { acc += w; const v = Math.round(acc) - put; put += v; return v; }); }
  function setWidths(tr, m, ws) {
    const w = whole(ws);
    m.cells.forEach((c) => { const cw = w.slice(c.c, c.c + c.cs); if (JSON.stringify(cw) !== JSON.stringify(c.node.attrs.colwidth)) tr.setNodeMarkup(c.pos, null, Object.assign({}, c.node.attrs, { colwidth: cw })); });
    return tr;
  }
  const rowHeight = (view, row) => { const d = view.nodeDOM(row.pos); return d ? d.getBoundingClientRect().height / scaleOf(d.closest('table')) : MINH; };
  const setHeight = (tr, row, h) => tr.setNodeMarkup(row.pos, null, Object.assign({}, row.node.attrs, { height: Math.round(clamp(h, MINH, MAXH)) }));
  const roomOf = (t) => (t.parentElement.classList.contains('tableWrapper') ? t.parentElement.clientWidth : t.closest('.ProseMirror').clientWidth) - 1; // 테두리 1px
  // 세로 줄 하나를 dx만큼 옮기기. 안쪽 줄은 양옆 칸이 주고받아 표 너비가 그대로고, 맨 오른쪽 줄은 표 너비가 바뀌어요
  function shiftEdge(ws, col, dx, room) {
    const out = ws.slice(); const last = col === ws.length - 1;
    if (last) { const rest = ws.reduce((a, b) => a + b, 0) - ws[col]; out[col] = clamp(ws[col] + dx, Math.min(MINW, ws[col]), Math.max(ws[col], room - rest)); return out; }
    const d = clamp(dx, Math.min(0, MINW - ws[col]), Math.max(0, ws[col + 1] - MINW)); out[col] += d; out[col + 1] -= d; return out;
  }

  // ---- 테두리 찾기: 마우스가 어느 줄 위에 있나 ----
  function edgeAt(view, x, y, tol) {
    const pick = (px, py) => { const e = document.elementFromPoint(px, py); const td = e && e.closest && e.closest('td,th'); return td && view.dom.contains(td) && !td.closest('.pgap') ? td : null; };
    const td = pick(x, y) || pick(x - tol, y) || pick(x, y - tol); if (!td) return null;
    let pos; try { pos = view.posAtDOM(td, 0) - 1; } catch (_) { return null; }
    const m = tableAt(view.state.doc.resolve(pos + 1)); const c = m && cellAt(m, pos); if (!c) return null;
    const r = td.getBoundingClientRect(); const near = (a, b, t) => Math.abs(a - b) <= t; const row = Math.max(3, tol - 2);
    if (near(x, r.right, tol)) return { m, kind: 'col', i: c.c + c.cs - 1 };
    if (near(x, r.left, tol) && c.c > 0) return { m, kind: 'col', i: c.c - 1 };
    if (near(y, r.bottom, row)) return { m, kind: 'row', i: Math.min(m.rows.length, c.r + c.rs) - 1 };
    if (near(y, r.top, row) && c.r > 0) return { m, kind: 'row', i: c.r - 1 };
    return null;
  }

  // ---- 끌어서 크기 바꾸기 ----
  let drag = null; let guide = null;
  function showGuide(view, e) { // 지금 잡힌 줄을 따라가는 파란 선
    if (!guide) { guide = document.createElement('div'); guide.className = 'tguide'; document.body.appendChild(guide); }
    if (!e) { guide.hidden = true; view.dom.classList.remove('at-col', 'at-row'); return; }
    const t = domTable(view, e.m); if (!t) return; const r = t.getBoundingClientRect(); guide.hidden = false;
    view.dom.classList.toggle('at-col', e.kind === 'col'); view.dom.classList.toggle('at-row', e.kind === 'row');
    if (e.kind === 'col') { const s = scaleOf(t); const x = r.left + (e.ws || widthsOf(view, e.m)).slice(0, e.i + 1).reduce((a, b) => a + b, 0) * s; guide.style.cssText = `left:${x - 1}px;top:${r.top}px;width:2px;height:${r.height}px`; }
    else { const d = view.nodeDOM(e.m.rows[e.i].pos); const b = d.getBoundingClientRect().bottom; guide.style.cssText = `left:${r.left}px;top:${b - 1}px;width:${r.width}px;height:2px`; }
  }
  function begin(view, e, x, y) {
    const t = domTable(view, e.m);
    drag = Object.assign({ view, x, y, t, s: scaleOf(t), moved: false, room: roomOf(t) }, e);
    if (e.kind === 'col') { drag.ws0 = widthsOf(view, e.m); drag.ws = drag.ws0.slice(); } else { drag.h0 = rowHeight(view, e.m.rows[e.i]); drag.h = drag.h0; }
    document.documentElement.classList.add(e.kind === 'col' ? 'drag-col' : 'drag-row');
    showGuide(view, drag);
  }
  function move(x, y) {
    if (!drag) return; const g = drag;
    const d = (g.kind === 'col' ? x - g.x : y - g.y) / g.s;
    if (!g.moved && Math.abs(d) < 2) return; g.moved = true;
    if (g.kind === 'col') { // 끄는 동안은 화면만 바꾸고, 놓을 때 한 번에 적어요(되돌리기도 한 번)
      g.ws = shiftEdge(g.ws0, g.i, d, g.room); const cols = g.t.querySelectorAll('colgroup col');
      g.ws.forEach((w, i) => { if (cols[i]) cols[i].style.width = w + 'px'; });
      g.t.style.width = g.ws.reduce((a, b) => a + b, 0) + 'px'; g.t.style.minWidth = '';
    } else {
      g.h = clamp(g.h0 + d, MINH, MAXH); const row = g.m.rows[g.i];
      g.view.dispatch(g.view.state.tr.setMeta(KEY, { row: [row.pos, row.pos + row.node.nodeSize, g.h] }).setMeta('addToHistory', false));
    }
    showGuide(g.view, g);
  }
  function end(ok) {
    if (!drag) return; const g = drag; drag = null; const view = g.view;
    document.documentElement.classList.remove('drag-col', 'drag-row'); showGuide(view, null);
    if (view.isDestroyed) return;
    const tr = view.state.tr.setMeta(KEY, { row: null }); const still = view.state.doc.nodeAt(g.m.pos) === g.m.node; // 끄는 사이 글이 바뀌었으면 적지 않아요
    if (ok && g.moved && still) { if (g.kind === 'col') setWidths(tr, g.m, g.ws); else setHeight(tr, g.m.rows[g.i], g.h); }
    view.dispatch(tr);
    if (g.kind === 'col') fitCols(view);
  }
  window.addEventListener('mousemove', (e) => { if (!drag) return; if (!e.buttons) { end(true); return; } move(e.clientX, e.clientY); });
  window.addEventListener('mouseup', () => end(true));
  window.addEventListener('blur', () => end(false));
  window.addEventListener('touchmove', (e) => { if (drag && e.touches[0]) { e.preventDefault(); move(e.touches[0].clientX, e.touches[0].clientY); } }, { passive: false });
  window.addEventListener('touchend', () => end(true)); window.addEventListener('touchcancel', () => end(false));
  document.addEventListener('keydown', (e) => { if (drag && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(false); } }, true);

  // ---- 셀 고르기·명령 ----
  const pick = (ed, a, h) => { ed.commands.setCellSelection({ anchorCell: a, headCell: h == null ? a : h }); const d = ed.view.nodeDOM(h == null ? a : h); if (d && d.scrollIntoView) d.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  function next(m, cell, [dr, dc]) {
    const r = dr > 0 ? cell.r + cell.rs : cell.r + dr; const c = dc > 0 ? cell.c + cell.cs : cell.c + dc;
    return (m.grid[r] || [])[c] || null;
  }
  function toText(ed, atEnd) { const s = ed.state.selection; const n = s.$headCell.nodeAfter; const p = s.$headCell.pos; ed.commands.setTextSelection(atEnd ? p + n.nodeSize - 2 : p + 2); }
  function selectBox(ed, k) {
    const q = rectOf(ed.state); if (!q) return; const g = q.m.grid; const R = g.length - 1, C = q.m.cols - 1;
    const a = k === 'row' ? g[q.top][0] : k === 'col' ? g[0][q.left] : g[0][0]; const b = k === 'row' ? g[Math.min(R, q.bottom - 1)][C] : k === 'col' ? g[R][q.right - 1] : g[R][C];
    if (a && b) pick(ed, a.pos, b.pos);
  }
  function even(ed, kind) { // 고른 칸(한 칸만 골랐으면 표 전체)을 같은 크기로
    const q = rectOf(ed.state); if (!q) return; const one = q.got.length === 1; const tr = ed.state.tr;
    if (kind === 'w') { const a = one ? 0 : q.left, b = one ? q.m.cols : q.right; const ws = widthsOf(ed.view, q.m); const avg = ws.slice(a, b).reduce((x, y) => x + y, 0) / (b - a); setWidths(tr, q.m, ws.map((w, i) => (i >= a && i < b ? avg : w))); }
    else { const rows = q.m.rows.slice(one ? 0 : q.top, one ? undefined : q.bottom); const h = Math.max(...rows.map((r) => rowHeight(ed.view, r))); rows.forEach((r) => setHeight(tr, r, h)); }
    ed.view.dispatch(tr);
  }
  function nudge(ed, [dr, dc]) { // Ctrl+방향키: 고른 셀의 오른쪽 줄, 아래 줄을 조금씩
    const q = rectOf(ed.state); if (!q) return; const tr = ed.state.tr;
    if (dc) { const t = domTable(ed.view, q.m); setWidths(tr, q.m, shiftEdge(widthsOf(ed.view, q.m), q.right - 1, dc * STEP, roomOf(t))); }
    else q.m.rows.slice(q.top, q.bottom).forEach((r) => setHeight(tr, r, rowHeight(ed.view, r) + dr * STEP));
    ed.view.dispatch(tr);
  }
  const canSplit = (q) => !!q && q.got.length === 1 && (q.got[0].cs > 1 || q.got[0].rs > 1);
  const DO = {
    merge: (ed) => ed.commands.mergeCells(), split: (ed) => ed.commands.splitCell(),
    rowAdd: (ed) => ed.commands.addRowAfter(), colAdd: (ed) => ed.commands.addColumnAfter(), rowDel: (ed) => ed.commands.deleteRow(), colDel: (ed) => ed.commands.deleteColumn(),
    evenW: (ed) => even(ed, 'w'), evenH: (ed) => even(ed, 'h'), row: (ed) => selectBox(ed, 'row'), col: (ed) => selectBox(ed, 'col'), all: (ed) => selectBox(ed, 'all'),
  };

  function onKey(ed, grow, e) {
    const st = ed.state; const sel = st.selection; const cells = isCells(sel);
    if (e.key === 'F5' && !e.ctrlKey && !e.shiftKey) { // F5: 이 셀 → 넓히기 → 표 전체
      const m = tableOf(st); if (!m) return false;
      if (!cells) { grow.on = false; pick(ed, cellIn(sel.$from)); } else if (!grow.on && sel.ranges.length === 1) { grow.on = true; paintBars(); } else selectBox(ed, 'all');
      return true;
    }
    if (!cells) return false;
    const dir = ARROW[e.key];
    if (dir && !e.altKey) {
      if (e.ctrlKey || e.metaKey) { nudge(ed, dir); return true; }
      const m = tableOf(st); const n = next(m, cellAt(m, sel.$headCell.pos), dir);
      if (n) { if (e.shiftKey || grow.on) pick(ed, sel.$anchorCell.pos, n.pos); else pick(ed, n.pos); }
      return true;
    }
    if (e.key === 'Escape' || e.key === 'Enter') { toText(ed, true); return true; }
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (/^m$/i.test(e.key) && sel.ranges.length > 1) { DO.merge(ed); return true; }
    if (/^s$/i.test(e.key) && canSplit(rectOf(st))) { DO.split(ed); return true; }
    // 셀을 고른 채 글자를 치면 지우지 않고 그 셀 끝에 이어 써요(한글 조합 중에도)
    if (e.key.length === 1 || e.key === 'Process' || e.keyCode === 229) { toText(ed, true); return false; }
    return false;
  }

  // ---- 고른 셀 위에 뜨는 도구 띠 ----
  const bars = new Set();
  function paintBars() { bars.forEach((b) => b.paint()); }
  function makeBar(ed, grow) {
    const el = document.createElement('div'); el.className = 'tbar2'; el.hidden = true; el.setAttribute('role', 'toolbar'); el.setAttribute('aria-label', '표 도구'); document.body.appendChild(el);
    const B = (k, t, tip) => `<button type="button" data-do="${k}"${tip ? ` title="${tip}"` : ''}>${t}</button>`;
    let down = false; let raf = 0; let html = '';
    const paint = () => {
      raf = 0; if (ed.isDestroyed) return;
      const q = !down && !drag && isCells(ed.state.selection) && ed.view.hasFocus() && ed.view.dom.isConnected ? rectOf(ed.state) : null;
      if (!q) { el.hidden = true; return; }
      const h = `<b>${q.bottom - q.top}행 ${q.right - q.left}열${grow.on ? ' · 넓히기' : ''}</b>${q.got.length > 1 ? B('merge', '합치기', '단축키 M') : ''}${canSplit(q) ? B('split', '나누기', '단축키 S') : ''}<i></i>${B('rowAdd', '행 추가', '아래에 한 행')}${B('colAdd', '열 추가', '오른쪽에 한 열')}${B('rowDel', '행 삭제')}${B('colDel', '열 삭제')}<i></i>${B('evenW', '너비 같게')}${B('evenH', '높이 같게')}<i></i>${B('row', '행 전체')}${B('col', '열 전체')}${B('all', '표 전체', 'F5를 세 번 눌러도 돼요')}`;
      if (h !== html) { html = h; el.innerHTML = h; }
      const rs = q.got.map((c) => ed.view.nodeDOM(c.pos)).filter((d) => d && d.getBoundingClientRect).map((d) => d.getBoundingClientRect());
      const top = Math.min(...rs.map((r) => r.top)), bot = Math.max(...rs.map((r) => r.bottom)), left = Math.min(...rs.map((r) => r.left));
      const box = (ed.view.dom.closest('.dcenter,.bd') || document.body).getBoundingClientRect(); const lo = Math.max(0, box.top), hi = Math.min(window.innerHeight, box.bottom);
      if (bot < lo || top > hi) { el.hidden = true; return; }
      el.hidden = false; const H = el.offsetHeight; let y = top - H - 8; if (y < lo + 4) y = bot + 8; if (y + H > hi - 4) y = clamp(top + 8, lo + 4, hi - H - 4);
      el.style.top = y + 'px'; el.style.left = clamp(left, 8, Math.max(8, window.innerWidth - el.offsetWidth - 8)) + 'px';
    };
    const soon = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const onDown = (e) => { if (!el.contains(e.target)) { down = true; soon(); } }; const onUp = () => { down = false; soon(); };
    el.addEventListener('mousedown', (e) => e.preventDefault());
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b) return; DO[b.dataset.do](ed); ed.view.focus(); soon(); });
    document.addEventListener('pointerdown', onDown, true); window.addEventListener('pointerup', onUp, true); window.addEventListener('pointercancel', onUp, true); window.addEventListener('scroll', soon, true); window.addEventListener('resize', soon);
    const me = { paint: soon }; bars.add(me);
    return { update(view, before) { if (!drag && before.doc !== view.state.doc) fitCols(view); soon(); }, destroy() { bars.delete(me); cancelAnimationFrame(raf); el.remove(); document.removeEventListener('pointerdown', onDown, true); window.removeEventListener('pointerup', onUp, true); window.removeEventListener('pointercancel', onUp, true); window.removeEventListener('scroll', soon, true); window.removeEventListener('resize', soon); if (guide) guide.hidden = true; } };
  }

  const Ext = T.Extension.create({
    name: 'jcs2table', priority: 1000,
    addGlobalAttributes() {
      return [{ types: ['tableRow'], attributes: { height: { default: null, parseHTML: (el) => { const h = parseFloat(el.style.height); return h > 0 && /px$/.test(el.style.height) ? Math.round(h) : null; }, renderHTML: (a) => (a.height ? { style: `height: ${a.height}px` } : {}) } } }];
    },
    addProseMirrorPlugins() {
      const ed = this.editor; const grow = { on: false };
      return [new T.Plugin({
        key: KEY,
        state: { init: () => null, apply: (tr, v) => { const m = tr.getMeta(KEY); return m ? m.row : tr.docChanged ? null : v; } },
        view: () => makeBar(ed, grow),
        props: {
          decorations(state) { const r = KEY.getState(state); return r ? T.DecorationSet.create(state.doc, [T.Decoration.node(r[0], r[1], { style: `height:${r[2]}px` })]) : null; },
          handleKeyDown: (view, e) => onKey(ed, grow, e),
          handleDOMEvents: {
            mousemove(view, e) { if (!drag) showGuide(view, e.buttons ? null : edgeAt(view, e.clientX, e.clientY, 5)); return false; },
            mouseleave(view) { if (!drag) showGuide(view, null); return false; },
            beforeinput(view, e) { // 자판 신호 없이 글자가 들어올 때(휴대폰 자판, 붙여 넣는 입력기)도 고른 셀을 지우지 않기
              if (!isCells(view.state.selection) || !/^insert(Text|CompositionText)$/.test(e.inputType)) return false;
              toText(ed, true); if (e.inputType === 'insertText' && e.data && e.cancelable) { e.preventDefault(); view.dispatch(view.state.tr.insertText(e.data)); return true; }
              return false;
            },
            blur() { paintBars(); return false; }, focus() { paintBars(); return false; },
            mousedown(view, e) {
              grow.on = false; if (e.button !== 0) return false;
              const g = !e.shiftKey && edgeAt(view, e.clientX, e.clientY, 5);
              if (g) { e.preventDefault(); begin(view, g, e.clientX, e.clientY); return true; }
              if ((e.ctrlKey || e.metaKey) && !e.target.closest('a[href]')) { // Ctrl+클릭: 이 셀 고르기
                const td = e.target.closest('td,th'); if (!td || td.closest('.pgap')) return false;
                e.preventDefault(); view.focus(); pick(ed, view.posAtDOM(td, 0) - 1); return true;
              }
              return false;
            },
            touchstart(view, e) { // 손가락·펜: 커서가 있는 표의 테두리를 끌 때만
              if (e.touches.length !== 1 || !tableOf(view.state)) return false;
              const t = e.touches[0]; const g = edgeAt(view, t.clientX, t.clientY, 10); if (!g || g.m.pos !== tableOf(view.state).pos) return false;
              e.preventDefault(); begin(view, g, t.clientX, t.clientY); return true;
            },
          },
        },
      })];
    },
  });
  window.TableTools = { Ext, inTable: (ed) => !!tableOf(ed.state) };
})();
