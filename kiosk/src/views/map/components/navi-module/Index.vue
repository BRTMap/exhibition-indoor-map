<template>
  <aside v-if="isRoutePlanningVisible" class="map-route-planning">
    <section class="map-route-planning__points">
      <div class="map-route-planning__point">
        <span class="map-route-planning__dot map-route-planning__dot--start"></span>
        <span class="map-route-planning__point-label">
          <span
            class="map-route-planning__point-name"
            :class="{ 'map-route-planning__point-name--placeholder': !activeStartPoint }"
          >{{ planningStartName }}</span>
          <span v-if="activeStartPoint" class="map-route-planning__point-floor">{{ startFloorText }}</span>
        </span>
      </div>
      <div class="map-route-planning__point">
        <span class="map-route-planning__dot map-route-planning__dot--end"></span>
        <span class="map-route-planning__point-label">
          <span
            class="map-route-planning__point-name"
            :class="{ 'map-route-planning__point-name--placeholder': !activeEndPoint }"
          >{{ planningEndName }}</span>
          <span v-if="activeEndPoint" class="map-route-planning__point-floor">{{ endFloorText }}</span>
        </span>
      </div>
      <button
        class="map-route-planning__change"
        type="button"
        :aria-label="t('map.navigation.swapPoints')"
        :disabled="!activeStartPoint || !activeEndPoint || routePlanningPending"
        @click="swapRoutePoints"
      >
        <i class="brt-icon brt-change" aria-hidden="true"></i>
      </button>
    </section>

    <section class="map-route-planning__panel">
      <div v-if="planningMessage" class="map-route-planning__empty" role="status">
        {{ planningMessage }}
      </div>

      <template v-else>
        <div class="map-route-planning__route">
        <div
          class="map-route-planning__tabs"
          :style="{ '--route-tab-count': planningOptions.length }"
        >
          <button
            v-for="option in planningOptions"
            :key="option.value"
            type="button"
            :class="{ 'map-route-planning__tab--active': planningPreference === option.value }"
            class="map-route-planning__tab"
            @click="changePlanningPreference(option.value)"
          >
            <i class="brt-icon" :class="option.icon" aria-hidden="true"></i>
            {{ t(option.labelKey) }}
          </button>
        </div>

        <div
          class="map-route-planning__detail"
          :class="{ 'map-route-planning__detail--without-badge': !routePreferenceLabel }"
        >
          <div v-if="routePreferenceLabel" class="map-route-planning__badge">{{ routePreferenceLabel }}</div>
          <div ref="marqueeViewport" class="map-route-planning__marquee">
            <div
              ref="marqueeTrack"
              class="map-route-planning__marquee-track"
              :style="{ '--route-marquee-distance': marqueeDistance }"
            >
              <span class="map-route-planning__marquee-item"><strong>{{ routeDistanceText }}</strong></span>
              <span class="map-route-planning__marquee-item">{{ routeLevelText }}</span>
              <span class="map-route-planning__marquee-item">{{ routeDurationText }}</span>
              <span v-if="routePassedFloors > 0" class="map-route-planning__marquee-item">{{ routePassedFloorsText }}</span>
              <span class="map-route-planning__marquee-item">{{ t('map.navigation.indoorRoute') }}</span>
            </div>
          </div>
          <button type="button" class="map-route-planning__simulate" @click="handleSimulateClick">
            {{ t('map.navigation.simulate') }}
          </button>
        </div>
        </div>

        <div v-if="planningQrcode || planningQrcodeStatus" class="map-route-planning__sync">
          <p aria-live="polite">{{ t(planningQrcodeStatus ? `phoneSync.${planningQrcodeStatus}` : 'map.navigation.scanRouteToPhone') }}</p>
          <img v-if="planningQrcode" :src="planningQrcode" alt="" />
        </div>
      </template>
    </section>
  </aside>

  <div v-if="isVisible" class="map-navi-module">
    <section class="map-navi-card">
      <div class="map-navi-card__main">
        <div class="map-navi-card__status">
          <i class="brt-icon brt-walk map-navi-card__status-icon" aria-hidden="true"></i>
          <span class="map-navi-card__status-text">{{ statusText }}</span>
        </div>

        <img
          v-if="turnImage"
          class="map-navi-card__turn-image"
          :src="turnImage"
          alt=""
        />
        <i v-else class="brt-icon brt-walk-a map-navi-card__turn-icon" aria-hidden="true"></i>
        <div class="map-navi-card__distance">{{ nextDistanceText }}</div>
        <div class="map-navi-card__direction">{{ directionText }}</div>
      </div>

      <div class="map-navi-card__route">
        <div class="map-navi-card__floors">
          <span class="map-navi-card__floor">{{ startFloorText }}</span>
          <span class="map-navi-card__line">
            <i class="brt-icon brt-walk-a map-navi-card__walk" aria-hidden="true"></i>
          </span>
          <span class="map-navi-card__floor">{{ endFloorText }}</span>
        </div>
        <div class="map-navi-card__summary">
          <span class="map-navi-card__destination">{{ destinationText }}</span>
        </div>
        <div v-if="routeProgress > 0" class="map-navi-card__progress">
          <span class="map-navi-card__progress-bar" :style="{ width: `${routeProgress}%` }"></span>
        </div>
      </div>
    </section>

    <div class="map-navi-actions">
      <button
        type="button"
        class="map-navi-action map-navi-action--pause"
        @click="handlePrimaryClick"
      >
        <i class="brt-icon map-navi-action__icon" :class="primaryButtonIcon" aria-hidden="true"></i>
        <span class="map-navi-action__label">{{ primaryButtonText }}</span>
      </button>
      <button
        type="button"
        class="map-navi-action map-navi-action--exit"
        @click="handleExitClick"
      >
        <i class="brt-icon brt-exit map-navi-action__icon" aria-hidden="true"></i>
        <span class="map-navi-action__label">{{ exitButtonText }}</span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { onBeforeRouteLeave } from 'vue-router';
import { useAppStore, useLoadingStore, useMapStore } from '@/pinia';
import { $brtmap, $brtnav } from '@/brtmap';
import { createMapSyncQrcode } from '@/utils/syncQrcode';
import { focusMapPoint } from '../../poiMapView';
import { getLngLatPoint, getPlanarPoint, readFiniteNumber } from '@/utils/poiDistance';
import i18n from '@/i18n';

