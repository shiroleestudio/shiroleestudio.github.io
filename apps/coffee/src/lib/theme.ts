/**
 * 'auto' = 기기 설정(라이트/다크)을 따른다. 커피·차는 허브 메뉴의 한 칸이라 허브 페이지처럼 늘 기기 설정을 따른다
 * (두호 2026-12-12). 앱 안의 테마 고르기는 없앴다. 예전에 저장한 테마 값은 읽지 않는다.
 */
export type ThemePref = 'auto' | 'light' | 'dark';

/** <html data-theme> 를 맞춘다. 토큰 전환은 index.css 가 이 속성을 보고 한다. */
export function applyTheme(pref: ThemePref): void {
  const root = document.documentElement;
  if (pref === 'auto') delete root.dataset.theme;
  else root.dataset.theme = pref;
  syncThemeColor(pref);
}

/**
 * 주소창·상태바 색(theme-color). index.html 의 두 meta 는 기기 설정만 따르므로,
 * 설정에서 직접 고른 테마는 여기서 덮어쓴다. 'auto' 면 media 가 있는 원래 meta 로 돌아간다.
 */
function syncThemeColor(pref: ThemePref): void {
  const ID = 'mcr-theme-color';
  let meta = document.getElementById(ID) as HTMLMetaElement | null;
  if (pref === 'auto') {
    meta?.remove();
    return;
  }
  if (!meta) {
    meta = document.createElement('meta');
    meta.id = ID;
    meta.name = 'theme-color';
    // media 가 있는 meta 보다 앞에 두어야 먼저 매칭된다
    document.head.prepend(meta);
  }
  meta.content = pref === 'dark' ? '#231d18' : '#e2dbc8';
}

/** 첫 렌더 전에 입힌다 — 허브처럼 기기 설정을 따른다 */
export function applyStoredTheme(): void {
  applyTheme('auto');
}
