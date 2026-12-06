import { createRouter, createWebHashHistory } from 'vue-router';
import { reportChunkError } from '../update';

/**
 * 站点部署在 summerset-zz.github.io/puzzles，路由根即 puzzles。
 * 用 hash 模式，静态托管不需要 404.html 回退。
 *
 *   /                                  站点首页（模块列表）
 *   /wow-talebound                     魔兽世界：奇闻之境（模块首页）
 *   /wow-talebound/{bloodcreate,lights,flowers,pipes,gems,mirrors}
 *
 * route.meta.theme 决定 <body> 挂哪个主题类，样式见 src/styles/themes/。
 * 子路由不写 theme 时继承父路由的 meta。
 */
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      name: 'site-home',
      component: () => import('../views/SiteHome.vue'),
      meta: { theme: 'wow' },
    },
    {
      path: '/wow-talebound',
      component: () => import('../views/wow-talebound/TaleboundLayout.vue'),
      meta: { theme: 'wow' },
      children: [
        {
          path: '',
          name: 'talebound-home',
          component: () => import('../views/wow-talebound/TaleboundHome.vue'),
        },
        {
          path: 'bloodcreate',
          name: 'talebound-bloodcreate',
          component: () => import('../views/wow-talebound/PackView.vue'),
        },
        {
          path: 'lights',
          name: 'talebound-lights',
          component: () => import('../views/wow-talebound/LightsView.vue'),
        },
        {
          path: 'flowers',
          name: 'talebound-flowers',
          component: () => import('../views/wow-talebound/FlowersView.vue'),
        },
        {
          path: 'pipes',
          name: 'talebound-pipes',
          component: () => import('../views/wow-talebound/PipesView.vue'),
        },
        {
          path: 'gems',
          name: 'talebound-gems',
          component: () => import('../views/wow-talebound/GemsView.vue'),
        },
        {
          path: 'mirrors',
          name: 'talebound-mirrors',
          component: () => import('../views/wow-talebound/MirrorsView.vue'),
        },
        {
          path: 'maps',
          name: 'talebound-maps',
          component: () => import('../views/wow-talebound/MapsListView.vue'),
        },
        {
          path: 'maps/:mapId',
          name: 'talebound-map',
          component: () => import('../views/wow-talebound/MapView.vue'),
        },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: function () {
    return { top: 0 };
  },
});

// 懒加载的 chunk 404（部署后旧 chunk 被替换）→ 交给版本更新守卫处理
router.onError(function (error) {
  reportChunkError(error);
});

export default router;
