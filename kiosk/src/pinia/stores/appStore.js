import { computed, nextTick, shallowReactive, shallowRef } from "vue";
import { defineStore } from 'pinia';
import { GetParams } from "brt-utils";
import Config from "@/config";
import { prepareStandbyMedia } from "@/utils/standbyMediaCache";
// api
import {
  getProject,
  getProduct,
  getSystemConfig,
  getTraverConfig,
  getScreenInfo,
  getStandbyResources,
  getStandbyConfig
} from "@/api";

// 获取应用产品ID
function getProductId(applications, code) {
  return applications.find(item => item.code === code)?.id;
}

const screenIdStorageKey = 'brt-screen-screen-id';
const loadingLogoStorageKey = ['brt-screen-loading-logo', Config.serviceURL, Config.baseCode].join(':');

function isValidParamValue(value) {
  return value !== null && value !== undefined && value !== '';
}

function readLocalValue(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

function writeLocalValue(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch (error) {
    // localStorage may be unavailable in constrained webviews.
  }
}

function resolveBaseValue(paramName, storageKey, fallback) {
  const urlValue = GetParams(paramName);
  if (isValidParamValue(urlValue)) {
    writeLocalValue(storageKey, urlValue);
    return urlValue;
  }

  const storedValue = readLocalValue(storageKey);
  if (isValidParamValue(storedValue)) return storedValue;

  return fallback;
}

function resolveTimeValue(value) {
  if (value === null || value === undefined || value === '') return null;

  const numericTime = Number(value);
  if (!Number.isNaN(numericTime)) return numericTime;

  const parsedTime = new Date(value).getTime();
  return Number.isNaN(parsedTime) ? null : parsedTime;
}

export const useAppStore = defineStore('app', () => {


  // screen id
  const baseScreenId = shallowRef(null);
  // 项目信息
  const project = shallowRef(null);
  // 产品信息
  const product = shallowRef(null);
  const mapSyncUrl = shallowRef(Config.mobileMapUrl);
  // 产品系统设置
  const system = shallowRef(null);
  const startupLogo = readLocalValue(loadingLogoStorageKey);
  const loadingLogo = computed(() => {
    if (!system.value) return startupLogo;
    return typeof system.value.systemLogo === 'string' ? system.value.systemLogo.trim() : '';
  });
  const traverConfig = shallowRef(null);
  // 待机资源
  const standbyResources = shallowRef(null);
  const standbyMedia = shallowReactive(new Map());
  let standbyMediaRun = 0;
  let standbyListRequest = 0;
  // 待机窗口配置
  const standbyConfig = shallowRef(null);
  // 机器屏位置信息
  const screenInfo = shallowRef(null);
  // 项目ID
  const projectId = shallowRef(null);
  // 产品ID
  const productId = shallowRef(null);
  const globalException = shallowRef(null);
  const hasGlobalException = computed(() => Boolean(globalException.value));

  function getStandbyMediaUrl(source) {
    return standbyMedia.get(source)?.url;
  }

  function setStandbyResources(resources, playlist) {
    const run = ++standbyMediaRun;
    const list = Array.isArray(resources) ? resources.filter(item => item?.resourceUrl) : [];
    const images = list.map(item => item.type === 'VIDEO' ? item.previewImgUrl : item.resourceUrl);
    const videos = list.filter(item => item.type === 'VIDEO').map(item => item.resourceUrl);
    const sources = new Set([...images, ...videos].filter(Boolean));

    standbyResources.value = list;
    for (const [source, media] of standbyMedia) {
      if (sources.has(source)) continue;
      standbyMedia.delete(source);
      if (media.blob) nextTick(() => globalThis.URL.revokeObjectURL(media.url));
    }
    if (!sources.size && !playlist) return;

    void nextTick(() => prepareStandbyMedia([...sources], (source, cached) => {
      const previous = standbyMedia.get(source);
      if (previous?.blob && cached?.modified === previous.modified) return;
      const url = cached?.blob ? globalThis.URL.createObjectURL(cached.blob) : cached?.url ?? source;
      if (previous?.url === url) return;
      standbyMedia.set(source, { url, modified: cached?.modified, blob: Boolean(cached?.blob) });
      if (previous?.blob) nextTick(() => globalThis.URL.revokeObjectURL(previous.url));
    }, () => run === standbyMediaRun, playlist));
  }

  function setGlobalException(type, source) {
    globalException.value = {
      type,
      source,
    };
  }
  //
  // 初始化全局设置
  const initGlobalSetting = async (onProjectReady) => {
    globalException.value = null;


    try {
      window.localStorage.removeItem('brt-screen-sign');
    } catch {
      // localStorage may be unavailable in constrained webviews.
    }
    baseScreenId.value = resolveBaseValue('screenId', screenIdStorageKey, Config.baseScreenId);

    // 项目信息 ***************************************************************
    project.value = (await getProject())?.result;
    if (!project.value) {
      setGlobalException('project-closed', project.value);
      return;
    }
    //
    document.title = project.value.name;
    const { id, applications, state } = project.value;
    // 项目已关闭
    if (state === 'CLOSED') {
      setGlobalException('project-closed', project.value);
      return;
    }
    // 项目ID
    projectId.value = id;
    // 应用产品ID
    productId.value = getProductId(applications, Config.baseCode);
    onProjectReady?.();
    //
    // 产品信息 ***************************************************************
    product.value = (await getProduct(productId.value))?.result;
    if (!product.value) {
      setGlobalException('product-closed', product.value);
      return;
    }
    const { building } = project.value;
    if (building && product.value.buildingId !== building.id) {
      // 保留产品权限与功能设置，隔离原场馆的地图和位置数据。
      product.value = { ...product.value, buildingId: building.id, buildingName: building.name,
        buildingToken: building.token, detachedBuilding: true };
      project.value = { ...project.value, functions: project.value.functions?.filter(item => item.code !== 'find-car') };
    }
    // 状态  到期时间  项目ID
    const { state: productState, expireTime } = product.value;
    // 产品已关闭
    if (productState === 'CLOSED') {
      setGlobalException('product-closed', product.value);
      return;
    }
    // 产品已到期
    const expireTimestamp = resolveTimeValue(expireTime);
    if (expireTimestamp !== null && expireTimestamp < Date.now()) {
      setGlobalException('product-expired', product.value);
      return;
    }
    //
    // 系统设置 ***************************************************************
    system.value = (await getSystemConfig(productId.value))?.result;
    if (product.value.detachedBuilding && system.value) {
      system.value = { ...system.value, systemName: building.name, systemNameEn: building.nameEn,
        systemLogo: '', weatherLng: null, weatherLat: null, mobileQrcode: '' };
    }
    if (system.value) writeLocalValue(loadingLogoStorageKey, loadingLogo.value);
    //
    const standbyProductId = productId.value;
    const standbyRequest = ++standbyListRequest;
    const [standbyResourcesRes, standbyConfigRes, traverConfigRes] = await Promise.allSettled([
      getStandbyResources(standbyProductId, Config.baseMode),
      getStandbyConfig(productId.value, Config.baseMode),
      getTraverConfig(productId.value, Config.baseMode)
    ]);
    const standbyResponse = standbyResourcesRes.status === 'fulfilled' ? standbyResourcesRes.value : null;
    const confirmedList = (standbyResponse?.code === undefined || standbyResponse.code === 0)
      && Array.isArray(standbyResponse?.result);
    const playlist = confirmedList && isValidParamValue(standbyProductId)
      && standbyResponse.result.every(resource => typeof resource?.resourceUrl === 'string' && resource.resourceUrl.trim())
      ? JSON.stringify([Config.serviceURL, standbyProductId, Config.baseMode])
      : null;
    if (standbyRequest === standbyListRequest) {
      setStandbyResources(confirmedList ? standbyResponse.result : null, playlist);
    }
    standbyConfig.value = standbyConfigRes.status === 'fulfilled' ? standbyConfigRes.value?.result : null;
    traverConfig.value = traverConfigRes.status === 'fulfilled' ? traverConfigRes.value?.result : null;
    // 机器屏位置信息 ***************************************************************
    screenInfo.value = null;
    if (baseScreenId.value && !product.value.detachedBuilding) {
      screenInfo.value = (await getScreenInfo(productId.value, baseScreenId.value))?.result;
    }
  };
  //
  return {

    baseScreenId,
    project,
    product,
    mapSyncUrl,
    system,
    loadingLogo,
    traverConfig,
    standbyResources,
    getStandbyMediaUrl,
    standbyConfig,
    screenInfo,
    projectId,
    productId,
    globalException,
    hasGlobalException,
    // init global setting
    initGlobalSetting
  };
});
