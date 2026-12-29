// 집어 드는 물건 — 메뉴를 3D 집 안의 물건으로(v0.25.0)
// 두호 2026-12-29: '탭으로 구성되었던 모든 메뉴를 3d 맵 안에 넣고 싶어. (스페이스서퍼 포함해서 엘더스크롤 같은 게임에서 문서 아이템 집었을 때 보는 식으로)'.
// 위쪽 메뉴 줄(만드는 것·커피·차·소식·시로 이야기·문의)과 방 이름표가 가리키던 페이지마다 집 안에 물건이 하나씩 놓인다:
// 작품 도감(책)·커피 레시피 수첩·차 카드·소식지(칠판에 꽂힌 종이)·시로 일기장·문의 편지(울타리 문 옆 우편함)·연표 두루마리·휴대 게임기(스페이스서퍼)·채널 엽서.
// 물건 모양은 코드가 만든다(모델 house.glb 를 다시 굽지 않는다). 표지 글씨·그림은 캔버스 텍스처.
// 자리는 [x, z](three 세계 좌표, 건물 1.5배 뒤)만 적고, 높이는 위에서 아래로 광선을 쏘아 처음 닿는 면(탁자·책상·우편함·바닥) 위로 정한다.
// 열면(E·탭) 물건이 손으로 날아와 눈앞에 들리고(0.45초), 그 뒤에 읽기 화면(reader.js)이 뜬다. 닫으면 제자리로 돌아간다.
// 시로 그래픽은 캐릭터 시트 전 임시 표현 — TODO(character-sheet).
import * as THREE from 'three';

const PAPER = '#efe6cf', INK = '#3a2c22', INK2 = '#766858';
const SERIF = '"Apple Myungjo","Noto Serif KR","Nanum Myeongjo",Georgia,serif';

