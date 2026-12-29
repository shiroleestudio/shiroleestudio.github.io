// 읽기 화면 — 집어 든 물건을 눈앞에서 읽는다(v0.25.0, 두호 2026-12-29 '엘더스크롤에서 문서 아이템 집었을 때 보는 식으로')
// 물건 종류(r.view)마다 모양이 다르다:
//   book(작품 도감·시로 이야기) — 펼친 책, 넓은 화면은 두 쪽, 좁으면 한 쪽. 쪽 넘기기.
//   notice(소식지)·letter(문의 편지)·scroll(연표 두루마리) — 종이 한 장, 길면 쪽 넘기기.
//   postcard(시로 채널) — 엽서 앞뒤, 바깥(유튜브) 링크.
//   app(커피 수첩·차 카드) — 수첩 틀 안에 앱(같은 사이트 iframe, 머리말·꼬리말 숨김).
//   handheld(스페이스서퍼) — 게임기 틀의 화면에서 바로 게임(바깥 주소 iframe).
// 글은 그 페이지(news/, about/ …)를 불러와 <main> 만 꺼내 쓴다. 페이지가 원본이라 글을 두 곳에 적지 않는다.
// 쪽 나누기는 CSS 다단(column)으로: 흐름 상자의 높이를 쪽 높이로 고정하면 넘치는 글이 오른쪽 단으로 흘러가고, 단 하나가 한 쪽이다.
// 안 링크: '#…' 는 그 쪽으로, 집 안 물건이 있는 페이지는 그 물건으로, 다른 사이트 페이지는 같은 책에서(뒤로 단추), 바깥은 새 탭.
// 넘기기: ←/→·A/D·PageUp/PageDown, 종이 왼쪽·오른쪽 끝 누르기, 밀기. 닫기(내려놓기): E·Esc·단추.

