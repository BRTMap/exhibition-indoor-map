export default {
  phoneSync: {
    loading: "Generating QR code…",
    error: "Could not generate the sync QR code",
  },
  globalFeedback: {
    loading: "Loading...",
    dataLoadFailed: "Data loading failed"
  },
  //
  home: {
    title: "Home",
    bannerLoading: "Loading banners...",
    bannerLoadFailed: "Failed to load banners"
  },
  standby: {
    countdownUnit: "S",
    enteringTitle: "Entering Standby",
    enterHomeLine1: "Enter",
    enterHomeLine2: "Home",
    mediaLoading: "Loading standby media",
    mediaUnavailable: "Standby media unavailable"
  },
  header: {
    weatherLoading: "Loading weather",
    weatherLoadFailed: "Weather error"
  },
  footer: {
    home: "Home",
    map: "Map Navigation",
    brand: "Brands",
    featured: "Featured",
    car: "Car Finder",
    member: "Membership",
    navLoading: "Loading navigation...",
    navLoadFailed: "Failed to load navigation"
  },
  brand: {
    title: "Brand Shopping Guide",
    all: "All",
    retry: "Retry",
    modes: {
      brand: "By Brand",
      floor: "By Floor"
    },
    errors: {
      missingProject: "Missing project or building information. Unable to load brands.",
      optionsLoadFailed: "Failed to load brand filters",
      listLoadFailed: "Failed to load brands"
    }
  },
  //
  map: {
    title: "Map",
    tools: {
      multiple: "Floors",
      reset: "Reset",
      locate: "Me"
    },
    screenMarker: {
      youAreHere: "You Are Here"
    },
    poiSelection: {
      syncToMobile: "Sync to Phone",
      goHere: "Go Here",
      setStart: "Set as Start",
      setEnd: "Set Destination",
      scanSyncToMobile: "Scan to Sync to Phone"
    },
    navigation: {
      planning: "Planning route...",
      simulating: "Walking Simulation...",
      paused: "Simulation paused",
      ended: "Navigation Ended",
      defaultNextDistance: "5m ahead",
      defaultDirection: "Go straight",
      unknownFloor: "--",
      destinationPrefix: "Destination: ",
      destinationFallback: "--",
      remainingPrefix: "",
      meter: "m",
      afterSuffix: " ahead",
      pause: "Pause",
      play: "Resume",
      restart: "Navigate Again",
      exit: "Exit",
      noRoute: "No Route Available",
      selectStart: "Select a starting point on the map",
      selectEnd: "Select a destination on the map",
      swapPoints: "Swap start and destination",
      myLocation: "My Location",
      recommend: "Recommend",
      sameFloorFirst: "Same Floor",
      escalator: "Escalator",
      elevator: "Elevator",
      stairs: "Stairs",
      shortestDistance: "Shortest Distance",
      sameLevelRoute: "Same Level Route",
      crossLevelRoute: "Cross-level Route",
      upToFloor: "Go Up to {floor}",
      downToFloor: "Go Down to {floor}",
      passedFloors: "Pass {count} Floor(s)",
      indoorRoute: "Indoor Route",
      minutes: "{count} Minutes",
      simulate: "Simulate",
      scanRouteToPhone: "Scan the Code and Sync It to Your Phone"
    }
  },
  //
  search: {
    title: "Search",
    placeholder: "Enter initials, e.g. MS for food",
    loading: "Searching...",
    loadFailed: "Search failed. Please try again later",
    missingProject: "Missing project ID",
    allFloors: "All",
    loadMore: {
      loading: "",
      more: "Load More",
      noKeyword: "Please enter a keyword",
      noMore: "No More Results"
    },
    quickCategories: {
      food: "Food",
      clothes: "Fashion",
      beauty: "Beauty"
    }
  },
  //
  findcar: {
    title: "Car Finder",
    tabs: {
      plate: "By Plate",
      space: "By Space"
    },
    examples: {
      plate: "Example: 渝A00001",
      space: "Example: B102"
    },
    energy: "EV",
    submit: "Find Car",
    loading: "Searching...",
    found: "Vehicle found",
    resultTitle: "Vehicle Location",
    labels: {
      plateNo: "Plate",
      parkingNo: "Space",
      floor: "Floor",
      region: "Region"
    },
    detail: {
      title: "Vehicle Detail",
      backToSearch: "Back to Search",
      floorSuffix: "F",
      parkingSuffix: "",
      goHere: "Go here",
      labels: {
        duration: "Duration",
        entryTime: "Entry Time"
      }
    },
    errors: {
      emptyPlate: "Please enter a plate number",
      emptySpace: "Please enter a parking space",
      invalidPlate: "Please enter a complete plate number",
      missingProduct: "Missing product ID",
      loadFailed: "Failed to find vehicle. Please try again later"
    }
  },
  //
  vipBenefits: {
    title: "Member Benefits",
    loading: "Loading member benefits...",
    imageLoadFailed: "Failed to load member benefit image",
    loadFailed: "Failed to load member benefits. Please try again later",
    missingProduct: "Missing product ID",
    retry: "Retry"
  },
  //
  poiDetail: {
    title: "POI Detail",
    back: "Back",
    goHere: "Go Here",
    loading: "Loading POI detail...",
    reload: "Reload",
    missingParams: "Missing POI detail parameters",
    loadFailed: "Failed to load POI detail",
    introTitle: "Details",
    video: "POI Video",
    videoUnavailable: "Video is currently unavailable",
    infoTitle: "Basic Information",
    locationTitle: "Location",
    labels: {
      category: "Category",
      floor: "Floor",
      region: "Region",
      room: "Room",
      address: "Address",
      phone: "Phone",
      hours: "Business Hours",
      averageCost: "Average Spend",
      id: "POI ID"
    }
  },
  //
  exception: {
    title: "Service Exception",
    refresh: "Refresh",
    expired: {
      title: "Server Temporarily Suspended",
      desc: "Your service period has expired. Please contact support. We apologize for the interruption."
    },
    closed: {
      title: "Server Temporarily Suspended",
      desc: "This project has been closed. Please contact support. We apologize for the interruption."
    }
  },
  //
  "404": {
    title: "Page Not Found"
  }
}
