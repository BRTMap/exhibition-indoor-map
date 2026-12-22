/* global self, caches, Response, URL, ReadableStream */
const cacheName = 'brt-standby-mobile-v1';
const mediaBase = new URL('__brt-standby-media__/', self.registration.scope);

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' && request.method !== 'HEAD') return;
  const url = new URL(request.url);
  if (url.origin !== mediaBase.origin || !url.pathname.startsWith(mediaBase.pathname)) return;
  if (!/^[a-f0-9]{64}$/.test(url.pathname.slice(mediaBase.pathname.length))) return;
  event.respondWith(serveMedia(request, mediaBase.origin + url.pathname));
});

function getByteRange(header, size) {
  const match = header && /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match) return { start: 0, end: size - 1, partial: false };

  const [, first, last] = match;
  if (!first && (!last || Number(last) === 0)) return null;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  if (start > end) return null;
  return { start, end, partial: true };
}

async function serveMedia(request, mediaUrl) {
  try {
    const cache = await caches.open(cacheName);
    const manifest = await cache.match(`${mediaUrl}/manifest`);
    if (!manifest) return new Response(null, { status: 404 });
    const { revision, size, type, chunkSize } = await manifest.json();
    const range = getByteRange(request.headers.get('range'), size);
    if (!range) {
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${size}`, 'Accept-Ranges': 'bytes' },
      });
    }

    const { start, end, partial } = range;
    let position = start;
    const headers = {
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
      'Content-Length': String(end - start + 1),
      'Content-Type': type || 'application/octet-stream',
    };
    if (partial) headers['Content-Range'] = `bytes ${start}-${end}/${size}`;

    const body = request.method === 'HEAD' ? null : new ReadableStream({
      async pull(controller) {
        const index = Math.floor(position / chunkSize);
        const chunk = await cache.match(`${mediaUrl}/${revision}/${index}`);
        if (!chunk) throw new Error('Standby media chunk missing');
        const data = await chunk.arrayBuffer();
        const offset = position % chunkSize;
        const length = Math.min(data.byteLength - offset, end - position + 1);
        if (length <= 0) throw new Error('Invalid standby media chunk');
        controller.enqueue(new Uint8Array(data, offset, length));
        position += length;
        if (position > end) controller.close();
      },
    });

    return new Response(body, { status: partial ? 206 : 200, headers });
  } catch {
    return new Response(null, { status: 503 });
  }
}
