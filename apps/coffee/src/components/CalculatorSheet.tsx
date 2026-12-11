import { useMemo, useState } from 'react';
import type { Recipe, ServeTemp } from '../types';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { formatSec } from '../lib/brew';
import {
  BEAN_MAX,
  BEAN_MIN,
  CALC_DRAWDOWN_SEC,
  CALC_GRIND,
  CALC_RULES,
  CALC_SOURCE,
  CALC_TEMP_C,
  calcRecipe,
  calcToRecipe,
  clampBean,
} from '../lib/calculator';

interface Props {
  onClose: () => void;
  /** 계산한 레시피로 상세(타이머)를 연다 — 저장하지 않는다 */
  onBrew: (recipe: Recipe) => void;
  /** 내 레시피로 저장하고 상세를 연다 */
  onSave: (recipe: Recipe) => void;
}

/**
 * 원두량 계산기 — 원두 g 과 HOT/ICE 만 고르면 안스타 기준 레시피의 물 양·시간표가 나온다.
 * 계산은 전부 `lib/calculator.ts`. 이 화면은 보여 주고 넘겨 주기만 한다.
 */
export function CalculatorSheet({ onClose, onBrew, onSave }: Props) {
  const [beanG, setBeanG] = useState(15);
  const [serve, setServe] = useState<ServeTemp>('hot');
  const [draft, setDraft] = useState('15');
  const result = useMemo(() => calcRecipe(beanG, serve), [beanG, serve]);
  const rule = CALC_RULES[serve];

  const setBean = (g: number) => {
    const v = clampBean(g);
    setBeanG(v);
    setDraft(String(v));
  };

  return (
    <Modal open onClose={onClose} label="원두량 계산기">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-card px-5 py-4">
        <div className="leading-none">
          <p className="eyebrow text-[11px]">Ratio Calculator</p>
          <h2 className="hand mt-1 text-[22px] leading-none text-ink">원두량 계산기</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="닫기" className="rounded-full bg-well p-2 text-ink-soft hover:bg-line">
          <Icon name="close" size={18} />
        </button>
      </header>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-5">
        {/* 입력: 원두 g + HOT/ICE */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="calc-bean" className="text-sm font-bold text-ink">
              원두
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBean(beanG - 1)}
                disabled={beanG <= BEAN_MIN}
                aria-label="원두 1g 줄이기"
                className="grid h-11 w-11 place-items-center rounded-full border border-line bg-card text-xl font-bold text-ink disabled:opacity-40"
              >
                −
              </button>
              <div className="flex items-baseline gap-1">
                <input
                  id="calc-bean"
                  type="number"
                  inputMode="numeric"
                  min={BEAN_MIN}
                  max={BEAN_MAX}
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    const n = Number(e.target.value);
                    if (e.target.value !== '' && n >= BEAN_MIN && n <= BEAN_MAX) setBeanG(clampBean(n));
                  }}
                  onBlur={() => setBean(Number(draft))}
                  className="num w-16 rounded-lg border border-line bg-card px-2 py-1.5 text-center text-2xl text-ink"
                />
                <span className="text-sm text-ink-soft">g</span>
              </div>
              <button
                type="button"
                onClick={() => setBean(beanG + 1)}
                disabled={beanG >= BEAN_MAX}
                aria-label="원두 1g 늘리기"
                className="grid h-11 w-11 place-items-center rounded-full border border-line bg-card text-xl font-bold text-ink disabled:opacity-40"
              >
                +
              </button>
            </div>
          </div>

          <div role="radiogroup" aria-label="핫 또는 아이스" className="grid grid-cols-2 gap-2">
            {(['hot', 'ice'] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={serve === s}
                onClick={() => setServe(s)}
                className={`rounded-xl border-2 px-3 py-2.5 text-sm font-bold transition ${
                  serve === s ? 'border-crema bg-crema-soft text-crema-deep' : 'border-line bg-card text-ink-soft hover:bg-well'
                }`}
              >
                <span className={s === 'hot' ? 'text-hot' : 'text-ice'}>{s === 'hot' ? 'HOT' : 'ICE'}</span>
                <span className="ml-1.5 font-semibold">
                  1:{CALC_RULES[s].ratio}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* 요약: 총 물 · 온도 · 분쇄 */}
        <section aria-label="요약" className="grid grid-cols-3 gap-2 rounded-xl bg-well p-3 text-center">
          <div>
            <p className="text-xs text-ink-faint">총 물</p>
            <p className="num mt-0.5 text-xl text-crema-deep" aria-live="polite">
              {result.totalWaterG}g
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-faint">물 온도</p>
            <p className="num mt-0.5 text-xl text-ink">{CALC_TEMP_C}℃</p>
          </div>
          <div>
            <p className="text-xs text-ink-faint">끝</p>
            <p className="num mt-0.5 text-xl text-ink">{formatSec(result.totalSec)}</p>
          </div>
        </section>

        {/* 시간표 */}
        <section aria-label="시간표">
          <h3 className="text-xs font-bold tracking-wider text-ink-soft uppercase">시간표</h3>
          <ol className="mt-2 space-y-1.5">
            {result.steps.map((s, i) => (
              <li key={s.label} className="flex items-center gap-3 rounded-xl bg-well px-3.5 py-2.5">
                <span className="num w-12 shrink-0 text-base text-ink-soft">{formatSec(s.atSec)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-ink">{s.label}</span>
                  {i === 0 && (
                    <span className="block text-xs text-ink-soft">
                      원두×{rule.bloomX} · {rule.bloomSec}초 대기
                    </span>
                  )}
                </span>
                <span className="num shrink-0 text-lg text-crema-deep">+{s.waterG}g</span>
                <span className="num w-14 shrink-0 text-right text-sm text-ink-soft">{s.cumulativeG}g</span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-ink-soft">
            오른쪽 끝은 저울에 찍혀야 할 누적량입니다. 끝 시각은 원본에 없어 3차 뒤 {CALC_DRAWDOWN_SEC}초로 잡았습니다.
          </p>
        </section>

        <section className="space-y-1.5 text-sm text-ink-soft">
          <p>
            <span className="font-bold text-ink">분쇄</span> {CALC_GRIND}
          </p>
          {serve === 'ice' ? (
            <p>
              <span className="font-bold text-ink">아이스</span> 얼음 없이 서버에 진하게 내리고, 물줄기는 최대한 가늘고
              천천히. 다 내린 뒤 얼음을 가득 채운 잔에 붓습니다.
            </p>
          ) : (
            <p>
              <span className="font-bold text-ink">핫</span> 보통 속도로 붓습니다.
            </p>
          )}
        </section>

        {/* 맛 조정 — 원본의 조정 요령을 짧게 */}
        <section aria-label="맛 조정" className="rounded-xl border border-line bg-card p-4 text-sm text-ink-soft">
          <h3 className="text-xs font-bold tracking-wider text-ink-soft uppercase">맛이 아쉬우면</h3>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>밋밋하고 연하면 더 가늘게 갈거나 물 온도를 올립니다.</li>
            <li>끝맛이 쓰고 떫으면 더 굵게 갈거나 물 온도를 내립니다.</li>
            <li>향과 산미를 살리려면 1차를, 단맛과 부드러움을 원하면 2차를 늘립니다. 3차를 늘리면 떫어지기 쉽습니다.</li>
          </ul>
        </section>

        <p className="text-xs text-ink-soft">
          출처: {CALC_SOURCE.author} 채널 「{CALC_SOURCE.title}」 ·{' '}
          <a href={CALC_SOURCE.url} target="_blank" rel="noopener noreferrer" className="underline">
            영상
          </a>
        </p>
      </div>

      <footer className="grid shrink-0 grid-cols-2 gap-2 border-t border-line bg-card px-5 py-3">
        <button
          type="button"
          onClick={() => onSave(calcToRecipe(result))}
          className="rounded-xl border border-line bg-card px-3 py-3 text-sm font-bold text-ink hover:bg-well"
        >
          내 레시피로 저장
        </button>
        <button
          type="button"
          onClick={() => onBrew(calcToRecipe(result))}
          className="rounded-xl bg-crema px-3 py-3 text-sm font-bold text-on-crema hover:opacity-90"
        >
          이대로 내리기
        </button>
      </footer>
    </Modal>
  );
}
