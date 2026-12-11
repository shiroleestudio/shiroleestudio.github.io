import { useEffect, useState } from 'react';
import type { TeaRecipe } from './types';
import { KEYS, STORAGE_ERROR_EVENT } from './lib/storage';
import { isTeaRecipe, sanitizeList } from './lib/validate';
import { DEFAULT_THEME, THEME_OPTIONS, type ThemePref, applyTheme } from './lib/theme';
import { usePersistentState } from './hooks/usePersistentState';
import { useServiceWorkerUpdate } from './hooks/useServiceWorkerUpdate';
import { MascotFace } from './components/Mascot';
import { Icon } from './components/Icon';
import { Modal } from './components/Modal';
import { TeaView } from './components/TeaView';

/**
 * 시로의 차 — 허브의 /tea/ (두호 2026-12-11: 차는 커피 앱 안이 아니라 스튜디오의 메뉴로 따로).
 *
 * 커피 앱과 소스를 같이 쓰되(이 폴더 apps/coffee), 진입점·저장소 앞머리('tea:')·서비스 워커가 따로다.
 * 그래서 커피 앱의 초기화·백업이 차 데이터를 건드리지 않고, 테마도 앱마다 따로 기억한다.
 * 앞으로(2026-11-25 구조안·2026-12-11 '도감'): 찻잎 보관함, 차 기록, 배움·도감 글.
 */
let droppedOnLoad = 0;
const keepTeas = (raw: unknown): TeaRecipe[] => {
  const r = sanitizeList(raw, isTeaRecipe);
  droppedOnLoad += r.dropped;
  return r.items;
};

interface TeaBackup {
  app: 'tea';
  version: 1;
  exportedAt: string;
  teas: TeaRecipe[];
}

export default function TeaApp() {
  const [teas, setTeas] = usePersistentState<TeaRecipe[]>(KEYS.teaRecipes, [], keepTeas);
  const [theme, setTheme] = usePersistentState<ThemePref>(KEYS.theme, DEFAULT_THEME);
  const [soundOn, setSoundOn] = usePersistentState<boolean>(KEYS.soundOn, true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dropped] = useState(() => droppedOnLoad);
  const [storageFailed, setStorageFailed] = useState(false);
  const swUpdated = useServiceWorkerUpdate();
  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => {
    const onError = () => setStorageFailed(true);
    window.addEventListener(STORAGE_ERROR_EVENT, onError);
    return () => window.removeEventListener(STORAGE_ERROR_EVENT, onError);
  }, []);

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-20 border-b border-line bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* 시로 — 커피 앱·연표와 같은 얼굴. TODO(character-sheet) */}
            <MascotFace size={40} className="drop-shadow-[0_2px_3px_rgb(58_42_36_/_0.18)]" />
            <div className="leading-none">
              <p className="eyebrow text-[9.5px] text-tea">Tea Room</p>
              <h1 className="hand mt-0.5 text-[24px] leading-none tracking-tight text-ink">시로의 차</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="../coffee/"
              className="rounded-full border border-line bg-card px-3 py-2 text-xs font-bold text-ink-soft hover:text-ink"
            >
              커피
            </a>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="설정"
              className="grid h-10 w-10 place-items-center rounded-full border border-line bg-card text-ink-soft shadow-card hover:text-ink"
            >
              <Icon name="leaf" size={18} />
            </button>
          </div>
        </div>
      </header>

      {(storageFailed || dropped > 0 || swUpdated) && (
        <div className="mx-auto max-w-4xl space-y-2 px-5 pt-4 text-sm">
          {storageFailed && (
            <p role="alert" className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 font-semibold text-danger">
              저장이 되지 않습니다. 시크릿 모드이거나 저장 공간이 찼을 수 있습니다 — 설정에서 백업을 내보내 두세요.
            </p>
          )}
          {dropped > 0 && (
            <p role="alert" className="rounded-xl border border-line bg-card px-4 py-3 text-ink">
              저장된 차 {dropped}개의 모양이 맞지 않아 건너뛰었습니다.
            </p>
          )}
          {swUpdated && (
            <p className="flex items-center justify-between gap-3 rounded-xl border border-tea/25 bg-tea-soft px-4 py-2.5">
              <span className="font-semibold text-ink">새 버전이 준비됐습니다.</span>
              <button type="button" onClick={() => location.reload()} className="rounded-lg bg-tea px-3 py-1.5 text-xs font-bold text-on-tea">
                새로고침
              </button>
            </p>
          )}
        </div>
      )}

      <main className="mx-auto max-w-4xl px-5 pt-5">
        <TeaView
          teas={teas}
          soundOn={soundOn}
          onSave={(tea) =>
            setTeas((prev) => (prev.some((t) => t.id === tea.id) ? prev.map((t) => (t.id === tea.id ? tea : t)) : [...prev, tea]))
          }
          onDelete={(id) => setTeas((prev) => prev.filter((t) => t.id !== id))}
        />
      </main>

      {settingsOpen && (
        <TeaSettings
          onClose={() => setSettingsOpen(false)}
          theme={theme}
          onThemeChange={setTheme}
          soundOn={soundOn}
          onSoundChange={setSoundOn}
          teas={teas}
          onImport={(incoming) =>
            setTeas((prev) => {
              const byId = new Map(prev.map((t) => [t.id, t]));
              incoming.forEach((t) => byId.set(t.id, t));
              return [...byId.values()];
            })
          }
        />
      )}
    </div>
  );
}

