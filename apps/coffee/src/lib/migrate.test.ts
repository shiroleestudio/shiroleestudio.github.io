import { describe, expect, it } from 'vitest';
import { decodePayload, encodePayload, mergeStores, mergeValue } from './migrate';

describe('옛 주소 데이터 넘기기', () => {
  it('한글이 든 데이터가 주소를 거쳐 그대로 돌아온다', () => {
    const items = { 'mcr:customRecipes': JSON.stringify([{ id: 'r1', title: '우리 집 아이스 ☕' }]) };
    const text = encodePayload({ v: 1, items });
    expect(text).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodePayload(text)).toEqual({ v: 1, items });
  });

  it('모양이 틀리거나 다른 앱의 키면 받지 않는다', () => {
    expect(decodePayload('!!!')).toBeNull();
    expect(decodePayload(encodePayload({ v: 2, items: {} } as never))).toBeNull();
    const text = encodePayload({ v: 1, items: { 'other:x': '1', 'mcr:theme': '"dark"' } });
    expect(decodePayload(text)?.items).toEqual({ 'mcr:theme': '"dark"' });
  });

  it('새 주소에 없는 키는 그대로 들어간다', () => {
    expect(mergeValue(null, '[1]')).toBe('[1]');
  });

  it('레시피·기록·원두는 id 로 합치고, 같은 id 는 새 주소 것을 둔다', () => {
    const cur = JSON.stringify([{ id: 'a', n: 'new' }]);
    const inc = JSON.stringify([{ id: 'a', n: 'old' }, { id: 'b', n: 'old' }]);
    expect(JSON.parse(mergeValue(cur, inc))).toEqual([
      { id: 'a', n: 'new' },
      { id: 'b', n: 'old' },
    ]);
  });

  it('즐겨찾기는 합집합, 설정 값은 새 주소 것', () => {
    expect(JSON.parse(mergeValue('["x"]', '["x","y"]'))).toEqual(['x', 'y']);
    expect(mergeValue('"dark"', '"light"')).toBe('"dark"');
  });

  it('바뀌는 키만 돌려준다', () => {
    const current = { 'mcr:theme': '"dark"', 'mcr:favorites': '["x"]' };
    const incoming = { 'mcr:theme': '"light"', 'mcr:favorites': '["x"]', 'mcr:beans': '[]' };
    expect(mergeStores(current, incoming)).toEqual({ 'mcr:beans': '[]' });
  });
});
