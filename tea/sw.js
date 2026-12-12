/*
 * 서비스 워커 — GitHub Pages 배포본을 오프라인에서도 열리게 한다.
 * 빌드 때 vite.config.ts 의 pwa() 플러그인이 아래 두 줄의 버전과 파일 목록을 채운다.
 * (단일 HTML 빌드에는 들어가지 않는다 — file:// 에서는 서비스 워커가 동작하지 않고, 필요도 없다.)
 *
 * 전략
 *  - 페이지(index.html): 네트워크 우선(HTTP 캐시도 거치지 않고 확인). 온라인이면 항상 최신 배포본, 오프라인이면 저장본.
 *  - 그 밖의 파일: 캐시 우선. JS/CSS 는 이름에 내용 해시가 붙어 있어 바뀌면 이름이 바뀌므로
 *    오래된 파일을 잘못 내줄 일이 없다.
 *  - 버전이 바뀌면 이전 캐시를 지운다.
 *
 * 사용자 데이터(기록·원두)는 localStorage 에 있고 여기서 건드리지 않는다.
 */
const CACHE = 'tea-566b7733fc3d';
const PRECACHE = [
  "./",
  "./assets/fraunces-latin-600-normal-BFCDtZfi.woff2",
  "./assets/index-PnD_GwdD.js",
  "./assets/index-RkCqQlYL.css",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon.svg",
  "./index.html",
  "./manifest.webmanifest"
];
const PREFIX = CACHE.slice(0, CACHE.indexOf('-') + 1);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      // 같은 주소에 커피(mcr-)·차(tea-) 워커가 함께 있으므로 자기 앞머리의 옛 캐시만 지운다
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // 폴더 주소(/coffee/)는 GitHub 가 옛 저장소 이름 때문에 옛 도메인으로 넘긴다(README '커피 앱') —
    // 워커가 깔린 뒤에는 폴더 주소도 index.html 을 받아 와 넘김을 피한다.
    // cache: 'no-cache' — Pages 의 10분 HTTP 캐시 때문에 배포 직후 옛 화면이 뜨지 않게 매번 서버에 확인한다(바뀌지 않았으면 304).
    const url = new URL(request.url);
    if (url.pathname.endsWith('/')) url.pathname += 'index.html';
    event.respondWith(
      fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html').then((hit) => hit || caches.match('./'))),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
