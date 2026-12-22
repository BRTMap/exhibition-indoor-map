import { watch } from "vue";
import { EventListener } from "brt-utils";
import { loadJsCss } from "@/utils/loadJsCss";
import { cancelMapLabelRefresh, setMapLanguage } from "./labelRefresh.js";
// config
import Config from "@/config";
// i18n
import i18n from "@/i18n";
// pinia store
import { useAppStore, useMapStore } from "@/pinia";
//
const CROSS_FLOOR_NODE_TIPS = {
  150012: {
    zh: "走楼梯至{name}",
    en: "Take the Stairs to {name}",
  },
  150013: {
    zh: "乘电梯至{name}",
    en: "Take the Elevator to {name}",
  },
  150014: {
    zh: "乘扶梯至{name}",
    en: "Take the Escalator to {name}",
  },
  150018: {
    zh: "乘电梯至{name}",
    en: "Take the Elevator to {name}",
  },
  150021: {
    zh: "乘电梯至{name}",
    en: "Take the Elevator to {name}",
  },
  150022: {
    zh: "乘电梯至{name}",
    en: "Take the Elevator to {name}",
  },
};

const CROSS_FLOOR_SMALL_WORDS = new Set(["the", "to"]);
const CROSS_FLOOR_TIP_PATTERN =
  /\btake\s+the\s+(stairs?|elevators?|escalators?)\s+to\b/i;

function formatCrossFloorTipText(value) {
  if (typeof value !== "string" || !CROSS_FLOOR_TIP_PATTERN.test(value))
    return value;

  return value.replace(/\b[A-Za-z][A-Za-z'-]*\b/g, (word) => {
    const lower = word.toLowerCase();
    if (CROSS_FLOOR_SMALL_WORDS.has(lower)) return lower;
    return `${lower.charAt(0).toUpperCase()}${lower.slice(1)}`;
  });
}

function normalizeCrossFloorTipValues(value, visited = new WeakSet()) {
  if (typeof value === "string") return formatCrossFloorTipText(value);
  if (!value || typeof value !== "object") return value;
  if (visited.has(value)) return value;

  visited.add(value);

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      value[index] = normalizeCrossFloorTipValues(item, visited);
    });
    return value;
  }

  Object.keys(value).forEach((key) => {
    value[key] = normalizeCrossFloorTipValues(value[key], visited);
  });

  return value;
}

function normalizeCrossFloorTipTextNode(node) {
  if (!node || typeof node.nodeValue !== "string") return;

  const formatted = formatCrossFloorTipText(node.nodeValue);
  if (formatted !== node.nodeValue) node.nodeValue = formatted;
}

function normalizeCrossFloorTipTexts(root) {
  if (typeof window === "undefined" || !root) return;

  if (root.nodeType === window.Node.TEXT_NODE) {
    normalizeCrossFloorTipTextNode(root);
    return;
  }

  if (
    root.nodeType !== window.Node.ELEMENT_NODE &&
    root.nodeType !== window.Node.DOCUMENT_NODE &&
    root.nodeType !== window.Node.DOCUMENT_FRAGMENT_NODE
  ) {
    return;
  }

  const walker = document.createTreeWalker(root, window.NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    normalizeCrossFloorTipTextNode(node);
    node = walker.nextNode();
  }
}

function createCrossFloorTipObserver(root) {
  if (typeof window === "undefined" || !window.MutationObserver || !root)
    return null;

  const observer = new window.MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === "characterData") {
        normalizeCrossFloorTipTextNode(mutation.target);
        return;
      }

      mutation.addedNodes.forEach((node) => normalizeCrossFloorTipTexts(node));
    });
  });

  observer.observe(root, {
    childList: true,
    characterData: true,
    subtree: true,
  });

  return observer;
}

function getMapConfig() {
  return useMapStore().mapConfig || {};
}

function getNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function assignDefined(target, source) {
  Object.keys(source).forEach((key) => {
    if (
      source[key] !== undefined &&
      source[key] !== null &&
      source[key] !== ""
    ) {
      target[key] = source[key];
    }
  });
  return target;
}

function getFloorZoom(setting, floorInfo = {}) {
  const floors = Array.isArray(setting?.floorInitZoom)
    ? setting.floorInitZoom
    : [];
  const currentFloorId = floorInfo.floorID || floorInfo.floorId;
  const currentFloorNumber = getNumber(floorInfo.floorNumber);
  const match = floors.find((floor) => {
    const floorId = floor.floorId || floor.floorID;
    if (floorId && currentFloorId) return floorId === currentFloorId;
    const floorNumber = getNumber(floor.floorNumber ?? floor.floor);
    return (
      floorNumber !== null &&
      currentFloorNumber !== null &&
      floorNumber === currentFloorNumber
    );
  });

  return getNumber(match?.initZoom);
}

