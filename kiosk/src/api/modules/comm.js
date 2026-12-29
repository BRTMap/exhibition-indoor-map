import request from '@/api/request';
import { getProject } from '../snapshot';
export { getProject };

// 产品信息
export function getProduct(productId = "") {
  return request(`/guide-screen/h5-template/product/${productId}`)
}
// 系统设置
export function getSystemConfig(productId = "") {
  return request(`/guide-screen/h5-template/product/${productId}/system-config/config`)
}
// Background image config
export function getTraverConfig(productId = "", mode = "") {
  return request(`/guide-screen/h5-template/product/${productId}/traver-config/${mode}/config`)
}
// 获取天气信息
export function getWeather(productId = "") {
  return request(`/guide-screen/product/${productId}/weather/current`)
}
// 首页图标/菜单
export function getMenus(productId = "", mode = "") {
  return request(`/guide-screen/h5-template/product/${productId}/homepage-icon/${mode}/list`)
}
// 待机资源
export function getStandbyResources(productId = "", mode = "") {
  return request(`/guide-screen/h5-template/product/${productId}/standby-resource/${mode}/list`)
}
// 待机窗口配置
export function getStandbyConfig(productId = "", mode = "") {
  return request(`/guide-screen/h5-template/product/${productId}/standby-config/${mode}/config`)
}
// 获取机器屏位置信息
export function getScreenInfo(productId = "", id = "") {
  return request(`/guide-screen/h5-template/product/${productId}/guide-screen/${id}`)
}
// 地图配置
export async function getMapConfig(productId = "", mode = "") {
  const response = await request(`/guide-screen/h5-template/product/${productId}/map-config/${mode}`);
  const { building } = (await getProject()).result;
  const map = response?.result;
  if (map && !building.floors.some(f => f.floorId === map.initFloorId)) {
    map.initFloorId = building.initFloorId;
    map.floorInitZoom = [];
  }
  return response;
}
// 室外配置
export function getOutdoorConfig(productId = "", mode = "") {
  return request(`/guide-screen/h5-template/product/${productId}/domain-config/${mode}/config`)
}
// 获取建筑楼层
export async function getBuildingFloors() {
  const { result } = await getProject();
  return { code: 0, result: result.building.floors };
}
