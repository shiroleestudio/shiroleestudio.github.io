/**
 * 차 계산 — 화면 밖의 순수 함수. 모델은 `types.ts` 의 `TeaRecipe`.
 *
 * 탕(infusion): 같은 찻잎에 물을 다시 부어 우리는 한 번. 탕마다 시간이 다르고, 보통 뒤로 갈수록 길어진다.
 */
import type { TeaRecipe, TeaStyle } from '../types';

/** 고르는 순서 그대로 */
export const TEA_STYLES: { id: TeaStyle; label: string }[] = [
  { id: 'green', label: '녹차' },
  { id: 'white', label: '백차' },
  { id: 'yellow', label: '황차' },
  { id: 'oolong', label: '우롱차' },
  { id: 'black', label: '홍차' },
  { id: 'puer', label: '보이차' },
  { id: 'matcha', label: '말차' },
  { id: 'herbal', label: '허브·대용차' },
];

export function teaStyleLabel(style: TeaStyle): string {
  return TEA_STYLES.find((s) => s.id === style)?.label ?? style;
}

/** 찻잎 1g 에 물 몇 ml — 1:50 처럼 보여 준다. 찻잎이 0 이면 null */
export function teaRatio(t: Pick<TeaRecipe, 'leafG' | 'waterMl'>): number | null {
  if (!(t.leafG > 0)) return null;
  return Math.round((t.waterMl / t.leafG) * 10) / 10;
}

/** 모든 탕을 우리는 데 드는 시간 합(초) — 물 붓고 따르는 시간은 빼고 */
export function totalSteepSec(t: Pick<TeaRecipe, 'infusions'>): number {
  return t.infusions.reduce((a, s) => a + s, 0);
}

/**
 * "30, 20, 40" 이나 "30 20 40" 같은 입력을 탕 시간 배열로. 1:30 처럼 분:초도 받는다.
 * 읽을 수 없는 칸이 하나라도 있으면 null — 폼이 그 사실을 보여 준다.
 */
export function parseInfusions(text: string): number[] | null {
  const parts = text.split(/[,\s/]+/).filter(Boolean);
  if (!parts.length) return null;
  const out: number[] = [];
  for (const p of parts) {
    const m = /^(\d+):(\d{1,2})$/.exec(p);
    const sec = m ? Number(m[1]) * 60 + Number(m[2]) : /^\d+$/.test(p) ? Number(p) : NaN;
    if (!Number.isFinite(sec) || sec <= 0) return null;
    out.push(sec);
  }
  return out;
}

export function formatInfusions(infusions: number[]): string {
  return infusions.join(', ');
}

/**
 * 탕 타이머의 남은 시간(초, 올림). startedAt 은 Date.now() 값.
 * 화면이 꺼졌다 켜져도 시계 기준이라 어긋나지 않는다. 0 아래로 내려가지 않는다.
 */
export function remainingSec(durationSec: number, startedAt: number, now: number): number {
  return Math.max(0, Math.ceil(durationSec - (now - startedAt) / 1000));
}
