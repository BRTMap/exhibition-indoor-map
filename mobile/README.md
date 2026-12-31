# 会展手机端导览 · BRTMap

搜索展位、展厅或出入口，试搜「1号馆」并查看所在楼层。

**[在线体验](https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/mobile/index.html)** · **[微信咨询展会导览](../README.md#联系方式)** · [English](README.en.md)

[智石科技](https://brtbeacon.cn/next/about) · [会展示例](../README.md) · [返回主仓库](https://github.com/BRTMap/indoor-map-examples) · [准备授权数据](../README.md#setup)

本地运行前，请在当前应用下配置 `public/local-data/`。

使用 Node.js 22 和 npm，在当前目录执行以下命令。

```sh
npm ci
npm run dev
```

使用 `npm run build` 生成 `dist/`。可从[首页](src/views/home/Index.vue)和[运行配置](src/config.js)开始阅读。

## 使用与授权

本应用的原创示例源码采用 [Apache License 2.0](../LICENSE)。SDK、地图数据、在线服务及素材等另有授权条款。详见[仓库授权说明](../README.md#使用与授权)和 [NOTICE](../NOTICE)。
