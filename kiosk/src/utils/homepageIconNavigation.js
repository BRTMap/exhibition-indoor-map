export function resolveHomepageIconTarget(item) {
  const linkUrl = String(item?.linkUrl || '').trim();
  if (!linkUrl) return {};

  if (item?.linkType === 2 || isExternalLink(linkUrl)) {
    return { externalUrl: linkUrl };
  }

  const target = parseInternalLink(linkUrl.replace(/^~+/, ''));
  const path = normalizePath(target.path);
  const query = normalizeRouteQuery(path, target.query);

  return {
    path,
    query: Object.keys(query).length ? query : undefined,
  };
}

export function isSameHomepageTarget(target, path, query = {}) {
  const targetPath = normalizePath(target?.path);
  const currentPath = normalizePath(path);
  if (!targetPath || targetPath !== currentPath) return false;

  if (targetPath === '/map') return true;

  const targetQuery = normalizeQuery(target?.query);
  return Object.keys(targetQuery).every(key => String(query?.[key] ?? '') === String(targetQuery[key]));
}

export function getDefaultHomepageTarget(items) {
  const allowedPaths = new Set(['/home', '/map', '/brand', '/search']);
  const targets = (Array.isArray(items) ? items : [])
    .map((item) => {
      const target = resolveHomepageIconTarget(item);
      return item?.linkType === 0 || !allowedPaths.has(target.path) ? null : target;
    })
    .filter(Boolean);

  return targets.find(target => normalizePath(target.path) === '/home') || { path: '/home' };
}

export function isFeaturedRouteQuery(query = {}) {
  return String(query.mode || '').toLowerCase() === 'featured'
    || String(query.pageType || '').toLowerCase() === 'featured'
    || String(query.tab || '').toLowerCase() === 'featured';
}

function parseInternalLink(linkUrl) {
  const hashPath = linkUrl.replace(/^\/?#/, '');
  const normalized = hashPath.startsWith('/') ? hashPath : `/${hashPath}`;
  const queryIndex = normalized.indexOf('?');
  const path = queryIndex >= 0 ? normalized.slice(0, queryIndex) : normalized;
  const queryString = queryIndex >= 0 ? normalized.slice(queryIndex + 1) : '';
  const query = {};

  new URLSearchParams(queryString).forEach((value, key) => {
    query[key] = value;
  });

  return { path, query };
}

function normalizePath(path) {
  const normalized = String(path || '').trim();
  if (!normalized) return '';

  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

function normalizeRouteQuery(path, query = {}) {
  if (path === '/map') {
    const normalized = { ...query };
    delete normalized.mode;
    delete normalized.pageType;
    delete normalized.tab;
    return normalized;
  }

  return query;
}

function normalizeQuery(query = {}) {
  return Object.fromEntries(
    Object.entries(query || {}).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  );
}

function isExternalLink(linkUrl) {
  return /^(https?:)?\/\//i.test(linkUrl);
}
