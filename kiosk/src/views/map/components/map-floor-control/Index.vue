<template>
  <div class="map-floor-controls">
    <div v-if="floorList.length" class="floor-card">
      <button
        class="floor-arrow"
        :class="{ 'floor-arrow--pressed': pressedControl === 'prev' }"
        type="button"
        :disabled="!canScrollPrev"
        @pointerdown="pressControl('prev')"
        @pointerleave="clearPressedControl"
        @pointercancel="clearPressedControl"
        @click="scrollFloors(-1)"
      >
        <i class="brt-icon brt-up"></i>
      </button>

      <div ref="floorListRef" class="floor-list" @scroll="handleFloorScroll">
        <span
          v-if="activeIndicator.visible"
          class="floor-active-indicator"
          :style="activeIndicatorStyle"
          aria-hidden="true"
        ></span>
        <button
          v-for="floor in floorList"
          :key="floor.floorNumber"
          :ref="(el) => setFloorItemRef(el, floor)"
          class="floor-item"
          :class="{
            'floor-item--active': isActiveFloor(floor),
            'floor-item--screen': isScreenFloor(floor),
          }"
          type="button"
          @click="setActiveFloor(floor)"
        >
          {{ floor.floorName || floor.floorNumber }}
          <i
            v-if="isScreenFloor(floor)"
            class="brt-icon brt-marker-fill floor-item__screen-marker"
            aria-hidden="true"
          ></i>
        </button>
      </div>

      <button
        class="floor-arrow floor-arrow--down"
        :class="{ 'floor-arrow--pressed': pressedControl === 'next' }"
        type="button"
        :disabled="!canScrollNext"
        @pointerdown="pressControl('next')"
        @pointerleave="clearPressedControl"
        @pointercancel="clearPressedControl"
        @click="scrollFloors(1)"
      >
        <i class="brt-icon brt-down"></i>
      </button>
    </div>

    <div class="zoom-card">
      <button class="zoom-button" type="button" @click="zoomIn">
        <i class="brt-icon brt-zoom-in"></i>
      </button>
      <button class="zoom-button" type="button" @click="zoomOut">
        <i class="brt-icon brt-zoom-out"></i>
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onActivated, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useAppStore } from '@/pinia';
import { $brtmap } from '@/brtmap';

const floorItemHeight = 62;
const appStore = useAppStore();
const { screenInfo } = storeToRefs(appStore);
const floorListRef = ref(null);
const floorItemRefs = new Map();
const floors = ref([]);
const activeFloor = ref(null);
const scrollTop = ref(0);
const pressedControl = ref('');
const activeIndicator = ref({
  top: 0,
  left: 0,
  width: 80,
  height: floorItemHeight,
  visible: false,
});
let floorSwitchTimer = 0;
let floorSwitchDelayTimer = 0;
let pressedControlTimer = 0;

const floorList = computed(() => floors.value);
const canScrollPrev = computed(() => scrollTop.value > 0);
const canScrollNext = computed(() => {
  const listEl = floorListRef.value;
  if (!listEl) return floorList.value.length > 2;
  return scrollTop.value + listEl.clientHeight < listEl.scrollHeight - 1;
});
const activeIndicatorStyle = computed(() => ({
  '--floor-active-indicator-top': `${activeIndicator.value.top}px`,
  '--floor-active-indicator-left': `${activeIndicator.value.left}px`,
  '--floor-active-indicator-width': `${activeIndicator.value.width}px`,
  '--floor-active-indicator-height': `${activeIndicator.value.height}px`,
}));

function normalizeFloorInfos(value) {
  const list = Array.isArray(value) ? value : Object.values(value || {});

  return list
    .filter(Boolean)
    .sort((a, b) => {
      const renderOrderA = Number.isFinite(Number(a.renderOrder)) ? Number(a.renderOrder) : Number.POSITIVE_INFINITY;
      const renderOrderB = Number.isFinite(Number(b.renderOrder)) ? Number(b.renderOrder) : Number.POSITIVE_INFINITY;
      if (renderOrderA !== renderOrderB) return renderOrderB - renderOrderA;
      return Number(b.floorNumber || 0) - Number(a.floorNumber || 0);
    });
}

function floorKey(floor) {
  return floor?.floorNumber;
}

function isActiveFloor(floor) {
  return floorKey(floor) === floorKey(activeFloor.value);
}

