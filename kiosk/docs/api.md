# 本地数据字段与接口映射

> 应用读取本地项目元数据。使用产品 ID 的接口由 `src/api/snapshot.js` 转发到项目指定的 HTTPS 服务；其余列表和点位查询读取本地快照。

本文档只整理 `src/api/` 下已经封装的接口，不包含页面中未封装的 SDK 调用，也不补充代码里不存在的兜底接口。

## 请求封装

- 封装文件：`src/api/request.js`
- HTTP 客户端：`axios`
- 线上产品接口地址由 `public/local-data/project.json` 顶层的 `productApiOrigin` 指定。本地数据目录为 `public/local-data/`。
- 请求头：统一追加 `Content-Language`，值为当前 `i18n.global.locale`。
- 响应处理：响应拦截器直接返回 `response.data`。
- 错误处理：请求失败时返回 `Promise.reject(error.response?.data)`。

## 导出入口

入口文件：`src/api/index.js`

当前统一导出以下模块：

- `modules/comm.js`
- `modules/home.js`
- `modules/map.js`
- `modules/poi-detail.js`
- `modules/search.js`
- `modules/brand.js`
- `modules/findcar.js`
- `modules/vip-benefits.js`

## 公共配置类接口

来源文件：`src/api/modules/comm.js`

| 函数 | 方法 | 接口路径 | 参数 | 用途 |
|---|---|---|---|---|
| `getProject()` | 本地读取 | `local-data/project.json` | 无 | 获取项目入口信息 |
| `getProduct(productId)` | GET | `/guide-screen/h5-template/product/{productId}` | `productId`：产品 ID | 获取产品信息 |
| `getSystemConfig(productId)` | GET | `/guide-screen/h5-template/product/{productId}/system-config/config` | `productId`：产品 ID | 获取系统配置 |
| `getTraverConfig(productId, mode)` | GET | `/guide-screen/h5-template/product/{productId}/traver-config/{mode}/config` | `productId`：产品 ID；`mode`：屏幕模式，如 `TRA` | 获取横竖屏背景配置 |
| `getWeather(productId)` | GET | `/guide-screen/product/{productId}/weather/current` | `productId`：产品 ID | 获取当前天气信息 |
| `getMenus(productId, mode)` | GET | `/guide-screen/h5-template/product/{productId}/homepage-icon/{mode}/list` | `productId`：产品 ID；`mode`：屏幕模式 | 获取首页图标/底部菜单 |
| `getStandbyResources(productId, mode)` | GET | `/guide-screen/h5-template/product/{productId}/standby-resource/{mode}/list` | `productId`：产品 ID；`mode`：屏幕模式 | 获取待机资源列表 |
| `getStandbyConfig(productId, mode)` | GET | `/guide-screen/h5-template/product/{productId}/standby-config/{mode}/config` | `productId`：产品 ID；`mode`：屏幕模式 | 获取待机窗口配置 |
| `getScreenInfo(productId, id)` | GET | `/guide-screen/h5-template/product/{productId}/guide-screen/{id}` | `productId`：产品 ID；`id`：导引屏设备 ID | 获取导引屏设备信息 |
| `getMapConfig(productId, mode)` | GET | `/guide-screen/h5-template/product/{productId}/map-config/{mode}` | `productId`：产品 ID；`mode`：屏幕模式 | 获取地图配置 |
| `getOutdoorConfig(productId, mode)` | GET | `/guide-screen/h5-template/product/{productId}/domain-config/{mode}/config` | `productId`：产品 ID；`mode`：屏幕模式 | 获取室外/域名配置 |
| `getBuildingFloors(productId)` | GET | `/guide-screen/h5-template/product/{productId}/building/floors` | `productId`：产品 ID | 获取建筑楼层列表 |

使用位置：

- `appStore.js`：项目、产品、系统配置、背景、待机资源、待机配置、导引屏设备信息。
- `footerStore.js`：首页图标/底部菜单。
- `headerStore.js`：天气信息。
- `search/Index.vue`：建筑楼层列表。

## 首页接口

来源文件：`src/api/modules/home.js`

| 函数 | 方法 | 接口路径 | 参数 | 用途 |
|---|---|---|---|---|
| `getAdvertiseResources(productId, mode)` | GET | `/guide-screen/h5-template/product/{productId}/advertise-resource/{mode}/list` | `productId`：产品 ID；`mode`：屏幕模式 | 获取首页广告资源 |

使用位置：

- `home/Index.vue`

## 地图精选接口

来源文件：`src/api/modules/map.js`