const DEFAULT_PLANNING_OPTIONS = [
  {
    value: 'recommend',
    labelKey: 'map.navigation.recommend',
    icon: 'brt-daohang',
    params: { sameFloorFirst: false },
  },
  {
    value: 'sameFloor',
    labelKey: 'map.navigation.sameFloorFirst',
    icon: 'brt-dingwei',
    params: { sameFloorFirst: true },
  },
];
const CROSS_FLOOR_PLANNING_OPTIONS = [
  {
    value: 'escalator',
    labelKey: 'map.navigation.escalator',
    icon: 'brt-route-b2',
    params: { ignore: ['150012', '150013'] },
  },
  {
    value: 'elevator',
    labelKey: 'map.navigation.elevator',
    icon: 'brt-route-b3',
    params: { ignore: ['150012', '150014'] },
  },
  {
    value: 'stairs',
    labelKey: 'map.navigation.stairs',
    icon: 'brt-route-b4',
    params: { ignore: ['150013', '150014'] },
  },
];

const appStore = useAppStore();
const resetUserStateEventName = 'brt-screen:reset-user-state';
const mapStore = useMapStore();
const loadingStore = useLoadingStore();
const { project, screenInfo, mapSyncUrl } = storeToRefs(appStore);

const isVisible = ref(false);
const isRoutePlanningVisible = ref(false);
const isPaused = ref(false);
const isEnded = ref(false);
const isPlanning = ref(false);
const destinationName = ref('');
const startFloor = ref('');
const endFloor = ref('');
const nextDistance = ref('');
const direction = ref('');
const turnImage = ref('');
const routeProgress = ref(0);
const planningPreference = ref('recommend');
const crossFloorPlanningOptions = ref([]);
const isCrossFloorPlanning = ref(false);
const shortestPlanningPreference = ref('recommend');
const planningQrcode = ref('');
const planningQrcodeStatus = ref('');
const routeDistance = ref(0);
const routePlanningFailed = ref(false);
const routePlanningPending = ref(false);
const marqueeViewport = ref(null);
const marqueeTrack = ref(null);
const marqueeDistance = ref('0px');

const navIconModules = import.meta.glob('../../../../assets/nav/*.png', { eager: true, import: 'default' });
const navIconMap = Object.entries(navIconModules).reduce((map, [path, url]) => {
  const filename = path.split('/').pop() || '';
  const key = normalizeNavIconKey(filename);

  if (key) map[key] = url;
  if (filename) map[filename.toLowerCase()] = url;
  return map;
}, {});

let hasBoundNavigationEvents = false;
let activePoi = null;
let routeScreenInfo = null;
let destinationIsScreen = false;
const activeStartPoi = shallowRef(null);
const activeStartPoint = shallowRef(null);
const activeEndPoint = shallowRef(null);
let routePlanningRequestId = 0;
let routeDrawQueue = Promise.resolve();
let activeRoutes = null;
let planningQrcodeRequestId = 0;
let isExitingNavigation = false;
let isReturningToRoutePlanning = false;
let activeRouteMode = 'walk';

const statusText = computed(() => {
  if (isPlanning.value) return t('map.navigation.planning');
  if (isEnded.value) return t('map.navigation.ended');
  return isPaused.value ? t('map.navigation.paused') : t('map.navigation.simulating');
});
const nextDistanceText = computed(() => nextDistance.value || t('map.navigation.defaultNextDistance'));
const directionText = computed(() => direction.value || t('map.navigation.defaultDirection'));
const startFloorText = computed(() => getValue(startFloor.value, t('map.navigation.unknownFloor')));
const endFloorText = computed(() => getValue(endFloor.value, t('map.navigation.unknownFloor')));
const destinationText = computed(() => `${t('map.navigation.destinationPrefix')}${destinationName.value || t('map.navigation.destinationFallback')}`);
const planningStartName = computed(() => {
  if (!activeStartPoint.value) return t('map.navigation.selectStart');
  return activeStartPoi.value ? getPoiName(activeStartPoi.value) || '-' : t('map.navigation.myLocation');
});
const planningMessage = computed(() => {
  if (!activeStartPoint.value) return t('map.navigation.selectStart');
  if (!activeEndPoint.value) return t('map.navigation.selectEnd');
  if (routePlanningPending.value) return t('map.navigation.planning');
  return routePlanningFailed.value ? t('map.navigation.noRoute') : '';
});
const planningEndName = computed(() => {
  if (!activeEndPoint.value) return t('map.navigation.selectEnd');
  return destinationName.value || t('map.navigation.destinationFallback');
});
const routeDistanceText = computed(() => formatMeters(routeDistance.value) || '--');
const routePassedFloors = computed(() => Math.abs(
  (getNumber(activeEndPoint.value?.floorNumber, activeEndPoint.value?.floor) || 0)
  - (getNumber(activeStartPoint.value?.floorNumber, activeStartPoint.value?.floor) || 0)
));
const routePassedFloorsText = computed(() => t('map.navigation.passedFloors', { count: routePassedFloors.value }));
const planningOptions = computed(() => {
  if (activeRouteMode === 'drive') return DEFAULT_PLANNING_OPTIONS.slice(0, 1);
  if (isCrossFloorPlanning.value && crossFloorPlanningOptions.value.length) {
    return crossFloorPlanningOptions.value;
  }
  return DEFAULT_PLANNING_OPTIONS;
});
const routePreferenceLabel = computed(() => {
  const option = planningOptions.value.find(item => item.value === planningPreference.value);
  if (!option) return '';

  return option.value === 'recommend'
    ? t('map.navigation.shortestDistance')
    : t(option.labelKey);
});
const routeLevelText = computed(() => {
  const start = getNumber(activeStartPoint.value?.floorNumber, activeStartPoint.value?.floor);
  const end = getNumber(activeEndPoint.value?.floorNumber, activeEndPoint.value?.floor);
  if (start === null || end === null || start === end) return t('map.navigation.sameLevelRoute');
  return t(end > start ? 'map.navigation.upToFloor' : 'map.navigation.downToFloor', { floor: endFloorText.value });
});
const routeDurationText = computed(() => {
  const speed = activeRouteMode === 'drive' ? 5 : 1.2;
  const minutes = Math.max(1, Math.ceil((routeDistance.value || 0) / speed / 60));
  return t('map.navigation.minutes', { count: minutes });
});

async function updateRouteMarquee() {
  await nextTick();
  if (!isRoutePlanningVisible.value || !marqueeViewport.value || !marqueeTrack.value) return;

  const overflowWidth = marqueeTrack.value.scrollWidth - marqueeViewport.value.clientWidth;
  marqueeDistance.value = `${-Math.max(0, overflowWidth)}px`;
}

