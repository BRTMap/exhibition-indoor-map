<template>
  <div class="map-side-tools">
    <div class="map-tool-panel">
      <button
        v-for="item in tools"
        :key="item.key"
        class="map-tool"
        :class="{ 'map-tool--active': item.active }"
        type="button"
        @click="handleToolAction(item.key)"
      >
        <i class="brt-icon map-tool__icon" :class="item.icon"></i>
        <span class="map-tool__label">{{ item.label }}</span>
      </button>
    </div>

    <transition name="map-side-tip-fade">
      <div v-if="screenCenter && meRefreshTipVisible" class="map-side-tools__tip">
        已刷新，无需再次点击。
      </div>
    </transition>
  </div>
</template>

<script setup>
import { computed, onActivated, onBeforeUnmount, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { $brtmap } from '@/brtmap';
import i18n from '@/i18n';
import { useAppStore } from '@/pinia';
import { readFiniteNumber } from '@/utils/poiDistance';

const appStore = useAppStore();
const { project, screenInfo } = storeToRefs(appStore);
const isMapReady = ref(false);
const is3d = ref(true);
const mapHeading = ref(0);
const meRefreshTipVisible = ref(false);
let meRefreshTipTimer = 0;

const screenCenter = computed(() => {
  if (!isMapReady.value || getScreenFloorNumber() === null) return null;
  return getScreenLngLat();
});

const tools = computed(() => {
  const items = [
    { key: 'view3d', label: '3D', icon: is3d.value ? 'brt-mode-3d' : 'brt-mode-2d', active: is3d.value },
  ];
  if (screenCenter.value) {
    items.push({ key: 'locate', label: i18n.global.t('map.tools.locate'), icon: 'brt-ren', active: false });
  }
  return items;
});

function syncToolState() {
  const map = $brtmap.$map;
  if (!map) return;

  if (typeof map.getViewMode === 'function') {
    is3d.value = map.getViewMode() !== '2D';
  }
  syncCompassHeading();
}

function normalizeHeading(value) {
  if (Number.isFinite(Number(value))) return Number(value);
  if (Number.isFinite(Number(value?.heading))) return Number(value.heading);
  return 0;
}

function getNumberValue(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function getMapNumber(methodName, keys = []) {
  const map = $brtmap.$map;
  if (!map || typeof map[methodName] !== 'function') return null;

  const value = map[methodName]();
  const number = getNumberValue(value);
  if (number !== null) return number;

  for (const key of keys) {
    const keyedNumber = getNumberValue(value?.[key]);
    if (keyedNumber !== null) return keyedNumber;
  }

  return null;
}

function getMapHeading() {
  const map = $brtmap.$map;
  if (!map || typeof map.getHeading !== 'function') return null;

  return normalizeHeading(map.getHeading());
}

function getMapCenter() {
  const map = $brtmap.$map;
  if (!map || typeof map.getCenter !== 'function') return null;

  const center = map.getCenter();
  const lng = Array.isArray(center) ? center[0] : center?.lng ?? center?.longitude;
  const lat = Array.isArray(center) ? center[1] : center?.lat ?? center?.latitude;
  if (!Number.isFinite(Number(lng)) || !Number.isFinite(Number(lat))) return null;

  return {
    lng: Number(lng),
    lat: Number(lat),
  };
}

function isNumberClose(left, right, tolerance) {
  if (left === undefined || left === null || right === undefined || right === null) return false;
  return Math.abs(Number(left) - Number(right)) <= tolerance;
}

function normalizeAngle(value) {
  const number = normalizeHeading(value);
  return ((number % 360) + 360) % 360;
}

function isHeadingClose(left, right, tolerance = 0.5) {
  if (left === undefined || left === null || right === undefined || right === null) return false;

  const diff = Math.abs(normalizeAngle(left) - normalizeAngle(right));
  return Math.min(diff, 360 - diff) <= tolerance;
}

function syncCompassHeading() {
  mapHeading.value = normalizeHeading($brtmap.$map?.getHeading?.());
}

function handleHeadingChange(heading) {
  mapHeading.value = normalizeHeading(heading);
}

function handleToolAction(action) {
  const map = $brtmap.$map;
  if (!map) return;

  if (action === 'view3d') {
    const nextMode = is3d.value ? '2D' : '3D';
    map.setViewMode?.(nextMode);
    map.setPitch?.(nextMode === '3D' ? 55 : 0);
    is3d.value = nextMode === '3D';
    return;
  }

  if (action === 'reset') {
    resetMapView();
  }

  if (action === 'locate') {
    focusScreenLocation();
  }
}

function resetMapView() {
  const map = $brtmap.$map;
  const currentFloor = map?.getCurrentFloorInfo?.();
  const center = currentFloor?.center;
  const nextView = {
    pitch: is3d.value ? 55 : 0,
    heading: 0,
  };

  if (center?.lng && center?.lat) {
    nextView.center = { lng: center.lng, lat: center.lat };
  }

  map?.easeTo?.(nextView);
}

function getScreenFloorNumber(info = screenInfo.value) {
  return readFiniteNumber(info?.floorNumber ?? info?.FLOOR_NUMBER ?? info?.floor);
}

function getScreenFloorInfo(info = screenInfo.value) {
  return {
    floorID: info?.floorID || info?.floorId,
    floorId: info?.floorId || info?.floorID,
    floorNumber: getScreenFloorNumber(info),
  };
}

function getScreenLngLat(info = screenInfo.value) {
  const map = $brtmap.$map;
  if (!map || !info) return null;

  const lng = readFiniteNumber(info.lng);
  const lat = readFiniteNumber(info.lat);
  if (lng !== null && lat !== null) return { lng, lat };

  const x = readFiniteNumber(info.x);
  const y = readFiniteNumber(info.y);
  if (x === null || y === null) return null;
  return map.mercatorToLngLat?.({ x, y }) || null;
}

function isInitialMeView(view, floorNumber) {
  const map = $brtmap.$map;
  if (!map || !view) return false;

  const currentFloorNumber = getScreenFloorNumber(map.getCurrentFloorInfo?.());
  if (currentFloorNumber !== floorNumber) return false;

  if (view.center) {
    const currentCenter = getMapCenter();
    if (!currentCenter) return false;
    if (!isNumberClose(currentCenter.lng, view.center.lng, 0.00001)) return false;
    if (!isNumberClose(currentCenter.lat, view.center.lat, 0.00001)) return false;
  }

  if (view.zoom !== undefined && !isNumberClose(getMapNumber('getZoom', ['zoom']), view.zoom, 0.02)) return false;
  if (view.pitch !== undefined && !isNumberClose(getMapNumber('getPitch', ['pitch']), view.pitch, 0.5)) return false;
  if (view.heading !== undefined && !isHeadingClose(getMapHeading(), view.heading)) return false;

  return true;
}

function showMeRefreshTip() {
  if (meRefreshTipTimer) window.clearTimeout(meRefreshTipTimer);

  meRefreshTipVisible.value = true;
  meRefreshTipTimer = window.setTimeout(() => {
    meRefreshTipVisible.value = false;
    meRefreshTipTimer = 0;
  }, 3000);
}

function focusScreenLocation() {
  const map = $brtmap.$map;
  const info = screenInfo.value;
  const floorNumber = getScreenFloorNumber(info);
  const center = screenCenter.value;
  if (!map || floorNumber === null || !center) return;

  const view = $brtmap.getConfiguredView?.(getScreenFloorInfo(info), center) || { center };
  const currentFloor = map.getCurrentFloorInfo?.();

  if (isInitialMeView(view, floorNumber)) {
    showMeRefreshTip();
    return;
  }

  if (Number(currentFloor?.floorNumber) === floorNumber) {
    map.easeTo?.(view);
    return;
  }

  const buildingID = info?.buildingID || project.value?.building?.id || '';
  const payload = buildingID
    ? { buildingID, floor: floorNumber }
    : floorNumber;

  map.setFloor?.(payload, () => {
    map.easeTo?.(view);
  });
}

onMounted(() => {
  $brtmap.onReady(() => {
    isMapReady.value = true;
    syncToolState();
    $brtmap.$map?.on?.('heading', handleHeadingChange);
  });
});

onActivated(() => {
  syncToolState();
});

onBeforeUnmount(() => {
  if (meRefreshTipTimer) window.clearTimeout(meRefreshTipTimer);
  $brtmap.$map?.off?.('heading', handleHeadingChange);
});
</script>

<style lang="less" scoped>
.map-side-tools {
  position: absolute;
  z-index: 8;
  top: 96px;
  left: 28px;
  right: 28px;
  bottom: calc(var(--brt-screen-footer-height) + 38px);
  pointer-events: none;
}

.map-tool-panel {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 72px;
  padding: 10px 0;
  border: 1px solid rgba(var(--brt-screen-theme-rgb), 0.1);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow:
    0 8px 24px rgba(0, 0, 0, 0.1),
    inset 0 0 0 1px rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(6px);
  pointer-events: auto;
}

.map-side-tools__tip {
  position: absolute;
  right: 86px;
  bottom: 12px;
  min-width: 224px;
  padding: 12px 18px;
  border: 1px solid rgba(212, 148, 78, 0.32);
  border-radius: 8px;
  color: var(--brt-screen-text);
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 10px 26px rgba(111, 78, 43, 0.16);
  font-size: 20px;
  line-height: 28px;
  text-align: center;
  white-space: nowrap;
  pointer-events: none;
}

.map-side-tip-fade-enter-active,
.map-side-tip-fade-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}

.map-side-tip-fade-enter-from,
.map-side-tip-fade-leave-to {
  opacity: 0;
  transform: translateX(8px);
}

.map-tool {
  width: 72px;
  height: 66px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  border: 0;
  color: #666666;
  background: transparent;
  font: inherit;
  cursor: pointer;
}

.map-tool--active {
  color: var(--brt-screen-theme);
}

.map-tool__icon {
  display: block;
  color: currentColor;
  font-size: 27px;
  font-style: normal;
  line-height: 1;
}

.map-tool__label {
  font-size: 18px;
  line-height: 1.1;
  white-space: nowrap;
}
</style>
