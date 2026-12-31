# 会展地图与展位导航 · BRTMap

观众可以在手机上查展位，也可以在展馆入口的大屏上规划路线，扫码带到手机。

**[手机查展位](https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/mobile/index.html)** · **[体验横屏导览](https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/kiosk/index.html)** · **[微信咨询展会导览](#联系方式)** · [接入说明](#setup) · [English](README.en.md)

> **试一试**　手机端试搜「1号馆」或展位号。在横屏上选择餐饮或服务设施，规划路线后扫描应用内的路线码。

| 展馆地图 | 扫码体验手机端 | 扫码体验横屏 |
| :---: | :---: | :---: |
| <a href="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/mobile/index.html"><img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/assets/exhibition-indoor-map/docs/demos/exhibition-mobile.jpg" alt="会展导览" width="142"></a> | <a href="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/mobile/index.html"><img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/readme/qr/exhibition-indoor-map-mobile-brtmap.png" alt="会展导览体验二维码" width="144"></a> | <a href="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/kiosk/index.html"><img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/readme/qr/exhibition-indoor-map-kiosk-brtmap.png" alt="会展导引屏体验二维码" width="144"></a> |

**智石科技 · 部分合作品牌** · [查看更多合作品牌](https://brtbeacon.cn/next/about#partners)

<table>
  <tr>
    <td align="center" width="25%"><img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/readme/partners/shenzhen-world.png" width="110" alt="深圳国际会展中心"></td>
    <td align="center" width="25%"><img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/readme/partners/brand-38.png" width="110" alt="烟台八角湾国际会展中心"></td>
    <td align="center" width="25%"><img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/readme/partners/brand-39.png" width="110" alt="国际橡塑展"></td>
    <td align="center" width="25%"><img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/exhibition-indoor-map/readme/partners/brand-42.png" width="110" alt="南国书香节"></td>
  </tr>
</table>

[智石科技](https://brtbeacon.cn/next/about) · [智慧展馆方案](https://brtbeacon.cn/next/solution/exhibition) · [全部 9 个示例](https://github.com/BRTMap/indoor-map-examples#demos)

## 大屏路线如何带到手机？

上方体验码只打开应用。要把大屏路线带到手机，请扫描规划路线后生成的二维码，并核对起点和终点。

场馆换展时，核对展位编号与位置的映射。入口导引屏使用固定起点，适合没有现场手机定位的访客。

<a name="setup"></a>

## 接入自己的建筑

从[智石开放平台](https://open.brtmap.com)的「建筑与地图 → 建筑管理」核对建筑 ID 和地图访问令牌。

设置导引屏安装楼层、坐标及设备 ID，并将展位编号关联到当前展厅 POI。更换手机站时，优先修改 [kiosk/public/config.js](kiosk/public/config.js) 的 `mobileMapUrl`，它会覆盖 [默认配置](kiosk/src/config.js)。部署后用手机扫码核对起点、终点和楼层。

[地图 API](https://help.brtmap.com/docs/js/brtmap/BRTMAP.html) · [室内定位](https://help.brtmap.com/docs/js/brtloc/BRTLOC.html) · [SDK 交互示例](https://help.brtmap.com/online-example-threejs/index.html) · [智石科技官网](https://brtbeacon.cn/)

还没有项目配置？可以先在线体验，或[申请试用配置](#联系方式)。

## 本地运行

使用 Node.js 22 和 npm。选择一个工程，在仓库根目录执行对应命令。

### [手机端](mobile/)

```sh
cd mobile
npm ci
npm run dev
```

### [横屏导引屏](kiosk/)

```sh
cd kiosk
npm ci
npm run dev -- --port 5174
```

在工程目录执行 `npm run build` 生成 `dist/`，运行 `npm run preview` 预览构建结果。

## 源码入口

| 源码入口 | 阅读重点 |
| --- | --- |
| [mobile/src/views/home/Index.vue](mobile/src/views/home/Index.vue) | 查看手机首页的展位、展厅与设施搜索入口。 |
| [mobile/src/modules/search/Index.vue](mobile/src/modules/search/Index.vue) | 跟踪关键词查询和搜索结果选择。 |
| [kiosk/src/views/search/Index.vue](kiosk/src/views/search/Index.vue) | 查看餐饮和服务的关键词搜索、分页与地点选择。 |
| [kiosk/src/views/map/components/navi-module/Index.vue](kiosk/src/views/map/components/navi-module/Index.vue) | 查看大屏路线展示及同步二维码的生成逻辑。 |

## 接入前常见问题

**换展后需要更新哪些数据？**

核对展商与展位编号、展厅、楼层及地图点位。临时封闭通道或入口有变化时，同步检查路网并实测一条扫码路线。

**没有现场定位也能体验吗？**

可以。选择地图上已有的地点作起点，选择另一楼层的地点作终点，再启动模拟导航。跨楼层路线需要已连通的楼梯或电梯路网。

**能否接入现有应用？**

可先用 H5 验证选点与路线，再确认业务系统的科室、展位、门店或车位编号与地图 POI 的对应关系。微信小程序、支付宝小程序和原生 App 的定位接入见[定位文档](https://help.brtmap.com/docs/js/brtloc/BRTLOC.html)。

[查看全部行业功能和在线体验](https://github.com/BRTMap/indoor-map-examples#demos)

<a name="项目咨询"></a>

## 联系方式

如需室内地图制作、跨楼层路网配置或现场定位接入，请邮件联系 [cloud@brtbeacon.com](mailto:cloud@brtbeacon.com)，或用微信扫描下方二维码添加好友。添加时请备注 **BRTMap + 项目类型**，例如「BRTMap 展馆导览」。

<img src="https://brtmap.com/workspace/users/jianhaoyu-ai/BRTMap/assets/exhibition-indoor-map/docs/readme/wechat.png" alt="微信添加好友二维码" width="240" />

## 使用与授权

本仓库的原创示例应用源码采用 [Apache License 2.0](LICENSE)。遵守协议即可使用、修改和分发这些代码，包括用于商业项目。再分发时，请按协议第 4 条附上协议副本、标明修改过的文件，并保留适用的声明。署名信息见 [NOTICE](NOTICE)。

开源授权仅涵盖上述源码。使用其他资源时，请分别确认授权范围。

- BRTMap 地图、定位和导航 SDK，以及建筑地图、兴趣点（POI）数据和在线服务，适用各自的授权条款。部署时请使用自己获授权的 API 密钥和访问令牌。
- BRTMap 和其他品牌的名称、商标及标识归各自权利人所有。使用品牌标识须遵守相应的商标规则。
- 图片、视频、字体等素材及第三方依赖适用各自的许可条款。
