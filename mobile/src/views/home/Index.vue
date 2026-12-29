<template>
  <main class="home-page" :style="site.venue ? { backgroundImage: 'url(' + site.venue + ')' } : undefined">
    <header class="home-header">
      <div class="language-switch" role="group" :aria-label="t(copy.language)">
        <button type="button" lang="en" :aria-pressed="locale === 'en'" @click="setLanguage('en')">EN</button>
        <button type="button" lang="zh" :aria-pressed="locale === 'zh'" @click="setLanguage('zh')">中</button>
      </div>
    </header>

    <section class="home-panel" :aria-label="t(copy.services)">
      <HomeSearch
        :placeholder="t(copy.search)"
        :locale="locale"
        @search="openSearch()"
        @voice-result="openSearch"
      />
      <ul class="menu-grid">
        <li v-for="item in menu" :key="item.key">
          <button type="button" @click="item.open">
            <span class="menu-icon"><img :src="item.icon" alt="" /></span>
            <span>{{ t(item.label) }}</span>
          </button>
        </li>
      </ul>
    </section>

    <dialog ref="emergencyDialog" class="emergency-dialog" aria-labelledby="home-emergency-title" @click.self="closeEmergency">
      <section class="emergency-content">
        <header>
          <h2 id="home-emergency-title">{{ t(copy.emergencyTitle) }}</h2>
          <form method="dialog">
            <button type="submit" :aria-label="t(copy.close)" autofocus>×</button>
          </form>
        </header>
        <div v-if="emergencyStatus === 'error'" class="page-error-layer">
          <div class="page-error" role="alert">{{ t(copy.error) }}</div>
        </div>
        <p v-else-if="emergencyStatus" role="status">{{ t(copy[emergencyStatus]) }}</p>
        <ul v-else>
          <li v-for="point in escapePoints" :key="`${point.BUILDING_ID}:${point.POI_ID}`">
            <button type="button" @click="openEscapePoint(point)">
              <span>{{ (locale === "en" && point.NAME_EN) || point.NAME || point.NAME_EN || t(copy.emergencyTitle) }}</span>
              <small v-if="point.FLOOR_NAME">{{ point.FLOOR_NAME }}</small>
            </button>
          </li>
        </ul>
      </section>
    </dialog>
  </main>
</template>

<script setup>
import site from '@/site';
import { computed, onDeactivated, ref } from "vue";
import { useRouter } from "vue-router";
import { getHomeEscapePoints } from "@/api";
import i18n from "@/i18n";
import { useAppStore } from "@/pinia";
import HomeSearch from "./components/HomeSearch.vue";
import mapIcon from "./assets/map.png";
import foodIcon from "./assets/food.png";
import parkingIcon from "./assets/find-parking.png";
import emergencyIcon from "./assets/emergency.png";

const copy = {
  language: { zh: "切换语言", en: "Language" },
  services: { zh: "展馆服务", en: "Venue services" },
  search: { zh: "查找展位、展厅、公共设施", en: "Find booths, halls and facilities" },
  emergencyTitle: { zh: "应急疏散点", en: "Emergency exits" },
  close: { zh: "关闭", en: "Close" },
  empty: { zh: "当前展馆暂无已配置的疏散点", en: "No emergency exits have been configured for this venue." },
  loading: { zh: "正在加载应急疏散点…", en: "Loading emergency exits…" },
  error: { zh: "暂时无法加载应急疏散点，请稍后重试。", en: "Could not load emergency exits. Please try again later." },
};

const router = useRouter();
const appStore = useAppStore();
const t = i18n.global.t;
const locale = computed(() => i18n.global.locale);
const emergencyDialog = ref(null);
const escapePoints = ref([]);
const emergencyStatus = ref("loading");
let emergencyRequest = 0;

function setLanguage(language) {
  i18n.global.locale = language;
}

function openSearch(text = "") {
  const query = { searchVisible: "1", pageSource: "home", t: Date.now() };
  const term = typeof text === "string" ? text.trim() : "";
  if (term) {
    // The existing map search decodes its incoming searchText once.
    query.searchText = encodeURIComponent(term);
    query.searchType = "1";
  }
  return router.push({ path: "/map", query });
}

