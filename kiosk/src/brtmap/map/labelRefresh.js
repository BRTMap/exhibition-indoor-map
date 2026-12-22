const pendingRefreshes = new WeakMap();

export function cancelMapLabelRefresh(map) {
  const timers = pendingRefreshes.get(map);
  if (!timers) return;

  timers.forEach(timer => clearTimeout(timer));
  pendingRefreshes.delete(map);
}

export function scheduleMapLabelRefresh(map) {
  if (!map) return;
  cancelMapLabelRefresh(map);

  const refresh = () => {
    for (const building of map.getBuildings?.() ?? []) {
      building.refreshLabelCollisions?.();
    }
    map.render?.();
  };

  // Language changes rebuild labels asynchronously. Retry for large floors on slower devices.
  const earlyRefresh = setTimeout(refresh, 100);
  const lateRefresh = setTimeout(() => {
    pendingRefreshes.delete(map);
    refresh();
  }, 1100);
  pendingRefreshes.set(map, [earlyRefresh, lateRefresh]);
}

export function setMapLanguage(map, language) {
  if (!map?.setLanguage || map.getLanguage?.() === language) return;

  map.setLanguage(language);
  scheduleMapLabelRefresh(map);
}
