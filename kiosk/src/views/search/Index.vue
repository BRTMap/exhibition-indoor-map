<template>
  <div class="search-page">
    <main class="search-main">
      <form
        class="search-box"
        :class="{ 'search-box--filled': hasKeyword }"
        @click="handleSearchBoxClick"
        @submit.prevent="submitSearch"
      >
        <i
          class="brt-icon brt-sousuo1 search-box__icon"
          aria-hidden="true"
        />
        <input
          ref="searchInput"
          v-model.trim="keyword"
          class="search-box__input"
          type="text"
          autocomplete="off"
          enterkeyhint="search"
          autofocus
          :placeholder="searchPlaceholder"
          @input="handleInput"
        >
        <button
          v-if="hasKeyword"
          type="button"
          class="search-box__clear"
          aria-label="清空"
          @click="clearSearch"
        >
          <i class="brt-icon brt-guanbi3" aria-hidden="true" />
        </button>
      </form>

      <section
        v-if="hasSearched"
        class="search-results"
      >
        <div
          v-if="errorText"
          class="search-state"
        >
          <i class="brt-icon brt-guanbi3 search-state__icon" aria-hidden="true" />
          <span>{{ errorText }}</span>
        </div>

        <div
          v-else
          class="search-results__body"
        >
          <div
            ref="searchResultGridRef"
            class="search-result-grid"
            @scroll="handleResultScroll"
          >
            <PoiCard
              v-for="item in filteredResults"
              :key="item.id"
              :data-search-poi-id="item.poiId || item.id"
              :item="item"
              meta-wrap
              @click="handleResultClick(item)"
            />

            <div
              v-if="loadMoreStatus !== 'no-data'"
              class="search-load-more"
              :class="`search-load-more--${loadMoreStatus}`"
              role="status"
              aria-live="polite"
            >
              <ProjectLoadingLogo v-if="loadMoreStatus === 'loading'" :size="34" />
              <span v-if="loadMoreText">{{ loadMoreText }}</span>
            </div>
          </div>

          <aside
            v-if="floorTabs.length > 1"
            class="search-floors"
            aria-label="楼层筛选"
          >
            <button
              v-for="floor in floorTabs"
              :key="floor.key"
              type="button"
              class="search-floor"
              :class="{ 'search-floor--active': activeFloor === floor.key }"
              @click="activeFloor = floor.key"
            >
              {{ floor.label }}
            </button>
          </aside>
        </div>
      </section>

    </main>
  </div>
</template>

<script>
const initialSearchPage = 0;
const searchPageCacheVersion = 3;
const searchPageCache = {
  version: searchPageCacheVersion,
  initialized: false,
  cacheKey: '',
  keyword: '',
  activeFloor: 'all',
  floorFilters: [],
  rawResults: [],
  currentPage: initialSearchPage,
  hasMore: false,
  scrollTop: 0,
  targetPoiId: '',
  lockedScrollTop: null,
};

const searchPageStorageKey = 'brt-screen-search-page-cache';
const resetUserStateEventName = 'brt-screen:reset-user-state';
</script>

