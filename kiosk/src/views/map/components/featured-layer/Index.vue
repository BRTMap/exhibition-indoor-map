<template>
  <div class="featured-layer" :class="{ 'featured-layer--has-results': activeCategoryItem }">
    <section class="featured-category-card" aria-label="map quick filters">
      <div class="featured-region-list">
        <button
          v-for="item in regions"
          :key="item.key"
          type="button"
          class="featured-region"
          :class="{ 'featured-region--active': activeRegion === item.key }"
          @click="selectRegion(item)"
        >
          {{ regionName(item) }}
        </button>
      </div>

      <div v-if="categories.length" ref="categoryBarRef" class="featured-category-list">
        <button
          v-for="item in categories"
          :key="item.ID"
          type="button"
          class="featured-category"
          :class="{ 'featured-category--active': String(item.CATEGORY_ID ?? item.ID) === activeCategory }"
          @click="selectCategoryItem(item)"
        >
          <span class="featured-category__icon">
            <img v-if="item.IMAGE_URL" class="featured-category__image" :src="item.IMAGE_URL" alt="" />
          </span>
          <span class="featured-category__label">{{ categoryName(item) }}</span>
        </button>
      </div>
    </section>

  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';
import { getFeaturedFilterOptions, getFeaturedPoiList } from '@/api';
import { useAppStore } from '@/pinia';
import { formatReportedPoiDistance, getPlanarPoint as getDistancePoint, readFiniteNumber } from '@/utils/poiDistance';
import { $brtmap } from '@/brtmap';
import i18n from '@/i18n';

const resetUserStateEventName = 'brt-screen:reset-user-state';
const fallbackText = {
  zh: {
    loading: '加载中...',
    loadFailed: '公共设施加载失败',
    missingProject: '缺少项目ID',
    resultCount: '共找到{count}个结果',
    poiTag: '公共设施',
    meter: '米',
    categories: {
      service: '服务台',
      maleRestroom: '男卫生间',
      femaleRestroom: '女卫生间',
      infantRoom: '母婴室',
      smokingRoom: '吸烟室',
      vip: 'VIP',
      luggage: '行李寄存',
      stroller: '儿童车',
      umbrella: '共享雨伞',
    },
  },
  en: {
    loading: 'Loading...',
    loadFailed: 'Failed to load featured items',
    missingProject: 'Missing project ID',
    resultCount: '{count} results found',
    poiTag: 'Featured',
    meter: 'm',
    categories: {
      service: 'Service',
      maleRestroom: 'Men',
      femaleRestroom: 'Women',
      infantRoom: 'Nursery',
      smokingRoom: 'Smoking',
      vip: 'VIP',
      luggage: 'Luggage',
      stroller: 'Stroller',
      umbrella: 'Umbrella',
    },
  },
};

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const { project, projectId, screenInfo } = storeToRefs(appStore);

const activeCategory = ref(readRouteValue(route.query.category));
const activeRegion = ref('all');
const regions = computed(() => project.value?.building?.regions ?? []);
const rawCategories = shallowRef([]);
const rawResults = shallowRef([]);
const loading = ref(false);
const loadingMore = ref(false);
const optionsLoading = ref(false);
const errorText = ref('');
const currentPage = ref(1);
const pageTotal = ref(0);
const totalNum = ref(0);
const lastPageCount = ref(0);
const categoryBarRef = ref(null);
const categoryScrollTop = ref(0);
const categoryVisibleHeight = ref(0);
const pressedCategoryControl = ref('');
const activeCategoryFrame = ref({
  x: 0,
  y: 0,
  width: 0,
  height: 0,
  visible: false,
});
const pageSize = 80;
let requestId = 0;
let isMapReady = false;
let categoryFrameUpdateFrame = null;
let categoryFrameUpdateTimer = null;
let pressedCategoryControlTimer = null;
const categoryButtonRefs = new Map();
const markers = new Map();

const currentLocale = computed(() => i18n.global.locale?.value || i18n.global.locale);
const isEnglish = computed(() => currentLocale.value === 'en');
const activeProjectId = computed(() => projectId.value);
const activeBuildingId = computed(() => project.value?.building?.id);
const featuredUniqueKey = computed(() => 'ASearch');

const categories = computed(() => rawCategories.value);

