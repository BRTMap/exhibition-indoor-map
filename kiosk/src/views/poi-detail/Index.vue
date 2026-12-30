<template>
  <div class="poi-detail-page">
    <main class="poi-detail-main">
      <section v-if="loading" class="poi-detail-panel poi-detail-state">
        <ProjectLoadingLogo :size="58" />
        <div class="poi-detail-state__text">{{ t('poiDetail.loading') }}</div>
      </section>

      <section v-else-if="errorText" class="poi-detail-panel poi-detail-state">
        <i class="brt-icon brt-guanbi3 poi-detail-state__icon" aria-hidden="true"></i>
        <div class="poi-detail-state__text">{{ errorText }}</div>
        <button type="button" class="poi-detail-state__button" @click="loadPoiDetail">
          {{ t('poiDetail.reload') }}
        </button>
      </section>

      <section
        v-else-if="detail"
        class="poi-detail-panel"
        :class="{ 'poi-detail-panel--with-description': detail.description && !syncQrcode }"
      >
        <PoiMediaCarousel
          v-if="bannerMedia.length"
          :key="mediaVersion"
          :items="bannerMedia"
          :name="detail.name"
        />

        <div class="poi-detail-content">
          <div class="poi-detail-summary">
            <h1 class="poi-detail-name">{{ detail.name }}</h1>
            <div
              v-if="detail.metaItems.length"
              class="poi-detail-meta"
            >
              <i
                class="brt-icon brt-dingwei"
                aria-hidden="true"
              />
              <template
                v-for="(meta, metaIndex) in detail.metaItems"
                :key="meta.key"
              >
                <span
                  v-if="metaIndex > 0"
                  class="poi-detail-meta__dot"
                />
                <span>{{ meta.text }}</span>
              </template>
            </div>
            <div
              v-if="detail.tags.length"
              class="poi-detail-tags"
            >
              <span
                v-for="tag in detail.tags"
                :key="tag.text"
                class="poi-detail-tag"
                :class="{ 'poi-detail-tag--hot': tag.hot }"
              >
                {{ tag.text }}
              </span>
            </div>
            <div
              v-if="detail.infoItems.length"
              class="poi-detail-info"
            >
              <div
                v-for="info in detail.infoItems"
                :key="info.key"
                class="poi-detail-info__item"
              >
                <span class="poi-detail-info__label">{{ info.label }}</span>
                <span class="poi-detail-info__value">{{ info.text }}</span>
              </div>
            </div>
          </div>

          <div class="poi-detail-actions">
            <button
              type="button"
              class="poi-detail-action"
              :disabled="!detail"
              @click="handleGoHereClick"
            >
              <i class="brt-icon brt-daohang poi-detail-action__icon" aria-hidden="true"></i>
              <span class="poi-detail-action__label">{{ t('poiDetail.goHere') }}</span>
            </button>

            <button v-if="mapSyncUrl" type="button" class="poi-detail-action" :disabled="syncStatus === 'loading'" @click="handleSyncClick">
              <ProjectLoadingLogo v-if="syncStatus === 'loading'" :size="24" />
              <i v-else class="brt-icon brt-phone poi-detail-action__icon" aria-hidden="true"></i>
              <span class="poi-detail-action__label" aria-live="polite">{{ syncStatus ? t(`phoneSync.${syncStatus}`) : syncToMobileText }}</span>
            </button>

            <div v-if="syncQrcode" class="poi-detail-sync-popover">
              <button
                type="button"
                class="poi-detail-sync-close"
                @click="handleSyncQrcodeCloseClick"
              >
                <i class="brt-icon brt-guanbi3 poi-detail-sync-close__icon" aria-hidden="true"></i>
              </button>
              <div class="poi-detail-sync-qr">
                <img class="poi-detail-sync-qr__image" :src="syncQrcode" alt="" />
              </div>
              <div class="poi-detail-sync-text">{{ scanSyncToMobileText }}</div>
            </div>
          </div>
        </div>

        <div v-if="detail.description" class="poi-detail-intro">
          <h2 class="poi-detail-intro__title">
            {{ t('poiDetail.introTitle') }}:
          </h2>
          <p class="poi-detail-description">{{ detail.description }}</p>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup>
