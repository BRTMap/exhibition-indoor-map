<template>
  <div class="brand-page">
    <main class="brand-main">
      <nav
        v-if="tabs.length"
        class="brand-tabs"
        aria-label="Brand categories"
      >
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          class="brand-tab"
          :class="{ 'brand-tab--active': activeTab === tab.key }"
          @click="selectTab(tab.key)"
        >
          {{ tab.label }}
        </button>
      </nav>

      <h1
        v-else
        class="brand-title"
      >
        {{ pageTitle }}
      </h1>

      <section
        class="brand-content"
        :class="{ 'brand-content--tabs': tabs.length }"
      >
        <div
          v-if="errorText"
          class="brand-state brand-state--error"
        >
          <i class="brt-icon brt-guanbi3 brand-state__icon" aria-hidden="true" />
          <span>{{ errorText }}</span>
          <button type="button" class="brand-state__button" @click="loadCurrentState">
            {{ t('brand.retry') }}
          </button>
        </div>

        <div
          v-else
          class="brand-layout"
        >
          <div
            ref="brandGridRef"
            class="brand-grid"
            role="region"
            :aria-label="pageTitle"
            tabindex="0"
            @scroll="handleScroll"
          >
            <PoiCard
              v-for="item in items"
              :key="item.id"
              :item="item"
              :class="{ 'brand-card--category': item.targetType === 'category' }"
              meta-wrap
              @click="handleItemClick(item)"
            />

            <div
              v-if="loading && !items.length"
              class="brand-state"
            >
              <ProjectLoadingLogo :size="34" />
              <span>{{ t('search.loadMore.loading') }}</span>
            </div>


            <div
              v-else-if="loadingMore"
              class="brand-state brand-state--more"
            >
              <ProjectLoadingLogo :size="34" />
            </div>
          </div>

          <aside
            v-if="isSearchState && regions.length"
            class="brand-filters"
          >
            <div
              v-if="currentRegion?.floors?.length"
              class="brand-filter-list"
            >
              <button
                v-for="floor in currentRegion.floors"
                :key="floor.id || floor.name"
                type="button"
                class="brand-filter"
                :class="{ 'brand-filter--active': currentFloor?.id === floor.id }"
                @click="selectFloor(floor)"
              >
                {{ floorLabel(floor) }}
              </button>
            </div>

            <div class="brand-filter-list">
              <button
                v-for="region in regions"
                :key="region.key"
                type="button"
                class="brand-filter"
                :class="{ 'brand-filter--active': currentRegion?.key === region.key }"
                @click="selectRegion(region)"
              >
                {{ regionLabel(region) }}
              </button>
            </div>
          </aside>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup>
import ProjectLoadingLogo from '@/components/project-loading-logo/Index.vue';
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';
import PoiCard from '@/components/poi-card/Index.vue';
import { getBrandFilterOptions, searchPoiRegions, searchPois } from '@/api';
import i18n from '@/i18n';
import { useAppStore } from '@/pinia';

const searchPageSize = 20;
const hotSearchKeys = { exhibition: 'Zone', food: '3', service: '4' };
const allRegionKey = '__all__';
const allFloorId = '';
const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const { project, projectId } = storeToRefs(appStore);
const activeTab = ref('');
const items = shallowRef([]);
const regions = shallowRef([]);
const currentRegion = ref(null);
const currentFloor = ref(null);
const loading = ref(false);
const loadingMore = ref(false);
const errorText = ref('');
const pageNo = ref(0);
const pageTotal = ref(0);
const brandGridRef = ref(null);
let requestId = 0;
let brandStateKey = '';

defineOptions({
  name: 'BrandPage',
});