watch(
  [isRoutePlanningVisible, routeDistanceText, routeLevelText, routeDurationText, routePassedFloorsText],
  updateRouteMarquee,
  { flush: 'post' },
);
const primaryButtonText = computed(() => {
  if (isEnded.value) return t('map.navigation.restart');
  return isPaused.value ? t('map.navigation.play') : t('map.navigation.pause');
});
const primaryButtonIcon = computed(() => {
  if (isEnded.value) return 'brt-daohang';
  return isPaused.value ? 'brt-play' : 'brt-pause';
});
const exitButtonText = computed(() => t('map.navigation.exit'));

function t(key, vars) {
  return i18n.global.t(key, vars);
}

function isEnglishLocale() {
  return (i18n.global.locale?.value || i18n.global.locale) === 'en';
}

function getNumber(...values) {
  for (const value of values) {
    const number = Number(value);
    if (Number.isFinite(number)) return number;
  }
  return null;
}

function getValue(...values) {
  return values.find(value => value !== undefined && value !== null && value !== '');
}

function createRoutePoint(source) {
  const floorNumber = readFiniteNumber(source?.floorNumber)
    ?? readFiniteNumber(source?.FLOOR_NUMBER)
    ?? readFiniteNumber(source?.floor)
    ?? readFiniteNumber(source?.FLOOR);
  const point = getPlanarPoint(source);
  const lngLat = getLngLatPoint(source) || (point && getLngLatPoint($brtmap.$map?.mercatorToLngLat?.(point)));
  if (!lngLat || floorNumber === null) return null;

  const buildingID = getValue(source.buildingID, source.BUILDING_ID, source.buildingId, project.value?.building?.id);
  return { ...lngLat, floor: floorNumber, floorNumber, ...(buildingID ? { buildingID } : {}) };
}

function getFloorLabel(source) {
  return getValue(source?.FLOOR_NAME, source?.floorName, source?.floorNumber, source?.FLOOR_NUMBER, source?.floor);
}

function getPoiName(poi) {
  const locale = i18n.global.locale?.value || i18n.global.locale;
  return locale === 'en'
    ? getValue(poi?.NAME_EN, poi?.nameEn, poi?.EN, poi?.NAME, poi?.name)
    : getValue(poi?.NAME, poi?.name, poi?.NAME_EN);
}

function formatMeters(value) {
  const number = getNumber(value);
  if (number === null) return '';
  return `${Math.max(0, Math.round(number))}${t('map.navigation.meter')}`;
}

function getRoutesDistance(routes) {
  const list = Array.isArray(routes) ? routes : (routes ? [routes] : []);
  return list.reduce((total, route) => total + (getNumber(route?.distance) || 0), 0);
}

function getPlanningModelDistance(models, type) {
  const list = Array.isArray(models) ? models : (models ? [models] : []);
  if (!list.length) return 0;

  let total = 0;
  for (const model of list) {
    const distance = getNumber(model?.[type]);
    if (distance === null || distance <= 0) return 0;
    total += distance;
  }
  return total;
}

async function prepareCrossFloorPlanningOptions(startPoint, endPoint, requestId) {
  const models = await $brtmap.getPlanningModels(startPoint, endPoint, {
    roadType: activeRouteMode,
  });
  if (requestId !== routePlanningRequestId) return null;

  const options = CROSS_FLOOR_PLANNING_OPTIONS.reduce((list, option) => {
    const distance = getPlanningModelDistance(models, option.value);
    if (distance > 0) list.push({ ...option, distance });
    return list;
  }, []);
  if (!options.length) return null;

  const shortestOption = options.reduce((shortest, option) => (
    !shortest || option.distance < shortest.distance ? option : shortest
  ), null);
  crossFloorPlanningOptions.value = options;
  shortestPlanningPreference.value = shortestOption.value;
  planningPreference.value = shortestOption.value;
  return shortestOption;
}

function getPlanningParams(preference) {
  const option = planningOptions.value.find(item => item.value === preference);
  return {
    roadType: activeRouteMode,
    ...(option?.params || {}),
  };
}

async function refreshPlanningQrcode(poi) {
  const requestId = ++planningQrcodeRequestId;
  planningQrcode.value = '';
  planningQrcodeStatus.value = '';
  const poiId = destinationIsScreen
    ? getValue(poi?.POI_ID, poi?.poiId)
    : getValue(poi?.POI_ID, poi?.ID, poi?.poiId, poi?.id);
  if (!mapSyncUrl.value || !poiId || !activeStartPoint.value) return;

  const isCurrent = () => requestId === planningQrcodeRequestId && isRoutePlanningVisible.value && !routePlanningFailed.value;
  try {
    const source = activeStartPoi.value || routeScreenInfo;
    const origin = getPlanarPoint(source)
      || getPlanarPoint($brtmap.$map?.lngLatToMercator?.(activeStartPoint.value));
    if (!origin) {
      planningQrcodeStatus.value = 'error';
      return;
    }
    planningQrcodeStatus.value = 'loading';
    const qrcode = await createMapSyncQrcode({
      address: mapSyncUrl.value,
      type: '2',
      poiId,
      routeMode: activeRouteMode,
      start: {
        ...origin,
        floor: activeStartPoint.value.floor,
        name: getValue(activeStartPoi.value?.NAME, activeStartPoi.value?.name, '当前位置'),
        nameEn: getValue(activeStartPoi.value?.NAME_EN, activeStartPoi.value?.nameEn, activeStartPoi.value?.EN, activeStartPoi.value?.NAME, 'Current Location'),
      },
    });
    if (isCurrent()) {
      planningQrcode.value = qrcode;
      planningQrcodeStatus.value = '';
    }
  } catch (error) {
    if (isCurrent()) planningQrcodeStatus.value = 'error';
    console.warn('[route planning qrcode]', error);
  }
}

function getRouteMode() {
  const setting = mapStore.mapConfig || {};
  const walkEnabled = setting.simulateWalkNavigationSwitch !== false && Number(setting.simulateWalkNavigationSwitch) !== 0;
  const driveEnabled = setting.simulateDriveNavigationSwitch === true || Number(setting.simulateDriveNavigationSwitch) === 1;

  if (!walkEnabled && driveEnabled) return 'drive';
  return 'walk';
}

function normalizeNavIconKey(value) {
  if (typeof value !== 'string' || !value) return '';

  const filename = value
    .trim()
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    .split('?')[0]
    .split('#')[0];

  return filename
    .replace(/\.[^.]+$/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/_/g, '-')
    .toLowerCase();
}

