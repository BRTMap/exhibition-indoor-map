// root
const rootURL = "https://brtmap.com";
// config
const Config = {
  // Service URL
  serviceURL: "./local-data",
  // files URL
  filesURL: "//files.brtmap.com",
  // language
  language: "zh",
  // 横屏模式
  baseMode: "TRA",
  // 基础应用代码
  baseCode: "guide-screen",
  // 导购屏ID 用于获取位置信息
  baseScreenId: "",
  // 会展移动端入口，地点和路线参数由同步二维码生成器添加。
  mobileMapUrl: `${rootURL}/workspace/users/jianhaoyu-ai/exhibition-indoor-map/mobile/index.html`,
  // 品牌导购页 唯一标识
  brandUniqueKey: "brand",
  // 地图页 featured唯一标识
  mapFeaturedUniqueKey: "ASearch",
  // navigation view config
  navConfig: {
    zoom: 16,
    pitch: 60,
  },
  // cdns
  cdns: {
    // threejs
    threejs: {
      sdk: () => `${rootURL}/sdk/libs/three.min.js`,
    },
    // gltf loader
    gltfLoader: {
      sdk: () => `${rootURL}/sdk/libs/GLTFLoader.js`,
    },
    // draco loader
    dracoLoader: {
      sdk: () => `${rootURL}/sdk/libs/DRACOLoader.js`,
    },
    // draco decoder
    dracoDecoder: {
      sdk: () => `${rootURL}/sdk/libs/draco/`,
    },
    // 地图
    map: {
      sdk: () => `${rootURL}/sdk/map/latest/brtmap.min.js`,
      api: {
        baseURL: "//map-sdk.brtmap.com",
        fileURL: "//files.brtmap.com",
      },
    },
    // 定位
    location: {
      sdk: () => `${rootURL}/sdk/location/latest/brtloc.min.js`,
      api: {
        baseURL: "//map-sdk.brtmap.com",
        collectPullURL: "//map-tool.brtmap.com",
        wxPullURL: "//wx-lts-pull.brtmap.com",
      },
    },
    // 导航
    navigation: {
      sdk: () => `${rootURL}/sdk/navigation/latest/brtmap.navigation.min.js`,
      api: {
        // 语音合成
        onlineVoiceURL: "//map-sdk.brtmap.com",
      },
    },
  },
  // Merge global config
  ...window.__BrtGlobalConfig__,
};
// Export the configuration object
export default Config;
