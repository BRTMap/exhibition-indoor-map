<template>
  <div class="global-exception-page">
    <main class="global-exception-main">
      <img
        class="global-exception-visual"
        :src="exceptionImage"
        alt=""
      />

      <h1 class="global-exception-title">{{ content.title }}</h1>
      <p class="global-exception-desc">{{ content.desc }}</p>

      <button
        type="button"
        class="global-exception-refresh"
        @click="handleRefresh"
      >
        <i class="brt-icon brt-refresh global-exception-refresh__icon" aria-hidden="true"></i>
        <span>{{ content.refresh }}</span>
      </button>
    </main>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import i18n from '@/i18n';
import { useAppStore } from '@/pinia';
import exceptionImage from '@/assets/guide-screen/network-error-transparent.png';

const appStore = useAppStore();

const content = computed(() => {
  const type = appStore.globalException?.type;

  if (type === 'project-closed' || type === 'product-closed') {
    return {
      title: i18n.global.t('exception.closed.title'),
      desc: i18n.global.t('exception.closed.desc'),
      refresh: i18n.global.t('exception.refresh'),
    };
  }

  return {
    title: i18n.global.t('exception.expired.title'),
    desc: i18n.global.t('exception.expired.desc'),
    refresh: i18n.global.t('exception.refresh'),
  };
});

function handleRefresh() {
  window.location.reload();
}
</script>

<style lang="less" scoped>
.global-exception-page {
  position: relative;
  width: 100vw;
  height: 100vh;
  min-width: var(--brt-screen-width);
  min-height: var(--brt-screen-height);
  overflow: hidden;
  color: var(--brt-screen-text);
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.96), rgba(247, 247, 248, 0.96)),
    var(--brt-screen-page-bg);
}

.global-exception-page::before,
.global-exception-page::after {
  position: absolute;
  inset: 0;
  pointer-events: none;
  content: "";
}

.global-exception-page::before {
  background:
    linear-gradient(135deg, transparent 0 18%, rgba(236, 236, 238, 0.52) 18% 21%, transparent 21% 100%) 0 0 / 610px 610px,
    linear-gradient(45deg, transparent 0 34%, rgba(236, 236, 238, 0.42) 34% 37%, transparent 37% 100%) 0 0 / 620px 620px;
  opacity: 0.72;
}

.global-exception-page::after {
  background:
    radial-gradient(circle at 2% 6%, rgba(255, 255, 255, 0.92) 0 46px, transparent 47px),
    radial-gradient(circle at 31% 26%, rgba(255, 255, 255, 0.82) 0 36px, transparent 37px),
    radial-gradient(circle at 54% 88%, rgba(255, 255, 255, 0.78) 0 24px, transparent 25px),
    radial-gradient(circle at 94% 66%, rgba(255, 255, 255, 0.82) 0 42px, transparent 43px);
  opacity: 0.84;
}

.global-exception-main {
  position: relative;
  z-index: 1;
  width: calc(100% - 72px);
  height: calc(100% - 80px);
  margin: 40px 36px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.global-exception-visual {
  width: 530px;
  height: 378px;
  margin-top: 126px;
  object-fit: contain;
  opacity: 0.78;
}

.global-exception-title {
  width: 100%;
  margin: 72px 0 0;
  color: var(--brt-screen-text);
  font-size: 34px;
  font-weight: 500;
  line-height: 50px;
  text-align: center;
  letter-spacing: 0;
}

.global-exception-desc {
  width: 100%;
  margin: 16px 0 0;
  color: var(--brt-screen-text);
  font-size: 18px;
  font-weight: 400;
  line-height: 28px;
  text-align: center;
  letter-spacing: 0;
}

.global-exception-refresh {
  width: 217px;
  height: 80px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-top: 112px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  color: var(--brt-screen-inverse);
  background: var(--brt-screen-gradient-button);
  box-shadow: 0 8px 18px rgba(185, 129, 73, 0.28);
  font: inherit;
  font-size: 28px;
  font-weight: 400;
  line-height: 1;
  cursor: pointer;
}

.global-exception-refresh:active {
  transform: scale(0.98);
}

.global-exception-refresh__icon {
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 34px;
  line-height: 1;
}
</style>
