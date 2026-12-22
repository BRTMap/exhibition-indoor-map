import request from '@/api/request'

const requestCacheDuration = 5 * 60 * 1000
const poiDetailCache = new Map()
// POI详情
export function getPoiDetail(projectId = "", buildingId = "", poiId = "") {
  const cacheKey = `${projectId}:${buildingId}:${poiId}`
  const cached = poiDetailCache.get(cacheKey)
  if (cached && Date.now() - cached.createdAt < requestCacheDuration) return cached.task

  const entry = {
    createdAt: Date.now(),
    task: request(`/map-poi/${projectId}/${buildingId}/search/poi/${poiId}`),
  }
  poiDetailCache.set(cacheKey, entry)
  entry.task.catch(() => {
    if (poiDetailCache.get(cacheKey) === entry) poiDetailCache.delete(cacheKey)
  })
  return entry.task
}