export function createReader(ctx) {
  const { stage, SITE, rooms, embedCss, onClose, reduceMotion } = ctx;
  const el = document.createElement('div');
  el.className = 'reader'; el.hidden = true;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'rdTitle');
  el.innerHTML = `
    <div class="rd-wrap"><article class="rd-doc" id="rdDoc"></article></div>
    <div class="rd-bar">
      <b class="rd-title serif" id="rdTitle"></b>
      <button type="button" class="rd-btn" id="rdBack" hidden>뒤로</button>
      <button type="button" class="rd-btn" id="rdPrev" aria-label="앞 쪽">‹</button>
      <span class="rd-page" id="rdPage" aria-live="polite"></span>
      <button type="button" class="rd-btn" id="rdNext" aria-label="다음 쪽">›</button>
      <a class="rd-btn rd-alt" id="rdAlt" hidden></a>
      <a class="rd-btn" id="rdNew" target="_blank" rel="noopener">새 탭</a>
      <button type="button" class="rd-btn rd-close" id="rdClose">내려놓기 <kbd>E</kbd></button>
    </div>`;
  stage.appendChild(el);
  const $ = (id) => el.querySelector('#' + id);
  const doc = $('rdDoc'), pageEl = $('rdPage'), prevB = $('rdPrev'), nextB = $('rdNext'), backB = $('rdBack'), altA = $('rdAlt');
  let room = null, view = 'book', page = 0, pages = 1, per = 1, step = 0, flow = null, stack = [], url = '', token = 0;
  const cache = new Map();

  const roomFor = (href) => rooms.find((r) => r.href && sameDoc(r.href, href) && r.view && r.view !== 'none');
  function sameDoc(a, b) { const A = new URL(a), B = new URL(b); return A.origin === B.origin && A.pathname.replace(/index\.html$/, '') === B.pathname.replace(/index\.html$/, ''); }
  async function fetchMain(href) {
    const key = href.split('#')[0];
    if (!cache.has(key)) cache.set(key, fetch(key).then((r) => (r.ok ? r.text() : Promise.reject(r.status))));
    const html = await cache.get(key);
    const d = new DOMParser().parseFromString(html, 'text/html');
    const main = d.querySelector('main .doc') || d.querySelector('main');
    if (!main) throw new Error('no main');
    main.querySelectorAll('.crumbs, script, style, iframe, .skip').forEach((n) => n.remove());
    for (const a of main.querySelectorAll('a[href]')) a.setAttribute('href', new URL(a.getAttribute('href'), key).href);
    for (const dt of main.querySelectorAll('details')) dt.open = true;          // 책에서는 접힌 답도 모두 펼쳐 둔다(쪽 수가 바뀌지 않게)
    for (const i of main.querySelectorAll('img[src]')) { i.setAttribute('src', new URL(i.getAttribute('src'), key).href); i.loading = 'eager'; }
    return main.innerHTML;
  }

  // ---- 열기 ----
  function open(r, opts = {}) {
    room = r; view = opts.view || r.view || 'book'; stack = opts.keep ? stack : [];
    el.hidden = false; el.className = `reader rd-${view}`;
    $('rdTitle').textContent = r.name.split(' · ').pop();
    $('rdNew').href = opts.href || r.href;
    backB.hidden = !stack.length;
    altA.hidden = true;
    doc.replaceChildren(); pageEl.textContent = '';
    if (view === 'app' || view === 'handheld') return openFrame(r);
    if (view === 'postcard') return openPostcard(r);
    return openDoc(opts.href || r.href, opts.hash);
  }
  function openFrame(r) {
    setPaging(false);
    const box = document.createElement('div'); box.className = 'rd-frame';
    const f = document.createElement('iframe');
    f.title = r.name; f.allow = 'fullscreen; autoplay; gamepad';
    f.src = view === 'handheld' ? r.play : r.href;
    if (view === 'app') f.addEventListener('load', () => {             // 같은 사이트 앱: 허브 머리말·꼬리말을 숨기고, 앱 안에서 Esc 로도 내려놓는다
      try { const d = f.contentDocument; const st = d.createElement('style'); st.textContent = embedCss; d.head.appendChild(st); d.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); }); } catch (_) { /* 다른 출처 */ }
    });
    box.appendChild(f);
    if (view === 'handheld') {                                          // 게임기 몸체: 화면 아래 십자키·단추(장식)
      box.insertAdjacentHTML('beforeend', '<div class="rd-hh-pad" aria-hidden="true"><i class="dpad"></i><i class="ab"></i><span>SPACE SURFER · 이시로스튜디오</span></div>');
      altA.hidden = false; altA.textContent = '게임 소개'; altA.href = r.href;
      altA.onclick = (e) => { e.preventDefault(); stack.push({ r, view }); open(r, { view: 'book', keep: true }); };
      $('rdNew').href = r.play;
    }
    doc.appendChild(box);
    $('rdClose').focus();
  }
  function openPostcard(r) {
    setPaging(false);
    doc.innerHTML = `<div class="rd-card"><div class="rd-card-front" aria-hidden="true"></div><div class="rd-card-back">
      <p class="rd-hand">안녕하세요, 시로예요.<br>진짜 시로의 하루와 커피 내리는 순간은<br>유튜브 채널에 있어요.</p>
      <p class="rd-addr">@shiroleebunny</p>
      <a class="rd-go" href="${r.href}" target="_blank" rel="noopener">유튜브에서 보기</a></div></div>`;
    $('rdClose').focus();
  }
  async function openDoc(href, hash) {
    const my = ++token; url = href;
    doc.innerHTML = '<p class="rd-wait">펼치는 중…</p>';
    let html;
    try { html = await fetchMain(href); } catch (_) { if (my === token) { close(); ctx.fallback(room, href); } return; }
    if (my !== token) return;
    const paper = document.createElement('div'); paper.className = 'rd-paper';
    const clip = document.createElement('div'); clip.className = 'rd-clip';
    flow = document.createElement('div'); flow.className = 'rd-flow';
    flow.innerHTML = html;
    clip.appendChild(flow);
    doc.replaceChildren(paper, clip);
    layout();
    setPaging(true);
    const h = hash || new URL(href).hash;
    go(h ? pageOf(h.slice(1)) : 0, true);
    $('rdClose').focus();
  }

  // ---- 쪽 나누기 ----
  function layout() {
    if (!flow) return;
    const wrap = el.querySelector('.rd-wrap');
    const W = wrap.clientWidth, H = wrap.clientHeight;
    per = view === 'book' && W > 640 && W / H > 1.05 ? 2 : 1;
    const ratio = view === 'scroll' ? 1.05 : view === 'book' ? 1.38 : 1.3;   // 쪽 높이/너비
    let pw = Math.min((W * 0.96) / per, (H * 0.96) / ratio, per === 2 ? 520 : 560);
    pw = Math.max(240, pw);
    const ph = Math.min(H * 0.96, pw * ratio);
    const pad = Math.round(pw * 0.09), gap = pad * 2;
    doc.style.width = `${Math.round(pw * per)}px`; doc.style.height = `${Math.round(ph)}px`;
    doc.style.setProperty('--fs', `${Math.max(13, Math.min(17.5, pw / 25)).toFixed(1)}px`);
    doc.style.setProperty('--pad', `${pad}px`);
    const cw = Math.floor(pw - pad * 2), ch = Math.floor(ph - pad * 2);
    flow.style.height = `${ch}px`; flow.style.width = `${cw * per + gap * (per - 1)}px`;
    flow.style.columnWidth = `${cw}px`; flow.style.columnGap = `${gap}px`;
    step = cw + gap;
    // 쪽 수: 글 끝에 둔 표시(.rd-end)가 몇 번째 단에 있나. scrollWidth 는 넘친 단을 다 세지 않는 브라우저가 있다
    let end = flow.querySelector('.rd-end'); if (!end) { end = document.createElement('span'); end.className = 'rd-end'; flow.appendChild(end); }
    const off = end.getBoundingClientRect().left - flow.getBoundingClientRect().left;
    pages = Math.max(1, Math.floor((off + 1) / step) + 1);
    doc.classList.toggle('two', per === 2);
  }
  function pageOf(id) {
    const t = id && flow && flow.querySelector('#' + CSS.escape(id)); if (!t) return 0;
    const fx = flow.getBoundingClientRect().left;
    return Math.max(0, Math.floor((t.getBoundingClientRect().left - fx + 1) / step));
  }
  function go(p, instant) {
    if (!flow) return;
    const max = Math.max(0, pages - 1);
    p = Math.min(max, Math.max(0, p)); p -= p % per;
    const turned = p !== page;
    page = p;
    flow.style.transition = instant || reduceMotion.matches ? 'none' : 'transform .32s cubic-bezier(.3,.7,.2,1)';
    flow.style.transform = `translateX(${-page * step}px)`;
    const last = Math.min(pages, page + per);
    pageEl.textContent = per === 2 && last > page + 1 ? `${page + 1}–${last} / ${pages}` : `${page + 1} / ${pages}`;
    prevB.disabled = page <= 0; nextB.disabled = page + per >= pages;
    if (turned && !instant && !reduceMotion.matches) { doc.classList.remove('turn'); void doc.offsetWidth; doc.classList.add('turn'); }
  }
  function setPaging(on) { prevB.hidden = nextB.hidden = pageEl.hidden = !on; if (!on) flow = null; }
  const next = () => go(page + per), prev = () => go(page - per);

  // ---- 닫기 ----
  function close() {
    if (el.hidden) return;
    token++;
    el.hidden = true; doc.replaceChildren(); flow = null; stack = [];
    onClose();
  }

  // ---- 입력 ----
  prevB.addEventListener('click', prev); nextB.addEventListener('click', next);
  $('rdClose').addEventListener('click', close);
  backB.addEventListener('click', () => { const s = stack.pop(); if (!s) return; open(s.r, { view: s.view, href: s.href, keep: true }); });
  doc.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (a) {
      const href = a.href;
      if (a.closest('.rd-card') || a.target === '_blank') return;
      const u = new URL(href);
      if (u.origin !== location.origin) { e.preventDefault(); window.open(href, '_blank', 'noopener'); return; }
      e.preventDefault();
      if (sameDoc(href, url) && u.hash) { go(pageOf(u.hash.slice(1))); return; }   // 같은 책 안의 '바로 가기'
      if (u.pathname === SITE.pathname || u.pathname === SITE.pathname + 'index.html') { close(); return; }   // 첫 화면 = 집으로 돌아가기
      stack.push({ r: room, view, href: url });
      const other = roomFor(href);
      if (other) open(other, { keep: true, hash: u.hash });
      else open(room, { view: 'book', href, keep: true, hash: u.hash });
      return;
    }
    if (!flow || e.target.closest('button, input, select, textarea, summary')) return;
    const b = doc.getBoundingClientRect(), x = (e.clientX - b.left) / b.width;   // 종이 왼쪽·오른쪽 끝을 누르면 넘긴다
    if (x < 0.22) prev(); else if (x > 0.78) next();
  });
  let sx = null, sy = 0;
  doc.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { sx = e.clientX; sy = e.clientY; } });
  doc.addEventListener('pointerup', (e) => {
    if (sx === null || !flow) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) { if (dx < 0) next(); else prev(); }
  });
  el.addEventListener('pointerdown', (e) => { if (e.target === el || e.target.classList.contains('rd-wrap')) close(); });   // 종이 바깥을 누르면 내려놓는다
  function key(e) {
    if (el.hidden) return false;
    const k = e.code;
    if (k === 'Escape' || k === 'KeyE') { e.preventDefault(); close(); return true; }
    if (e.target.closest && e.target.closest('input, textarea, select')) return false;
    if (k === 'ArrowRight' || k === 'KeyD' || k === 'PageDown') { e.preventDefault(); next(); return true; }
    if (k === 'ArrowLeft' || k === 'KeyA' || k === 'PageUp') { e.preventDefault(); prev(); return true; }
    return false;
  }
  addEventListener('resize', () => { if (!el.hidden && flow) { const keep = page; layout(); go(keep, true); } });
  return { open, close, key, flip(d) { if (flow) { if (d > 0) next(); else prev(); } }, get isOpen() { return !el.hidden; }, el };
}
