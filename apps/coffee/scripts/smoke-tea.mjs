/**
 * 차 앱(허브의 /tea/) 확인 — `npm run smoke:tea`
 * 빌드된 ../../tea 를 HTTP 로 띄워 차 레시피 추가·탕 타이머·저장소 앞머리('tea:')·서비스 워커·오프라인을 본다.
 */
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = await preview({ preview: { port: 4177, strictPort: true }, logLevel: 'silent' });
const base = 'http://localhost:4177/';
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

const step = async (name, fn) => {
  try {
    await fn();
    console.log(`PASS  ${name}`);
  } catch (e) {
    console.log(`FAIL  ${name}: ${e.message}`);
    process.exitCode = 1;
  }
};

await step('열리고 빈 화면 안내가 보인다', async () => {
  await page.goto(base);
  await page.getByRole('heading', { name: '차', exact: true }).waitFor();
  await page.getByText('아직 적어 둔 차가 없어요').waitFor();
  // 차 앱은 vite root 가 tea/ 라 Tailwind 가 src 를 못 훑으면 유틸리티가 통째로 빠진다(index.css 의 @source).
  const bg = await page.getByRole('button', { name: '차 추가' }).evaluate((el) => getComputedStyle(el).backgroundColor);
  if (!bg || bg === 'rgba(0, 0, 0, 0)') throw new Error(`'차 추가' 단추에 색이 없음(${bg}) — 스타일이 빠졌다`);
});

await step('차 레시피를 추가하고 탕 타이머가 돈다', async () => {
  await page.getByRole('button', { name: '차 추가' }).click();
  const d = page.locator('[role=dialog]');
  await d.getByLabel('이름').fill('스모크 우롱');
  await d.getByRole('radio', { name: '우롱차' }).click();
  await d.getByLabel('찻잎 (g)').fill('5');
  await d.getByLabel('물 (ml)').fill('100');
  await d.getByLabel('온도 (℃)').fill('95');
  await d.getByLabel(/탕마다/).fill('30, 20, 40');
  await d.getByRole('button', { name: '저장' }).click();
  const tang = page.locator('[role=dialog]').getByRole('button', { name: /^1탕/ });
  await tang.click();
  if ((await tang.getAttribute('aria-pressed')) !== 'true') throw new Error('탕 타이머가 시작되지 않았다');
  await page.keyboard.press('Escape');
});

await step("저장은 'tea:' 앞머리로만 — 커피 앱 데이터와 섞이지 않는다", async () => {
  const keys = await page.evaluate(() => Object.keys(localStorage));
  if (!keys.includes('tea:teaRecipes')) throw new Error(`키: ${keys.join(', ')}`);
  if (keys.some((k) => k.startsWith('mcr:'))) throw new Error(`mcr: 키가 생겼다: ${keys.join(', ')}`);
});

await step('새로고침해도 남고, 오프라인에서도 열린다', async () => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  // 글꼴을 받는 도중에 새로고침하면 그 요청이 끊겨 ERR_FAILED 가 콘솔에 남는다(앱 문제 아님). 다 받고 넘어간다.
  await page.evaluate(() => document.fonts.ready);
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: /스모크 우롱/ }).waitFor({ timeout: 5000 });
  const caches_ = await page.evaluate(() => caches.keys());
  if (!caches_.some((k) => k.startsWith('tea-'))) throw new Error(`캐시: ${caches_.join(', ')}`);
  await context.setOffline(false);
});

await step('콘솔 에러가 없다', async () => {
  if (errors.length) throw new Error(errors.join(' | '));
});

await browser.close();
server.httpServer.close();
console.log('\n차 앱 스모크 테스트 종료');
