export const routes = [
  {
    path: '/',
    name: 'root',
    redirect: '/home',
  },
  // Home
  {
    path: '/home',
    component: () => import('@/views/home/Index.vue'),
  },
  // Map
  {
    path: '/map',
    component: () => import('@/views/map/Index.vue'),
  },
  // Brand
  {
    path: '/brand',
    name: 'brand',
    component: () => import('@/views/brand/Index.vue'),
  },
  // Search
  {
    path: '/search',
    name: 'search',
    component: () => import('@/views/search/Index.vue'),
    meta: { titleKey: 'search.title' },
  },
  // POI Detail (entered from the map POI summary card)
  {
    path: '/poi-detail',
    name: 'poi-detail',
    component: () => import('@/views/poi-detail/Index.vue'),
    meta: { titleKey: 'poiDetail.title' },
  },
  // Global Exception
  {
    path: '/exception',
    name: 'global-exception',
    component: () => import('@/views/exception/Index.vue'),
    meta: { titleKey: 'exception.title' },
  },
  // 404 Not Found
  {
    path: '/:pathMatch(.*)*',
    name: '404',
    component: () => import('@/views/404/Index.vue'),
    meta: { titleKey: '404.title' },
  },
];