const foodLabel = { zh: "餐饮", en: "Food & Beverages" };
const menu = computed(() => [
  { key: "map", label: { zh: "地图", en: "Map" }, icon: mapIcon, open: () => router.push("/map") },
  { key: "food", label: foodLabel, icon: foodIcon, open: () => openSearch(t(foodLabel)) },
  { key: "parking", label: { zh: "找车位", en: "Find Parking" }, icon: parkingIcon, open: () => router.push("/empty-parking-nav") },
  { key: "emergency", label: { zh: "应急", en: "Emergency" }, icon: emergencyIcon, open: openEmergency },
].filter(item => item.key !== 'parking' ||
  appStore.project?.functions?.some(fn => fn.code === 'find-car')));

async function openEmergency() {
  if (emergencyDialog.value.open) return;
  emergencyDialog.value.showModal();
  emergencyStatus.value = "loading";
  const request = ++emergencyRequest;
  const buildingId = appStore.project?.building?.id || appStore.product?.buildingId;

  if (!appStore.projectId || !buildingId) {
    emergencyStatus.value = "";
    emergencyDialog.value?.close();
    return;
  }

  try {
    const response = await getHomeEscapePoints(appStore.projectId, buildingId);
    if (request !== emergencyRequest) return;
    if (response?.code !== 0) throw new Error("Emergency exit request failed");
    escapePoints.value = (response.result ?? []).filter((point) => point?.POI_ID);
    emergencyStatus.value = "";
    if (!escapePoints.value.length) emergencyStatus.value = "empty";
  } catch {
    if (request === emergencyRequest) emergencyStatus.value = "error";
  }
}

function closeEmergency() {
  emergencyDialog.value?.close();
}

function openEscapePoint(point) {
  closeEmergency();
  const buildingId = point.BUILDING_ID || appStore.project?.building?.id || appStore.product?.buildingId;
  return router.push({
    path: "/map",
    query: { poiId: point.POI_ID, buildingId, t: Date.now() },
  });
}

onDeactivated(closeEmergency);
</script>

<style scoped lang="less">
.home-page {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 30px;
  width: 100%;
  height: 100%;
  padding: max(20px, env(safe-area-inset-top)) 12px max(30px, env(safe-area-inset-bottom));
  overflow-y: auto;
  color: #333;
  background: #687a73 none center / cover no-repeat;

  button {
    border: 0;
    color: inherit;
    font: inherit;
    background: transparent;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }

  button:focus-visible {
    outline: 2px solid #784c32;
    outline-offset: 2px;
  }
}

.home-header {
  display: flex;
  flex: none;
  align-items: flex-start;
  justify-content: flex-end;
  margin: 0 8px;
}

.language-switch {
  display: flex;
  border-radius: 8px;
  color: #555;
  background: rgba(255, 255, 255, 0.65);

  button {
    min-width: 31px;
    padding: 0 8px;
    border-radius: inherit;
    line-height: 34px;
    font-size: 14px;

    &[aria-pressed="true"] {
      background: #fff;
      color: #a66c42;
    }
  }
}

.home-panel {
  position: relative;
  flex: none;
  width: 100%;
  max-width: 4.5rem;
  margin-inline: auto;
  padding: 25px 13px 26px;

  &::before {
    position: absolute;
    inset: 0;
    border-radius: 16px;
    background: rgba(249, 247, 243, 0.8);
    backdrop-filter: blur(5px);
    content: "";
  }
}

.menu-grid {
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(23%, 1fr));
  gap: 19px 0;
  margin: 21px -3px 0;

  button {
    display: flex;
    align-items: center;
    flex-direction: column;
    gap: 8px;
    width: 100%;
    min-height: 77px;
    padding-inline: 3px;
    font-size: 15px;
    line-height: 19px;
    text-align: center;
    overflow-wrap: anywhere;
  }
}

.menu-icon {
  display: grid;
  place-items: center;
  width: 50px;
  height: 50px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.32);

  img {
    display: block;
    width: 26px;
    height: 26px;
    object-fit: contain;
  }
}

.emergency-dialog {
  position: fixed;
  inset: 0;
  width: min(88vw, 3.6rem);
  max-height: 75vh;
  margin: auto;
  padding: 0;
  border: 0;
  border-radius: 16px;
  color: inherit;
  background: #faf8f4;

  &::backdrop {
    background: rgba(0, 0, 0, 0.43);
  }
}

.emergency-content {
  padding: 16px;

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
  }

  h2 {
    font-size: 17px;
  }

  header button {
    width: 36px;
    height: 36px;
    font-size: 25px;
  }

  p {
    padding-block: 8px 12px;
    line-height: 1.5;
  }

  li button {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    padding: 12px 0;
    border-top: 1px solid #dedbd5;
    text-align: left;
  }

  small {
    color: #666;
  }
}
</style>
