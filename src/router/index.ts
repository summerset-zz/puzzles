import { createRouter, createWebHashHistory } from 'vue-router';

/**
 * GitHub Pages 用 hash 路由：不需要 404.html 回退，任何静态托管都能直接跑。
 * 路由表先给一个合理的默认值，后续可以随意调整。
 */
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/pack' },
    { path: '/pack', name: 'pack', component: () => import('../views/PackView.vue') },
    { path: '/lights', name: 'lights', component: () => import('../views/LightsView.vue') },
    { path: '/flowers', name: 'flowers', component: () => import('../views/FlowersView.vue') },
    { path: '/pipes', name: 'pipes', component: () => import('../views/PipesView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/pack' },
  ],
});

export default router;
