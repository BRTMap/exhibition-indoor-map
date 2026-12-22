<template>
  <div ref="markerElement" class="poi-selection-marker" @click.stop.prevent @pointerdown.stop>
    <div v-if="isSelectedPoiDisplayable" class="poi-selection-marker__card">
      <button type="button" class="poi-selection-marker__close" @click="handleCloseClick">
        <i class="brt-icon brt-guanbi3 poi-selection-marker__close-icon" aria-hidden="true"></i>
      </button>

      <div class="poi-selection-marker__body">
        <div class="poi-selection-marker__thumb">
          <img v-if="selectedIconUrl" class="poi-selection-marker__thumb-img" :src="selectedIconUrl" alt="" />
          <i v-else class="brt-icon brt-POI poi-selection-marker__thumb-fallback" aria-hidden="true"></i>
        </div>

        <div class="poi-selection-marker__info">
          <div class="poi-selection-marker__name">{{ selectedName }}</div>
          <div v-if="selectedMetaText" class="poi-selection-marker__meta">{{ selectedMetaText }}</div>
          <div v-if="selectedTags.length" class="poi-selection-marker__tags">
            <span v-for="tag in selectedTags" :key="tag.text" class="poi-selection-marker__tag"
              :class="{ 'poi-selection-marker__tag--hot': tag.hot }">
              {{ tag.text }}
            </span>
          </div>
        </div>

        <button type="button" class="poi-selection-marker__detail" @click="handleDetailClick">
          <i class="brt-icon brt-xiangqing poi-selection-marker__detail-icon" aria-hidden="true"></i>
        </button>
      </div>

      <div class="poi-selection-marker__actions">
        <button v-if="isRoutePlanning" type="button" class="poi-selection-marker__action" @click="handleRoutePointClick($event, 'start')">
          <i class="brt-icon brt-marker-fill poi-selection-marker__action-icon" aria-hidden="true"></i>
          <span class="poi-selection-marker__action-label">{{ getText('map.poiSelection.setStart') }}</span>
        </button>
        <button v-else-if="mapSyncUrl" type="button" class="poi-selection-marker__action" :disabled="syncStatus === 'loading'" @click="handleSyncClick">
          <ProjectLoadingLogo v-if="syncStatus === 'loading'" :size="24" />
          <i v-else class="brt-icon brt-phone poi-selection-marker__action-icon" aria-hidden="true"></i>
          <span class="poi-selection-marker__action-label" aria-live="polite">{{ syncStatus ? getText(`phoneSync.${syncStatus}`) : syncToMobileText }}</span>
        </button>
        <button type="button" class="poi-selection-marker__action" @click="handleGoHereClick">
          <i class="brt-icon brt-daohang poi-selection-marker__action-icon" aria-hidden="true"></i>
          <span class="poi-selection-marker__action-label">{{ isRoutePlanning ? getText('map.poiSelection.setEnd') : goHereText }}</span>
        </button>
      </div>

      <div v-if="!isRoutePlanning && syncQrcode" class="poi-selection-marker__sync-popover">
        <button type="button" class="poi-selection-marker__sync-close" @click="handleSyncQrcodeCloseClick">
          <i class="brt-icon brt-guanbi3 poi-selection-marker__sync-close-icon" aria-hidden="true"></i>
        </button>
        <div class="poi-selection-marker__sync-qr">
          <img class="poi-selection-marker__sync-qr-img" :src="syncQrcode" alt="" />
        </div>
        <div class="poi-selection-marker__sync-text">{{ scanSyncToMobileText }}</div>
      </div>
    </div>

    <span v-if="isSelectedPoiDisplayable" class="poi-selection-marker__arrow"></span>
    <span v-if="isSelectedPoiDisplayable && showPin" class="poi-selection-marker__pin">
      <img class="poi-selection-marker__pin-img" :src="poiSelected" alt="" />
    </span>
  </div>
</template>

