<template>
  <div class="not-found-page">
    <main class="not-found-main">
      <section class="not-found-panel">
        <div class="not-found-badge" aria-hidden="true">
          !
        </div>

        <p class="not-found-code">404</p>
        <h1 class="not-found-title">{{ titleText }}</h1>
        <p class="not-found-desc">{{ descText }}</p>

        <div class="not-found-actions">
          <button type="button" class="not-found-action not-found-action--primary" @click="goBack">
            {{ backText }}
          </button>
          <button v-if="defaultTarget" type="button" class="not-found-action not-found-action--ghost"
            @click="goDefaultTarget">
            {{ entryText }}
          </button>
        </div>
      </section>

      <section class="not-found-visual" aria-hidden="true">
        <div class="not-found-map">
          <span class="not-found-map__route not-found-map__route--main" />
          <span class="not-found-map__route not-found-map__route--sub" />
          <span class="not-found-map__node not-found-map__node--start" />
          <span class="not-found-map__node not-found-map__node--end" />
          <span class="not-found-map__pin">
            <span />
          </span>
          <span class="not-found-map__floor not-found-map__floor--one">F1</span>
          <span class="not-found-map__floor not-found-map__floor--two">F2</span>
          <span class="not-found-map__floor not-found-map__floor--three">B1</span>
        </div>
        <div class="not-found-visual__shadow" />
      </section>
    </main>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import i18n from '@/i18n';
import { useFooterStore } from '@/pinia';
import { getDefaultHomepageTarget } from '@/utils/homepageIconNavigation';

const router = useRouter();
const footerStore = useFooterStore();

const isEnglish = computed(() => {
  const locale = i18n.global.locale?.value || i18n.global.locale;
  return locale === 'en';
});
const defaultTarget = computed(() => getDefaultHomepageTarget(footerStore.homepageIcons));
const titleText = computed(() => i18n.global.t('404.title'));
const descText = computed(() => (
  isEnglish.value
    ? 'The page may have been removed, renamed, or is temporarily unavailable.'
    : '页面可能已被移除、地址有误，或当前设备暂不可访问。'
));
const backText = computed(() => (isEnglish.value ? 'Back' : '返回上一页'));
const entryText = computed(() => (isEnglish.value ? 'Enter Guide' : '进入导览'));

function goBack() {
  if (window.history.length > 1) {
    router.back();
    return;
  }

  goDefaultTarget();
}

function goDefaultTarget() {
  if (!defaultTarget.value) return;

  router.push({
    path: defaultTarget.value.path,
    query: defaultTarget.value.query,
  });
}
</script>

<style lang="less" scoped>
.not-found-page {
  position: relative;
  width: 100vw;
  height: 100vh;
  min-width: var(--brt-screen-width);
  min-height: var(--brt-screen-height);
  overflow: hidden;
  color: var(--brt-screen-text);
  // background:
  //   linear-gradient(90deg, rgba(255, 255, 255, 0.96) 0%, rgba(255, 255, 255, 0.88) 42%, rgba(255, 255, 255, 0.44) 100%),
  //   radial-gradient(circle at 78% 42%, rgba(185, 129, 73, 0.18) 0, rgba(185, 129, 73, 0) 34%);
}

.not-found-main {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 96px;
  padding: 116px 162px 220px;
}

.not-found-panel {
  position: relative;
  width: 720px;
  min-height: 568px;
  display: flex;
  flex: 0 0 720px;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  padding: 62px 72px;
  border: 1px solid rgba(255, 255, 255, 0.72);
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.76);
  box-shadow:
    0 20px 46px rgba(0, 0, 0, 0.08),
    inset 0 0 28px rgba(255, 255, 255, 0.86);
  backdrop-filter: blur(10px);
}

.not-found-panel::before {
  position: absolute;
  top: 0;
  left: 72px;
  width: 150px;
  height: 6px;
  border-radius: 0 0 6px 6px;
  background: var(--brt-screen-gradient-button);
  content: "";
}

.not-found-badge {
  width: 92px;
  height: 92px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 34px;
  border: 6px solid var(--brt-screen-theme-light);
  border-radius: 50%;
  color: var(--brt-screen-theme);
  background: var(--brt-screen-inverse);
  box-shadow: var(--brt-screen-shadow);
  font-size: 52px;
  font-weight: 800;
  line-height: 1;
}

.not-found-code {
  margin: 0;
  color: var(--brt-screen-theme);
  font-size: 132px;
  font-weight: 800;
  line-height: 0.88;
}

.not-found-title {
  max-width: 100%;
  margin: 30px 0 0;
  color: var(--brt-screen-text);
  font-size: 54px;
  font-weight: 700;
  line-height: 1.12;
  letter-spacing: 0;
}

.not-found-desc {
  width: 560px;
  max-width: 100%;
  margin: 24px 0 0;
  color: var(--brt-screen-text-subtle);
  font-size: 28px;
  line-height: 1.52;
}

