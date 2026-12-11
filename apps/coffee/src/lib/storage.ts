/**
 * localStorage 래퍼.
 *
 * 시크릿 모드나 사이트 데이터 차단 환경에서는 읽기/쓰기가 예외를 던지므로 전부 감싼다.
 * 저장이 안 되더라도 앱은 그대로 동작해야 한다.
 */

/**
 * 키 앞머리. 커피 앱은 'mcr:'(my-coffee-recipe), 차 앱(/tea/)은 'tea:'.
 * 두 앱은 같은 주소(shiroleestudio.com)라 저장소를 같이 쓰므로, 앞머리로 갈라야 한쪽의 초기화·백업이
 * 다른 쪽 데이터를 건드리지 않는다. 차 앱은 시작할 때 `setStoragePrefix('tea:')` 를 한 번 부른다.
 */
let PREFIX = 'mcr:';
export function setStoragePrefix(prefix: 'mcr:' | 'tea:'): void {
  PREFIX = prefix;
}

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** 저장이 실패했을 때 window 에 쏘는 이벤트 이름. App 이 받아 배너를 띄운다. */
export const STORAGE_ERROR_EVENT = 'mcr:storage-error';

/**
 * 저장. 실패하면 false 를 돌려주고 이벤트를 쏜다.
 * 기록·원두는 사용자 데이터라서, 저장이 안 됐는데 된 것처럼 보이면 안 된다
 * (용량 초과, 시크릿 모드, 사이트 데이터 차단).
 */
export function writeJSON(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    try {
      window.dispatchEvent(new CustomEvent(STORAGE_ERROR_EVENT, { detail: { key } }));
    } catch {
      /* 이벤트조차 못 쏘는 환경이면 할 수 있는 게 없다 */
    }
    return false;
  }
}

/** 저장된 키 전부 (백업·초기화용) */
export function allKeys(): string[] {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));
  } catch {
    return [];
  }
}

/** 저장된 원문 전부 — 키는 `mcr:` 를 붙인 그대로. 옛 주소 데이터 합치기(`migrate.ts`)용. */
export function readAllRaw(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of allKeys()) {
    try {
      const v = localStorage.getItem(k);
      if (v !== null) out[k] = v;
    } catch {
      /* 무시 */
    }
  }
  return out;
}

/** 원문 저장 — 키는 `mcr:` 를 붙인 그대로. 실패하면 false. */
export function writeRaw(fullKey: string, raw: string): boolean {
  if (!fullKey.startsWith(PREFIX)) return false;
  try {
    localStorage.setItem(fullKey, raw);
    return true;
  } catch {
    return false;
  }
}

/** 이 앱의 저장 데이터를 전부 지운다. 오류 화면의 "초기화" 에서만 쓴다. */
export function clearAll(): void {
  for (const k of allKeys()) {
    try {
      localStorage.removeItem(k);
    } catch {
      /* 무시 */
    }
  }
}

export const KEYS = {
  favorites: 'favorites',
  customRecipes: 'customRecipes',
  myGrinder: 'myGrinder',
  soundOn: 'soundOn',
  brewLogs: 'brewLogs',
  beans: 'beans',
  grinderCalibration: 'grinderCalibration',
  activeBean: 'activeBean',
  theme: 'theme',
  pourMotion: 'pourMotion',
  teaRecipes: 'teaRecipes',
} as const;
