const workerFile = 'standby-media-sw.js';
const cacheName = 'brt-standby-mobile-v1';
const mediaPath = '__brt-standby-media__/';
const chunkSize = 2 * 1024 * 1024;

export function isMobileStandbyEnvironment() {
  const { userAgent, userAgentData, platform, maxTouchPoints } = globalThis.navigator;
  return userAgentData?.mobile === true
    || /Android|iPhone|iPad|iPod|Mobile|TBS\//i.test(userAgent)
    || (platform === 'MacIntel' && maxTouchPoints > 1);
}

function waitForWorker(serviceWorker, scriptUrl) {
  const controlsPage = () => serviceWorker.controller?.scriptURL === scriptUrl;
  if (controlsPage()) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const timeout = globalThis.setTimeout(() => {
      serviceWorker.removeEventListener('controllerchange', handleChange);
      reject(new Error('Standby media worker did not take control'));
    }, 6000);

    function handleChange() {
      if (!controlsPage()) return;
      globalThis.clearTimeout(timeout);
      serviceWorker.removeEventListener('controllerchange', handleChange);
      resolve();
    }

    serviceWorker.addEventListener('controllerchange', handleChange);
    handleChange();
  });
}

async function streamIntoCache(cache, mediaUrl, source) {
  const response = await fetch(source);
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || '';
  if (response.status !== 200 || !response.body || type === 'text/html' || type === 'application/json') {
    await response.body?.cancel();
    throw new Error('Invalid standby media response');
  }

  const randomBytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const revision = Array.from(randomBytes, byte => byte.toString(16).padStart(2, '0')).join('');
  const chunkUrl = index => `${mediaUrl}/${revision}/${index}`;
  const reader = response.body.getReader();
  const buffer = new Uint8Array(chunkSize);
  let index = 0;
  let buffered = 0;
  let size = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;

      for (let offset = 0; offset < value.length;) {
        const count = Math.min(buffer.length - buffered, value.length - offset);
        buffer.set(value.subarray(offset, offset + count), buffered);
        buffered += count;
        offset += count;
        if (buffered === buffer.length) {
          await cache.put(chunkUrl(index), new globalThis.Response(buffer));
          index++;
          buffered = 0;
        }
      }
    }

    if (!size) throw new Error('Empty standby media');
    if (buffered) {
      await cache.put(chunkUrl(index), new globalThis.Response(buffer.subarray(0, buffered)));
      index++;
    }
    // Publish the manifest only after every chunk is readable.
    const manifest = new globalThis.Response(JSON.stringify({ revision, type, size, chunkSize }));
    await cache.put(`${mediaUrl}/manifest`, manifest);
    return { url: mediaUrl };
  } catch (error) {
    await reader.cancel().catch(() => {});
    for (let written = 0; written < index; written++) {
      await cache.delete(chunkUrl(written)).catch(() => {});
    }
    throw error;
  } finally {
    reader.releaseLock();
  }
}

export async function openMobileStandbyCache() {
  const { serviceWorker } = globalThis.navigator;
  if (!serviceWorker || !globalThis.caches) throw new Error('Mobile standby cache unavailable');

  const scriptUrl = new globalThis.URL(workerFile, document.baseURI).href;
  const registration = await serviceWorker.register(scriptUrl);
  await waitForWorker(serviceWorker, scriptUrl);
  const cache = await globalThis.caches.open(cacheName);
  const base = new globalThis.URL(mediaPath, registration.scope);
  const mediaUrl = key => new globalThis.URL(key, base).href;

  async function read(key) {
    const url = mediaUrl(key);
    const manifest = await cache.match(`${url}/manifest`);
    return manifest ? { url } : null;
  }

  return {
    namespace: cacheName + ':' + registration.scope,
    read,
    async download(key, source) {
      return await read(key) ?? streamIntoCache(cache, mediaUrl(key), source);
    },
    async remove(key) {
      const prefix = mediaUrl(key) + '/';
      const manifest = prefix + 'manifest';
      await cache.delete(manifest);
      const chunks = (await cache.keys()).filter(request => request.url.startsWith(prefix));
      await Promise.all(chunks.map(request => cache.delete(request)));
    },
  };
}