.not-found-actions {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-top: 54px;
}

.not-found-action {
  min-width: 204px;
  height: 72px;
  padding: 0 34px;
  border-radius: 12px;
  font: inherit;
  font-size: 28px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease,
    border-color 0.18s ease;
}

.not-found-action:active {
  transform: scale(0.98);
}

.not-found-action--primary {
  border: 0;
  color: var(--brt-screen-inverse);
  background: var(--brt-screen-gradient-button);
  box-shadow: 0 8px 18px rgba(185, 129, 73, 0.28);
}

.not-found-action--ghost {
  border: 1px solid var(--brt-screen-nav-border);
  color: var(--brt-screen-theme);
  background: rgba(255, 255, 255, 0.88);
  box-shadow: var(--brt-screen-shadow);
}

.not-found-visual {
  position: relative;
  width: 740px;
  height: 590px;
  flex: 0 0 740px;
}

.not-found-map {
  position: absolute;
  inset: 18px 26px 62px 18px;
  overflow: hidden;
  border: 8px solid rgba(255, 213, 170, 0.82);
  border-radius: 32px;
  background:
    linear-gradient(130deg, rgba(255, 255, 255, 0.96), rgba(255, 255, 255, 0.72)),
    repeating-linear-gradient(90deg, rgba(185, 129, 73, 0.14) 0 2px, transparent 2px 56px),
    repeating-linear-gradient(0deg, rgba(185, 129, 73, 0.10) 0 2px, transparent 2px 56px);
  box-shadow:
    0 26px 50px rgba(0, 0, 0, 0.16),
    inset 0 0 34px rgba(255, 255, 255, 0.9);
  transform: rotate(-5deg);
}

.not-found-map::before,
.not-found-map::after {
  position: absolute;
  content: "";
}

.not-found-map::before {
  left: -80px;
  top: 172px;
  width: 820px;
  height: 108px;
  border-radius: 999px;
  background: rgba(38, 38, 38, 0.06);
  transform: rotate(18deg);
}

.not-found-map::after {
  left: 254px;
  top: -130px;
  width: 132px;
  height: 760px;
  border-radius: 999px;
  background: rgba(185, 129, 73, 0.10);
  transform: rotate(32deg);
}

.not-found-map__route {
  position: absolute;
  z-index: 2;
  display: block;
  border-radius: 999px;
  background: var(--brt-screen-theme);
  box-shadow: 0 0 16px rgba(185, 129, 73, 0.28);
}

.not-found-map__route--main {
  left: 132px;
  top: 292px;
  width: 420px;
  height: 14px;
  transform: rotate(-24deg);
}

.not-found-map__route--sub {
  left: 396px;
  top: 164px;
  width: 188px;
  height: 12px;
  background: var(--brt-screen-theme-light);
  transform: rotate(42deg);
}

.not-found-map__node {
  position: absolute;
  z-index: 3;
  width: 34px;
  height: 34px;
  display: block;
  border: 8px solid var(--brt-screen-inverse);
  border-radius: 50%;
  background: var(--brt-screen-theme);
  box-shadow: var(--brt-screen-shadow);
}

.not-found-map__node--start {
  left: 130px;
  top: 340px;
}

.not-found-map__node--end {
  left: 512px;
  top: 164px;
}

.not-found-map__pin {
  position: absolute;
  z-index: 4;
  left: 292px;
  top: 146px;
  width: 108px;
  height: 108px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 56px 56px 56px 10px;
  background: linear-gradient(180deg, var(--brt-screen-theme-light), var(--brt-screen-theme));
  box-shadow: 0 16px 26px rgba(185, 129, 73, 0.34);
  transform: rotate(-45deg);
}

.not-found-map__pin span {
  width: 42px;
  height: 42px;
  display: block;
  border: 8px solid rgba(255, 255, 255, 0.72);
  border-radius: 50%;
  background: var(--brt-screen-inverse);
}

.not-found-map__floor {
  position: absolute;
  z-index: 3;
  min-width: 78px;
  height: 54px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 18px;
  border: 1px solid rgba(185, 129, 73, 0.2);
  border-radius: 12px;
  color: var(--brt-screen-theme);
  background: rgba(255, 255, 255, 0.86);
  box-shadow: var(--brt-screen-shadow);
  font-size: 28px;
  font-weight: 700;
}

.not-found-map__floor--one {
  left: 72px;
  top: 92px;
}

.not-found-map__floor--two {
  right: 78px;
  top: 84px;
}

.not-found-map__floor--three {
  right: 112px;
  bottom: 78px;
}

.not-found-visual__shadow {
  position: absolute;
  left: 92px;
  right: 104px;
  bottom: 16px;
  height: 44px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.14);
  filter: blur(12px);
}
</style>