function TeaSettings({
  onClose,
  theme,
  onThemeChange,
  soundOn,
  onSoundChange,
  teas,
  onImport,
}: {
  onClose: () => void;
  theme: ThemePref;
  onThemeChange: (t: ThemePref) => void;
  soundOn: boolean;
  onSoundChange: (on: boolean) => void;
  teas: TeaRecipe[];
  onImport: (teas: TeaRecipe[]) => void;
}) {
  const [message, setMessage] = useState<string | null>(null);

  const exportJSON = () => {
    const backup: TeaBackup = { app: 'tea', version: 1, exportedAt: new Date().toISOString(), teas };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
    a.download = `shiro-tea-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importJSON = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as Partial<TeaBackup>;
      const raw = Array.isArray(parsed.teas) ? parsed.teas : [];
      const ok = raw.filter(isTeaRecipe);
      if (!ok.length) throw new Error('읽을 수 있는 차가 없습니다');
      onImport(ok);
      setMessage(`차 ${ok.length}개를 불러왔습니다.` + (raw.length > ok.length ? ` ${raw.length - ok.length}개는 건너뛰었습니다.` : ''));
    } catch (e) {
      setMessage(`불러오기 실패: ${e instanceof Error ? e.message : '알 수 없는 오류'}`);
    }
  };

  return (
    <Modal open onClose={onClose} label="설정">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-tea-soft px-5 py-4">
        <h2 className="hand text-[22px] leading-none text-ink">설정</h2>
        <button type="button" onClick={onClose} aria-label="닫기" className="rounded-full bg-card p-2 text-ink-soft hover:bg-well">
          <Icon name="close" size={18} />
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-5">
        <section>
          <h3 className="text-xs font-bold tracking-wider text-ink-soft uppercase">화면</h3>
          <div role="radiogroup" aria-label="화면 테마" className="mt-2 grid grid-cols-3 gap-1.5">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={theme === opt.id}
                onClick={() => onThemeChange(opt.id)}
                className={`rounded-full border px-2 py-2.5 text-sm font-bold transition ${
                  theme === opt.id ? 'border-tea bg-tea-soft text-tea-deep' : 'border-line bg-card text-ink-soft hover:bg-well'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>
        <section>
          <h3 className="text-xs font-bold tracking-wider text-ink-soft uppercase">소리</h3>
          <button
            type="button"
            role="switch"
            aria-checked={soundOn}
            onClick={() => onSoundChange(!soundOn)}
            className="mt-2 flex w-full items-center justify-between rounded-xl border border-line bg-card px-4 py-3 text-sm text-ink"
          >
            탕이 끝나면 소리로 알리기
            <span className={`font-bold ${soundOn ? 'text-tea' : 'text-ink-soft'}`}>{soundOn ? '켬' : '끔'}</span>
          </button>
        </section>
        <section>
          <h3 className="text-xs font-bold tracking-wider text-ink-soft uppercase">백업</h3>
          <p className="mt-1 text-xs text-ink-soft">차 레시피는 이 브라우저에만 저장됩니다. 가끔 파일로 내보내 두세요.</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" onClick={exportJSON} className="rounded-xl border border-line bg-card px-3 py-2.5 text-sm font-bold text-ink hover:bg-well">
              내보내기
            </button>
            <label className="cursor-pointer rounded-xl border border-line bg-card px-3 py-2.5 text-center text-sm font-bold text-ink hover:bg-well">
              불러오기
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importJSON(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          {message && <p className="mt-2 text-sm text-ink">{message}</p>}
        </section>
      </div>
    </Modal>
  );
}