import ProjectLoadingLogo from '@/components/project-loading-logo/Index.vue';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';
import { getPoiDetail } from '@/api';
import { useAppStore } from '@/pinia';
import { formatReportedPoiDistance } from '@/utils/poiDistance';
import { $brtmap } from '@/brtmap';
import { createMapSyncQrcode } from '@/utils/syncQrcode';
import i18n from '@/i18n';
import PoiMediaCarousel from './PoiMediaCarousel.vue';

const resetUserStateEventName = 'brt-screen:reset-user-state';
const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const { project, projectId, mapSyncUrl } = storeToRefs(appStore);

const rawDetail = shallowRef(null);
const loading = shallowRef(false);
const errorText = shallowRef('');
const syncQrcode = shallowRef('');
const syncStatus = shallowRef('');
const mediaVersion = ref(0);

const currentLocale = computed(() => i18n.global.locale?.value || i18n.global.locale);
const detail = computed(() => normalizePoi(rawDetail.value));
const bannerMedia = computed(() => normalizeMedia(rawDetail.value));
const syncToMobileText = computed(() => t('map.poiSelection.syncToMobile'));
const scanSyncToMobileText = computed(() => t('map.poiSelection.scanSyncToMobile'));
function t(key) {
  currentLocale.value;
  return i18n.global.t(key);
}

function readRouteValue(value) {
  return Array.isArray(value) ? value[0] : value || '';
}

function getActiveProjectId() {
  return readRouteValue(route.query.projectId) || projectId.value || project.value?.id || '';
}

function getActiveBuildingId(source = rawDetail.value) {
  return readRouteValue(route.query.buildingId)
    || getValue(source, ['BUILDING_ID', 'buildingID', 'buildingId'])
    || project.value?.building?.id
    || '';
}

function getActivePoiId(source = rawDetail.value) {
  return readRouteValue(route.query.poiId)
    || getValue(source, ['ID', 'id', 'POI_ID', 'poiId'])
    || '';
}

function unwrapResponse(response) {
  if (!response) return null;
  const payload = response.result ?? response.data ?? response;
  return payload?.poi ?? payload?.poiDetail ?? payload?.detail ?? payload;
}

function getValue(source, keys = []) {
  if (!source) return '';
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return '';
}

function getLocalizedValue(source, zhKeys = [], enKeys = []) {
  return getValue(source, currentLocale.value === 'en' ? enKeys : zhKeys);
}

function getContentList(source) {
  return [
    ...(Array.isArray(source?.content) ? source.content : []),
    ...(Array.isArray(source?.CONTENT) ? source.CONTENT : []),
    ...(Array.isArray(source?.mode) ? source.mode : []),
    ...(Array.isArray(source?.MODE) ? source.MODE : []),
  ];
}

function isEnglishContentName(name) {
  return /(?:_EN|En)$/i.test(name);
}

function getContentValue(source, zhNames = [], enNames = []) {
  const list = getContentList(source);
  const isEn = currentLocale.value === 'en';
  const objectZhKeys = ['introduction', 'INTRODUCTION', 'description', 'DESCRIPTION', 'desc', 'DESC', 'content', 'CONTENT', 'value', 'VALUE', 'text', 'TEXT'];
  const objectEnKeys = ['introductionEn', 'introductionEN', 'INTRODUCTION_EN', 'descriptionEn', 'DESCRIPTION_EN', 'descEn', 'DESC_EN', 'contentEn', 'CONTENT_EN', 'valueEn', 'VALUE_EN', 'textEn', 'TEXT_EN'];
  const names = currentLocale.value === 'en' ? enNames : zhNames;

  for (const item of list) {
    const name = getValue(item, ['name', 'NAME', 'key', 'KEY', 'type', 'TYPE']);
    if (!names.includes(name)) continue;

    const payload = getValue(item, ['content', 'CONTENT', 'value', 'VALUE', 'text', 'TEXT']);
    if (payload && typeof payload === 'object') {
      const value = getLocalizedValue(payload, objectZhKeys, objectEnKeys);
      if (value && typeof value !== 'object') return value;
      continue;
    }

    if (typeof payload === 'string' && (!isEn || isEnglishContentName(name))) return payload;
  }

  return '';
}

