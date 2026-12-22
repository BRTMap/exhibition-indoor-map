import QRCode from 'qrcode';

export function createSyncQrcode(url = '') {
  if (typeof url !== 'string' || !url) return Promise.resolve('');

  return QRCode.toDataURL(url, {
    type: 'image/png',
    margin: 4,
  });
}

export async function createMapSyncQrcode({ address, type, poiId, start, routeMode }) {
  if (!address || !poiId) return '';

  const [url] = address.split('#', 1);
  const query = new URLSearchParams({ type, poiId, t: Date.now(), ...start });
  if (routeMode) query.set('routeMode', routeMode);
  return createSyncQrcode(`${url}#/map?${query}`);
}
