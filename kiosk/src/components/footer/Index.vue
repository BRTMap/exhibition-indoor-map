<template>
  <footer class="app-footer">
    <span class="footer-logo" aria-hidden="true">
      <img v-if="site.footerLogo" :src="site.footerLogo" alt="">
    </span>

    <button
      class="footer-search"
      type="button"
      @click="openSearch"
    >
      <i class="brt-icon brt-sousuo1" aria-hidden="true" />
      <span class="footer-search__divider" aria-hidden="true" />
      <span class="footer-search__placeholder">{{ searchPlaceholder }}</span>
    </button>

    <div class="footer-clock">
      <strong>{{ currentTime }}</strong>
      <span class="footer-clock__date">
        <span>{{ currentWeekday }}</span>
        <span>{{ currentDate }}</span>
      </span>
    </div>

    <button
      class="footer-back"
      type="button"
      :aria-label="currentLocale === 'en' ? 'Back' : '返回'"
      @click="goBack"
    >
      <i class="brt-icon brt-fanhui" aria-hidden="true" />
    </button>
  </footer>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import site from '@/site';
import { $brtmap } from '@/brtmap';
import i18n from '@/i18n';

const router = useRouter();
const route = useRoute();
const now = ref(new Date());
let clockTimer = null;

const currentLocale = computed(() => i18n.global.locale?.value || i18n.global.locale);
const searchPlaceholder = computed(() => (
  currentLocale.value === 'en'
    ? 'Locate Exhibition Zones, Halls and Services'
    : '查找展位、展厅、公共设施'
));
const currentTime = computed(() => formatTime(now.value));
const currentDate = computed(() => formatDate(now.value));
const currentWeekday = computed(() => {
  const weekdays = currentLocale.value === 'en'
    ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    : ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return weekdays[now.value.getDay()];
});

function pad(value) {
  return String(value).padStart(2, '0');
}

function formatTime(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function formatDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function openSearch() {
  router.push('/search');
}

function goBack() {
  if (route.path === '/map' && $brtmap.isRoutePlanning) {
    $brtmap.events.emit('map.back');
    return;
  }

  if (window.history.state?.back) {
    router.back();
    return;
  }
  router.push('/home');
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
.app-footer {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  height: var(--brt-screen-footer-height);
  display: flex;
  align-items: center;
  padding: 12px 32px;
  color: #ffffff;
  background: #1890ff;
}

.footer-logo {
  width: 90px;
  height: 94px;
  position: relative;
  flex: 0 0 auto;
  display: block;
  overflow: hidden;
}

.footer-logo img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: contain;
}

.footer-search {
  width: 500px;
  height: 62px;
  min-width: 0;
  display: flex;
  align-items: center;
  margin-left: 47px;
  padding: 0 18px;
  overflow: hidden;
  border: 0;
  border-radius: 14px;
  color: #ffffff;
  background: rgba(255, 255, 255, 0.24);
  font: inherit;
  cursor: pointer;
}

.footer-search .brt-icon {
  flex: 0 0 auto;
  font-size: 31px;
}

.footer-search__divider {
  width: 1px;
  height: 34px;
  flex: 0 0 auto;
  margin: 0 16px;
  background: rgba(255, 255, 255, 0.9);
}

.footer-search__placeholder {
  min-width: 0;
  overflow: hidden;
  font-size: 28px;
  font-weight: 400;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.footer-clock {
  display: flex;
  align-items: center;
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}

.footer-clock strong {
  margin-right: 22px;
  font-family: "D-DIN-PRO", "DIN Alternate", var(--brt-font-family);
  font-size: 48px;
  font-weight: 800;
  line-height: 1;
}

.footer-clock__date {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 19px;
  font-weight: 600;
  line-height: 1.1;
}

.footer-back {
  width: 84px;
  height: 84px;
  flex: 0 0 84px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-left: 34px;
  padding: 0;
  border: 0;
  border-radius: 18px;
  color: #1890ff;
  background: #ffffff;
  cursor: pointer;
}

.footer-back .brt-icon {
  font-size: 46px;
}

.footer-search:active,
.footer-back:active {
  opacity: 0.82;
}
</style>
