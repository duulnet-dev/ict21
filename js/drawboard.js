/* 그리기(시안 ④): 문서 속 그림판. 펜·마우스로 그리고, 도형·층·고르기·지우개.
   그림은 SVG 그림으로 글 속에 들어가고, 고칠 수 있게 원래 자료(JSON)를 SVG 안에 함께 담아 둡니다. */
(function () {
  const { $, $$, esc } = UI;
  const COLORS = ['#23263A', '#6A5CFF', '#4FA8FF', '#22C39A', '#FFC233', '#FF8A65', '#FF5D7A', '#B36BFF', '#FFFFFF'];
  const WIDTHS = [[3, 1.5], [6, 3], [10, 5], [14, 8]]; // [점 크기, 실제 굵기]
  const LS = 'jcs2-draw';
  const opt = Object.assign({ tool: 'pen', color: '#6A5CFF', w: 3, op: 100, pressure: true, press: 1, speed: true, smooth: 55, shapes: true, erase: 'whole', palm: true }, JSON.parse(localStorage.getItem(LS) || '{}'));
  const saveOpt = () => localStorage.setItem(LS, JSON.stringify(opt));

  let ed = null; let host = null; // 편집기, 문서창
  let doc = null; // { w, h, layers:[{id,name,hidden,locked,items}], active }
  let board = null; let svg = null; let nodePos = -1; let origSrc = '';
  let sel = []; // 고른 것 [{li, ii}]
  let undo = []; let redo = [];
  let commitT = 0;
  const uid = () => Math.random().toString(36).slice(2, 9);
  const r1 = (n) => Math.round(n * 10) / 10;

  /* ---------- 자료 ⇄ SVG ---------- */
  function newDoc(w) { return { w, h: 430, layers: [{ id: uid(), name: '그림 1', hidden: false, locked: false, items: [] }], active: 0 }; }
  function toB64(s) { return btoa(unescape(encodeURIComponent(s))); }
  function fromB64(s) { return decodeURIComponent(escape(atob(s))); }
  function parseSrc(src) {
    try {
      const m = /^data:image\/svg\+xml;base64,(.+)$/.exec(src || ''); if (!m) return null;
      const s = fromB64(m[1]); const d = /data-jcs2="([^"]+)"/.exec(s); if (!d) return null;
      return JSON.parse(fromB64(d[1]));
    } catch (e) { return null; }
  }
  function isDrawing(src) { return !!parseSrc(src); }
  function smoothPath(pts) {
    if (!pts.length) return '';
    if (pts.length < 3) return `M${r1(pts[0][0])} ${r1(pts[0][1])}` + pts.slice(1).map((p) => `L${r1(p[0])} ${r1(p[1])}`).join('') + (pts.length === 1 ? 'l.01 0' : '');
    let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
    for (let i = 1; i < pts.length - 1; i++) { const a = pts[i]; const b = pts[i + 1]; d += `Q${r1(a[0])} ${r1(a[1])} ${r1((a[0] + b[0]) / 2)} ${r1((a[1] + b[1]) / 2)}`; }
    const l = pts[pts.length - 1]; return d + `L${r1(l[0])} ${r1(l[1])}`;
  }
  // 굵기 변화 세기: [가장 가늘 때, 가장 굵을 때] 배수. 보통 힘(0.5)이면 고른 두께 그대로
  const PRESS = [[0.7, 1.35], [0.4, 1.75], [0.2, 2.2]];
  function widthsOf(pts, w, k) {
    const [lo, hi] = PRESS[k] || PRESS[1]; const dist = [0];
    for (let i = 1; i < pts.length; i++) dist.push(dist[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = dist[dist.length - 1]; const tl = Math.min(w * 3.5, len * 0.3); // 붓처럼 시작과 끝이 가늘어지는 길이
    if (len < w * 0.8) return null; // 점은 동그랗게
    const ease = (d) => (tl <= 0 ? 1 : 0.3 + 0.7 * Math.sin(Math.min(1, d / tl) * Math.PI / 2));
    return pts.map((p, i) => { const v = p[2] == null ? 0.5 : p[2]; return w * (v < 0.5 ? lo + (1 - lo) * v * 2 : 1 + (hi - 1) * (v - 0.5) * 2) * Math.min(ease(dist[i]), ease(len - dist[i])); });
  }
  function outlinePath(pts, w, k) { // 누르는 힘에 따라 굵기가 바뀌는 선 (k가 없으면 예전 그림: 예전 모양 그대로)
    if (pts.length < 2) return null;
    const ws = k == null ? null : widthsOf(pts, w, k); if (k != null && !ws) return null;
    const L = []; const R = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)]; const b = pts[Math.min(pts.length - 1, i + 1)];
      let nx = -(b[1] - a[1]); let ny = b[0] - a[0]; const n = Math.hypot(nx, ny) || 1; nx /= n; ny /= n;
      const hw = ws ? Math.max(0.3, ws[i] / 2) : Math.max(0.4, (w * (0.35 + (pts[i][2] == null ? 0.5 : pts[i][2]) * 1.3)) / 2);
      L.push([pts[i][0] + nx * hw, pts[i][1] + ny * hw]); R.push([pts[i][0] - nx * hw, pts[i][1] - ny * hw]);
    }
    return smoothPath(L) + smoothPath(R.reverse()).replace(/^M/, 'L') + 'Z';
  }
  const TOOLSTYLE = { pen: { k: 1, o: 1 }, pencil: { k: 0.7, o: 0.85 }, brush: { k: 2.2, o: 0.95 }, hl: { k: 4, o: 0.35 } };
  function itemSvg(it) {
    const op = (it.o == null ? 1 : it.o / 100);
    if (it.t === 'path') {
      const ts = TOOLSTYLE[it.tool] || TOOLSTYLE.pen; const w = it.w * ts.k; const o = r1(op * ts.o * 100) / 100;
      if (it.pr && it.tool !== 'hl') { const d = outlinePath(it.pts, w, it.k); if (d) return `<path d="${d}" fill="${it.c}" stroke="none" opacity="${o}"/>`; }
      return `<path d="${smoothPath(it.pts)}" fill="none" stroke="${it.c}" stroke-width="${r1(w)}" stroke-linecap="${it.tool === 'hl' ? 'square' : 'round'}" stroke-linejoin="round" opacity="${o}"${it.tool === 'hl' ? ' style="mix-blend-mode:multiply"' : ''}/>`;
    }
    const st = `fill="${it.fill || 'none'}" stroke="${it.c}" stroke-width="${r1(it.w)}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"`;
    const x = Math.min(it.x1, it.x2); const y = Math.min(it.y1, it.y2); const w = Math.abs(it.x2 - it.x1); const h = Math.abs(it.y2 - it.y1);
    if (it.t === 'rect') return `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${it.r ? Math.min(14, w / 4, h / 4) : 0}" ${st}/>`;
    if (it.t === 'ellipse') return `<ellipse cx="${r1(x + w / 2)}" cy="${r1(y + h / 2)}" rx="${r1(w / 2)}" ry="${r1(h / 2)}" ${st}/>`;
    if (it.t === 'tri') return `<path d="M${r1(x + w / 2)} ${r1(y)}L${r1(x + w)} ${r1(y + h)}L${r1(x)} ${r1(y + h)}Z" ${st}/>`;
    if (it.t === 'line') return `<path d="M${r1(it.x1)} ${r1(it.y1)}L${r1(it.x2)} ${r1(it.y2)}" ${st}/>`;
    if (it.t === 'arrow') {
      const a = Math.atan2(it.y2 - it.y1, it.x2 - it.x1); const s = 8 + it.w * 2;
      const p1 = [it.x2 - s * Math.cos(a - 0.45), it.y2 - s * Math.sin(a - 0.45)]; const p2 = [it.x2 - s * Math.cos(a + 0.45), it.y2 - s * Math.sin(a + 0.45)];
      return `<path d="M${r1(it.x1)} ${r1(it.y1)}L${r1(it.x2)} ${r1(it.y2)}M${r1(p1[0])} ${r1(p1[1])}L${r1(it.x2)} ${r1(it.y2)}L${r1(p2[0])} ${r1(p2[1])}" ${st}/>`;
    }
    if (it.t === 'curve') {
      const cx = it.cx == null ? (it.x1 + it.x2) / 2 - (it.y2 - it.y1) / 3 : it.cx; const cy = it.cy == null ? (it.y1 + it.y2) / 2 + (it.x2 - it.x1) / 3 : it.cy;
      return `<path d="M${r1(it.x1)} ${r1(it.y1)}Q${r1(cx)} ${r1(cy)} ${r1(it.x2)} ${r1(it.y2)}" ${st}/>`;
    }
    return '';
  }
  function layersSvg(d) { return d.layers.map((l) => (l.hidden ? '' : `<g>${l.items.map(itemSvg).join('')}</g>`)).join(''); }
  function exportSrc(d) {
    const s = `<svg xmlns="http://www.w3.org/2000/svg" width="${d.w}" height="${d.h}" viewBox="0 0 ${d.w} ${d.h}" data-jcs2="${toB64(JSON.stringify(d))}">${layersSvg(d)}</svg>`;
    return 'data:image/svg+xml;base64,' + toB64(s);
  }

  /* ---------- 상자·맞히기 ---------- */
  function bbox(it) {
    if (it.t === 'path') { let x0 = 1e9; let y0 = 1e9; let x1 = -1e9; let y1 = -1e9; it.pts.forEach((p) => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }); const m = it.w * (TOOLSTYLE[it.tool] || TOOLSTYLE.pen).k / 2; return { x0: x0 - m, y0: y0 - m, x1: x1 + m, y1: y1 + m }; }
    const xs = [it.x1, it.x2]; const ys = [it.y1, it.y2]; if (it.t === 'curve' && it.cx != null) { xs.push(it.cx); ys.push(it.cy); }
    return { x0: Math.min(...xs) - it.w / 2, y0: Math.min(...ys) - it.w / 2, x1: Math.max(...xs) + it.w / 2, y1: Math.max(...ys) + it.w / 2 };
  }
  function selBox() {
    if (!sel.length) return null; let b = null;
    sel.forEach((s) => { const k = bbox(doc.layers[s.li].items[s.ii]); b = b ? { x0: Math.min(b.x0, k.x0), y0: Math.min(b.y0, k.y0), x1: Math.max(b.x1, k.x1), y1: Math.max(b.y1, k.y1) } : k; });
    return b;
  }
  function segDist(p, a, b) { const dx = b[0] - a[0]; const dy = b[1] - a[1]; const l = dx * dx + dy * dy; let t = l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
  function hit(it, p, tol) {
    const b = bbox(it); if (p[0] < b.x0 - tol || p[0] > b.x1 + tol || p[1] < b.y0 - tol || p[1] > b.y1 + tol) return false;
    if (it.t === 'path') { for (let i = 0; i < it.pts.length; i++) if (segDist(p, it.pts[i], it.pts[Math.min(i + 1, it.pts.length - 1)]) < tol + it.w) return true; return false; }
    if (it.t === 'line' || it.t === 'arrow') return segDist(p, [it.x1, it.y1], [it.x2, it.y2]) < tol + it.w;
    return true;
  }
  function hitTop(p, tol) {
    for (let li = doc.layers.length - 1; li >= 0; li--) { const l = doc.layers[li]; if (l.hidden || l.locked) continue; for (let ii = l.items.length - 1; ii >= 0; ii--) if (hit(l.items[ii], p, tol)) return { li, ii }; }
    return null;
  }
  function inPoly(pt, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i]; const b = poly[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; }

  /* ---------- 도형 인식 ---------- */
  function recognize(it) {
    const p = it.pts; if (p.length < 6) return it;
    let len = 0; for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    const se = Math.hypot(p[p.length - 1][0] - p[0][0], p[p.length - 1][1] - p[0][1]);
    const base = { c: it.c, w: it.w, o: it.o, rec: 1 };
    const bend = Math.max(...p.map((q) => segDist(q, p[0], p[p.length - 1])));
    if (len > 30 && se / len > 0.94 && bend < Math.max(4, len * 0.03)) return Object.assign(base, { t: 'line', x1: p[0][0], y1: p[0][1], x2: p[p.length - 1][0], y2: p[p.length - 1][1] });
    const b = bbox(Object.assign({}, it, { w: 0 })); const bw = b.x1 - b.x0; const bh = b.y1 - b.y0;
    if (bw < 24 || bh < 24 || se > 0.22 * Math.hypot(bw, bh)) return it;
    const cx = (b.x0 + b.x1) / 2; const cy = (b.y0 + b.y1) / 2;
    let eErr = 0; let rErr = 0;
    p.forEach((q) => { eErr += Math.abs(Math.hypot((q[0] - cx) / (bw / 2), (q[1] - cy) / (bh / 2)) - 1); rErr += Math.min(Math.abs(q[0] - b.x0), Math.abs(q[0] - b.x1), Math.abs(q[1] - b.y0), Math.abs(q[1] - b.y1)) / Math.min(bw, bh); });
    eErr /= p.length; rErr /= p.length;
    if (rErr < 0.07 && rErr < eErr * 0.8) return Object.assign(base, { t: 'rect', x1: b.x0, y1: b.y0, x2: b.x1, y2: b.y1 });
    if (eErr < 0.16) return Object.assign(base, { t: 'ellipse', x1: b.x0, y1: b.y0, x2: b.x1, y2: b.y1 });
    return it;
  }
  function smoothPts(pts) {
    const k = Math.round(opt.smooth / 18); if (k < 1 || pts.length < 4) return pts;
    return pts.map((p, i) => { if (i === 0 || i === pts.length - 1) return p; let sx = 0; let sy = 0; let n = 0; for (let j = Math.max(0, i - k); j <= Math.min(pts.length - 1, i + k); j++) { sx += pts[j][0]; sy += pts[j][1]; n++; } return [sx / n, sy / n, p[2]]; });
  }

  /* ---------- 되돌리기 ---------- */
  const snap = () => JSON.stringify({ layers: doc.layers, h: doc.h, active: doc.active });
  function push() { undo.push(snap()); if (undo.length > 80) undo.shift(); redo = []; }
  function restore(s) { const o = JSON.parse(s); doc.layers = o.layers; doc.h = o.h; doc.active = Math.min(o.active, o.layers.length - 1); sel = []; }
  function doUndo() { if (!undo.length) return; redo.push(snap()); restore(undo.pop()); changed(); }
  function doRedo() { if (!redo.length) return; undo.push(snap()); restore(redo.pop()); changed(); }

  /* ---------- 그리기 화면 ---------- */
  function paint(preview) {
    if (!svg) return;
    svg.setAttribute('viewBox', `0 0 ${doc.w} ${doc.h}`); board.style.height = doc.h + 'px';
    let extra = preview ? itemSvg(preview) : '';
    const b = selBox();
    if (b) {
      extra += `<rect x="${b.x0 - 4}" y="${b.y0 - 4}" width="${b.x1 - b.x0 + 8}" height="${b.y1 - b.y0 + 8}" fill="none" stroke="#6A5CFF" stroke-width="1.5"/>`;
      [[b.x0 - 4, b.y0 - 4, 'nw'], [b.x1 + 4, b.y0 - 4, 'ne'], [b.x0 - 4, b.y1 + 4, 'sw'], [b.x1 + 4, b.y1 + 4, 'se']].forEach(([x, y, k]) => { extra += `<rect data-h="${k}" x="${x - 5}" y="${y - 5}" width="10" height="10" rx="2" fill="#fff" stroke="#6A5CFF" stroke-width="2" style="cursor:${k === 'nw' || k === 'se' ? 'nwse' : 'nesw'}-resize"/>`; });
    }
    if (lasso) extra += `<path d="${smoothPath(lasso)}" fill="rgba(106,92,255,.06)" stroke="#6A5CFF" stroke-width="1.2" stroke-dasharray="4 4"/>`;
    svg.innerHTML = layersSvg(doc) + extra;
    selBar(b);
  }
  function selBar(b) {
    let bar = $('.dsel', board);
    if (!b) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.className = 'dsel'; board.appendChild(bar); }
    const first = doc.layers[sel[0].li].items[sel[0].ii];
    const hasRect = sel.some((s) => doc.layers[s.li].items[s.ii].t === 'rect');
    bar.innerHTML = `<button type="button" data-s="color" title="지금 고른 색으로"><i style="background:${first.c}"></i></button><button type="button" data-s="w">두께 ${first.w}</button>${hasRect ? '<span>|</span><button type="button" data-s="round">모서리 둥글게</button>' : ''}<span>|</span><button type="button" data-s="front">앞으로</button><span>|</span><button type="button" data-s="dup">복제</button><span>|</span><button type="button" data-s="del" aria-label="지우기">🗑</button>`;
    bar.style.left = Math.max(0, Math.min(doc.w - 340, b.x0)) + 'px';
    bar.style.top = (b.y0 > 46 ? b.y0 - 44 : b.y1 + 10) + 'px';
  }
  function selAction(k) {
    if (!sel.length) return; push();
    const items = () => sel.map((s) => doc.layers[s.li].items[s.ii]);
    if (k === 'color') items().forEach((it) => { it.c = opt.color; });
    if (k === 'w') { const ws = WIDTHS.map((x) => x[1]); items().forEach((it) => { const i = ws.indexOf(it.w); it.w = ws[(i + 1) % ws.length]; }); }
    if (k === 'round') items().forEach((it) => { if (it.t === 'rect') it.r = !it.r; });
    if (k === 'front') {
      const byL = {}; sel.forEach((s) => { (byL[s.li] = byL[s.li] || []).push(s.ii); });
      sel = []; Object.keys(byL).forEach((li) => { const L = doc.layers[li]; const idx = byL[li].sort((a, b) => b - a); const moved = idx.map((i) => L.items.splice(i, 1)[0]).reverse(); moved.forEach((m) => { L.items.push(m); sel.push({ li: +li, ii: L.items.length - 1 }); }); });
    }
    if (k === 'dup') { const L = doc.layers[doc.active]; const copies = items().map((it) => moveItem(JSON.parse(JSON.stringify(it)), 16, 16)); sel = copies.map((c) => { L.items.push(c); return { li: doc.active, ii: L.items.length - 1 }; }); }
    if (k === 'del') delSel();
    changed();
  }
  function delSel() { const by = sel.slice().sort((a, b) => (b.li - a.li) || (b.ii - a.ii)); by.forEach((s) => doc.layers[s.li].items.splice(s.ii, 1)); sel = []; }
  function moveItem(it, dx, dy) {
    if (it.t === 'path') it.pts = it.pts.map((p) => [p[0] + dx, p[1] + dy, p[2]]);
    else { it.x1 += dx; it.x2 += dx; it.y1 += dy; it.y2 += dy; if (it.cx != null) { it.cx += dx; it.cy += dy; } }
    return it;
  }
  function scaleItem(it, ox, oy, sx, sy) {
    const f = (x, y) => [ox + (x - ox) * sx, oy + (y - oy) * sy];
    if (it.t === 'path') { it.pts = it.pts.map((p) => { const q = f(p[0], p[1]); return [q[0], q[1], p[2]]; }); return it; }
    [[it.x1, it.y1], [it.x2, it.y2]] = [f(it.x1, it.y1), f(it.x2, it.y2)]; if (it.cx != null) [it.cx, it.cy] = f(it.cx, it.cy);
    return it;
  }

  /* ---------- 포인터 ---------- */
  let cur = null; let lasso = null; let drag = null;
  function pt(e) { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) * (doc.w / r.width), (e.clientY - r.top) * (doc.h / r.height), e.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5]; }
  // 점 하나 더하기: 너무 촘촘한 점은 건너뛰고, 힘은 부드럽게 이어요. 마우스·손가락은 빠르면 가늘고 느리면 굵게
  function addPoint(it, p, e) {
    const l = it.pts[it.pts.length - 1]; const d = Math.hypot(p[0] - l[0], p[1] - l[1]);
    if (d < 1.2) { if (it.sp == null && p[2] > l[2]) l[2] += (p[2] - l[2]) * 0.3; return; }
    let v = p[2];
    if (it.sp != null) { const dt = Math.max(1, e.timeStamp - it.sp); it.sp = e.timeStamp; v = Math.max(0.12, Math.min(0.85, 0.8 - (d / dt) * 0.32)); }
    const mix = it.sp != null ? 0.18 : 0.4; p[2] = Math.round((l[2] + (v - l[2]) * mix) * 1000) / 1000; it.pts.push(p);
  }
  function eraseAt(p) {
    const tol = 4 + opt.w * 2; let any = false;
    doc.layers.forEach((l) => {
      if (l.hidden || l.locked) return;
      const out = [];
      l.items.forEach((it) => {
        if (!hit(it, p, tol)) { out.push(it); return; }
        any = true;
        if (opt.erase === 'part' && it.t === 'path') { // 문지른 만큼만 지우기
          let run = []; it.pts.forEach((q) => { if (Math.hypot(q[0] - p[0], q[1] - p[1]) < tol + it.w) { if (run.length > 1) out.push(Object.assign({}, it, { pts: run })); run = []; } else run.push(q); });
          if (run.length > 1) out.push(Object.assign({}, it, { pts: run }));
        }
      });
      l.items = out;
    });
    return any;
  }
  function down(e) {
    if (e.button > 0) return;
    if (opt.palm && e.pointerType === 'touch') return; // 손바닥·손가락은 무시 (화면 넘기기만)
    const L = doc.layers[doc.active];
    const p = pt(e); svg.setPointerCapture(e.pointerId); e.preventDefault();
    const h = e.target.getAttribute && e.target.getAttribute('data-h');
    if (opt.tool === 'select' || opt.tool === 'lasso') {
      const b = selBox();
      if (h && b) { drag = { kind: 'scale', h, b, start: p, orig: sel.map((s) => JSON.parse(JSON.stringify(doc.layers[s.li].items[s.ii]))) }; return; }
      if (b && p[0] >= b.x0 - 4 && p[0] <= b.x1 + 4 && p[1] >= b.y0 - 4 && p[1] <= b.y1 + 4) { drag = { kind: 'move', start: p, last: p }; return; }
      if (opt.tool === 'lasso') { sel = []; lasso = [p]; paint(); return; }
      const t = hitTop(p, 6); sel = t ? [t] : []; if (t) { drag = { kind: 'move', start: p, last: p }; }
      paint(); return;
    }
    if (L.hidden || L.locked) { UI.toast('이 층은 ' + (L.locked ? '잠겨' : '숨겨져') + ' 있어요. 다른 층을 고르거나 풀어 주세요.'); return; }
    sel = [];
    if (opt.tool === 'eraser') { push(); cur = { erase: true }; if (eraseAt(p)) paint(); return; }
    const base = { c: opt.color, w: opt.w, o: opt.op };
    if (['pen', 'pencil', 'brush', 'hl'].includes(opt.tool)) {
      const pen = e.pointerType === 'pen'; const vary = opt.tool !== 'hl' && (pen ? opt.pressure : opt.speed);
      cur = Object.assign(base, { t: 'path', tool: opt.tool, pr: vary, pts: [p] }); if (vary) cur.k = opt.press; if (vary && !pen) cur.sp = e.timeStamp;
    }
    else cur = Object.assign(base, { t: opt.tool, x1: p[0], y1: p[1], x2: p[0], y2: p[1] });
    paint(cur);
  }
  function move(e) {
    if (!svg) return;
    const p = pt(e);
    if (drag) {
      if (!drag.pushed) { if (Math.hypot(p[0] - drag.start[0], p[1] - drag.start[1]) < 2) return; drag.pushed = true; push(); }
      if (drag.kind === 'move') { const dx = p[0] - drag.last[0]; const dy = p[1] - drag.last[1]; drag.last = p; sel.forEach((s) => moveItem(doc.layers[s.li].items[s.ii], dx, dy)); paint(); }
      else {
        const b = drag.b; const ox = drag.h.includes('w') ? b.x1 : b.x0; const oy = drag.h.includes('n') ? b.y1 : b.y0;
        const sx = Math.max(0.05, Math.abs(p[0] - ox) / Math.max(1, b.x1 - b.x0)); const sy = Math.max(0.05, Math.abs(p[1] - oy) / Math.max(1, b.y1 - b.y0));
        const k = e.shiftKey ? null : Math.max(sx, sy);
        sel.forEach((s, i) => { doc.layers[s.li].items[s.ii] = scaleItem(JSON.parse(JSON.stringify(drag.orig[i])), ox, oy, k || sx, k || sy); });
        paint();
      }
      return;
    }
    if (lasso) { lasso.push(p); paint(); return; }
    if (!cur) return;
    if (cur.erase) { if (eraseAt(p)) paint(); return; }
    if (cur.t === 'path') { const co = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (co.length ? co : [e]).forEach((ev) => addPoint(cur, pt(ev), ev)); }
    else {
      cur.x2 = p[0]; cur.y2 = p[1];
      if (e.shiftKey && ['rect', 'ellipse', 'tri'].includes(cur.t)) { const s = Math.max(Math.abs(cur.x2 - cur.x1), Math.abs(cur.y2 - cur.y1)); cur.x2 = cur.x1 + Math.sign(cur.x2 - cur.x1 || 1) * s; cur.y2 = cur.y1 + Math.sign(cur.y2 - cur.y1 || 1) * s; }
    }
    paint(cur);
  }
  function up() {
    if (drag) { const moved = drag.pushed; drag = null; if (moved) changed(); else paint(); return; }
    if (lasso) {
      const poly = lasso; lasso = null; sel = [];
      if (poly.length > 2) doc.layers.forEach((l, li) => { if (l.hidden || l.locked) return; l.items.forEach((it, ii) => { const b = bbox(it); if (inPoly([(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], poly)) sel.push({ li, ii }); }); });
      paint(); return;
    }
    if (!cur) return;
    if (cur.erase) { cur = null; changed(); return; }
    let it = cur; cur = null;
    if (it.t === 'path') { delete it.sp; it.pts = smoothPts(it.pts); if (opt.shapes && it.tool !== 'hl') it = recognize(it); }
    else if (Math.hypot(it.x2 - it.x1, it.y2 - it.y1) < 3) { paint(); return; }
    push(); doc.layers[doc.active].items.push(it);
    changed();
  }

  /* ---------- 층 패널 · 펜 설정 패널 ---------- */
  function boxIn(sel, cls) { const p = $(sel); if (!p) return null; let b = $('.' + cls, p); if (!b) { b = document.createElement('div'); b.className = cls; p.appendChild(b); } return b; }
  const layBox = () => boxIn('#dLeft', 'dlay'); const penBox = () => boxIn('#dRight', 'dpen');
  function layersPanel() {
    const box = layBox(); if (!box) return;
    const icon = (l) => { const ts = l.items.map((i) => (i.t === 'path' ? i.tool : i.t)); if (!ts.length) return '◌'; if (ts.every((t) => t === 'hl')) return '🖍'; if (ts.every((t) => t === 'arrow' || t === 'line')) return '↗'; if (ts.every((t) => ['rect', 'ellipse', 'tri'].includes(t))) return '▭'; return '✍'; };
    box.innerHTML = `<div class="h">층(레이어)</div><div class="lyl">${doc.layers.map((l, i) => ({ l, i })).reverse().map(({ l, i }) => `<div class="ly${i === doc.active ? ' on' : ''}" draggable="true" data-ly="${i}"><span>${icon(l)}</span><span class="nm" title="두 번 눌러 이름 바꾸기">${esc(l.name)}</span><button type="button" data-lk="${i}" aria-label="${l.locked ? '잠금 풀기' : '잠그기'}" class="${l.locked ? 'on' : ''}">${l.locked ? '🔒' : '🔓'}</button><button type="button" data-eye="${i}" aria-label="${l.hidden ? '보이기' : '숨기기'}" class="${l.hidden ? '' : 'on'}">${l.hidden ? '◡' : '👁'}</button></div>`).join('')}
      <div class="ly fixed"><span>¶</span><span class="nm">본문 글</span><span style="font-size:12px">🔒 👁</span></div></div>
      <div class="lyb"><button type="button" class="pill" id="lyAdd">＋ 층 추가</button><button type="button" class="pill" id="lyDel">층 지우기</button></div>
      <div class="lyn">층을 끌어서 순서를 바꿔요. 본문 글은 잠겨 있어 그리다가 글이 밀리지 않아요.</div>`;
    $$('[data-ly]', box).forEach((row) => {
      row.onclick = (e) => { if (e.target.closest('button')) return; doc.active = +row.dataset.ly; sel = []; layersPanel(); paint(); };
      $('.nm', row).ondblclick = async () => { const i = +row.dataset.ly; const n = await UI.ask('층 이름', doc.layers[i].name); if (n) { doc.layers[i].name = n.trim(); changed(); } };
      row.ondragstart = (e) => { e.dataTransfer.setData('text/plain', row.dataset.ly); };
      row.ondragover = (e) => e.preventDefault();
      row.ondrop = (e) => { e.preventDefault(); const from = +e.dataTransfer.getData('text/plain'); const to = +row.dataset.ly; if (from === to) return; push(); const act = doc.layers[doc.active]; const [m] = doc.layers.splice(from, 1); doc.layers.splice(to, 0, m); doc.active = doc.layers.indexOf(act); sel = []; changed(); };
    });
    $$('[data-eye]', box).forEach((b) => { b.onclick = () => { const l = doc.layers[+b.dataset.eye]; l.hidden = !l.hidden; sel = []; changed(); }; });
    $$('[data-lk]', box).forEach((b) => { b.onclick = () => { const l = doc.layers[+b.dataset.lk]; l.locked = !l.locked; sel = []; changed(); }; });
    $('#lyAdd').onclick = () => { push(); doc.layers.push({ id: uid(), name: '그림 ' + (doc.layers.length + 1), hidden: false, locked: false, items: [] }); doc.active = doc.layers.length - 1; changed(); };
    $('#lyDel').onclick = async () => { if (doc.layers.length < 2) { UI.toast('층이 하나뿐이라 지울 수 없어요.'); return; } const l = doc.layers[doc.active]; if (l.items.length && !(await UI.confirm(`「${l.name}」 층과 안의 그림 ${l.items.length}개를 지울까요?`))) return; push(); doc.layers.splice(doc.active, 1); doc.active = Math.max(0, doc.active - 1); sel = []; changed(); };
  }
  function penPanel() {
    const box = penBox(); if (!box) return;
    const tg = (k, label) => `<div class="pr"><span>${label}</span><button type="button" class="tgl${opt[k] ? ' on' : ''}" data-tg="${k}" role="switch" aria-checked="${!!opt[k]}" aria-label="${label}"><i></i></button></div>`;
    const sm = opt.smooth < 25 ? '약하게' : opt.smooth < 70 ? '보통' : '강하게';
    box.innerHTML = `<div class="pset"><div class="h" style="margin:0">펜 설정</div>
      ${tg('pressure', '펜 누르는 힘 따라 굵기')}
      ${tg('speed', '마우스도 굵기 변화 (빠르면 가늘게)')}
      <div class="ps"><span>굵기 변화 세기</span><div class="pp">${['약하게', '보통', '강하게'].map((t, i) => `<button type="button" class="pill${opt.press === i ? ' on' : ''}" data-pk="${i}">${t}</button>`).join('')}</div></div>
      <div class="ps"><div><span>손떨림 보정</span><span class="mu" id="smV">${sm}</span></div><input type="range" min="0" max="100" value="${opt.smooth}" id="smR" aria-label="손떨림 보정"></div>
      ${tg('shapes', '그린 모양 반듯하게 (도형 인식)')}
      <div class="ps"><span>지우개</span><div class="pp"><button type="button" class="pill${opt.erase === 'whole' ? ' on' : ''}" data-er="whole">선 통째로</button><button type="button" class="pill${opt.erase === 'part' ? ' on' : ''}" data-er="part">문지른 만큼</button></div></div>
      <div class="pnote">아이패드·갤럭시 S펜·서피스 펜 모두 돼요.<br>Ctrl+Z 되돌리기 · Delete 지우기 · Esc 그리기 끝내기<br>그림판 아래 모서리를 끌면 높이가 바뀌어요.</div></div>`;
    $$('[data-tg]', box).forEach((b) => { b.onclick = () => { opt[b.dataset.tg] = !opt[b.dataset.tg]; saveOpt(); penPanel(); }; });
    $('#smR').oninput = (e) => { opt.smooth = +e.target.value; saveOpt(); $('#smV').textContent = opt.smooth < 25 ? '약하게' : opt.smooth < 70 ? '보통' : '강하게'; };
    $$('[data-pk]', box).forEach((b) => { b.onclick = () => { opt.press = +b.dataset.pk; saveOpt(); penPanel(); }; });
    $$('[data-er]', box).forEach((b) => { b.onclick = () => { opt.erase = b.dataset.er; saveOpt(); penPanel(); }; });
  }
  function paintRibbon() {
    $$('[data-dt]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.dt === opt.tool));
    $$('[data-dc]').forEach((b) => b.classList.toggle('on', b.dataset.dc.toLowerCase() === opt.color.toLowerCase()));
    $$('[data-dw]').forEach((b) => b.classList.toggle('on', +b.dataset.dw === opt.w));
    const r = $('#dOp'); if (r) { r.value = opt.op; $('#dOpV').textContent = opt.op + '%'; }
    const pb = $('#dPalm'); if (pb) pb.setAttribute('aria-pressed', !!opt.palm);
    const cc = $('#dCustom'); if (cc) cc.value = /^#[0-9a-f]{6}$/i.test(opt.color) ? opt.color : '#6A5CFF';
    const st = $('#stDraw'); const NAMES = { select: '고르기', lasso: '올가미', pen: '펜', pencil: '연필', brush: '붓', hl: '형광펜', eraser: '지우개', rect: '네모', ellipse: '동그라미', tri: '세모', line: '직선', arrow: '화살표', curve: '곡선' };
    if (st) st.textContent = board ? `✏️ 그리기 중 · ${NAMES[opt.tool]} ${opt.w}px` : '';
    if (board) board.dataset.tool = opt.tool;
    $('#docv') && $('#docv').classList.toggle('drawing', !!board);
    const done = $('#dDone'); if (done) done.disabled = !board;
  }

  /* ---------- 열기 · 닫기 ---------- */
  function changed() { paint(); layersPanel(); clearTimeout(commitT); commitT = setTimeout(commit, 900); }
  function findNode() {
    const n = nodePos >= 0 && ed.state.doc.nodeAt(nodePos);
    if (n && n.type.name === 'image' && n.attrs.src === origSrc) return nodePos;
    let found = -1; ed.state.doc.descendants((x, pos) => { if (found < 0 && x.type.name === 'image' && x.attrs.src === origSrc) found = pos; });
    return found;
  }
  function commit() {
    clearTimeout(commitT); if (!doc || !ed) return;
    const pos = findNode(); if (pos < 0) return;
    const src = exportSrc(doc); if (src === origSrc) return;
    const n = ed.state.doc.nodeAt(pos);
    ed.view.dispatch(ed.state.tr.setNodeMarkup(pos, null, Object.assign({}, n.attrs, { src, width: doc.w })));
    nodePos = pos; origSrc = src;
  }
  function place() {
    if (!board) return;
    const pos = findNode(); const dom = pos >= 0 && ed.view.nodeDOM(pos); const img = dom && (dom.tagName === 'IMG' ? dom : dom.querySelector('img'));
    const paper = $('#paper'); if (!img || !paper) { close(); return; }
    const z = (+(localStorage.getItem('jcs2-zoom') || 100)) / 100;
    const a = img.getBoundingClientRect(); const p = paper.getBoundingClientRect();
    board.style.left = (a.left - p.left) / z + 'px'; board.style.top = (a.top - p.top) / z + 'px'; board.style.width = doc.w + 'px';
  }
  function open(pos) {
    if (board) close();
    const n = ed.state.doc.nodeAt(pos); if (!n || n.type.name !== 'image') return;
    const d = parseSrc(n.attrs.src); if (!d) return;
    doc = d; doc.w = doc.w || 552; nodePos = pos; origSrc = n.attrs.src; undo = []; redo = []; sel = [];
    $('#dLeft').classList.remove('hide'); $('#dRight').classList.remove('hide');
    board = document.createElement('div'); board.className = 'dboard';
    board.innerHTML = `<span class="dcap">그림판 · 마우스·펜 모두 돼요</span><svg xmlns="http://www.w3.org/2000/svg"></svg><i class="grip" title="끌어서 높이 바꾸기"></i>`;
    $('#paper').appendChild(board); svg = $('svg', board);
    svg.addEventListener('pointerdown', down); svg.addEventListener('pointermove', move); svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    board.addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (b) selAction(b.dataset.s); });
    const grip = $('.grip', board);
    grip.addEventListener('pointerdown', (e) => { e.preventDefault(); grip.setPointerCapture(e.pointerId); const y0 = e.clientY; const h0 = doc.h; push(); const mv = (ev) => { doc.h = Math.max(160, Math.min(900, Math.round(h0 + (ev.clientY - y0) / ((+(localStorage.getItem('jcs2-zoom') || 100)) / 100)))); paint(); }; const fin = () => { grip.removeEventListener('pointermove', mv); grip.removeEventListener('pointerup', fin); commit(); setTimeout(place, 30); }; grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', fin); });
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', place);
    tab(); place(); paint(); layersPanel(); penPanel(); paintRibbon();
    board.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function close() {
    if (!board) return;
    sel = []; commit();
    try { const pos = findNode(); if (pos >= 0) ed.commands.setTextSelection(pos + 1); } catch (e) { /* 무시 */ }
    board.remove(); board = null; svg = null; doc = null;
    document.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', place);
    UI.$$('.dlay,.dpen').forEach((x) => x.parentNode.removeChild(x));
    paintRibbon();
  }
  function onKey(e) {
    if (!board) return;
    const tag = (e.target.tagName || '').toLowerCase(); if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); e.shiftKey ? doRedo() : doUndo(); return; }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); e.stopPropagation(); doRedo(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel.length) { e.preventDefault(); e.stopPropagation(); push(); delSel(); changed(); return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (sel.length) { sel = []; paint(); } else close(); return; }
    if (mod) return;
    const keys = { v: 'select', p: 'pen', b: 'brush', h: 'hl', e: 'eraser', l: 'lasso', r: 'rect', o: 'ellipse' };
    if (keys[e.key]) { e.preventDefault(); e.stopPropagation(); setTool(keys[e.key]); }
    // 다른 글자 입력은 문서로 가지 않게 막기
    if (e.key.length === 1) { e.preventDefault(); e.stopPropagation(); }
  }
  function tab() { const t = $('[data-rtab="2"]'); if (t && !t.classList.contains('on')) t.click(); }
  function insertNew() {
    const w = Math.max(240, ($('#editorHost .content') || {}).clientWidth || 552);
    const d = newDoc(w); const src = exportSrc(d);
    ed.chain().focus().setImage({ src, alt: '그림판' }).run();
    let pos = -1; ed.state.doc.descendants((x, p) => { if (x.type.name === 'image' && x.attrs.src === src) pos = p; });
    if (pos >= 0) { ed.view.dispatch(ed.state.tr.setNodeMarkup(pos, null, Object.assign({}, ed.state.doc.nodeAt(pos).attrs, { width: w }))); setTimeout(() => open(pos), 40); }
  }
  /* ---------- 손글씨 → 글자 ---------- */
  async function toText() {
    if (!board) { UI.toast('손글씨가 있는 그림판을 두 번 눌러 연 다음에 눌러 주세요.'); return; }
    // 고른 것이 있으면 그것만, 없으면 보이는 손글씨 모두. 도구로 그린 도형은 빼요
    const items = sel.length ? sel.map((x) => doc.layers[x.li].items[x.ii]) : doc.layers.filter((l) => !l.hidden).flatMap((l) => l.items).filter((it) => (it.t === 'path' ? it.tool !== 'hl' : it.rec));
    commit(); const at = origSrc;
    const lines = await HandWrite.run(items); if (!lines || !lines.length || !ed) return;
    let pos = -1; ed.state.doc.descendants((x, p) => { if (x.type.name === 'image' && x.attrs.src === at) pos = p; });
    if (pos < 0) return;
    const $p = ed.state.doc.resolve(pos); const after = $p.parent.isTextblock ? $p.after() : pos + ed.state.doc.nodeAt(pos).nodeSize;
    ed.commands.insertContentAt(after, lines.map((t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] })));
    UI.toast('그림 아래에 글자로 넣었어요. 그림은 그대로 있어요.'); setTimeout(place, 60);
  }
  function setTool(t) { opt.tool = t; saveOpt(); if (!['select', 'lasso'].includes(t)) sel = []; paintRibbon(); if (board) paint(); else insertNew(); }

  /* ---------- 문서창에 붙이기 ---------- */
  function ribbonHtml(G, B, sv) {
    const tools = [['select', '선택', sv('<path d="M5 3l14 8-6 2-2 6z"/>')], ['pen', '펜', sv('<path d="M3 21l3-1 12-12-2-2L4 18z"/><path d="M14 6l4 4"/>')], ['pencil', '연필', '✏️'], ['brush', '붓', '🖌'], ['hl', '형광펜', '🖍'], ['eraser', '지우개', sv('<path d="M7 21h10M4 15l9-9 6 6-7 7H7z"/>')], ['lasso', '올가미', sv('<path d="M12 4c5 0 8 2.5 8 5.5S16 15 12 15s-8-2.5-8-5.5S7 4 12 4z" stroke-dasharray="3 3"/><path d="M8 15l-1 5"/>')]];
    const shapes = [['rect', '네모', sv('<rect x="4" y="5" width="16" height="14" rx="2"/>')], ['ellipse', '동그라미', sv('<circle cx="12" cy="12" r="8"/>')], ['tri', '세모', sv('<path d="M12 4l9 16H3z"/>')], ['line', '직선', sv('<path d="M4 20L20 4"/>')], ['arrow', '화살표', sv('<path d="M4 20L20 4M11 4h9v9"/>')], ['curve', '곡선', sv('<path d="M4 18C8 6 12 6 14 12s6 6 6-2"/>')]];
    return G(B('id="dNew"', '＋<span class="t">새로</span>', '새 그림판', 54) + B('id="dDone"', '✓<span class="t">완료</span>', '다 그렸어요 (그리기 끝내기)', 54), '그림판')
      + G(tools.map(([k, l, i]) => B(`data-dt="${k}"`, i, l)).join(''), '도구')
      + G(shapes.map(([k, l, i]) => B(`data-dt="${k}"`, i, l)).join(''), '도형')
      + G(`<div class="dcols">${COLORS.map((c) => `<button type="button" class="dc" data-dc="${c}" style="background:${c}" aria-label="색 ${c}"></button>`).join('')}<label class="dcp" title="다른 색">＋<input type="color" id="dCustom" aria-label="다른 색"></label></div>`, '색')
      + G(`<div class="dws">${WIDTHS.map(([d, w]) => `<button type="button" class="dw" data-dw="${w}" aria-label="굵기 ${w}px"><i style="width:${d}px;height:${d}px"></i></button>`).join('')}</div>`, '두께')
      + G(`<div class="dop"><input type="range" id="dOp" min="10" max="100" step="5" aria-label="진하기"><span id="dOpV">100%</span></div>`, '진하기')
      + G(B('id="dHand"', '<span style="font-size:12px;font-weight:700">가</span>←✍', '손글씨를 글자로', 56) + B('id="dPalm"', '<span style="font-size:12px">✋ 펜만</span>', '손바닥 무시 (펜과 마우스로만 그리기)', 60), '펜 설정');
  }
  function bind(editor, view, fns) {
    ed = editor; host = { fns }; board = null; doc = null;
    $('#dNew').onclick = () => insertNew();
    $('#dDone').onclick = () => close();
    $$('[data-dt]', view).forEach((b) => { b.onclick = () => setTool(b.dataset.dt); });
    $$('[data-dc]', view).forEach((b) => { b.onclick = () => { opt.color = b.dataset.dc; saveOpt(); if (opt.tool === 'eraser' || opt.tool === 'select' || opt.tool === 'lasso') { if (sel.length) selAction('color'); else opt.tool = 'pen'; } paintRibbon(); }; });
    $('#dCustom').oninput = (e) => { opt.color = e.target.value; saveOpt(); paintRibbon(); };
    $$('[data-dw]', view).forEach((b) => { b.onclick = () => { opt.w = +b.dataset.dw; saveOpt(); paintRibbon(); }; });
    $('#dOp').oninput = (e) => { opt.op = +e.target.value; saveOpt(); paintRibbon(); };
    $('#dPalm').onclick = () => { opt.palm = !opt.palm; saveOpt(); paintRibbon(); UI.toast(opt.palm ? '펜과 마우스로만 그려요. 손가락으로는 화면을 넘겨요.' : '손가락으로도 그릴 수 있어요.'); };
    $('#dHand').onclick = toText;
    // 그림판으로 만든 그림을 두 번 누르면 다시 그리기
    view.querySelector('#editorHost').addEventListener('dblclick', (e) => {
      const img = e.target.closest('img'); if (!img || !isDrawing(img.getAttribute('src'))) return;
      e.preventDefault(); const pos = ed.view.posAtDOM(img, 0); let p = -1;
      ed.state.doc.descendants((x, q) => { if (p < 0 && x.type.name === 'image' && x.attrs.src === img.getAttribute('src')) p = q; });
      open(p >= 0 ? p : pos);
    });
    paintRibbon();
  }
  function leave() { if (board) close(); }
  window.DrawBoard = { bind, ribbonHtml, leave, close, insertNew, isDrawing, parseSrc, exportSrc, newDoc, isOpen: () => !!board, place };
})();
