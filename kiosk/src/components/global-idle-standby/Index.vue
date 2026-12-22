<template>
  <teleport to="body">
    <transition name="global-idle-fade" appear>
      <div
        v-if="showCountdown"
        class="global-idle-standby global-idle-standby--countdown"
        @pointerdown.stop
        @touchstart.stop
        @click.stop
      >
        <div class="global-idle-standby__mask"></div>
        <div class="global-idle-standby__panel">
          <div class="global-idle-standby__countdown">
            <span class="global-idle-standby__number">{{ countdown }}</span>
            <span class="global-idle-standby__unit">{{ t('standby.countdownUnit') }}</span>
          </div>
          <div class="global-idle-standby__title">{{ t('standby.enteringTitle') }}</div>
        </div>
      </div>
    </transition>

    <transition name="global-idle-fade" appear>
      <div
        v-if="showStandby"
        class="global-idle-standby global-idle-standby--page"
        @pointerdown.stop
        @touchstart.stop
        @click.stop
      >
        <Swiper
          v-if="resources?.length"
          class="global-idle-standby__swiper"
          :modules="swiperModules"
          :slides-per-view="1"
          :loop="resources.length > 1"
          :speed="600"
          :autoplay="standbyAutoplay"
          :allow-touch-move="resources.length > 1"
          :pagination="standbyPagination"
          @swiper="handleStandbySwiper"
          @real-index-change="syncStandbySlide"
          @transition-end="advanceAfterVideo"
        >
          <SwiperSlide
            v-for="resource in playbackResources"
            :key="resource.id || resource.resourceUrl"
            class="global-idle-standby__slide"
          >
            <video
              v-if="resource.type === 'VIDEO' && resource.mediaUrl"
              :key="resource.mediaUrl"
              class="global-idle-standby__media"
              :src="resource.mediaUrl"
              :poster="resource.imageUrl"
              preload="none"
              muted
              :loop="!standbyAutoplay"
              playsinline
              @ended="handleStandbyVideoEnded"
              @error="handleStandbyVideoError"
            ></video>
            <img
              v-else-if="resource.imageUrl"
              class="global-idle-standby__media"
              :src="resource.imageUrl"
              alt=""
              @error="markStandbyMediaUnavailable"
            />
            <div
              v-else
              class="global-idle-standby__media-status"
              role="status"
            >
              <span>
                <ProjectLoadingLogo v-if="resource.loading" :size="34" />
                {{ t(resource.loading ? 'standby.mediaLoading' : 'standby.mediaUnavailable') }}
              </span>
            </div>
          </SwiperSlide>
        </Swiper>

        <div class="global-idle-standby__pagination"></div>

        <transition name="global-idle-pop">
          <button
            v-if="showStandbyHomeButton"
            class="global-idle-standby__home-button"
            type="button"
            @click.stop="handleEnterHome"
          >
            <span class="global-idle-standby__home-button-ring">
              <span class="global-idle-standby__home-button-core">
                <span class="global-idle-standby__home-button-text">
                  <span>{{ t('standby.enterHomeLine1') }}</span>
                  <span>{{ t('standby.enterHomeLine2') }}</span>
                </span>
              </span>
            </span>
          </button>
        </transition>
      </div>
    </transition>
  </teleport>
</template>

<script setup>
import ProjectLoadingLogo from '@/components/project-loading-logo/Index.vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Autoplay, Pagination } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/vue';
import 'swiper/css';
import 'swiper/css/pagination';
import { useAppStore, useFindcarStore } from '@/pinia';
import Config from '@/config';
import { $brtmap } from '@/brtmap';
import i18n from '@/i18n';

const countdownSeconds = 5;
const resetUserStateEventName = 'brt-screen:reset-user-state';
const userStateSessionKeys = [
  'brt-screen-search-page-cache',
  'brt-screen-brand-page-cache',
  'brt-findcar-search-result',
];
const swiperModules = [Autoplay, Pagination];
const appStore = useAppStore();
const findcarStore = useFindcarStore();
const router = useRouter();
const mode = ref('active');
const countdown = ref(countdownSeconds);
const standbySwiper = ref(null);
const showStandbyHomeButton = ref(false);
const isNavigationActive = ref(false);
const unavailableMedia = ref(new Set());
let idleTimer = null;
let countdownTimer = null;
let homeButtonTimer = null;
let suppressActivityUntil = 0;
let activeVideo = null;