<script setup>
import ProjectLoadingLogo from '@/components/project-loading-logo/Index.vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';
import { useAppStore } from '@/pinia';
import { formatReportedPoiDistance, getLngLatPoint, getPlanarPoint, readFiniteNumber } from '@/utils/poiDistance';
import { focusMapPoint } from '../../poiMapView';
import { $brtmap } from '@/brtmap';
import { getPoiDetail } from '@/api';
import { createMapSyncQrcode } from '@/utils/syncQrcode';
import i18n from '@/i18n';
import poiSelected from '@/assets/guide-screen/poi-selected.png';

const appStore = useAppStore();
const { project, projectId, mapSyncUrl } = storeToRefs(appStore);
const route = useRoute();
const router = useRouter();

const props = defineProps({
  isRoutePlanning: Boolean,
  showPin: {
    type: Boolean,
    default: true,
  },
});

const markerElement = ref(null);
const selectedPoi = ref(null);
const syncQrcode = ref('');
const syncStatus = ref('');

let marker = null;
let isMapReady = false;
let detailRequestId = 0;
let routePoiRequestId = 0;
let activeRoutePoiKey = '';

const currentLocale = computed(() => i18n.global.locale?.value || i18n.global.locale);
const isSelectedPoiDisplayable = computed(() => isDisplayablePoi(selectedPoi.value));
const selectedIconUrl = computed(() => normalizeUrl(getPoiLogoUrl(selectedPoi.value) || selectedPoi.value?.ICON_NAME || ''));
const selectedName = computed(() => getPoiName());
const selectedTags = computed(() => getPoiTags());
const selectedMetaText = computed(() => getPoiMetaText());
const syncToMobileText = computed(() => getText('map.poiSelection.syncToMobile'));
const goHereText = computed(() => getText('map.poiSelection.goHere'));
const scanSyncToMobileText = computed(() => getText('map.poiSelection.scanSyncToMobile'));

function getText(key) {
  currentLocale.value;
  return i18n.global.t(key);
}

function isEnglish() {
  return currentLocale.value === 'en';
}

function getValue(source, keys = []) {
  if (!source) return '';
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return '';
}

function normalizeUrl(value) {
  if (typeof value !== 'string' || !value) return '';
  if (value.startsWith('//')) return `${window.location.protocol}${value}`;
  return value;
}

function getPoiLogoUrl(poi = selectedPoi.value) {
  return getValue(poi, ['ICON', 'icon', 'IMAGE_URL', 'imageUrl', 'LOGO_URL', 'logoUrl']);
}

function unwrapPoiDetail(response) {
  if (!response) return null;
  if (response.code !== undefined && response.code !== 0) return null;

  const payload = response.code !== undefined
    ? response.result ?? response.data
    : response.result ?? response.data ?? response;
  if (!payload) return null;

  return payload?.poi ?? payload?.poiDetail ?? payload?.detail ?? payload;
}

function readQueryValue(value) {
  return Array.isArray(value) ? value[0] || '' : value || '';
}

function getBuildingId(poi = selectedPoi.value) {
  return poi?.BUILDING_ID || poi?.buildingID || project.value?.building?.id || '';
}

function getPoiId(poi = selectedPoi.value) {
  return poi?.ID || poi?.id || poi?.POI_ID || poi?.poiId || '';
}

function getPoiFloorNumber(poi = selectedPoi.value) {
  return readFiniteNumber(poi?.FLOOR_NUMBER ?? poi?.floorNumber ?? poi?.floor ?? poi?.FLOOR);
}

function getPoiLngLat(poi = selectedPoi.value) {
  const point = getPlanarPoint(poi);
  return getLngLatPoint(poi) || (point && getLngLatPoint($brtmap.$map?.mercatorToLngLat?.(point)));
}
function getPoiName(poi = selectedPoi.value) {
  if (!poi) return '';
  return isEnglish() ? poi.NAME_EN || poi.nameEn || '' : poi.NAME || poi.name || '';
}

