import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import TeaApp from './TeaApp';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';
import { setStoragePrefix } from './lib/storage';
import { applyStoredTheme } from './lib/theme';

// 차 앱 진입점 (허브의 /tea/). 저장소 앞머리를 먼저 바꿔야 아래의 모든 읽기·쓰기가 'tea:' 로 간다.
setStoragePrefix('tea:');
applyStoredTheme();

const container = document.getElementById('root');
if (!container) throw new Error('#root 를 찾을 수 없습니다');

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <TeaApp />
    </ErrorBoundary>
  </StrictMode>,
);

if (import.meta.env.PROD && __PWA__ && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* 등록 실패해도 앱은 그대로 쓸 수 있다 */
    });
  });
}