function resolveNavIcon(icon) {
  const key = normalizeNavIconKey(icon);
  if (!key) return '';

  return navIconMap[key] || navIconMap[`${key}.png`] || '';
}

function updateRouteProgress(source = {}) {
  if (isEnded.value) {
    routeProgress.value = 100;
    return;
  }

  const total = source.__source__?.total || source.total || {};
  const passed = getNumber(total.passedDistance);
  const residual = getNumber(total.residualDistance);
  const totalDistance = getNumber(total.totalDistance);
  let progress = null;

  if (passed !== null && totalDistance && totalDistance > 0) {
    progress = (passed / totalDistance) * 100;
  } else if (residual !== null && totalDistance && totalDistance > 0) {
    progress = ((totalDistance - residual) / totalDistance) * 100;
  }

  if (progress === null) return;
  routeProgress.value = Math.max(
    routeProgress.value,
    Math.min(100, Math.max(0, progress))
  );
}

function applyMessage(message = {}) {
  const title = typeof message.title === 'string' ? message.title : '';
  const subtitle = typeof message.subtitle === 'string' ? message.subtitle : '';
  const image = resolveNavIcon(message.icon);

  if (title) nextDistance.value = title;
  if (subtitle) direction.value = subtitle;
  if (image) turnImage.value = image;
  updateRouteProgress(message);
}

function bindNavigationEvents() {
  if (hasBoundNavigationEvents || !$brtnav.$nav) return;

  $brtnav.$nav.on('nav', handleNavPoint);
  $brtnav.$nav.on('message', handleMessage);
  $brtnav.$nav.on('ended', handleNavigationEnded);
  $brtnav.$nav.on('exit', handleNavigationExit);
  hasBoundNavigationEvents = true;
}

function handleNavPoint(point) {
  $brtnav.updateNavPoint(point);
  updateRouteProgress(point);
}

function handleMessage(message) {
  applyMessage(message);
}

function handleNavigationEnded() {
  completeNavigation();
}

function handleNavigationExit() {
  if (isReturningToRoutePlanning) return;
  exitNavigation();
}

function completeNavigation() {
  if (!isVisible.value) return;
  isEnded.value = true;
  isPaused.value = false;
  isPlanning.value = false;
  routeProgress.value = 100;
  $brtmap.events.emit('navigation.completed');
}

function exitNavigation({ emitSdkExit = false } = {}) {
  if (isExitingNavigation) return;
  isExitingNavigation = true;

  const wasVisible = isVisible.value;
  const wasPlanningVisible = isRoutePlanningVisible.value;
  if (routePlanningPending.value) loadingStore.hide();
  if (emitSdkExit) $brtnav.$nav?.exit?.();

  isVisible.value = false;
  isRoutePlanningVisible.value = false;
  $brtmap.isRoutePlanning = false;
  routePlanningFailed.value = false;
  isPaused.value = false;
  isEnded.value = false;
  isPlanning.value = false;
  routePlanningRequestId += 1;
  planningQrcodeRequestId += 1;
  routePlanningPending.value = false;
  activePoi = null;
  routeScreenInfo = null;
  destinationIsScreen = false;
  activeStartPoi.value = null;
  activeStartPoint.value = null;
  activeEndPoint.value = null;
  activeRoutes = null;
  isCrossFloorPlanning.value = false;
  crossFloorPlanningOptions.value = [];
  shortestPlanningPreference.value = 'recommend';
  routeDistance.value = 0;
  planningQrcode.value = '';
  planningPreference.value = 'recommend';
  $brtnav.clear?.();
  $brtmap.clearRoute?.();
  if (wasVisible) $brtmap.events.emit('navigation.ended');
  if (wasPlanningVisible) $brtmap.events.emit('routePlanning.ended');

  setTimeout(() => {
    isExitingNavigation = false;
  }, 0);
}

function resetNavigationPanel(poi) {
  isVisible.value = true;
  isPlanning.value = false;
  isPaused.value = false;
  isEnded.value = false;
  destinationName.value = destinationIsScreen ? t('map.navigation.myLocation') : getPoiName(poi);
  startFloor.value = getFloorLabel(activeStartPoi.value || routeScreenInfo);
  endFloor.value = getFloorLabel(poi);
  nextDistance.value = '';
  direction.value = '';
  turnImage.value = '';
  routeProgress.value = 0;
}

async function startNavigationWithRoutes() {
  if (!activePoi || !activeStartPoint.value || !activeEndPoint.value || !isValidRoutes(activeRoutes)) return;

  $brtnav.clear?.();
  $brtnav.setLanguage?.(i18n.global.locale?.value || i18n.global.locale);
  $brtnav.$nav.routeAnalyze(activeRoutes);
  $brtmap.startCrossFloorTipNormalization?.();
  normalizeCrossFloorTipsSoon();
  resetNavigationPanel(activePoi);
  $brtnav.showEndMarker?.(activeEndPoint.value);
  $brtmap.events.emit('navigation.started', { poi: activePoi });
  await focusNavigationStart(activeStartPoint.value, activeEndPoint.value);
  startSimulation();
  normalizeCrossFloorTipsSoon();
}

function normalizeCrossFloorTipsSoon() {
  $brtmap.normalizeCrossFloorTips?.();
  window.setTimeout(() => $brtmap.normalizeCrossFloorTips?.(), 0);
  window.setTimeout(() => $brtmap.normalizeCrossFloorTips?.(), 300);
  window.setTimeout(() => $brtmap.normalizeCrossFloorTips?.(), 1000);
}

function isValidRoutes(routes) {
  return Array.isArray(routes) ? routes.length > 0 : Boolean(routes);
}

function drawRouteForRequest(start, end, params, requestId) {
  // The SDK draws as it resolves, so finish cleaning up stale work before drawing a replacement.
  const result = routeDrawQueue.then(async () => {
    if (requestId !== routePlanningRequestId) return null;
    try {
      return await $brtmap.routePlanning(start, end, params);
    } finally {
      if (requestId !== routePlanningRequestId) {
        $brtmap.clearRoute?.();
      }
    }
  });
  routeDrawQueue = result.catch(() => {});
  return result;
}

function startSimulation() {
  $brtnav.applySimulationConfig?.(activeRouteMode);
  $brtnav.lastMoveTime = Date.now();

  if (typeof $brtnav.$nav?.startNavi === 'function') {
    $brtnav.$nav.startNavi(3);
    return;
  }

  if (typeof $brtnav.$nav?.simulate === 'function') {
    $brtnav.$nav.simulate();
    return;
  }

  throw new Error('Navigation simulation API is unavailable');
}

