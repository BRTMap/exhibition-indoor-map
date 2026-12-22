import { ref, shallowRef } from "vue";
import { defineStore } from "pinia";
import { getWeather } from "@/api";

function getResponseResult(response, fallbackMessage) {
  if (!response || response.code !== 0) {
    throw new Error(response?.message || response?.msg || fallbackMessage);
  }
  return response.result;
}

function getErrorMessage(error, fallbackMessage) {
  return error?.message || error?.msg || fallbackMessage;
}

export const useHeaderStore = defineStore("header", () => {
  const weather = shallowRef(null);
  const weatherLoading = ref(false);
  const weatherError = shallowRef("");

  async function loadWeather(productId) {
    if (!productId) return;

    weatherLoading.value = true;
    try {
      weather.value = getResponseResult(await getWeather(productId), "天气信息加载失败");
      weatherError.value = "";
    } catch (error) {
      weather.value = null;
      weatherError.value = getErrorMessage(error, "天气信息加载失败");
    } finally {
      weatherLoading.value = false;
    }
  }

  return {
    weather,
    weatherLoading,
    weatherError,
    loadWeather,
  };
});
