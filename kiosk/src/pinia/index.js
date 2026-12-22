//
export * from './stores/appStore';
export * from './stores/headerStore';
export * from './stores/footerStore';
export * from './stores/loadingStore';
export * from './stores/messageStore';
export * from './stores/findcarStore';
export * from './stores/mapStore';

// create Pinia instance
import { createPinia } from 'pinia';
// export the Pinia instance as the default export
export default createPinia();
