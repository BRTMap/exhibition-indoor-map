import { ref, shallowRef } from "vue";
import { defineStore } from "pinia";
import Config from "@/config";
import { getMenus } from "@/api";

function getResponseResult(response, fallbackMessage) {
  if (!response || response.code !== 0) {
    throw new Error(response?.message || response?.msg || fallbackMessage);
  }
  return response.result;
}

function getErrorMessage(error, fallbackMessage) {
  return error?.message || error?.msg || fallbackMessage;
}

export const useFooterStore = defineStore("footer", () => {
  const homepageIcons = shallowRef(null);
  const homepageIconsLoading = ref(false);
  const homepageIconsError = shallowRef("");

  async function loadHomepageIcons(productId, mode = Config.baseMode) {
    if (!productId) return;

    homepageIconsLoading.value = true;
    try {
      homepageIcons.value = getResponseResult(
        await getMenus(productId, mode),
        "导航菜单加载失败",
      );
      homepageIconsError.value = "";
    } catch (error) {
      homepageIcons.value = null;
      homepageIconsError.value = getErrorMessage(error, "导航菜单加载失败");
    } finally {
      homepageIconsLoading.value = false;
    }
  }

  return {
    homepageIcons,
    homepageIconsLoading,
    homepageIconsError,
    loadHomepageIcons,
  };
});
