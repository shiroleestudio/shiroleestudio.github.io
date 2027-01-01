// 시로의 집 — 걷기 검토 스크립트 (선택 도구, 저장소 의존성 아님. 계획서 7절 '오류 0 검토 루프')
// 헤드리스 크로미움으로 네 화면 크기에서 첫 화면을 열고, 걷기가 기본으로 켜졌는지, 콘솔 오류·경고가 없는지,
// 마당→현관→1층→계단→2층→루프탑, 바깥 돌계단→지하실 자리에 설 수 있는지(발높이), 벽을 뚫지 못하는지, 지하 관측창의 블랙홀이 창을 볼 때만 그려지고 움직이는지 확인한 뒤 캡처한다.
// 필요: node + playwright(크로미움). 실행: node building/model/check.js <저장소 뿌리> <출력 폴더>
// building.js 가 window.__house 로 내놓는 손잡이(teleport·canStand·surfaceAt·look)를 쓴다.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const [dir, outDir, only] = process.argv.slice(2);      // only: 화면 이름 하나만(pc-wide·pc-tall·phone·phone-land). 넷을 따로 동시에 돌리면 빠르다
if (!dir || !outDir) { console.error('사용: node check.js <저장소 뿌리> <출력 폴더>'); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', glb: 'model/gltf-binary', png: 'image/png', svg: 'image/svg+xml', webp: 'image/webp' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dir, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f).slice(1)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
// 건물 배율(2026-12-15, building.js·build_house.py 의 S 와 같다). 아래 자리는 옛 크기로 적고 S 를 곱한다
const S = 1.5;
// 서 있을 수 있어야 하는 자리 [이름, x, y(발), z, yaw]
const SPOTS = [
  ['마당', 0.8, 0, 6.6, 0], ['현관 앞', 0.8, 0, 3.0, 0], ['찻집', 0.0, 0.08, 0.5, 0.6],
  ['계단 중간', -2.4, 1.57, 0.0, 0], ['2층', -1.0, 2.9, -1.5, 2.2], ['루프탑', -1.5, 5.6, 0.5, 2.6],
  ['돌계단', -3.45, -2.3, -0.3, 0], ['지하실', 1.8, -4.2, 0.3, -2.0], ['블랙홀멍', 2.2, -4.2, -1.0, 1.99],
  ['도머 입구', -0.5, 5.6, 0.5, -1.57], ['다락', 1.2, 5.6, 0.3, 0.8], ['현관 포치', 0.8, 0, 4.2, 0],
].map(([n, x, y, z, yaw]) => [n, x * S, y * S, z * S, yaw]);
// 막혀야 하는 자리 [이름, x, y, z]
const WALLS = [['1층 벽', 2.95, 0.08, 0.0], ['지하 벽', 2.9, -4.2, 0.0], ['지하 긴 의자', 0.0, -4.2, 1.95], ['블랙홀', 0.0, -4.2, 0.0], ['2층 칸막이', 0.3, 2.9, -1.0], ['데크 밖', -0.3, 5.6, 0.0], ['2층 구멍', -2.4, 2.9, -0.2], ['울타리', 8.5, 0, 0], ['다락 낮은 쪽', 2.5, 5.6, 0.0], ['도머 옆벽', -0.3, 5.6, 1.3], ['포치 기둥', 0.1, 0, 3.5]].map(([n, x, y, z]) => [n, x * S, y * S, n === '지하 긴 의자' ? 3.05 : z * S]);   // 긴 의자는 크기 그대로 벽에 붙어 있다
// 캡처: locator.screenshot 은 요소가 '안정'될 때까지 기다리는데 무거운 화면에서는 시간이 넘친다 → 무대 영역을 잘라 바로 찍는다
const shot = async (page, file) => { const r = await page.evaluate(() => { const b = document.getElementById('stage').getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; }); return page.screenshot({ path: file, clip: r, animations: 'disabled', timeout: 60000 }); };
const SIZES = [['pc-wide', 1536, 700], ['pc-tall', 1280, 900], ['phone', 390, 844], ['phone-land', 844, 390]].filter((z) => !only || z[0] === only);
srv.listen(0, async () => {
  const port = srv.address().port;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let fails = 0;
  const bad = (m) => { fails++; console.log('  FAIL', m); };
  for (const [name, w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: name.startsWith('phone') });
    const page = await ctx.newPage();
    const logs = [];
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver Message|GPU stall/.test(m.text())) logs.push(m.type() + ': ' + m.text()); });
    page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
    await page.goto(`http://localhost:${port}/`);
    await page.waitForFunction(() => !document.querySelector('.loading') && window.__house, null, { timeout: 90000 });
    await page.waitForTimeout(800);
    console.log(`[${name}] ${w}x${h}`);
    // 처음 켜면 조작법 창이 뜨고, 떠 있는 동안 걷기 키가 안 먹고, 시작하기로 닫힌다(v0.23.0)
    const tut = await page.evaluate(() => !document.getElementById('tut').hidden && document.querySelectorAll('#tutList li').length);
    if (!tut) bad('처음 켰는데 조작법 창이 없음');
    await page.screenshot({ path: path.join(outDir, `${name}-tutorial.png`), animations: 'disabled', timeout: 60000 });
    const z0 = await page.evaluate(() => window.__house.player.z);
    await page.keyboard.down('KeyW'); await page.waitForTimeout(600); await page.keyboard.up('KeyW');
    if (Math.abs(await page.evaluate(() => window.__house.player.z) - z0) > 0.01) bad('조작법 창이 떠 있는데 걸어짐');
    await page.click('#tutGo');
    if (await page.evaluate(() => window.__house.modal)) bad('시작하기를 눌러도 조작법 창이 안 닫힘');
    const st = await page.evaluate(() => {
      const bar = document.querySelector('.bar'), r = bar.getBoundingClientRect();
      const gb = document.getElementById('gbL'), sb = document.getElementById('stage').getBoundingClientRect();
      const gr = document.getElementById('gbR').getBoundingClientRect();
      return { walking: window.__house.walking, barBottom: r.bottom, inner: innerHeight, innerW: innerWidth, joy: !!document.getElementById('joy'), gb: getComputedStyle(gb).display !== 'none', ratio: sb.width / sb.height, gbBottom: Math.max(gb.getBoundingClientRect().bottom, gr.bottom), gbRight: gr.right };
    });
    if (!st.walking) bad('걷기가 기본이 아님');
    if (st.barBottom > st.inner + 1) bad(`하단 버튼 줄이 화면 밖 (${st.barBottom.toFixed(0)} > ${st.inner})`);
    // 폰: 휴대 게임기(v0.25.0). 세로 = 16:10 화면 + 아래 단추, 가로 = 3:2 화면 + 양옆 단추. PC 는 단추 없음
    if (name.startsWith('phone')) {
      if (!st.gb) bad(`${name} 에 게임기 단추가 없음`);
      const want = 1.5;   // 세로·가로 모두 3:2 (v0.25.1)
      if (Math.abs(st.ratio - want) > 0.05) bad(`${name} 화면 비율 ${st.ratio.toFixed(2)} (3:2 이어야)`);
      if (st.gbBottom > st.inner + 1 || st.gbRight > st.innerW + 1) bad(`${name} 게임기 단추가 화면 밖`);
      if (name === 'phone') await page.screenshot({ path: path.join(outDir, 'phone-page.png'), animations: 'disabled', timeout: 60000 });
      // 십자키 위 = 앞으로 걷기, L 누르고 있기 = 왼쪽으로 돌기
      const p0 = await page.evaluate(() => { const H = window.__house; H.teleport(1.2, 0, 9.9, 0); return { x: H.player.x, z: H.player.z, yaw: H.yaw }; });
      const db = await page.evaluate(() => { const b = document.getElementById('gbDpad').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * 0.1 }; });
      await page.mouse.move(db.x, db.y); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up();
      const p1 = await page.evaluate(() => ({ x: window.__house.player.x, z: window.__house.player.z }));
      if (Math.hypot(p1.x - p0.x, p1.z - p0.z) < 0.05) bad(`${name} 십자키로 안 걸어짐`);
      const lb = await page.evaluate(() => { const b = document.querySelector('.gb [data-k="L"]').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
      await page.mouse.move(lb.x, lb.y); await page.mouse.down(); await page.waitForTimeout(500); await page.mouse.up();
      if (Math.abs(await page.evaluate(() => window.__house.yaw) - p0.yaw) < 0.05) bad(`${name} L 로 안 돌아짐`);
      const lk = await page.evaluate(() => { const b = document.getElementById('gbLook').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height }; });
      if (lk.w < 40 || lk.h < 30) bad(`${name} 둘러보기 영역이 너무 작음 (${lk.w}x${lk.h})`);
      const y1 = await page.evaluate(() => window.__house.yaw);
      await page.mouse.move(lk.x - 20, lk.y); await page.mouse.down(); await page.mouse.move(lk.x + 20, lk.y, { steps: 5 }); await page.mouse.up();
      if (Math.abs(await page.evaluate(() => window.__house.yaw) - y1) < 0.05) bad(`${name} 둘러보기 영역을 끌어도 안 돌아감`);
      if (name === 'phone-land') {   // A = 집어 읽기, 십자키 → = 다음 쪽, B = 내려놓기
        const tap = async (sel) => { const c = await page.evaluate((sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel); await page.mouse.click(c.x, c.y); };
        await page.evaluate(() => { const H = window.__house; H.teleport(3.02, 4.35, 1.62, Math.PI / 2); H.look(Math.PI / 2, -0.5); });
        await page.waitForTimeout(800);
        await tap('.gb [data-k="A"]');
        const opened = await page.waitForFunction(() => window.__house.reader.isOpen && document.querySelector('.rd-flow'), null, { timeout: 60000 }).then(() => true).catch(() => false);
        if (!opened) bad('A 로 일기장이 안 펼쳐짐');
        await page.screenshot({ path: path.join(outDir, 'phone-land-reader.png'), animations: 'disabled', timeout: 60000 });
        await tap('.gb [data-k="B"]');
        if (!(await page.waitForFunction(() => !window.__house.modal, null, { timeout: 30000 }).then(() => true).catch(() => false))) bad('B 로 안 내려놓아짐');
      }
    } else if (st.gb) bad(`${name} 에 게임기 단추가 보임`);
    await shot(page, path.join(outDir, `${name}-start.png`));
    if (name === 'pc-wide') {
      for (const [label, x, y, z, yaw] of SPOTS) {
        const ok = await page.evaluate(([x, y, z]) => { const H = window.__house; H.teleport(x, y, z); return { stand: H.canStand(x, z), h: H.surfaceAt(x, z, y) }; }, [x, y, z]);
        if (!ok.stand || Math.abs(ok.h - y) > 0.3) bad(`${label} 에 설 수 없음 (canStand ${ok.stand}, 바닥 ${ok.h})`);
        await page.evaluate(([x, y, z, yaw]) => { window.__house.teleport(x, y, z, yaw); window.__house.look(yaw, 0.02); }, [x, y, z, yaw]);
        await page.waitForTimeout(400);
        await shot(page, path.join(outDir, `spot-${SPOTS.indexOf(SPOTS.find((s) => s[0] === label)) + 1}-${label}.png`));
        // 블랙홀은 창을 볼 때만 그려야 한다 (지하실 자리는 남쪽 벽을 보고, 블랙홀멍 자리는 북쪽 창을 본다)
        const bhOn = await page.evaluate(() => window.__house.blackhole);
        if (label === '블랙홀멍' && !bhOn) bad('블랙홀을 보는데 그려지지 않음');
        if (label !== '블랙홀멍' && label !== '지하실' && bhOn) bad(`${label} 에서 블랙홀이 그려짐`);
      }
      // 블랙홀은 늘 움직인다: 두 시점의 캡처가 달라야 한다
      await page.evaluate(() => { window.__house.teleport(1.8, -6.3, 2.4, 0.5); window.__house.look(0.5, -0.15); });
      await page.waitForTimeout(400);
      const f1 = await shot(page, path.join(outDir, 'blackhole-1.png')); await page.waitForTimeout(700);
      const f2 = await shot(page, path.join(outDir, 'blackhole-2.png'));
      if (f1.equals(f2)) bad('블랙홀이 움직이지 않음');
      // 실제로 그려졌는지: 캡처에 밝은 화소(원반)와 아주 어두운 화소(지평선)가 함께 있어야 한다
      // (WebGL 캔버스는 그린 뒤 버퍼를 비워 drawImage 로 읽을 수 없으니, 스크린샷 PNG 를 페이지 안에서 풀어 센다)
      const bright = await page.evaluate((b64) => new Promise((res) => {
        const im = new Image(); im.onload = () => {
          const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
          const d = x.getImageData(0, 0, im.width, im.height).data; let hi = 0, lo = 0;   // 화면 전체(2026-11-27: 블랙홀이 커져 가운데 띠는 그림자뿐이다)
          for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i + 1], d[i + 2]); if (m > 180) hi++; if (m < 25) lo++; }
          res({ hi, lo });
        }; im.src = 'data:image/png;base64,' + b64;
      }), f2.toString('base64'));
      if (bright.hi < 50 || bright.lo < 50) bad(`블랙홀이 안 보임 (밝은 화소 ${bright.hi}, 어두운 화소 ${bright.lo})`);
      // 멍: 조작이 없으면 배경이 사라진다 (검사에서는 0.3초 뒤부터 1초에 걸쳐)
      await page.evaluate(() => { window.__house.idle(0.3, 1.0); window.__house.teleport(1.8, -6.3, 2.4, 0.5); });
      const fd = await page.waitForFunction(() => window.__house.fade >= 0.99, null, { timeout: 15000 }).then(() => 1).catch(() => page.evaluate(() => window.__house.fade));   // 헤드리스는 한 장에 1~2초 걸리니 시간이 아니라 값으로 기다린다
      if (fd < 0.99) bad(`멍 때려도 배경이 안 사라짐 (fade ${fd})`);
      await shot(page, path.join(outDir, 'blackhole-idle.png'));
      await page.evaluate(() => window.__house.idle(6, 14));
      await page.keyboard.down('KeyA'); await page.waitForTimeout(100); await page.keyboard.up('KeyA');
      const fd2 = await page.waitForFunction(() => window.__house.fade <= 0.01, null, { timeout: 15000 }).then(() => 0).catch(() => page.evaluate(() => window.__house.fade));
      if (fd2 > 0.01) bad(`조작했는데 배경이 안 돌아옴 (fade ${fd2})`);
      for (const [label, x, y, z] of WALLS) {
        const ok = await page.evaluate(([x, y, z]) => { const H = window.__house; H.teleport(0, y, 0); H.player.y = y; return H.canStand(x, z); }, [x, y, z]);
        if (ok) bad(`${label} 을 뚫고 지나감`);
      }
      // 계단 오르내리기(v0.25.4): 찻집 → 계단 → 2층 계단참 → 화실 → 계단 → 데크 → 도머 → 다락, 그리고 되돌아오기를 0.1 m 씩 걸어 막힌 곳이 없는지
      const stuck = await page.evaluate((S) => {
        const H = window.__house, path = [[0.8, 1.9], [0.3, 1.3], [-1.7, 1.3], [-1.7, 1.8], [-2.4, 1.85], [-2.4, -1.75], [-1.4, -1.75], [-0.6, -0.5], [-0.6, 1.8], [-2.4, 1.85], [-2.4, -1.75], [-1.2, -1.75], [-1.2, 0.5], [0.6, 0.5]].map((p) => [p[0] * S, p[1] * S]);
        for (const pts of [path, [...path].reverse()]) {
          let y = pts === path ? 0.08 * S : 5.6 * S;
          H.teleport(pts[0][0], y, pts[0][1]);
          for (let i = 1; i < pts.length; i++) {
            const [ax, az] = pts[i - 1], [bx, bz] = pts[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1);
            for (let k = 1; k <= n; k++) {
              const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
              if (!H.canStand(x, z)) return `${pts === path ? '오르기' : '내려오기'} (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`;
              y = H.surfaceAt(x, z, y); H.player.set(x, y, z);
            }
          }
          if (Math.abs(y - (pts === path ? 5.6 : 0.08) * S) > 0.05) return `끝 높이 ${y.toFixed(2)}`;
        }
        return '';
      }, S);
      if (stuck) bad(`계단 길이 막힘: ${stuck}`);
      // 실제로 걷기: 마당에서 앞으로 3초 → 현관을 지나 찻집 안
      await page.evaluate(() => { window.__house.teleport(1.2, 0, 9.9, 0); window.__house.look(0, 0.02); });
      await page.keyboard.down('KeyW'); await page.waitForTimeout(1500); await page.keyboard.up('KeyW');
      const pz = await page.evaluate(() => window.__house.player.z);
      if (pz > 9.8) bad(`앞으로 걸어도 움직이지 않음 (z ${pz.toFixed(2)})`);       // 헤드리스는 느려서 거리는 재지 않는다
      const doorOk = await page.evaluate(() => { const H = window.__house; H.teleport(1.2, 0.0, 4.2); return [3.9, 3.68, 3.45, 3.0].every((z) => H.canStand(1.2, z)); });   // 문턱(벽 두께 구간 3.56~3.84)도 지나야 한다
      if (!doorOk) bad('현관 문턱을 지날 수 없음');
    }
    if (name === 'pc-wide') {
      // 집어 읽기(v0.25.0): 우편함 옆에서 E → 편지가 들려 오고 읽기 화면에 문의 페이지 글, 그동안 걷기 안 됨, E 로 내려놓기
      await page.evaluate(() => { const H = window.__house; H.teleport(4.15, 0, 9.97, Math.PI / 2); H.look(Math.PI / 2, -0.35); });
      await page.waitForTimeout(800);
      const near = await page.evaluate(() => window.__house.near && window.__house.near.id);
      await page.evaluate(() => window.__house.openNear());
      const opened = await page.waitForFunction(() => window.__house.reader.isOpen && !document.querySelector('.rd-wait') && document.querySelector('.rd-flow'), null, { timeout: 60000 }).then(() => true).catch(() => false);
      const rd = await page.evaluate(() => ({ text: (document.querySelector('.rd-flow') || {}).textContent || '', page: document.getElementById('rdPage').textContent }));
      if (near !== 'counter' || !opened || !rd.text.includes('문의')) bad(`편지 읽기 화면이 안 뜸 (near ${near}, ${JSON.stringify(rd).slice(0, 120)})`);
      await page.screenshot({ path: path.join(outDir, 'reader-letter.png'), animations: 'disabled', timeout: 60000 });
      const px0 = await page.evaluate(() => window.__house.player.x);
      await page.keyboard.down('KeyW'); await page.waitForTimeout(600); await page.keyboard.up('KeyW');
      if (Math.abs(await page.evaluate(() => window.__house.player.x) - px0) > 0.01) bad('읽는 중인데 걸어짐');
      await page.keyboard.press('KeyE');
      const shut = await page.waitForFunction(() => !window.__house.modal, null, { timeout: 30000 }).then(() => true).catch(() => false);
      if (!shut) bad('E 를 눌러도 편지를 못 내려놓음');
      // 책: 책상 위 일기장을 펴고 → 로 넘긴다
      await page.evaluate(() => { const H = window.__house; H.teleport(3.02, 4.35, 1.62, Math.PI / 2); H.look(Math.PI / 2, -0.5); });
      await page.waitForTimeout(800);
      await page.evaluate(() => window.__house.openNear());
      await page.waitForFunction(() => window.__house.reader.isOpen && document.querySelector('.rd-flow'), null, { timeout: 60000 }).catch(() => {});
      const p1 = await page.evaluate(() => document.getElementById('rdPage').textContent);
      await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400);
      const p2 = await page.evaluate(() => document.getElementById('rdPage').textContent);
      const total = +(p1.split('/ ')[1] || 0), shown = p1.includes('–') ? 2 : 1;
      if (!total || (total > shown && p1 === p2)) bad(`책 쪽 넘기기 안 됨 (${p1} → ${p2})`);
      await page.screenshot({ path: path.join(outDir, 'reader-book.png'), animations: 'disabled', timeout: 60000 });
      await page.click('#rdClose');
      await page.waitForFunction(() => !window.__house.modal, null, { timeout: 30000 }).catch(() => bad('내려놓기 단추로 안 닫힘'));
      // 직전 자리: 새로고침하면 같은 자리, 조작법 창은 다시 안 뜬다
      await page.evaluate(() => { window.__house.teleport(-1.0 * 1.5, 2.9 * 1.5, -1.5 * 1.5, 2.2); });
      await page.keyboard.down('KeyW'); await page.waitForTimeout(300); await page.keyboard.up('KeyW');
      await page.waitForTimeout(700);
      const before = await page.evaluate(() => ({ x: window.__house.player.x, y: window.__house.player.y }));
      await page.reload();
      await page.waitForFunction(() => !document.querySelector('.loading') && window.__house, null, { timeout: 90000 });
      await page.waitForTimeout(500);
      const after = await page.evaluate(() => ({ x: window.__house.player.x, y: window.__house.player.y, modal: window.__house.modal }));
      if (Math.abs(after.x - before.x) > 0.3 || Math.abs(after.y - before.y) > 0.3) bad(`새로고침 뒤 자리가 다름 ${JSON.stringify([before, after])}`);
      if (after.modal) bad('두 번째 접속에도 조작법 창이 뜸');
    }
    if (logs.length) { for (const l of logs) bad(l); }
    await ctx.close();
  }
  await browser.close(); srv.close();
  console.log(fails ? `\n${fails} 건 실패` : '\n모두 통과');
  process.exit(fails ? 1 : 0);
});
