<template></template>

<script setup>
import { computed, onBeforeUnmount, onMounted, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useAppStore, useMapStore } from '@/pinia';
import { $brtmap } from '@/brtmap';
import Config from '@/config';
import i18n from '@/i18n';

const appStore = useAppStore();
const { project, screenInfo } = storeToRefs(appStore);

let marker = null;
let markerElement = null;
let outerCircle = null;
let innerCircle = null;
let locationModel = null;
let locationMixer = null;
let locationAction = null;
let locationAnimations = [];
let locationLoadTask = null;
let locationAnimationFrame = null;
let locationVersion = 0;
let isMapReady = false;
let isNavigating = false;
let navigationPoint = null;
let hasFocusedScreenLocation = false;

const LOCATION_MODEL_URL = `${import.meta.env.BASE_URL}assets/models/cute_egg_character.glb`;
const LOCATION_MODEL_SIZE = 4;

const currentLocale = computed(() => i18n.global.locale?.value || i18n.global.locale);

function getScreenFloorNumber(info = screenInfo.value) {
  const number = Number(info?.floorNumber ?? info?.FLOOR_NUMBER ?? info?.floor);
  return Number.isFinite(number) ? number : null;
}

function getBuildingId(info = screenInfo.value) {
  return info?.buildingID || project.value?.building?.id || '';
}

function hasScreenCoords(info = screenInfo.value) {
  return Number.isFinite(Number(info?.x)) && Number.isFinite(Number(info?.y));
}

function getScreenLngLat(info = screenInfo.value) {
  const map = $brtmap.$map;
  if (!map) return null;

  if (Number.isFinite(Number(info?.lng)) && Number.isFinite(Number(info?.lat))) {
    return {
      lng: Number(info.lng),
      lat: Number(info.lat),
    };
  }

  if (!hasScreenCoords(info)) return null;
  return map.mercatorToLngLat?.({ x: Number(info.x), y: Number(info.y) }) || null;
}

function getScreenFloorInfo(info = screenInfo.value) {
  return {
    floorID: info?.floorID || info?.floorId,
    floorId: info?.floorId || info?.floorID,
    floorNumber: getScreenFloorNumber(info),
  };
}

function getValue(...values) {
  return values.find(value => value !== undefined && value !== null && value !== '') || '';
}

function normalizeHeading(value) {
  if (Number.isFinite(Number(value))) return Number(value);
  if (Number.isFinite(Number(value?.heading))) return Number(value.heading);
  return 0;
}

function syncLocationModelFacing(heading = $brtmap.$map?.getHeading?.()) {
  if (!locationModel || isNavigating) return;

  locationModel.setRotate?.(normalizeHeading(heading) + 180);
  $brtmap.$map?.render?.();
}

function getScreenMarkerTitle() {
  const locale = currentLocale.value === 'en' ? 'en' : 'zh';
  return i18n.global.t('map.screenMarker.youAreHere', undefined, { locale });
}

function getLocationLabel(info = screenInfo.value) {
  const isEnglish = currentLocale.value === 'en';
  const floorName = isEnglish
    ? getValue(info?.floorNameEn, info?.floorNameEN, info?.FLOOR_NAME_EN)
    : getValue(info?.floorName, info?.FLOOR_NAME);
  const name = isEnglish
    ? getValue(info?.nameEn, info?.NAME_EN)
    : getValue(info?.name, info?.NAME);
  return [floorName, name].filter(Boolean).join(' ');
}

function getActiveSource() {
  return isNavigating && navigationPoint ? navigationPoint : screenInfo.value;
}

function createMarkerElement() {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'screen-location-marker';
  element.addEventListener('click', handleMarkerClick);
  return element;
}

