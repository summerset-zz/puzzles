/// <reference types="vite/client" />

/** 构建时注入的构建 id（见 vite.config.mjs），用来和 version.json 比对。 */
declare const __BUILD_ID__: string;
