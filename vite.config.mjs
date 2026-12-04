import { defineConfig } from 'vite';

/**
 * 只在开发时使用。
 *
 * 正式产物请用 `yarn build`（rollup + tsc → ES5）。
 * 这里不能用 `vite build`：Vite 的语法降级走 esbuild，而 esbuild 最低只到 ES2015，
 * 无法产出 ES5。
 */
export default defineConfig({
  root: '.',
  base: './',
  server: {
    port: 5180,
    strictPort: true,
  },
  build: {
    target: 'es2018',
    outDir: 'dist-preview',
  },
});