// ---- 캔버스 텍스처 ----
function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function grain(g, w, h, a = 0.06, n = 1800, seed = 7) {   // 종이·가죽 결: 정해진 씨앗의 작은 점(매번 같은 그림)
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(0,0,0,${(rnd() * a).toFixed(3)})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
}
function lines(g, x, y, w, n, gap, col) { g.fillStyle = col; for (let i = 0; i < n; i++) g.fillRect(x, y + i * gap, w * (i % 4 === 3 ? 0.6 : 1), 2); }
function centerText(g, t, x, y, size, col, font = SERIF, weight = 600) { g.font = `${weight} ${size}px ${font}`; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); }
function rabbit(g, x, y, s, col) {                          // 시로 귀 표식(임시) — TODO(character-sheet)
  g.fillStyle = col;
  g.beginPath(); g.ellipse(x - s * 0.28, y - s * 0.75, s * 0.16, s * 0.48, -0.12, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(x + s * 0.28, y - s * 0.75, s * 0.16, s * 0.48, 0.12, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(x, y, s * 0.5, s * 0.42, 0, 0, Math.PI * 2); g.fill();
}
const coverTex = (base, title, sub, foil, deco) => tex(512, 680, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h); grain(g, w, h, 0.09, 4000);
  const v = g.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.8); v.addColorStop(0, 'rgba(255,255,255,0.06)'); v.addColorStop(1, 'rgba(0,0,0,0.28)');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
  g.strokeStyle = foil; g.lineWidth = 4; g.strokeRect(34, 34, w - 68, h - 68); g.lineWidth = 1.5; g.strokeRect(46, 46, w - 92, h - 92);
  centerText(g, title, w / 2, h * 0.36, 58, foil); centerText(g, sub, w / 2, h * 0.46, 26, foil, SERIF, 400);
  if (deco) deco(g, w, h);
});
const edgeTex = () => tex(256, 32, (g, w, h) => { g.fillStyle = '#f3ead4'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(120,100,70,${0.08 + 0.1 * ((y * 7) % 3) / 3})`; g.fillRect(0, y, w, 1); } });

// ---- 물건 모양 (모두 원점이 바닥면 가운데, 앞면은 +y 또는 +z) ----
// face: 들었을 때 눈을 향하는 축. 'up' = 눕혀 놓는 물건(앞면 +y), 'front' = 세워 둔 물건(앞면 +z)
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, ...o });
function mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
function book(w, h, d, cover, base) {                     // 하드커버 책: 앞·뒤 표지 + 책등 + 종이 덩어리(가장자리 결)
  const g = new THREE.Group();
  const side = std({ color: base, roughness: 0.6 });
  const edge = std({ map: edgeTex(), roughness: 0.9 });
  const top = std({ map: cover, roughness: 0.55 });
  const c = 0.004;                                          // 표지 두께
  g.add(mesh(new THREE.BoxGeometry(w, c, h), [side, side, top, side, side, side], 0, d - c / 2, 0));
  g.add(mesh(new THREE.BoxGeometry(w, c, h), side, 0, c / 2, 0));
  g.add(mesh(new THREE.BoxGeometry(c * 2, d, h), side, -w / 2 + c, d / 2, 0));
  g.add(mesh(new THREE.BoxGeometry(w - 0.012, d - c * 2, h - 0.012), edge, 0.004, d / 2, 0));
  return g;
}
const MAKERS = {
  diary() {                                                 // 시로 일기장: 갈색 가죽, 금박, 리본 책갈피, 고무줄
    const g = book(0.17, 0.23, 0.035, coverTex('#6b3f2a', '시로 이야기', '작업 노트', '#e2c27a', (c, w, h) => rabbit(c, w / 2, h * 0.7, 70, '#e2c27a')), '#5a3322');
    g.add(mesh(new THREE.BoxGeometry(0.012, 0.002, 0.08), std({ color: 0x8a2f2a }), 0.03, 0.001, 0.15));
    g.add(mesh(new THREE.BoxGeometry(0.006, 0.037, 0.232), std({ color: 0x2a1c14 }), 0.055, 0.018, 0));
    return { group: g, face: 'up' };
  },
  catalog() {                                               // 작품 도감: 큰 녹색 천 장정
    const g = book(0.24, 0.31, 0.045, coverTex('#3f5546', '작품 도감', '이시로스튜디오가 만드는 것', '#e8d39a', (c, w, h) => {
      c.strokeStyle = '#e8d39a'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, h * 0.7, 62, 0, Math.PI * 2); c.stroke();
      rabbit(c, w / 2 - 6, h * 0.72, 38, '#e8d39a');
      c.beginPath(); c.arc(w / 2 + 40, h * 0.64, 12, 0, Math.PI * 2); c.fillStyle = '#e8d39a'; c.fill();
    }), '#34483b');
    return { group: g, face: 'up' };
  },
  notebook() {                                              // 커피 레시피 수첩: 크라프트 표지, 커피 얼룩, 위쪽 스프링
    const g = new THREE.Group();
    const cv = tex(512, 680, (c, w, h) => {
      c.fillStyle = '#b88d5e'; c.fillRect(0, 0, w, h); grain(c, w, h, 0.1, 5000, 3);
      c.strokeStyle = 'rgba(80,45,20,0.35)'; c.lineWidth = 14; c.beginPath(); c.arc(w * 0.72, h * 0.78, 70, 0.3, 5.6); c.stroke();
      c.fillStyle = PAPER; c.fillRect(70, 170, w - 140, 170); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(80, 180, w - 160, 150);
      centerText(c, '시로의 커피 레시피', w / 2, 235, 40, INK); centerText(c, '계산기 · 레시피 · 기록 · 원두', w / 2, 290, 22, INK2, SERIF, 400);
      rabbit(c, w * 0.3, h * 0.72, 46, '#5a3a22');
    });
    g.add(mesh(new THREE.BoxGeometry(0.16, 0.012, 0.22), [std({ color: 0xa47c50 }), std({ color: 0xa47c50 }), std({ map: cv, roughness: 0.85 }), std({ color: 0xa47c50 }), std({ map: edgeTex() }), std({ map: edgeTex() })], 0, 0.006, 0));
    const ring = new THREE.TorusGeometry(0.008, 0.0015, 6, 12), metal = std({ color: 0x8a8a8a, metalness: 0.9, roughness: 0.3 });
    for (let i = 0; i < 9; i++) { const r = mesh(ring, metal, -0.064 + i * 0.016, 0.008, -0.106); r.rotation.y = Math.PI / 2; g.add(r); }
    return { group: g, face: 'up' };
  },
  teacard() {                                               // 차 카드: 나무 받침에 세운 카드(말차색 띠, 찻잎)
    const g = new THREE.Group();
    const cv = tex(512, 360, (c, w, h) => {
      c.fillStyle = PAPER; c.fillRect(0, 0, w, h); grain(c, w, h, 0.05, 1500, 11);
      c.fillStyle = '#6f8f6a'; c.fillRect(0, 0, w, 54);
      centerText(c, '시로의 차', w / 2, 120, 46, INK); centerText(c, '찻잎 · 물 · 온도 · 탕별 시간', w / 2, 175, 22, INK2, SERIF, 400);
      c.fillStyle = '#6f8f6a';
      for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(w / 2 - 50 + i * 50, 262, 16, 34, -0.6 + i * 0.6, 0, Math.PI * 2); c.fill(); }
    });
    const card = mesh(new THREE.BoxGeometry(0.16, 0.112, 0.002), [std({ color: 0xefe6cf }), std({ color: 0xefe6cf }), std({ color: 0xefe6cf }), std({ color: 0xefe6cf }), std({ map: cv, roughness: 0.9 }), std({ color: 0xe6dcc2 })], 0, 0.062, 0);
    card.rotation.x = -0.18; g.add(card);
    g.add(mesh(new THREE.BoxGeometry(0.17, 0.014, 0.035), std({ color: 0x6b4a30, roughness: 0.6 }), 0, 0.007, 0.004));
    return { group: g, face: 'front' };
  },
  letter() {                                                // 문의 편지: 봉투 + 빨간 밀랍 도장, 반쯤 나온 편지지
    const g = new THREE.Group();
    const env = tex(512, 330, (c, w, h) => {
      c.fillStyle = '#e9dcc0'; c.fillRect(0, 0, w, h); grain(c, w, h, 0.06, 2000, 5);
      c.strokeStyle = 'rgba(90,70,50,0.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(w / 2, h * 0.58); c.lineTo(w, 0); c.stroke();
      c.font = `400 26px ${SERIF}`; c.fillStyle = INK; c.textAlign = 'left'; c.fillText('시로에게', 60, h * 0.8);
      c.font = '400 18px system-ui,sans-serif'; c.fillStyle = INK2; c.fillText('shiroleestudio@gmail.com', 60, h * 0.9);
    });
    g.add(mesh(new THREE.BoxGeometry(0.2, 0.004, 0.13), [std({ color: 0xe9dcc0 }), std({ color: 0xe9dcc0 }), std({ map: env, roughness: 0.9 }), std({ color: 0xe9dcc0 }), std({ color: 0xe9dcc0 }), std({ color: 0xe9dcc0 })], 0, 0.002, 0));
    const seal = mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.004, 16), std({ color: 0x9a2a22, roughness: 0.35 }), 0, 0.006, -0.012); g.add(seal);
    const sheet = mesh(new THREE.BoxGeometry(0.17, 0.002, 0.05), std({ color: 0xf5efe0, roughness: 0.95 }), 0.006, 0.001, -0.075); sheet.rotation.y = 0.06; g.add(sheet);
    return { group: g, face: 'up' };
  },
  notice() {                                                // 소식지: 칠판에 꽂힌 종이 한 장(세움), 압정
    const g = new THREE.Group();
    const cv = tex(512, 700, (c, w, h) => {
      c.fillStyle = '#efe6d2'; c.fillRect(0, 0, w, h); grain(c, w, h, 0.07, 2500, 9);
      centerText(c, '시로 소식', w / 2, 70, 56, INK, SERIF, 700); c.fillStyle = INK; c.fillRect(40, 112, w - 80, 3); c.fillRect(40, 120, w - 80, 1);
      c.font = `400 18px ${SERIF}`; c.textAlign = 'center'; c.fillStyle = INK2; c.fillText('새 작품과 업데이트 · 이시로스튜디오', w / 2, 146);
      for (let k = 0; k < 2; k++) { const x = 40 + k * (w - 80) / 2 + (k ? 10 : 0), cw = (w - 80) / 2 - 10; c.fillStyle = INK; c.fillRect(x, 180, cw * 0.8, 10); lines(c, x, 210, cw, 18, 22, 'rgba(58,44,34,0.45)'); }
    });
    g.add(mesh(new THREE.BoxGeometry(0.24, 0.33, 0.002), [std({ color: 0xefe6d2 }), std({ color: 0xefe6d2 }), std({ color: 0xefe6d2 }), std({ color: 0xefe6d2 }), std({ map: cv, roughness: 0.95 }), std({ color: 0xe0d6c0 })], 0, 0, 0));
    g.add(mesh(new THREE.SphereGeometry(0.009, 10, 6), std({ color: 0xb23a2a, roughness: 0.3, metalness: 0.2 }), 0, 0.14, 0.006));
    return { group: g, face: 'front' };
  },
  scroll() {                                                // 연표 두루마리: 말린 종이 + 나무 손잡이 + 끈
    const g = new THREE.Group();
    const cv = tex(512, 128, (c, w, h) => { c.fillStyle = '#ece0c2'; c.fillRect(0, 0, w, h); grain(c, w, h, 0.07, 1500, 13); c.fillStyle = 'rgba(58,44,34,0.5)'; for (let i = 0; i < 9; i++) c.fillRect(30 + i * 52, 30 + (i % 3) * 22, 30, 6); });
    const paper = mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.3, 20), std({ map: cv, roughness: 0.9 }), 0, 0.034, 0); paper.rotation.z = Math.PI / 2; g.add(paper);
    for (const s of [-1, 1]) {
      const k = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 10), std({ color: 0x5a3a24, roughness: 0.5 }), s * 0.17, 0.034, 0); k.rotation.z = Math.PI / 2; g.add(k);
      const b = mesh(new THREE.SphereGeometry(0.016, 10, 8), std({ color: 0x5a3a24, roughness: 0.5 }), s * 0.2, 0.034, 0); g.add(b);
    }
    const tie = mesh(new THREE.TorusGeometry(0.034, 0.003, 6, 20), std({ color: 0x8a2f2a }), 0.04, 0.034, 0); tie.rotation.y = Math.PI / 2; g.add(tie);
    return { group: g, face: 'up' };
  },
  handheld() {                                              // 휴대 게임기(스페이스서퍼): 크림색 몸체, 화면, 십자키, 단추 둘
    const g = new THREE.Group();
    const scr = tex(256, 320, (c, w, h) => {
      c.fillStyle = '#121a33'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { c.fillStyle = i % 5 ? '#6b7bb0' : '#f2e6b0'; c.fillRect((i * 97) % w, (i * 53) % h, 3, 3); }
      c.fillStyle = '#d98a3a'; c.beginPath(); c.arc(w * 0.72, h * 0.28, 34, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#e8e2d2'; c.fillRect(w * 0.3, h * 0.6, 16, 34); c.fillStyle = '#e07a30'; c.fillRect(w * 0.3 + 2, h * 0.6 + 34, 12, 12);
      rabbit(c, w * 0.3 + 8, h * 0.56, 12, '#ffffff');
      c.font = '700 22px system-ui,sans-serif'; c.fillStyle = '#f2e6b0'; c.textAlign = 'center'; c.fillText('SPACE SURFER', w / 2, h * 0.9);
    });
    const body = std({ color: 0xe9e1cc, roughness: 0.45 });
    g.add(mesh(new THREE.BoxGeometry(0.1, 0.022, 0.165), body, 0, 0.011, 0));
    g.add(mesh(new THREE.BoxGeometry(0.078, 0.002, 0.07), std({ color: 0x2a2a30, roughness: 0.3 }), 0, 0.0225, -0.035));
    const s = mesh(new THREE.PlaneGeometry(0.064, 0.058), new THREE.MeshBasicMaterial({ map: scr }), 0, 0.0237, -0.035); s.rotation.x = -Math.PI / 2; g.add(s);
    const dark = std({ color: 0x3a3a40, roughness: 0.5 });
    g.add(mesh(new THREE.BoxGeometry(0.03, 0.005, 0.009), dark, -0.025, 0.024, 0.04));
    g.add(mesh(new THREE.BoxGeometry(0.009, 0.005, 0.03), dark, -0.025, 0.024, 0.04));
    for (const [x, z] of [[0.022, 0.048], [0.034, 0.034]]) g.add(mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.005, 12), std({ color: 0xb8402e, roughness: 0.4 }), x, 0.024, z));
    return { group: g, face: 'up' };
  },
  postcard() {                                              // 채널 엽서: 노을 지붕 그림 + 재생 표시
    const g = new THREE.Group();
    const cv = tex(512, 340, (c, w, h) => {
      const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#4a4f8a'); sky.addColorStop(0.65, '#e89a6a'); sky.addColorStop(1, '#f2c48a');
      c.fillStyle = sky; c.fillRect(0, 0, w, h);
      c.fillStyle = '#3a2a2e'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.72); c.lineTo(w * 0.35, h * 0.55); c.lineTo(w * 0.7, h * 0.72); c.lineTo(w, h * 0.66); c.lineTo(w, h); c.fill();
      rabbit(c, w * 0.42, h * 0.5, 30, '#f5efe0');
      c.fillStyle = 'rgba(245,239,224,0.92)'; c.beginPath(); c.arc(w * 0.75, h * 0.32, 38, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#b8402e'; c.beginPath(); c.moveTo(w * 0.75 - 12, h * 0.32 - 18); c.lineTo(w * 0.75 + 18, h * 0.32); c.lineTo(w * 0.75 - 12, h * 0.32 + 18); c.fill();
      c.strokeStyle = '#f5efe0'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
    });
    const back = tex(512, 340, (c, w, h) => { c.fillStyle = PAPER; c.fillRect(0, 0, w, h); c.fillStyle = INK2; c.fillRect(w / 2, 30, 2, h - 60); lines(c, w / 2 + 20, 140, w / 2 - 60, 4, 40, 'rgba(58,44,34,0.4)'); });
    g.add(mesh(new THREE.BoxGeometry(0.15, 0.002, 0.1), [std({ color: 0xefe6cf }), std({ color: 0xefe6cf }), std({ map: cv, roughness: 0.6 }), std({ map: back, roughness: 0.9 }), std({ color: 0xefe6cf }), std({ color: 0xefe6cf })], 0, 0.001, 0));
    return { group: g, face: 'up' };
  },
};

export function createItems(ctx) {
  const { scene, camera, rooms, reduceMotion } = ctx;
  const list = [];
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);

  // 모델이 뜬 뒤 한 번: 물건을 만들어 면 위에 놓는다
  function place(house) {
    const solids = [];
    house.traverse((o) => { if (o.isMesh && !(o.material && o.material.transparent)) solids.push(o); });
    for (const r of rooms) {
      if (!r.item || !MAKERS[r.item.kind]) continue;
      const made = MAKERS[r.item.kind]();
      const g = made.group;
      const [x, z] = r.item.at;
      if (r.item.wall) {                                    // 벽(칠판)에 꽂는 물건: 앞(+z)을 향해 세운 채 그 높이에
        g.position.set(x, r.item.y, z);
        g.rotation.y = r.item.ry || 0;
      } else {
        ray.set(new THREE.Vector3(x, r.item.top, z), down); ray.far = 2.6;
        const hit = ray.intersectObjects(solids, false)[0];
        g.position.set(x, hit ? hit.point.y + 0.001 : r.item.top - 2.4, z);
        g.rotation.y = r.item.ry || 0;
      }
      g.userData.rest = { p: g.position.clone(), q: g.quaternion.clone() };
      scene.add(g);
      const mats = []; g.traverse((o) => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone(); for (const m of [].concat(o.material)) if (m.emissive) mats.push(m); } });
      const it = { room: r, group: g, face: made.face, mats, t: 0, dir: 0 };
      r.itemObj = it;
      list.push(it);
    }
  }

  // 들기: 눈앞 0.5 m, 앞면이 눈을 향하게. dir = 1 들어 오는 중 / -1 내려놓는 중
  let held = null, onArrive = null;
  const faceUp = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  const fwd = new THREE.Vector3(), target = new THREE.Vector3(), targetQ = new THREE.Quaternion();
  function holdPose(it) {
    camera.getWorldDirection(fwd);
    const dist = { catalog: 0.62, notice: 0.6, scroll: 0.62 }[it.room.item.kind] || 0.5;
    target.copy(camera.position).addScaledVector(fwd, dist);
    targetQ.copy(camera.quaternion);
    if (it.face === 'up') targetQ.multiply(faceUp);         // 눕혀 놓던 물건은 윗면(+y)이 눈(카메라 +z)을 향하게 세운다
  }
  function pick(r, done) {
    const it = r.itemObj;
    if (!it) { done(); return; }
    held = it; it.dir = 1; onArrive = done;
    if (reduceMotion.matches) { it.t = 1; holdPose(it); it.group.position.copy(target); it.group.quaternion.copy(targetQ); it.dir = 0; const f = onArrive; onArrive = null; f(); }
  }
  function drop() {
    if (!held) return;
    held.dir = -1;
    if (reduceMotion.matches) { held.t = 0; held.group.position.copy(held.group.userData.rest.p); held.group.quaternion.copy(held.group.userData.rest.q); held.dir = 0; held = null; }
  }
  const ease = (t) => t * t * (3 - 2 * t);
  // 매 프레임. 움직이는 중이면 true(다시 그려야 함)
  let glow = null, last = 0;
  // 손 조명: 들고 있는 물건이 그늘(방 안 노을빛)에 묻히지 않게 눈 옆에서 비춘다
  const hand = new THREE.PointLight(0xfff1dc, 0, 1.6, 2); hand.position.set(0.25, 0.2, 0.1); camera.add(hand);
  if (!camera.parent) scene.add(camera);
  function update(dt, now, near, still) {
    dt = last ? Math.min(0.25, (now - last) / 1000) : dt; last = now;   // 느린 기기에서도 0.45초 안에 끝나게 벽시계로
    let busy = false;
    hand.intensity = held ? 1.4 * Math.min(1, held.t * 1.5) : 0;
    // 가까운 물건은 은은하게 빛난다(집을 수 있다는 표시)
    const nearIt = near && near.itemObj && !held ? near.itemObj : null;
    if (nearIt !== glow) { if (glow) for (const m of glow.mats) m.emissiveIntensity = 0; glow = nearIt; }
    if (glow) { const k = reduceMotion.matches ? 0.18 : 0.12 + 0.1 * Math.sin(now * 0.004); for (const m of glow.mats) { m.emissive.setRGB(1, 0.78, 0.45); m.emissiveIntensity = k; } busy = !reduceMotion.matches; }
    if (held && held.dir) {
      const it = held, rest = it.group.userData.rest;
      it.t = Math.min(1, Math.max(0, it.t + it.dir * dt / 0.45));
      holdPose(it);
      const e = ease(it.t);
      it.group.position.lerpVectors(rest.p, target, e);
      it.group.position.y += Math.sin(Math.PI * it.t) * 0.08;   // 살짝 들어 올리는 호
      it.group.quaternion.slerpQuaternions(rest.q, targetQ, e);
      busy = true;
      if (it.dir > 0 && it.t >= 1) { it.dir = 0; const f = onArrive; onArrive = null; if (f) f(); }
      else if (it.dir < 0 && it.t <= 0) { it.dir = 0; it.group.position.copy(rest.p); it.group.quaternion.copy(rest.q); held = null; }
    } else if (held && held.t >= 1) {                           // 들고 있는 동안: 숨 쉬듯 아주 조금 흔들린다(카메라는 멈춰 있음)
      holdPose(held);
      held.group.position.copy(target); held.group.quaternion.copy(targetQ);
      if (!reduceMotion.matches && !still) { held.group.position.y += Math.sin(now * 0.0018) * 0.004; held.group.rotateZ(Math.sin(now * 0.0011) * 0.01); busy = true; }
    }
    return busy;
  }
  // 이름표·가까움 계산이 쓰는 자리: 물건이 있으면 물건 위
  function pos(r, out) { const it = r.itemObj; if (!it) return false; out.copy(it.group.userData.rest.p); out.y += 0.12; return out; }
  return { place, pick, drop, update, pos, get holding() { return !!held; } };
}