function getInitialPitch(setting) {
  return getNumber(setting?.initPitch) ?? 0;
}

function getInitialHeading(setting) {
  return getNumber(setting?.initBearing ?? setting?.initHeading) ?? 0;
}

function buildMapOptions(setting) {
  const allowOverlap =
    setting?.allowOverlap === true || Number(setting?.allowOverlap) === 1;
  const floorID = setting?.initFloorId;
  const initZoom =
    getFloorZoom(setting, { floorID }) ?? getNumber(setting?.initZoom);
  //
  const options = assignDefined(
    {},
    {
      floorID,
      minZoom: getNumber(setting?.minMapZoom),
      maxZoom: getNumber(setting?.maxMapZoom),
      zoom: initZoom,
      pitch: getInitialPitch(setting),
      heading: getInitialHeading(setting),
    },
  );

  if (setting?.allowOverlap !== undefined && setting?.allowOverlap !== null) {
    options.facilityAllowOverlap = allowOverlap;
    options.labelAllowOverlap = allowOverlap;
  }

  return options;
}

function buildRouteOptions(setting) {
  const options = {
    width: 8,
    color: setting?.unpassRouteColor || "#2f7dff",
    altitude: setting?.navRouteHeight ?? 0,
    arrow: {
      animation: true,
    },
  };

  if (setting?.passedRouteColor) {
    options.lineProgress = {
      color: setting.passedRouteColor,
    };
  }

  return options;
}

function buildLabelStyle(setting) {
  const labelStyle = assignDefined(
    {},
    {
      fontColor: setting?.textColor,
      strokeColor: setting?.textStroke,
    },
  );
  return Object.keys(labelStyle).length ? labelStyle : null;
}

let stopLanguageSync;