| 函数 | 方法 | 接口路径 | 参数 | 请求体 | 用途 |
|---|---|---|---|---|---|
| `getFeaturedFilterOptions(projectId, buildingId, key)` | GET | `/map-poi/{projectId}/{buildingId}/public/hot/selected/{key}` | `projectId`：项目 ID；`buildingId`：建筑 ID；`key`：精选分类标识 | 无 | 获取地图页精选筛选项 |
| `getFeaturedPoiList(projectId, buildingId, data)` | POST | `/map-poi/{projectId}/{buildingId}/public/hot/search/poi` | `projectId`：项目 ID；`buildingId`：建筑 ID | `data` 原样作为请求体传入 | 获取地图页精选 POI 列表 |

使用位置：

- `map/components/featured-layer/Index.vue`

## POI 详情接口

来源文件：`src/api/modules/poi-detail.js`

| 函数 | 方法 | 接口路径 | 参数 | 用途 |
|---|---|---|---|---|
| `getPoiDetail(projectId, buildingId, poiId)` | GET | `/map-poi/{projectId}/{buildingId}/search/poi/{poiId}` | `projectId`：项目 ID；`buildingId`：建筑 ID；`poiId`：POI ID | 获取 POI 详情 |

使用位置：

- `poi-detail/Index.vue`

## 搜索接口

来源文件：`src/api/modules/search.js`

| 函数 | 方法 | 接口路径 | 参数 | 请求体 | 用途 |
|---|---|---|---|---|---|
| `searchPois(projectId, data)` | POST | `/map-nav/es/projects/{projectId}/pois:search` | `projectId`：项目 ID | `data` 原样作为请求体传入 | 搜索 POI |

使用位置：

- `search/Index.vue`

## 品牌导购接口

来源文件：`src/api/modules/brand.js`

| 函数 | 方法 | 接口路径 | 参数 | 请求体 | 用途 |
|---|---|---|---|---|---|
| `getBrandFilterOptions(projectId, buildingId, key = '3')` | GET | `/map-poi/{projectId}/{buildingId}/public/hot/selected/{key}` | `projectId`：项目 ID；`buildingId`：建筑 ID；`key`：品牌导购分类标识，默认 `3` | 无 | 获取品牌导购筛选项 |
| `getBrandPoiList(projectId, buildingId, data = {})` | POST | `/map-poi/{projectId}/{buildingId}/public/hot/v2/search/poi` | `projectId`：项目 ID；`buildingId`：建筑 ID | `{ ...data, tml: 'guide-screen-tra' }` | 获取品牌导购 POI 列表 |

使用位置：

- `brand/Index.vue`

## 寻车接口

来源文件：`src/api/modules/findcar.js`

| 函数 | 方法 | 接口路径 | 参数 | 用途 |
|---|---|---|---|---|
| `getCarByPlateNo(productId, plateNo)` | GET | `/find-car/atom/products/{productId}/cars:getOne?plateNo={plateNo}` | `productId`：产品 ID；`plateNo`：车牌号，代码中会通过 `encodeURIComponent` 编码 | 根据车牌号查询车辆 |

使用位置：

- `findcar/Index.vue`

## 会员权益接口

来源文件：`src/api/modules/vip-benefits.js`

| 函数 | 方法 | 接口路径 | 参数 | 用途 |
|---|---|---|---|---|
| `getMemberBenefits(productId, mode)` | GET | `/guide-screen/h5-template/product/{productId}/member-benefits/{mode}/list` | `productId`：产品 ID；`mode`：屏幕模式 | 获取会员权益列表 |

使用位置：

- `vip-benefits/Index.vue`

## 统一参数说明

| 参数 | 来源/含义 |
|---|---|
| `productId` | 产品 ID，项目启动后从项目应用信息中匹配 `Config.baseCode` 得到。 |
| `projectId` | 项目 ID，来自项目信息。 |
| `buildingId` | 建筑 ID，来自产品信息或项目建筑信息。 |
| `mode` | 屏幕模式，默认配置为 `Config.baseMode`，当前默认值为 `TRA`。 |
| `id` | 导引屏设备 ID，默认来自 `Config.baseScreenId`。 |
| `key` | 热门/精选分类标识，品牌页默认 `3`，地图精选页通常来自 `Config.mapFeaturedUniqueKey`。 |

## 响应约定

`src/api/request.js` 会直接返回后端响应体。当前页面和 store 通常按以下结构读取：

```js
{
  code,
  message,
  msg,
  result
}
```

业务代码在使用接口结果时应以真实 `result` 为准，不应在接口层补兜底假数据。

## 维护说明

- 新增接口时，优先在 `src/api/modules/` 下按业务模块封装，再从 `src/api/index.js` 统一导出。
- 如果接口返回结构变化，应同步更新本文档对应模块。
- 如果新增 API 数据接入页面，页面侧需要补齐加载中和空数据占位状态。
