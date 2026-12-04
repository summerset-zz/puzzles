import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';

// 主题变量表（按需引入；将来加新主题就在这里多 import 一个 css）
import './styles/themes/wow.css';
// 全站基础样式 + 谜题面板组件样式
import './styles/base.css';

createApp(App).use(createPinia()).use(router).mount('#app');
