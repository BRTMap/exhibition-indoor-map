<template>
  <div
    class="app-shell"
    :style="appShellStyle"
  >
    <router-view v-if="ready" v-slot="{ Component, route: viewRoute }">
      <keep-alive>
        <component
          :is="Component"
          :key="viewRoute.path"
        />
      </keep-alive>
    </router-view>
    <Footer v-if="ready && showFooter" />
    <GlobalIdleStandby v-if="ready && !isExceptionRoute" />
    <GlobalFeedback />
  </div>
  <ProjectConsultation />
</template>

<script setup>
import ProjectConsultation from '@/components/project-consultation/Index.vue';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useAppStore, useLoadingStore } from '@/pinia';
import Footer from '@/components/footer/Index.vue';
import GlobalFeedback from '@/components/global-feedback/Index.vue';
import GlobalIdleStandby from '@/components/global-idle-standby/Index.vue';
import { $brtmap } from '@/brtmap';

const appStore = useAppStore();
const loadingStore = useLoadingStore();
const { ready } = storeToRefs(loadingStore);
const route = useRoute();
const isMapNavigating = ref(false);
const pressableSelector = 'button, [role="button"], a[href]';
let activeClickEffect = null;

const footerRoutes = ['/map', '/brand', '/search', '/poi-detail'];

const isExceptionRoute = computed(() => route.path === '/exception');
const appShellStyle = computed(() => {
  const backgroundImg = appStore.traverConfig?.backgroundImg;
  if (!backgroundImg) return {};

  return {
    '--brt-screen-global-background-image': `url("${String(backgroundImg).replace(/"/g, '%22')}")`,
  };
});
const showFooter = computed(() => {
  return footerRoutes.includes(route.path)
    && !(route.path === '/map' && isMapNavigating.value);
});

function handleNavigationStarted() {
  isMapNavigating.value = true;
}

function handleNavigationEnded() {
  isMapNavigating.value = false;
}

function isPressableDisabled(element) {
  return Boolean(
    element.disabled
    || element.getAttribute('aria-disabled') === 'true'
    || element.classList.contains('disabled')
  );
}

function createClickEffect(event) {
  if (activeClickEffect) activeClickEffect.remove();

  const effect = document.createElement('span');

  effect.className = 'brt-screen-click-effect';
  effect.setAttribute('aria-hidden', 'true');
  effect.style.left = `${event.clientX || 0}px`;
  effect.style.top = `${event.clientY || 0}px`;
  document.body.appendChild(effect);
  activeClickEffect = effect;

  window.setTimeout(() => {
    effect.remove();
    if (activeClickEffect === effect) activeClickEffect = null;
  }, 460);
}

function handleGlobalPointerDown(event) {
  if (event.button !== undefined && event.button !== 0) return;

  const target = event.target?.closest?.(pressableSelector);
  if (target instanceof HTMLElement && isPressableDisabled(target)) return;

  createClickEffect(event);
}

$brtmap.events.on('navigation.started', handleNavigationStarted);
$brtmap.events.on('navigation.ended', handleNavigationEnded);

watch(
  () => route.path,
  (path) => {
    if (path !== '/map') isMapNavigating.value = false;
  },
);

onMounted(() => {
  window.addEventListener('pointerdown', handleGlobalPointerDown, true);
});

onBeforeUnmount(() => {
  $brtmap.events.off?.('navigation.started', handleNavigationStarted);
  $brtmap.events.off?.('navigation.ended', handleNavigationEnded);
  window.removeEventListener('pointerdown', handleGlobalPointerDown, true);
  activeClickEffect?.remove();
  activeClickEffect = null;
});
</script>

<style lang="less">
#app {
  height: 100%;
  overflow: hidden;
  position: relative;
}

.app-shell {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: var(--brt-screen-page-bg);
  background-image: var(--brt-screen-global-background-image);
  background-position: center;
  background-size: cover;
  background-repeat: no-repeat;
}

.brt-screen-click-effect {
  position: fixed;
  z-index: 2147483647;
  display: block;
  width: 76px;
  height: 76px;
  box-sizing: border-box;
  border: 2px solid rgba(185, 129, 73, 0.56);
  border-radius: 50%;
  background:
    radial-gradient(circle, rgba(185, 129, 73, 0.34) 0%, rgba(185, 129, 73, 0.18) 46%, rgba(185, 129, 73, 0) 72%);
  box-shadow:
    0 0 0 6px rgba(185, 129, 73, 0.1),
    0 0 18px rgba(185, 129, 73, 0.32);
  opacity: 0;
  pointer-events: none;
  transform: translate(-50%, -50%) scale(0.72);
  animation: brt-screen-click-wave 0.2s cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes brt-screen-click-wave {
  0% {
    opacity: 0.92;
    transform: translate(-50%, -50%) scale(0.72);
  }

  58% {
    opacity: 0.72;
    transform: translate(-50%, -50%) scale(0.94);
  }

  100% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(1);
  }
}
</style>
