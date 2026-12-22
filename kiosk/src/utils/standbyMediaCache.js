import { isMobileStandbyEnvironment, openMobileStandbyCache } from './mobileStandbyCache';
import { recordStandbyPlaylist, removeRetiredStandbyMedia, withStandbyCacheLock } from './standbyCacheRetention';

const directoryName = 'brt-standby-media-v1';
const headerSize = 256;
const downloads = new Map();

async function getCacheKey(url) {
  const bytes = new globalThis.TextEncoder().encode(url);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function readCachedMedia(directory, key) {
  try {
    const handle = await directory.getFileHandle(key);
    const file = await handle.getFile();
    if (file.size <= headerSize) return null;

    // The MIME type and file body are committed together, including for extensionless URLs.
    const type = (await file.slice(0, headerSize).text()).trim();
    return { blob: file.slice(headerSize, file.size, type), modified: file.lastModified };
  } catch (error) {
    if (error.name === 'NotFoundError') return null;
    throw error;
  }
}

async function downloadMedia(directory, key, url) {
  const cached = await readCachedMedia(directory, key);
  if (cached) return cached;

  const handle = await directory.getFileHandle(key, { create: true });
  const writer = await handle.createWritable();
  try {
    const response = await fetch(url);
    const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || '';
    if (response.status !== 200 || !response.body || type === 'text/html' || type === 'application/json') {
      await response.body?.cancel();
      throw new Error('Invalid standby media response');
    }

    const header = new Uint8Array(headerSize).fill(32);
    header.set(new globalThis.TextEncoder().encode(type).subarray(0, headerSize));
    await writer.write(header);
    await response.body.pipeTo(writer);
  } catch (error) {
    await writer.abort().catch(() => {});
    throw error;
  }

  const media = await readCachedMedia(directory, key);
  if (!media) throw new Error('Empty standby media');
  return media;
}

function getOrDownloadMedia(cache, key, url) {
  const lock = cache.namespace + ':media:' + key;
  if (!downloads.has(lock)) {
    const task = withStandbyCacheLock(lock, () => cache.download(key, url));
    downloads.set(lock, task.finally(() => downloads.delete(lock)));
  }
  return downloads.get(lock);
}

async function releaseCachedMedia(cache, key) {
  const lock = cache.namespace + ':media:' + key;
  await downloads.get(lock)?.catch(() => {});
  await withStandbyCacheLock(lock, () => removeRetiredStandbyMedia(cache, key));
}

async function openOpfsStandbyCache() {
  const root = await globalThis.navigator.storage.getDirectory();
  const directory = await root.getDirectoryHandle(directoryName, { create: true });
  return {
    namespace: directoryName,
    read: key => readCachedMedia(directory, key),
    download: (key, url) => downloadMedia(directory, key, url),
    async remove(key) {
      try {
        await directory.removeEntry(key);
      } catch (error) {
        if (error.name !== 'NotFoundError') throw error;
      }
    },
  };
}

async function describeSource(source) {
  let url;
  try {
    url = new globalThis.URL(source, document.baseURI);
  } catch {
    return { source };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { source };
  try {
    return { source, key: await getCacheKey(url.href), url: url.href };
  } catch {
    return { source, cacheKeyFailed: true };
  }
}

export async function prepareStandbyMedia(urls, onReady, isCurrent, playlist) {
  let cache;
  try {
    cache = await (isMobileStandbyEnvironment() ? openMobileStandbyCache() : openOpfsStandbyCache());
  } catch {
    if (isCurrent()) urls.forEach(url => onReady(url, null));
    return;
  }

  const entries = await Promise.all(urls.map(describeSource));
  if (!isCurrent()) return;

  if (playlist && !entries.some(entry => entry.cacheKeyFailed)) {
    const keys = [...new Set(entries.map(entry => entry.key).filter(Boolean))];
    const retired = await recordStandbyPlaylist(cache.namespace, playlist, keys, isCurrent).catch(() => []);
    void Promise.allSettled(retired.map(key => releaseCachedMedia(cache, key)));
  }

  // Make existing files available before waiting for any large downloads.
  const pending = await Promise.all(entries.map(async entry => {
    const { source, key } = entry;
    try {
      if (key) {
        const cached = await cache.read(key);
        if (!cached) return entry;
        if (isCurrent()) onReady(source, cached);
        return null;
      }
    } catch {
      // The original URL remains usable when the local cache cannot be read.
    }
    if (isCurrent()) onReady(source, null);
    return null;
  }));

  for (const entry of pending) {
    if (!isCurrent()) return;
    if (!entry) continue;

    const media = await getOrDownloadMedia(cache, entry.key, entry.url).catch(() => null);
    if (isCurrent()) onReady(entry.source, media);
  }
}