function isScreenFloor(floor) {
  const screenFloorNumber = screenInfo.value?.floorNumber;
  if (Number.isFinite(Number(screenFloorNumber)) && Number.isFinite(Number(floor?.floorNumber))) {
    return Number(floor.floorNumber) === Number(screenFloorNumber);
  }

  return false;
}

function findCurrentFloor(currentFloor) {
  const currentKey = floorKey(currentFloor);
  return floorList.value.find((floor) => floorKey(floor) === currentKey) || currentFloor || floorList.value[0] || null;
}

function syncFloorState() {
  const map = $brtmap.$map;
  if (!map) return;

  floors.value = normalizeFloorInfos(map.getFloorInfoArray?.());
  activeFloor.value = findCurrentFloor(map.getCurrentFloorInfo?.());
}

function scrollActiveFloorIntoView() {
  requestAnimationFrame(() => {
    const listEl = floorListRef.value;
    const activeEl = floorItemRefs.get(floorKey(activeFloor.value));
    if (listEl && activeEl) {
      listEl.scrollTo({
        top: activeEl.offsetTop - (listEl.clientHeight - activeEl.clientHeight) / 2,
        behavior: 'smooth',
      });
    }
    handleFloorScroll();
    updateActiveIndicator();
  });
}

function updateActiveIndicator() {
  const activeEl = floorItemRefs.get(floorKey(activeFloor.value));
  if (!activeEl) {
    activeIndicator.value = {
      ...activeIndicator.value,
      visible: false,
    };
    return;
  }

  activeIndicator.value = {
    top: activeEl.offsetTop,
    left: activeEl.offsetLeft,
    width: activeEl.offsetWidth,
    height: activeEl.offsetHeight,
    visible: true,
  };
}

function setActiveFloor(floor) {
  const map = $brtmap.$map;
  if (!map || !floor) return;

  const targetFloor = floor.floorNumber;
  if (!Number.isFinite(Number(targetFloor))) return;

  const payload = floor.buildingID
    ? { buildingID: floor.buildingID, floor: targetFloor }
    : targetFloor;
  const changed = !isActiveFloor(floor);
  let emitted = false;
  const done = () => {
    syncFloorState();
    if (!changed || emitted) return;
    emitted = true;
    $brtmap.events.emit('floor.switched', floor);
  };

  activeFloor.value = floor;
  if (changed) {
    $brtmap.events.emit('floor.switching', floor);
  }

  const applyFloor = () => {
    floorSwitchDelayTimer = 0;
    map.setFloor?.(payload, done);
  };

  if (changed) {
    if (floorSwitchDelayTimer) window.clearTimeout(floorSwitchDelayTimer);
    floorSwitchDelayTimer = window.setTimeout(applyFloor, 170);
  } else {
    applyFloor();
  }

  if (changed) {
    if (floorSwitchTimer) window.clearTimeout(floorSwitchTimer);
    floorSwitchTimer = window.setTimeout(done, 760);
  }
}

function clearPressedControl() {
  if (pressedControlTimer) {
    window.clearTimeout(pressedControlTimer);
    pressedControlTimer = 0;
  }
  pressedControl.value = '';
}

function pressControl(value) {
  clearPressedControl();
  pressedControl.value = value;
  pressedControlTimer = window.setTimeout(clearPressedControl, 220);
}

function setFloorItemRef(el, floor) {
  const key = floorKey(floor);
  if (el) {
    floorItemRefs.set(key, el);
  } else {
    floorItemRefs.delete(key);
  }
}

function handleFloorScroll() {
  scrollTop.value = floorListRef.value?.scrollTop || 0;
}

function zoomIn() {
  $brtmap.$map?.zoomIn?.();
}

function zoomOut() {
  $brtmap.$map?.zoomOut?.();
}

function scrollFloors(step) {
  floorListRef.value?.scrollBy({
    top: step * floorItemHeight,
    behavior: 'smooth',
  });
}

watch(
  () => [activeFloor.value, floorList.value.length],
  () => {
    nextTick(() => {
      updateActiveIndicator();
      scrollActiveFloorIntoView();
    });
  },
  { immediate: true },
);

onActivated(() => {
  syncFloorState();
  nextTick(scrollActiveFloorIntoView);
});

