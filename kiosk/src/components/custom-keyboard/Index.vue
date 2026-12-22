<template>
  <Transition name="custom-keyboard-slide">
    <div
      v-if="visible"
      class="custom-keyboard"
    >
      <button
        type="button"
        class="custom-keyboard__close"
        aria-label="关闭键盘"
        @click="$emit('close')"
      >
        <i
          class="brt-icon brt-guanbi3"
          aria-hidden="true"
        />
      </button>

      <button
        v-for="keyItem in keys"
        :key="keyItem.value"
        type="button"
        class="custom-keyboard__key"
        :class="{
          'custom-keyboard__key--wide': keyItem.wide,
          'custom-keyboard__key--tail-fill': keyItem.tailFill,
          'custom-keyboard__key--control': keyItem.type !== 'text',
          'custom-keyboard__key--disabled': keyItem.disabled,
        }"
        :disabled="keyItem.disabled"
        @click="handleKeyClick(keyItem)"
      >
        <span v-if="keyItem.type !== 'backspace'">{{ keyItem.label }}</span>
        <svg
          v-else
          class="custom-keyboard__backspace"
          viewBox="0 0 1024 1024"
          version="1.1"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M1005.118439 474.33678H175.428683l211.893073-204.00078c5.394732-5.394732 5.394732-14.186146 0-19.68078l-42.558439-42.55844c-5.394732-5.394732-14.186146-5.394732-19.68078 0l-266.739513 256.749269c-0.299707 0.299707-0.599415 0.499512-0.899122 0.799219l-1.398634 1.398634-41.159805 39.561366c-2.897171 2.897171-4.195902 6.793366-3.996097 10.589659-0.199805 3.796293 1.098927 7.692488 3.996097 10.589658l42.558439 41.059903c0.299707 0.299707 0.599415 0.499512 0.899122 0.799219l266.739513 256.849171c5.394732 5.394732 14.186146 5.394732 19.68078 0l42.558439-42.558439c5.394732-5.394732 5.394732-14.186146 0-19.68078L177.426732 562.350829h827.691707c7.692488 0 13.886439-6.193951 13.886439-13.886439v-60.141268c0-7.692488-6.193951-13.986341-13.886439-13.986342z m0 0"
            fill="currentColor"
          />
        </svg>
      </button>
    </div>
  </Transition>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  visible: {
    type: Boolean,
    default: false,
  },
  mode: {
    type: String,
    default: 'province',
    validator: value => ['province', 'alnum'].includes(value),
  },
  showSwitch: {
    type: Boolean,
    default: true,
  },
  disabledKeys: {
    type: Array,
    default: () => ['I', 'O'],
  },
});

const emit = defineEmits(['input', 'backspace', 'switch-mode', 'close']);

const provinceKeys = [
  '京', '津', '沪', '渝', '冀', '豫', '云', '辽', '黑', '湘',
  '皖', '鲁', '新', '苏', '浙', '赣', '鄂', '桂', '甘', '晋',
  '蒙', '陕', '吉', '闽', '贵', '粤', '青', '藏', '川', '琼',
  '宁', '港', '澳', '学', '警', '使', '领',
];
const alphaNumberKeys = [
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '0',
  'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P',
  'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Z',
  'X', 'C', 'V', 'B', 'N', 'M',
];

const keys = computed(() => {
  const textKeys = (props.mode === 'province' ? provinceKeys : alphaNumberKeys)
    .map(value => ({
      type: 'text',
      label: value,
      value,
      disabled: props.mode === 'alnum' && props.disabledKeys.includes(value),
    }));

  const controlKeys = [];
  if (props.showSwitch) {
    controlKeys.push({
      type: 'switch',
      label: props.mode === 'province' ? '字母' : '汉字',
      value: 'switch',
      wide: props.mode === 'alnum',
      tailFill: props.mode === 'province',
    });
  }

  controlKeys.push({
    type: 'backspace',
    label: '退格',
    value: 'backspace',
    wide: props.mode === 'alnum' && props.showSwitch,
    tailFill: props.mode === 'province' || !props.showSwitch,
  });

  return [
    ...textKeys,
    ...controlKeys,
  ];
});

function handleKeyClick(keyItem) {
  if (keyItem.disabled) return;

  if (keyItem.type === 'backspace') {
    emit('backspace');
    return;
  }
  if (keyItem.type === 'switch') {
    emit('switch-mode', props.mode === 'province' ? 'alnum' : 'province');
    return;
  }

  emit('input', keyItem.value);
}
</script>

<style lang="less" scoped>
.custom-keyboard {
  position: absolute;
  bottom: 140px;
  left: 50%;
  z-index: 6;
  width: 1032px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  background: var(--brt-screen-page-bg);
  box-shadow: var(--brt-screen-shadow);
  transform: translate3d(-50%, 0, 0);
}

.custom-keyboard-slide-enter-active,
.custom-keyboard-slide-leave-active {
  transition:
    transform 0.28s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.2s ease;
}

.custom-keyboard-slide-enter-from,
.custom-keyboard-slide-leave-to {
  opacity: 0;
  transform: translate3d(-50%, 360px, 0);
}

.custom-keyboard-slide-enter-to,
.custom-keyboard-slide-leave-from {
  opacity: 1;
  transform: translate3d(-50%, 0, 0);
}

.custom-keyboard__close {
  position: absolute;
  top: -28px;
  right: -28px;
  width: 49px;
  height: 49px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  color: var(--brt-screen-text);
  background: #ffffff;
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.1);
  cursor: pointer;
}

.custom-keyboard__close .brt-icon {
  font-size: 20px;
  line-height: 1;
}

.custom-keyboard__key {
  width: 90px;
  height: 90px;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px;
  border: 0;
  border-radius: 12px;
  color: var(--brt-screen-text);
  background: #ffffff;
  font: inherit;
  font-size: 36px;
  line-height: 1;
  cursor: pointer;
}

.custom-keyboard__key--wide {
  width: 191px;
}

.custom-keyboard__key--tail-fill {
  width: auto;
  flex: 1 1 90px;
}

.custom-keyboard__key--control {
  background: var(--brt-screen-border);
}

.custom-keyboard__key--disabled {
  color: #bfbfbf;
  background: #f5f5f5;
  cursor: default;
}

.custom-keyboard__key:active:not(:disabled) {
  transform: translateY(2px);
}

.custom-keyboard__backspace {
  width: 44px;
  height: 44px;
  display: block;
}
</style>
