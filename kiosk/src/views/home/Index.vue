<template>
  <div class="home-container">
    <main class="home-body">
      <section class="home-intro">
        <img
          class="home-logo"
          v-if="homeLogo"
          :src="homeLogo"
          alt=""
        >

        <div class="home-title">
          <span v-for="(line, idx) in [appStore.project?.building?.name, appStore.project?.nameEn]"
            :key="idx" :class="{ 'home-title__english': idx === 1 }">{{ line }}</span>
        </div>
      </section>

      <div class="home-languages">
        <button
          type="button"
          :class="{ active: currentLocale === 'en' }"
          @click="setLocale('en')"
        >
          EN
        </button>
        <button
          type="button"
          :class="{ active: currentLocale === 'zh' }"
          @click="setLocale('zh')"
        >
          中
        </button>
      </div>

      <img
        class="home-background"
        v-if="site.homeBackground"
        :src="site.homeBackground"
        alt=""
      >

      <ul class="home-options">
        <li
          v-for="item in homeEntries"
          :key="item.key"
        >
          <button
            type="button"
            @click="openEntry(item)"
          >
            <img
              v-if="item.icon"
              :src="item.icon"
              alt=""
            >
            <span>
              <span>{{ item.primaryLabel }}</span>
              <span v-if="item.secondaryLabel">{{ item.secondaryLabel }}</span>
            </span>
          </button>
        </li>
      </ul>
    </main>

    <footer class="home-footer">
      <div class="home-qrcode">
        <div v-if="mobileQrcode" class="home-qrcode__box">
          <img
            :src="mobileQrcode"
            :alt="currentLocale === 'en' ? 'Mobile QR code' : '手机端二维码'"
          >
        </div>
        <span v-if="mobileQrcode && mobileQrcodeTitle">{{ mobileQrcodeTitle }}</span>
      </div>
      <div class="home-footer__right">
        <div class="home-clock">
          <strong>{{ currentTime }}</strong>
          <span>
            <span>{{ currentWeekday }}</span>
            <span>{{ currentDate }}</span>
          </span>
        </div>
        <div class="home-support">
          智石科技提供技术支持 Provided By BrightBeacon
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import site from '@/site';
import mapIcon from '@/assets/guangjiaohui/home-map.png';
import foodIcon from '@/assets/guangjiaohui/home-food.png';
import serviceIcon from '@/assets/guangjiaohui/home-service.png';
import i18n, { setLocale } from '@/i18n';
import { useAppStore } from '@/pinia';

const appStore = useAppStore();
const router = useRouter();
const now = ref(new Date());
let clockTimer = null;

const currentLocale = computed(() => i18n.global.locale?.value || i18n.global.locale);
const homeLogo = computed(() => appStore.system?.systemLogo || site.homeLogo);
const mobileQrcode = computed(() => appStore.system?.mobileQrcode?.trim());
const mobileQrcodeTitle = computed(() => currentLocale.value === 'en'
  ? appStore.system?.mobileQrcodeTitleEn
  : appStore.system?.mobileQrcodeTitle);
const currentTime = computed(() => formatTime(now.value));
const currentDate = computed(() => formatDate(now.value));
const currentWeekday = computed(() => {
  const weekdays = currentLocale.value === 'en'
    ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    : ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return weekdays[now.value.getDay()];
});
const homeEntries = [
  { key: 'map', icon: mapIcon, primaryLabel: '地图', secondaryLabel: 'Map' },
  { key: 'food', icon: foodIcon, primaryLabel: '餐饮', secondaryLabel: 'Food & Beverages' },
  { key: 'service', icon: serviceIcon, primaryLabel: '服务', secondaryLabel: 'Service' },
];

function pad(value) {
  return String(value).padStart(2, '0');
}

function formatTime(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function formatDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function openEntry(item) {
  if (item.key === 'map') return router.push('/map');
  return router.push({ path: '/search', query: { keyword: item.primaryLabel } });
}

function scheduleClockTick() {
  now.value = new Date();
  const delay = 1000 - (Date.now() % 1000);
  clockTimer = globalThis.setTimeout(scheduleClockTick, delay || 1000);
}

onMounted(scheduleClockTick);

onBeforeUnmount(() => {
  if (clockTimer) globalThis.clearTimeout(clockTimer);
});
</script>

<style lang="less" scoped>
.home-container {
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #333333;
  background: #f4f5f9;
}

.home-body {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
}

.home-background {
  position: absolute;
  inset: 0;
  z-index: 0;
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.home-intro {
  position: relative;
  z-index: 2;
  width: 40vw;
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 30px 40px;
  color: #ffffff;
  background: rgba(46, 71, 155, 0.74);
}

.home-logo {
  max-width: 100%;
  height: 96px;
  align-self: flex-start;
  object-fit: contain;
}

.home-title {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 12px;
  font-size: 62px;
  font-weight: 600;
  line-height: 1.14;
}

.home-title__english {
  margin-top: 45px;
}

.home-languages {
  position: absolute;
  top: 50px;
  right: 40px;
  z-index: 3;
  display: flex;
  gap: 12px;
}

.home-languages button {
  width: 60px;
  height: 60px;
  border: 0;
  border-radius: 16px;
  color: #666666;
  background: #ffffff;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12);
  font: inherit;
  font-size: 28px;
  cursor: pointer;
}

.home-languages button.active {
  color: #ffffff;
  background: #2e479b;
}

.home-options,
.home-options-state {
  position: absolute;
  right: 40px;
  bottom: -65px;
  z-index: 4;
  width: 60vw;
  height: 130px;
  border-radius: 22px;
  background: #ffffff;
  box-shadow: 0 0 30px rgba(0, 0, 0, 0.06);
}

.home-options {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.home-options li {
  position: relative;
  flex: 1 0 auto;
  display: flex;
  align-items: center;
}

.home-options li:not(:last-child)::after {
  position: absolute;
  top: 50%;
  right: 0;
  width: 1px;
  height: 60px;
  background: #cccccc;
  content: "";
  transform: translateY(-50%);
}

.home-options button {
  width: 100%;
  height: 130px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0;
  border: 0;
  color: #333333;
  background: transparent;
  font: inherit;
  font-size: 26px;
  font-weight: 550;
  text-align: left;
  cursor: pointer;
}

.home-options button:active {
  opacity: 0.8;
}

.home-options button > img {
  width: 64px;
  height: 64px;
  flex: 0 0 auto;
  object-fit: contain;
}

.home-options button > span {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.home-options button > span > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.home-options button > span > span + span {
  font-size: inherit;
  font-weight: inherit;
}

.home-options-state {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666666;
  font-size: 26px;
}

.home-footer {
  width: 100%;
  height: 246px;
  flex: 0 0 246px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding-inline: 70px;
  background: #f4f5f9;
}

.home-qrcode {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  margin-right: auto;
  color: #333333;
  font-size: 20px;
  font-weight: 550;
}

.home-qrcode__box {
  width: 100px;
  height: 100px;
  padding: 10px;
  overflow: hidden;
  border: 2px solid #2e479b;
  border-radius: 14px;
  background: #ffffff;
}

.home-qrcode__box img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.home-footer__right {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding-top: 50px;
}

.home-clock {
  display: flex;
  align-items: center;
  color: #333333;
  font-size: 24px;
  font-weight: 500;
}

.home-clock strong {
  margin-right: 40px;
  font-family: "D-DIN-PRO", "DIN Alternate", var(--brt-font-family);
  font-size: 60px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.home-clock > span {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.home-support {
  margin-top: 24px;
  color: #5d5d5d;
  font-size: 20px;
  font-weight: 400;
}
</style>