const resources = computed(() => (
  Array.isArray(appStore.standbyResources)
    ? appStore.standbyResources.filter(resource => resource?.resourceUrl)
    : []
));
const playbackResources = computed(() => resources.value.map(resource => {
  const mediaUrl = appStore.getStandbyMediaUrl(resource.resourceUrl);
  const imageUrl = resource.type === 'VIDEO'
    ? appStore.getStandbyMediaUrl(resource.previewImgUrl)
    : mediaUrl;

  return {
    ...resource,
    mediaUrl: unavailableMedia.value.has(mediaUrl) ? undefined : mediaUrl,
    imageUrl: unavailableMedia.value.has(imageUrl) ? undefined : imageUrl,
    loading: !mediaUrl,
  };
}));
const showCountdown = computed(() => mode.value === 'countdown');
const showStandby = computed(() => mode.value === 'standby');
const canEnterStandby = computed(() => (
  Number(appStore.standbyConfig?.windowSwitch) !== 0 && resources.value.length > 0
));
const rotationDelay = computed(() => {
  const value = Number(appStore.standbyConfig?.rotationDuration);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value > 1000 ? value : value * 1000;
});
const standbyAutoplay = computed(() => {
  if (!rotationDelay.value || !resources.value?.length || resources.value.length < 2) return false;

  return {
    delay: rotationDelay.value,
    disableOnInteraction: false,
    pauseOnMouseEnter: false,
  };
});

const standbyPagination = {
  el: '.global-idle-standby__pagination',
  clickable: false,
};

const idleDelay = computed(() => {
  const seconds = Number(Config.idleSeconds);
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 1000 * 60;
});

const activityEvents = [
  'pointerdown',
  'touchstart',
  'click',
  'keydown',
  'wheel'
];

function t(key) {
  return i18n.global.t(key);
}

function clearIdleTimer() {
  if (idleTimer) {
    window.clearTimeout(idleTimer);
    idleTimer = null;
  }
}

function clearCountdownTimer() {
  if (countdownTimer) {
    window.clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function clearHomeButtonTimer() {
  if (homeButtonTimer) {
    window.clearTimeout(homeButtonTimer);
    homeButtonTimer = null;
  }
}

function startHomeButtonTimer() {
  clearHomeButtonTimer();
  homeButtonTimer = window.setTimeout(() => {
    showStandbyHomeButton.value = false;
    homeButtonTimer = null;
  }, 5000);
}

function startIdleTimer() {
  clearIdleTimer();
  if (isNavigationActive.value || !canEnterStandby.value) return;
  idleTimer = window.setTimeout(startCountdown, idleDelay.value);
}

function startCountdown() {
  if (isNavigationActive.value) return;

  if (!canEnterStandby.value) {
    startIdleTimer();
    return;
  }

  clearIdleTimer();
  clearCountdownTimer();
  clearHomeButtonTimer();
  mode.value = 'countdown';
  showStandbyHomeButton.value = false;
  countdown.value = countdownSeconds;
  countdownTimer = window.setInterval(() => {
    countdown.value -= 1;
    if (countdown.value <= 0) {
      enterStandby();
    }
  }, 1000);
}

function enterStandby() {
  clearCountdownTimer();
  clearHomeButtonTimer();
  mode.value = 'standby';
  showStandbyHomeButton.value = false;
}

function syncStandbySlide() {
  nextTick(() => {
    const swiper = standbySwiper.value;
    if (!showStandby.value || !swiper || swiper.destroyed) return;

    const video = swiper.slides[swiper.activeIndex]?.querySelector('video') ?? null;
    if (video !== activeVideo) {
      pauseStandbyVideo();
      activeVideo = video;
      if (video) {
        video.currentTime = 0;
        video.play().catch(error => {
          if (error.name !== 'AbortError') resumeAfterVideoError(video);
        });
      }
    }

    if (video || !standbyAutoplay.value) {
      if (swiper.autoplay.running) swiper.autoplay.stop();
      if (video?.error) resumeAfterVideoError(video);
      return;
    }

    if (!swiper.autoplay.running) swiper.autoplay.start();
  });
}

function pauseStandbyVideo() {
  activeVideo?.pause();
  activeVideo = null;
}

function handleStandbySwiper(swiper) {
  standbySwiper.value = swiper;
  syncStandbySlide();
}

function advanceAfterVideo(swiper) {
  if (!showStandby.value || !standbyAutoplay.value || !activeVideo?.ended || swiper.animating) return;
  if (swiper.slides[swiper.activeIndex]?.contains(activeVideo)) swiper.slideNext();
}

function handleStandbyVideoEnded(event) {
  if (event.currentTarget === activeVideo && standbySwiper.value) {
    advanceAfterVideo(standbySwiper.value);
  }
}

function resumeAfterVideoError(video) {
  const swiper = standbySwiper.value;
  if (!showStandby.value || !standbyAutoplay.value || !swiper || swiper.destroyed) return;
  if (video !== activeVideo || !swiper.slides[swiper.activeIndex]?.contains(video)) return;
  if (!swiper.autoplay.running) swiper.autoplay.start();
}

function handleStandbyVideoError(event) {
  resumeAfterVideoError(event.currentTarget);
  markStandbyMediaUnavailable(event);
}

function markStandbyMediaUnavailable(event) {
  unavailableMedia.value.add(event.currentTarget.getAttribute('src'));
}

function stopActivityEvent(event) {
  event?.preventDefault();
  event?.stopPropagation();
  event?.stopImmediatePropagation();
}

function isHomeButtonEvent(event) {
  const target = event?.target;
  return target instanceof Element && Boolean(target.closest('.global-idle-standby__home-button'));
}

function handleStandbyActivity(event) {
  if (isHomeButtonEvent(event)) return;

  if (event?.type !== 'click') {
    return;
  }

  stopActivityEvent(event);

  if (showStandbyHomeButton.value) {
    handleEnterHome(event);
    return;
  }

  showStandbyHomeButton.value = true;
  startHomeButtonTimer();
}

function closeStandby() {
  mode.value = 'active';
  countdown.value = countdownSeconds;
  showStandbyHomeButton.value = false;
  clearCountdownTimer();
  clearHomeButtonTimer();
  pauseStandbyVideo();
  standbySwiper.value?.autoplay?.stop?.();
}

function removeSessionValue(key) {
  if (typeof window === 'undefined') return;

  try {
    window.sessionStorage.removeItem(key);
  } catch (error) {
    console.warn('[standby reset session]', error);
  }
}

function resetPreviousUserState() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(resetUserStateEventName));
    userStateSessionKeys.forEach(removeSessionValue);
  }

  findcarStore.clearSearchResult?.();
  $brtmap.clearRoute?.();
  $brtmap.events.emit('map.click');
}

