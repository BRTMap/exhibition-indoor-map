//
export const routes = [
  //
  {
    path: "/",
    redirect: "/home",
  },
  // Home
  {
    path: "/home",
    component: () => import("@/views/home/Index.vue"),
  },
  // Map
  {
    path: "/map",
    component: () => import("@/views/map/Index.vue"),
  },

  // Collection
  {
    path: "/collection",
    component: () => import("@/views/collection/Index.vue"),
  },
  // 旧版分享链接返回会展首页，不沿用旧页面的查询参数。
  {
    path: "/:retired(find-car|empty-parking-nav|brand-list)/:pathMatch(.*)*",
    redirect: { path: "/home", query: {} },
  },
];
