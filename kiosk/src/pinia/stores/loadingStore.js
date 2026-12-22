import { ref, shallowRef } from "vue";
import { defineStore } from "pinia";

export const useLoadingStore = defineStore("loading", () => {
  const ready = ref(false);
  const visible = ref(false);
  const blocking = ref(false);
  const text = shallowRef("");

  function show(message = "", options = {}) {
    text.value = message;
    blocking.value = options.blocking !== false;
    visible.value = true;
  }

  function hide() {
    visible.value = false;
    blocking.value = false;
    text.value = "";
  }

  function setReady(value) {
    ready.value = Boolean(value);
  }

  return {
    ready,
    visible,
    blocking,
    text,
    show,
    hide,
    setReady,
  };
});