function ensurePointFloor(point, callback) {
  const map = $brtmap.$map;
  const floorNumber = getNumber(point?.floorNumber, point?.floor);
  if (!map || floorNumber === null || typeof map.setFloor !== 'function') {
    callback?.();
    return;
  }

  const currentFloor = map.getCurrentFloorInfo?.();
  if (Number(currentFloor?.floorNumber) === floorNumber) {
    callback?.();
    return;
  }

  const payload = point.buildingID
    ? { buildingID: point.buildingID, floor: floorNumber }
    : floorNumber;

  let called = false;
  const done = () => {
    if (called) return;
    called = true;
    callback?.();
  };
  map.setFloor(payload, done);
  setTimeout(done, 500);
}

function focusNavigationStart(startPoint, endPoint) {
  return new Promise(resolve => {
    const map = $brtmap.$map;
    if (!map) {
      resolve();
      return;
    }

    const startLng = getNumber(startPoint?.lng);
    const startLat = getNumber(startPoint?.lat);
    const endLng = getNumber(endPoint?.lng);
    const endLat = getNumber(endPoint?.lat);

    let called = false;
    const done = () => {
      if (called) return;
      called = true;
      resolve();
    };

    ensurePointFloor(startPoint, () => {
      if (
        typeof map.fitBounds !== 'function'
        || startLng === null
        || startLat === null
        || endLng === null
        || endLat === null
      ) {
        done();
        return;
      }

      map.fitBounds({
        min: [Math.min(startLng, endLng), Math.min(startLat, endLat)],
        max: [Math.max(startLng, endLng), Math.max(startLat, endLat)],
      }, {
        padding: {
          bottom: 150,
          left: 380,
          right: 120,
          top: 140,
        },
        zoomFactor: -0.5,
      });
      setTimeout(done, 800);
    });
  });
}

function showRoutePlanningPanel({ failed = false } = {}) {
  const wasVisible = isRoutePlanningVisible.value;
  isVisible.value = false;
  isRoutePlanningVisible.value = true;
  $brtmap.isRoutePlanning = true;
  routePlanningFailed.value = failed;
  isPaused.value = false;
  isEnded.value = false;
  destinationName.value = destinationIsScreen ? t('map.navigation.myLocation') : getPoiName(activePoi);
  startFloor.value = getFloorLabel(activeStartPoi.value || routeScreenInfo);
  endFloor.value = getFloorLabel(activePoi);
  routeDistance.value = getRoutesDistance(activeRoutes);
  $brtnav.showStartMarker?.(activeStartPoint.value);
  $brtnav.showEndMarker?.(activeEndPoint.value);
  if (!wasVisible) $brtmap.events.emit('routePlanning.started', { poi: activePoi });
  if (failed || routePlanningPending.value) {
    planningQrcode.value = '';
  } else {
    refreshPlanningQrcode(activePoi);
  }
}

function cancelRoutePlanning() {
  if (!isRoutePlanningVisible.value) return false;

  loadingStore.hide();
  isRoutePlanningVisible.value = false;
  $brtmap.isRoutePlanning = false;
  routePlanningFailed.value = false;
  planningQrcode.value = '';
  planningPreference.value = 'recommend';
  routePlanningRequestId += 1;
  planningQrcodeRequestId += 1;
  routePlanningPending.value = false;
  activePoi = null;
  routeScreenInfo = null;
  destinationIsScreen = false;
  activeStartPoi.value = null;
  activeStartPoint.value = null;
  activeEndPoint.value = null;
  activeRoutes = null;
  isCrossFloorPlanning.value = false;
  crossFloorPlanningOptions.value = [];
  shortestPlanningPreference.value = 'recommend';
  routeDistance.value = 0;
  $brtnav.clear?.();
  $brtmap.clearRoute?.();
  $brtmap.events.emit('routePlanning.ended');
  return true;
}

async function changePlanningPreference(preference) {
  const start = activeStartPoint.value;
  const end = activeEndPoint.value;
  if (planningPreference.value === preference || !start || !end || routePlanningPending.value) return;

  const requestId = ++routePlanningRequestId;
  const previousPreference = planningPreference.value;
  planningPreference.value = preference;
  loadingStore.show(t('map.navigation.planning'), { blocking: true });
  try {
    const routes = await drawRouteForRequest(start, end, getPlanningParams(preference), requestId);
    if (requestId !== routePlanningRequestId) return;
    if (!isValidRoutes(routes)) throw new Error('Route planning returned empty routes');

    activeRoutes = routes;
    routeDistance.value = getRoutesDistance(routes);
    $brtnav.showEndMarker?.(activeEndPoint.value);
    await focusNavigationStart(start, end);
  } catch (error) {
    if (requestId !== routePlanningRequestId) return;
    planningPreference.value = previousPreference;
    console.warn('[route planning preference]', error);
  } finally {
    if (requestId === routePlanningRequestId) loadingStore.hide();
  }
}

async function handleSimulateClick() {
  if (!isValidRoutes(activeRoutes)) return;

  isRoutePlanningVisible.value = false;
  $brtmap.isRoutePlanning = false;
  planningQrcode.value = '';
  $brtmap.events.emit('routePlanning.ended', { startingNavigation: true });
  await startNavigationWithRoutes();
}

function handleMapBack() {
  cancelRoutePlanning();
}

function handleResetUserState() {
  if (cancelRoutePlanning()) return;
  if (isVisible.value) exitNavigation({ emitSdkExit: true });
}

function isSameRoutePoint(point, poi, otherPoint, otherPoi) {
  if (!point || !otherPoint || String(point.buildingID ?? '') !== String(otherPoint.buildingID ?? '')) return false;

  const poiId = getValue(poi?.POI_ID, poi?.poiId, poi?.ID, poi?.id);
  const otherPoiId = getValue(otherPoi?.POI_ID, otherPoi?.poiId, otherPoi?.ID, otherPoi?.id);
  if (poiId != null && otherPoiId != null && String(poiId) === String(otherPoiId)) return true;

  return point.floorNumber === otherPoint.floorNumber && point.lng === otherPoint.lng && point.lat === otherPoint.lat;
}

