//
const __JS_CSS_CACHE__ = {};
//
export async function loadJsCss(url, props = {}) {
  // array
  if (url instanceof Array) {
    for (let i = 0; i < url.length; i++) loadJsCss(url[i], props);
  }
  // object
  if (typeof url === 'object') {
    //
    const code = loadJsCss(url.url, url);
    if (code) {
      url.success && url.success(code);
    } else {
      url.fail && url.fail(code);
    }
  }
  // string
  else if (typeof url === 'string') {
    // key
    let key = url.split('?')[0].split('#')[0];
    // res
    let res = __JS_CSS_CACHE__[key];
    // 如果已经缓存，直接返回缓存的结果
    if (!res) {
      // result
      res = await fetch(url).then(response => response.text());
      //
      if (res) {
        // 判断是 JS 还是 CSS
        const isJs = key.slice(-3) === '.js' || props.type === 'js';
        const isCss = key.slice(-4) === '.css' || props.type === 'css';
        props.format && (res = props.format(res));
        if (isJs) {
          try {
            (0, eval)(res);
          } catch (e) {
            console.error(`"${url}" ->`, e);
          }
        } else if (isCss) {
          //
          const head = document.head || document.getElementsByTagName("head")[0];
          const style = document.createElement("style");
          style.type = "text/css";
          // head append
          head.appendChild(style);
          // style append
          style.appendChild(document.createTextNode(res));
        }
        // 缓存
        __JS_CSS_CACHE__[key] = res;
      }
    }
    return res;
  }
}