export const $brtmap = {
  // dom
  $dom: null,
  // map
  $map: null,
  // route
  $route: null,
  // route node markers
  routeNodeMarkers: [],
  // cross floor tip observer
  crossFloorTipObserver: null,
  // ready
  isReady: false,
  // click mode
  basePoiClickEnabled: true,
  // route planning panel state
  isRoutePlanning: false,
  // events
  events: new EventListener(),
  // on ready
  onReady(callback) {
    if (this.isReady) callback();
    else this.events.on("ready", callback);
  },
  // install
  async install(options = {}) {
    //
    if (this.$map) return;
    // load sdk
    const url =
      typeof Config.cdns.map.sdk === "function"
        ? Config.cdns.map.sdk()
        : Config.cdns.map.sdk;
    await loadJsCss(url);
    // dom
    this.$dom = document.createElement("div");
    this.$dom.style.width = "100%";
    this.$dom.style.height = "100%";
    this.$dom.classList.add("brtmap-dom");
    //
    // 配置API服务
    Object.assign(brtmap.Config, Config.cdns?.map?.api || {});
    // 产品信息
    const { project } = useAppStore();
    const mapConfig = getMapConfig();
    // buildingID、token
    const { id, token } = project.building;
    // map
    this.$map = new brtmap.Map(this.$dom, {
      buildingID: id,
      token: token,
      // // language
      language: i18n.global.locale === "en" ? "en" : "zh-CN",
      // // 楼层控件
      floorControl: "hidden",
      compassControl: "hidden",
      zoomControl: "hidden",
      buildingControl: "hidden",
      ...buildMapOptions(mapConfig),
      ...options,
      floorMode: "single",
    });

    // route
    this.$route = new brtmap.Route(buildRouteOptions(mapConfig)).addTo(
      this.$map,
    );

    // map ready
    const map = this.$map;
    map.mapReady(() => {
      if (this.$map !== map) return;
      this.isReady = true;
      stopLanguageSync = watch(
        () => i18n.global.locale,
        (locale) => this.setLanguage(locale),
        { immediate: true },
      );
      this.applyMapConfig();
      //
      this.events.emit("ready", this);
    });

    // click
    this.$map.on("click", (e) => {
      if (!this.basePoiClickEnabled) return;

      if (e.poi?.POI_ID) {
        this.events.emit("poi.click", e.poi);
      } else {
        this.events.emit("map.click", e);
      }
    });
  },
  // set language
  setLanguage(locale) {
    const language = locale === "en" ? "en" : "zh-CN";
    if (this.isReady) setMapLanguage(this.$map, language);
  },
  //
  setBasePoiClickEnabled(enabled = true) {
    this.basePoiClickEnabled = enabled !== false;
  },
  //
  getFloorInitZoom(floorInfo) {
    return getFloorZoom(getMapConfig(), floorInfo);
  },
  //
  getConfiguredView(floorInfo, center) {
    const setting = getMapConfig();
    return assignDefined(
      {},
      {
        center,
        zoom: getFloorZoom(setting, floorInfo) ?? getNumber(setting?.initZoom),
        pitch: getInitialPitch(setting),
        heading: getInitialHeading(setting),
      },
    );
  },
  //
  applyMapConfig() {
    const setting = getMapConfig();
    const labelStyle = buildLabelStyle(setting);

    if (labelStyle) this.$map?.setLabelStyle?.(labelStyle);
    if (setting?.fillStyle) this.$map?.setFillStyle?.(setting.fillStyle);
    if (setting?.visibilityMode)
      this.$map?.setVisibilityMode?.(setting.visibilityMode);
  },
  //
  async routePlanning(start, end, params) {
    this.clearRoute();
    const routeParams = {
      ...(getMapConfig()?.routeParams || {}),
      ...(params || {}),
    };
    const routes = await this.$route.routePlanning(start, end, routeParams);
    normalizeCrossFloorTipValues(routes);
    this.startCrossFloorTipNormalization();
    return routes;
  },
  //
  async getPlanningModels(start, end, params) {
    const routeParams = {
      ...(getMapConfig()?.routeParams || {}),
      ...(params || {}),
    };
    return this.$route.getPlanningModels(start, end, routeParams);
  },
  //
  addRouteNodeMarkers(routes) {
    if (
      !this.$map ||
      !window.brtmap?.Symbol?.DivMarker ||
      !Array.isArray(routes)
    )
      return;

    const locale =
      (i18n.global.locale?.value || i18n.global.locale) === "en" ? "en" : "zh";
    routes.forEach((route) => {
      const nodes = Array.isArray(route?.nodes) ? route.nodes : [];

      for (let i = 1; i < nodes.length; i++) {
        const curr = nodes[i - 1];
        const next = nodes[i];
        const currTip = CROSS_FLOOR_NODE_TIPS[String(curr?.categoryID)];
        const nextTip = CROSS_FLOOR_NODE_TIPS[String(next?.categoryID)];
        const currFloor = Number(curr?.floor);
        const nextFloor = Number(next?.floor);
        const lng = Number(curr?.lng);
        const lat = Number(curr?.lat);

        if (!currTip || !nextTip || currFloor === nextFloor) continue;
        if (
          !Number.isFinite(currFloor) ||
          !Number.isFinite(nextFloor) ||
          !Number.isFinite(lng) ||
          !Number.isFinite(lat)
        )
          continue;

        const floorInfo =
          this.$map.getFloorInfoByNumber?.(next.floor, route.buildingID) || {};
        const floorName =
          locale === "en"
            ? floorInfo.floorNameEn ||
              floorInfo.floorNameEN ||
              floorInfo.FLOOR_NAME_EN ||
              floorInfo.nameEn ||
              next.floor
            : floorInfo.floorName || next.floor;
        const direction = currFloor > nextFloor ? "down" : "up";
        const contentTemplate = currTip[locale] || "";
        if (!contentTemplate) continue;
        const content = formatCrossFloorTipText(
          contentTemplate.replace("{name}", floorName),
        );
        const marker = new brtmap.Symbol.DivMarker({
          content: `<div class="map-route-node-tip-marker__content"><i class="brt-icon ${direction === "up" ? "brt-zhixiangshang" : "brt-zhixiangxia"}"></i><span>${content}</span></div>`,
          className: "map-route-node-tip-marker",
        })
          .addTo(this.$map)
          .setCoords([lng, lat], curr.floor, route.buildingID);

        this.routeNodeMarkers.push(marker);
      }
    });
  },
  //
  normalizeCrossFloorTips() {
    const root =
      this.$dom?.parentNode ||
      this.$dom ||
      (typeof document !== "undefined" ? document.body : null);
    normalizeCrossFloorTipTexts(root);
  },
  //
  startCrossFloorTipNormalization() {
    const root =
      this.$dom?.parentNode ||
      this.$dom ||
      (typeof document !== "undefined" ? document.body : null);
    if (!root) return;

    this.stopCrossFloorTipNormalization();
    normalizeCrossFloorTipTexts(root);
    this.crossFloorTipObserver = createCrossFloorTipObserver(root);
  },
  //
  stopCrossFloorTipNormalization() {
    this.crossFloorTipObserver?.disconnect?.();
    this.crossFloorTipObserver = null;
  },
  //
  clearRoute() {
    this.$route?.clear?.();
    this.routeNodeMarkers.forEach((marker) => marker.remove?.());
    this.routeNodeMarkers = [];
    this.stopCrossFloorTipNormalization();
  },
  //
  destroy() {
    stopLanguageSync?.();
    stopLanguageSync = undefined;
    cancelMapLabelRefresh(this.$map);
    this.clearRoute();
    this.$route = null;
    this.$map?.destroy?.();
    this.$map = null;
    this.isReady = false;
    this.$dom.parentNode?.removeChild(this.$dom);
    //
    this.$dom = null;
  },
};
