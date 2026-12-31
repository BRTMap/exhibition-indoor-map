# 会展横屏导引屏 · BRTMap

在触摸屏查餐饮和服务设施，规划路线后扫码带到手机。

**[在线体验](https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/kiosk/index.html)** · **[微信咨询展会导览](../README.md#联系方式)** · [English](README.en.md)

[智石科技](https://brtbeacon.cn/next/about) · [会展示例](../README.md) · [返回主仓库](https://github.com/BRTMap/indoor-map-examples) · [准备授权数据](../README.md#setup) · [导引屏接口说明](https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/assets/exhibition-indoor-map/kiosk/docs/api.md)

本地运行前，请在当前应用下配置 `public/local-data/`。手机站地址由 [public/config.js](public/config.js) 中的 `mobileMapUrl` 指定。

导引屏横屏项目，基于 Vue 3 + Vite + JavaScript 开发。

## 必要运行环境

- Node.js：`^20.9.0 || >=22.0.0`，支持 Node 20.11 等版本。
- npm：随 Node.js 安装即可，当前项目使用 `package-lock.json` 锁定依赖版本。
- 浏览器：建议使用 Chrome 或 Chromium 内核浏览器。
- 网络：运行时需要访问项目配置的接口服务和 BRT 地图相关 CDN/API。

## 技术栈

- 构建工具：Vite `^6.4.6`
- 前端框架：Vue `^3.5.38`
- 路由：Vue Router `^4.6.4`
- 状态管理：Pinia `^3.0.4`
- HTTP 请求：Axios `^0.24.0`
- 样式：Less `4.2.2`、PostCSS、Autoprefixer、postcss-pxtorem
- 轮播：Swiper `^12.2.0`
- 二维码：qrcode `^1.5.4`
- 工具库：brt-utils `^1.2.4-beta2`
- 地图能力：BRT Map、BRT Location、BRT Navigation，通过运行时 CDN 配置加载。
- 代码检查：ESLint `^9.0.0`、eslint-plugin-vue `^10.0.0`

## 安装与运行

```bash
npm ci
npm run dev
```


## 构建与预览

```bash
npm run build
npm run preview
```

## 代码检查

```bash
npm run lint
```

当前 `lint` 命令会执行 `eslint . --fix`，会自动修改可修复的格式或规则问题。

## 运行时配置

默认配置文件：

- `src/config.js`

可覆盖的运行时配置文件：

- `public/config.js`

常用配置项：

- `serviceURL`：本地数据配置。线上产品接口地址取自 `public/local-data/project.json` 顶层的 `productApiOrigin`。
- `baseMode`：屏幕模式，默认 `TRA`。
- `baseCode`：基础应用代码，默认 `guide-screen`。
- `baseScreenId`：导引屏设备 ID。
- `cdns.map.sdk`：BRT Map SDK 地址。
- `cdns.location.sdk`：BRT Location SDK 地址。
- `cdns.navigation.sdk`：BRT Navigation SDK 地址。

## 目录结构

```text
src/
  api/          接口请求封装
  assets/       静态资源
  brtmap/       BRT 地图、定位、导航封装
  components/   通用组件
  config.js     默认运行配置
  i18n/         多语言能力
  pinia/        状态管理
  router/       路由配置
  styles/       全局样式
  utils/        工具函数
  views/        页面
```

## 使用与授权

本应用的原创示例源码采用 [Apache License 2.0](../LICENSE)。SDK、地图数据、在线服务及素材等另有授权条款。详见[仓库授权说明](../README.md#使用与授权)和 [NOTICE](../NOTICE)。
