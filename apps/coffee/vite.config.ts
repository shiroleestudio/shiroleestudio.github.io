import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build:single` emits one self-contained .html file, so the app can still
// be copied to a phone and opened from the filesystem — the way v1 was used.
// `npm run build` is the hosted build (GitHub Pages): it adds the web manifest and a
// service worker so the hosted copy installs to the home screen and opens offline.
const single = process.env.SINGLE_FILE === '1';
// `APP=tea` 면 차 앱(허브의 /tea/)을 빌드한다. 소스는 같고 진입점(tea/index.html → src/tea-main.tsx),
// 공개 파일(tea-public/), 출력(../../tea), 캐시 이름 앞머리('tea-')가 다르다. `npm run build` 가 둘 다 빌드한다.
const tea = process.env.APP === 'tea';
const here = fileURLToPath(new URL('.', import.meta.url));
const publicDir = join(here, tea ? 'tea-public' : 'public');

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

/**
 * Replace each placeholder exactly once, or fail the build. A placeholder that silently
 * stays in sw.js leaves a worker that throws on load, and offline quietly stops working.
 */
function fill(template: string, values: Record<string, string>): string {
  let out = template;
  for (const [token, value] of Object.entries(values)) {
    const count = out.split(token).length - 1;
    if (count !== 1) throw new Error(`sw.template.js: expected "${token}" once, found ${count}`);
    out = out.replace(token, () => value);
  }
  return out;
}

/** Web manifest link + a service worker that precaches exactly what this build emitted. */
function pwa(): Plugin {
  return {
    name: 'mcr-pwa',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: () => [
      { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' },
      { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './icons/apple-touch-icon.png' }, injectTo: 'head' },
    ],
    generateBundle(_, bundle) {
      const publicFiles = listFiles(publicDir).map((p) => relative(publicDir, p).split('\\').join('/'));
      const files = [...new Set(['index.html', ...Object.keys(bundle), ...publicFiles])].sort();

      // Version changes whenever any shipped byte changes, so clients drop the old cache.
      const hash = createHash('sha256');
      for (const name of files) {
        hash.update(name);
        const out = bundle[name];
        if (out) hash.update(out.type === 'asset' ? out.source : out.code);
        else if (publicFiles.includes(name)) hash.update(readFileSync(join(publicDir, name)));
      }

      const cachePrefix = tea ? 'tea-' : 'mcr-';
      const source = fill(readFileSync(join(here, 'pwa/sw.template.js'), 'utf8'), {
        "'mcr-{{VERSION}}'": `'${cachePrefix}${hash.digest('hex').slice(0, 12)}'`,
        '/* {{PRECACHE}} */ []': JSON.stringify(['./', ...files.map((f) => `./${f}`)], null, 2),
      });
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  base: './',
  ...(tea ? { root: join(here, 'tea') } : {}),
  publicDir,
  plugins: [react(), tailwindcss(), ...(single ? [viteSingleFile()] : [pwa()])],
  define: { __PWA__: JSON.stringify(!single) },
  // 호스팅 빌드는 허브 저장소의 /coffee/ 로 바로 낸다 (허브는 빌드 없이 main 을 그대로 Pages 로 올린다).
  // 단일 HTML 빌드는 build:single 스크립트의 --outDir dist-single 이 이 값을 덮어쓴다.
  build: { target: 'es2020', outDir: join(here, tea ? '../../tea' : '../../coffee'), emptyOutDir: true },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
