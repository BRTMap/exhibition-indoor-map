import request from '@/api/request'
import Config from '@/config'

const isAbsoluteURL = (url = '') => /^(https?:)?\/\//.test(url)
const requestCacheDuration = 5 * 60 * 1000
const featuredFilterOptionsCache = new Map()

function getCachedRequest(cache, key, requestFactory) {
  const cached = cache.get(key)
  if (cached && Date.now() - cached.createdAt < requestCacheDuration) return cached.task

  const entry = {
    createdAt: Date.now(),
    task: Promise.resolve().then(requestFactory),
  }
  cache.set(key, entry)
  entry.task.catch(() => {
    if (cache.get(key) === entry) cache.delete(key)
  })
  return entry.task
}

// Featured filter options
export function getFeaturedFilterOptions(projectId, buildingId, key) {
  const cacheKey = `${projectId}:${buildingId}:${key}`
  return getCachedRequest(featuredFilterOptionsCache, cacheKey, () => (
    request(`/map-poi/${projectId}/${buildingId}/public/hot/selected/${key}`)
  ))
}

// Featured POI list
export function getFeaturedPoiList(projectId, buildingId, data) {
  return request({
    url: `/map-poi/${projectId}/${buildingId}/public/hot/search/poi`,
    method: 'post',
    data,
  })
}

export function getMapModels(buildingId = '', updateTime = Date.now()) {
  if (!buildingId) return Promise.resolve([])

  const fileURL = Config.filesURL || Config.cdns?.map?.api?.fileURL || '//files.brtmap.com'
  const environment = window.location.hostname.includes('b-test') ? 't' : 'p'
  const timestamp = updateTime ?? Date.now()
  const url = `${fileURL}/resource/editor/${encodeURIComponent(buildingId)}/model/${environment}/map-models.json?t=${timestamp}`

  return request(url).then((response) => (response?.records || []).map((item) => ({
    ...item,
    buildingID: item.buildingID || buildingId,
    model_url: item.model_url && !isAbsoluteURL(item.model_url)
      ? `${fileURL}/${item.model_url.replace(/^\/+/, '')}`
      : item.model_url,
  })))
}
