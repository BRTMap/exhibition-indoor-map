import request from '@/api/request'

// 寻车查询
export function getCarByPlateNo(productId = '', plateNo = '') {
  return request(`/find-car/atom/products/${productId}/cars:getOne?plateNo=${encodeURIComponent(plateNo)}`)
}
