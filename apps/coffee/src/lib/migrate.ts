/**
 * 옛 주소(coffee.shiroleestudio.com)에서 넘어온 데이터 받기.
 *
 * 브라우저 저장소는 주소마다 따로라서, 앱이 shiroleestudio.com/coffee/ 로 옮겨 오면 옛 주소에 쌓인
 * 레시피·기록·원두·설정이 보이지 않는다. 옛 주소에는 넘김 페이지(저장소 shiroleestudio/coffee 의 `redirect/`)가
 * 남아서, 그 브라우저의 `mcr:` 키를 전부 읽어 주소의 # 뒤에 실어 이쪽으로 보낸다.
 * 서버는 거치지 않는다 — # 뒤는 요청에 실리지 않고 브라우저 안에서만 오간다.
 *
 *   https://shiroleestudio.com/coffee/#mcr-import=<base64url(JSON {v:1, items:{키:원문}})>
 *
 * 받는 쪽 규칙 (이미 새 주소에서 쓰던 데이터를 지우지 않는다):
 *  - 새 주소에 없는 키는 그대로 넣는다.
 *  - 둘 다 있고 `id` 를 가진 객체 배열(직접 추가한 레시피·기록·원두)이면 id 로 합친다. 같은 id 는 새 주소 것을 둔다.
 *  - 둘 다 있고 문자열 배열(즐겨찾기)이면 합집합.
 *  - 그 밖(설정 값)은 새 주소 것을 둔다.
 *
 * 이 파일의 함수는 순수 함수이고, 실제 저장소(`storage.ts` 를 거쳐)·location 에 닿는 것은 `receiveOldOriginData()` 하나다.
 */

import { readAllRaw, writeRaw } from './storage';

export const IMPORT_HASH = '#mcr-import=';
const PREFIX = 'mcr:';

export interface MigrationPayload {
  v: 1;
  items: Record<string, string>;
}

/** UTF-8 문자열 → base64url. 넘김 페이지가 같은 방식으로 싼다. */
export function encodePayload(payload: MigrationPayload): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** base64url → 데이터. 모양이 틀리면 null. */
export function decodePayload(text: string): MigrationPayload | null {
  try {
    const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || typeof parsed !== 'object') return null;
    const { v, items } = parsed as Partial<MigrationPayload>;
    if (v !== 1 || !items || typeof items !== 'object') return null;
    const clean: Record<string, string> = {};
    for (const [k, val] of Object.entries(items)) {
      if (k.startsWith(PREFIX) && typeof val === 'string') clean[k] = val;
    }
    return { v: 1, items: clean };
  } catch {
    return null;
  }
}

function parse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

const isIdList = (x: unknown): x is { id: string }[] =>
  Array.isArray(x) && x.every((o) => o && typeof o === 'object' && typeof (o as { id?: unknown }).id === 'string');
const isStringList = (x: unknown): x is string[] => Array.isArray(x) && x.every((s) => typeof s === 'string');

/** 키 하나 합치기. 돌려주는 값을 저장한다. */
export function mergeValue(current: string | null, incoming: string): string {
  if (current === null) return incoming;
  const a = parse(current);
  const b = parse(incoming);
  if (isIdList(a) && isIdList(b)) {
    const have = new Set(a.map((o) => o.id));
    return JSON.stringify([...a, ...b.filter((o) => !have.has(o.id))]);
  }
  if (isStringList(a) && isStringList(b)) {
    return JSON.stringify([...new Set([...a, ...b])]);
  }
  return current;
}

/** 저장소 전체 합치기. 바뀌는 키만 돌려준다. */
export function mergeStores(
  current: Record<string, string>,
  incoming: Record<string, string>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, val] of Object.entries(incoming)) {
    const merged = mergeValue(current[k] ?? null, val);
    if (merged !== current[k]) out[k] = merged;
  }
  return out;
}

/**
 * 시작할 때 한 번 부른다. 주소에 넘어온 데이터가 있으면 저장소에 합치고 주소에서 지운다.
 * 옮겨 온 키 수를 돌려준다 (없으면 0). 저장이 막힌 환경이면 할 수 있는 만큼만 하고 넘어간다.
 * App 이 안내 줄을 띄우도록 결과를 `lastMigrationCount()` 로도 남긴다.
 */
let lastCount = 0;
export const lastMigrationCount = (): number => lastCount;

export function receiveOldOriginData(): number {
  if (!location.hash.startsWith(IMPORT_HASH)) return 0;
  const payload = decodePayload(location.hash.slice(IMPORT_HASH.length));
  // 성공하든 못하든 주소에서는 지운다 — 새로고침할 때마다 다시 합치지 않게, 즐겨찾기에 남지 않게.
  history.replaceState(null, '', location.pathname + location.search);
  if (!payload) return 0;
  let moved = 0;
  for (const [k, val] of Object.entries(mergeStores(readAllRaw(), payload.items))) {
    if (writeRaw(k, val)) moved++;
  }
  lastCount = moved;
  return moved;
}
