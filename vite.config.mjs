import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

/** 每次构建一个 id：前端拿它和 version.json 比对，就知道自己是不是旧版本。 */
const BUILD_ID = String(Date.now());

/** 把 version.json 一起打包出去（部署后前端靠它发现「站点更新了」）。 */
function versionFile() {
  return {
    name: 'puzzles-version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source:
          JSON.stringify(
            { version: pkg.version, buildId: BUILD_ID, builtAt: new Date().toISOString() },
            null,
            2
          ) + '\n',
      });
    },
  };
}

/**
 * GitHub Pages 部署：
 * - base 用相对路径，仓库站点（/repo/）和用户站点（/）都能用。
 * - 路由用 hash 模式（见 src/router），所以不需要 404.html 回退。
 * - __BUILD_ID__ 供 src/update.ts 的版本更新守卫使用。
 */
export default defineConfig({
  base: './',
  plugins: [vue(), versionFile()],
  define: {
    __BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  server: {
    port: 5180,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
