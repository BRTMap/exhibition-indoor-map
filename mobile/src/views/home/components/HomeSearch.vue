<template>
  <div class="home-search">
    <div class="search-box" :class="{ 'is-recording': recording }">
      <button v-if="mode === 'search'" type="button" class="search-action" @click="$emit('search')">
        <i class="brt-icon brt-sousuo1 search-icon" aria-hidden="true"></i>
        <span>{{ placeholder }}</span>
      </button>
      <button v-else type="button" class="search-action voice-action" :disabled="pending" @click="toggleRecord">
        <i class="brt-icon brt-yuyin" aria-hidden="true"></i>
        <span>{{ recording ? texts.listening : texts.tap }}</span>
      </button>
      <button v-if="mode === 'search'" type="button" class="icon-action" :aria-label="texts.voice" @click="openVoice">
        <i class="brt-icon brt-yuyin" aria-hidden="true"></i>
      </button>
      <button v-else type="button" class="icon-action close" :aria-label="texts.cancel" @click="closeVoice">
        <i class="brt-icon brt-guanbi" aria-hidden="true"></i>
      </button>
    </div>
    <div v-if="recording" class="mask" @click="stopRecord"></div>
    <div v-if="recording" class="tips" role="status" @click="stopRecord">
      <span>{{ texts.speaking }}</span>
      <small>{{ texts.enunciate }}</small>
      <small>{{ texts.finish }}</small>
    </div>

    <transition name="fade-slide">
      <PageError v-if="error">{{ error }}</PageError>
    </transition>
  </div>
</template>

<script setup>
import PageError from "@/components/page-error/Index.vue";
import { computed, onDeactivated, onUnmounted, ref } from "vue";
import { extractDestinations } from "@/api";
import { useAppStore } from "@/pinia";

const props = defineProps({
  placeholder: {
    type: String,
    default: "",
  },
  locale: {
    type: String,
    default: "zh",
  },
});

const emit = defineEmits(["search", "voiceResult"]);
const appStore = useAppStore();
const mode = ref("search");
const recording = ref(false);
const pending = ref(false);
const error = ref("");
let mediaRecorder = null;
let stream = null;
let attempt = 0;
let errorTimer;

const texts = computed(() => props.locale === "en"
  ? {
      voice: "Voice search",
      cancel: "Cancel voice search",
      tap: "Tap To Search",
      listening: "Listening",
      speaking: "Please Speak, I'm Listening",
      enunciate: "Please Try To Enunciate Clearly When Using Voice Input",
      finish: "Tap Anywhere Again To Finish Voice Search",
      failed: "Sorry, I did not hear you. Please try again.",
      denied: "Voice permission failed. Please check microphone authorization.",
    }
  : {
      voice: "语音搜索",
      cancel: "取消语音搜索",
      tap: "点击开始说话",
      listening: "正在聆听",
      speaking: "请说，我在听",
      enunciate: "请您尽量在语音输入中咬字清晰",
      finish: "再次点击屏幕任何位置，完成语音搜索",
      failed: "对不起，我没听清，请重新点击语音按钮再说一次",
      denied: "语音权限校验失败，请检查是否授权麦克风权限",
    });

const showError = (message) => {
  error.value = message;
  window.clearTimeout(errorTimer);
  errorTimer = window.setTimeout(() => {
    error.value = "";
  }, 3000);
};

const release = () => {
  if (mediaRecorder) {
    mediaRecorder.onstop = null;
    if (mediaRecorder.state === "recording") mediaRecorder.stop();
  }
  stream?.getTracks?.().forEach((track) => track.stop());
  stream = null;
  mediaRecorder = null;
  recording.value = false;
};

const openVoice = () => {
  mode.value = "voice";
  error.value = "";
};

const closeVoice = () => {
  attempt += 1;
  release();
  pending.value = false;
  window.clearTimeout(errorTimer);
  error.value = "";
  mode.value = "search";
};

const uploadVoice = async (blob, currentAttempt) => {
  if (!blob.size || !appStore.projectId) {
    showError(texts.value.failed);
    return;
  }
  const formData = new FormData();
  formData.append("file", blob);
  try {
    const res = await extractDestinations(appStore.projectId, formData);
    if (currentAttempt !== attempt) return;
    if (res?.code === 0 && typeof res.result === "string" && res.result.trim()) {
      closeVoice();
      emit("voiceResult", res.result);
    } else {
      showError(texts.value.failed);
    }
  } catch {
    if (currentAttempt === attempt) showError(texts.value.failed);
  }
};

