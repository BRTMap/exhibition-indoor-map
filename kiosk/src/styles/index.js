import "./index.less";
// resize
function resize() {
  // 比例
  let scale = 100 / 1920; // / window.devicePixelRatio;
  let width = Math.max(780, Math.min(1920, window.innerWidth));
  // 当前root的 font-size 像素值
  document.documentElement.style.setProperty('font-size', scale * width + 'px');
}
resize();
// 监听窗口大小变化
window.addEventListener('resize', resize, false);