const activeCategoryItem = computed(() => categories.value.find((item) => String(item.CATEGORY_ID ?? item.ID) === activeCategory.value));
const results = computed(() => rawResults.value);
const activeCategoryFrameStyle = computed(() => ({
  '--featured-category-frame-x': `${activeCategoryFrame.value.x}px`,
  '--featured-category-frame-y': `${activeCategoryFrame.value.y}px`,
  '--featured-category-frame-width': `${activeCategoryFrame.value.width}px`,
  '--featured-category-frame-height': `${activeCategoryFrame.value.height}px`,
}));
const categoryListStyle = computed(() => (
  categoryVisibleHeight.value > 0
    ? { '--featured-category-visible-height': `${categoryVisibleHeight.value}px` }
    : {}
));
const canScrollCategoryPrev = computed(() => categoryScrollTop.value > 0);
const canScrollCategoryNext = computed(() => {
  const listEl = categoryBarRef.value;
  if (!listEl) return categories.value.length > 3;
  return categoryScrollTop.value + listEl.clientHeight < listEl.scrollHeight - 1;
});
const hasMore = computed(() => {
  if (pageTotal.value > 0) return currentPage.value < pageTotal.value;
  if (totalNum.value > 0) return results.value.length < totalNum.value;
  return results.value.length > 0 && lastPageCount.value >= pageSize;
});
const summaryText = computed(() => {
  if (loading.value) return text('loading');
  return text('resultCount').replace('{count}', totalNum.value || results.value.length);
});
const loadMoreStatus = computed(() => {
  if (loading.value || loadingMore.value) return 'loading';
  if (!results.value.length) return 'no-data';
  if (hasMore.value) return 'more';
  return 'no-more';
});
const loadMoreText = computed(() => {
  if (loadMoreStatus.value === 'no-data') return '';
  const keyMap = {
    loading: 'loading',
    more: 'more',
    'no-more': 'noMore',
  };
  return i18n.global.t(`search.loadMore.${keyMap[loadMoreStatus.value]}`);
});

function text(key) {
  currentLocale.value;
  const fromI18n = i18n.global.te?.(`map.featured.${key}`) ? i18n.global.t(`map.featured.${key}`) : '';
  if (fromI18n) return fromI18n;

  const localeText = isEnglish.value ? fallbackText.en : fallbackText.zh;
  return key.split('.').reduce((value, part) => value?.[part], localeText) || key;
}

