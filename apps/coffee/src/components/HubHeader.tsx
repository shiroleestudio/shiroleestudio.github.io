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
