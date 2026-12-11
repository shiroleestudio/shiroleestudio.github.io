/**
 * 원두량 → 레시피 계산기 (안스타 '기준점 레시피').
 *
 * 출처: 안스타 채널 「입문자를 위한 핸드드립 커피 레시피 설계 노하우 (핫, 아이스)」
 *       https://www.youtube.com/watch?v=qHVE7y26jQU
 * 원두 양 W(g)만 바꾸면 같은 공식으로 물 양과 시간표가 나온다.
 *
 *            HOT                 ICE
 *   비율     1 : 15 (W×15)       1 : 10 (W×10, 얼음 없이 진하게 내려 얼음 잔에 붓기)
 *   뜸       W×3, 30초           W×2, 40초
 *   1·2·3차  (총 물 − 뜸) ÷ 3    (총 물 − 뜸) ÷ 3
 *   시각     0:00 0:30 1:00 1:30  0:00 0:40 1:10 1:40   (뜸 뒤로 30초 간격)
 *   공통     90℃, 분쇄 850~900µm(굵게 시작해 조여 가기), 아이스는 최대한 가늘고 천천히
 *
 * 3등분이 나눠떨어지지 않으면 1·2차는 반올림, 3차가 나머지를 받는다 — 합이 늘 총 물과 같다.
 * (문서 예시: ICE 17g → 136 ÷ 3 = 45.3 → 45 · 45 · 46)
 *
 * 끝 시각은 문서에 없다. 타이머가 3차가 '시작되는' 순간 끝나지 않도록 3차 뒤 30초(같은 간격)를
 * 드로다운 몫으로 잡고, 화면에 그 사실을 밝힌다.
 */
import type { Recipe, ServeTemp } from '../types';

export const CALC_SOURCE = {
  author: '안스타',
  title: '입문자를 위한 핸드드립 커피 레시피 설계 노하우 (핫, 아이스)',
  url: 'https://www.youtube.com/watch?v=qHVE7y26jQU',
} as const;

export const CALC_TEMP_C = 90;
export const CALC_GRIND = '850~900µm (굵게 시작해 입맛에 맞게 조이기)';
/** 끝 시각은 원본에 없어서 3차 뒤에 덧붙인 드로다운 몫(초) */
export const CALC_DRAWDOWN_SEC = 30;

export const BEAN_MIN = 8;
export const BEAN_MAX = 60;

interface Rule {
  ratio: number;
  bloomX: number;
  bloomSec: number;
  intervalSec: number;
}

export const CALC_RULES: Record<ServeTemp, Rule> = {
  hot: { ratio: 15, bloomX: 3, bloomSec: 30, intervalSec: 30 },
  ice: { ratio: 10, bloomX: 2, bloomSec: 40, intervalSec: 30 },
};

export interface CalcStep {
  atSec: number;
  label: string;
  /** 이 단계에서 더 붓는 양 */
  waterG: number;
  /** 이 단계까지의 누적 */
  cumulativeG: number;
}

export interface CalcResult {
  serve: ServeTemp;
  beanG: number;
  ratio: number;
  totalWaterG: number;
  steps: CalcStep[];
  totalSec: number;
}

/** 원두 g 을 정수로, 범위 안으로 */
export function clampBean(g: number): number {
  if (!Number.isFinite(g)) return BEAN_MIN;
  return Math.min(BEAN_MAX, Math.max(BEAN_MIN, Math.round(g)));
}

export function calcRecipe(beanInput: number, serve: ServeTemp): CalcResult {
  const beanG = clampBean(beanInput);
  const rule = CALC_RULES[serve];
  const totalWaterG = beanG * rule.ratio;
  const bloomG = beanG * rule.bloomX;
  const rest = totalWaterG - bloomG;
  const each = Math.round(rest / 3);
  const pours = [each, each, rest - each * 2];

  const steps: CalcStep[] = [{ atSec: 0, label: '뜸 들이기', waterG: bloomG, cumulativeG: bloomG }];
  let cumulative = bloomG;
  pours.forEach((g, i) => {
    cumulative += g;
    steps.push({ atSec: rule.bloomSec + rule.intervalSec * i, label: `${i + 1}차`, waterG: g, cumulativeG: cumulative });
  });

  return {
    serve,
    beanG,
    ratio: rule.ratio,
    totalWaterG,
    steps,
    totalSec: rule.bloomSec + rule.intervalSec * 2 + CALC_DRAWDOWN_SEC, // 3차 시각 + 드로다운
  };
}

/** 계산 결과를 앱의 레시피 모양으로 — 타이머·기록·저장이 그대로 받는다 */
export function calcToRecipe(result: CalcResult): Recipe {
  const { serve, beanG, totalWaterG, steps, totalSec } = result;
  const rule = CALC_RULES[serve];
  const ice = serve === 'ice';
  return {
    id: `calc-ansta-${serve}-${beanG}`,
    title: `안스타 기준 ${ice ? '아이스' : '핫'} (${beanG}g)`,
    category: 'drip',
    dripperType: 'etc',
    serve,
    roast: 'any',
    tag: '계산기',
    author: CALC_SOURCE.author,
    youtubeUrl: CALC_SOURCE.url,
    beanG,
    waterG: totalWaterG,
    tempC: CALC_TEMP_C,
    grind: CALC_GRIND,
    gear: '핸드드립 드리퍼',
    totalSec,
    steps: steps.map((s, i) => ({
      atSec: s.atSec,
      waterG: s.waterG,
      label: s.label,
      hint: i === 0 ? `원두의 ${rule.bloomX}배 · ${rule.bloomSec}초 대기` : `누적 ${s.cumulativeG}g`,
      // 원본이 아이스에서만 붓는 방식을 말한다: 최대한 가늘고 천천히
      ...(ice ? { pour: { flow: 'thin' as const, pace: 'slow' as const } } : {}),
    })),
    note: `1:${rule.ratio} · 뜸 원두×${rule.bloomX} · 나머지 3등분. 끝 시각은 원본에 없어 3차 뒤 ${CALC_DRAWDOWN_SEC}초로 잡았습니다.`,
    ...(ice ? { pourSource: `${CALC_SOURCE.author} — ${CALC_SOURCE.title}` } : {}),
    ...(ice ? { finishing: { note: '얼음 없이 서버에 내린 뒤, 얼음을 가득 채운 잔에 부어 완성' } } : {}),
  };
}
