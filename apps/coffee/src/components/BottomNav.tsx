export type View = 'calc' | 'recipes' | 'logs' | 'beans';

interface Props {
  view: View;
  onChange: (view: View) => void;
  /** 탭 옆에 붙는 개수 (기록 수, 쓰는 중인 원두 수) */
  counts: Partial<Record<View, number>>;
}

// 첫 화면은 계산기(두호 2026-12-11). 차는 이 앱이 아니라 허브의 /tea/ 에 따로 있다.
const TABS: { id: View; label: string }[] = [
  { id: 'calc', label: '계산기' },
  { id: 'recipes', label: '레시피' },
  { id: 'logs', label: '기록' },
  { id: 'beans', label: '원두' },
];

/**
 * 커피 안의 화면 전환 — 제목 아래 한 줄, 허브 메뉴와 같은 글자 탭(지금 화면은 밑줄).
 * 예전에는 화면 아래 고정 탭 바였으나, 허브 안에 들어오며 허브 페이지 모양에 맞춰 올렸다(두호 2026-12-12).
 * 파일 이름은 예전 그대로 BottomNav.
 */
export function BottomNav({ view, onChange, counts }: Props) {
  return (
    <nav aria-label="화면" className="mt-3 flex gap-5 border-b border-line">
      {TABS.map((t) => {
        const active = view === t.id;
        const count = counts[t.id];
        return (
          <button
            key={t.id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onChange(t.id)}
            className={`-mb-px border-b-2 pt-1 pb-2 text-[15px] transition ${
              active ? 'border-ink font-bold text-ink' : 'border-transparent text-ink-soft hover:text-ink'
            }`}
          >
            {t.label}
            {count !== undefined && count > 0 && <span className="ml-1 num opacity-70">{count}</span>}
          </button>
        );
      })}
    </nav>
  );
}
