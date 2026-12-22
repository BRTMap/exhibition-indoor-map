import { shallowRef } from "vue";
import { defineStore } from "pinia";
import Config from "@/config";
import { getMapConfig } from "@/api";

const mapConfigCacheDuration = 5 * 60 * 1000;

export const useMapStore = defineStore("map", () => {
  const mapConfig = shallowRef(null);
  const loading = shallowRef(false);
  const error = shallowRef(null);
  let loadedKey = "";
  let loadedAt = 0;
  let loadTask = null;

  async function loadMapConfig(productId, mode = Config.baseMode, options = {}) {
    if (!productId) return null;

    const force = options === true || options?.force === true;
    const key = `${productId}:${mode}`;
    const isCacheFresh = loadedKey === key
      && Date.now() - loadedAt < mapConfigCacheDuration;
    if (isCacheFresh && !force) return mapConfig.value;
    if (loadTask) return loadTask;

    loading.value = true;
    error.value = null;
    loadTask = getMapConfig(productId, mode)
      .then((res) => {
        mapConfig.value = res?.result || null;
        loadedKey = key;
        loadedAt = Date.now();
        return mapConfig.value;
      })
      .catch((err) => {
        error.value = err;
        if (!force) mapConfig.value = null;
        loadedKey = key;
        if (!force) loadedAt = 0;
        return mapConfig.value;
      })
      .finally(() => {
        loading.value = false;
        loadTask = null;
      });

    return loadTask;
  }

  return {
    mapConfig,
    loading,
    error,
    loadMapConfig,
  };
});
