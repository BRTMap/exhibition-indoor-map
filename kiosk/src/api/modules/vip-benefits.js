import request from '@/api/request'

// Member benefits
export function getMemberBenefits(productId = '', mode = '') {
  return request(`/guide-screen/h5-template/product/${productId}/member-benefits/${mode}/list`)
}
