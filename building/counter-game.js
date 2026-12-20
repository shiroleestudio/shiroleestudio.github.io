// 시로의 카운터 — 집 안 1층 카운터에서 1인칭으로 하는 찻집 한 판 게임(v0.24.0)
// 두호 2026-12-20: '카운터에서 커피/찻집 타이쿤' → '작은 한 판 게임부터' → '3D 로(들고 나르는 요리 게임 식)' → 카드에서 '지금 1인칭 그대로'.
// 카운터 서쪽 끝 이름표 '시로의 카운터'를 열면 시작 창이 뜨고, 영업을 시작하면 카운터 위에 재료 칸이 놓인다.
// 걷기·둘러보기는 그대로. 바라보는 칸(2 m 안, 화면 가운데에서 가까운 것)이 밝아지고, E·스페이스·탭·'담기' 단추 하나로 집기·놓기·담기·내기.
// 컵 → 재료 칸은 든 잔에 바로 담고, 커피머신은 잔을 올려 두면 SHOT_TIME 초 뒤 샷, 빈 자리(카운터 끝)에 잔을 내려놓을 수 있고, 픽업 종에 내면 맞는 주문 중 가장 오래 기다린 손님에게.
// 90초, 주문 최대 4개. 최고 매출은 localStorage 'counter:best'. 손님·시로 그림은 캐릭터 시트 뒤 — TODO(character-sheet)
// 좌표: three 세계 좌표(건물 1.5배 뒤). 카운터 윗면 높이 TOP. 카운터 모양이 바뀌면 STATIONS 자리를 build_house.py '카운터 (ㄱ자)' 에 맞춘다.
import * as THREE from 'three';

const ING = { shot: '샷', water: '뜨거운 물', milk: '우유', ice: '얼음', green: '녹차잎', black: '홍차잎' };
const MENU = [                                       // 이름, 재료, 값(원)
  ['아메리카노', ['shot', 'water'], 3000],
  ['아이스 아메리카노', ['shot', 'water', 'ice'], 3500],
  ['카페라떼', ['shot', 'milk'], 4000],
  ['아이스 라떼', ['shot', 'milk', 'ice'], 4500],
  ['녹차', ['green', 'water'], 3000],
  ['홍차', ['black', 'water'], 3000],
  ['밀크티', ['black', 'milk'], 4500],
  ['아이스 녹차', ['green', 'water', 'ice'], 3500],
];
const GUESTS = ['카피바라씨', '코알라씨', '다람쥐씨', '고양이씨', '거북씨', '부엉이씨', '여우씨', '판다씨'];
const GUEST_COL = [0xb08560, 0x9a9a9a, 0xc07040, 0xe0c090, 0x6f8f5a, 0x8a6a50, 0xd07a3a, 0xf0f0f0];
const ROUND = 90, SLOTS = 4, SHOT_TIME = 3.0, REACH = 2.1, AIM = 0.5;   // 한 판 초, 주문 칸, 샷 초, 손 닿는 거리(m), 조준 허용 각(rad)
const TOP = 1.19;                                    // 카운터 윗면(1층 바닥 0.12 + 카운터 1.06 + 받침 이동)
// 칸: 종류, 이름, 자리 [x, z]. 북쪽 카운터(x 2.2~4.0, z −2.5~−1.8)와 동쪽 카운터(x 3.4~4.1, z −2.0~−0.7) 윗면
const STATIONS = [
  ['K', '뜨거운 물', [2.62, -2.2]],                  // 모델의 드립 주전자 자리
  ['L', '컵', [2.87, -2.3]],                         // 모델의 쌓은 잔 자리
  ['M', '커피머신', [3.3, -2.25]],
  ['I', '얼음', [3.78, -2.25]],
  ['C', '잔 놓는 곳', [2.4, -1.97]],
  ['C', '잔 놓는 곳', [3.15, -1.97]],
  ['U', '우유', [3.75, -1.6]],
  ['G', '녹차잎', [3.75, -1.28]],
  ['T', '홍차잎', [3.75, -1.0]],
  ['P', '픽업 종', [3.6, -0.78]],                     // 동쪽 카운터 남쪽 끝(찻집 쪽)
  ['X', '버리기', [1.95, -2.35], 0.12],              // 바닥에 놓은 통(마지막 수는 높이)
];
const INGOF = { M: 'shot', K: 'water', U: 'milk', I: 'ice', G: 'green', T: 'black' };

