<template>
  <div class="poi-detail-cover">
    <Swiper
      class="poi-detail-cover__swiper"
      :modules="swiperModules"
      :slides-per-view="1"
      :loop="items.length > 1"
      :speed="600"
      :allow-touch-move="items.length > 1"
      :pagination="items.length > 1"
      @swiper="handleSwiper"
      @slide-change="handleSlideChange"
      @transition-end="handleTransitionEnd"
    >
      <SwiperSlide
        v-for="(item, index) in items"
        :key="`${item.type}-${item.src}`"
        class="poi-detail-cover__slide"
      >
        <template v-if="item.type === 'video'">
          <video
            class="poi-detail-cover__video"
            :src="item.src"
            :aria-label="t('poiDetail.video')"
            preload="none"
            muted
            playsinline
            controls
            @playing="handleVideoPlaying"
            @ended="handleVideoEnded"
            @error="handleVideoError"
          />
          <p v-if="failedVideos.has(item.src)" class="poi-detail-cover__error" role="status">
            {{ t('poiDetail.videoUnavailable') }}
          </p>
        </template>
        <img
          v-else
          class="poi-detail-cover__image"
          :class="{ 'poi-detail-cover__image--icon': item.isIcon }"
          :src="item.src"
          :alt="name ? `${name} ${index + 1}` : ''"
        >
      </SwiperSlide>
    </Swiper>
  </div>
</template>

<script setup>
import { nextTick, onActivated, onBeforeUnmount, onDeactivated, ref } from 'vue';
import { Pagination } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/vue';
import 'swiper/css';
import 'swiper/css/pagination';
import i18n from '@/i18n';

const props = defineProps({
  items: { type: Array, required: true },
  name: { type: String, default: '' },
});

const t = key => i18n.global.t(key);
const swiperModules = [Pagination];
const imageInterval = 5000;
const failedVideos = ref(new Set());
let swiper;
let pageActive = true;
let activeSlide = null;
let activeVideo = null;
let advanceTimer = null;
let advanceOnTransitionEnd = false;

function stopPlayback() {
  window.clearTimeout(advanceTimer);
  advanceTimer = null;
  advanceOnTransitionEnd = false;
  activeVideo?.pause();
  activeVideo = null;
  activeSlide = null;
}

function advance() {
  if (!pageActive || !swiper || swiper.destroyed || props.items.length < 2
    || swiper.slides[swiper.activeIndex] !== activeSlide) return;

  if (swiper.animating) {
    advanceOnTransitionEnd = true;
    return;
  }

  swiper.slideNext();
}

function scheduleAdvance() {
  if (props.items.length > 1 && advanceTimer === null) {
    advanceTimer = window.setTimeout(() => {
      advanceTimer = null;
      advance();
    }, imageInterval);
  }
}

function syncSlide() {
  if (!pageActive || !swiper || swiper.destroyed) return;
  const slide = swiper.slides[swiper.activeIndex];
  if (!slide || slide === activeSlide) return;

  stopPlayback();
  activeSlide = slide;
  const video = slide.querySelector('video');
  if (!video) {
    scheduleAdvance();
    return;
  }

  activeVideo = video;
  if (video.error) {
    scheduleAdvance();
    return;
  }

  video.muted = true;
  video.currentTime = 0;
  video.play().catch((error) => {
    if (activeVideo === video && error.name !== 'AbortError') scheduleAdvance();
  });
}

function handleSwiper(instance) {
  swiper = instance;
  handleSlideChange();
}

function handleSlideChange() {
  nextTick(syncSlide);
}

function handleTransitionEnd() {
  if (!advanceOnTransitionEnd) return;
  advanceOnTransitionEnd = false;
  advance();
}

function handleVideoEnded(event) {
  if (event.currentTarget === activeVideo) advance();
}

function handleVideoPlaying(event) {
  const video = event.currentTarget;
  if (video !== activeVideo) return;

  window.clearTimeout(advanceTimer);
  advanceTimer = null;
  failedVideos.value.delete(video.getAttribute('src'));
}

function handleVideoError(event) {
  const video = event.currentTarget;
  failedVideos.value.add(video.getAttribute('src'));
  if (video === activeVideo) scheduleAdvance();
}

function stopCarousel() {
  pageActive = false;
  stopPlayback();
}

onActivated(() => {
  pageActive = true;
  handleSlideChange();
});
onDeactivated(stopCarousel);
onBeforeUnmount(stopCarousel);
</script>

<style lang="less" scoped>
.poi-detail-cover {
  height: 520px;
  overflow: hidden;
  border-radius: 16px 16px 0 0;
}

.poi-detail-cover__swiper,
.poi-detail-cover__slide,
.poi-detail-cover__image,
.poi-detail-cover__video {
  display: block;
  width: 100%;
  height: 100%;
}

.poi-detail-cover__image { object-fit: cover; }
.poi-detail-cover__image--icon {
  object-fit: contain;
  box-sizing: border-box;
  padding: 140px 0;
  background: #f5f7fa;
}

.poi-detail-cover__video {
  background: #000;
  object-fit: contain;
}

.poi-detail-cover__error {
  position: absolute;
  top: 50%;
  width: 100%;
  transform: translateY(-50%);
  color: #fff;
  font-size: 22px;
  text-align: center;
  pointer-events: none;
}

.poi-detail-cover :deep(.swiper-pagination) {
  bottom: 42px;
  display: flex;
  justify-content: center;
  gap: 12px;
  pointer-events: none;
}

.poi-detail-cover :deep(.swiper-pagination-bullet) {
  width: 22px;
  height: 3px;
  margin: 0;
  border-radius: 10px;
  background: fade(#fff, 55%);
  opacity: 1;
}

.poi-detail-cover :deep(.swiper-pagination-bullet-active) {
  width: 42px;
  background: var(--brt-screen-inverse);
}
</style>