function isDisplayablePoi(poi) {
  return Boolean(
    getPoiId(poi)
    && getPoiName(poi)
    && getPoiFloorNumber(poi) !== null
    && getPoiLngLat(poi)
  );
}

function getPoiCategory(poi = selectedPoi.value) {
  if (!poi) return '';
  return isEnglish() ? poi.CATEGORY_NAME_EN || poi.categoryNameEn || '' : poi.CATEGORY_NAME || poi.categoryName || '';
}

function normalizeActivityTags(poi = selectedPoi.value) {
  const groupsV2 = Array.isArray(poi?.GROUPS_V2) ? poi.GROUPS_V2 : [];
  const tagsV1 = Array.isArray(poi?.TAGS_V1) ? poi.TAGS_V1 : [];
  const activities = Array.isArray(poi?.ACTIVITY) ? poi.ACTIVITY : [];
  const seen = new Set();

  return [...groupsV2, ...tagsV1, ...activities]
    .map((item) => getValue(
      item,
      isEnglish()
        ? ['NAME_EN', 'nameEn', 'enName', 'titleEn', 'tabNameEn']
        : ['NAME', 'name', 'title', 'tabName']
    ))
    .filter((text) => {
      if (!text || seen.has(text)) return false;
      seen.add(text);
      return true;
    })
    .map((text) => ({ text, hot: true }));
}