export function createCounterGame(ctx) {
  const { scene, camera, stage, player, store, onStop } = ctx;
  const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
  const cyl = (r1, r2, h, m, seg = 16) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); g.castShadow = true; return g; };
  const box = (w, h, d, m) => { const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); g.castShadow = true; return g; };
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const cupMat = mat(0xfaf6ee, { roughness: 0.35 });

  // ---- 칸 물건 ----
  const st = STATIONS.map(([kind, name, [x, z], y = TOP]) => {
    const g = new THREE.Group(); g.position.set(x, y, z); root.add(g);
    if (kind === 'M') { const b = box(0.32, 0.34, 0.26, mat(0x3a3430, { metalness: 0.4 })); b.position.set(0, 0.17, -0.08); g.add(b); const n = cyl(0.025, 0.025, 0.08, mat(0xaaaaaa, { metalness: 0.9 })); n.position.set(0, 0.2, 0.07); g.add(n); }
    else if (kind === 'I') { const b = box(0.26, 0.12, 0.22, mat(0x9fb6c4, { metalness: 0.4 })); b.position.y = 0.06; g.add(b); for (let i = 0; i < 5; i++) { const c = box(0.06, 0.06, 0.06, mat(0xe8f6fb, { roughness: 0.1, transparent: true, opacity: 0.85 })); c.position.set(-0.08 + (i % 3) * 0.08, 0.14, -0.03 + Math.floor(i / 3) * 0.06); c.rotation.y = i; g.add(c); } }
    else if (kind === 'U') { const b = box(0.1, 0.22, 0.1, mat(0xffffff, { roughness: 0.5 })); b.position.y = 0.11; g.add(b); const t = box(0.1, 0.05, 0.1, mat(0x6f9fd0)); t.position.y = 0.245; t.rotation.y = Math.PI / 4; t.scale.set(0.7, 1, 0.7); g.add(t); }
    else if (kind === 'G' || kind === 'T') { const b = cyl(0.06, 0.06, 0.15, mat(kind === 'G' ? 0x8fae6a : 0x9a5a3a, { roughness: 0.5 })); b.position.y = 0.075; g.add(b); const l = cyl(0.064, 0.064, 0.025, mat(0xd9c9a0, { metalness: 0.5 })); l.position.y = 0.16; g.add(l); }
    else if (kind === 'P') { const b = cyl(0.06, 0.07, 0.015, mat(0xc9a040, { metalness: 0.8, roughness: 0.3 })); b.position.y = 0.008; g.add(b); const d = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xd8b050, { metalness: 0.85, roughness: 0.25 })); d.position.y = 0.015; g.add(d); }
    else if (kind === 'X') { const b = cyl(0.17, 0.14, 0.38, mat(0x4a4a4a, { metalness: 0.5 })); b.position.y = 0.19; g.add(b); }
    else if (kind === 'C') { const b = cyl(0.09, 0.09, 0.008, mat(0xe8dcc0)); b.position.y = 0.004; g.add(b); }   // 잔 받침(내려놓는 자리 표시)
    // K·L 은 모델에 이미 있는 주전자·쌓은 잔을 쓴다
    return { kind, name, pos: new THREE.Vector3(x, y + 0.1, z), group: g, item: null, timer: 0, bar: null };
  });
  // 바라보는 칸 표시: 칸 위에 떠 있는 고리
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.008, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffe7a0, transparent: true, opacity: 0.9, depthTest: false }));
  ring.rotation.x = Math.PI / 2; ring.renderOrder = 20; root.add(ring);

  // 손님(임시): 카운터 앞 찻집 쪽에 서 있는 둥근 몸통 + 머리. 주문이 생기면 나타난다
  const guestSpots = [[2.75, -0.3], [3.35, 0.1], [2.15, -0.05], [2.8, 0.55]];   // 픽업 종 앞 찻집 쪽
  const guestMeshes = guestSpots.map(([x, z]) => {
    const g = new THREE.Group(); g.position.set(x, 0.12, z); g.visible = false; root.add(g);
    const m = mat(0xffffff);
    const body = cyl(0.17, 0.2, 0.6, m); body.position.y = 0.3; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10), m); head.position.y = 0.76; head.castShadow = true; g.add(head);
    g.lookAt(3.6, 0.12, -0.78);
    return { g, m };
  });

  // 손에 든 잔: 카메라 오른쪽 아래(카메라 자식)
  const hand = new THREE.Group(); hand.position.set(0.16, -0.17, -0.42); camera.add(hand);
  if (!camera.parent) scene.add(camera);

  // ---- 화면(무대 안 DOM) ----
  const ui = document.createElement('div'); ui.className = 'cg'; ui.hidden = true;
  ui.innerHTML = `<div class="cg-top"><div class="cg-score"><b data-k="time">90</b>초 · <b data-k="money">0</b>원</div><ol class="cg-orders" aria-live="polite"></ol><button type="button" class="cg-quit">그만하기</button></div>
    <div class="cg-aim" aria-hidden="true"></div>
    <div class="cg-bottom"><p class="cg-hint"></p><p class="cg-hand">빈손</p><p class="cg-msg" aria-live="polite"></p></div>`;
  stage.appendChild(ui);
  const startEl = document.createElement('div'); startEl.className = 'tut cg-start'; startEl.hidden = true; startEl.setAttribute('role', 'dialog'); startEl.setAttribute('aria-modal', 'true');
  startEl.innerHTML = `<div class="tut-box"><h2 class="serif">시로의 카운터</h2><p class="cg-text"></p><ul class="cg-how"></ul><p class="tut-way cg-best"></p><button class="btn fill cg-go" type="button">영업 시작</button><button class="btn cg-no" type="button">나중에</button></div>`;
  stage.appendChild(startEl);
  const q = (s, el = ui) => el.querySelector(s);

  // ---- 상태 ----
  let active = false, orders = [], money = 0, served = 0, left = 0, t0 = 0, nextGuest = 0, held = null, target = null, lastHud = 0;
  let best = +(store.get('counter:best') || 0);
  const won = (n) => n.toLocaleString('ko-KR');
  const say = (s) => { q('.cg-msg').textContent = s; clearTimeout(say.t); say.t = setTimeout(() => { q('.cg-msg').textContent = ''; }, 2600); };

  function makeCup() {
    const g = new THREE.Group();
    const c = cyl(0.045, 0.036, 0.09, cupMat, 14); c.position.y = 0.045; g.add(c);
    const fill = cyl(0.041, 0.041, 0.01, mat(0x000000, { roughness: 0.3 }), 14); fill.visible = false; g.add(fill);
    return { group: g, fill, ing: new Set() };
  }
  function paintCup(cup) {
    const s = cup.ing; cup.fill.visible = s.size > 0;
    const col = s.has('green') ? 0x7f9f4a : s.has('black') ? (s.has('milk') ? 0xb88a5e : 0x8a3f22) : s.has('shot') ? (s.has('milk') ? 0xc59a6a : 0x3b2418) : s.has('milk') ? 0xf4efe6 : s.has('water') ? 0xbfd8e2 : 0xdff2f8;
    cup.fill.material.color.setHex(col); cup.fill.position.y = 0.025 + Math.min(3, s.size) * 0.02;
  }
  const cupText = (c) => (c.ing.size ? `잔(${[...c.ing].map((k) => ING[k]).join(' + ')})` : '빈 잔');
  function setHand() { q('.cg-hand').textContent = held ? `손에 ${cupText(held)}` : '빈손'; }
  function hold(cup) { held = cup; cup.group.position.set(0, 0, 0); cup.group.scale.setScalar(1); hand.add(cup.group); setHand(); }
  function drop() { if (held) hand.remove(held.group); held = null; setHand(); }
  function place(s, cup) { hand.remove(cup.group); held = null; s.item = cup; cup.group.position.set(0, s.kind === 'M' ? 0.0 : 0.01, s.kind === 'M' ? 0.06 : 0); s.group.add(cup.group); setHand(); }
  function take(s) { const cup = s.item; s.group.remove(cup.group); s.item = null; hold(cup); }
  function bar(s) {
    if (s.bar) return s.bar;
    const g = new THREE.Group(), bg = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.04), new THREE.MeshBasicMaterial({ color: 0x2a1a14, depthTest: false })), fg = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.022), new THREE.MeshBasicMaterial({ color: 0xf0d080, depthTest: false }));
    fg.position.z = 0.001; bg.renderOrder = fg.renderOrder = 21; g.add(bg, fg); g.position.set(0, 0.46, 0); s.group.add(g);
    return (s.bar = { g, fg });
  }

  // ---- 행동 ----
  function act() {
    if (!active) return false;
    const s = target, h = held;
    if (!s) { say(h ? '잔을 둘 칸을 바라보세요.' : '컵을 바라보고 집어요.'); return true; }
    if (s.kind === 'L') { if (h) say('손에 이미 잔이 있어요.'); else hold(makeCup()); return true; }
    if (s.kind === 'X') { if (h && h.ing.size) { h.ing.clear(); paintCup(h); setHand(); say('잔을 비웠어요.'); } return true; }
    if (s.kind === 'P') {
      if (!h) { say('음료를 들고 종을 눌러요.'); return true; }
      const key = [...h.ing].sort().join();
      const i = orders.findIndex((o) => [...o.menu[1]].sort().join() === key);
      if (i < 0) { say('그 잔을 주문한 손님이 없어요.'); return true; }
      const o = orders[i], r = (performance.now() - o.at) / o.patience;
      const tip = r < 0.35 ? 1000 : r < 0.6 ? 500 : 0;
      money += o.menu[2] + tip; served++; orders.splice(i, 1);
      drop(); say(`${o.who}에게 ${o.menu[0]}${tip ? `, 팁 ${won(tip)}원` : ''}!`); drawOrders(); return true;
    }
    if (s.kind === 'M') {
      if (h && !s.item) { if (h.ing.has('shot')) { say('샷이 이미 들어 있어요.'); return true; } place(s, h); s.timer = performance.now(); bar(s).g.visible = true; return true; }
      if (!h && s.item) { if (s.bar) s.bar.g.visible = false; take(s); return true; }
      if (h && s.item) say('머신에 잔이 있어요.');
      return true;
    }
    const ing = INGOF[s.kind];
    if (ing) {
      if (!h) { say('먼저 컵을 집어요.'); return true; }
      if (h.ing.has(ing)) { say(`${ING[ing]}은 이미 담았어요.`); return true; }
      h.ing.add(ing); paintCup(h); setHand(); return true;
    }
    if (s.kind === 'C') { if (h && !s.item) place(s, h); else if (!h && s.item) take(s); else if (h) say('자리에 이미 잔이 있어요.'); }
    return true;
  }
  const verb = (s) => !s ? '' : s.kind === 'L' ? (held ? '' : '잔 집기') : s.kind === 'P' ? (held ? '내기' : '') : s.kind === 'X' ? (held ? '비우기' : '')
    : s.kind === 'M' ? (held && !s.item ? '샷 내리기' : !held && s.item ? '잔 집기' : '') : INGOF[s.kind] ? (held ? '담기' : '') : (held && !s.item ? '내려놓기' : !held && s.item ? '잔 집기' : '');

  // ---- 손님 ----
  function addGuest(now) {
    const used = new Set(orders.map((o) => o.who)), pool = GUESTS.filter((g) => !used.has(g));
    const el = (now - t0) / 1000, who = pool[Math.floor(Math.random() * pool.length)];
    const m = MENU[Math.floor(Math.random() * (el < 20 ? 4 : MENU.length))];   // 처음 20초는 커피만
    orders.push({ who, menu: m, at: now, patience: Math.max(30, 50 - el / 4) * 1000 });
    drawOrders();
  }
  function drawOrders() {
    const now = performance.now();
    q('.cg-orders').replaceChildren(...orders.map((o) => {
      const li = document.createElement('li'), r = Math.max(0, 1 - (now - o.at) / o.patience);
      if (r < 0.3) li.className = 'hurry';
      li.innerHTML = `<b>${o.menu[0]}</b><small>${o.menu[1].map((k) => ING[k]).join('·')}</small><i style="width:${(r * 100).toFixed(0)}%"></i>`;
      li.title = o.who;
      return li;
    }));
    guestMeshes.forEach((gm, i) => { const o = orders[i]; gm.g.visible = !!o; if (o) gm.m.color.setHex(GUEST_COL[GUESTS.indexOf(o.who)]); });
  }

  // ---- 판 ----
  function offer() {                                 // 카운터 이름표를 열었을 때: 시작 창
    q('.cg-text', startEl).textContent = '카운터 위에 놓인 재료로 손님 주문을 90초 동안 만들어 내요. 담는 차례는 상관없어요.';
    const how = ctx.touch ? ['컵을 바라보고 오른쪽 아래 단추(또는 화면 톡)로 잔을 집어요', '재료를 바라보고 단추로 담아요. 커피머신에 올리면 3초 뒤 샷', '음료를 들고 픽업 종을 바라보고 단추로 내요']
      : ['컵을 바라보고 E·스페이스·클릭으로 잔을 집어요', '재료를 바라보고 E 로 담아요. 커피머신에 올리면 3초 뒤 샷', '음료를 들고 픽업 종을 바라보고 E 로 내요'];
    q('.cg-how', startEl).replaceChildren(...how.map((t) => { const li = document.createElement('li'); li.textContent = t; return li; }));
    q('.cg-best', startEl).textContent = best ? `최고 매출 ${won(best)}원` : '';
    q('.cg-go', startEl).textContent = '영업 시작';
    startEl.hidden = false; q('.cg-go', startEl).focus();
  }
  function start() {
    startEl.hidden = true;
    for (const s of st) { if (s.item) { s.group.remove(s.item.group); s.item = null; } if (s.bar) s.bar.g.visible = false; }
    drop(); orders = []; money = 0; served = 0; left = 0; t0 = performance.now(); nextGuest = t0 + 600;
    active = true; root.visible = true; ui.hidden = false; stage.classList.add('cg-on');
    say('어서 오세요! 컵부터 집어요.'); drawOrders(); ctx.onStart();
  }
  function stop(showResult) {
    if (!active) { startEl.hidden = true; return; }
    active = false; drop(); root.visible = false; ui.hidden = true; stage.classList.remove('cg-on'); target = null;
    for (const s of st) if (s.item) { s.group.remove(s.item.group); s.item = null; }
    if (showResult) {
      const nb = money > best; if (nb) { best = money; store.set('counter:best', String(best)); }
      q('.cg-text', startEl).textContent = `${nb ? '오늘 최고 매출! ' : ''}매출 ${won(money)}원 · 손님 ${served}명 · 돌아간 손님 ${left}명.`;
      q('.cg-how', startEl).replaceChildren();
      q('.cg-best', startEl).textContent = `최고 매출 ${won(best)}원`;
      q('.cg-go', startEl).textContent = '한 판 더';
      startEl.hidden = false; q('.cg-go', startEl).focus();
    }
    onStop();
  }
  q('.cg-go', startEl).addEventListener('click', start);
  q('.cg-no', startEl).addEventListener('click', () => { startEl.hidden = true; onStop(); });
  q('.cg-quit').addEventListener('click', () => stop(false));
  document.addEventListener('visibilitychange', () => { if (document.hidden && active) stop(true); });

  // ---- 매 프레임 ----
  const fwd = new THREE.Vector3(), to = new THREE.Vector3(), eye = new THREE.Vector3();
  function update(dt, now) {
    if (!active) return;
    // 바라보는 칸
    camera.getWorldDirection(fwd); camera.getWorldPosition(eye);
    let best2 = null, ba = AIM;
    for (const s of st) {
      to.copy(s.pos).sub(eye); const d = to.length();
      if (Math.hypot(s.pos.x - player.x, s.pos.z - player.z) > REACH) continue;
      const a = fwd.angleTo(to.divideScalar(d)) - Math.min(0.15, 0.1 / d);   // 가까운 칸은 조금 더 너그럽게
      if (a < ba) { ba = a; best2 = s; }
    }
    target = best2;
    ring.visible = !!target; if (target) ring.position.set(target.pos.x, target.group.position.y + 0.02, target.pos.z);
    const v = verb(target);
    q('.cg-hint').textContent = target ? `${target.name}${v ? ` · ${ctx.touch ? '단추' : 'E'} ${v}` : ''}` : '';
    q('.cg-hint').hidden = !target;
    // 커피머신
    for (const s of st) if (s.kind === 'M' && s.item && !s.item.ing.has('shot')) {
      const k = Math.min(1, (now - s.timer) / 1000 / SHOT_TIME);   // 벽시계 기준(프레임이 느려도 3초) s.bar.fg.scale.x = Math.max(0.001, k); s.bar.fg.position.x = -0.14 * (1 - k);
      s.bar.g.quaternion.copy(camera.quaternion);
      if (k >= 1) { s.item.ing.add('shot'); paintCup(s.item); s.bar.g.visible = false; say('샷이 다 내려졌어요.'); }
    }
    // 손님
    const gone = orders.filter((o) => now - o.at > o.patience);
    if (gone.length) { left += gone.length; orders = orders.filter((o) => !gone.includes(o)); say(`${gone.map((o) => o.who).join(', ')}가 기다리다 돌아갔어요.`); drawOrders(); }
    if (orders.length < SLOTS && now >= nextGuest) { addGuest(now); const el = (now - t0) / 1000; nextGuest = now + (el < 20 ? 10000 : 7000) + Math.random() * 3000; }
    if (now - lastHud > 250) { lastHud = now; q('[data-k=time]').textContent = Math.max(0, Math.ceil(ROUND - (now - t0) / 1000)); q('[data-k=money]').textContent = won(money); drawOrders(); }
    if (now - t0 >= ROUND * 1000) stop(true);
  }
  return {
    get active() { return active; }, get offering() { return !startEl.hidden; }, get target() { return target; }, get money() { return money; }, get orders() { return orders; }, get held() { return held; },
    offer, start, stop, act, update, closeOffer() { startEl.hidden = true; },
  };
}
