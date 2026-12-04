import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

/**
 * GitHub Pages 部署：
 * - base 用相对路径，仓库站点（/repo/）和用户站点（/）都能用。
 * - 路由用 hash 模式（见 src/router），所以不需要 404.html 回退。
 */
export default defineConfig({
  base: './',
  plugins: [vue()],
  server: {
    port: 5180,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
