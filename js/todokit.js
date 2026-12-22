/* 할 일 도구: 「내일 3시 치과」 같은 글에서 날짜·시간·반복·분류를 알아서 찾고, 날짜를 보기 좋게 적어요.
   본 창·빠른 기록·포스트잇이 함께 씁니다. */
(function () {
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const parseYmd = (s) => (s ? new Date(s + 'T00:00:00') : null);
  const diffDays = (s) => (s ? Math.round((parseYmd(s) - today0()) / 86400000) : null);
  // 2월 30일처럼 없는 날은 그달 마지막 날로
  const clampDate = (y, m, d) => new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate()));
  const DAYN = { 일: 0, 월: 1, 화: 2, 수: 3, 목: 4, 금: 5, 토: 6 };

  // 글에서 날짜·시간·반복·분류(#이름)를 찾아 떼어 내요. 찾은 것은 found에 원래 글자로 남겨요(화면에 칩으로 보여 줄 때)
  function parseOne(input, cats) {
    let s = ' ' + String(input || '').replace(/\s+/g, ' ') + ' ';
    const out = { title: '', due: '', time: '', repeat: null, categoryId: null, tags: [], found: [] };
    const take = (re, fn) => { s = s.replace(re, (...m) => { const r = fn(...m); if (r === false) return m[0]; out.found.push(m[0].trim()); return ' '; }); };
    const T = today0();
    // 반복
    take(/\s(매일)(?=\s)/, () => { out.repeat = { kind: 'daily' }; if (!out.due) out.due = ymd(T); });
    take(/\s(평일마다|평일)(?=\s)/, () => { out.repeat = { kind: 'weekdays' }; });
    take(/\s매주\s?([일월화수목금토])요일?(?=\s|마다)/, (m, d) => { out.repeat = { kind: 'weekly' }; let x = T; while (x.getDay() !== DAYN[d]) x = addDays(x, 1); out.due = ymd(x); });
    take(/\s(?:매년|해마다)\s?(\d{1,2})월\s?(\d{1,2})일(?:마다)?(?=\s)/, (m, mo, d) => { if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) return false; out.repeat = { kind: 'yearly', month: +mo, day: +d }; let x = clampDate(T.getFullYear(), +mo - 1, +d); if (x < T) x = clampDate(T.getFullYear() + 1, +mo - 1, +d); out.due = ymd(x); });
    take(/\s(?:매월|매달)\s?말일(?:마다)?(?=\s)/, () => { out.repeat = { kind: 'monthly', day: 31 }; out.due = ymd(clampDate(T.getFullYear(), T.getMonth(), 31)); });
    take(/\s(?:매월|매달)\s?(\d{1,2})일(?:마다)?(?=\s)/, (m, d) => { if (+d < 1 || +d > 31) return false; out.repeat = { kind: 'monthly', day: +d }; let x = clampDate(T.getFullYear(), T.getMonth(), +d); if (x < T) x = clampDate(T.getFullYear(), T.getMonth() + 1, +d); out.due = ymd(x); });
    // 날짜
    take(/\s(오늘)(까지)?(?=\s)/, () => { out.due = ymd(T); });
    take(/\s(내일)(까지)?(?=\s)/, () => { out.due = ymd(addDays(T, 1)); });
    take(/\s(모레)(까지)?(?=\s)/, () => { out.due = ymd(addDays(T, 2)); });
    take(/\s(글피)(까지)?(?=\s)/, () => { out.due = ymd(addDays(T, 3)); });
    take(/\s(\d{1,2})월\s?(\d{1,2})일(까지)?(?=\s)/, (m, mo, d) => { let x = new Date(T.getFullYear(), +mo - 1, +d); if (x < addDays(T, -30)) x = new Date(T.getFullYear() + 1, +mo - 1, +d); out.due = ymd(x); });
    take(/\s(\d{1,2})\/(\d{1,2})(까지)?(?=\s)/, (m, mo, d) => { if (+mo > 12 || +d > 31) return false; let x = new Date(T.getFullYear(), +mo - 1, +d); if (x < addDays(T, -30)) x = new Date(T.getFullYear() + 1, +mo - 1, +d); out.due = ymd(x); });
    take(/\s(다음\s?주|담주)\s?([일월화수목금토])요일(까지)?(?=\s)/, (m, w, d) => { const mon = addDays(T, ((8 - T.getDay()) % 7) || 7); let x = addDays(mon, (DAYN[d] + 6) % 7); out.due = ymd(x); });
    take(/\s(이번\s?주\s?)?([일월화수목금토])요일(까지)?(?=\s)/, (m, w, d) => { let x = T; while (x.getDay() !== DAYN[d]) x = addDays(x, 1); out.due = ymd(x); });
    take(/\s(다음\s?주|담주)(까지)?(?=\s)/, () => { out.due = ymd(addDays(T, ((8 - T.getDay()) % 7) || 7)); });
    take(/\s(이번\s?주)(까지)?(?=\s)/, () => { out.due = ymd(addDays(T, (5 - T.getDay() + 7) % 7)); });
    take(/\s(\d{1,2})일(까지)?(?=\s)/, (m, d) => { if (+d > 31 || +d < 1) return false; let x = new Date(T.getFullYear(), T.getMonth(), +d); if (x < T) x = new Date(T.getFullYear(), T.getMonth() + 1, +d); out.due = ymd(x); });
    // 시간
    take(/\s(오전|오후|아침|저녁|밤|낮)?\s?(\d{1,2})시\s?(반|(\d{1,2})분)?(에|까지)?(?=\s)/, (m, ap, h, half, mi) => {
      h = +h; if (h > 24) return false; let min = half === '반' ? 30 : mi ? +mi : 0;
      if ((ap === '오후' || ap === '저녁' || ap === '밤') && h < 12) h += 12;
      else if (ap === '낮' && h < 7) h += 12;
      else if (!ap && h >= 1 && h <= 6) h += 12; // 「3시」는 보통 오후
      if (ap === '오전' && h === 12) h = 0;
      out.time = `${pad(h % 24)}:${pad(min)}`;
    });
    take(/\s(\d{1,2}):(\d{2})(?=\s)/, (m, h, mi) => { if (+h > 23 || +mi > 59) return false; out.time = `${pad(+h)}:${mi}`; });
    if (out.time && !out.due) out.due = ymd(T);
    // #분류 이름이면 분류로, 아니면 태그로
    take(/\s#([^\s#]+)(?=\s)/, (m, name) => {
      const c = (cats || []).find((x) => x.name === name || x.name.toLowerCase() === name.toLowerCase());
      if (c && !out.categoryId) out.categoryId = c.id; else out.tags.push(name);
    });
    out.title = s.replace(/\s+/g, ' ').trim();
    return out;
  }

  // 「내일 3시부터 5시까지 회의」「12/22~12/24 여행」처럼 시작과 종료가 있으면 나눠 찾아요
  function parse(input, cats) {
    const one = Object.assign(parseOne(input, cats), { start: '', startTime: '' });
    let t = String(input || '').replace(/[∼〜～–]/g, '~').replace(/(\d{1,2})\s?~\s?(\d{1,2})(시|일)(?!\d)/g, '$1$3~$2$3');
    const m = /^(.*?\S)\s*(?:부터|~)\s*(\S.*)$/.exec(t); if (!m) return one;
    const L = parseOne(m[1], cats), R = parseOne(m[2], cats);
    const lt = m[1].replace(/\s+/g, ' ').trim(), rt = m[2].replace(/\s+/g, ' ').trim();
    const isWhen = (f) => /[일월주시분반]|오늘|내일|모레|글피|\d[/:]\d/.test(f) && f[0] !== '#';
    if (!(L.due || L.time) || !(R.due || R.time) || L.repeat || R.repeat) return one;
    if (!L.found.some((f) => isWhen(f) && lt.endsWith(f)) || !R.found.some((f) => isWhen(f) && rt.startsWith(f))) return one;
    const rHasDate = R.found.some((f) => isWhen(f) && !/^(오전|오후|아침|저녁|밤|낮)?\s?\d{1,2}(시|:)/.test(f));
    const start = L.due || (rHasDate ? R.due : ymd(today0()));
    let due = rHasDate ? R.due : start; let time = R.time;
    if (due < start) due = start;
    if (due === start && L.time && time && time <= L.time && +time.slice(0, 2) < 12) { const h = pad(+time.slice(0, 2) + 12) + time.slice(2); if (h > L.time) time = h; }
    return { title: (L.title + ' ' + R.title).trim(), start, startTime: L.time, due, time, repeat: null, categoryId: L.categoryId || R.categoryId, tags: L.tags.concat(R.tags), found: L.found.concat(R.found) };
  }

  // 할 일이 놓일 날: 시작~종료가 있으면 그 사이에는 계속 「오늘」, 종료가 지나면 지난 일
  function anchor(p) {
    if (!p.start) return p.due || '';
    const T = ymd(today0());
    if (p.due && p.due < T) return p.due;
    return p.start > T ? p.start : p.due ? T : p.start;
  }
  const dayOf = (p) => diffDays(anchor(p));
  // 시작~종료를 한 줄로
  function rangeLabel(p, long) {
    if (!p.start && !p.startTime) return '';
    const a = [p.start ? dueLabel(p.start, long) : '', timeLabel(p.startTime)].filter(Boolean).join(' ');
    const same = !p.due || p.due === p.start;
    const b = [same ? '' : dueLabel(p.due, long), timeLabel(p.time)].filter(Boolean).join(' ');
    return b ? `${a} ~ ${b}` : a;
  }
  const isPeriodic = (p) => !!(p.repeat && (p.repeat.kind === 'monthly' || p.repeat.kind === 'yearly'));

  // 날짜를 「오늘」「내일」「12월 26일 (금)」처럼
  function dueLabel(due, long) {
    if (!due) return '';
    const n = diffDays(due); const d = parseYmd(due);
    const md = `${d.getMonth() + 1}월 ${d.getDate()}일 (${DAYS[d.getDay()]})`;
    if (n === 0) return long ? '오늘 · ' + md : '오늘';
    if (n === 1) return long ? '내일 · ' + md : '내일';
    if (n === -1) return '어제';
    if (n === 2) return long ? '모레 · ' + md : '모레';
    return md;
  }
  function timeLabel(t) {
    if (!t) return '';
    const [h, m] = t.split(':').map(Number);
    return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${pad(m)}`;
  }
  const REPEATS = [['', '반복 안 함'], ['daily', '매일'], ['weekdays', '평일'], ['weekly', '매주'], ['monthly', '매월'], ['yearly', '매년']];
  function repeatLabel(p) {
    const r = p.repeat; if (!r) return '';
    const d = parseYmd(p.due);
    if (r.kind === 'weekly') return d ? `매주 ${DAYS[d.getDay()]}` : '매주';
    if (r.kind === 'monthly') return r.day >= 31 ? '매월 말일' : d ? `매월 ${r.day || d.getDate()}일` : '매월';
    if (r.kind === 'yearly') return d ? `매년 ${d.getMonth() + 1}월 ${r.day || d.getDate()}일` : '매년';
    return r.kind === 'daily' ? '매일' : '평일';
  }
  // 묶음: late 지난 일 / today / tomorrow / week(7일 안) / later / none(언젠가)
  function bucket(p) {
    const n = dayOf(p);
    if (n == null) return 'none';
    if (n < 0) return 'late';
    if (n === 0) return 'today';
    if (n === 1) return 'tomorrow';
    if (n <= 7) return 'week';
    return 'later';
  }
  const SV = {
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    rep: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 014-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 01-4 4H4"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.9z"/>',
    sub: '<path d="M5 4v10a3 3 0 003 3h11"/><path d="M15 13l4 4-4 4"/>',
    note: '<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h3"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    week: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 14h2M12 14h2M16 14h1"/>',
    all: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
    done: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.5l2.7 2.7L16 9.5"/>',
    bell: '<path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 004 0"/>',
    drag: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    ext: '<path d="M14 4h6v6"/><path d="M10 14L20 4"/><path d="M19 13v6a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1h6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    tick: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
  };
  const ic = (n, w, col, fill, sw) => `<svg width="${w || 15}" height="${w || 15}" viewBox="0 0 24 24" fill="${fill || 'none'}" stroke="${col || 'currentColor'}" stroke-width="${sw || 1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;width:${w || 15}px;height:${w || 15}px;fill:${fill || 'none'};stroke:${col || 'currentColor'};stroke-width:${sw || 1.8}">${SV[n] || ''}</svg>`;
  window.TodoKit = { ic, parse, anchor, dayOf, rangeLabel, isPeriodic, dueLabel, timeLabel, repeatLabel, REPEATS, bucket, diffDays, ymd, today0, addDays, parseYmd, DAYS };
})();