function setRoutePoint(type, poi, point) {
  if (type === 'start') {
    if (isSameRoutePoint(point, poi, activeEndPoint.value, destinationIsScreen ? null : activePoi)) {
      activePoi = null;
      destinationIsScreen = false;
      activeEndPoint.value = null;
    }
    activeStartPoi.value = poi;
    activeStartPoint.value = point;
    return;
  }

  if (isSameRoutePoint(point, poi, activeStartPoint.value, activeStartPoi.value)) {
    activeStartPoi.value = null;
    activeStartPoint.value = null;
  }
  activePoi = poi;
  destinationIsScreen = false;
  activeEndPoint.value = point;
}

function handlePoiGoHere(poi, options) {
  if (!poi) return;

  routeScreenInfo = screenInfo.value;
  activeStartPoi.value = null;
  activeStartPoint.value = createRoutePoint(routeScreenInfo);
  setRoutePoint('end', poi, createRoutePoint(poi));
  return planSelectedRoute(options);
}

function handleSetRoutePoint({ type, poi } = {}) {
  if (!isRoutePlanningVisible.value || !poi || (type !== 'start' && type !== 'end')) return;
  const point = createRoutePoint(poi);
  if (!point) return;

  setRoutePoint(type, poi, point);
  return planSelectedRoute();
}

function swapRoutePoints() {
  if (!activeStartPoint.value || !activeEndPoint.value || routePlanningPending.value) return;

  const previousStartPoi = activeStartPoi.value;
  const previousStartPoint = activeStartPoint.value;
  activeStartPoi.value = destinationIsScreen ? null : activePoi;
  activeStartPoint.value = activeEndPoint.value;
  activePoi = previousStartPoi || routeScreenInfo;
  destinationIsScreen = !previousStartPoi;
  activeEndPoint.value = previousStartPoint;
  return planSelectedRoute();
}

async function planSelectedRoute({ focusDestination = false, isCurrent = () => true } = {}) {
  const requestId = ++routePlanningRequestId;
  const startPoint = activeStartPoint.value;
  const endPoint = activeEndPoint.value;
  const canPlan = Boolean(startPoint && endPoint);
  if (!canPlan && routePlanningPending.value) loadingStore.hide();
  routePlanningPending.value = canPlan;
  planningQrcodeRequestId += 1;
  planningQrcodeStatus.value = '';
  activeRouteMode = getRouteMode();
  planningPreference.value = 'recommend';
  crossFloorPlanningOptions.value = [];
  shortestPlanningPreference.value = 'recommend';
  isCrossFloorPlanning.value = false;
  activeRoutes = null;
  $brtmap.clearRoute?.();
  $brtnav.hideStartMarker?.();
  $brtnav.hideEndMarker?.();
  const focusEndPoint = () => {
    if (!endPoint) return;
    const { lng, lat, floorNumber, buildingID } = endPoint;
    focusMapPoint($brtmap.$map, { center: { lng, lat }, floorNumber, buildingID }, {
      isCurrent: () => isCurrent() && requestId === routePlanningRequestId,
    });
  };

  showRoutePlanningPanel({ failed: !canPlan });
  if (!canPlan) {
    if (focusDestination) focusEndPoint();
    return;
  }

  loadingStore.show(t('map.navigation.planning'), { blocking: true });
  try {
    await $brtnav.install();
    if (requestId !== routePlanningRequestId) return;
    bindNavigationEvents();

    let routes = await drawRouteForRequest(startPoint, endPoint, {
      roadType: activeRouteMode,
      sameFloorFirst: false,
    }, requestId);
    if (requestId !== routePlanningRequestId) return;
    if (!isValidRoutes(routes)) throw new Error('Route planning returned empty routes');

    isCrossFloorPlanning.value = startPoint.floor !== endPoint.floor;
    if (isCrossFloorPlanning.value && activeRouteMode === 'walk') {
      const shortestOption = await prepareCrossFloorPlanningOptions(startPoint, endPoint, requestId);
      if (requestId !== routePlanningRequestId) return;
      if (shortestOption) {
        routes = await drawRouteForRequest(startPoint, endPoint, getPlanningParams(shortestOption.value), requestId);
        if (requestId !== routePlanningRequestId) return;
        if (!isValidRoutes(routes)) throw new Error('Cross-floor route planning returned empty routes');
      }
    }

    activeRoutes = routes;
    routePlanningPending.value = false;
    showRoutePlanningPanel();
    if (focusDestination) focusEndPoint();
    else await focusNavigationStart(startPoint, endPoint);
  } catch (error) {
    if (requestId !== routePlanningRequestId) return;
    console.warn('[navigation.simulate]', error);
    activeRoutes = null;
    isCrossFloorPlanning.value = false;
    crossFloorPlanningOptions.value = [];
    routePlanningPending.value = false;
    $brtmap.clearRoute?.();
    showRoutePlanningPanel({ failed: true });
    if (focusDestination) focusEndPoint();
    else await focusNavigationStart(startPoint, endPoint);
  } finally {
    if (requestId === routePlanningRequestId) loadingStore.hide();
  }
}

async function handlePrimaryClick() {
  if (isEnded.value) {
    await startNavigationWithRoutes();
    return;
  }

  if (!$brtnav.$nav) return;

  if (isPaused.value) {
    $brtnav.$nav.play?.();
    isPaused.value = false;
    $brtmap.events.emit('navigation.resumed');
  } else {
    $brtnav.$nav.pause?.();
    isPaused.value = true;
    $brtmap.events.emit('navigation.paused');
  }
}

async function handleExitClick() {
  if (!activePoi || !activeStartPoint.value || !activeEndPoint.value || !isValidRoutes(activeRoutes)) {
    exitNavigation({ emitSdkExit: true });
    return;
  }

  isReturningToRoutePlanning = true;
  isVisible.value = false;
  isPaused.value = false;
  isEnded.value = false;
  isPlanning.value = false;
  routeProgress.value = 0;

  try {
    $brtnav.clear?.();
    $brtmap.events.emit('navigation.ended', { returningToRoutePlanning: true });
    $brtmap.$route?.setProgress?.(0);
    $brtmap.$route?.show?.();
    showRoutePlanningPanel();
    await focusNavigationStart(activeStartPoint.value, activeEndPoint.value);
  } finally {
    isReturningToRoutePlanning = false;
  }
}

$brtmap.onReady(async () => {
  await $brtnav.install();
  bindNavigationEvents();
});

$brtmap.events.on('poi.goHere', handlePoiGoHere);
$brtmap.events.on('routePlanning.setPoint', handleSetRoutePoint);
$brtmap.events.on('map.back', handleMapBack);

onMounted(() => {
  window.addEventListener(resetUserStateEventName, handleResetUserState);
});

onBeforeRouteLeave(() => {
  loadingStore.hide();
  exitNavigation({ emitSdkExit: isVisible.value });
});