async function handleEnterHome(event) {
  stopActivityEvent(event);

  try {
    await router.replace('/map');
  } catch {
    // Ignore duplicate/aborted navigation and still leave standby.
  }

  await nextTick();
  resetPreviousUserState();
  closeStandby();
  startIdleTimer();
}

function handleActivity(event) {
  if (mode.value === 'standby') {
    handleStandbyActivity(event);
    return;
  }

  if (suppressActivityUntil > Date.now()) {
    stopActivityEvent(event);
    startIdleTimer();
    return;
  }

  if (mode.value !== 'active') {
    suppressActivityUntil = Date.now() + 350;
    stopActivityEvent(event);
    closeStandby();
  }

  startIdleTimer();
}

function handleNavigationStarted() {
  isNavigationActive.value = true;
  clearIdleTimer();
  closeStandby();
}

function handleNavigationEnded() {
  isNavigationActive.value = false;
  clearIdleTimer();
  closeStandby();
  startIdleTimer();
}

watch(idleDelay, () => {
  if (mode.value === 'active') {
    startIdleTimer();
  }
});

watch(rotationDelay, syncStandbySlide);
watch(playbackResources, syncStandbySlide, { flush: 'post' });

watch(resources, () => {
  unavailableMedia.value.clear();
  if (showStandby.value) {
    standbySwiper.value?.slideToLoop?.(0, 0);
    syncStandbySlide();
  }
});

watch(canEnterStandby, (enabled) => {
  if (!enabled) {
    clearIdleTimer();
    closeStandby();
    return;
  }

  if (mode.value === 'active') {
    startIdleTimer();
  }
});

onMounted(() => {
  activityEvents.forEach((eventName) => {
    window.addEventListener(eventName, handleActivity, true);
  });
  $brtmap.events.on('navigation.started', handleNavigationStarted);
  $brtmap.events.on('navigation.ended', handleNavigationEnded);
  startIdleTimer();
});

onBeforeUnmount(() => {
  activityEvents.forEach((eventName) => {
    window.removeEventListener(eventName, handleActivity, true);
  });
  $brtmap.events.off?.('navigation.started', handleNavigationStarted);
  $brtmap.events.off?.('navigation.ended', handleNavigationEnded);
  clearIdleTimer();
  clearCountdownTimer();
  clearHomeButtonTimer();
  pauseStandbyVideo();
  standbySwiper.value = null;
});
</script>