const startRecord = async () => {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    showError(texts.value.denied);
    return;
  }

  const currentAttempt = ++attempt;
  pending.value = true;
  try {
    const microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (currentAttempt !== attempt) {
      microphone.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = microphone;
    const chunks = [];
    mediaRecorder = new window.MediaRecorder(stream);
    const format = mediaRecorder.mimeType;
    mediaRecorder.ondataavailable = (event) => {
      if (event.data?.size) chunks.push(event.data);
    };
    mediaRecorder.onstop = async () => {
      if (currentAttempt !== attempt) return;
      release();
      const blob = new Blob(chunks, { type: format || chunks[0]?.type || "" });
      pending.value = true;
      await uploadVoice(blob, currentAttempt);
      if (currentAttempt === attempt) pending.value = false;
    };
    mediaRecorder.start();
    recording.value = true;
  } catch {
    if (currentAttempt !== attempt) return;
    release();
    showError(texts.value.denied);
  } finally {
    if (currentAttempt === attempt) pending.value = false;
  }
};

const stopRecord = () => {
  if (mediaRecorder?.state === "recording") {
    pending.value = true;
    recording.value = false;
    mediaRecorder.stop();
  }
};

const toggleRecord = () => {
  if (recording.value) {
    stopRecord();
  } else {
    startRecord();
  }
};

onDeactivated(closeVoice);
onUnmounted(closeVoice);
</script>

<style scoped lang="less">
.home-search {
  position: relative;
  z-index: 2;

  .search-box {
    position: relative;
    z-index: 10;
    width: 100%;
    height: 35px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.58);
    color: #333333;
    display: flex;
    align-items: center;
    font-size: 12px;
    line-height: 20px;
    text-align: left;
    touch-action: manipulation;

    &.is-recording::after {
      position: absolute;
      inset: 0;
      border: 1px solid rgba(241, 188, 121, 0.3);
      border-radius: inherit;
      content: "";
      animation: recording-border 2.2s ease-in-out infinite alternate;
    }

    button {
      height: 100%;
      align-items: center;
      display: flex;
      border: 0;
      border-radius: inherit;
      background: transparent;
      color: inherit;
      font: inherit;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;

      &:focus-visible {
        outline: 2px solid #784c32;
        outline-offset: -2px;
      }
    }

    .search-action {
      flex: 1;
      min-width: 0;
      padding: 0 6px 0 0;

      i {
        display: grid;
        flex: 0 0 40px;
        place-items: center;
        font-size: 18px;
      }

      .search-icon {
        flex-basis: 49px;
        font-size: 16px;
      }

      span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }

    .icon-action {
      flex: none;
      justify-content: center;
      width: 50px;

      i {
        font-size: 18px;
      }
    }

    .close {
      color: #999;
    }
  }

  .mask {
    position: fixed;
    inset: 0;
    z-index: 9;
    background: rgba(0, 0, 0, 0.5);
    -webkit-tap-highlight-color: transparent;
  }

  .tips {
    position: fixed;
    left: 50%;
    z-index: 11;
    transform: translateX(-50%);
    color: #ffffff;
    text-align: center;
  }

  .tips {
    top: 50%;
    width: 260px;
    max-width: calc(100vw - 64px);
    min-height: 56px;
    padding: 12px 24px;
    border-radius: 12px;
    background: rgb(64, 167, 64);
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    transform: translate(-50%, -50%);
    box-sizing: content-box;
    font-weight: 550;
    font-size: 18px;
    line-height: 20px;
    -webkit-tap-highlight-color: transparent;

    small {
      margin-top: 6px;
      font-size: 13px;
      line-height: 16px;
      font-weight: 400;
      opacity: 0.86;
    }

    &::after {
      position: absolute;
      bottom: -6px;
      left: 50%;
      transform: translateX(-50%);
      border-inline: 8px solid transparent;
      border-top: 8px solid rgb(64, 167, 64);
      content: "";
    }
  }

}

@keyframes recording-border {
  from {
    border-color: rgba(241, 188, 121, 0.3);
    box-shadow: 0 4px 12px rgba(241, 188, 121, 0.2), inset 0 0 3px rgba(247, 212, 166, 0.3);
  }

  to {
    border-color: rgba(238, 213, 172, 0.8);
    box-shadow: 0 8px 24px rgba(241, 188, 121, 0.3), inset 0 0 8px rgba(197, 157, 92, 0.6),
      0 0 8px rgba(238, 213, 172, 0.4);
  }
}

@media (prefers-reduced-motion: reduce) {
  .home-search .search-box.is-recording::after {
    animation: none;
    border-color: rgba(238, 213, 172, 0.8);
  }
}
</style>
