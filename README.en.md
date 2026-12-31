# Exhibition maps and booth search · BRTMap

Visitors can find a booth on their phone or scan a route from the entrance kiosk to continue on mobile.

**[Find a booth](https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/mobile/index.html)** · **[Try the kiosk](https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/kiosk/index.html)** · **[Discuss exhibition maps on WeChat](#contact)** · [Integration](#setup) · [简体中文](README.md)

> **Try it**　Search for 1号馆 (Hall 1) or a booth number on mobile. On the kiosk, choose a dining spot, plan a route and scan the code on the route panel.

| Exhibition map | Scan for mobile | Scan for kiosk |
| :---: | :---: | :---: |
| <a href="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/mobile/index.html"><img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/assets/exhibition-indoor-map/docs/demos/exhibition-mobile.jpg" alt="Exhibition guide" width="142"></a> | <a href="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/mobile/index.html"><img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/readme/qr/exhibition-indoor-map-mobile-brtmap.png" alt="Exhibition guide demo QR" width="144"></a> | <a href="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/kiosk/index.html"><img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/readme/qr/exhibition-indoor-map-kiosk-brtmap.png" alt="Exhibition kiosk demo QR" width="144"></a> |

**Selected BrightBeacon partners** · [More partners](https://brtbeacon.cn/next/about#partners)

<table>
  <tr>
    <td align="center" width="25%"><img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/readme/partners/shenzhen-world.png" width="110" alt="Shenzhen World Exhibition and Convention Center"></td>
    <td align="center" width="25%"><img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/readme/partners/brand-38.png" width="110" alt="Yantai Bajiaowan International Convention and Exhibition Center"></td>
    <td align="center" width="25%"><img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/readme/partners/brand-39.png" width="110" alt="CHINAPLAS 2023"></td>
    <td align="center" width="25%"><img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/readme/partners/brand-42.png" width="110" alt="South China Book Festival"></td>
  </tr>
</table>

[BrightBeacon](https://brtbeacon.cn/next/about) · [Exhibition solutions](https://brtbeacon.cn/next/solution/exhibition) · [All 9 demos](https://github.com/BRTMap/indoor-map-examples/blob/main/README.en.md#demos)

## How do visitors take a route with them?

The codes above open the apps. To continue a route on your phone, scan the code generated after planning and check both endpoints.

When an event changes, check booth numbers against mapped locations. The entrance kiosk provides a fixed start for visitors without live phone positioning.

<a name="setup"></a>

## Use your own venue

Verify your building ID and map token in the [BRT Open Platform](https://open.brtmap.com) under 建筑与地图 → 建筑管理.

Configure the kiosk floor, coordinates and screen ID. Match booth numbers to hall POIs. Change `mobileMapUrl` in [kiosk/public/config.js](kiosk/public/config.js) when deploying the mobile site. It overrides the [default configuration](kiosk/src/config.js). Scan a route and check both endpoints and floors.

[Map API](https://help.brtmap.com/docs/js/brtmap/BRTMAP.html) · [Positioning](https://help.brtmap.com/docs/js/brtloc/BRTLOC.html) · [SDK playground](https://help.brtmap.com/online-example-threejs/index.html) · [BrightBeacon](https://brtbeacon.cn/)

If you need a project configuration, try the live demo or [request evaluation access](#contact).

## Run locally

Use Node.js 22 and npm. Choose an app and run its commands from the repository root.

### [Mobile](mobile/)

```sh
cd mobile
npm ci
npm run dev
```

### [Landscape kiosk](kiosk/)

```sh
cd kiosk
npm ci
npm run dev -- --port 5174
```

Run `npm run build` in the app directory to generate `dist/` and `npm run preview` to preview the build.

## Source guide

| Source | What to look for |
| --- | --- |
| [mobile/src/views/home/Index.vue](mobile/src/views/home/Index.vue) | Find mobile shortcuts for booths, halls and amenities. |
| [mobile/src/modules/search/Index.vue](mobile/src/modules/search/Index.vue) | Trace keyword queries and result selection. |
| [kiosk/src/views/search/Index.vue](kiosk/src/views/search/Index.vue) | Follow keyword searches, pagination and place selection for dining and services. |
| [kiosk/src/views/map/components/navi-module/Index.vue](kiosk/src/views/map/components/navi-module/Index.vue) | Review kiosk routing and route-sharing QR generation. |

## Before integration

**What changes when a new event moves in?**

Review exhibitors, booth numbers, halls, floors and map positions. Recheck the routing network if entrances or aisles change, then test a route transfer to a phone.

**Can I try directions off site?**

Yes. Set a mapped place as the start, choose a destination on another floor and run simulated navigation. Routes between floors need connected stairs or lifts in the routing network.

**Can I integrate an existing app?**

Start with the mobile web demo and match your department, booth, store or space IDs to map POIs. See the [positioning guide](https://help.brtmap.com/docs/js/brtloc/BRTLOC.html) for WeChat Mini Programs, Alipay Mini Programs and native apps.

[See all industry demos](https://github.com/BRTMap/indoor-map-examples/blob/main/README.en.md#demos)

## Contact

For indoor mapping, multi-floor routing or on-site positioning, email [cloud@brtbeacon.com](mailto:cloud@brtbeacon.com) or scan the QR code below to add us on WeChat. In your friend request, include **BRTMap + project type**, for example, “BRTMap exhibition guide”.

<img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/assets/exhibition-indoor-map/docs/readme/wechat.png" alt="Scan to add us on WeChat" width="240" />

## Usage and licensing

The original sample application code in this repository is licensed under the [Apache License 2.0](LICENSE). You may use, modify and distribute it, including in commercial projects, subject to the license. When redistributing the code, include a copy of the license, mark modified files and retain applicable notices as required by Section 4. See [NOTICE](NOTICE) for attribution.

This license covers only the original sample code. Check the terms for other resources separately.

- The BRTMap mapping, positioning and navigation SDKs, building maps, point of interest (POI) data and online services have separate terms. Use your own authorized API keys and access tokens for deployment.
- BRTMap and other brand names, trademarks and logos belong to their respective owners. Follow the applicable trademark rules when using them.
- Assets such as images, videos and fonts, as well as third-party dependencies, are subject to their own licenses.