function normalizeUrl(value) {
  if (typeof value !== 'string') return '';
  const url = value.trim();
  if (url.startsWith('//')) return `${window.location.protocol}${url}`;
  return url;
}

function formatEnglishAddress(value) {
  if (typeof value !== 'string' || !value) return '';

  const normalized = value.trim().replace(/\s+/g, ' ');
  const yanAnRoadMatch = normalized.match(/^杭州市上城区延安路(\d+)号\s*(.*)$/);
  if (yanAnRoadMatch) {
    const [, streetNumber, room] = yanAnRoadMatch;
    return [
      `No. ${streetNumber} Yan'an Road`,
      'Shangcheng District',
      'Hangzhou',
      room,
    ].filter(Boolean).join(', ').replace(/, (L\d+)$/i, ' $1');
  }

  return normalized;
}

function getAddressText(source) {
  const zhAddress = getValue(source, ['ADDRESS', 'address', 'location']);
  const enAddress = getValue(source, ['ADDRESS_EN', 'addressEn', 'locationEn']);

  if (currentLocale.value !== 'en') return zhAddress;
  return enAddress || formatEnglishAddress(zhAddress);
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

  if (currentLocale.value !== 'en') return zhRegion;
  return enRegion || formatEnglishRegion(zhRegion);
}

function normalizeMedia(source) {
  const readUrls = (keys) => {
    const urls = getValue(source, keys);
    const list = Array.isArray(urls) ? urls : [urls];
    return [...new Set(list.map(normalizeUrl).filter(Boolean))];
  };

  const images = readUrls(['images', 'IMAGES', 'IMAGE_LIST', 'imgList']);
  const videos = readUrls(['videos', 'VIDEOS', 'VIDEO_LIST', 'videoList']);
  if (!images.length && !videos.length) {
    images.push(...readUrls(['COVER', 'cover', 'IMAGE', 'image']));
    if (!images.length) {
      return readUrls(['LOGO', 'logo', 'ICON', 'icon', 'ICON_NAME'])
        .map(src => ({ type: 'image', src, isIcon: true }));
    }
  }

  return [
    ...images.map((src) => ({ type: 'image', src })),
    ...videos.map((src) => ({ type: 'video', src })),
  ];
}

function getBusinessContent(source) {
  const business = getContentList(source).find((item) => getValue(item, ['name', 'NAME']) === 'business');
  return getValue(business, ['content', 'CONTENT']);
}

function formatBusinessHours(value) {
  if (typeof value === 'string') return value.trim();
  if (!Array.isArray(value)) return '';

  return value.map((entry) => {
    if (typeof entry === 'string') return entry.trim();
    const { week, startTime, endTime } = entry || {};
    if (!startTime || !endTime) return '';
    const separator = currentLocale.value === 'en' ? ', ' : '、';
    const days = typeof week === 'string'
      ? week.split(/[,，]/).map((day) => day.trim()).filter(Boolean).join(separator)
      : '';
    return [days, `${startTime}–${endTime}`].filter(Boolean).join(' ');
  }).filter(Boolean).join('\n');
}

function getBusinessHours(source, business) {
  const zhKeys = ['businessHours', 'BUSINESS_HOURS', 'openTime', 'openingHours'];
  if (currentLocale.value === 'en') {
    const enKeys = ['businessHoursEn', 'BUSINESS_HOURS_EN', 'openTimeEn', 'openingHoursEn'];
    const englishHours = formatBusinessHours(getValue(business, enKeys)) || formatBusinessHours(getValue(source, enKeys));
    if (englishHours) return englishHours;
  }
  return formatBusinessHours(getValue(business, zhKeys)) || formatBusinessHours(getValue(source, zhKeys));
}

function getAverageCost(source) {
  const zhCost = getValue(source, ['PER_COST', 'perCost']);
  const cost = currentLocale.value === 'en'
    ? getValue(source, ['PER_COST_EN', 'perCostEn']) || zhCost
    : zhCost;
  return typeof cost === 'string' || typeof cost === 'number'
    ? String(cost).trim().replace(/^人均消费\s*[:：]?\s*/, '')
    : '';
}