onBeforeUnmount(() => {
  $brtmap.events.off?.('poi.goHere', handlePoiGoHere);
  $brtmap.events.off?.('routePlanning.setPoint', handleSetRoutePoint);
  $brtmap.events.off?.('map.back', handleMapBack);
  window.removeEventListener(resetUserStateEventName, handleResetUserState);
  if (!$brtnav.$nav || !hasBoundNavigationEvents) return;

  $brtnav.$nav.off?.('nav', handleNavPoint);
  $brtnav.$nav.off?.('message', handleMessage);
  $brtnav.$nav.off?.('ended', handleNavigationEnded);
  $brtnav.$nav.off?.('exit', handleNavigationExit);
  hasBoundNavigationEvents = false;
});
</script>

<style lang="less" scoped>
.map-route-planning {
  position: absolute;
  left: 36px;
  top: 58px;
  z-index: 14;
  width: 350px;
  box-sizing: border-box;
  padding: 12px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.97);
  box-shadow: 0 6px 20px rgba(35, 55, 82, 0.18);
  color: #303030;
  backdrop-filter: blur(8px);
}

.map-route-planning__points,
.map-route-planning__route {
  padding: 14px;
  border-radius: 12px;
  background: #f5f6f9;
}

.map-route-planning__point {
  position: relative;
  min-height: 44px;
  display: grid;
  grid-template-columns: 14px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 0 0 0 2px;
}

.map-route-planning__point + .map-route-planning__point {
  border-top: 1px solid #e3e5ea;
}

.map-route-planning__dot {
  width: 9px;
  height: 9px;
  border: 3px solid #ffffff;
  border-radius: 50%;
  box-shadow: 0 0 0 2px currentColor;
}

.map-route-planning__dot--start {
  color: #36a852;
}

.map-route-planning__dot--end {
  color: #1890ff;
}

.map-route-planning__point-name {
  overflow: hidden;
  font-size: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.map-route-planning__point-floor {
  color: #60646c;
  font-size: 16px;
}

.map-route-planning__route {
  margin-top: 12px;
}

.map-route-planning__tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-bottom: 1px solid #dfe2e8;
}

.map-route-planning__tab {
  height: 42px;
  border: 0;
  color: #767b85;
  background: transparent;
  font: inherit;
  font-size: 16px;
  cursor: pointer;
}

.map-route-planning__tab .brt-icon {
  margin-right: 6px;
}

.map-route-planning__tab--active {
  color: #1890ff;
  background: rgba(24, 144, 255, 0.1);
}

.map-route-planning__badge {
  display: inline-flex;
  align-items: center;
  height: 24px;
  margin-top: 12px;
  padding: 0 8px;
  border-radius: 6px;
  color: #ffffff;
  background: #ff8a21;
  font-size: 13px;
}

.map-route-planning__simulate {
  width: 100%;
  height: 48px;
  border: 0;
  border-radius: 10px;
  color: #ffffff;
  background: #1890ff;
  font: inherit;
  font-size: 18px;
  font-weight: 600;
  cursor: pointer;
}

.map-route-planning__simulate:active {
  opacity: 0.82;
}

.map-route-planning__sync {
  margin-top: 12px;
  padding: 2px 14px 14px;
}

.map-route-planning__sync p {
  margin: 8px 0 12px;
  font-size: 16px;
  line-height: 1.3;
}

.map-route-planning__sync img {
  display: block;
  width: 156px;
  height: 156px;
  margin: 0 auto;
  object-fit: contain;
}

.map-navi-module {
  position: absolute;
  inset: 0;
  z-index: 12;
  pointer-events: none;
}

.map-navi-card {
  position: absolute;
  left: 36px;
  top: 108px;
  width: 297px;
  padding: 16px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.12);
  pointer-events: auto;
}

.map-navi-card__main {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 304px;
  padding: 28px 10px 0;
  box-sizing: border-box;
  background: #ffffff;
}

.map-navi-card__status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  color: #262626;
}

.map-navi-card__status-icon {
  color: var(--brt-screen-theme);
  font-size: 25px;
  line-height: 1;
}

.map-navi-card__status-text {
  font-size: 20px;
  white-space: nowrap;
}

.map-navi-card__turn-icon {
  margin: 24px 0 28px;
  color: var(--brt-screen-theme);
  font-size: 70px;
  line-height: 1;
}

.map-navi-card__turn-image {
  display: block;
  width: 70px;
  height: 70px;
  margin: 24px auto 28px;
  object-fit: contain;
}

