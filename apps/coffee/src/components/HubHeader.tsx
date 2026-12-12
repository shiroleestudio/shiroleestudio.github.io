/**
 * 허브 페이지의 머리말·꼬리말·문서 머리를 커피·차 앱에 그대로 옮긴 것(두호 2026-12-12: 허브 안의 앱이니 따로 놀면 안 된다).
 * 마크업은 허브 페이지(news/index.html 등)의 <header>·<footer>·.crumbs·h1 과 같은 차례·같은 주소이고,
 * 모양은 src/index.css 끝의 `hub-*` 클래스가 assets/site.css 의 값을 그대로 옮겨 그린다.
 * 허브 메뉴·꼬리말·site.css 를 바꾸면 여기와 index.css 를 함께 바꾸고 다시 빌드한다.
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
    <header className="hub-header">
      <div className="hub-wrap">
        <a className="hub-brand hub-serif" href="../">
          이시로스튜디오<small>shiroleestudio · 아기토끼 시로</small>
        </a>
        <nav aria-label="주 메뉴" className="hub-nav">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} aria-current={l.here === here ? 'page' : undefined}>
              {l.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}

const SITE: [string, string][] = [
  ['../works/', '만드는 것'],
  ['../news/', '소식'],
  ['../about/', '시로 이야기'],
  ['../support/', '자주 묻는 질문·문의'],
  ['../privacy/', '개인정보처리방침'],
];
const OUT: [string, string][] = [
  ['https://www.youtube.com/@shiroleebunny', 'YouTube'],
  ['https://github.com/shiroleestudio', 'GitHub'],
  ['../feed.xml', 'RSS 소식 받기'],
  ['mailto:shiroleestudio@gmail.com', 'shiroleestudio@gmail.com'],
];

/** 허브 꼬리말 — 허브 페이지들의 <footer> 와 같은 내용·주소. */
export function HubFooter() {
  return (
    <footer className="hub-footer">
      <div className="hub-wrap">
        <div>
          <span className="hub-serif hub-foot-brand">이시로스튜디오</span>
          <br />
          아기토끼 · 커피 · 우주 · 원목
          <br />© 2026 SHIROLEESTUDIO
        </div>
        {[SITE, OUT].map((list, i) => (
          <ul key={i} className="hub-foot-links">
            {list.map(([href, label]) => (
              <li key={href}>
                <a href={href} rel={href.startsWith('http') ? 'noopener' : undefined}>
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
 * 허브 문서 페이지의 머리(빵부스러기 + 명조 제목). 설정은 제목 줄 오른쪽의 글자 단추.
 * children 은 제목 아래 — 커피는 화면 단추 줄(BottomNav)을 둔다.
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
    <div className="hub-wrap hub-doc">
      <p className="hub-crumbs">
        <a href="../">처음</a> / {title}
      </p>
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="hub-h1 hub-serif">{title}</h1>
        <button type="button" onClick={onSettings} aria-label={settingsLabel} title={settingsLabel} className="hub-link">
          설정
        </button>
      </div>
      {children}
    </div>
  );
}