function normalizeActivityTags(source) {
  const activities = Array.isArray(source?.ACTIVITY) ? source.ACTIVITY : [];
  const tagsV1 = Array.isArray(source?.TAGS_V1) ? source.TAGS_V1 : [];
  const rawTags = [...tagsV1, ...activities];

  return rawTags
    .map((item) => getLocalizedValue(item, ['NAME', 'name', 'title', 'tabName'], ['NAME_EN', 'nameEn', 'enName', 'titleEn', 'tabNameEn']))
    .filter(Boolean)
    .map((text) => ({ text, hot: true }));
}

function getDistanceText(source) {
  const unit = currentLocale.value === 'en' ? 'm' : '\u7c73';
  return formatReportedPoiDistance(appStore.screenInfo, source, unit);
}

function normalizePoi(source) {
  if (!source) return null;

  const name = getLocalizedValue(
    source,
    ['NAME', 'name', 'nameZh', 'cnName'],
    ['NAME_EN', 'EN', 'nameEn', 'enName']
  );
  const category = getLocalizedValue(
    source,
    ['CATEGORY_NAME', 'categoryName', 'category'],
    ['CATEGORY_NAME_EN', 'CATEGORY_EN', 'categoryNameEn', 'categoryEn']
  );
  const region = getRegionText(source);
  const floorName = getValue(source, ['FLOOR_NAME', 'floorName', 'floorNumber', 'FLOOR_NUMBER']);
  const room = getValue(source, ['ROOM_NUM', 'roomNum', 'roomNo', 'storeNo']);
  const address = getAddressText(source);
  const description = getLocalizedValue(
    source,
    ['INTRODUCTION', 'introduction', 'DESCRIPTION', 'description', 'desc'],
    ['INTRODUCTION_EN', 'introductionEn', 'DESCRIPTION_EN', 'descriptionEn', 'descEn']
  ) || getContentValue(
    source,
    ['introduction', 'INTRODUCTION', 'description', 'DESCRIPTION', 'desc', 'DESC'],
    ['introduction', 'INTRODUCTION', 'description', 'DESCRIPTION', 'desc', 'DESC', 'introductionEn', 'introduction_en', 'INTRODUCTION_EN', 'descriptionEn', 'description_en', 'DESCRIPTION_EN', 'descEn', 'DESC_EN']
  );
  const business = getBusinessContent(source);
  const phone = getValue(source, ['PHONE', 'phone', 'tel', 'telephone']) || getValue(business, ['phone', 'PHONE']);
  const hours = getBusinessHours(source, business);
  const averageCost = getAverageCost(source);
  const metaItems = [
    { key: 'region', text: region },
    { key: 'room', text: room },
    { key: 'floor', text: floorName },
    { key: 'distance', text: getDistanceText(source) },
  ].filter((item) => item.text);
  const tags = [
    ...(category ? [{ text: category }] : []),
    ...normalizeActivityTags(source),
  ];
  const infoItems = [
    { key: 'address', label: t('poiDetail.labels.address'), text: address },
    { key: 'phone', label: t('poiDetail.labels.phone'), text: phone },
    { key: 'hours', label: t('poiDetail.labels.hours'), text: hours },
    { key: 'averageCost', label: t('poiDetail.labels.averageCost'), text: averageCost },
  ].filter((item) => item.text);

  return {
    id: getActivePoiId(source),
    name,
    category,
    region,
    floorName,
    room,
    address,
    phone,
    hours,
    description,
    metaItems,
    tags,
    infoItems,
    locationText: metaItems.map((item) => item.text).join(' · ') || address,
  };
}

async function loadPoiDetail() {
  const activeProjectId = getActiveProjectId();
  const activeBuildingId = getActiveBuildingId();
  const activePoiId = getActivePoiId();

  rawDetail.value = null;
  errorText.value = '';
  syncQrcode.value = '';

  if (!activeProjectId || !activeBuildingId || !activePoiId) {
    errorText.value = t('poiDetail.missingParams');
    return;
  }

  loading.value = true;
  try {
    const response = await getPoiDetail(activeProjectId, activeBuildingId, activePoiId);
    rawDetail.value = unwrapResponse(response);
  } catch (error) {
    console.warn('[poi-detail]', error);
    errorText.value = t('poiDetail.loadFailed');
  } finally {
    loading.value = false;
  }
}

