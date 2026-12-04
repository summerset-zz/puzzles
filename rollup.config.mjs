import fs from 'node:fs';
import path from 'node:path';
import typescript from '@rollup/plugin-typescript';
import terser from '@rollup/plugin-terser';

const PKG = 'warcraftwiki-puzzlesolver';
const pkg = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

/**
 * 把 style.css 原样作为独立资源输出，并在 JS 里附上「期望的文件名」注释。
 * 不注入 <style>：维基那边由页面自己 <link> 引入，方便覆盖样式。
 */
function emitCss() {
  return {
    name: 'emit-css',
    generateBundle() {
      const file = path.resolve('src/style.css');
      this.emitFile({
        type: 'asset',
        fileName: `${PKG}.css`,
        source: fs.readFileSync(file, 'utf8'),
      });
    },
  };
}

const banner = `/*! ${PKG} v${pkg.version} | MIT | 需要配套的 ${PKG}.css */`;

export default {
  input: 'src/index.ts',
  output: {
    file: `dist/${PKG}.js`,
    format: 'iife',
    name: 'WCWPuzzleSolver',
    exports: 'named',
    banner,
    sourcemap: false,
  },
  plugins: [
    typescript({
      tsconfig: './tsconfig.build.json',
    }),
    emitCss(),
    terser({
      format: { comments: /^!/ },
      compress: { passes: 2 },
    }),
  ],
};
