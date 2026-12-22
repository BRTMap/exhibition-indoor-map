const indexPrefix = 'brt-standby-retention-v1:';

export function withStandbyCacheLock(name, task) {
  return globalThis.navigator.locks?.request(name, task) ?? task();
}

function openIndex(namespace) {
  const key = indexPrefix + namespace;
  const storage = globalThis.localStorage;
  const raw = storage.getItem(key);
  const index = raw ? JSON.parse(raw) : { playlists: {}, retired: [] };
  return { index, save: () => storage.setItem(key, JSON.stringify(index)) };
}

function referencedMedia(index) {
  return new Set(Object.values(index.playlists).flat());
}

export async function recordStandbyPlaylist(namespace, playlist, keys, isCurrent) {
  return withStandbyCacheLock(indexPrefix + namespace, () => {
    if (!isCurrent()) return [];

    const { index, save } = openIndex(namespace);
    const previous = index.playlists[playlist] ?? [];
    index.playlists[playlist] = keys;
    const referenced = referencedMedia(index);
    index.retired = [...new Set([...index.retired, ...previous])].filter(key => !referenced.has(key));
    save();
    return index.retired;
  });
}

export function removeRetiredStandbyMedia(cache, key) {
  return withStandbyCacheLock(indexPrefix + cache.namespace, async () => {
    const { index } = openIndex(cache.namespace);
    if (!index.retired.includes(key) || referencedMedia(index).has(key)) return;

    await cache.remove(key);
    // Storage may have changed during deletion in browsers without Web Locks.
    const latest = openIndex(cache.namespace);
    latest.index.retired = latest.index.retired.filter(retired => retired !== key);
    latest.save();
  });
}