const activeProjectId = computed(() => projectId.value || project.value?.id || '');
const activeBuildingId = computed(() => project.value?.building?.id || '');
const currentLocale = computed(() => i18n.global.locale?.value || i18n.global.locale);
const isEnglish = computed(() => currentLocale.value === 'en');
const queryKey = computed(() => String(route.query.queryKey || '').toLowerCase());
const pageKind = computed(() => {
  if (queryKey.value === 'exhibition') return 'exhibition';
  if (queryKey.value === 'service') return 'service';
  return 'food';
});
const tabs = computed(() => {
  if (pageKind.value === 'exhibition') {
    return [
      { key: 'area', label: isEnglish.value ? 'Exhibition Area' : '展区' },
      { key: 'hall', label: isEnglish.value ? 'Exhibition Hall' : '展厅' },
    ];
  }
  if (pageKind.value === 'service') {
    return [{ key: 'service', label: isEnglish.value ? 'Service' : '服务' }];
  }
  return [];
});
const pageTitle = computed(() => {
  if (route.query.name) return String(route.query.name);
  return isEnglish.value ? 'Food & Beverages' : '餐饮';
});
const isSearchState = computed(() => (
  pageKind.value === 'exhibition' && activeTab.value === 'hall'
));

function t(key) {
  return i18n.global.t(key);
}

