/* 비밀번호(숫자 4자리) 잠금 */
(function () {
  const SALT = 'ict-notes::';
  async function hash(pin) {
    const data = new TextEncoder().encode(SALT + pin);
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 5381; for (const b of data) h = ((h << 5) + h + b) >>> 0; return 'djb-' + h.toString(16);
  }

  // 시안 ⑩ 앱 잠금(kind 'app') / ⑨ 일기 잠금(kind 'diary') / 설정 중 암호 정하기(kind 'app', cancellable)
  const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
  function pinScreen({ title, sub, check, cancellable, kind, hint }) {
    return new Promise((resolve) => {
      const root = UI.$('#lock');
      let pin = '';
      const keys = KEYS.map((k) => k === '' ? '<span></span>' : k === 'del' ? '<button type="button" data-x="del" aria-label="지우기">⌫</button>' : `<button type="button" data-n="${k}">${k}</button>`).join('');
      const dots = `<div class="dots" aria-hidden="true">${'<i></i>'.repeat(4)}</div>`;
      if (kind === 'diary') {
        root.className = 'dlock';
        root.innerHTML = `<div class="bx" role="dialog" aria-label="${UI.esc(title)}"><div class="ico">📔</div>
          <div style="text-align:center"><b>${UI.esc(title)}</b><div class="s" id="pinSub">${UI.esc(sub)}</div></div>${dots}
          <div class="keys">${keys}</div>
          <div class="ft"><button type="button" data-x="cancel">취소</button><span>일기에서 나가면 다시 잠겨요</span></div></div>`;
      } else {
        root.className = 'lockv';
        root.innerHTML = `<div class="blobs" aria-hidden="true"><i></i><i></i><i></i></div><div class="lk" role="dialog" aria-label="${UI.esc(title)}">
          <span class="logo" aria-hidden="true"><b>정</b></span>
          <div><h1>${UI.esc(title)}</h1><p id="pinSub">${UI.esc(sub)}</p></div>${dots}
          <div class="keys">${keys}</div>
          ${cancellable ? '<button type="button" data-x="cancel" class="bt-o" style="height:32px">취소</button>' : ''}
          <p class="hint">${hint || '창을 닫았다 열 때마다 물어봐요.<br>숫자 자판으로도 바로 입력돼요.'}</p></div>`;
      }
      root.hidden = false;
      const box = UI.$('.bx, .lk', root);
      const ds = UI.$$('.dots i', root);
      const paint = () => ds.forEach((d, i) => d.classList.toggle('on', i < pin.length));
      async function push(n) {
        if (pin.length >= 4) return;
        pin += n; paint();
        if (pin.length === 4) {
          const ok = check ? await check(pin) : true;
          if (ok) finish(pin);
          else {
            box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
            UI.$('#pinSub', root).textContent = '암호가 맞지 않아요. 다시 눌러 주세요.';
            setTimeout(() => { pin = ''; paint(); }, 250);
          }
        }
      }
      function finish(v) { document.removeEventListener('keydown', onKey); root.hidden = true; root.innerHTML = ''; root.className = 'lock'; resolve(v); }
      function onKey(e) {
        if (/^[0-9]$/.test(e.key)) push(e.key);
        else if (e.key === 'Backspace') { pin = pin.slice(0, -1); paint(); }
        else if (e.key === 'Escape' && (cancellable || kind === 'diary')) finish(null);
      }
      root.onclick = (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.n) push(b.dataset.n);
        else if (b.dataset.x === 'del') { pin = pin.slice(0, -1); paint(); }
        else if (b.dataset.x === 'cancel') finish(null);
      };
      document.addEventListener('keydown', onKey);
    });
  }

  async function unlock() {
    const h = Store.state.settings.pinHash;
    if (!h) return true;
    await pinScreen({ title: '다시 만나서 반가워요', sub: '암호 4자리를 눌러 주세요', check: async (p) => (await hash(p)) === h });
    return true;
  }

  async function setPin() {
    const a = await pinScreen({ title: '새 암호', sub: '숫자 4자리를 눌러 주세요', cancellable: true });
    if (!a) return false;
    const b = await pinScreen({ title: '한 번 더', sub: '같은 숫자 4자리를 다시 눌러 주세요.', cancellable: true, check: async (p) => p === a });
    if (!b) return false;
    Store.state.settings.pinHash = await hash(a); await Store.save(true);
    UI.toast('비밀번호를 설정했어요.');
    return true;
  }
  async function verify() {
    const h = Store.state.settings.pinHash; if (!h) return true;
    const r = await pinScreen({ title: '지금 암호', sub: '확인을 위해 지금 암호를 눌러 주세요', cancellable: true, check: async (p) => (await hash(p)) === h });
    return !!r;
  }
  async function lockNow() {
    UI.$('#app').hidden = true;
    await unlock();
    UI.$('#app').hidden = false;
  }

  // 일기: 따로 4자리. 한 번 열면 일기 안에 있는 동안만 열려 있고, 나가면 다시 잠겨요.
  let diaryOpen = false;
  async function diaryUnlock() {
    const h = Store.state.settings.diaryPinHash;
    if (!h || diaryOpen) { diaryOpen = true; return true; }
    const r = await pinScreen({ kind: 'diary', title: '일기는 따로 잠겨 있어요', sub: '일기 암호 4자리를 눌러 주세요', check: async (p) => (await hash(p)) === h });
    diaryOpen = !!r; return !!r;
  }
  function diaryClose() { diaryOpen = false; }
  async function setDiaryPin() {
    const a = await pinScreen({ title: '일기 암호', sub: '일기에만 쓸 숫자 4자리를 눌러 주세요', cancellable: true, hint: '앱 암호와 달라도 돼요.' });
    if (!a) return false;
    const b = await pinScreen({ title: '한 번 더', sub: '같은 숫자 4자리를 다시 눌러 주세요', cancellable: true, check: async (p) => p === a, hint: '앱 암호와 달라도 돼요.' });
    if (!b) return false;
    Store.state.settings.diaryPinHash = await hash(a); await Store.save(true);
    UI.toast('일기 암호를 정했어요.'); return true;
  }

  window.Lock = { unlock, setPin, verify, lockNow, diaryUnlock, diaryClose, setDiaryPin };
})();
