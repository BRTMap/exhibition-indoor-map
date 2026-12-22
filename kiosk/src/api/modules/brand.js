import request from '@/api/request'

const brandTemplate = 'guide-screen-tra'

// 品牌导购筛选项
export function getBrandFilterOptions(projectId = '', buildingId = '', key = '3') {
  return request(`/map-poi/${projectId}/${buildingId}/public/hot/selected/${key}`)
}

// 品牌导购POI列表
export function getBrandPoiList(projectId = '', buildingId = '', data = {}, config = {}) {
  return request({
    url: `/map-poi/${projectId}/${buildingId}/public/hot/v2/search/poi`,
    method: 'post',
    ...config,
    data: {
      ...data,
      tml: brandTemplate,
    },
  })
}
