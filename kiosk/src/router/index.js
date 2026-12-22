import { createRouter, createWebHashHistory } from 'vue-router'
// i18n
import i18n from "@/i18n"
import { useAppStore } from "@/pinia"
//  routes
import { routes } from './routes'
//  router
const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes,
  // scrollBehavior() {
  //   return { top: 0 }
  // },
});
// beforeEach
router.beforeEach((to) => {
  const appStore = useAppStore();
  if (appStore.hasGlobalException && to.path !== '/exception') {
    return {
      path: '/exception',
      replace: true,
    };
  }

  if (!appStore.hasGlobalException && to.path === '/exception') {
    return {
      path: '/',
      replace: true,
    };
  }

  // title
  const title = to.meta?.titleKey ? i18n.global.t(to.meta.titleKey) : "";
  // set title
  document.title = appStore.project?.name || title || "";
})

export default router