<style lang="less" scoped>
.global-idle-standby {
  position: fixed;
  inset: 0;
  z-index: 1000;
  overflow: hidden;
}

.global-idle-fade-enter-active,
.global-idle-fade-leave-active {
  transition: opacity 0.35s ease;
}

.global-idle-fade-enter-from,
.global-idle-fade-leave-to {
  opacity: 0;
}

.global-idle-standby--countdown {
  color: var(--brt-screen-inverse);
}

.global-idle-standby__mask {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.34);
}

.global-idle-standby__panel {
  position: absolute;
  left: 50%;
  top: 725px;
  width: 360px;
  overflow: visible;
  transform: translateX(-50%);
  text-align: center;
  filter: drop-shadow(0 5px 9px rgba(0, 0, 0, 0.18));
}

.global-idle-standby__countdown {
  width: 270px;
  height: 200px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 12px;
  overflow: visible;
  margin: 0 auto;
}

.global-idle-standby__number {
  width: 132px;
  height: 236px;
  flex: 0 0 132px;
  overflow: visible;
  margin-top: -36px;
  padding-top: 36px;
  font-family: "D-DIN-PRO", "DIN Alternate", var(--brt-font-family);
  font-size: 200px;
  font-weight: 800;
  line-height: 1;
  text-align: center;
}

.global-idle-standby__unit {
  min-width: 86px;
  height: 54px;
  flex: 0 0 auto;
  overflow: visible;
  margin: 0 0 36px 0;
  padding: 0 6px;
  color: #fff;
  font-size: 36px;
  font-weight: 700;
  line-height: 54px;
  text-align: left;
  white-space: nowrap;
}

.global-idle-standby__number {
  color: transparent;
  background: linear-gradient(
    180deg,
    var(--brt-screen-theme-light) 0%,
    var(--brt-screen-theme) 100%
  );
  -webkit-background-clip: text;
  background-clip: text;
}

.global-idle-standby__title {
  height: 50px;
  margin-top: 5px;
  color: #fff;
  font-size: 36px;
  font-weight: 700;
  line-height: 50px;
  white-space: nowrap;
}

.global-idle-standby--page {
  background: #000;
}

.global-idle-standby__swiper,
.global-idle-standby__slide {
  width: 100%;
  height: 100%;
}

.global-idle-standby__slide {
  overflow: hidden;
}

.global-idle-standby__media {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.global-idle-standby__media-status {
  display: grid;
  height: 100%;
  place-items: center;
  color: var(--brt-screen-inverse);
  font-size: 36px;
}

.global-idle-standby__pagination {
  position: absolute;
  left: 50%;
  bottom: 42px;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 12px;
  width: auto;
  transform: translateX(-50%);
}

.global-idle-standby__pagination :deep(.swiper-pagination-bullet) {
  width: 22px;
  height: 3px;
  margin: 0;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.55);
  opacity: 1;
}

.global-idle-standby__pagination :deep(.swiper-pagination-bullet-active) {
  width: 42px;
  background: var(--brt-screen-inverse);
}

.global-idle-standby__home-button {
  position: absolute;
  left: 50%;
  top: 52%;
  z-index: 3;
  width: 232px;
  height: 232px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;
  padding: 18px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
  transform: translate(-50%, -50%);
}

.global-idle-standby__home-button::before {
  content: "";
  position: absolute;
  inset: 2px;
  z-index: 0;
  border-radius: 50%;
  background:
    radial-gradient(circle, rgba(var(--brt-screen-theme-rgb), 0.18) 0 42%, rgba(var(--brt-screen-theme-rgb), 0.08) 43% 58%, rgba(var(--brt-screen-theme-rgb), 0) 70%),
    conic-gradient(from 0deg, rgba(var(--brt-screen-theme-rgb), 0), rgba(var(--brt-screen-theme-rgb), 0.34), rgba(var(--brt-screen-theme-rgb), 0));
  filter: blur(1px);
  opacity: 0.86;
  pointer-events: none;
  transform: scale(0.9);
  transform-origin: center;
  animation:
    global-idle-home-button-pulse 1.8s ease-out infinite,
    global-idle-home-button-orbit 3.8s linear infinite;
  will-change: opacity, transform, rotate;
}