function renderMarkerElement() {
  if (!markerElement) markerElement = createMarkerElement();

  markerElement.innerHTML = '';

  const content = document.createElement('span');
  content.className = 'screen-location-marker__content';

  if (!isNavigating) {
    const bubble = document.createElement('div');
    bubble.className = 'screen-location-marker__bubble';

    const title = document.createElement('div');
    title.className = 'screen-location-marker__title';
    title.textContent = getScreenMarkerTitle();
    bubble.appendChild(title);

    const labelText = getLocationLabel();
    if (labelText) {
      const label = document.createElement('div');
      label.className = 'screen-location-marker__label';
      label.textContent = labelText;
      bubble.appendChild(label);
    }

    content.appendChild(bubble);
  }

  markerElement.appendChild(content);
}

function loadScript(url, isReady) {
  if (isReady()) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = url;
    script.onload = () => isReady() ? resolve() : reject(new Error(`Failed to load ${url}`));
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

async function loadLocationModel() {
  if (!window.THREE) await loadScript(Config.cdns.threejs.sdk(), () => Boolean(window.THREE));
  if (!window.THREE?.GLTFLoader) {
    await loadScript(Config.cdns.gltfLoader.sdk(), () => Boolean(window.THREE?.GLTFLoader));
  }

  return new Promise((resolve, reject) => {
    new window.THREE.GLTFLoader().load(LOCATION_MODEL_URL, resolve, undefined, reject);
  });
}

function stopLocationAnimation() {
  if (locationAnimationFrame !== null) cancelAnimationFrame(locationAnimationFrame);
  locationAnimationFrame = null;
  locationAction?.stop?.();
  locationAction = null;
}

function animateLocationModel() {
  if (!locationMixer || !locationAction) return;

  locationMixer.update(0.02);
  $brtmap.$map?.render?.();
  locationAnimationFrame = requestAnimationFrame(animateLocationModel);
}

function startLocationAnimation(name) {
  if (!locationMixer || locationAction?.getClip?.().name === name) return;

  const clip = locationAnimations.find(item => item.name === name);
  if (!clip) return;

  locationAction?.stop?.();
  locationAction = locationMixer.clipAction(clip);
  locationAction.play();
  if (locationAnimationFrame === null) locationAnimationFrame = requestAnimationFrame(animateLocationModel);
}

function removeLocationModel() {
  locationVersion += 1;
  stopLocationAnimation();
  locationModel?.remove?.();
  locationModel = null;
  locationMixer = null;
  locationAnimations = [];
}

function updateLocationModelPosition(lngLat, floorNumber, buildingID) {
  if (!locationModel || !lngLat) return;

  locationModel.setCoords?.(lngLat, floorNumber, buildingID);
  locationModel.setZIndex?.(100);
  const angle = Number(navigationPoint?.angle ?? navigationPoint?.lineAngle);
  if (isNavigating && Number.isFinite(angle)) {
    locationModel.setRotate?.(angle);
  } else {
    syncLocationModelFacing();
  }
  locationModel.show?.();
}

function handleMapHeadingChange(heading) {
  syncLocationModelFacing(heading);
}

function ensureLocationModel(map, lngLat, floorNumber, buildingID) {
  if (locationModel) {
    updateLocationModelPosition(lngLat, floorNumber, buildingID);
    return;
  }
  if (locationLoadTask || !window.brtmap?.Symbol?.Model) return;

  const version = locationVersion;
  locationLoadTask = loadLocationModel()
    .then((gltf) => {
      if (version !== locationVersion || $brtmap.$map !== map) return;

      const mapConfig = useMapStore().mapConfig;

      locationModel = new brtmap.Symbol.Model({
        model: gltf.scene,
        size: LOCATION_MODEL_SIZE,
        // zoomType: 'pixel',
        toLayerId: "symbol",
        altitude: mapConfig?.navRouteHeight ?? 0,
        zIndex: 3,
      }).addTo(map);
      locationModel.model.rotation.x = Math.PI / 2;
      locationModel.model.rotation.y = Math.PI;
      restoreOpaqueModelMaterials(locationModel.model);
      locationAnimations = gltf.animations || [];
      locationMixer = new window.THREE.AnimationMixer(locationModel.model);
      updateLocationModelPosition(lngLat, floorNumber, buildingID);
      startLocationAnimation(isNavigating ? 'Walk' : 'Idle');
      map.render?.();
    })
    .catch((error) => {
      console.warn('[screen-location-marker.model]', error);
    })
    .finally(() => {
      locationLoadTask = null;
    });
}

function restoreOpaqueModelMaterials(model) {
  model.traverse((object) => {
    if (!object.material) return;

    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach((material) => {
      material.transparent = true;
      material.opacity = 1;
      material.depthTest = true;
      material.depthWrite = true;
      material.needsUpdate = true;
    });
  });
}

function ensureCircles(map) {
  if (!map || !window.brtmap?.Symbol?.Circle) {
    return {
      outerCircle,
      innerCircle,
    };
  }

  if (!outerCircle) {
    outerCircle = new brtmap.Symbol.Circle({
      radius: 2,
      color: '#62d5ef',
      opacity: 0.82,
      zIndex: 1,
      viewType: 'map',
      zoomType: 'vector',
    }).addTo(map);
  }

  if (!innerCircle) {
    innerCircle = new brtmap.Symbol.Circle({
      radius: 1.4,
      color: '#c9f4ff',
      opacity: 0.72,
      zIndex: 2,
      viewType: 'map',
      zoomType: 'vector',
    }).addTo(map);
  }

  return {
    outerCircle,
    innerCircle,
  };
}

function setSymbolCoords(symbol, lngLat, floorNumber, buildingID) {
  if (!symbol || !lngLat) return;

  if (floorNumber !== null) {
    symbol.setCoords?.(lngLat, floorNumber, buildingID);
  } else {
    symbol.setCoords?.(lngLat);
  }
}

function removeMarker() {
  marker?.remove?.();
  outerCircle?.remove?.();
  innerCircle?.remove?.();
  removeLocationModel();
  marker = null;
  outerCircle = null;
  innerCircle = null;
  hasFocusedScreenLocation = false;

  if (markerElement) {
    markerElement.removeEventListener('click', handleMarkerClick);
    markerElement = null;
  }
}

function ensureScreenFloor(callback, source = getActiveSource()) {
  const map = $brtmap.$map;
  const floorNumber = getScreenFloorNumber(source);
  if (!map || floorNumber === null) {
    callback?.();
    return;
  }

  const currentFloor = map.getCurrentFloorInfo?.();
  if (Number(currentFloor?.floorNumber) === floorNumber) {
    callback?.();
    return;
  }

  const buildingID = getBuildingId(source);
  const payload = buildingID
    ? { buildingID, floor: floorNumber }
    : floorNumber;

  map.setFloor?.(payload, callback);
}

function updateMarker() {
  const map = $brtmap.$map;
  const info = getActiveSource();
  const lngLat = getScreenLngLat(info);
  const floorNumber = getScreenFloorNumber(info);
  const buildingID = getBuildingId(info);
  const shouldFocus = !hasFocusedScreenLocation;

  if (!isMapReady || !map || !info || !lngLat || floorNumber === null) {
    removeMarker();
    return;
  }

  renderMarkerElement();

  if (!marker) {
    marker = new brtmap.Symbol.DivMarker({
      className: 'screen-location-marker-layer',
      content: markerElement,
      altitude: 7.5
    }).addTo(map);
  } else {
    marker.setContent?.(markerElement);
  }

  ensureCircles(map);
  setSymbolCoords(outerCircle, lngLat, floorNumber, buildingID);
  setSymbolCoords(innerCircle, lngLat, floorNumber, buildingID);
  outerCircle?.show?.();
  innerCircle?.show?.();
  updateLocationModelPosition(lngLat, floorNumber, buildingID);
  ensureLocationModel(map, lngLat, floorNumber, buildingID);

  setSymbolCoords(marker, lngLat, floorNumber, buildingID);
  marker.show?.();
  map.render?.();

  if (shouldFocus) {
    hasFocusedScreenLocation = true;
    focusScreenLocation({ useInitialView: true });
  } else {
    ensureScreenFloor(undefined, info);
  }
}

function focusScreenLocation({ useInitialView = false } = {}) {
  const map = $brtmap.$map;
  const source = getActiveSource();
  const lngLat = getScreenLngLat(source);
  if (!map || !lngLat) return;

  const view = useInitialView
    ? ($brtmap.getConfiguredView?.(getScreenFloorInfo(source), lngLat) || { center: lngLat })
    : {
    center: lngLat,
    pitch: map.getViewMode?.() === '2D' ? 0 : 55,
  };

  ensureScreenFloor(() => {
    map.easeTo?.(view);
  }, source);
}

function handleMarkerClick(event) {
  event.preventDefault();
  event.stopPropagation();
  focusScreenLocation();
}

function handleNavigationStarted() {
  isNavigating = true;
  navigationPoint = null;
  startLocationAnimation('Walk');
  updateMarker();
}

function handleNavigationEnded() {
  isNavigating = false;
  navigationPoint = null;
  startLocationAnimation('Idle');
  updateMarker();
}

function handleNavigationPoint(point) {
  if (!point) return;

  isNavigating = true;
  navigationPoint = point;
  startLocationAnimation('Walk');
  updateMarker();
}

function handleNavigationPaused() {
  startLocationAnimation('Idle');
}

function handleNavigationResumed() {
  startLocationAnimation('Walk');
}

function handleNavigationCompleted() {
  startLocationAnimation('Idle');
}

onMounted(() => {
  $brtmap.onReady(() => {
    isMapReady = true;
    updateMarker();
    $brtmap.$map?.on?.('heading', handleMapHeadingChange);
  });

  $brtmap.events.on('navigation.started', handleNavigationStarted);
  $brtmap.events.on('navigation.ended', handleNavigationEnded);
  $brtmap.events.on('navigation.navPoint', handleNavigationPoint);
  $brtmap.events.on('navigation.paused', handleNavigationPaused);
  $brtmap.events.on('navigation.resumed', handleNavigationResumed);
  $brtmap.events.on('navigation.completed', handleNavigationCompleted);
});

watch(
  [screenInfo, currentLocale],
  updateMarker,
  { deep: true },
);

onBeforeUnmount(() => {
  $brtmap.$map?.off?.('heading', handleMapHeadingChange);
  $brtmap.events.off?.('navigation.started', handleNavigationStarted);
  $brtmap.events.off?.('navigation.ended', handleNavigationEnded);
  $brtmap.events.off?.('navigation.navPoint', handleNavigationPoint);
  $brtmap.events.off?.('navigation.paused', handleNavigationPaused);
  $brtmap.events.off?.('navigation.resumed', handleNavigationResumed);
  $brtmap.events.off?.('navigation.completed', handleNavigationCompleted);
  removeMarker();
});
</script>

<style lang="less">
.screen-location-marker-layer {
  pointer-events: none;
}

.screen-location-marker {
  position: relative;
  display: block;
  width: 0;
  height: 0;
  padding: 0;
  border: 0;
  background: transparent;
  // pointer-events: auto;
  cursor: pointer;
}

.screen-location-marker__content {
  position: absolute;
  left: 50%;
  bottom: -2px;
  transform: translate3d(-50%, 0, 0);
}

.screen-location-marker__bubble {
  position: absolute;
  left: 50%;
  bottom: 5px;
  box-sizing: border-box;
  width: max-content;
  min-width: 132px;
  max-width: 320px;
  min-height: 66px;
  padding: 13px 16px 11px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.14);
  transform: translateX(-50%);
  text-align: center;
  white-space: nowrap;
}

.screen-location-marker__bubble::after {
  content: none;
}

.screen-location-marker__title {
  position: relative;
  z-index: 1;
  color: #333333;
  font-size: 26px;
  font-weight: 600;
  line-height: 1.15;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.screen-location-marker__label {
  position: relative;
  z-index: 1;
  margin-top: 7px;
  color: #b98149;
  font-size: 17px;
  font-weight: 500;
  line-height: 1.1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