onMounted(() => {
  $brtmap.onReady(() => {
    syncFloorState();
    $brtmap.$map?.on?.('floorChanged', syncFloorState);
    $brtmap.$map?.on?.('buildingChanged', syncFloorState);
  });
});

onBeforeUnmount(() => {
  if (floorSwitchTimer) window.clearTimeout(floorSwitchTimer);
  if (floorSwitchDelayTimer) window.clearTimeout(floorSwitchDelayTimer);
  clearPressedControl();
  $brtmap.$map?.off?.('floorChanged', syncFloorState);
  $brtmap.$map?.off?.('buildingChanged', syncFloorState);
});
</script>

<style lang="less" scoped>
.map-floor-controls {
  position: absolute;
  z-index: 8;
  right: 28px;
  bottom: calc(var(--brt-screen-footer-height) + 204px);
  width: 72px;
  display: flex;
  flex-direction: column;
  gap: 11px;
  pointer-events: auto;
}

.floor-card,
.zoom-card {
  overflow: hidden;
  border: 1px solid rgba(var(--brt-screen-theme-rgb), 0.1);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow:
    0 8px 24px rgba(0, 0, 0, 0.1),
    inset 0 0 0 1px rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(6px);
}

.floor-card {
  display: flex;
  flex-direction: column;
}

.floor-list {
  position: relative;
  max-height: 310px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scroll-behavior: smooth;
  scroll-snap-type: y mandatory;
  scrollbar-width: none;
}

.floor-list::-webkit-scrollbar {
  display: none;
}

.floor-active-indicator {
  position: absolute;
  left: var(--floor-active-indicator-left);
  top: var(--floor-active-indicator-top);
  z-index: 0;
  width: var(--floor-active-indicator-width);
  height: var(--floor-active-indicator-height);
  border-radius: 12px;
  background: var(--brt-screen-gradient-button);
  box-shadow:
    0 0 18px rgba(var(--brt-screen-theme-rgb), 0.38),
    inset 0 0 15px rgba(255, 255, 255, 0.32);
  opacity: 1;
  transform: translate3d(0, 0, 0);
  transform-origin: center;
  transition:
    top 0.34s cubic-bezier(0.22, 1, 0.36, 1),
    left 0.34s cubic-bezier(0.22, 1, 0.36, 1),
    width 0.28s cubic-bezier(0.22, 1, 0.36, 1),
    height 0.28s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}

.floor-arrow,
.floor-item,
.zoom-button {
  width: 72px;
  border: 0;
  color: var(--brt-screen-text);
  background: transparent;
  font: inherit;
  cursor: pointer;
  transform-origin: center;
}

.floor-arrow {
  position: relative;
  height: 40px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    transform 0.15s ease,
    color 0.2s ease,
    background 0.2s ease,
    box-shadow 0.2s ease;
}

.floor-arrow i {
  font-size: 20px;
  font-style: normal;
  line-height: 1;
}

.floor-arrow:disabled {
  color: #bfbfbf;
}

.floor-item {
  position: relative;
  z-index: 1;
  height: 62px;
  font-size: 27px;
  line-height: 1;
  scroll-snap-align: start;
  scroll-snap-stop: always;
  transition:
    color 0.2s ease,
    background 0.2s ease,
    font-weight 0.2s ease,
    transform 0.15s ease;
}

.floor-item--active {
  color: #ffffff;
  background: transparent;
  font-weight: 600;
}

.floor-item__screen-marker {
  position: absolute;
  top: 7px;
  right: 5px;
  color: var(--brt-screen-theme);
  font-size: 20px;
  font-style: normal;
  line-height: 1;
}

.floor-item--active .floor-item__screen-marker {
  color: #ffffff;
}

.zoom-card {
  display: flex;
  flex-direction: column;
}

.zoom-button {
  height: 72px;
  transition: transform 0.15s ease;
}

.floor-arrow:active:not(:disabled),
.zoom-button:active {
  transform: scale(0.94);
}

.floor-arrow--pressed:not(:disabled) {
  color: var(--brt-screen-theme);
  background: rgba(var(--brt-screen-theme-rgb), 0.14);
  box-shadow: inset 0 0 18px rgba(var(--brt-screen-theme-rgb), 0.22);
  transform: scale(0.92);
}

.zoom-button i {
  font-size: 32px;
  font-style: normal;
  line-height: 1;
}

.zoom-button + .zoom-button {
  border-top: 1px solid #f0f0f0;
}

</style>
