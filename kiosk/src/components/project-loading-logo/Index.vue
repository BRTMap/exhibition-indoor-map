<template>
  <span v-if="logo" v-show="logo === loadedLogo" class="project-loading-logo" :style="{ fontSize: size / 100 + 'rem' }" aria-hidden="true">
    <img :key="logo" :src="logo" alt="" @load="handleLogoLoad">
    <span class="project-loading-logo__orbit"></span>
  </span>
</template>

<script setup>
import { ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useAppStore } from '@/pinia';

defineProps({
  size: { type: Number, default: 50 },
});

const emit = defineEmits(['loaded']);
const { loadingLogo: logo } = storeToRefs(useAppStore());
const loadedLogo = ref('');

function handleLogoLoad(event) {
  loadedLogo.value = event.currentTarget.getAttribute('src');
  emit('loaded', loadedLogo.value);
}
</script>

<style scoped>
.project-loading-logo {
  position: relative;
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 1em;
  height: 1em;
  border: 1px solid #dfe3ea;
  border-radius: 50%;
  background: #fff;
  vertical-align: middle;
}

.project-loading-logo img {
  display: block;
  width: 80%;
  height: 80%;
  object-fit: contain;
}

.project-loading-logo__orbit {
  position: absolute;
  inset: 0;
  animation: project-loading-orbit 1s linear infinite;
}

.project-loading-logo__orbit::after {
  position: absolute;
  right: 21.6%;
  bottom: 2.3%;
  box-sizing: content-box;
  width: 0.125em;
  height: 0.125em;
  border: 0.0227em solid #fff;
  border-radius: 50%;
  background: #1677ff;
  box-shadow: 0 1px 4px rgba(22, 119, 255, 0.3);
  content: "";
}

@keyframes project-loading-orbit {
  to { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
  .project-loading-logo__orbit { animation: none; }
}
</style>
