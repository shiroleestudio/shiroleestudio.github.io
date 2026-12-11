import { useEffect, useState } from 'react';
import type { TeaRecipe, TeaStyle } from '../types';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { formatSec } from '../lib/brew';
import {
  TEA_STYLES,
  formatInfusions,
  parseInfusions,
  remainingSec,
  teaRatio,
  teaStyleLabel,
  totalSteepSec,
} from '../lib/tea';
import { beep, vibrate } from '../lib/sound';

interface Props {
  teas: TeaRecipe[];
  soundOn: boolean;
  onSave: (tea: TeaRecipe) => void;
  onDelete: (id: string) => void;
}

/**
 * 차 레시피 목록 — 차 앱(`TeaApp`, 허브의 /tea/)의 본문(두호 2026-12-11).
 *
 * 색은 `tea` 토큰(말차에 푸른빛을 섞은 색)으로 커피의 crema 와 구분한다. 기본 차 레시피는 없다 —
 * 출처 있는 수치만 넣는 원칙이라, 마시는 차를 사용자가 적는다. 레시피 하나 = 찻잎·물·온도 + 탕별 시간.
 * 상세에서 탕을 누르면 그 탕 시간만큼 카운트다운한다(시계 기준, `remainingSec`).
 * 앞으로(2026-11-25 구조안): 찻잎 보관함(Leaf), 차 기록, 배움 글.
 */
export function TeaView({ teas, soundOn, onSave, onDelete }: Props) {
  const [editing, setEditing] = useState<TeaRecipe | null | undefined>(undefined); // null = 새로 추가
  const [openId, setOpenId] = useState<string | null>(null);
  const open = teas.find((t) => t.id === openId);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3 px-1">
        <div className="flex items-end gap-2.5">
          <span className="ear-mark" aria-hidden="true" />
          <div className="leading-none">
            <p className="eyebrow text-[11px] text-tea">Recipes</p>
            <h2 className="hand mt-1 text-[22px] leading-none text-ink">차 레시피</h2>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setEditing(null)}
          className="flex items-center gap-1.5 rounded-full bg-tea px-3.5 py-2 text-sm font-bold text-on-tea hover:opacity-90"
        >
          <Icon name="plus" size={16} />
          차 추가
        </button>
      </div>

      {teas.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-tea/40 bg-tea-soft px-5 py-6 text-sm text-ink">
          <p className="font-bold text-tea-deep">아직 적어 둔 차가 없어요.</p>
          <p className="mt-1.5 text-ink-soft">
            마시는 차의 찻잎 양, 물 양과 온도, 탕마다 우리는 시간을 적어 두면 여기서 탕 타이머로 우릴 수 있어요. 가게
            안내나 포장지에 적힌 값을 옮기고, 어디서 가져왔는지도 함께 적어 두세요.
          </p>
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {teas.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setOpenId(t.id)}
              className="rounded-2xl border border-line bg-card p-4 text-left shadow-card transition hover:border-tea/50"
            >
              <span className="flex items-center gap-2">
                <span className="rounded-full bg-tea-soft px-2 py-0.5 text-xs font-bold text-tea-deep">
                  {teaStyleLabel(t.style)}
                </span>
                <span className="break-keep text-base font-bold text-ink">{t.title}</span>
              </span>
              <span className="num mt-2 block text-sm text-ink-soft">
                {t.leafG}g · {t.waterMl}ml · {t.tempC}℃ · {t.infusions.length}탕
              </span>
            </button>
          ))}
        </div>
      )}

      {open && (
        <TeaDetail
          key={open.id}
          tea={open}
          soundOn={soundOn}
          onClose={() => setOpenId(null)}
          onEdit={() => {
            setOpenId(null);
            setEditing(open);
          }}
          onDelete={() => {
            if (!window.confirm(`'${open.title}' 차 레시피를 지울까요?`)) return;
            onDelete(open.id);
            setOpenId(null);
          }}
        />
      )}

      {editing !== undefined && (
        <TeaForm
          initial={editing}
          onClose={() => setEditing(undefined)}
          onSave={(tea) => {
            onSave(tea);
            setEditing(undefined);
            setOpenId(tea.id);
          }}
        />
      )}
    </div>
  );
}