function handleGoHereClick() {
  if (!detail.value) return;
  router.push({
    path: '/map',
    query: {
      type: '2',
      endPoiId: getActivePoiId(),
      buildingId: getActiveBuildingId(),
      t: Date.now(),
    },
  });
}

async function handleSyncClick() {
  const poiId = getActivePoiId();
  if (!poiId) {
    syncQrcode.value = '';
    return;
  }

  try {
    syncStatus.value = 'loading';
    const qrcode = await createMapSyncQrcode({ address: mapSyncUrl.value, type: '1', poiId });
    syncStatus.value = '';
    if (poiId !== getActivePoiId()) return;
    syncQrcode.value = qrcode;
    if (qrcode) $brtmap.events.emit('poi.syncToMobile', rawDetail.value);
  } catch (error) {
    syncQrcode.value = '';
    syncStatus.value = poiId === getActivePoiId() ? 'error' : '';
    console.warn('[poi-detail sync qrcode]', error);
  }
}

function handleSyncQrcodeCloseClick() {
  syncQrcode.value = '';
}

function resetPoiDetailPageState() {
  syncQrcode.value = '';
  mediaVersion.value += 1;
}

watch(
  () => [route.query.projectId, route.query.buildingId, route.query.poiId],
  () => {
    loadPoiDetail();
  },
  { immediate: true }
);

onMounted(() => {
  window.addEventListener(resetUserStateEventName, resetPoiDetailPageState);
});

onBeforeUnmount(() => {
  window.removeEventListener(resetUserStateEventName, resetPoiDetailPageState);
});
</script>

<style lang="less" scoped>
.poi-detail-page {
  position: relative;
  width: 100vw;
  height: 100vh;
  min-width: var(--brt-screen-width);
  overflow: hidden;
  background: transparent;
}

.poi-detail-page::before {
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.16);
  content: "";
}

.poi-detail-main {
  position: absolute;
  inset: 0 0 var(--brt-screen-footer-height);
  z-index: 2;
  padding: 108px 0 24px;
  overflow-x: hidden;
  overflow-y: auto;
}

.poi-detail-panel {
  position: relative;
  width: 1277px;
  min-height: 891px;
  margin: 0 auto;
  padding: 40px;
  overflow: hidden;
  border-radius: 16px;
  background: var(--brt-screen-page-bg);
  animation: poi-detail-panel-enter 0.36s cubic-bezier(0.22, 1, 0.36, 1) both;
  transform-origin: center center;
}

.poi-detail-panel--with-description {
  min-height: 1086px;
}

.poi-detail-content {
  display: grid;
  grid-template-columns: minmax(0, 744px) 300px;
  justify-content: space-between;
  align-items: start;
  gap: 24px;
  margin-top: 26px;
}

.poi-detail-summary {
  min-height: 145px;
}

