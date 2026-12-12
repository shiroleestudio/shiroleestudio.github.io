/**
 * 스튜디오 허브의 머리말. 커피·차는 허브 메뉴의 한 칸이라(두호 2026-12-11) 허브 페이지와 같은 메뉴를 위에 둔다.
 * 허브 페이지들의 <header> 마크업(assets/site.css)과 같은 차례·같은 주소다 — 허브 메뉴를 바꾸면 여기도 바꾼다.
 * 색은 앱 토큰으로 써서 앱의 라이트/다크 설정을 따른다.
 */
type Here = 'coffee' | 'tea';

const LINKS: { href: string; label: string; here?: Here }[] = [
  { href: '../works/', label: '만드는 것' },
  { href: '../coffee/index.html', label: '커피', here: 'coffee' },
  { href: '../tea/', label: '차', here: 'tea' },
  { href: '../news/', label: '소식' },
  { href: '../about/', label: '시로 이야기' },
  { href: '../support/', label: '문의' },
];

export function HubHeader({ here }: { here: Here }) {
  return (
    <div className="border-b border-line bg-canvas">
      <div className="mx-auto flex max-w-4xl flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 py-3">
        <a href="../" className="text-[17px] font-semibold text-ink no-underline">
          이시로스튜디오
          <small className="eyebrow block text-[11px] font-normal">shiroleestudio · 아기토끼 시로</small>
        </a>
        <nav aria-label="주 메뉴" className="flex flex-wrap gap-x-4 gap-y-1">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              aria-current={l.here === here ? 'page' : undefined}
              className={`py-1 text-sm no-underline ${
                l.here === here ? 'border-b border-ink font-bold text-ink' : 'text-ink-soft hover:text-ink'
              }`}
            >
              {l.label}
            </a>
          ))}
        </nav>
      </div>
    </div>
  );
}

/** 허브 꼬리말 — 허브 페이지들의 <footer> 와 같은 내용·주소. 허브 꼬리말을 바꾸면 여기도 바꾼다. */
export function HubFooter() {
  const site: [string, string][] = [
    ['../works/', '만드는 것'],
    ['../news/', '소식'],
    ['../about/', '시로 이야기'],
    ['../support/', '자주 묻는 질문·문의'],
    ['../privacy/', '개인정보처리방침'],
  ];
  const out: [string, string][] = [
    ['https://www.youtube.com/@shiroleebunny', 'YouTube'],
    ['https://github.com/shiroleestudio', 'GitHub'],
    ['../feed.xml', 'RSS 소식 받기'],
    ['mailto:shiroleestudio@gmail.com', 'shiroleestudio@gmail.com'],
  ];
  return (
    <footer className="mt-12 border-t border-line bg-well py-7 text-xs text-ink-soft">
      <div className="mx-auto grid max-w-4xl grid-cols-2 gap-6 px-5 leading-7 sm:grid-cols-3">
        <div className="col-span-2 sm:col-span-1">
          <span className="hand text-base text-ink">이시로스튜디오</span>
          <br />
          아기토끼 · 커피 · 우주 · 원목
          <br />© 2026 SHIROLEESTUDIO
        </div>
        {[site, out].map((list, i) => (
          <ul key={i}>
            {list.map(([href, label]) => (
              <li key={href}>
                <a href={href} rel={href.startsWith('http') ? 'noopener' : undefined} className="hover:text-ink hover:underline">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </footer>
  );
}

/**
 * 허브 문서 페이지의 머리(빵부스러기 + 명조 제목)와 같은 모양. 앱의 자체 머리줄을 대신한다(두호 2026-12-12:
 * 허브 안에 들어온 앱이니 따로 노는 머리말·꼬리말은 없앤다). 설정은 제목 줄 오른쪽의 글자 단추.
 */
export function PageHead({
  title,
  onSettings,
  settingsLabel = '설정',
  children,
}: {
  title: string;
  onSettings: () => void;
  settingsLabel?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-4xl px-5 pt-6">
      <p className="text-xs tracking-wide text-ink-soft">
        <a href="../" className="underline decoration-line-strong underline-offset-4 hover:text-ink">
          처음
        </a>{' '}
        / {title}
      </p>
      <div className="mt-2 flex items-baseline justify-between gap-3">
        <h1 className="hand text-[28px] leading-tight text-ink">{title}</h1>
        <button
          type="button"
          onClick={onSettings}
          aria-label={settingsLabel}
          title={settingsLabel}
          className="shrink-0 text-sm text-ink-soft underline decoration-line-strong underline-offset-4 hover:text-ink"
        >
          설정
        </button>
      </div>
      {children}
    </div>
  );
}