function getValue(source, keys = []) {
  for (const key of keys) {
    const value = source?.[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return '';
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
  const zhRegion = getValue(source, ['REGION_NAME', 'regionName', 'region']);
  const enRegion = getValue(source, ['REGION_NAME_EN', 'REGION_EN', 'regionNameEn', 'regionEn']);

  if (!isEnglish.value) return zhRegion;
  return enRegion || formatEnglishRegion(zhRegion);
}

function readRouteValue(value) {
  return Array.isArray(value) ? value[0] : value;
}

function setCategoryButtonRef(key, el) {
  if (el) categoryButtonRefs.set(key, el);
  else categoryButtonRefs.delete(key);
}

function updateActiveCategoryFrame() {
  const activeButton = categoryButtonRefs.get(activeCategory.value);
  const categoryBar = categoryBarRef.value;
  if (!activeButton || !categoryBar) {
    activeCategoryFrame.value = {
      ...activeCategoryFrame.value,
      visible: false,
    };
    return;
  }

  activeCategoryFrame.value = {
    x: activeButton.offsetLeft,
    y: activeButton.offsetTop,
    width: activeButton.offsetWidth,
    height: activeButton.offsetHeight,
    visible: true,
  };
}

function updateCategoryVisibleHeight() {
  const listEl = categoryBarRef.value;
  if (!listEl) {
    categoryVisibleHeight.value = 0;
    return;
  }

  const items = Array.from(listEl.querySelectorAll('.featured-category'));
  const visibleItems = items.slice(0, 5);
  if (!visibleItems.length) {
    categoryVisibleHeight.value = 0;
    return;
  }

  const lastVisibleItem = visibleItems[visibleItems.length - 1];
  const styles = window.getComputedStyle(listEl);
  const paddingBottom = Number.parseFloat(styles.paddingBottom) || 0;
  categoryVisibleHeight.value = Math.ceil(lastVisibleItem.offsetTop + lastVisibleItem.offsetHeight + paddingBottom);
}

function scheduleActiveCategoryFrameUpdate() {
  nextTick(() => {
    if (categoryFrameUpdateFrame) {
      window.cancelAnimationFrame(categoryFrameUpdateFrame);
    }
    if (categoryFrameUpdateTimer) {
      window.clearTimeout(categoryFrameUpdateTimer);
    }

    categoryFrameUpdateFrame = window.requestAnimationFrame(() => {
      updateCategoryVisibleHeight();
      updateActiveCategoryFrame();
      categoryFrameUpdateTimer = window.setTimeout(() => {
        updateCategoryVisibleHeight();
        updateActiveCategoryFrame();
      }, 340);
    });
  });
}

function handleCategoryLayoutChange() {
  scheduleActiveCategoryFrameUpdate();
}

function handleCategoryScroll() {
  categoryScrollTop.value = categoryBarRef.value?.scrollTop || 0;
  updateActiveCategoryFrame();
}

function clearPressedCategoryControl() {
  if (pressedCategoryControlTimer) {
    window.clearTimeout(pressedCategoryControlTimer);
    pressedCategoryControlTimer = 0;
  }
  pressedCategoryControl.value = '';
}

function pressCategoryControl(value) {
  clearPressedCategoryControl();
  pressedCategoryControl.value = value;
  pressedCategoryControlTimer = window.setTimeout(clearPressedCategoryControl, 220);
}

function getCategoryScrollStep() {
  const activeEl = categoryButtonRefs.get(activeCategory.value);
  const firstEl = categoryBarRef.value?.querySelector?.('.featured-category');
  const itemHeight = activeEl?.offsetHeight || firstEl?.offsetHeight || 116;
  return itemHeight + 12;
}

function scrollFeaturedCategories(step) {
  categoryBarRef.value?.scrollBy({
    top: step * getCategoryScrollStep(),
    behavior: 'smooth',
  });
}

function focusActiveCategory() {
  categoryBarRef.value
    ?.querySelector('.featured-category--active')
    ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  scheduleActiveCategoryFrameUpdate();
}

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function getPlanarPoint(source) {
  const x = toNumber(source?.LABEL_X);
  const y = toNumber(source?.LABEL_Y);
  return x === null || y === null ? null : { x, y };
}

function getFloorNumber(source) {
  return toNumber(source?.FLOOR_NUMBER);
}

function getLngLat(source) {
  const point = getPlanarPoint(source);
  if (!point) return null;
  return $brtmap.$map?.mercatorToLngLat?.({ x: point.x, y: point.y });
}

function getDistanceMeters(source) {
  const fromPoint = getDistancePoint(screenInfo.value);
  const toPoint = getDistancePoint(source);
  if (fromPoint && toPoint) {
    const fromFloor = readFiniteNumber(screenInfo.value?.floorNumber ?? screenInfo.value?.FLOOR_NUMBER);
    const toFloor = readFiniteNumber(source?.FLOOR_NUMBER);
    const floorOffset = fromFloor !== null && toFloor !== null ? Math.abs(fromFloor - toFloor) * 20 : 0;
    return Math.round(Math.hypot(toPoint.x - fromPoint.x, toPoint.y - fromPoint.y) + floorOffset);
  }

  return null;
}

function preparePoi(source) {
  const poi = { ...source };
  const lngLat = getLngLat(poi);
  if (lngLat) {
    poi.LNG = lngLat.lng;
    poi.LAT = lngLat.lat;
  }

  const floorNumber = getFloorNumber(poi);
  if (floorNumber !== null) poi.FLOOR_NUMBER = floorNumber;

  const distance = getDistanceMeters(source);
  if (distance !== null) poi.DISTANCE = distance;

  return poi;
}

function sortByDistance(list) {
  const poiList = list.map(preparePoi);
  if (!poiList.every((item) => Number.isFinite(Number(item.DISTANCE)))) return poiList;
  return poiList.sort((a, b) => Number(a.DISTANCE) - Number(b.DISTANCE));
}

function formatDistance(source) {
  return formatReportedPoiDistance(screenInfo.value, source, text('meter'));
}

function metaItems(item) {
  return [
    { key: 'region', text: getRegionText(item) },
    { key: 'room', text: getValue(item, ['ROOM_NUM', 'roomNum', 'roomNo', 'storeNo']) },
    { key: 'floor', text: getValue(item, ['FLOOR_NAME', 'floorName', 'floorNumber', 'FLOOR_NUMBER']) },
    { key: 'distance', text: formatDistance(item) },
  ].filter((meta) => meta.text);
}

function poiName(item) {
  return getLocalizedValue(item, ['NAME', 'name', 'POI_NAME', 'poiName'], ['NAME_EN', 'EN', 'nameEn', 'enName']);
}

function categoryName(item) {
  return getLocalizedValue(item, ['CATEGORY_NAME', 'CATEGORY', 'categoryName'], ['CATEGORY_EN', 'CATEGORY_NAME_EN', 'categoryNameEn', 'categoryEn']);
}

function regionName(item) {
  return isEnglish.value ? item.en : item.zh;
}

function assertApiSuccess(response, fallbackMessage) {
  if (response?.code !== undefined && response.code !== 0) {
    throw new Error(response.message || response.msg || fallbackMessage);
  }
}

function unwrapListResponse(response) {
  return response?.result ?? response?.data ?? response ?? {};
}

async function selectCategoryItem(item) {
  clearMarkers();
  clearPoiSelection();
  await router.push({
    path: '/search',
    query: {
      categoryId: String(item.CATEGORY_ID ?? item.ID),
      name: categoryName(item),
    },
  });
}

async function selectRegion(item) {
  if (!item) return;

  activeRegion.value = item.key;
  clearMarkers();
  clearPoiSelection();

  const query = { ...route.query };
  delete query.category;
  delete query.mode;
  delete query.pageType;
  delete query.tab;
  await router.replace({ path: '/map', query });

  const map = $brtmap.$map;
  if (!map) return;

  const focusRegion = () => map.easeTo?.(item.view);
  const buildingID = activeBuildingId.value;
  const floorPayload = buildingID ? { buildingID, floor: item.floor } : item.floor;
  let focused = false;
  const done = () => {
    if (focused) return;
    focused = true;
    focusRegion();
  };

  map.setFloor?.(floorPayload, done);
  window.setTimeout(done, 500);
}

function clearPoiSelection() {
  $brtmap.events.emit('map.click');
}

function resetFeaturedState() {
  requestId += 1;
  activeCategory.value = '';
  activeRegion.value = 'all';
  rawResults.value = [];
  loading.value = false;
  loadingMore.value = false;
  optionsLoading.value = false;
  errorText.value = '';
  currentPage.value = 1;
  pageTotal.value = 0;
  totalNum.value = 0;
  lastPageCount.value = 0;
  categoryScrollTop.value = 0;
  categoryBarRef.value?.scrollTo?.({ top: 0 });
  activeCategoryFrame.value = {
    ...activeCategoryFrame.value,
    visible: false,
  };
  clearPressedCategoryControl();
  clearMarkers();
  clearPoiSelection();
  scheduleActiveCategoryFrameUpdate();
}

async function loadFeaturedOptions() {
  rawCategories.value = [];
  rawResults.value = [];
  errorText.value = '';
  clearMarkers();
  clearPoiSelection();

  if (!activeProjectId.value || !activeBuildingId.value || !featuredUniqueKey.value) {
    errorText.value = text('missingProject');
    return;
  }

  optionsLoading.value = true;
  try {
    const response = await getFeaturedFilterOptions(activeProjectId.value, activeBuildingId.value, featuredUniqueKey.value);
    assertApiSuccess(response, text('loadFailed'));
    if (!Array.isArray(response?.result?.RECOMMENDS)) throw new Error('RECOMMENDS is not an array');
    rawCategories.value = response.result.RECOMMENDS;
  } catch (error) {
    console.warn('[featured options]', error);
    errorText.value = text('loadFailed');
  } finally {
    optionsLoading.value = false;
  }
}

async function loadFeaturedItems() {
  return loadFeaturedList();
}

async function loadFeaturedList({ append = false } = {}) {
  const category = activeCategoryItem.value;
  const nextPage = append ? currentPage.value + 1 : 1;

  if (append && (!hasMore.value || loading.value || loadingMore.value)) return;

  if (!append) {
    rawResults.value = [];
    currentPage.value = 1;
    pageTotal.value = 0;
    totalNum.value = 0;
    lastPageCount.value = 0;
    errorText.value = '';
    clearMarkers();
    clearPoiSelection();
  }

  if (!category) return;
  if (!activeProjectId.value || !activeBuildingId.value || !featuredUniqueKey.value) {
    errorText.value = text('missingProject');
    return;
  }

  const nextRequestId = ++requestId;
  if (append) loadingMore.value = true;
  else loading.value = true;
  try {
    const response = await getFeaturedPoiList(activeProjectId.value, activeBuildingId.value, {
      uniqueKey: featuredUniqueKey.value,
      categoryId: category.ID,
      activityIds: [],
      floor: '',
      pageNo: nextPage,
      pageSize,
    });
    assertApiSuccess(response, text('loadFailed'));
    if (nextRequestId !== requestId) return;
    const result = unwrapListResponse(response);
    const list = Array.isArray(result.CONTENT)
      ? result.CONTENT
      : Array.isArray(result.list)
        ? result.list
        : [];
    const nextResults = sortByDistance(list);
    rawResults.value = append ? [...rawResults.value, ...nextResults] : nextResults;
    currentPage.value = nextPage;
    pageTotal.value = Number(result.PAGE_TOTAL ?? result.pages ?? result.totalPages) || 0;
    totalNum.value = Number(result.TOTAL_NUM ?? result.total ?? result.totalCount) || 0;
    lastPageCount.value = list.length;
    await nextTick();
    renderMarkers({ focus: !append });
  } catch (error) {
    console.warn('[featured search]', error);
    if (nextRequestId === requestId && !append) errorText.value = text('loadFailed');
  } finally {
    if (nextRequestId === requestId) {
      loading.value = false;
      loadingMore.value = false;
    }
  }
}

function handleResultScroll(event) {
  const target = event.currentTarget;
  if (!target || !hasMore.value || loading.value || loadingMore.value) return;

  const distanceToBottom = target.scrollHeight - target.scrollTop - target.clientHeight;
  if (distanceToBottom <= 80) {
    loadFeaturedList({ append: true });
  }
}

function stopMarkerEvent(event) {
  event?.preventDefault?.();
  event?.stopPropagation?.();
}

function createMarkerElement(item) {
  const marker = document.createElement('span');
  marker.className = 'featured-map-marker';
  marker.setAttribute('role', 'button');
  marker.setAttribute('aria-label', poiName(item));

  const hit = document.createElement('span');
  hit.className = 'featured-map-marker__hit';
  hit.setAttribute('aria-hidden', 'true');

  const icon = document.createElement('i');
  icon.className = 'featured-map-marker__icon';
  icon.setAttribute('aria-hidden', 'true');
  if (activeCategoryItem.value?.IMAGE_URL) {
    icon.style.backgroundImage = `url("${String(activeCategoryItem.value.IMAGE_URL).replace(/"/g, '%22')}")`;
  }

  marker.appendChild(hit);
  marker.appendChild(icon);
  return marker;
}

function createFeaturedMarker(item) {
  if (!window.brtmap?.Symbol?.DivMarker || !$brtmap.$map) return null;

  const handleClick = (event) => {
    stopMarkerEvent(event);
    selectPoi(item);
  };
  const element = createMarkerElement(item);
  const marker = new brtmap.Symbol.DivMarker({
    className: 'featured-map-marker-layer',
    content: element,
    clickable: true,
  }).addTo($brtmap.$map);

  setFeaturedMarkerCoords(marker, item);
  marker._poi = item;
  marker.on?.('click', handleClick);
  marker.show?.();
  return { marker, element, handleClick };
}

function setFeaturedMarkerCoords(marker, item) {
  if (!marker || !Number.isFinite(Number(item.LNG)) || !Number.isFinite(Number(item.LAT))) return;
  marker.setCoords?.({ lng: item.LNG, lat: item.LAT }, item.FLOOR_NUMBER, activeBuildingId.value);
}

function renderMarkers({ focus = true } = {}) {
  if (!isMapReady || !$brtmap.$map) return;
  clearMarkers();

  results.value.forEach((item) => {
    if (!Number.isFinite(Number(item.LNG)) || !Number.isFinite(Number(item.LAT)) || !Number.isFinite(Number(item.FLOOR_NUMBER))) return;

    const markerItem = createFeaturedMarker(item);
    if (markerItem) markers.set(item.POI_ID, markerItem);
  });

  $brtmap.$map?.render?.();
  if (focus) focusFeaturedBounds();
}

function clearMarkers() {
  markers.forEach(({ marker, element, handleClick }) => {
    element?.removeEventListener?.('click', handleClick);
    element?.removeEventListener?.('pointerdown', stopMarkerEvent);
    marker?.remove?.();
  });
  markers.clear();
  $brtmap.$map?.render?.();
}

function isFeaturedAutoFocusSuppressed() {
  return Number($brtmap.suppressFeaturedAutoFocusUntil) > Date.now();
}

function pickVisibleFloor(items) {
  const screenFloor = toNumber(screenInfo.value?.floorNumber);
  if (screenFloor !== null && items.some((item) => item.FLOOR_NUMBER === screenFloor)) {
    return screenFloor;
  }

  const currentFloor = toNumber($brtmap.$map?.getCurrentFloorInfo?.()?.floorNumber);
  if (currentFloor !== null && items.some((item) => item.FLOOR_NUMBER === currentFloor)) {
    return currentFloor;
  }

  return items[0]?.FLOOR_NUMBER;
}

function fitFeaturedItemsBounds(items) {
  const map = $brtmap.$map;
  if (!map || !items.length) return;

  const coordinates = items.map((item) => [item.LNG, item.LAT]);
  const [lng, lat] = coordinates[0];
  const bounds = coordinates.reduce((bound, coord) => {
    bound.min[0] = Math.min(bound.min[0], coord[0]);
    bound.min[1] = Math.min(bound.min[1], coord[1]);
    bound.max[0] = Math.max(bound.max[0], coord[0]);
    bound.max[1] = Math.max(bound.max[1], coord[1]);
    return bound;
  }, { min: [lng, lat], max: [lng, lat] });

  map.fitBounds?.(bounds, {
    zoomFactor: -1.5,
    padding: {
      bottom: 300,
      left: 100,
      right: 100,
      top: 300,
    },
  });
}

function getMarkerItems() {
  return results.value.filter((item) => Number.isFinite(Number(item.LNG)) && Number.isFinite(Number(item.LAT)) && Number.isFinite(Number(item.FLOOR_NUMBER)));
}

function focusCurrentFloorBounds() {
  if (isFeaturedAutoFocusSuppressed()) return;

  const currentFloor = toNumber($brtmap.$map?.getCurrentFloorInfo?.()?.floorNumber);
  if (currentFloor === null) return;

  const floorItems = getMarkerItems().filter((item) => item.FLOOR_NUMBER === currentFloor);
  fitFeaturedItemsBounds(floorItems);
}

function focusFeaturedBounds() {
  if (isFeaturedAutoFocusSuppressed()) return;

  const map = $brtmap.$map;
  if (!map || !results.value.length) return;

  const markerItems = getMarkerItems();
  if (!markerItems.length) return;

  const visibleFloor = pickVisibleFloor(markerItems);
  const floorItems = visibleFloor === null
    ? markerItems
    : markerItems.filter((item) => item.FLOOR_NUMBER === visibleFloor);
  const targetItems = floorItems.length ? floorItems : markerItems;
  const target = targetItems[0];

  const currentFloor = map.getCurrentFloorInfo?.();
  const currentFloorNumber = toNumber(currentFloor?.floorNumber);
  if (target.FLOOR_NUMBER !== currentFloorNumber && map.setFloor) {
    map.setFloor({ buildingID: activeBuildingId.value, floor: target.FLOOR_NUMBER }, () => fitFeaturedItemsBounds(targetItems));
    return;
  }

  fitFeaturedItemsBounds(targetItems);
}

function selectPoi(item) {
  if (!item) return;

  $brtmap.events.emit('poi.click', item);
}

watch(
  () => [route.path, route.query.category],
  ([path, value]) => {
    if (path !== '/map') return;
    activeCategory.value = readRouteValue(value);
  },
  { immediate: true },
);

watch(
  [activeProjectId, activeBuildingId, currentLocale, featuredUniqueKey],
  loadFeaturedOptions,
  { immediate: true },
);

watch(
  categories,
  handleCategoryLayoutChange,
  { flush: 'post' },
);

onMounted(() => {
  scheduleActiveCategoryFrameUpdate();
  window.addEventListener('resize', handleCategoryLayoutChange);
  window.addEventListener(resetUserStateEventName, resetFeaturedState);
  $brtmap.onReady(() => {
    isMapReady = true;
    $brtmap.$map?.on?.('floorChanged', focusCurrentFloorBounds);
    renderMarkers();
  });
});

onBeforeUnmount(() => {
  requestId += 1;
  if (categoryFrameUpdateFrame) {
    window.cancelAnimationFrame(categoryFrameUpdateFrame);
  }
  if (categoryFrameUpdateTimer) {
    window.clearTimeout(categoryFrameUpdateTimer);
  }
  clearPressedCategoryControl();
  window.removeEventListener('resize', handleCategoryLayoutChange);
  window.removeEventListener(resetUserStateEventName, resetFeaturedState);
  $brtmap.$map?.off?.('floorChanged', focusCurrentFloorBounds);
  clearMarkers();
  clearPoiSelection();
});
</script>

<style lang="less">
.featured-map-marker-layer {
  z-index: 5;
  pointer-events: auto;
}

.featured-map-marker {
  position: relative;
  display: block;
  width: 0;
  height: 0;
  pointer-events: auto;
  cursor: pointer;
}

.featured-map-marker__hit {
  position: absolute;
  top: -72px;
  left: 50%;
  z-index: 4;
  display: block;
  width: 68px;
  height: 80px;
  background: transparent;
  pointer-events: auto;
  transform: translateX(-50%);
}

.featured-map-marker::before {
  position: absolute;
  top: -20px;
  left: 50%;
  z-index: 2;
  width: 0;
  height: 0;
  border-top: 12px solid #b98149;
  border-right: 7px solid transparent;
  border-left: 7px solid transparent;
  filter: drop-shadow(0 2px 2px rgba(70, 44, 20, 0.22));
  transform: translateX(-50%);
  content: "";
}

.featured-map-marker::after {
  position: absolute;
  top: -5px;
  left: 50%;
  z-index: 3;
  width: 9px;
  height: 9px;
  box-sizing: border-box;
  border: 2px solid #ffffff;
  border-radius: 50%;
  background: #ff2a23;
  box-shadow: 0 1px 4px rgba(44, 28, 24, 0.28);
  transform: translateX(-50%);
  content: "";
}

.featured-map-marker__icon {
  position: absolute;
  left: 50%;
  bottom: 18px;
  z-index: 2;
  width: 50px;
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  border: 2px solid #ffffff;
  border-radius: 50%;
  background-color: #ffffff;
  background-position: center;
  background-repeat: no-repeat;
  background-size: 34px 34px;
  box-shadow: 0 3px 10px rgba(28, 44, 71, 0.24);
  transform: translateX(-50%);
  transform-origin: center bottom;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.featured-map-marker:active .featured-map-marker__icon {
  box-shadow: 0 2px 7px rgba(28, 44, 71, 0.22);
  transform: translateX(-50%) scale(0.94);
}
</style>

<style lang="less" scoped>
.featured-layer {
  position: absolute;
  inset: 0;
  z-index: 9;
  --featured-panel-left: 36px;
  --featured-category-top: 96px;
  --featured-category-width: 136px;
  --featured-results-left: 188px;
  --featured-results-top: var(--featured-category-top);
  --featured-results-safe-bottom: calc(var(--brt-screen-footer-height) + 28px);
  pointer-events: none;
}

.featured-category-card {
  position: absolute;
  top: var(--featured-category-top);
  left: var(--featured-panel-left);
  box-sizing: border-box;
  width: var(--featured-category-width);
  max-width: var(--featured-category-width);
  max-height: calc(100% - var(--featured-category-top) - var(--featured-results-safe-bottom));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid rgba(var(--brt-screen-theme-rgb), 0.18);
  border-radius: 16px;
  background:
    radial-gradient(circle at 38% 0%, rgba(255, 255, 255, 0.96), rgba(255, 255, 255, 0) 42%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.96) 0%, rgba(255, 250, 244, 0.94) 100%);
  box-shadow:
    0 12px 34px rgba(88, 64, 38, 0.13),
    0 3px 10px rgba(88, 64, 38, 0.08),
    inset 0 0 0 1px rgba(255, 255, 255, 0.74);
  backdrop-filter: blur(8px);
  pointer-events: auto;
  transition:
    border-radius 0.24s ease,
    box-shadow 0.24s ease;
}

.featured-layer--has-results .featured-category-card {
  border-right-color: rgba(237, 209, 176, 0.34);
  border-radius: 16px 12px 12px 16px;
}

.featured-category-list {
  position: relative;
  min-height: 0;
  box-sizing: border-box;
  max-height: min(
    calc(100vh - var(--featured-category-top) - var(--featured-results-safe-bottom) - 76px),
    var(--featured-category-visible-height, calc(100vh - var(--featured-category-top) - var(--featured-results-safe-bottom) - 76px))
  );
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  padding: 10px;
  scroll-behavior: smooth;
  scrollbar-width: none;
  touch-action: pan-y;
}

.featured-category-list::-webkit-scrollbar {
  display: none;
}

.featured-category-arrow {
  position: relative;
  width: 100%;
  height: 38px;
  flex: 0 0 38px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  color: rgba(83, 67, 51, 0.72);
  background: transparent;
  cursor: pointer;
  transition:
    transform 0.15s ease,
    color 0.2s ease,
    background 0.2s ease,
    box-shadow 0.2s ease;
}

.featured-category-arrow::before {
  position: absolute;
  inset: 0 12px;
  background: linear-gradient(90deg, transparent, rgba(var(--brt-screen-theme-rgb), 0.11), transparent);
  opacity: 0;
  content: "";
  transition: opacity 0.2s ease;
}

.featured-category-arrow i {
  position: relative;
  z-index: 1;
  font-size: 18px;
  font-style: normal;
  line-height: 1;
}

.featured-category-arrow:disabled {
  color: #c8c3bd;
  cursor: default;
}

.featured-category-arrow:active:not(:disabled) {
  transform: scale(0.94);
}

.featured-category-arrow--pressed:not(:disabled) {
  color: var(--brt-screen-theme);
  background: rgba(var(--brt-screen-theme-rgb), 0.12);
  box-shadow: inset 0 0 16px rgba(var(--brt-screen-theme-rgb), 0.18);
  transform: scale(0.94);
}

.featured-category-arrow--pressed:not(:disabled)::before {
  opacity: 1;
}

.featured-category-frame {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 0;
  width: var(--featured-category-frame-width);
  height: var(--featured-category-frame-height);
  border-radius: 14px;
  background:
    radial-gradient(circle at 50% 10%, rgba(255, 255, 255, 0.75), rgba(255, 255, 255, 0) 44%),
    linear-gradient(180deg, rgba(185, 129, 73, 0.2), rgba(185, 129, 73, 0.1));
  box-shadow:
    inset 0 0 0 1px rgba(185, 129, 73, 0.16),
    0 6px 14px rgba(185, 129, 73, 0.12);
  pointer-events: none;
  transform: translate3d(var(--featured-category-frame-x), var(--featured-category-frame-y), 0);
  transition:
    transform 0.34s cubic-bezier(0.22, 1, 0.36, 1),
    width 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    height 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.featured-category {
  position: relative;
  z-index: 1;
  width: 114px;
  box-sizing: border-box;
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 6px 12px;
  border: 0;
  border-radius: 14px;
  color: var(--brt-screen-text);
  background: transparent;
  font: inherit;
  cursor: pointer;
  transition: background 0.18s ease, transform 0.18s ease;
}

.featured-category:active {
  transform: scale(0.97);
}

.featured-category--active {
  background: transparent;
}

.featured-category__icon {
  width: 46px;
  height: 46px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.featured-category__image {
  display: block;
  width: 46px;
  height: 46px;
  object-fit: contain;
}

.featured-category__label {
  max-width: 104px;
  overflow: visible;
  color: var(--brt-screen-text);
  font-size: 16px;
  font-weight: 500;
  line-height: 19px;
  text-align: center;
  overflow-wrap: anywhere;
  white-space: normal;
}

.featured-results {
  position: absolute;
  top: var(--featured-results-top);
  left: var(--featured-results-left);
  width: 320px;
  max-height: calc(100% - var(--featured-results-top) - var(--featured-results-safe-bottom));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0 18px;
  border: 1px solid rgba(237, 209, 176, 0.64);
  border-radius: 12px 16px 16px 12px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.99) 0%, rgba(255, 252, 248, 0.96) 100%);
  box-shadow:
    var(--brt-screen-shadow),
    inset 0 0 0 1px rgba(255, 255, 255, 0.76);
  pointer-events: auto;
  animation: featured-results-enter 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.featured-results__summary {
  flex: 0 0 64px;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  border-bottom: 1px solid #eeeeee;
  color: var(--brt-screen-text);
  font-size: 20px;
  line-height: 1;
  white-space: nowrap;
}

.featured-results__content {
  min-height: 0;
  flex: 0 1 auto;
  overflow-x: hidden;
  overflow-y: auto;
  padding-bottom: 10px;
  overscroll-behavior-y: contain;
  scrollbar-width: none;
  touch-action: pan-y;
}

.featured-results__content::-webkit-scrollbar {
  display: none;
}

.featured-results__state {
  min-height: 166px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #595959;
  font-size: 20px;
  line-height: 1.35;
  text-align: center;
}

.featured-load-more {
  min-height: 58px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #8c8c8c;
  font-size: 18px;
  line-height: 1;
}

.featured-load-more--more {
  cursor: default;
}

.featured-result {
  width: 100%;
  min-height: 83px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 10px;
  padding: 12px 0;
  border: 0;
  border-bottom: 1px solid #eeeeee;
  color: inherit;
  background: #ffffff;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.featured-result:active {
  background: rgba(185, 129, 73, 0.08);
}

.featured-result__name {
  max-width: 100%;
  overflow: hidden;
  color: var(--brt-screen-text);
  font-size: 24px;
  font-weight: 600;
  line-height: 1;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.featured-result__meta {
  max-width: 100%;
  display: flex;
  align-items: center;
  gap: 5px;
  color: #595959;
  font-size: 16px;
  line-height: 1;
  white-space: nowrap;
}

.featured-result__meta-icon {
  flex: 0 0 auto;
  color: #595959;
  font-size: 17px;
}

.featured-result__meta-text {
  flex: 0 0 auto;
  opacity: 0.86;
}

.featured-result__meta-text+.featured-result__meta-text::before {
  display: inline-block;
  width: 1px;
  height: 8px;
  margin-right: 8px;
  background: #cccccc;
  content: "";
}

/* Canton Fair map quick filters */
.featured-layer {
  --featured-results-left: 36px;
  --featured-results-top: 80px;
  --featured-results-safe-bottom: calc(var(--brt-screen-footer-height) + 224px);
}

.featured-category-card {
  top: auto;
  left: 50%;
  bottom: calc(var(--brt-screen-footer-height) + 22px);
  width: 900px;
  max-width: calc(100vw - 500px);
  max-height: none;
  display: block;
  padding: 10px 14px 12px;
  overflow: visible;
  border: 0;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.97);
  box-shadow: 0 8px 22px rgba(40, 64, 96, 0.16);
  backdrop-filter: blur(8px);
  transform: translateX(-50%);
}

.featured-layer--has-results .featured-category-card {
  border-radius: 18px;
}

.featured-region-list {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  align-items: center;
  height: 52px;
}

.featured-region {
  min-width: 0;
  height: 44px;
  padding: 0 10px;
  overflow: hidden;
  border: 0;
  border-radius: 12px;
  color: #303030;
  background: transparent;
  font: inherit;
  font-size: 21px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}

.featured-region--active {
  color: #ffffff;
  background: #1890ff;
}

.featured-category-list {
  min-height: 0;
  max-height: none;
  display: grid;
  grid-template-columns: repeat(10, minmax(0, 1fr));
  align-items: start;
  gap: 4px;
  padding: 8px 0 0;
  overflow: visible;
}

.featured-category {
  width: auto;
  min-width: 0;
  gap: 5px;
  padding: 0 2px;
  border-radius: 10px;
}

.featured-category--active {
  color: #1890ff;
  background: rgba(24, 144, 255, 0.1);
}

.featured-category__icon {
  width: 42px;
  height: 42px;
}

.featured-category__image {
  width: 42px;
  height: 42px;
}

.featured-category__label {
  width: 100%;
  overflow: hidden;
  font-size: 15px;
  line-height: 20px;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@keyframes featured-results-enter {
  from {
    opacity: 0;
    transform: translate3d(-14px, 0, 0);
  }

  to {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}

</style>
