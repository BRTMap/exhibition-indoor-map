# Exhibition wayfinding kiosk · BRTMap

Find dining or amenities on the touchscreen. Plan a route and scan its QR code to continue on a phone.

**[Try the demo](https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/kiosk/index.html)** · **[Discuss exhibition maps on WeChat](../README.en.md#contact)** · [简体中文](README.md)

[BrightBeacon](https://brtbeacon.cn/next/about) · [Exhibition example](../README.en.md) · [Main repository](https://github.com/BRTMap/indoor-map-examples) · [Set up venue data](../README.en.md#setup) · [Kiosk API notes](https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/assets/exhibition-indoor-map/kiosk/docs/api.md)

Before running locally, configure `public/local-data/` in this app. Set `mobileMapUrl` in [public/config.js](public/config.js) to point to the mobile site.

Run these commands in the current directory with Node.js 22 and npm.

```sh
npm ci
npm run dev
```

Run `npm run build` to generate `dist/`. See the [home page](src/views/home/Index.vue) and [configuration](src/config.js).

## Usage and licensing

The original sample code in this app is licensed under the [Apache License 2.0](../LICENSE). SDKs, map data, online services and assets have separate terms. See the [repository licensing notes](../README.en.md#usage-and-licensing) and [NOTICE](../NOTICE).