function getPoiTags(poi = selectedPoi.value) {
  const category = getPoiCategory(poi);
  return [
    ...(category ? [{ text: category }] : []),
    ...normalizeActivityTags(poi).filter((tag) => tag.text !== category),
  ];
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

function getPoiRegion(poi = selectedPoi.value) {
  if (!poi) return '';
  const zhRegion = poi.REGION_NAME || poi.regionName || poi.region || '';
  const enRegion = poi.REGION_NAME_EN || poi.REGION_EN || poi.regionNameEn || poi.regionEn || '';
  return isEnglish() ? enRegion || formatEnglishRegion(zhRegion) : zhRegion;
}

function getPoiFloorName(poi = selectedPoi.value) {
  return poi?.FLOOR_NAME || poi?.floorName || '';
}

function getPoiRoom(poi = selectedPoi.value) {
  return poi?.ROOM_NUM || poi?.roomNum || '';
}

function getPoiDistance(poi = selectedPoi.value) {
  const unit = isEnglish() ? 'm' : '\u7c73';
  return formatReportedPoiDistance(appStore.screenInfo, poi, unit);
}

function getPoiMetaText(poi = selectedPoi.value) {
  return [
    getPoiRegion(poi),
    getPoiFloorName(poi),
    getPoiRoom(poi),
    getPoiDistance(poi),
  ].filter(Boolean).join(' · ');
}

async function refreshSyncQrcode() {
  const poiId = getPoiId();
  if (!poiId) {
    syncQrcode.value = '';
    return;
  }

  try {
    syncStatus.value = 'loading';
    const qrcode = await createMapSyncQrcode({ address: mapSyncUrl.value, type: '1', poiId });
    syncStatus.value = '';
    if (poiId !== getPoiId()) return;
    syncQrcode.value = qrcode;
    if (qrcode) $brtmap.events.emit('poi.syncToMobile', selectedPoi.value);
  } catch (error) {
    syncQrcode.value = '';
    syncStatus.value = poiId === getPoiId() ? 'error' : '';
    console.warn('[poi sync qrcode]', error);
  }
}

function ensureMarker(map) {
  if (marker || !markerElement.value) return;

  marker = new brtmap.Symbol.DivMarker({
    className: 'poi-selection-marker-layer',
    content: markerElement.value,
  }).addTo(map);
}

function showPoiMarker({ focus = false, isCurrent } = {}) {
  const map = $brtmap.$map;
  const poi = selectedPoi.value;
  const lngLat = getPoiLngLat(poi);
  const floorNumber = getPoiFloorNumber(poi);

  if (!isMapReady || !map || !poi || !lngLat || floorNumber === null) {
    hidePoiMarker();
    return;
  }

  ensureMarker(map);
  marker?.setCoords?.(lngLat, floorNumber, getBuildingId(poi));
  marker?.show?.();
  map.render?.();

  if (focus) {
    focusMapPoint(map, { center: lngLat, floorNumber, buildingID: getBuildingId(poi) }, {
      isCurrent,
      pitch: map.getViewMode?.() === '2D' ? 0 : 55,
    });
  }
}

function hidePoiMarker() {
  marker?.hide?.();
  $brtmap.$map?.render?.();
}

function removeMarker() {
  marker?.remove?.();
  marker = null;
}

async function handlePoiClick(poi, { hydrate = true, isCurrent = () => true } = {}) {
  const requestId = ++detailRequestId;
  selectedPoi.value = null;
  syncQrcode.value = '';
  hidePoiMarker();

  if (!poi) return;

  const detail = hydrate
    ? await hydrateSelectedPoiDetail(poi, requestId)
    : poi;
  const canShowPoi = () => isCurrent() && requestId === detailRequestId && route.path === '/map';
  if (!detail || !canShowPoi() || !isDisplayablePoi(detail)) return;

  selectedPoi.value = detail;
  await nextTick();
  if (canShowPoi()) showPoiMarker({ focus: true, isCurrent: canShowPoi });
}

async function showRoutePoi() {
  if (!isMapReady) return;

  const type = String(readQueryValue(route.query.type));
  const poiId = String(readQueryValue(route.query.poiId));
  if (route.path !== '/map' || !poiId || (type && type !== '1')) {
    if (activeRoutePoiKey) routePoiRequestId += 1;
    activeRoutePoiKey = '';
    return;
  }

  const buildingID = String(readQueryValue(route.query.buildingId) || project.value?.building?.id || '');
  const activeProjectId = projectId.value || project.value?.id || '';
  if (!activeProjectId || !buildingID) return;

  const routePoiKey = `${activeProjectId}:${buildingID}:${poiId}:${readQueryValue(route.query.t)}`;
  if (routePoiKey === activeRoutePoiKey) return;
  activeRoutePoiKey = routePoiKey;

  const requestId = ++routePoiRequestId;
  const isCurrent = () => requestId === routePoiRequestId && route.path === '/map';
  try {
    const poi = unwrapPoiDetail(await getPoiDetail(activeProjectId, buildingID, poiId));
    if (!poi || !isCurrent()) return;
    await handlePoiClick({
      ...poi,
      POI_ID: getPoiId(poi) || poiId,
      BUILDING_ID: poi.BUILDING_ID || poi.buildingID || poi.buildingId || buildingID,
    }, { hydrate: false, isCurrent });
  } catch (error) {
    if (requestId === routePoiRequestId) activeRoutePoiKey = '';
    console.warn('[route poi selection]', error);
  }
}

async function hydrateSelectedPoiDetail(poi, requestId) {
  if (!poi) return null;

  const activeProjectId = projectId.value || project.value?.id || '';
  const activeBuildingId = getBuildingId(poi);
  const poiId = getPoiId(poi);
  if (!activeProjectId || !activeBuildingId || !poiId) return null;

  try {
    const detail = unwrapPoiDetail(await getPoiDetail(activeProjectId, activeBuildingId, poiId));
    if (!detail || requestId !== detailRequestId) return null;

    return {
      ...poi,
      ...detail,
      POI_ID: getPoiId(detail) || poiId,
      BUILDING_ID: getBuildingId(detail) || activeBuildingId,
    };
  } catch (error) {
    console.warn('[poi selection detail]', error);
    return null;
  }
}

function handleMapClick() {
  detailRequestId += 1;
  selectedPoi.value = null;
  syncQrcode.value = '';
  hidePoiMarker();
}

function handleCloseClick(event) {
  stopMarkerEvent(event);
  detailRequestId += 1;
  selectedPoi.value = null;
  syncQrcode.value = '';
  hidePoiMarker();
}

function handleDetailClick(event) {
  stopMarkerEvent(event);
  const poi = selectedPoi.value;
  const poiId = getPoiId(poi);
  $brtmap.events.emit('poi.detail', poi);

  if (!poiId) return;

  router.push({
    name: 'poi-detail',
    query: {
      poiId,
      buildingId: getBuildingId(poi),
      projectId: projectId.value || '',
    },
  });
}

async function handleSyncClick(event) {
  stopMarkerEvent(event);
  await refreshSyncQrcode();
}

function handleSyncQrcodeCloseClick(event) {
  stopMarkerEvent(event);
  syncQrcode.value = '';
}

function handleGoHereClick(event) {
  if (props.isRoutePlanning) {
    handleRoutePointClick(event, 'end');
    return;
  }

  stopMarkerEvent(event);
  $brtmap.events.emit('poi.goHere', selectedPoi.value);
}

function handleRoutePointClick(event, type) {
  const poi = selectedPoi.value;
  handleCloseClick(event);
  $brtmap.events.emit('routePlanning.setPoint', { type, poi });
}

function handleNavigationStarted() {
  detailRequestId += 1;
  selectedPoi.value = null;
  syncQrcode.value = '';
  hidePoiMarker();
}

function stopMarkerEvent(event) {
  event?.preventDefault?.();
  event?.stopPropagation?.();
}

onMounted(() => {
  $brtmap.onReady(async () => {
    isMapReady = true;
    await nextTick();
    if (selectedPoi.value) showPoiMarker();
    showRoutePoi();
  });

  $brtmap.events.on('poi.click', handlePoiClick);
  $brtmap.events.on('map.click', handleMapClick);
  $brtmap.events.on('navigation.started', handleNavigationStarted);
  $brtmap.events.on('routePlanning.started', handleNavigationStarted);
});

watch(
  () => [
    route.path,
    route.query.type,
    route.query.poiId,
    route.query.buildingId,
    route.query.t,
    projectId.value,
    project.value?.building?.id,
  ],
  showRoutePoi,
  { immediate: true },
);

onBeforeUnmount(() => {
  routePoiRequestId += 1;
  $brtmap.events.off?.('poi.click', handlePoiClick);
  $brtmap.events.off?.('map.click', handleMapClick);
  $brtmap.events.off?.('navigation.started', handleNavigationStarted);
  $brtmap.events.off?.('routePlanning.started', handleNavigationStarted);
  removeMarker();
});
</script>

<style lang="less">
.poi-selection-marker-layer {
  z-index: 6;
  pointer-events: none;
}

.poi-selection-marker {
  position: relative;
  display: block;
  width: 0;
  height: 0;
  padding: 0;
  border: 0;
  background: transparent;
  pointer-events: auto;
}

.poi-selection-marker__card {
  position: absolute;
  left: 50%;
  bottom: 85px;
  z-index: 2;
  width: 600px;
  padding: 20px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 0 12px rgba(0, 0, 0, 0.12);
  transform: translateX(-50%);
}

.poi-selection-marker__sync-popover {
  position: absolute;
  left: 34px;
  bottom: 90px;
  z-index: 4;
  width: 245px;
  padding: 30px 10px;
  border-radius: 16px;
  background: #ffffff;
  box-shadow: 0 0 12px rgba(0, 0, 0, 0.15);
}

.poi-selection-marker__sync-popover::after {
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

.poi-selection-marker__sync-close {
  position: absolute;
  top: -20px;
  right: -20px;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 50%;
  color: var(--brt-screen-text);
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 0 8px rgba(0, 0, 0, 0.16);
  cursor: pointer;
}

.poi-selection-marker__sync-close-icon {
  font-size: 20px;
  line-height: 1;
}

.poi-selection-marker__sync-qr {
  width: 200px;
  height: 200px;
  margin: 0 auto;
  border: 1px solid #d9d9d9;
  border-radius: 12px;
  background: #ffffff;
}

.poi-selection-marker__sync-qr-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  image-rendering: pixelated;
}

.poi-selection-marker__sync-text {
  box-sizing: border-box;
  width: 100%;
  margin-top: 10px;
  padding: 0 14px;
  color: #262626;
  font-family: "PingFang SC", var(--brt-font-family);
  font-size: 24px;
  font-weight: 400;
  line-height: 32px;
  text-align: center;
  overflow-wrap: break-word;
  white-space: normal;
}

.poi-selection-marker__close {
  position: absolute;
  top: -18px;
  right: -18px;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 50%;
  color: var(--brt-screen-text);
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 0 8px rgba(0, 0, 0, 0.16);
  cursor: pointer;
}

.poi-selection-marker__close-icon {
  font-size: 20px;
  line-height: 1;
}

.poi-selection-marker__body {
  display: flex;
  align-items: center;
  gap: 22px;
}

.poi-selection-marker__thumb {
  position: relative;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 117px;
  height: 117px;
  border: 1px solid var(--brt-screen-border);
  border-radius: 8px;
  background: #ffffff;
  overflow: hidden;
}

.poi-selection-marker__thumb-img {
  display: block;
  width: 83px;
  height: 83px;
  object-fit: contain;
}

.poi-selection-marker__thumb-fallback {
  color: var(--brt-screen-theme);
  font-size: 56px;
  line-height: 1;
}

.poi-selection-marker__info {
  flex: 1 1 auto;
  min-width: 0;
}

.poi-selection-marker__name {
  color: var(--brt-screen-text);
  font-size: 30px;
  font-weight: 600;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.poi-selection-marker__meta {
  margin-top: 4px;
  color: #595959;
  font-size: 18px;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.poi-selection-marker__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 8px;
  margin-top: 6px;
}

.poi-selection-marker__tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 26px;
  padding: 1px 12px;
  border: 0.5px solid #faad14;
  border-radius: 2px;
  color: #faad14;
  background: #fffbe6;
  font-size: 18px;
  line-height: 1;
  white-space: nowrap;
}

.poi-selection-marker__tag--hot {
  border-color: #ff4d4f;
  color: #ffffff;
  background: #ff4d4f;
}

.poi-selection-marker__detail {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border: 0;
  border-radius: 50%;
  color: #595959;
  background: #f2f2f4;
  cursor: pointer;
}

.poi-selection-marker__detail-icon {
  font-size: 30px;
  line-height: 1;
}

.poi-selection-marker__actions {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 22px;
}

.poi-selection-marker__action {
  flex: 1 1 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  height: 70px;
  padding: 10px;
  border: 0;
  border-radius: 10px;
  color: #ffffff;
  background: var(--brt-screen-gradient-button);
  cursor: pointer;
}

.poi-selection-marker__action:active {
  opacity: 0.82;
}

.poi-selection-marker__action-icon {
  font-size: 29px;
  line-height: 1;
}

.poi-selection-marker__action-label {
  font-size: 26px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
}

.poi-selection-marker__arrow {
  position: absolute;
  left: 50%;
  bottom: 70px;
  z-index: 1;
  width: 32px;
  height: 20px;
  background: rgba(255, 255, 255, 0.96);
  clip-path: polygon(50% 100%, 0 0, 100% 0);
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 1));
  transform: translateX(-50%);
}

.poi-selection-marker__pin {
  position: absolute;
  left: 50%;
  bottom: -7px;
  z-index: 2;
  display: block;
  height: 82px;
  transform: translateX(-50%);
}

.poi-selection-marker__pin-img {
  display: block;
  height: 82px;
  object-fit: contain;
}
</style>
