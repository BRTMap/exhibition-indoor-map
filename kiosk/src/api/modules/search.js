import request from '@/api/request'

// POI搜索
export function searchPois(projectId = "", data = {}) {
  return request({
    url: `/map-nav/es/projects/${projectId}/pois:search`,
    method: 'post',
    livePoiSearch: data.key === '餐饮' || data.key === '服务',
    data
  })
}

// 鎼滅储璇嶆潯
export function getSearchTerms(projectId = "") {
  return request(`/map-nav/atom/projects/${projectId}/search-terms`)
}

export async function searchPoiRegions(projectId, params) {
  const regions = new Map();
  const pageSize = 100;
  let pageNo = 0;
  let pageTotal;
  do {
    const response = await searchPois(projectId, { ...params, pageNo, pageSize });
    const result = response?.result;
    if (response?.code !== 0 || !Array.isArray(result?.content)) {
      throw new Error(response?.message || "POI search failed");
    }

    for (const poi of result.content) {
      const { REGION_ID, REGION_NAME, REGION_EN, FLOOR_ID, FLOOR_NAME } = poi;
      if (!REGION_ID || !REGION_NAME) continue;
      if (!regions.has(REGION_NAME)) {
        regions.set(REGION_NAME, { name: REGION_NAME, nameEn: REGION_EN, regionIds: [], floors: [] });
      }
      const region = regions.get(REGION_NAME);
      if (!region.regionIds.includes(REGION_ID)) region.regionIds.push(REGION_ID);
      if (FLOOR_ID && !region.floors.some(floor => floor.id === FLOOR_ID)) {
        region.floors.push({ id: FLOOR_ID, name: FLOOR_NAME });
      }
    }
    pageTotal = result.pageTotal;
    pageNo += 1;
  } while (pageNo < pageTotal);
  return [...regions.values()];
}
