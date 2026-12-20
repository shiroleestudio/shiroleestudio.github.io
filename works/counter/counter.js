// 시로의 카운터 — 찻집 한 판 게임(v0.23.0, 두호 2026-12-20 '카운터에서 커피/찻집 타이쿤', 카드에서 '작은 한 판 게임부터').
// 90초 동안 손님(최대 3명)이 주문을 들고 온다. 재료 단추로 잔에 담고(차례 상관없음) '내기'를 누르면, 주문이 딱 맞는 손님 중 가장 오래 기다린 손님에게 간다.
// 맞는 손님이 없으면 잔은 버려지고 재료값만 나간다. 손님은 참을성이 다하면 돌아간다. 빨리 낼수록 팁.
// 기록(최고 매출)은 localStorage 'counter:best' 에만. 외부 요청 없음. 그림은 캐릭터 시트 뒤에 — TODO(character-sheet)
(() => {
  const ING = [                                       // 재료: 키, 이름, 단축키
    ['bean', '원두', '1'], ['green', '녹차잎', '2'], ['black', '홍차잎', '3'],
    ['water', '뜨거운 물', '4'], ['milk', '우유', '5'], ['ice', '얼음', '6'],
  ];
  const NAME = Object.fromEntries(ING.map(([k, n]) => [k, n]));
  const MENU = [                                      // 메뉴: 이름, 재료, 값(원)
    ['아메리카노', ['bean', 'water'], 3000],
    ['아이스 아메리카노', ['bean', 'water', 'ice'], 3500],
    ['카페라떼', ['bean', 'milk'], 4000],
    ['아이스 라떼', ['bean', 'milk', 'ice'], 4500],
    ['녹차', ['green', 'water'], 3000],
    ['아이스 녹차', ['green', 'water', 'ice'], 3500],
    ['밀크티', ['black', 'milk'], 4500],
    ['홍차', ['black', 'water'], 3000],
  ];
  const GUESTS = ['카피바라씨', '코알라씨', '다람쥐씨', '고양이씨', '거북씨', '부엉이씨', '여우씨', '판다씨'];
  const ROUND = 90, SLOTS = 3, COST = 300;            // 한 판 초, 자리 수, 버린 잔의 재료값
  const $ = (id) => document.getElementById(id);
  const store = { get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* 사생활 모드 */ } } };
  const won = (n) => n.toLocaleString('ko-KR');
  let queue = [], cup = new Set(), money = 0, served = 0, left = 0, t0 = 0, nextGuest = 0, playing = false, timer = 0;
  let best = +(store.get('counter:best') || 0);
  $('best').textContent = won(best);

  // 메뉴판
  $('menuList').replaceChildren(...MENU.map(([n, ing, p]) => { const li = document.createElement('li'); li.textContent = `${n} — ${ing.map((k) => NAME[k]).join(' + ')} · ${won(p)}원`; return li; }));
  // 재료 단추
  const btns = {};
  for (const [k, n, key] of ING) {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `${n}<kbd>${key}</kbd>`;
    b.addEventListener('click', () => toggle(k));
    btns[k] = b; $('pantry').appendChild(b);
  }
  function toggle(k) {
    if (!playing) return;
    if (cup.has(k)) cup.delete(k); else cup.add(k);
    drawCup();
  }
  function drawCup() {
    for (const k in btns) btns[k].setAttribute('aria-pressed', cup.has(k) ? 'true' : 'false');
    $('cupItems').textContent = cup.size ? [...cup].map((k) => NAME[k]).join(' + ') : '비어 있음';
  }
  const say = (s) => { $('msg').textContent = s; };
  // 손님: 시간이 갈수록 자주 오고 참을성이 짧아진다
  function addGuest(now) {
    const used = new Set(queue.map((g) => g.who));
    const pool = GUESTS.filter((g) => !used.has(g));
    const el = (now - t0) / 1000;
    const m = MENU[Math.floor(Math.random() * (el < 20 ? 4 : MENU.length))];   // 처음 20초는 커피만
    queue.push({ who: pool[Math.floor(Math.random() * pool.length)], menu: m, at: now, patience: Math.max(14, 26 - el / 8) * 1000 });
  }
  function serve() {
    if (!playing) return;
    if (!cup.size) { say('잔이 비어 있어요.'); return; }
    const key = [...cup].sort().join();
    const i = queue.findIndex((g) => [...g.menu[1]].sort().join() === key);
    if (i < 0) { money = Math.max(0, money - COST); say(`그 잔을 주문한 손님이 없어요. 재료값 ${won(COST)}원이 나갔어요.`); }
    else {
      const g = queue[i], waited = (performance.now() - g.at) / g.patience;
      const tip = waited < 0.35 ? 1000 : waited < 0.6 ? 500 : 0;
      money += g.menu[2] + tip; served++;
      say(`${g.who}에게 ${g.menu[0]}${tip ? `, 팁 ${won(tip)}원` : ''}. 고마워요!`);
      queue.splice(i, 1);
    }
    cup.clear(); drawCup(); draw();
  }
  function dump() { if (!playing || !cup.size) return; cup.clear(); drawCup(); say('잔을 비웠어요.'); }
  function draw() {
    const now = performance.now();
    $('time').textContent = Math.max(0, Math.ceil(ROUND - (now - t0) / 1000));
    $('money').textContent = won(money);
    const items = [];
    for (let s = 0; s < SLOTS; s++) {
      const li = document.createElement('li'), g = queue[s];
      if (!g) { li.className = 'empty'; li.textContent = '빈자리'; items.push(li); continue; }
      const r = Math.max(0, 1 - (now - g.at) / g.patience);
      if (r < 0.35) li.className = 'hurry';
      li.innerHTML = `<small>${g.who}</small><b>${g.menu[0]}</b><small>${g.menu[1].map((k) => NAME[k]).join(' + ')}</small><div class="wait"><i style="width:${(r * 100).toFixed(0)}%"></i></div>`;
      items.push(li);
    }
    $('queue').replaceChildren(...items);
  }
  // 한 박자(0.25초): 손님 오가기, 시간
  function tick() {
    const now = performance.now();
    const gone = queue.filter((g) => now - g.at > g.patience);
    if (gone.length) { left += gone.length; queue = queue.filter((g) => !gone.includes(g)); say(`${gone.map((g) => g.who).join(', ')}가 기다리다 돌아갔어요.`); }
    if (queue.length < SLOTS && now >= nextGuest) { addGuest(now); const el = (now - t0) / 1000; nextGuest = now + (el < 20 ? 6000 : 4000) + Math.random() * 2500; }
    draw();
    if (now - t0 >= ROUND * 1000) end();
  }
  function start() {
    queue = []; cup.clear(); money = 0; served = 0; left = 0; t0 = performance.now(); nextGuest = t0; playing = true;
    $('cover').hidden = true; say('어서 오세요! 주문을 보고 재료를 담아요.'); drawCup(); tick();
    clearInterval(timer); timer = setInterval(tick, 250);
    $('serve').focus();
  }
  function end() {
    playing = false; clearInterval(timer);
    const nb = money > best; if (nb) { best = money; store.set('counter:best', String(best)); $('best').textContent = won(best); }
    $('coverTitle').textContent = nb ? '오늘 최고 매출!' : '영업 끝';
    $('coverText').textContent = `매출 ${won(money)}원 · 손님 ${served}명 · 돌아간 손님 ${left}명. 최고 기록 ${won(best)}원.`;
    $('start').textContent = '한 판 더';
    $('cover').hidden = false; $('start').focus();
  }
  $('start').addEventListener('click', start);
  $('serve').addEventListener('click', serve);
  $('dump').addEventListener('click', dump);
  addEventListener('keydown', (e) => {
    if (!playing || e.ctrlKey || e.metaKey || e.altKey) return;
    const ing = ING.find((x) => x[2] === e.key);
    if (ing) { e.preventDefault(); toggle(ing[0]); }
    else if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); serve(); }
    else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); dump(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) end(); });   // 창을 닫거나 다른 탭으로 가면 그 판은 끝
  draw();
})();