.poi-detail-name {
  max-width: 744px;
  overflow: hidden;
  color: var(--brt-screen-text);
  font-size: 36px;
  font-weight: 600;
  line-height: 50px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.poi-detail-meta {
  max-width: 744px;
  min-height: 20px;
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 16px;
  overflow: hidden;
  color: #595959;
  font-size: 20px;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.poi-detail-meta__dot {
  width: 1px;
  height: 10px;
  flex: 0 0 auto;
  background: var(--brt-screen-border);
}

.poi-detail-tags {
  max-width: 744px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
  overflow: hidden;
}

.poi-detail-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 76px;
  max-width: 240px;
  min-height: 30px;
  padding: 3px 8px;
  overflow: hidden;
  border: 0.5px solid #faad14;
  border-radius: 2px;
  color: #faad14;
  background: #fffbe6;
  font-size: 20px;
  line-height: 24px;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.poi-detail-tag--hot {
  border-color: #ff4d4f;
  color: #ffffff;
  background: #ff4d4f;
}

.poi-detail-info {
  max-width: 744px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 16px;
  color: #595959;
  font-size: 18px;
  line-height: 24px;
}

.poi-detail-info__item {
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.poi-detail-info__label {
  flex: 0 0 auto;
  color: #8c8c8c;
  white-space: nowrap;
}

.poi-detail-info__value {
  min-width: 0;
  color: #262626;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.poi-detail-actions {
  position: relative;
  width: 300px;
  padding-top: 0;
  border-top: 1px solid var(--brt-screen-border);
}

.poi-detail-action {
  width: 300px;
  height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px;
  border: 0;
  border-radius: 12px;
  color: #ffffff;
  background: var(--brt-screen-gradient-button);
  font: inherit;
  cursor: pointer;
}

.poi-detail-action + .poi-detail-action {
  margin-top: 16px;
}

.poi-detail-action:disabled {
  opacity: 0.45;
  cursor: default;
}

.poi-detail-action:active:not(:disabled) {
  opacity: 0.82;
  transform: scale(0.96);
}

.poi-detail-action__icon {
  font-size: 30px;
  line-height: 1;
}

.poi-detail-action__label {
  overflow: hidden;
  font-size: 32px;
  font-weight: 600;
  line-height: 45px;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.poi-detail-intro {
  margin: 20px -10px 0;
  padding: 13px 10px 0;
  border-top: 1px dashed var(--brt-screen-border);
}

.poi-detail-intro__title {
  color: var(--brt-screen-text);
  font-size: 24px;
  font-weight: normal;
  line-height: 34px;
}

.poi-detail-description {
  margin-top: 24px;
  color: #262626;
  font-size: 24px;
  line-height: 38px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.poi-detail-sync-popover {
  position: absolute;
  left: 28px;
  bottom: 80px;
  z-index: 3;
  width: 245px;
  min-height: 252px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 30px 10px;
  border-radius: 16px;
  background: #ffffff;
  box-shadow: 0 0 12px rgba(0, 0, 0, 0.15);
}

.poi-detail-sync-popover::after {
  position: absolute;
  left: 50%;
  bottom: -15px;
  width: 28px;
  height: 16px;
  background: #ffffff;
  clip-path: polygon(50% 100%, 0 0, 100% 0);
  content: "";
  filter: drop-shadow(0 3px 3px rgba(0, 0, 0, 0.12));
  transform: translateX(-50%);
}

.poi-detail-sync-close {
  position: absolute;
  top: -20px;
  right: -20px;
  z-index: 2;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  color: var(--brt-screen-text);
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 0 8px rgba(0, 0, 0, 0.16);
  cursor: pointer;
}

.poi-detail-sync-close__icon {
  font-size: 20px;
  line-height: 1;
}

.poi-detail-sync-qr {
  width: 200px;
  height: 200px;
  overflow: hidden;
  border: 1px solid var(--brt-screen-border);
  border-radius: 12px;
  background: #ffffff;
}

.poi-detail-sync-qr__image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  image-rendering: pixelated;
}

.poi-detail-sync-text {
  box-sizing: border-box;
  width: 100%;
  padding: 0 14px;
  color: var(--brt-screen-text);
  font-size: 24px;
  line-height: 32px;
  text-align: center;
  overflow-wrap: break-word;
  white-space: normal;
}

.poi-detail-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 20px;
  color: var(--brt-screen-text-subtle);
}

.poi-detail-state__icon {
  color: var(--brt-screen-theme);
  font-size: 58px;
  line-height: 1;
}

.poi-detail-state__text {
  max-width: 760px;
  overflow-wrap: anywhere;
  color: var(--brt-screen-text);
  font-size: 30px;
  line-height: 1.4;
  text-align: center;
}

.poi-detail-state__button {
  min-width: 160px;
  height: 56px;
  padding: 0 28px;
  border: 0;
  border-radius: 8px;
  color: #ffffff;
  background: var(--brt-screen-gradient-button);
  font: inherit;
  font-size: 24px;
  font-weight: 600;
  cursor: pointer;
}

@keyframes poi-detail-panel-enter {
  from {
    opacity: 0;
    transform: scale(0.94);
  }

  to {
    opacity: 1;
    transform: scale(1);
  }
}
</style>
