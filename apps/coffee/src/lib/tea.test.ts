import { describe, expect, it } from 'vitest';
import { parseInfusions, remainingSec, teaRatio, teaStyleLabel, totalSteepSec } from './tea';
import { isTeaRecipe } from './validate';
import type { TeaRecipe } from '../types';

const sample: TeaRecipe = {
  id: 'tea-1',
  kind: 'tea',
  title: '우리 집 우롱',
  style: 'oolong',
  leafG: 5,
  waterMl: 100,
  tempC: 95,
  infusions: [30, 20, 40],
};

describe('차', () => {
  it('탕 시간 입력은 쉼표·띄어쓰기·분:초를 받는다', () => {
    expect(parseInfusions('30, 20, 40')).toEqual([30, 20, 40]);
    expect(parseInfusions('30 20  1:05')).toEqual([30, 20, 65]);
    expect(parseInfusions('')).toBeNull();
    expect(parseInfusions('30, 오십')).toBeNull();
    expect(parseInfusions('0')).toBeNull();
  });

  it('비율과 우리는 시간 합', () => {
    expect(teaRatio(sample)).toBe(20);
    expect(teaRatio({ leafG: 0, waterMl: 100 })).toBeNull();
    expect(totalSteepSec(sample)).toBe(90);
  });

  it('탕 타이머는 시계 기준, 0 아래로 내려가지 않는다', () => {
    expect(remainingSec(30, 1_000, 1_000)).toBe(30);
    expect(remainingSec(30, 1_000, 11_500)).toBe(20);
    expect(remainingSec(30, 1_000, 99_000)).toBe(0);
  });

  it('저장된 차 레시피의 모양을 확인한다', () => {
    expect(isTeaRecipe(sample)).toBe(true);
    expect(isTeaRecipe({ ...sample, kind: 'coffee' })).toBe(false);
    expect(isTeaRecipe({ ...sample, infusions: [] })).toBe(false);
    expect(isTeaRecipe({ ...sample, infusions: [30, -1] })).toBe(false);
  });

  it('종류 이름', () => {
    expect(teaStyleLabel('puer')).toBe('보이차');
  });
});
