<template>
  <div
    class="map-page"
    :class="{
      'map-page--floor-changing': isFloorSwitching,
      'map-page--floor-leaving': floorMotionPhase === 'leave',
      'map-page--floor-entering': floorMotionPhase === 'enter',
      'map-page--navigating': isNavigating,
      'map-page--route-planning': isRoutePlanning,
    }"
    @pointerdown.capture="handleUserMapInteraction"
    @wheel.capture="handleUserMapInteraction"
    @touchstart.capture="handleUserMapInteraction"
  >
    <div class="map-layout" ref="mapRef"></div>
    <div v-if="isFloorSwitching" class="map-floor-motion" aria-hidden="true"></div>

    <MapSideTools v-if="!isNavigating" />
    <MapFloorControl v-if="!isNavigating" />
    <FeaturedLayer v-if="!isNavigating && !isRoutePlanning && !hasRoutePoi" />
    <ScreenLocationMarker />
    <PoiSelectionMarker :is-route-planning="isRoutePlanning" />
    <MapModels />
    <NaviModule />
  </div>
</template>

<script setup>
import { computed, onActivated, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';
import FeaturedLayer from './components/featured-layer/Index.vue';
import MapFloorControl from './components/map-floor-control/Index.vue';
import MapModels from './components/MapModels.vue';
import MapSideTools from './components/map-side-tools/Index.vue';
import NaviModule from './components/navi-module/Index.vue';
import PoiSelectionMarker from './components/poi-selection-marker/Index.vue';
import ScreenLocationMarker from './components/screen-location-marker/Index.vue';

import { $brtmap } from '@/brtmap';
import { scheduleMapLabelRefresh } from '@/brtmap/map/labelRefresh';
import { getPoiDetail } from '@/api';
import i18n from '@/i18n';
import { useAppStore, useMapStore, useMessageStore } from '@/pinia';
const resetUserStateEventName = 'brt-screen:reset-user-state';
const mapRef = ref(null);
const mapReady = ref(false);
const isNavigating = ref(false);
const isRoutePlanning = ref(false);
const isFloorSwitching = ref(false);
const floorMotionPhase = ref('');
const appStore = useAppStore();
const mapStore = useMapStore();
const messageStore = useMessageStore();
const route = useRoute();
const router = useRouter();
const routeDestinationId = computed(() => {
  const { type, poiId, endPoiId } = route.query;
  if (type && type !== '2') return '';
  return endPoiId || (type === '2' ? poiId : '');
});
const hasRoutePoi = computed(() => Boolean(
  routeDestinationId.value
  || ((!route.query.type || route.query.type === '1') && route.query.poiId),
));
const { project, screenInfo } = storeToRefs(appStore);
let floorMotionTimer = 0;
let hasStartedInstall = false;
let refreshMapConfigTask = null;
let initialViewRequestId = 0;
let userMapInteractionVersion = 0;

function getInitialMapOptions() {
  const info = screenInfo.value;
  const options = {};

  if (info?.floorId || info?.floorID) {
    options.floorID = info.floorId || info.floorID;
  }

  if (Number.isFinite(Number(info?.lng)) && Number.isFinite(Number(info?.lat))) {
    options.center = {
      lng: Number(info.lng),
      lat: Number(info.lat),
    };
  }

  return options;
}

function getScreenCenter() {
  const info = screenInfo.value;
  if (Number.isFinite(Number(info?.lng)) && Number.isFinite(Number(info?.lat))) {
    return {
      lng: Number(info.lng),
      lat: Number(info.lat),
    };
  }
  if (Number.isFinite(Number(info?.x)) && Number.isFinite(Number(info?.y))) {
    return $brtmap.$map?.mercatorToLngLat?.({
      x: Number(info.x),
      y: Number(info.y),
    }) || null;
  }
  return null;
}

function getNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function getInitialFloorId(info = screenInfo.value) {
  return info?.floorId || info?.floorID || mapStore.mapConfig?.initFloorId || '';
}

function getInitialFloorNumber(info = screenInfo.value) {
  const number = getNumber(info?.floorNumber ?? info?.FLOOR_NUMBER ?? info?.floor);
  if (number !== null) return number;

  const floorId = getInitialFloorId(info);
  if (!floorId) return null;

  const floors = $brtmap.$map?.getFloorInfoArray?.();
  if (!Array.isArray(floors)) return null;

  const matchedFloor = floors.find((floor) => {
    const currentFloorId = floor?.floorID || floor?.floorId;
    return currentFloorId && currentFloorId === floorId;
  });

  return getNumber(matchedFloor?.floorNumber ?? matchedFloor?.FLOOR_NUMBER ?? matchedFloor?.floor);
}

function getInitialFloorInfo() {
  const map = $brtmap.$map;
  const floorId = getInitialFloorId();
  const floorNumber = getInitialFloorNumber();
  const buildingID = screenInfo.value?.buildingID || project.value?.building?.id || '';
  const floorInfo = floorNumber !== null
    ? map?.getFloorInfoByNumber?.(floorNumber, buildingID)
    : null;

  if (floorInfo) return floorInfo;

  const floors = map?.getFloorInfoArray?.();
  const matchedFloor = Array.isArray(floors)
    ? floors.find((floor) => {
      const currentFloorId = floor?.floorID || floor?.floorId;
      const currentFloorNumber = getNumber(floor?.floorNumber ?? floor?.FLOOR_NUMBER ?? floor?.floor);
      if (floorId && currentFloorId) return currentFloorId === floorId;
      return floorNumber !== null && currentFloorNumber === floorNumber;
    })
    : null;

  return matchedFloor || {
    floorID: floorId,
    floorId,
    floorNumber,
  };
}

function getInitialFloorPayload() {
  const floorNumber = getInitialFloorNumber();
  if (floorNumber === null) return null;

  const buildingID = screenInfo.value?.buildingID || project.value?.building?.id || '';
  return buildingID ? { buildingID, floor: floorNumber } : floorNumber;
}

function handleNavigationStarted() {
  isNavigating.value = true;
  isRoutePlanning.value = false;
}

function handleRoutePlanningStarted() {
  isRoutePlanning.value = true;
}

function handleRoutePlanningEnded() {
  isRoutePlanning.value = false;
}

function clearFeaturedCategoryQuery() {
  if (route.path !== '/map' || !route.query.category) return Promise.resolve();

  const query = { ...route.query };
  delete query.category;
  return router.replace({ path: route.path, query }).catch(() => {});
}

async function handleNavigationEnded({ returningToRoutePlanning = false } = {}) {
  if (returningToRoutePlanning) {
    isNavigating.value = false;
    isRoutePlanning.value = true;
    return;
  }

  $brtmap.suppressFeaturedAutoFocusUntil = Date.now() + 1200;
  await clearFeaturedCategoryQuery();
  isNavigating.value = false;
  isRoutePlanning.value = false;
  refreshMapConfigAndSyncInitialView({ syncView: true });
}

function handleUserMapInteraction(event) {
  if (event?.isTrusted === false) return;
  userMapInteractionVersion += 1;
}

function createInitialViewContext() {
  return {
    requestId: ++initialViewRequestId,
    interactionVersion: userMapInteractionVersion,
  };
}

function isInitialViewContextActive(context) {
  return context
    && !(route.path === '/map' && hasRoutePoi.value)
    && context.requestId === initialViewRequestId
    && context.interactionVersion === userMapInteractionVersion;
}

function handleFloorSwitching() {
  if (floorMotionTimer) window.clearTimeout(floorMotionTimer);
  isFloorSwitching.value = true;
  floorMotionPhase.value = '';
  window.requestAnimationFrame(() => {
    floorMotionPhase.value = 'leave';
    floorMotionTimer = window.setTimeout(() => {
      isFloorSwitching.value = false;
      floorMotionPhase.value = '';
      floorMotionTimer = 0;
    }, 760);
  });
}

function handleFloorSwitched() {
  if (floorMotionTimer) window.clearTimeout(floorMotionTimer);
  isFloorSwitching.value = true;
  floorMotionPhase.value = 'enter';
  floorMotionTimer = window.setTimeout(() => {
    isFloorSwitching.value = false;
    floorMotionPhase.value = '';
    floorMotionTimer = 0;
  }, 420);
}

function syncInitialFloor(context = createInitialViewContext()) {
  const map = $brtmap.$map;
  const floorNumber = getInitialFloorNumber();
  if (!isInitialViewContextActive(context)) return;

  const focusView = () => {
    if (!isInitialViewContextActive(context)) return;
    const view = $brtmap.getConfiguredView?.(getInitialFloorInfo(), getScreenCenter());
    if (view && Object.keys(view).length) map?.easeTo?.(view);
  };

  if (!map || floorNumber === null) {
    focusView();
    return;
  }

  const currentFloor = map.getCurrentFloorInfo?.();
  if (getNumber(currentFloor?.floorNumber ?? currentFloor?.FLOOR_NUMBER ?? currentFloor?.floor) === floorNumber) {
    focusView();
    return;
  }

  let called = false;
  const done = () => {
    if (called) return;
    called = true;
    focusView();
  };

  map.setFloor?.(getInitialFloorPayload(), done);
  window.setTimeout(done, 500);
}

function loadLatestMapConfig({ force = false } = {}) {
  if (!appStore.productId) return Promise.resolve();
  if (refreshMapConfigTask) return refreshMapConfigTask;

  const previousMapConfig = mapStore.mapConfig;
  refreshMapConfigTask = mapStore.loadMapConfig(appStore.productId, undefined, { force })
    .then((mapConfig) => {
      if (mapConfig !== previousMapConfig) $brtmap.applyMapConfig?.();
    })
    .finally(() => {
      refreshMapConfigTask = null;
    });

  return refreshMapConfigTask;
}

async function refreshMapConfigAndSyncInitialView({ force = false, syncView = false } = {}) {
  const context = syncView ? createInitialViewContext() : null;
  await loadLatestMapConfig({ force });
  if (syncView) syncInitialFloor(context);
}

function resetMapPageState() {
  if (floorMotionTimer) {
    window.clearTimeout(floorMotionTimer);
    floorMotionTimer = 0;
  }
  isFloorSwitching.value = false;
  floorMotionPhase.value = '';
  isNavigating.value = false;
  isRoutePlanning.value = false;
  $brtmap.isRoutePlanning = false;
  $brtmap.suppressFeaturedAutoFocusUntil = Date.now() + 1200;
  $brtmap.clearRoute?.();
  $brtmap.events.emit('map.click');
  refreshMapConfigAndSyncInitialView({ syncView: true });
}

async function installMap() {
  if (hasStartedInstall) return;
  hasStartedInstall = true;
  await mapStore.loadMapConfig(appStore.productId);
  await $brtmap.install(getInitialMapOptions());
}

watch(
  [mapReady, () => route.path, routeDestinationId, () => route.query.buildingId, () => route.query.t,
    () => appStore.projectId || project.value?.id, () => project.value?.building?.id],
  async ([ready, path, poiId, targetBuildingId, , projectId, mainBuildingId], _, onCleanup) => {
    if (!ready || path !== '/map' || typeof poiId !== 'string' || !poiId || !projectId) return;
    const buildingId = (typeof targetBuildingId === 'string' && targetBuildingId) || mainBuildingId;
    if (!buildingId) return;

    let active = true;
    onCleanup(() => { active = false; });
    try {
      const response = await getPoiDetail(projectId, buildingId, poiId);
      if (!active) return;
      const poi = response?.result;
      if (response?.code !== 0 || !poi) throw new Error('Route destination unavailable');

      $brtmap.events.emit('poi.goHere', {
        ...poi,
        POI_ID: poi.POI_ID || poiId,
        BUILDING_ID: poi.BUILDING_ID || poi.buildingID || poi.buildingId || buildingId,
      }, { focusDestination: true, isCurrent: () => active });
    } catch {
      if (active) messageStore.show(i18n.global.t('poiDetail.loadFailed'));
    }
  },
);

installMap();
$brtmap.events.on('navigation.started', handleNavigationStarted);
$brtmap.events.on('navigation.ended', handleNavigationEnded);
$brtmap.events.on('routePlanning.started', handleRoutePlanningStarted);
$brtmap.events.on('routePlanning.ended', handleRoutePlanningEnded);
$brtmap.events.on('floor.switching', handleFloorSwitching);
$brtmap.events.on('floor.switched', handleFloorSwitched);

// mount
onMounted(() => {
  if (mapRef.value) {
    $brtmap.onReady(() => {
      mapRef.value.appendChild($brtmap.$dom);
      $brtmap.$map?.resize();
      syncInitialFloor(createInitialViewContext());
      mapReady.value = true;
    });
  }

  window.addEventListener(resetUserStateEventName, resetMapPageState);
});

onActivated(() => {
  if (mapReady.value) scheduleMapLabelRefresh($brtmap.$map);
});

onBeforeUnmount(() => {
  if (floorMotionTimer) window.clearTimeout(floorMotionTimer);
  window.removeEventListener(resetUserStateEventName, resetMapPageState);
  $brtmap.events.off?.('navigation.started', handleNavigationStarted);
  $brtmap.events.off?.('navigation.ended', handleNavigationEnded);
  $brtmap.events.off?.('routePlanning.started', handleRoutePlanningStarted);
  $brtmap.events.off?.('routePlanning.ended', handleRoutePlanningEnded);
  $brtmap.events.off?.('floor.switching', handleFloorSwitching);
  $brtmap.events.off?.('floor.switched', handleFloorSwitched);
});

</script>

<style lang="less" scoped>
.map-page {
  position: relative;
  width: 100vw;
  height: 100vh;
  min-width: var(--brt-screen-width);
  min-height: var(--brt-screen-height);
  overflow: hidden;
  background: transparent;

  .map-layout {
    width: 100%;
    height: 100%;
    transform-origin: center;
    will-change: transform, opacity, filter;
  }
}

.map-page--floor-changing .map-layout {
  pointer-events: none;
}

.map-page--floor-leaving .map-layout {
  animation: map-floor-slide-out 0.18s cubic-bezier(0.55, 0, 1, 0.45) both;
}

.map-page--floor-entering .map-layout {
  animation: map-floor-slide-in 0.42s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.map-floor-motion {
  position: absolute;
  inset: 0;
  z-index: 7;
  pointer-events: none;
  background:
    linear-gradient(90deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.62), rgba(255, 255, 255, 0)),
    radial-gradient(circle at 50% 50%, rgba(var(--brt-screen-theme-rgb), 0.1), rgba(var(--brt-screen-theme-rgb), 0));
  opacity: 0;
}

.map-page--floor-leaving .map-floor-motion {
  animation: map-floor-wash-out 0.18s ease-out both;
}

.map-page--floor-entering .map-floor-motion {
  animation: map-floor-wash-in 0.42s ease-out both;
}

.map-page--navigating .map-layout {
  animation: map-navigation-focus 0.82s cubic-bezier(0.22, 1, 0.36, 1) both;
}

:global(.navigation-destination-marker-layer) {
  z-index: 22;
  pointer-events: none;
}

:global(.navigation-start-marker-layer) {
  z-index: 21;
  pointer-events: none;
}

:global(.navigation-start-marker) {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  border: 4px solid #ffffff;
  border-radius: 50%;
  color: #ffffff;
  background: #36a852;
  box-shadow: 0 5px 14px rgba(31, 88, 48, 0.3);
  font-size: 30px;
  font-weight: 700;
  transform: translate(-50%, -50%);
}

:global(.navigation-destination-marker) {
  position: relative;
  width: 0;
  height: 0;
  pointer-events: none;
}

:global(.navigation-destination-marker__ring),
:global(.navigation-destination-marker__shadow),
:global(.navigation-destination-marker__pin) {
  position: absolute;
  left: 50%;
  pointer-events: none;
}

:global(.navigation-destination-marker__ring) {
  bottom: -46px;
  width: 96px;
  height: 96px;
  border: 4px solid rgba(var(--brt-screen-theme-rgb), 0.5);
  border-radius: 50%;
  box-shadow:
    0 0 22px rgba(var(--brt-screen-theme-rgb), 0.38),
    inset 0 0 18px rgba(var(--brt-screen-theme-rgb), 0.16);
  transform: translateX(-50%) scale(0.72);
  animation: navigation-destination-ring 1.28s ease-out infinite;
}

:global(.navigation-destination-marker__ring--inner) {
  width: 70px;
  height: 70px;
  border-width: 3px;
  animation-delay: 0.42s;
}

:global(.navigation-destination-marker__shadow) {
  bottom: -8px;
  width: 42px;
  height: 12px;
  border-radius: 50%;
  background: rgba(var(--brt-screen-theme-rgb), 0.28);
  filter: blur(4px);
  transform: translateX(-50%);
  animation: navigation-destination-shadow 1.18s ease-in-out infinite;
}

:global(.navigation-destination-marker__pin) {
  bottom: 5px;
  width: 72px;
  height: 88px;
  transform: translateX(-50%);
  transform-origin: center bottom;
  animation: navigation-destination-float 1.18s ease-in-out infinite;
}

:global(.navigation-destination-marker__badge) {
  position: absolute;
  left: 50%;
  top: 0;
  width: 64px;
  height: 64px;
  display: block;
  border: 4px solid #ffffff;
  border-radius: 50%;
  background: var(--brt-screen-gradient-button);
  box-shadow:
    0 10px 18px rgba(var(--brt-screen-theme-rgb), 0.3),
    0 0 18px rgba(var(--brt-screen-theme-rgb), 0.34),
    inset 0 0 16px rgba(255, 255, 255, 0.3);
  transform: translateX(-50%);
}

:global(.navigation-destination-marker__tip) {
  position: absolute;
  left: 50%;
  bottom: 12px;
  width: 0;
  height: 0;
  border-top: 18px solid var(--brt-screen-theme);
  border-right: 12px solid transparent;
  border-left: 12px solid transparent;
  filter: drop-shadow(0 4px 5px rgba(var(--brt-screen-theme-rgb), 0.24));
  transform: translateX(-50%);
}

:global(.navigation-destination-marker__flag) {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 34px;
  height: 34px;
  display: block;
  transform: translate(-50%, -50%);
}

:global(.navigation-destination-marker__pole) {
  position: absolute;
  left: 7px;
  top: 4px;
  width: 4px;
  height: 28px;
  display: block;
  border-radius: 999px;
  background: #ffffff;
  box-shadow: 0 0 7px rgba(255, 255, 255, 0.45);
}

:global(.navigation-destination-marker__flag-shape) {
  position: absolute;
  left: 11px;
  top: 4px;
  width: 24px;
  height: 18px;
  display: block;
  border-radius: 3px 9px 9px 3px;
  background: #ffffff;
  clip-path: polygon(0 0, 100% 0, 78% 50%, 100% 100%, 0 100%);
  transform-origin: left center;
  animation: navigation-destination-flag 0.82s ease-in-out infinite;
}

@keyframes map-floor-slide-out {
  0% {
    opacity: 1;
    filter: blur(0);
    transform: translate3d(0, 0, 0) scale(1);
  }

  100% {
    opacity: 0.2;
    filter: blur(2px);
    transform: translate3d(0, -26px, 0) scale(0.985);
  }
}

@keyframes map-floor-slide-in {
  0% {
    opacity: 0;
    filter: blur(2px);
    transform: translate3d(0, 32px, 0) scale(0.985);
  }

  58% {
    opacity: 1;
    filter: blur(0);
    transform: translate3d(0, -5px, 0) scale(1.006);
  }

  100% {
    opacity: 1;
    filter: blur(0);
    transform: translate3d(0, 0, 0) scale(1);
  }
}

@keyframes map-floor-wash-out {
  0% {
    opacity: 0;
    transform: translate3d(0, 18px, 0);
  }

  100% {
    opacity: 0.75;
    transform: translate3d(0, -12px, 0);
  }
}

@keyframes map-floor-wash-in {
  0% {
    opacity: 0.7;
    transform: translate3d(0, 16px, 0);
  }

  100% {
    opacity: 0;
    transform: translate3d(0, -18px, 0);
  }
}

@keyframes map-navigation-focus {
  0% {
    transform: translate3d(0, 18px, 0) scale(0.975);
  }

  55% {
    transform: translate3d(-14px, -8px, 0) scale(1.025);
  }

  100% {
    transform: translate3d(0, 0, 0) scale(1);
  }
}

@keyframes navigation-destination-ring {
  0% {
    opacity: 0.86;
    transform: translateX(-50%) scale(0.62);
  }

  100% {
    opacity: 0;
    transform: translateX(-50%) scale(1.34);
  }
}

@keyframes navigation-destination-float {
  0%,
  100% {
    transform: translateX(-50%) translateY(0) scale(1);
  }

  50% {
    transform: translateX(-50%) translateY(-8px) scale(1.03);
  }
}

@keyframes navigation-destination-shadow {
  0%,
  100% {
    opacity: 0.32;
    transform: translateX(-50%) scale(1);
  }

  50% {
    opacity: 0.18;
    transform: translateX(-50%) scale(0.78);
  }
}

@keyframes navigation-destination-flag {
  0%,
  100% {
    transform: scaleX(1);
  }

  50% {
    transform: scaleX(0.86) skewY(-6deg);
  }
}
</style>
