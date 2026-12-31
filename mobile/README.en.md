# Mobile exhibition guide · BRTMap

Find a booth, hall or entrance. Try 1号馆 (Hall 1) and check the floor.

**[Try the demo](https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/mobile/index.html)** · **[Discuss exhibition maps on WeChat](../README.en.md#contact)** · [简体中文](README.md)

[BrightBeacon](https://brtbeacon.cn/next/about) · [Exhibition example](../README.en.md) · [Main repository](https://github.com/BRTMap/indoor-map-examples) · [Set up venue data](../README.en.md#setup)

Before running locally, configure `public/local-data/` in this app.

Run these commands in the current directory with Node.js 22 and npm.

```sh
npm ci
npm run dev
```

Run `npm run build` to generate `dist/`. See the [home page](src/views/home/Index.vue) and [configuration](src/config.js).

## Usage and licensing

The original sample code in this app is licensed under the [Apache License 2.0](../LICENSE). SDKs, map data, online services and assets have separate terms. See the [repository licensing notes](../README.en.md#usage-and-licensing) and [NOTICE](../NOTICE).