<script setup>
import ProjectLoadingLogo from '@/components/project-loading-logo/Index.vue';
import { computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, shallowRef, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';
import PoiCard from '@/components/poi-card/Index.vue';
import { getBuildingFloors, getSearchTerms, searchPois } from '@/api';
import { $brtmap } from '@/brtmap';
import i18n from '@/i18n';
import { useAppStore } from '@/pinia';
import { formatPoiDistance, getLngLatPoint, getPlanarPoint } from '@/utils/poiDistance';

const router = useRouter();
const route = useRoute();
const appStore = useAppStore();
const { project, projectId, productId, screenInfo } = storeToRefs(appStore);

const searchInput = ref(null);
const searchResultGridRef = ref(null);
const keyword = ref(readRouteSearchValue(route.query));
const activeFloor = ref('all');
const loading = ref(false);
const loadingMore = ref(false);
const searchPending = ref(false);
const errorText = ref('');
const floorFilters = shallowRef([]);
const rawResults = shallowRef([]);
const searchTerms = shallowRef([]);
const searchTermPlaceholder = ref('');
const currentPage = ref(initialSearchPage);
const hasMore = ref(false);
const pageSize = 20;
const mapNavigationDelay = 120;
const searchCategoryEnFallbacks = {
  化妆品: 'Cosmetics',
  彩妆类: 'Cosmetics & Beauty',
  美妆: 'Beauty',
  运动服饰: 'Sportswear',
  运动户外: 'Sports & Outdoors',
  眼镜店: 'Eyewear',
  奢侈品店: 'Luxury Boutique',
  鞋店: 'Shoes',
  潮牌: 'Fashion',
  女装: "Women's Clothing",
  男装: "Men's Clothing",
  服饰: 'Fashion',
  餐饮美食: 'Food & Dining',
  美食: 'Food',
};
let searchRequestId = 0;
let searchTimer = null;
let searchTermTimer = null;
let searchTermIndex = 0;
let restoringSearchState = false;
let restoringSearchPosition = false;
let navigatingToMap = false;
let returnPositionUnlockTimer = 0;

const currentLocale = computed(() => i18n.global.locale?.value || i18n.global.locale);
const isEnglish = computed(() => currentLocale.value === 'en');
const hasKeyword = computed(() => keyword.value.length > 0);
const hasSearched = computed(() => hasKeyword.value || rawResults.value.length > 0 || loading.value || errorText.value);
const floorTabs = computed(() => {
  return [
    { key: 'all', label: t('search.allFloors') },
    ...floorFilters.value,
  ];
});

const normalizedResults = computed(() => rawResults.value.map(normalizeResult).filter(Boolean));
const filteredResults = computed(() => {
  if (activeFloor.value === 'all') return normalizedResults.value;
  return normalizedResults.value.filter((item) => item.floorName === activeFloor.value);
});
const loadMoreStatus = computed(() => {
  if (searchPending.value || loading.value || loadingMore.value) return 'loading';
  if (!hasKeyword.value) return 'no-keyword';
  if (!filteredResults.value.length) return 'no-data';
  if (!hasMore.value) return 'no-more';
  return 'more';
});
const loadMoreText = computed(() => {
  if (loadMoreStatus.value === 'no-data') return '';
  const keyMap = {
    loading: 'loading',
    more: 'more',
    'no-keyword': 'noKeyword',
    'no-more': 'noMore',
  };
  return t(`search.loadMore.${keyMap[loadMoreStatus.value]}`);
});
const searchPlaceholder = computed(() => searchTermPlaceholder.value || t('search.placeholder'));

function t(key) {
  return i18n.global.t(key);
}

function readRouteValue(value) {
  return Array.isArray(value) ? value[0] || '' : value || '';
}

function readRouteSearchValue(query = {}) {
  return String(
    readRouteValue(query.keyword)
    || readRouteValue(query.name)
    || ''
  ).trim();
}

function getValue(source, keys = []) {
  for (const key of keys) {
    const value = source?.[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return '';
}

function unwrapSearchTermsResponse(response) {
  const payload = response?.result ?? response?.data ?? response;
  if (Array.isArray(payload)) return payload;

  const list = payload?.list
    ?? payload?.records
    ?? payload?.items
    ?? payload?.rows
    ?? payload?.content
    ?? payload?.data;
  return Array.isArray(list) ? list : [];
}

function getSearchTermText(term) {
  if (!term) return '';
  if (typeof term === 'string') return isEnglish.value ? '' : term;

  return isEnglish.value
    ? getValue(term, ['showWordEn', 'showWordEN', 'SHOW_WORD_EN', 'wordEn', 'WORD_EN', 'nameEn', 'NAME_EN'])
    : getValue(term, ['showWord', 'SHOW_WORD', 'word', 'WORD', 'name', 'NAME']);
}

function clearSearchTermTimer() {
  if (!searchTermTimer) return;
  globalThis.clearTimeout(searchTermTimer);
  searchTermTimer = null;
}

function loopSearchTermPlaceholder() {
  clearSearchTermTimer();
  const terms = Array.isArray(searchTerms.value) ? searchTerms.value : [];
  const validTerms = terms
    .map(getSearchTermText)
    .filter(Boolean);

  if (!validTerms.length) {
    searchTermPlaceholder.value = '';
    return;
  }

  searchTermPlaceholder.value = validTerms[searchTermIndex % validTerms.length];
  searchTermIndex = (searchTermIndex + 1) % validTerms.length;
  searchTermTimer = globalThis.setTimeout(loopSearchTermPlaceholder, 3000);
}

async function loadSearchTerms() {
  const activeProjectId = projectId.value || project.value?.id || '';
  clearSearchTermTimer();
  searchTerms.value = [];
  searchTermPlaceholder.value = '';
  searchTermIndex = 0;
  if (!activeProjectId) return;

  try {
    const response = await getSearchTerms(activeProjectId);
    searchTerms.value = unwrapSearchTermsResponse(response);
    loopSearchTermPlaceholder();
  } catch (error) {
    console.warn('[search terms]', error);
    searchTerms.value = [];
    searchTermPlaceholder.value = '';
  }
}

function normalizeFloorFilter(source) {
  if (!source) return null;
  const floorName = getValue(source, ['floorName', 'FLOOR_NAME', 'floorNumber', 'FLOOR_NUMBER']);
  if (!floorName) return null;

  return {
    key: floorName,
    label: floorName,
    source,
  };
}

function getLocalizedValue(source, zhKeys = [], enKeys = []) {
  return getValue(source, isEnglish.value ? enKeys : zhKeys);
}

function formatEnglishRegion(value) {
  if (typeof value !== 'string' || !value) return '';

  const normalized = value.trim().replace(/\s+/g, ' ');
  const areaSuffix = '\u533a';
  if (normalized.endsWith(areaSuffix)) {
    return `${normalized.slice(0, -areaSuffix.length)} Area`;
  }

  return normalized;
}

function getRegionText(source) {
  const zhRegion = getValue(source, [
    'REGION_NAME',
    'REGION',
    'regionName',
    'region',
    'AREA_NAME',
    'AREA',
    'areaName',
    'area',
    'ZONE_NAME',
    'ZONE',
    'zoneName',
    'zone',
  ]);
  const enRegion = getValue(source, [
    'REGION_NAME_EN',
    'REGION_EN',
    'regionNameEn',
    'regionEn',
    'AREA_NAME_EN',
    'AREA_EN',
    'areaNameEn',
    'areaEn',
    'ZONE_NAME_EN',
    'ZONE_EN',
    'zoneNameEn',
    'zoneEn',
  ]);

  if (!isEnglish.value) return zhRegion;
  return enRegion || formatEnglishRegion(zhRegion);
}

function getSearchCategoryText(source) {
  const zhCategory = getValue(source, ['CATEGORY_NAME', 'CATEGORY', 'categoryName', 'category', 'TYPE_NAME', 'typeName', 'type']);
  const enCategory = getValue(source, [
    'CATEGORY_NAME_EN',
    'CATEGORY_EN',
    'categoryNameEn',
    'categoryEn',
    'TYPE_NAME_EN',
    'TYPE_EN',
    'typeNameEn',
    'typeEn',
  ]);

  if (!isEnglish.value) return zhCategory;
  return enCategory || searchCategoryEnFallbacks[zhCategory] || zhCategory;
}

function normalizeSearchActivityTags(source) {
  const groupsV2 = Array.isArray(source?.GROUPS_V2) ? source.GROUPS_V2 : [];
  const tagsV1 = Array.isArray(source?.TAGS_V1) ? source.TAGS_V1 : [];
  const activities = Array.isArray(source?.ACTIVITY) ? source.ACTIVITY : [];
  const seen = new Set();

  return [...groupsV2, ...tagsV1, ...activities]
    .map((item) => getLocalizedValue(
      item,
      ['NAME', 'name', 'title', 'tabName'],
      ['NAME_EN', 'nameEn', 'enName', 'titleEn', 'tabNameEn']
    ))
    .filter((text) => {
      if (!text || seen.has(text)) return false;
      seen.add(text);
      return true;
    })
    .map((text) => ({ text, hot: true }));
}

function normalizeResult(source) {
  if (!source) return null;

  const id = getValue(source, ['ID', 'id', 'POI_ID', 'poiId']);
  const name = getLocalizedValue(
    source,
    ['NAME', 'name', 'POI_NAME', 'poiName', 'title'],
    ['NAME_EN', 'EN', 'nameEn', 'enName', 'titleEn']
  );
  if (!id && !name) return null;

  const region = getRegionText(source);
  const room = getValue(source, ['ROOM_NUM', 'roomNum', 'roomNo', 'storeNo']);
  const floorName = getValue(source, ['FLOOR_NAME', 'floorName', 'floorNumber', 'FLOOR_NUMBER']);
  const distance = getDistanceText(screenInfo.value, source);
  const category = getSearchCategoryText(source);
  const tags = [
    ...(category ? [{ text: category }] : []),
    ...normalizeSearchActivityTags(source).filter((tag) => tag.text !== category),
  ];
  const metaItems = [
    { key: 'region', text: region },
    { key: 'room', text: room },
    { key: 'floor', text: floorName },
    { key: 'distance', text: distance },
  ].filter((item) => item.text);

  return {
    id: id || name,
    poiId: id,
    buildingId: getValue(source, ['BUILDING_ID', 'buildingID', 'buildingId']) || project.value?.building?.id || '',
    name,
    image: getValue(source, ['ICON', 'icon', 'LOGO_URL', 'logoUrl', 'IMAGE_URL', 'imageUrl', 'imgUrl', 'cover']),
    region,
    room,
    floorName,
    distance,
    metaItems,
    category,
    tags,
  };
}

function getLngLat(source) {
  const lngLat = getLngLatPoint(source);
  if (lngLat) return lngLat;

  const point = getPlanarPoint(source);
  if (!point) return null;
  return $brtmap.$map?.mercatorToLngLat?.(point) || null;
}

function getDistanceText(fromSource, toSource) {
  const distance = getStraightDistance(fromSource, toSource);
  const unit = isEnglish.value ? 'm' : '\u7c73';
  return formatPoiDistance(distance, unit);
}

function getStraightDistance(fromSource, toSource) {
  if (!fromSource || !toSource) return null;

  const fromPoint = getPlanarPoint(fromSource);
  const toPoint = getPlanarPoint(toSource);
  if (fromPoint && toPoint) {
    return Math.hypot(toPoint.x - fromPoint.x, toPoint.y - fromPoint.y);
  }

  const fromLngLat = getLngLat(fromSource);
  const toLngLat = getLngLat(toSource);
  if (!fromLngLat || !toLngLat) return null;

  return getLngLatDistance(fromLngLat, toLngLat);
}

function getLngLatDistance(from, to) {
  const earthRadius = 6371000;
  const fromLat = toRadians(from.lat);
  const toLat = toRadians(to.lat);
  const deltaLat = toRadians(to.lat - from.lat);
  const deltaLng = toRadians(to.lng - from.lng);
  const angle = Math.sin(deltaLat / 2) ** 2
    + Math.cos(fromLat) * Math.cos(toLat) * Math.sin(deltaLng / 2) ** 2;

  return earthRadius * 2 * Math.atan2(Math.sqrt(angle), Math.sqrt(1 - angle));
}

function toRadians(value) {
  return value * Math.PI / 180;
}

function getSearchCacheKey(value = keyword.value) {
  return [
    projectId.value || project.value?.id || '',
    project.value?.building?.id || '',
    productId.value || '',
    currentLocale.value,
    value,
  ].join('|');
}

function hydrateSearchCache() {
  if (typeof window === 'undefined') return;

  try {
    const cached = window.sessionStorage.getItem(searchPageStorageKey);
    if (!cached) {
      clearSearchCache();
      return;
    }
    if (searchPageCache.initialized) return;
    const parsedCache = JSON.parse(cached);
    if (parsedCache?.version !== searchPageCacheVersion) {
      clearSearchCache();
      return;
    }
    Object.assign(searchPageCache, parsedCache);
  } catch (error) {
    console.warn('[search cache restore]', error);
  }
}

function persistSearchCache() {
  if (!searchPageCache.initialized || typeof window === 'undefined') return;

  try {
    window.sessionStorage.setItem(searchPageStorageKey, JSON.stringify(searchPageCache));
  } catch (error) {
    console.warn('[search cache save]', error);
  }
}

function clearSearchCache() {
  searchPageCache.version = searchPageCacheVersion;
  searchPageCache.initialized = false;
  searchPageCache.cacheKey = '';
  searchPageCache.keyword = '';
  searchPageCache.activeFloor = 'all';
  searchPageCache.floorFilters = [];
  searchPageCache.rawResults = [];
  searchPageCache.currentPage = initialSearchPage;
  searchPageCache.hasMore = false;
  searchPageCache.scrollTop = 0;
  searchPageCache.targetPoiId = '';
  searchPageCache.lockedScrollTop = null;
  if (typeof window !== 'undefined') window.sessionStorage.removeItem(searchPageStorageKey);
}

function canRestoreSearchState(value = keyword.value) {
  hydrateSearchCache();
  return Boolean(value)
    && searchPageCache.initialized
    && searchPageCache.cacheKey === getSearchCacheKey(value)
    && searchPageCache.keyword === value;
}

function restoreSearchPosition() {
  const restore = () => {
    const grid = searchResultGridRef.value;
    if (!grid) return;

    const targetScrollTop = Number.isFinite(searchPageCache.lockedScrollTop)
      ? searchPageCache.lockedScrollTop
      : searchPageCache.scrollTop;
    grid.scrollTop = targetScrollTop;

    if (targetScrollTop > 0 || !searchPageCache.targetPoiId) return;
    const target = Array.from(grid.querySelectorAll('[data-search-poi-id]'))
      .find((element) => element.dataset.searchPoiId === String(searchPageCache.targetPoiId));
    if (!target) return;

    grid.scrollTop = Math.max(0, target.offsetTop - grid.offsetTop);
    searchPageCache.scrollTop = grid.scrollTop;
    persistSearchCache();
  };

  restoringSearchPosition = true;
  nextTick(() => {
    restore();
    requestAnimationFrame(restore);
    window.setTimeout(() => {
      restore();
      restoringSearchPosition = false;
      searchPageCache.lockedScrollTop = null;
      navigatingToMap = false;
      searchPageCache.scrollTop = searchResultGridRef.value?.scrollTop || searchPageCache.scrollTop;
      persistSearchCache();
    }, 80);
  });
}

function restoreSearchState(value = keyword.value) {
  if (!canRestoreSearchState(value)) return false;

  restoringSearchState = true;
  keyword.value = searchPageCache.keyword;
  activeFloor.value = searchPageCache.activeFloor;
  floorFilters.value = searchPageCache.floorFilters;
  rawResults.value = searchPageCache.rawResults;
  currentPage.value = searchPageCache.currentPage;
  hasMore.value = searchPageCache.hasMore;
  searchRequestId += 1;
  errorText.value = '';
  loading.value = false;
  loadingMore.value = false;
  searchPending.value = false;
  restoreSearchPosition();
  nextTick(() => {
    restoringSearchState = false;
  });
  return true;
}

function saveSearchState() {
  const value = keyword.value.trim();
  if (!value) return;

  const scrollTop = Number.isFinite(searchPageCache.lockedScrollTop)
    ? searchPageCache.lockedScrollTop
    : searchResultGridRef.value?.scrollTop || 0;

  searchPageCache.initialized = true;
  searchPageCache.cacheKey = getSearchCacheKey(value);
  searchPageCache.keyword = value;
  searchPageCache.activeFloor = activeFloor.value;
  searchPageCache.floorFilters = floorFilters.value;
  searchPageCache.rawResults = rawResults.value;
  searchPageCache.currentPage = currentPage.value;
  searchPageCache.hasMore = hasMore.value;
  searchPageCache.scrollTop = scrollTop;
  persistSearchCache();
}

function getSearchPayload(response) {
  const payload = response?.result ?? response?.data ?? response;
  return payload;
}

function unwrapSearchResponse(response) {
  const payload = getSearchPayload(response);
  if (Array.isArray(payload)) return payload;

  const list = payload?.content
    ?? payload?.list
    ?? payload?.records
    ?? payload?.items
    ?? payload?.rows
    ?? payload?.data
    ?? payload?.pois;

  return Array.isArray(list) ? list : [];
}

function unwrapFloorResponse(response) {
  const payload = response?.result ?? response?.data ?? response;
  if (!Array.isArray(payload)) throw new Error('楼层接口返回格式不正确');
  return payload;
}

async function loadFloorFilters() {
  if (!productId.value) {
    floorFilters.value = [];
    return;
  }

  try {
    const response = await getBuildingFloors(productId.value);
    if (response?.code !== undefined && response.code !== 0) {
      throw new Error(response.message || response.msg || '楼层列表加载失败');
    }

    floorFilters.value = unwrapFloorResponse(response)
      .slice()
      .sort((a, b) => Number(b.floorNumber ?? b.FLOOR_NUMBER) - Number(a.floorNumber ?? a.FLOOR_NUMBER))
      .map(normalizeFloorFilter)
      .filter(Boolean);

    if (activeFloor.value !== 'all' && !floorFilters.value.some((item) => item.key === activeFloor.value)) {
      activeFloor.value = 'all';
    }
  } catch (error) {
    console.warn('[search floors]', error);
    floorFilters.value = [];
  }
}

function resolveHasMore(response, list, pageNo) {
  const result = getSearchPayload(response);
  const total = Number(result?.elemTotal ?? result?.TOTAL_NUM ?? result?.total ?? result?.totalCount ?? result?.count);
  if (Number.isFinite(total)) return (pageNo + 1) * pageSize < total;

  const pages = Number(result?.pageTotal ?? result?.PAGE_TOTAL ?? result?.pages ?? result?.totalPages);
  if (Number.isFinite(pages)) return pageNo + 1 < pages;

  const hasNext = result?.HAS_NEXT ?? result?.hasNext ?? result?.hasMore;
  if (typeof hasNext === 'boolean') return hasNext;

  return list.length >= pageSize;
}

async function loadSearchResults({ append = false } = {}) {
  const value = keyword.value.trim();
  const activeProjectId = projectId.value || project.value?.id || '';
  const nextPage = append ? currentPage.value + 1 : initialSearchPage;

  if (!append) {
    searchPending.value = false;
    rawResults.value = [];
    errorText.value = '';
    activeFloor.value = 'all';
    currentPage.value = initialSearchPage;
    hasMore.value = false;
  }

  if (!value) {
    searchPending.value = false;
    return;
  }
  if (append && (!hasMore.value || loading.value || loadingMore.value)) return;
  if (!activeProjectId) {
    searchPending.value = false;
    errorText.value = t('search.missingProject');
    return;
  }

  const requestId = ++searchRequestId;

  if (append) loadingMore.value = true;
  else loading.value = true;

  try {
    const response = await searchPois(activeProjectId, {
      allowNameEmpty: false,
      category3Ids: [],
      key: value,
      pageNo: nextPage,
      pageSize,
    });
    if (requestId !== searchRequestId) return;
    if (response?.code !== undefined && response.code !== 0) {
      throw new Error(response.message || response.msg || t('search.loadFailed'));
    }

    const list = unwrapSearchResponse(response);
    rawResults.value = append ? [...rawResults.value, ...list] : list;
    currentPage.value = nextPage;
    hasMore.value = resolveHasMore(response, list, nextPage);
    saveSearchState();
  } catch {
    if (!append) errorText.value = t('search.loadFailed');
  } finally {
    if (requestId === searchRequestId) {
      loading.value = false;
      loadingMore.value = false;
    }
  }
}

function syncRouteKeyword() {
  return router.replace({
    path: '/search',
    query: keyword.value ? { ...route.query, keyword: keyword.value } : {},
  });
}

function submitSearch() {
  clearSearchTimer();
  if (keyword.value) {
    preparePendingSearch();
  }

  const routeKeyword = readRouteValue(route.query.keyword);
  if (routeKeyword === keyword.value) {
    loadSearchResults();
    return;
  }

  syncRouteKeyword();
}

function handleInput() {
  clearSearchTimer();
  if (!keyword.value) {
    searchRequestId += 1;
    clearSearchCache();
    rawResults.value = [];
    errorText.value = '';
    activeFloor.value = 'all';
    currentPage.value = initialSearchPage;
    hasMore.value = false;
    loading.value = false;
    loadingMore.value = false;
    searchPending.value = false;
    router.replace('/search');
    return;
  }

  preparePendingSearch();
  searchTimer = globalThis.setTimeout(() => {
    syncRouteKeyword();
  }, 300);
}

function handleSearchBoxClick(event) {
  if (event.target?.closest?.('.search-box__clear')) return;
  searchInput.value?.focus();
}

function focusSearchInput() {
  nextTick(() => {
    searchInput.value?.focus();
  });
}

function clearSearch() {
  clearSearchTimer();
  searchRequestId += 1;
  clearSearchCache();
  keyword.value = '';
  rawResults.value = [];
  errorText.value = '';
  activeFloor.value = 'all';
  currentPage.value = initialSearchPage;
  hasMore.value = false;
  loading.value = false;
  loadingMore.value = false;
  searchPending.value = false;
  router.replace('/search');
  nextTick(() => {
    searchInput.value?.focus();
  });
}

function preparePendingSearch() {
  searchRequestId += 1;
  clearSearchCache();
  rawResults.value = [];
  errorText.value = '';
  activeFloor.value = 'all';
  currentPage.value = initialSearchPage;
  hasMore.value = false;
  loading.value = false;
  loadingMore.value = false;
  searchPending.value = true;
}

function handleResultClick(item) {
  if (!item.poiId || !item.buildingId) return;

  navigatingToMap = true;
  if (returnPositionUnlockTimer) {
    window.clearTimeout(returnPositionUnlockTimer);
    returnPositionUnlockTimer = 0;
  }
  captureReturnPosition(item);
  saveSearchState();
  window.setTimeout(() => {
    router.push({
      path: '/map',
      query: {
        poiId: item.poiId,
        type: 1,
      },
    });
  }, mapNavigationDelay);
}

function captureReturnPosition(item) {
  searchPageCache.targetPoiId = item.poiId || item.id;
  searchPageCache.lockedScrollTop = searchResultGridRef.value?.scrollTop || 0;
  searchPageCache.scrollTop = searchPageCache.lockedScrollTop;
  persistSearchCache();

  if (returnPositionUnlockTimer) window.clearTimeout(returnPositionUnlockTimer);
  returnPositionUnlockTimer = window.setTimeout(() => {
    if (navigatingToMap) return;
    searchPageCache.lockedScrollTop = null;
    returnPositionUnlockTimer = 0;
  }, 700);
}

function clearSearchTimer() {
  if (!searchTimer) return;
  globalThis.clearTimeout(searchTimer);
  searchTimer = null;
}

function resetSearchPage() {
  clearSearchTimer();
  searchRequestId += 1;
  clearSearchCache();
  keyword.value = '';
  rawResults.value = [];
  errorText.value = '';
  activeFloor.value = 'all';
  currentPage.value = initialSearchPage;
  hasMore.value = false;
  loading.value = false;
  loadingMore.value = false;
  searchPending.value = false;
  if (searchResultGridRef.value) searchResultGridRef.value.scrollTop = 0;
}

function handleUserStateReset() {
  resetSearchPage();
}

function handleResultScroll(event) {
  const target = event.currentTarget;
  if (!target) return;

  if (restoringSearchPosition || Number.isFinite(searchPageCache.lockedScrollTop)) return;

  searchPageCache.scrollTop = target.scrollTop;
  persistSearchCache();

  if (loadingMore.value || loading.value || !hasMore.value) return;

  const distanceToBottom = target.scrollHeight - target.scrollTop - target.clientHeight;
  if (distanceToBottom <= 80) {
    loadSearchResults({ append: true });
  }
}

watch(
  () => [route.path, route.query.keyword, route.query.name],
  ([path], previous) => {
    if (path !== '/search') return;
    if (restoringSearchState) return;
    const routeValue = readRouteSearchValue(route.query);
    if (!routeValue) {
      resetSearchPage();
      return;
    }

    keyword.value = routeValue;
    // Refresh home shortcuts, but keep the scroll position on return from the map.
    if (previous?.[0] !== '/home' && restoreSearchState(keyword.value)) return;
    loadSearchResults();
  },
  { immediate: true }
);

watch(
  () => productId.value,
  loadFloorFilters,
  { immediate: true }
);

watch(
  () => projectId.value || project.value?.id,
  loadSearchTerms,
  { immediate: true }
);

watch(
  currentLocale,
  () => {
    searchTermIndex = 0;
    loopSearchTermPlaceholder();
  }
);

onActivated(() => {
  const routeValue = readRouteSearchValue(route.query);
  if (route.path === '/search' && routeValue) {
    keyword.value = routeValue;
    if (!loading.value && !rawResults.value.length && !restoreSearchState(routeValue)) {
      loadSearchResults();
    }
  }
  focusSearchInput();
});

onDeactivated(() => {
  saveSearchState();
});

onMounted(() => {
  window.addEventListener(resetUserStateEventName, handleUserStateReset);
});

onBeforeUnmount(() => {
  clearSearchTimer();
  clearSearchTermTimer();
  if (returnPositionUnlockTimer) window.clearTimeout(returnPositionUnlockTimer);
  window.removeEventListener(resetUserStateEventName, handleUserStateReset);
});
</script>

<style lang="less" scoped>
.search-page {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  color: var(--brt-screen-text);
  background: transparent;
}

.search-page::before {
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.22);
  content: "";
}

.search-main {
  position: absolute;
  inset: 0;
  z-index: 2;
}

.search-back {
  position: fixed;
  top: auto;
  bottom: 40px;
  left: 40px;
  z-index: 10;
  width: 94px;
  height: 94px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid var(--brt-screen-theme-light);
  border-radius: 50%;
  color: var(--brt-screen-theme);
  background: #ffffff;
  box-shadow: var(--brt-screen-shadow);
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.search-back:active {
  transform: scale(0.96);
}

.search-back__icon {
  font-size: 52px;
  line-height: 1;
}

.search-box {
  position: absolute;
  top: 154px;
  left: 50%;
  width: 1155px;
  height: 90px;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 0 30px;
  overflow: hidden;
  isolation: isolate;
  border: 2px solid rgba(var(--brt-screen-theme-rgb), 0.72);
  border-radius: 100px;
  background:
    radial-gradient(circle at 18% 0%, rgba(255, 255, 255, 0.98), rgba(255, 255, 255, 0) 38%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.99) 0%, rgba(255, 250, 244, 0.96) 100%);
  box-shadow:
    0 14px 34px rgba(89, 62, 36, 0.16),
    0 3px 10px rgba(89, 62, 36, 0.1),
    inset 0 0 0 1px rgba(255, 255, 255, 0.82);
  transform: translateX(-50%);
  transition:
    border-color 0.24s ease,
    box-shadow 0.24s ease;
}

.search-box::before,
.search-box::after {
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: inherit;
  content: "";
  pointer-events: none;
}

.search-box::before {
  inset: 6px;
  border: 1px solid rgba(var(--brt-screen-theme-rgb), 0.12);
  box-shadow: inset 0 0 18px rgba(var(--brt-screen-theme-rgb), 0.06);
}

.search-box::after {
  width: 150px;
  background: linear-gradient(100deg, transparent 0%, rgba(var(--brt-screen-theme-rgb), 0.12) 48%, transparent 100%);
  opacity: 0.88;
  transform: translateX(-42%) skewX(-18deg);
}

.search-box--filled {
  border-color: rgba(var(--brt-screen-theme-rgb), 0.86);
  box-shadow:
    0 16px 38px rgba(89, 62, 36, 0.18),
    0 3px 10px rgba(89, 62, 36, 0.11),
    inset 0 0 0 1px rgba(255, 255, 255, 0.86);
}

.search-box__icon {
  position: relative;
  z-index: 1;
  width: 58px;
  height: 58px;
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  color: var(--brt-screen-inverse);
  background: var(--brt-screen-gradient-button);
  box-shadow:
    0 0 22px rgba(var(--brt-screen-theme-rgb), 0.34),
    inset 0 0 16px rgba(255, 255, 255, 0.28);
  font-size: 30px;
  line-height: 1;
}

.search-box__input {
  position: relative;
  z-index: 1;
  min-width: 0;
  flex: 1 1 auto;
  height: 54px;
  border: 0;
  outline: 0;
  color: var(--brt-screen-text);
  background: transparent;
  font: inherit;
  font-size: 32px;
  font-weight: 500;
  line-height: 1;
}

.search-box__input::placeholder {
  color: rgba(54, 44, 34, 0.62);
  font-weight: 400;
}

.search-box__clear {
  position: relative;
  z-index: 1;
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  color: var(--brt-screen-text-subtle);
  background: var(--brt-screen-page-bg);
  cursor: pointer;
}

.search-categories {
  position: absolute;
  top: 291px;
  left: 50%;
  display: flex;
  gap: 30px;
  transform: translateX(-50%);
}

.search-category {
  width: 365px;
  height: 284px;
  overflow: hidden;
  padding: 0;
  border: 0;
  border-radius: 16px;
  background: #ffffff;
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.12);
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.search-category:active {
  transform: translateY(2px);
}

.search-category__media {
  position: relative;
  height: 211px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.search-category__image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.search-category__glyph {
  position: relative;
  z-index: 1;
  width: 60px;
  height: 60px;
  display: block;
  object-fit: contain;
}

.search-category__footer {
  height: 73px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  background: #ffffff;
}

.search-category__title {
  overflow: hidden;
  color: var(--brt-screen-text);
  font-size: 24px;
  line-height: 1;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-category__action {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--brt-screen-page-bg);
}

.search-category__action .brt-icon {
  color: var(--brt-screen-theme);
  font-size: 22px;
  line-height: 1;
}

.search-results {
  position: absolute;
  top: 300px;
  bottom: 0px;
  left: 72px;
  right: 72px;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.search-floors {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 48px;
}

.search-floor {
  min-width: 84px;
  height: 48px;
  padding: 0 18px;
  border: 0;
  border-radius: 12px;
  color: var(--brt-screen-text);
  background: #ffffff;
  box-shadow: var(--brt-screen-shadow);
  font: inherit;
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.search-floor--active {
  color: #ffffff;
  background: var(--brt-screen-gradient-button);
  font-weight: 600;
}

.search-floor:active {
  transform: translateY(2px);
}

.search-result-grid {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  align-content: start;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 24px;
  margin: 24px -12px 0;
  overflow-y: auto;
  padding: 12px 12px 40px;
}

.search-result {
  width: 100%;
  min-height: 184px;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 12px;
  border: 0;
  border-radius: 16px;
  color: inherit;
  background: #ffffff;
  box-shadow: var(--brt-screen-shadow);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.search-load-more {
  grid-column: 1 / -1;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: #595959;
  font-size: 22px;
  line-height: 1;
}

.search-load-more:only-child {
  min-height: 180px;
}

.search-state {
  width: 100%;
  height: 520px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 20px;
  color: #595959;
  font-size: 28px;
  line-height: 1.35;
}

.search-state__icon {
  color: var(--brt-screen-theme);
  font-size: 56px;
  line-height: 1;
}

</style>

<style lang="less" scoped>
.search-page {
  color: #333333;
}

.search-page::before {
  background: rgba(255, 255, 255, 0.18);
}

.search-box {
  top: 95px;
  width: 900px;
  height: 90px;
  gap: 0;
  padding: 0 64px 0 75px;
  overflow: visible;
  border: 3px solid #223c91;
  border-radius: 16px;
  background: #ffffff;
  box-shadow: none;
}

.search-box::before,
.search-box::after {
  content: none;
}

.search-box--filled {
  border-color: #223c91;
  box-shadow: none;
}

.search-box__icon {
  position: absolute;
  top: 50%;
  left: 25px;
  width: auto;
  height: auto;
  display: block;
  border-radius: 0;
  color: #040000;
  background: transparent;
  box-shadow: none;
  font-size: 30px;
  transform: translateY(-50%);
}

.search-box__input {
  height: 84px;
  color: #333333;
  font-size: 36px;
  font-weight: 500;
}

.search-box__input::placeholder {
  color: rgba(0, 0, 0, 0.6);
  font-weight: 400;
}

.search-box__clear {
  position: absolute;
  top: 50%;
  right: 25px;
  width: 36px;
  height: 36px;
  color: #333333;
  background: #eeeeee;
  font-size: 15px;
  transform: translateY(-50%);
}

.search-results {
  top: 280px;
  right: 60px;
  bottom: var(--brt-screen-footer-height);
  left: 60px;
  display: block;
}

.search-results__body {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: flex-start;
  overflow: hidden;
}

.search-result-grid {
  flex: 1 1 auto;
  width: auto;
  height: 100%;
  display: grid;
  align-content: start;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 32px 28px;
  margin: 0;
  padding: 0 0 40px;
  overflow-y: auto;
}

.search-floors {
  width: auto;
  max-width: 174px;
  max-height: calc(100% - 16px);
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0;
  margin-left: 24px;
  padding: 12px;
  overflow-y: auto;
  border-radius: 12px;
  background: #ffffff;
}

.search-floor {
  width: 100%;
  min-width: 72px;
  max-width: 150px;
  height: auto;
  min-height: 60px;
  padding: 12px;
  border: 0;
  border-radius: 12px;
  color: #666666;
  background: transparent;
  box-shadow: none;
  font-size: 30px;
  line-height: 1.2;
  white-space: normal;
}

.search-floor:not(:last-child) {
  margin-bottom: 14px;
}

.search-floor--active {
  color: #ffffff;
  background: #3c4188;
  font-weight: 400;
}

.search-floor:active {
  transform: none;
}

.search-result-grid :deep(.poi-card) {
  min-height: 152px;
  gap: 24px;
  padding: 24px;
  border: 1px solid #d4d6e0;
  border-radius: 16px;
  background: rgba(244, 245, 249, 0.8);
  box-shadow: none;
}

.search-result-grid :deep(.poi-card:active) {
  box-shadow: none;
  transform: scale(0.98);
}

.search-result-grid :deep(.poi-card__thumb) {
  width: 102px;
  height: 102px;
  border-radius: 10px;
}

.search-result-grid :deep(.poi-card__content) {
  gap: 7px;
}

.search-result-grid :deep(.poi-card__name) {
  max-width: 100%;
  font-size: 28px;
  font-weight: 400;
}

.search-result-grid :deep(.poi-card__meta) {
  max-width: 100%;
  color: #333333;
  font-size: 16px;
}

.search-result-grid :deep(.poi-card__meta > .brt-icon) {
  display: none;
}

.search-result-grid :deep(.poi-card__tags) {
  display: none;
}

.search-load-more {
  min-height: 72px;
  padding-bottom: 24px;
  color: #666666;
  font-size: 22px;
}

.search-state {
  height: 100%;
  color: #666666;
  font-size: 32px;
}


</style>
