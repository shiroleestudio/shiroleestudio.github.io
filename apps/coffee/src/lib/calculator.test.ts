import { describe, expect, it } from 'vitest';
import { calcRecipe, calcToRecipe, clampBean } from './calculator';
import { isRecipe } from './validate';

describe('원두량 계산기 (안스타 기준)', () => {
  it('문서 예시 — 핫 15g: 225g, 45 → +60 +60 +60, 0:00 0:30 1:00 1:30', () => {
    const r = calcRecipe(15, 'hot');
    expect(r.totalWaterG).toBe(225);
    expect(r.steps.map((s) => s.waterG)).toEqual([45, 60, 60, 60]);
    expect(r.steps.map((s) => s.cumulativeG)).toEqual([45, 105, 165, 225]);
    expect(r.steps.map((s) => s.atSec)).toEqual([0, 30, 60, 90]);
  });

  it('문서 예시 — 아이스 17g: 170g, 34 → +45 +45 +46, 0:00 0:40 1:10 1:40', () => {
    const r = calcRecipe(17, 'ice');
    expect(r.totalWaterG).toBe(170);
    expect(r.steps.map((s) => s.waterG)).toEqual([34, 45, 45, 46]);
    expect(r.steps.map((s) => s.cumulativeG)).toEqual([34, 79, 124, 170]);
    expect(r.steps.map((s) => s.atSec)).toEqual([0, 40, 70, 100]);
  });

  it('나머지가 2 면 1·2차는 반올림(올림), 3차가 줄어든다', () => {
    // 아이스 19g: 190 − 38 = 152, 152 ÷ 3 = 50.7 → 51 · 51 · 50
    expect(calcRecipe(19, 'ice').steps.slice(1).map((s) => s.waterG)).toEqual([51, 51, 50]);
  });

  it('어느 원두량이든 단계 합 = 총 물, 타이머는 3차 뒤에 끝난다', () => {
    for (let g = 8; g <= 60; g++) {
      for (const serve of ['hot', 'ice'] as const) {
        const r = calcRecipe(g, serve);
        expect(r.steps.reduce((a, s) => a + s.waterG, 0)).toBe(r.totalWaterG);
        expect(r.totalSec).toBeGreaterThan(r.steps[3]!.atSec);
      }
    }
  });

  it('원두량은 정수로, 8~60g 안으로', () => {
    expect(clampBean(15.4)).toBe(15);
    expect(clampBean(2)).toBe(8);
    expect(clampBean(999)).toBe(60);
    expect(clampBean(Number.NaN)).toBe(8);
  });

  it('레시피로 바꾸면 앱이 받는 모양이고, 붓는 방식은 원본이 말한 아이스에만', () => {
    const hot = calcToRecipe(calcRecipe(15, 'hot'));
    const ice = calcToRecipe(calcRecipe(17, 'ice'));
    expect(isRecipe(hot)).toBe(true);
    expect(isRecipe(ice)).toBe(true);
    expect(hot.steps.every((s) => s.pour === undefined)).toBe(true);
    expect(ice.steps.every((s) => s.pour?.flow === 'thin' && s.pour?.pace === 'slow')).toBe(true);
    expect(ice.pourSource).toContain('안스타');
    expect(ice.waterG).toBe(ice.steps.reduce((a, s) => a + (s.waterG ?? 0), 0));
  });
});
