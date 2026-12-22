<template>
  <button
    type="button"
    class="poi-card"
    :class="{ 'poi-card--meta-wrap': metaWrap }"
    @click="$emit('click', item)"
  >
    <span class="poi-card__thumb">
      <img
        v-if="item.image && !imageFailed"
        :src="item.image"
        :alt="item.name"
        @error="imageFailed = true"
      >
      <span
        v-else
        class="poi-card__fallback"
      >{{ fallbackText }}</span>
    </span>

    <span class="poi-card__content">
      <span class="poi-card__name">{{ item.name }}</span>
      <span
        v-if="item.metaItems?.length"
        class="poi-card__meta"
      >
        <i
          class="brt-icon brt-dingwei"
          aria-hidden="true"
        />
        <template
          v-for="(meta, metaIndex) in item.metaItems"
          :key="meta.key || `${meta.text}-${metaIndex}`"
        >
          <span
            v-if="metaIndex > 0"
            class="poi-card__dot"
          />
          <span
            class="poi-card__meta-item"
            :class="meta.key ? `poi-card__meta-item--${meta.key}` : ''"
          >{{ meta.text }}</span>
        </template>
      </span>

      <span
        v-if="visibleTags.length"
        class="poi-card__tags"
      >
        <span
          v-for="tag in visibleTags"
          :key="tag.text"
          class="poi-card__tag"
          :class="{ 'poi-card__tag--hot': tag.hot }"
        >
          {{ tag.text }}
        </span>
      </span>
    </span>
  </button>
</template>

<script setup>
import { computed, ref, watch } from 'vue';

const props = defineProps({
  item: {
    type: Object,
    required: true,
  },
  metaWrap: {
    type: Boolean,
    default: false,
  },
});

defineEmits(['click']);

const imageFailed = ref(false);
const fallbackText = computed(() => props.item.name?.slice(0, 1) || '?');
const visibleTags = computed(() => {
  if (Array.isArray(props.item.tags) && props.item.tags.length) return props.item.tags;
  return props.item.category ? [{ text: props.item.category }] : [];
});

watch(
  () => props.item.image,
  () => {
    imageFailed.value = false;
  }
);
</script>

<style lang="less" scoped>
.poi-card {
  position: relative;
  width: 100%;
  min-height: 184px;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 12px;
  border: 0;
  border-radius: 16px;
  color: inherit;
  background: #ffffff;
  box-shadow: var(--brt-screen-shadow);
  font: inherit;
  text-align: left;
  cursor: pointer;
  overflow: hidden;
  transform-origin: center;
  transition:
    transform 0.15s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.15s ease;
}

.poi-card:active {
  transform: scale(1.035);
  box-shadow:
    var(--brt-screen-shadow),
    0 12px 24px rgba(185, 129, 73, 0.18);
}

.poi-card__thumb {
  width: 160px;
  height: 160px;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1px solid var(--brt-screen-border);
  border-radius: 12px;
  background: #ffffff;
}

.poi-card__thumb img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: contain;
}

.poi-card__fallback {
  color: var(--brt-screen-theme);
  font-size: 54px;
  font-weight: 600;
  line-height: 1;
}

.poi-card__content {
  min-width: 0;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.poi-card__name {
  max-width: 360px;
  overflow: hidden;
  color: var(--brt-screen-text);
  font-size: 32px;
  font-weight: 600;
  line-height: 1;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.poi-card__meta {
  max-width: 360px;
  display: flex;
  align-items: center;
  gap: 10px;
  overflow: hidden;
  color: #595959;
  font-size: 20px;
  line-height: 1;
  white-space: nowrap;
}

.poi-card__meta-item {
  min-width: 0;
}

.poi-card--meta-wrap .poi-card__meta {
  max-width: 100%;
  flex-wrap: wrap;
  gap: 6px 8px;
  overflow: visible;
  line-height: 1.25;
  white-space: normal;
}

.poi-card--meta-wrap .poi-card__meta-item {
  overflow-wrap: anywhere;
}

.poi-card--meta-wrap .poi-card__meta-item--distance {
  flex: 0 0 auto;
  white-space: nowrap;
}

.poi-card__dot {
  width: 1px;
  height: 8px;
  flex: 0 0 auto;
  background: var(--brt-screen-border);
}

.poi-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.poi-card__tag {
  display: inline-flex;
  align-items: center;
  min-height: 26px;
  padding: 1px 12px;
  border: 0.5px solid #faad14;
  border-radius: 2px;
  color: #faad14;
  background: #fffbe6;
  font-size: 18px;
  line-height: 1;
  white-space: nowrap;
}

.poi-card__tag--hot {
  border-color: #ff4d4f;
  color: #ffffff;
  background: #ff4d4f;
}
</style>