function TeaDetail({
  tea,
  soundOn,
  onClose,
  onEdit,
  onDelete,
}: {
  tea: TeaRecipe;
  soundOn: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  // 지금 우리는 탕: 몇 번째인지와 시작 시각
  const [running, setRunning] = useState<{ index: number; startedAt: number } | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [running]);

  const left = running ? remainingSec(tea.infusions[running.index] ?? 0, running.startedAt, now) : null;
  useEffect(() => {
    if (!running || left !== 0) return;
    if (soundOn) beep('finish');
    vibrate([200, 100, 200]);
    setDone((prev) => new Set(prev).add(running.index));
    setRunning(null);
  }, [left, running, soundOn]);

  const ratio = teaRatio(tea);

  return (
    <Modal open onClose={onClose} label={tea.title}>
      <header className="flex shrink-0 items-start justify-between gap-3 border-b border-line bg-tea-soft px-5 py-4">
        <div className="min-w-0">
          <p className="text-xs font-bold text-tea-deep">{teaStyleLabel(tea.style)}</p>
          <h2 className="mt-0.5 break-keep text-[20px] font-bold leading-tight text-ink">{tea.title}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="닫기" className="rounded-full bg-card p-2 text-ink-soft hover:bg-well">
          <Icon name="close" size={18} />
        </button>
      </header>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-5">
        <section aria-label="수치" className="grid grid-cols-4 gap-2 rounded-xl bg-well p-3 text-center">
          <div>
            <p className="text-xs text-ink-faint">찻잎</p>
            <p className="num mt-0.5 text-lg text-tea">{tea.leafG}g</p>
          </div>
          <div>
            <p className="text-xs text-ink-faint">물</p>
            <p className="num mt-0.5 text-lg text-ink">{tea.waterMl}ml</p>
          </div>
          <div>
            <p className="text-xs text-ink-faint">온도</p>
            <p className="num mt-0.5 text-lg text-ink">{tea.tempC}℃</p>
          </div>
          <div>
            <p className="text-xs text-ink-faint">비율</p>
            <p className="num mt-0.5 text-lg text-ink">{ratio ? `1:${ratio}` : '—'}</p>
          </div>
        </section>

        <section aria-label="탕">
          <div className="flex items-baseline justify-between">
            <h3 className="text-xs font-bold tracking-wider text-ink-soft uppercase">탕마다 우리는 시간</h3>
            <span className="num text-xs text-ink-soft">합 {formatSec(totalSteepSec(tea))}</span>
          </div>
          <p className="mt-1 text-xs text-ink-soft">물을 붓고 탕을 누르면 그 시간만큼 셉니다. 끝나면 따르세요.</p>
          <ol className="mt-2 space-y-1.5">
            {tea.infusions.map((sec, i) => {
              const isRunning = running?.index === i;
              const finished = done.has(i);
              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => setRunning(isRunning ? null : { index: i, startedAt: Date.now() })}
                    aria-pressed={isRunning}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left transition ${
                      isRunning ? 'bg-tea text-on-tea' : 'bg-well text-ink hover:bg-tea-soft'
                    }`}
                  >
                    <span className="w-12 shrink-0 text-sm font-bold">{i + 1}탕</span>
                    <span className="num flex-1 text-lg">{formatSec(sec)}</span>
                    {isRunning ? (
                      <span className="num text-2xl" aria-live="polite">
                        {formatSec(left ?? sec)}
                      </span>
                    ) : (
                      <span className={`text-xs font-bold ${finished ? 'text-tea' : 'text-ink-soft'}`}>
                        {finished ? '다 우렸어요' : '누르면 시작'}
                      </span>
                    )}
                    <Icon name={isRunning ? 'pause' : 'play'} size={16} className="shrink-0" />
                  </button>
                </li>
              );
            })}
          </ol>
        </section>

        {(tea.vessel || tea.note || tea.source) && (
          <section className="space-y-1.5 text-sm text-ink-soft">
            {tea.vessel && (
              <p>
                <span className="font-bold text-ink">다구</span> {tea.vessel}
              </p>
            )}
            {tea.note && <p className="whitespace-pre-line">{tea.note}</p>}
            {tea.source && <p className="text-xs">출처: {tea.source}</p>}
          </section>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-card px-3 py-2.5 text-sm font-bold text-ink hover:bg-well"
          >
            <Icon name="edit" size={16} />
            고치기
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-line bg-card px-3 py-2.5 text-sm font-bold text-danger hover:bg-danger-soft"
          >
            <Icon name="trash" size={16} />
            지우기
          </button>
        </div>
      </div>
    </Modal>
  );
}

function TeaForm({
  initial,
  onClose,
  onSave,
}: {
  initial: TeaRecipe | null;
  onClose: () => void;
  onSave: (tea: TeaRecipe) => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [style, setStyle] = useState<TeaStyle>(initial?.style ?? 'green');
  const [leafG, setLeafG] = useState(String(initial?.leafG ?? ''));
  const [waterMl, setWaterMl] = useState(String(initial?.waterMl ?? ''));
  const [tempC, setTempC] = useState(String(initial?.tempC ?? ''));
  const [infusionsText, setInfusionsText] = useState(initial ? formatInfusions(initial.infusions) : '');
  const [vessel, setVessel] = useState(initial?.vessel ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [source, setSource] = useState(initial?.source ?? '');

  const infusions = parseInfusions(infusionsText);
  const nums = [leafG, waterMl, tempC].map(Number);
  const numsOk = nums.every((n) => Number.isFinite(n) && n > 0) && [leafG, waterMl, tempC].every((v) => v.trim() !== '');
  const canSave = title.trim() !== '' && numsOk && infusions !== null;

  const field = 'w-full rounded-lg border border-line-strong bg-card px-3 py-2 text-sm text-ink';
  const label = 'text-xs font-bold text-ink-soft';

  return (
    <Modal open onClose={onClose} label={initial ? '차 레시피 고치기' : '차 추가'}>
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-tea-soft px-5 py-4">
        <h2 className="text-[20px] font-bold leading-none text-ink">{initial ? '차 레시피 고치기' : '차 추가'}</h2>
        <button type="button" onClick={onClose} aria-label="닫기" className="rounded-full bg-card p-2 text-ink-soft hover:bg-well">
          <Icon name="close" size={18} />
        </button>
      </header>

      <form
        className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!canSave || !infusions) return;
          const tea: TeaRecipe = {
            id: initial?.id ?? `tea-${Date.now().toString(36)}`,
            kind: 'tea',
            title: title.trim(),
            style,
            leafG: nums[0]!,
            waterMl: nums[1]!,
            tempC: nums[2]!,
            infusions,
          };
          // 빈 칸은 필드째 뺀다 (exactOptionalPropertyTypes)
          if (vessel.trim()) tea.vessel = vessel.trim();
          if (note.trim()) tea.note = note.trim();
          if (source.trim()) tea.source = source.trim();
          onSave(tea);
        }}
      >
        <label className="block space-y-1">
          <span className={label}>이름</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 동네 찻집 우롱" className={field} />
        </label>

        <div className="space-y-1">
          <span className={label}>종류</span>
          <div role="radiogroup" aria-label="종류" className="flex flex-wrap gap-1.5">
            {TEA_STYLES.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={style === s.id}
                onClick={() => setStyle(s.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  style === s.id ? 'border-tea bg-tea-soft text-tea-deep' : 'border-line bg-card text-ink-soft hover:bg-well'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="block space-y-1">
            <span className={label}>찻잎 (g)</span>
            <input value={leafG} onChange={(e) => setLeafG(e.target.value)} inputMode="decimal" className={`${field} num`} />
          </label>
          <label className="block space-y-1">
            <span className={label}>물 (ml)</span>
            <input value={waterMl} onChange={(e) => setWaterMl(e.target.value)} inputMode="numeric" className={`${field} num`} />
          </label>
          <label className="block space-y-1">
            <span className={label}>온도 (℃)</span>
            <input value={tempC} onChange={(e) => setTempC(e.target.value)} inputMode="numeric" className={`${field} num`} />
          </label>
        </div>

        <label className="block space-y-1">
          <span className={label}>탕마다 우리는 시간 (초, 쉼표로)</span>
          <input
            value={infusionsText}
            onChange={(e) => setInfusionsText(e.target.value)}
            placeholder="예: 30, 20, 40  (1:30 처럼 분:초도 됩니다)"
            className={`${field} num`}
          />
          {infusionsText.trim() !== '' && (
            <span className={`block text-xs ${infusions ? 'text-ink-soft' : 'text-danger'}`}>
              {infusions
                ? `${infusions.length}탕 · 합 ${formatSec(infusions.reduce((a, s) => a + s, 0))}`
                : '숫자(초)나 분:초를 쉼표로 나눠 적어 주세요.'}
            </span>
          )}
        </label>

        <label className="block space-y-1">
          <span className={label}>다구 (선택)</span>
          <input value={vessel} onChange={(e) => setVessel(e.target.value)} placeholder="예: 개완 120ml" className={field} />
        </label>
        <label className="block space-y-1">
          <span className={label}>메모 (선택)</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={field} />
        </label>
        <label className="block space-y-1">
          <span className={label}>출처 (선택)</span>
          <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="예: 포장지 안내, 가게 추천" className={field} />
        </label>

        <button
          type="submit"
          disabled={!canSave}
          className="w-full rounded-xl bg-tea px-3 py-3 text-sm font-bold text-on-tea hover:opacity-90 disabled:opacity-40"
        >
          저장
        </button>
      </form>
    </Modal>
  );
}
