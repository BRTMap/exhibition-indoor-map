// load
import { loadJsCss } from "@/utils/loadJsCss";
// config
import Config from "@/config";
// i18n
import i18n from "@/i18n";
// assets
import EndIcon from "@/assets/end.png";
import EndIconEn from "@/assets/end-en.png";
import { useMapStore } from "@/pinia";
//
import { $brtmap } from "../map";
//
function getNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function getMapConfig() {
  return useMapStore().mapConfig || {};
}

function getNavigationLanguage(locale = i18n.global.locale?.value || i18n.global.locale) {
  return locale === "en" ? "en" : "zh";
}

export const $brtnav = {
  $nav: null,
  $startMarker: null,
  $endMarker: null,
  installTask: null,
  lastHeading: null,
  lastMoveTime: null,
  // install
  async install() {
    if (this.$nav) return this;
    if (this.installTask) return this.installTask;
    // start
    const url = typeof Config.cdns.navigation.sdk === "function" ? Config.cdns.navigation.sdk() : Config.cdns.navigation.sdk;
    this.installTask = loadJsCss(url).then(() => {
      if (Config.cdns?.navigation?.api?.onlineVoiceURL) {
        brtmap.Navigation.Config.onlineVoiceURL = Config.cdns.navigation.api.onlineVoiceURL;
      }
      //
      this.$nav = new brtmap.Navigation({
        language: getNavigationLanguage(),
        advanceDistance: 5,
        earlyDistance: 1,           // 临近终点结束距离
        yawDistance: 5,
        indicateDistance: 3,        // 临近转弯提示距离
        beforeDistance: 50,
        ignoreSegmentDistance: 3,   // 忽略线段距离
        douglasIgnoreDistance: 1,   //
        inertanceSpeed: 2,          // 惯性速度 m/s (自动向路线方向推进的速度)
        inertanceStartNumber: 1,    // 开始导航 定位点走过X米 才开始惯性移动
        outdoorYawDistance: 30,
      }).addTo($brtmap.$map);
      //
      return this;
    }).finally(() => {
      this.installTask = null;
    });

    return this.installTask;
  },

  getEndIcon() {
    const locale = i18n.global.locale?.value || i18n.global.locale;
    return locale === "en" ? EndIconEn : EndIcon;
  },

  setLanguage(locale) {
    if (this.$nav) this.$nav.language = getNavigationLanguage(locale);
  },

  applySimulationConfig(routeMode = "walk") {
    const setting = getMapConfig();
    const speed = getNumber(
      routeMode === "drive"
        ? setting.simulateDriveNavigationSpeed
        : setting.simulateWalkNavigationSpeed
    );

    if (this.$nav && speed !== null && speed > 0) {
      this.$nav.inertanceSpeed = speed;
    }
  },

  ensureEndMarker() {
    if (this.$endMarker || !$brtmap.$map || !window.brtmap?.Symbol?.Marker) return this.$endMarker;

    this.$endMarker = new brtmap.Symbol.Marker({
      url: this.getEndIcon(),
      size: 1,
      offset: [0.5, 0],
      zIndex: 20,
      viewType: "sprite",
      zoomType: "pixel",
    }).addTo($brtmap.$map);

    return this.$endMarker;
  },

  ensureStartMarker() {
    if (this.$startMarker || !$brtmap.$map || !window.brtmap?.Symbol?.DivMarker) return this.$startMarker;

    this.$startMarker = new brtmap.Symbol.DivMarker({
      className: "navigation-start-marker-layer",
      content: '<span class="navigation-start-marker">S</span>',
      clickable: false,
    }).addTo($brtmap.$map);

    return this.$startMarker;
  },

  updateNavPoint(point) {
    if (!point || !$brtmap.$map) return;

    $brtmap.$route?.setProgress?.(point);
    // $brtmap.$map.jumpTo?.({ center: point });
    $brtmap.events.emit("navigation.navPoint", point);
    // now
    const now = Date.now();
    if (now - this.lastMoveTime > 10000) {
      this.lastMoveTime = now;
      $brtmap.$map.easeTo?.({ center: point });
    }
    // const angle = Number(point.angle);
    // if (Number.isFinite(angle) && this.lastHeading !== angle) {
    //   this.lastHeading = angle;
    //   // $brtmap.$map.easeTo?.({ heading: angle });
    // }

    // $brtmap.$map?.render?.();
  },

  showEndMarker(point) {
    if (!point || !$brtmap.$map) return;

    const marker = this.ensureEndMarker();
    const floor = point.floorNumber ?? point.floor;
    const buildingID = point.buildingID;

    marker?.setURL?.(this.getEndIcon());
    if (floor) {
      marker?.setCoords?.(point, floor, buildingID);
    } else {
      marker?.setCoords?.(point);
    }
    marker?.show?.();
    $brtmap.$map?.render?.();
  },

  showStartMarker(point) {
    if (!point || !$brtmap.$map) return;

    const marker = this.ensureStartMarker();
    const floor = point.floorNumber ?? point.floor;
    const buildingID = point.buildingID;
    marker?.setCoords?.(point, floor, buildingID);
    marker?.show?.();
    $brtmap.$map?.render?.();
  },

  hideStartMarker() {
    this.$startMarker?.hide?.();
    $brtmap.$map?.render?.();
  },

  hideEndMarker() {
    this.$endMarker?.hide?.();
    $brtmap.$map?.render?.();
  },

  clear() {
    this.$nav?.close?.();
    this.$nav?.clear?.();
    this.lastHeading = null;
    this.hideStartMarker();
    this.hideEndMarker();
  }
};
