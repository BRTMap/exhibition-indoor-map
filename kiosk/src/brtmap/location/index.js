// load
import { loadJsCss } from "@/utils/loadJsCss";
// config
import Config from "@/config";
//
export const $brtloc = {
  //
  $loc: null,
  // install
  async install() {
    // start
    const url = typeof Config.cdns.location.sdk === "function" ? Config.cdns.location.sdk() : Config.cdns.location.sdk;
    await loadJsCss(url);
  }
};
