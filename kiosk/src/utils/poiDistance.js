export function readFiniteNumber(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function readCoordinate(source, keys) {
  for (const key of keys) {
    const number = readFiniteNumber(source?.[key]);
    if (number !== null) return number;
  }
  return null;
}

export function getPlanarPoint(source) {
  const x = readCoordinate(source, ['LABEL_X', 'labelX', 'x', 'X']);
  const y = readCoordinate(source, ['LABEL_Y', 'labelY', 'y', 'Y']);
  return x === null || y === null ? null : { x, y };
}

export function getLngLatPoint(source) {
  const lng = readCoordinate(source, ['lng', 'LNG', 'longitude', 'LONGITUDE']);
  const lat = readCoordinate(source, ['lat', 'LAT', 'latitude', 'LATITUDE']);
  return lng === null || lat === null ? null : { lng, lat };
}

export function formatPoiDistance(distance, unit) {
  if (!Number.isFinite(distance) || distance < 0) return '';
  return String(Math.max(1, Math.round(distance))) + unit;
}

export function formatReportedPoiDistance(screenInfo, poi, unit) {
  if (!getPlanarPoint(screenInfo) && !getLngLatPoint(screenInfo)) return '';

  const distance = readFiniteNumber(poi?.DISTANCE) ?? readFiniteNumber(poi?.distance);
  return formatPoiDistance(distance, unit);
}