.global-idle-standby__home-button::after {
  content: "";
  position: absolute;
  inset: 18px;
  z-index: 0;
  border-radius: 50%;
  background:
    conic-gradient(from 70deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.78), rgba(var(--brt-screen-theme-rgb), 0.72), rgba(255, 255, 255, 0) 34%),
    linear-gradient(135deg, rgba(var(--brt-screen-theme-rgb), 0.58), rgba(var(--brt-screen-theme-rgb), 0.18));
  box-shadow:
    0 16px 34px rgba(58, 36, 16, 0.17),
    0 0 28px rgba(var(--brt-screen-theme-rgb), 0.22);
  pointer-events: none;
  animation: global-idle-home-button-orbit 4.6s linear infinite reverse;
}

.global-idle-pop-enter-active,
.global-idle-pop-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.22s ease;
}

.global-idle-pop-enter-from,
.global-idle-pop-leave-to {
  opacity: 0;
  transform: translate(-50%, -50%) scale(0.94);
}

.global-idle-standby__home-button-ring {
  position: relative;
  z-index: 1;
  width: 190px;
  height: 190px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  overflow: hidden;
  padding: 16px;
  border: 1px solid rgba(255, 255, 255, 0.58);
  border-radius: 50%;
  background:
    linear-gradient(145deg, rgba(255, 255, 255, 0.42), rgba(var(--brt-screen-theme-rgb), 0.34)),
    radial-gradient(circle at 50% 18%, rgba(255, 255, 255, 0.78), rgba(255, 255, 255, 0) 42%);
  box-shadow:
    0 18px 34px rgba(60, 40, 20, 0.2),
    inset 0 0 0 7px rgba(255, 255, 255, 0.16),
    inset 0 -18px 30px rgba(var(--brt-screen-theme-rgb), 0.16);
  animation: global-idle-home-button-float 2.8s ease-in-out infinite;
}

.global-idle-standby__home-button-ring::before {
  content: "";
  position: absolute;
  inset: -48%;
  background: conic-gradient(from 0deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.82), rgba(255, 255, 255, 0) 18%);
  opacity: 0.52;
  animation: global-idle-home-button-orbit 2.6s linear infinite;
}

.global-idle-standby__home-button-ring::after {
  content: "";
  position: absolute;
  inset: 12px;
  border: 1px solid rgba(var(--brt-screen-theme-rgb), 0.22);
  border-radius: 50%;
  box-shadow:
    inset 0 0 18px rgba(255, 255, 255, 0.48),
    0 0 18px rgba(var(--brt-screen-theme-rgb), 0.18);
  pointer-events: none;
}

.global-idle-standby__home-button-core {
  position: relative;
  z-index: 1;
  width: 154px;
  height: 154px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  padding: 14px;
  border: 1px solid rgba(var(--brt-screen-theme-rgb), 0.16);
  border-radius: 50%;
  background:
    radial-gradient(circle at 50% 14%, rgba(255, 255, 255, 0.98), rgba(255, 255, 255, 0.92) 55%, rgba(255, 250, 244, 0.86)),
    var(--brt-screen-inverse);
  box-shadow:
    0 9px 22px rgba(50, 32, 16, 0.15),
    inset 0 1px 0 rgba(255, 255, 255, 0.86),
    inset 0 -10px 22px rgba(var(--brt-screen-theme-rgb), 0.08);
}

.global-idle-standby__home-button-text {
  width: 100%;
  height: 96px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  color: var(--brt-screen-theme);
  font-size: 31px;
  font-weight: 700;
  line-height: 1.12;
  text-align: center;
  text-shadow: 0 4px 14px rgba(var(--brt-screen-theme-rgb), 0.22);
  word-break: break-word;
  animation: global-idle-home-button-text-glow 2.4s ease-in-out infinite;
}

@keyframes global-idle-home-button-pulse {
  0% {
    opacity: 0.76;
    transform: scale(0.9);
  }

  58% {
    opacity: 0.2;
    transform: scale(1.13);
  }

  100% {
    opacity: 0;
    transform: scale(1.18);
  }
}

@keyframes global-idle-home-button-orbit {
  from {
    rotate: 0deg;
  }

  to {
    rotate: 360deg;
  }
}

@keyframes global-idle-home-button-float {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }

  50% {
    transform: translateY(-4px) scale(1.015);
  }
}

@keyframes global-idle-home-button-text-glow {
  0%,
  100% {
    filter: drop-shadow(0 0 0 rgba(var(--brt-screen-theme-rgb), 0));
  }

  50% {
    filter: drop-shadow(0 0 8px rgba(var(--brt-screen-theme-rgb), 0.36));
  }
}
</style>
