import { shallowRef } from "vue";
import { defineStore } from "pinia";

export const useMessageStore = defineStore("message", () => {
  const current = shallowRef(null);
  let timer = null;

  function clearTimer() {
    if (!timer) return;
    clearTimeout(timer);
    timer = null;
  }

  function show(message, options = {}) {
    const { duration = 2200, type = "error", blocking = false } = options;
    clearTimer();
    current.value = { message, type, blocking };

    if (duration > 0) {
      timer = setTimeout(() => {
        current.value = null;
        timer = null;
      }, duration);
    }
  }

  function clear() {
    clearTimer();
    current.value = null;
  }

  return {
    current,
    show,
    clear,
  };
});
