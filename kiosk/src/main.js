import { createApp } from 'vue'
import App from './App.vue'
import router from '@/router'
import pinia, { useAppStore, useLoadingStore, useMessageStore } from "@/pinia"
import i18n from "@/i18n"
import './styles/index.js'
// app
const app = createApp(App)
// use
app.use(pinia).use(i18n)
// mount
app.use(router).mount('#app');
// setup
const setup = async () => {
  // 初始化全局设置
  const appStore = useAppStore();
  const { initGlobalSetting } = appStore;
  const loading = useLoadingStore();
  const message = useMessageStore();
  try {
    await initGlobalSetting(() => loading.show("", { blocking: true }));
    if (appStore.hasGlobalException) {
      await router.replace({ path: '/exception' });
      loading.setReady(true);
      loading.hide();
      return;
    }

    loading.setReady(true);
    loading.hide();
  } catch (error) {
    loading.setReady(false);
    loading.hide();
    message.show("", { duration: 0, blocking: true });
    throw error;
  }
}


setup().catch(error => {
  console.warn('[app setup]', error);
});
