import request from '@/api/request'

// 广告资源
export function getAdvertiseResources(productId = "", mode = "") {
  return request(`/guide-screen/h5-template/product/${productId}/advertise-resource/${mode}/list`)
}
