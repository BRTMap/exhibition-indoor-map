import { shallowRef } from "vue";
import { defineStore } from "pinia";
//
import { useAppStore } from "./appStore";
//
const findcarSessionKey = "brt-findcar-search-result";

function readCachedSearch() {
  try {
    const raw = window.sessionStorage.getItem(findcarSessionKey);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.warn("[findcarStore] read session failed", error);
    return null;
  }
}

function writeCachedSearch(payload) {
  try {
    window.sessionStorage.setItem(findcarSessionKey, JSON.stringify(payload));
  } catch (error) {
    console.warn("[findcarStore] write session failed", error);
  }
}

function removeCachedSearch() {
  try {
    window.sessionStorage.removeItem(findcarSessionKey);
  } catch (error) {
    console.warn("[findcarStore] remove session failed", error);
  }
}

export const useFindcarStore = defineStore("findcar", () => {
  // project
  const { project } = useAppStore();
  // productId
  const productId = shallowRef((() => {
    const app = project.functions.filter(item => {
      return item.code === 'find-car';
    })[0];
    return app?.id;
  })());
  const cachedSearch = readCachedSearch();
  const searchResult = shallowRef(cachedSearch?.result || null);
  const searchQuery = shallowRef(cachedSearch?.query || "");
  const searchMode = shallowRef(cachedSearch?.mode || "plate");

  function setSearchResult(payload) {
    searchResult.value = payload?.result || null;
    searchQuery.value = payload?.query || "";
    searchMode.value = payload?.mode || "plate";
    writeCachedSearch({
      result: searchResult.value,
      query: searchQuery.value,
      mode: searchMode.value,
    });
  }

  function clearSearchResult() {
    searchResult.value = null;
    searchQuery.value = "";
    removeCachedSearch();
  }
  //
  return {
    productId,
    searchResult,
    searchQuery,
    searchMode,
    setSearchResult,
    clearSearchResult,
  };
});