function getValue(source, keys) {
  for (const key of keys) {
    const value = source?.[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return '';
}

function getLocalizedValue(source, zhKeys, enKeys) {
  const localized = getValue(source, isEnglish.value ? enKeys : zhKeys);
  return localized || getValue(source, zhKeys) || getValue(source, enKeys);
}

function normalizeUrl(value) {
  if (typeof value !== 'string' || !value) return '';
  if (value.startsWith('//')) return `${window.location.protocol}${value}`;
  return value;
}

function normalizePoi(source) {
  const poiId = getValue(source, ['POI_ID', 'poiId', 'ID', 'id']);
  const name = getLocalizedValue(
    source,
    ['NAME', 'name', 'POI_NAME', 'poiName'],
    ['NAME_EN', 'nameEn', 'enName']
  );
  if (!poiId && !name) return null;

  const region = getLocalizedValue(
    source,
    ['REGION_NAME', 'regionName'],
    ['REGION_EN', 'REGION_NAME_EN', 'regionNameEn']
  );
  const floor = getValue(source, ['FLOOR_NAME', 'floorName']);
  const category = getLocalizedValue(
    source,
    ['CATEGORY_NAME', 'categoryName'],
    ['CATEGORY_EN', 'CATEGORY_NAME_EN', 'categoryNameEn']
  );

  return {
    id: poiId || name,
    poiId,
    buildingId: getValue(source, ['BUILDING_ID', 'buildingId']) || activeBuildingId.value,
    name,
    image: normalizeUrl(getValue(source, ['ICON', 'IMAGE_URL', 'imageUrl'])),
    metaItems: [
      { key: 'region', text: region },
      { key: 'floor', text: floor },
    ].filter(item => item.text),
    tags: category ? [{ text: category }] : [],
    targetType: 'poi',
  };
}

function normalizeCategory(source) {
  const id = getValue(source, ['ID', 'id', 'CATEGORY_ID', 'categoryId']);
  const name = getLocalizedValue(
    source,
    ['CATEGORY_NAME', 'NAME', 'name'],
    ['CATEGORY_EN', 'NAME_EN', 'nameEn']
  );
  if (!id && !name) return null;

  return {
    id: id || name,
    categoryId: id,
    name,
    image: normalizeUrl(getValue(source, ['IMAGE_URL', 'ICON', 'imageUrl'])),
    metaItems: [],
    tags: [{ text: tabs.value.find(tab => tab.key === activeTab.value)?.label || pageTitle.value }],
    targetType: 'category',
  };
}

function createAllRegion() {
  return {
    key: allRegionKey,
    name: '全览',
    nameEn: 'All',
    regionIds: [],
    floors: [],
  };
}

function withAllRegions(rawRegions) {
  return [
    createAllRegion(),
    ...rawRegions.map(region => ({
      ...region,
      key: region.name,
      floors: region.floors.length
        ? [{ id: allFloorId, name: '全览', nameEn: 'All' }, ...region.floors]
        : [],
    })),
  ];
}

function regionLabel(region) {
  return isEnglish.value ? region.nameEn || region.name : region.name;
}

function floorLabel(floor) {
  return isEnglish.value ? floor.nameEn || floor.name : floor.name;
}

function unwrapResult(response) {
  if (response?.code !== undefined && response.code !== 0) {
    throw new Error(response.message || response.msg || t('brand.errors.listLoadFailed'));
  }
  return response?.result ?? response?.data ?? response ?? {};
}

function resetState() {
  requestId += 1;
  items.value = [];
  regions.value = [];
  currentRegion.value = null;
  currentFloor.value = null;
  loading.value = false;
  loadingMore.value = false;
  errorText.value = '';
  pageNo.value = 0;
  pageTotal.value = 0;
  if (brandGridRef.value) brandGridRef.value.scrollTop = 0;
}

async function loadCategoryState() {
  const currentRequestId = ++requestId;
  loading.value = true;
  errorText.value = '';

  try {
    const response = await getBrandFilterOptions(
      activeProjectId.value,
      activeBuildingId.value,
      hotSearchKeys[pageKind.value]
    );
    if (currentRequestId !== requestId) return;
    const result = unwrapResult(response);
    items.value = (Array.isArray(result.RECOMMENDS) ? result.RECOMMENDS : [])
      .map(normalizeCategory)
      .filter(Boolean);
  } catch (error) {
    if (currentRequestId !== requestId) return;
    console.warn('[brand category]', error);
    errorText.value = t('brand.errors.listLoadFailed');
  } finally {
    if (currentRequestId === requestId) loading.value = false;
  }
}

function createSearchParams(nextPage) {
  return {
    allowNameEmpty: false,
    category3Ids: [],
    key: isEnglish.value ? 'Exhibition Hall' : '展厅',
    pageNo: nextPage,
    pageSize: searchPageSize,
    ...(currentRegion.value?.regionIds.length && { regionIds: currentRegion.value.regionIds }),
    ...(currentFloor.value?.id && { floorId: currentFloor.value.id }),
  };
}

async function loadSearchState({ append = false, resetFilters = false } = {}) {
  if (append && (loadingMore.value || pageNo.value + 1 >= pageTotal.value)) return;

  const nextPage = append ? pageNo.value + 1 : 0;
  const currentRequestId = ++requestId;
  if (append) loadingMore.value = true;
  else loading.value = true;
  errorText.value = '';

  try {
    const projectId = activeProjectId.value;
    const params = createSearchParams(nextPage);
    const [response, availableRegions] = await Promise.all([
      searchPois(projectId, params),
      resetFilters ? searchPoiRegions(projectId, params) : null,
    ]);
    if (currentRequestId !== requestId) return;
    const result = unwrapResult(response);
    if (!Array.isArray(result.content)) throw new Error(t('brand.errors.listLoadFailed'));
    const nextItems = result.content
      .map(normalizePoi)
      .filter(Boolean);

    items.value = append ? [...items.value, ...nextItems] : nextItems;
    pageNo.value = Number(result.pageNo) || 0;
    pageTotal.value = Number(result.pageTotal) || 0;

    if (!append && resetFilters) {
      regions.value = withAllRegions(availableRegions);
      currentRegion.value = regions.value[0] || null;
      currentFloor.value = null;
      await nextTick();
      if (brandGridRef.value) brandGridRef.value.scrollTop = 0;
    }
  } catch (error) {
    if (currentRequestId !== requestId) return;
    console.warn('[brand search]', error);
    errorText.value = t('brand.errors.listLoadFailed');
  } finally {
    if (currentRequestId === requestId) {
      loading.value = false;
      loadingMore.value = false;
    }
  }
}

async function loadCurrentState() {
  if (!activeProjectId.value || !activeBuildingId.value) {
    errorText.value = t('brand.errors.missingProject');
    return;
  }

  items.value = [];
  regions.value = [];
  currentRegion.value = null;
  currentFloor.value = null;
  pageNo.value = 0;
  pageTotal.value = 0;
  if (isSearchState.value) await loadSearchState({ resetFilters: true });
  else await loadCategoryState();
}

function selectTab(tabKey) {
  if (activeTab.value === tabKey) return;
  activeTab.value = tabKey;
  loadCurrentState();
}

function selectRegion(region) {
  if (currentRegion.value?.key === region.key) return;
  currentRegion.value = region;
  currentFloor.value = region.floors?.[0] || null;
  loadSearchState();
}

function selectFloor(floor) {
  if (currentFloor.value?.id === floor.id) return;
  currentFloor.value = floor;
  loadSearchState();
}

function handleScroll(event) {
  if (!isSearchState.value || loading.value || loadingMore.value) return;
  const element = event.currentTarget;
  if (element.scrollHeight - element.scrollTop - element.clientHeight <= 80) {
    loadSearchState({ append: true });
  }
}

function handleItemClick(item) {
  if (item.targetType === 'category') {
    router.push({
      path: '/search',
      query: {
        categoryId: item.categoryId,
        name: item.name,
        t: Date.now(),
      },
    });
    return;
  }

  if (!item.poiId) return;
  router.push({
    path: '/map',
    query: {
      type: 1,
      poiId: item.poiId,
      t: Date.now(),
    },
  });
}

watch(
  [
    () => route.path,
    () => route.query.name,
    () => route.query.queryKey,
    activeProjectId,
    activeBuildingId,
    currentLocale,
  ],
  ([path]) => {
    if (path !== '/brand') return;

    const nextStateKey = [
      route.query.name || '',
      route.query.queryKey || '',
      activeProjectId.value || '',
      activeBuildingId.value || '',
      currentLocale.value || '',
    ].join('|');
    if (nextStateKey === brandStateKey) return;
    brandStateKey = nextStateKey;

    resetState();
    activeTab.value = pageKind.value === 'service'
      ? 'service'
      : pageKind.value === 'exhibition'
        ? 'area'
        : '';
    loadCurrentState();
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  requestId += 1;
});
</script>

<style lang="less" scoped>
.brand-page {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  color: #333333;
  background: rgba(255, 255, 255, 0.18);
}

.brand-main {
  --brand-tabs-height: 74px;
  --brand-tabs-gap: 22px;
  position: absolute;
  inset: 0;
}

.brand-title {
  height: 98px;
  margin: 0;
  padding: 0 65px;
  color: #ffffff;
  font-size: 40px;
  font-weight: 400;
  line-height: 98px;
}

.brand-tabs {
  position: absolute;
  z-index: 1;
  bottom: calc(var(--brt-screen-footer-height) + var(--brand-tabs-gap));
  left: 50%;
  display: flex;
  align-items: center;
  width: max-content;
  max-width: calc(100% - 40px);
  height: var(--brand-tabs-height);
  gap: 4px;
  padding: 10px 14px 12px;
  overflow-x: auto;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.97);
  box-shadow: 0 8px 22px rgba(40, 64, 96, 0.16);
  transform: translateX(-50%);
}

.brand-tab {
  flex: 0 0 auto;
  min-width: 145px;
  height: 44px;
  padding: 0 20px;
  border: 0;
  border-radius: 12px;
  color: #303030;
  background: transparent;
  font: inherit;
  font-size: 21px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.brand-tab--active {
  color: #ffffff;
  background: #1890ff;
}

.brand-filter:active {
  opacity: 0.8;
}

.brand-content {
  position: absolute;
  top: 98px;
  right: 20px;
  bottom: var(--brt-screen-footer-height);
  left: 20px;
  min-height: 0;
}

.brand-layout {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: flex-start;
  overflow: hidden;
}

.brand-grid {
  height: 100%;
  min-width: 0;
  flex: 1 1 auto;
  display: grid;
  align-content: start;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 32px 28px;
  padding: 0 45px 45px;
  overflow-y: auto;
  scrollbar-width: none;
}

.brand-content--tabs {
  top: 0;
  bottom: calc(var(--brt-screen-footer-height) + var(--brand-tabs-height) + 2 * var(--brand-tabs-gap));
}

.brand-content--tabs .brand-layout {
  padding-top: 45px;
}

.brand-grid::-webkit-scrollbar,
.brand-filter-list::-webkit-scrollbar {
  width: 0;
  height: 0;
}

.brand-filters {
  max-height: 100%;
  flex: 0 0 auto;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-left: 24px;
  overflow: hidden;
}

.brand-filter-list {
  max-height: 100%;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  padding: 12px;
  overflow-y: auto;
  border-radius: 12px;
  background: #ffffff;
}

.brand-filter {
  width: 100%;
  min-width: 72px;
  max-width: 150px;
  min-height: 60px;
  padding: 12px;
  border: 0;
  border-radius: 12px;
  color: #666666;
  background: transparent;
  font: inherit;
  font-size: 30px;
  font-weight: 400;
  line-height: 1.2;
  white-space: normal;
  cursor: pointer;
}

.brand-filter:not(:last-child) {
  margin-bottom: 14px;
}

.brand-filter--active {
  color: #ffffff;
  background: #1890ff;
}

.brand-grid :deep(.poi-card) {
  min-height: 182px;
  gap: 24px;
  padding: 25px 25px 25px 172px;
  border: 1px solid #d4d6e0;
  border-radius: 16px;
  background: #f4f5f9;
  box-shadow: none;
}

.brand-grid :deep(.brand-card--category) {
  min-height: 152px;
}

.brand-grid :deep(.poi-card:active) {
  opacity: 0.8;
  box-shadow: none;
  transform: none;
}

.brand-grid :deep(.poi-card__thumb) {
  position: absolute;
  top: 50%;
  left: 24px;
  width: 124px;
  height: 124px;
  border: 1px solid #d4d6e0;
  border-radius: 8px;
  transform: translateY(-50%);
}

.brand-grid :deep(.poi-card__thumb img) {
  width: 100px;
  height: 100px;
  margin: auto;
}

.brand-grid :deep(.poi-card__content) {
  gap: 10px;
}

.brand-grid :deep(.poi-card__name) {
  max-width: 100%;
  font-size: 38px;
  font-weight: 500;
}

.brand-grid :deep(.poi-card__meta) {
  max-width: 100%;
  color: #333333;
  font-size: 20px;
}

.brand-grid :deep(.poi-card__meta > .brt-icon) {
  display: none;
}

.brand-grid :deep(.poi-card__dot) {
  width: 2px;
  height: 2px;
  border-radius: 50%;
  background: #333333;
}

.brand-grid :deep(.poi-card__tag) {
  min-height: 0;
  padding: 2px 12px;
  border: 0;
  border-radius: 4px;
  color: #666666;
  background: rgba(57, 87, 138, 0.1);
  font-size: 24px;
}

.brand-state {
  grid-column: 1 / -1;
  min-height: 160px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: #999999;
  font-size: 24px;
}

.brand-state--error {
  width: 100%;
  height: 100%;
  flex-direction: column;
  font-size: 28px;
}

.brand-state--more {
  min-height: 72px;
}

.brand-state__icon {
  color: #1890ff;
  font-size: 56px;
}

.brand-state__button {
  min-width: 160px;
  height: 56px;
  padding: 0 28px;
  border: 0;
  border-radius: 8px;
  color: #ffffff;
  background: #1890ff;
  font: inherit;
  font-size: 24px;
  cursor: pointer;
}


</style>