.map-navi-card__distance,
.map-navi-card__direction {
  width: 100%;
  box-sizing: border-box;
  color: #262626;
  font-size: 28px;
  font-weight: 600;
  line-height: 34px;
  text-align: center;
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.map-navi-card__distance {
  margin-top: 0;
}

.map-navi-card__direction {
  margin-top: 14px;
  font-size: 24px;
  line-height: 30px;
}

.map-navi-card__route {
  position: relative;
  min-height: 118px;
  margin-top: 8px;
  padding-bottom: 28px;
  border-radius: 12px;
  background: #f2f2f4;
  overflow: hidden;
}

.map-navi-card__floors {
  position: relative;
  height: 70px;
}

.map-navi-card__floor {
  position: absolute;
  top: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 32px;
  height: 32px;
  padding: 0 8px;
  border: 1px solid var(--brt-screen-theme);
  border-radius: 100px;
  color: var(--brt-screen-theme);
  background: #f2f2f4;
  font-size: 16px;
  line-height: 1;
}

.map-navi-card__floor:first-child {
  left: 17px;
}

.map-navi-card__floor:last-child {
  left: 99px;
}

.map-navi-card__line {
  position: absolute;
  left: 57px;
  top: 45px;
  width: 37px;
  height: 1px;
  background: var(--brt-screen-theme);
}

.map-navi-card__line::after {
  position: absolute;
  right: -1px;
  top: -3px;
  width: 8px;
  height: 8px;
  border-top: 1px solid var(--brt-screen-theme);
  border-right: 1px solid var(--brt-screen-theme);
  content: "";
  transform: rotate(45deg);
}

.map-navi-card__walk {
  position: absolute;
  left: 7px;
  top: -22px;
  color: var(--brt-screen-theme);
  font-size: 20px;
  line-height: 1;
}

.map-navi-card__summary {
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
  min-width: 0;
  padding: 4px 18px 0;
  color: #262626;
  font-size: 20px;
  line-height: 28px;
  white-space: normal;
}

.map-navi-card__destination {
  flex: 1 1 0;
  min-width: 0;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.map-navi-card__progress {
  position: absolute;
  left: 18px;
  right: 18px;
  bottom: 12px;
  height: 6px;
  border-radius: 999px;
  background: rgba(185, 129, 73, 0.18);
  overflow: hidden;
}

.map-navi-card__progress-bar {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--brt-screen-theme);
  transition: width 0.55s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: width;
}

.map-navi-actions {
  position: fixed;
  left: 50%;
  bottom: max(34px, env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  gap: 16px;
  transform: translateX(-50%);
  pointer-events: auto;
}

.map-navi-action {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 156px;
  height: 74px;
  padding: 14px 24px;
  border: 2px solid #f0f0f0;
  border-radius: 16px;
  color: #ffffff;
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.1);
  font: inherit;
  cursor: pointer;
}

.map-navi-action:active {
  transform: scale(0.98);
}

.map-navi-action--pause {
  background: linear-gradient(180deg, #ffd5aa 0%, #b98149 100%);
}

.map-navi-action--exit {
  background: linear-gradient(180deg, #f37d7c 0%, #e92927 100%);
}

.map-navi-action__icon {
  font-size: 32px;
  line-height: 1;
}

.map-navi-action__label {
  font-size: 30px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
}

.map-route-planning {
  left: 24px;
  top: 24px;
  max-height: calc(100% - var(--brt-screen-footer-height) - 48px);
  overflow-y: auto;
  width: 360px;
  padding: 0;
  border-radius: 0;
  color: #333333;
  background: transparent;
  box-shadow: none;
  backdrop-filter: none;
}

.map-route-planning__points {
  position: relative;
  box-sizing: border-box;
  padding: 14px;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.16);
  overflow: hidden;
}

.map-route-planning__points::before {
  position: absolute;
  inset: 14px;
  z-index: 0;
  border-radius: 12px;
  background: #f4f5f9;
  content: "";
}

.map-route-planning__point {
  z-index: 1;
  min-height: 56px;
  grid-template-columns: 14px minmax(0, 1fr);
  gap: 10px;
  padding: 0 48px 0 8px;
}

.map-route-planning__point + .map-route-planning__point {
  border-top: 0;
}

.map-route-planning__point + .map-route-planning__point::before {
  position: absolute;
  left: 42px;
  right: 48px;
  top: 0;
  height: 1px;
  background: #e5e6ea;
  content: "";
}

.map-route-planning__dot {
  width: 6px;
  height: 6px;
  border-width: 2px;
  box-shadow: 0 0 0 1px currentColor;
}

.map-route-planning__point-label {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 5px;
  overflow: hidden;
}

.map-route-planning__point-name {
  flex: 0 1 auto;
  min-width: 0;
  font-size: 18px;
}

.map-route-planning__point-floor {
  flex: 0 0 auto;
  color: #4e5158;
  font-size: 16px;
}

.map-route-planning__change {
  position: absolute;
  right: 20px;
  top: 50%;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  color: #333333;
  background: transparent;
  font-size: 28px;
  line-height: 1;
  cursor: pointer;
  transform: translateY(-50%);

  i { font-size: inherit; }
  &:disabled { opacity: 0.4; cursor: default; }
  &:focus-visible { outline: 2px solid var(--brt-screen-theme); outline-offset: 2px; }
}

.map-route-planning__panel {
  box-sizing: border-box;
  margin-top: 10px;
  padding: 12px 12px 18px;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.16);
}

.map-route-planning__empty {
  min-height: 168px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  color: #8c8c8c;
  background: #f4f5f9;
  font-size: 18px;
  text-align: center;
}

.map-route-planning__route {
  margin-top: 0;
  padding: 0;
  border-radius: 0;
  background: transparent;
}

.map-route-planning__tabs {
  height: 44px;
  grid-template-columns: repeat(var(--route-tab-count, 2), minmax(0, 1fr));
  border: 0;
  border-radius: 10px;
  background: #f4f5f9;
  overflow: hidden;
}

.map-route-planning__tab {
  height: 44px;
  border-right: 1px solid rgba(255, 255, 255, 0.9);
  font-size: 16px;
}

.map-route-planning__tab:last-child {
  border-right: 0;
}

.map-route-planning__tab--active {
  color: #1890ff;
  background: rgba(24, 144, 255, 0.15);
}

.map-route-planning__detail {
  position: relative;
  margin-top: 12px;
  padding: 32px 18px 18px;
  border-radius: 10px;
  background: #f4f5f9;
  overflow: hidden;
}

.map-route-planning__detail--without-badge {
  padding-top: 18px;
}

.map-route-planning__badge {
  position: absolute;
  left: 0;
  top: 0;
  height: 26px;
  margin: 0;
  padding: 0 9px;
  border-radius: 0 0 8px 0;
  background: #ff8f1f;
  font-size: 14px;
}

.map-route-planning__marquee {
  width: 100%;
  overflow: hidden;
  color: #333333;
  font-size: 16px;
}

.map-route-planning__marquee-track {
  width: max-content;
  display: flex;
  align-items: center;
  animation: map-route-planning-marquee 8s ease-in-out infinite alternate;
  will-change: transform;
}

.map-route-planning__marquee-item {
  position: relative;
  flex: 0 0 auto;
  padding: 0 10px;
  white-space: nowrap;
}

.map-route-planning__marquee-item strong {
  font-weight: 400;
}

.map-route-planning__marquee-item + .map-route-planning__marquee-item::before {
  position: absolute;
  left: 0;
  color: #c5c7cc;
  content: "|";
  transform: translateX(-50%);
}

@keyframes map-route-planning-marquee {
  0%,
  15% {
    transform: translateX(0);
  }

  85%,
  100% {
    transform: translateX(var(--route-marquee-distance, 0px));
  }
}

.map-route-planning__simulate {
  height: 50px;
  margin-top: 20px;
  border-radius: 10px;
  font-size: 18px;
}

.map-route-planning__sync {
  margin-top: 20px;
  padding: 0 14px 2px;
  text-align: center;
}

.map-route-planning__sync p {
  margin: 0 0 14px;
  color: #333333;
  font-size: 18px;
  line-height: 1.3;
}

.map-route-planning__sync img {
  box-sizing: border-box;
  width: 224px;
  height: 224px;
  image-rendering: pixelated;
  border: 1px solid #cccccc;
  border-radius: 14px;
  background: #ffffff;
  object-fit: contain;
}
.map-route-planning__point-name--placeholder {
  opacity: 0.65;
}
</style>
