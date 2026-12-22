/* 공유하기로 담기.
   - 갤럭시(안드로이드 크롬으로 설치한 앱): 다른 앱의 「공유하기」에서 정창실을 고르면 sw.js가 받은 글·링크·사진을 잠깐 맡아 두고 이 화면을 열어요.
   - 아이패드·아이폰: 단축어가 share.html#text=내용 주소를 열어요. # 뒤의 내용은 인터넷 서버로 보내지지 않아요.
   담는 곳은 언제나 수집함이에요. */
(function () {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const BOX = 'jcs2-share';
  const URL_RE = /https?:\/\/[^\s<>"']+/;

  async function received() {
    const h = new URLSearchParams(location.hash.slice(1));
    const got = { title: h.get('title') || '', text: h.get('text') || '', url: h.get('url') || '', files: [] };
    if ('caches' in window) {
      const box = await caches.open(BOX); const meta = await box.match('meta');
      if (meta) {
        const m = await meta.json();
        if (Date.now() - m.at < 10 * 60000) {
          got.title = got.title || m.title; got.text = got.text || m.text; got.url = got.url || m.url;
          for (let i = 0; i < m.files; i++) { const r = await box.match('file-' + i); if (r) got.files.push({ blob: await r.blob(), name: decodeURIComponent(r.headers.get('X-Name') || '') }); }
        }
        await caches.delete(BOX);
      }
    }
    history.replaceState(null, '', 'share.html'); // 새로 고쳐도 두 번 담기지 않게
    return got;
  }
  const readUrl = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
  async function photo(blob) {
    const src = await readUrl(blob);
    return new Promise((res) => {
      const im = new Image();
      im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)); if (k === 1 && blob.size < 600000) return res(src); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.86)); };
      im.onerror = () => res(null); im.src = src;
    });
  }
  const linked = (t) => esc(t).replace(/https?:\/\/[^\s<>"']+/g, (u) => `<a href="${u}">${u}</a>`);
  const paras = (t) => t.split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l) => `<p>${linked(l)}</p>`).join('');

  async function save(g) {
    let text = g.text.trim(); const url = (URL_RE.exec(g.url) || URL_RE.exec(text) || [])[0] || '';
    if (url && !text.includes(url)) text = (text ? text + '\n' : '') + url;
    const pics = [];
    for (const f of g.files) if (/^image\//.test(f.blob.type)) { const s = await photo(f.blob); if (s) pics.push(s); }
    const lines = text.split('\n').map((l) => l.replace(URL_RE, '').trim()).filter(Boolean);
    let title = (g.title.trim() || lines[0] || '').slice(0, 60);
    if (!title && url) { try { title = new URL(url).hostname.replace(/^www\./, ''); } catch (_) { title = url.slice(0, 60); } }
    if (!title) title = pics.length ? '공유한 사진' : '';
    if (!title && !text) return null;
    if (lines.length === 1 && lines[0] === title) text = url; // 제목과 같은 한 줄은 본문에 또 적지 않아요
    const html = (paras(text) + pics.map((s) => `<p><img src="${s}"></p>`).join('')) || '<p></p>';
    const p = Store.newPost(Store.INBOX);
    Store.updatePost(p.id, { title, html, url: url || null, quick: true });
    await Store.save(true);
    return { id: p.id, title, text, pics, html };
  }

  function done(r) {
    $('#shBody').innerHTML = `<p class="ok"><i>✓</i>수집함에 담았어요</p>
      <div class="it"><b>${esc(r.title)}</b>${r.text ? `<span>${esc(r.text)}</span>` : ''}${r.pics.length ? `<div class="ph">${r.pics.slice(0, 5).map((s) => `<img src="${s}" alt="">`).join('')}</div>` : ''}</div>
      <textarea id="shNote" rows="2" placeholder="왜 담았는지 한 줄 (안 적어도 돼요)" aria-label="덧붙이는 말"></textarea>
      <div class="row"><button type="button" id="shClose">닫기</button><button type="button" class="go" id="shOpen">정창실 열기</button></div>
      <p class="nt">이 기기에 담겼어요. 드라이브에는 정창실을 열 때 올라가요.</p>`;
    const note = async () => {
      const t = $('#shNote').value.trim(); if (!t) return;
      Store.updatePost(r.id, { html: paras(t) + r.html }); await Store.save(true); $('#shNote').value = ''; r.html = Store.post(r.id).html;
    };
    $('#shClose').onclick = async () => { await note(); window.close(); setTimeout(() => { $('#shBody').innerHTML = '<p class="ok"><i>✓</i>다 담았어요</p><p class="nt">이 창은 닫으셔도 돼요.</p>'; }, 200); };
    $('#shOpen').onclick = async () => { await note(); location.href = './#/menu/' + Store.INBOX; };
  }
  function empty() {
    $('#shBody').innerHTML = `<p class="nt">받은 내용이 없어요. 여기에 적거나 붙여 넣어도 수집함에 담겨요.</p><textarea id="shText" rows="4" placeholder="생각이나 링크" aria-label="담을 내용"></textarea><div class="row"><button type="button" class="go" id="shSave">담기</button></div>`;
    $('#shText').focus();
    $('#shSave').onclick = async () => { const r = await save({ title: '', text: $('#shText').value, url: '', files: [] }); if (r) done(r); };
  }
  Store.load().then(received).then(save).then((r) => (r ? done(r) : empty()))
    .catch((e) => { console.error(e); $('#shBody').innerHTML = `<p class="nt">담지 못했어요. ${esc(e.message)}</p>`; });
})();
