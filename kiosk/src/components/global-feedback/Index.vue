<template>
  <Teleport to="body">
    <transition name="global-feedback-fade">
      <div
        v-if="isVisible"
        class="global-feedback"
        :class="{
          'global-feedback--blocking': isBlocking,
          'global-feedback--loading': isLoading,
        }"
      >
        <div v-show="showPanel" class="global-feedback__panel">
          <ProjectLoadingLogo v-if="isLoading" :size="88" @loaded="loadedLogo = $event" />
          <span v-else class="global-feedback__error-icon" aria-hidden="true"></span>
          <div class="global-feedback__text">
            <span
              v-for="(line, lineIndex) in displayLines"
              :key="`${line}-${lineIndex}`"
              class="global-feedback__line"
              :class="{ 'global-feedback__line--secondary': lineIndex > 0 }"
            >
              {{ line }}
            </span>
          </div>
        </div>
      </div>
    </transition>
  </Teleport>
</template>

<script setup>
import ProjectLoadingLogo from '@/components/project-loading-logo/Index.vue';
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useAppStore, useLoadingStore, useMessageStore } from '@/pinia';
import i18n from '@/i18n';

const loadingStore = useLoadingStore();
const messageStore = useMessageStore();
const { ready, visible: loadingVisible, text: loadingText, blocking: loadingBlocking } = storeToRefs(loadingStore);
const { loadingLogo } = storeToRefs(useAppStore());
const loadedLogo = ref('');
const { current: message } = storeToRefs(messageStore);

const isLoading = computed(() => loadingVisible.value);
const showPanel = computed(() => !isLoading.value || ready.value || Boolean(loadingLogo.value && loadingLogo.value === loadedLogo.value));
const isVisible = computed(() => Boolean(loadingVisible.value || message.value));
const isBlocking = computed(() => Boolean(loadingBlocking.value || message.value?.blocking));
const displayText = computed(() => {
  if (loadingVisible.value) {
    return loadingText.value || i18n.global.t('globalFeedback.loading');
  }

  return message.value?.message || i18n.global.t('globalFeedback.dataLoadFailed');
});
const displayLines = computed(() => String(displayText.value || '').split('\n').filter(Boolean));
</script>

<style lang="less" scoped>
.global-feedback {
  position: fixed;
  inset: 0;
  z-index: 5000;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.global-feedback--blocking {
  pointer-events: auto;
}

.global-feedback__panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: min(760px, calc(100vw - 96px));
  min-width: 278px;
  max-width: calc(100vw - 96px);
  min-height: 204px;
  padding: 34px 44px 36px;
  gap: 16px;
  border: 1px solid rgba(212, 148, 78, 0.34);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 18px 50px rgba(111, 78, 43, 0.18);
}

.global-feedback--loading .global-feedback__panel {
  width: 176px;
  min-width: 176px;
  max-width: 176px;
  min-height: 176px;
  padding: 19px 18px 22px;
  gap: 8px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 1px 2px rgba(17, 24, 39, 0.02);
}

.global-feedback__error-icon {
  position: relative;
  flex: 0 0 auto;
  width: 50px;
  height: 50px;
}

.global-feedback__error-icon {
  border: 4px solid #ffffff;
  border-radius: 50%;
}

.global-feedback__error-icon {
  border-color: #d3a16d;
}

.global-feedback__error-icon::before,
.global-feedback__error-icon::after {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 28px;
  height: 4px;
  border-radius: 999px;
  background: #d3a16d;
  content: "";
}

.global-feedback__error-icon::before {
  transform: translate(-50%, -50%) rotate(45deg);
}

.global-feedback__error-icon::after {
  transform: translate(-50%, -50%) rotate(-45deg);
}

.global-feedback__text {
  max-width: 720px;
  color: #1f2329;
  font-family: "PingFang SC", var(--brt-font-family);
  font-size: 24px;
  font-weight: 400;
  line-height: 36px;
  text-align: center;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.global-feedback__line {
  display: block;
}

.global-feedback__line--secondary {
  margin-top: 10px;
  color: #b67a40;
  font-size: 22px;
  font-weight: 600;
  line-height: 32px;
}

.global-feedback--loading .global-feedback__text {
  color: #1f2329;
  font-size: 22px;
  line-height: 32px;
}

.global-feedback-fade-enter-active,
.global-feedback-fade-leave-active {
  transition: opacity 0.2s ease;
}

.global-feedback-fade-enter-from,
.global-feedback-fade-leave-to {
  opacity: 0;
}

</style>
