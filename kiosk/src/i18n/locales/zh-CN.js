export default {
  phoneSync: {
    loading: "正在生成二维码…",
    error: "同步二维码生成失败",
  },
  globalFeedback: {
    loading: "数据加载中...",
    dataLoadFailed: "数据加载失败"
  },
  //
  home: {
    title: "主页",
    bannerLoading: "轮播图加载中...",
    bannerLoadFailed: "轮播图加载失败"
  },
  standby: {
    countdownUnit: "秒后",
    enteringTitle: "即将进入待机",
    enterHomeLine1: "进入",
    enterHomeLine2: "首页",
    mediaLoading: "待机资源加载中",
    mediaUnavailable: "待机资源暂不可用"
  },
  header: {
    weatherLoading: "天气加载中",
    weatherLoadFailed: "天气异常"
  },
  footer: {
    home: "主页",
    map: "地图导航",
    brand: "品牌导购",
    featured: "精选推荐",
    car: "找车位",
    member: "会员专区",
    navLoading: "导航加载中...",
    navLoadFailed: "导航加载失败"
  },
  brand: {
    title: "品牌导购",
    all: "全部",
    retry: "重试",
    modes: {
      brand: "按品牌",
      floor: "按楼层"
    },
    errors: {
      missingProject: "缺少项目或建筑信息，无法加载品牌导购",
      optionsLoadFailed: "品牌筛选数据加载失败",
      listLoadFailed: "品牌列表加载失败"
    }
  },
  //
  map: {
    title: "地图",
    tools: {
      multiple: "楼层",
      reset: "重置",
      locate: "我"
    },
    screenMarker: {
      youAreHere: "您在这里"
    },
    poiSelection: {
      syncToMobile: "同步到手机",
      goHere: "去这里",
      setStart: "设为起点",
      setEnd: "设置终点",
      scanSyncToMobile: "扫码同步到手机"
    },
    navigation: {
      planning: "规划中...",
      simulating: "行走模拟中...",
      paused: "模拟暂停",
      ended: "导航结束",
      defaultNextDistance: "5米前方",
      defaultDirection: "前行",
      unknownFloor: "--",
      destinationPrefix: "目的地：",
      destinationFallback: "--",
      remainingPrefix: "剩余",
      meter: "米",
      afterSuffix: "前",
      pause: "暂停",
      play: "继续",
      restart: "重新导航",
      exit: "退出",
      noRoute: "没有路线规划",
      selectStart: "请在地图上选择起点",
      selectEnd: "请在地图上选择终点",
      swapPoints: "交换起点和终点",
      myLocation: "我的位置",
      recommend: "推荐",
      sameFloorFirst: "同层优先",
      escalator: "扶梯",
      elevator: "升降梯",
      stairs: "楼道",
      shortestDistance: "距离最短",
      sameLevelRoute: "同层路线",
      crossLevelRoute: "跨层路线",
      upToFloor: "需上行至{floor}层",
      downToFloor: "需下行至{floor}层",
      passedFloors: "途径{count}层",
      indoorRoute: "场内路线",
      minutes: "{count}分钟",
      simulate: "模拟导航",
      scanRouteToPhone: "扫码同步到手机"
    }
  },
  //
  search: {
    title: "搜索",
    placeholder: "输入首字母检索，例“美食”输入“MS”",
    loading: "搜索中...",
    loadFailed: "搜索失败，请稍后重试",
    missingProject: "缺少项目ID，无法搜索",
    allFloors: "全部",
    loadMore: {
      loading: "",
      more: "加载更多",
      noKeyword: "请输入关键词搜索",
      noMore: "没有更多了"
    },
    quickCategories: {
      food: "餐饮美食",
      clothes: "服饰",
      beauty: "美妆"
    }
  },
  //
  findcar: {
    title: "号牌寻车",
    tabs: {
      plate: "车牌寻车",
      space: "车位寻车"
    },
    examples: {
      plate: "例：渝A00001",
      space: "例：B102"
    },
    energy: "新能源",
    submit: "查询车辆",
    loading: "查询中...",
    found: "已找到车辆",
    resultTitle: "车辆位置",
    labels: {
      plateNo: "车牌号",
      parkingNo: "车位号",
      floor: "楼层",
      region: "区域"
    },
    detail: {
      title: "车辆详情",
      backToSearch: "返回查询",
      floorSuffix: "层",
      parkingSuffix: "号",
      goHere: "到这去",
      labels: {
        duration: "停车时长",
        entryTime: "入场时间"
      }
    },
    errors: {
      emptyPlate: "请输入车牌号",
      emptySpace: "请输入车位号",
      invalidPlate: "请输入完整车牌号",
      missingProduct: "缺少产品ID，无法查询车辆",
      loadFailed: "车辆查询失败，请稍后重试"
    }
  },
  //
  vipBenefits: {
    title: "会员权益",
    loading: "会员权益加载中...",
    imageLoadFailed: "会员权益图片加载失败",
    loadFailed: "会员权益加载失败，请稍后重试",
    missingProduct: "缺少产品ID，无法加载会员权益",
    retry: "重试"
  },
  //
  poiDetail: {
    title: "POI详情",
    back: "返回",
    goHere: "去这里",
    loading: "POI详情加载中...",
    reload: "重试",
    missingParams: "缺少POI详情参数",
    loadFailed: "POI详情加载失败",
    introTitle: "详情介绍",
    video: "POI 视频",
    videoUnavailable: "视频暂时无法播放",
    infoTitle: "基本信息",
    locationTitle: "位置信息",
    labels: {
      category: "分类",
      floor: "楼层",
      region: "区域",
      room: "房号",
      address: "详细地址",
      phone: "联系方式",
      hours: "营业时间",
      averageCost: "人均消费",
      id: "POI ID"
    }
  },
  //
  exception: {
    title: "服务异常",
    refresh: "刷新",
    expired: {
      title: "服务器临时停用",
      desc: "您的服务期限已到期，联系售后处理，突发中断敬请谅解。"
    },
    closed: {
      title: "服务器临时停用",
      desc: "当前项目已关闭，联系售后处理，突发中断敬请谅解。"
    }
  },
  //
  "404": {
    title: "页面不存在"
  }
}
