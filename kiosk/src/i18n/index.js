import { createI18n } from './i18n.js';
import Config from '@/config';
//
import zhCN from './locales/zh-CN.js';
import enUS from './locales/en-US.js';

const localeStorageKey = 'brt-screen-locale';
const supportedLocales = ['zh', 'en'];

function readInitialLocale() {
  try {
    const savedLocale = globalThis.localStorage?.getItem(localeStorageKey);
    if (supportedLocales.includes(savedLocale)) return savedLocale;
  } catch (error) {
    // localStorage may be unavailable in constrained webviews.
  }

  return supportedLocales.includes(Config.language) ? Config.language : 'zh';
}

function syncLocaleEnvironment(locale) {
  Config.language = locale;
  if (globalThis.document?.documentElement) {
    globalThis.document.documentElement.lang = locale === 'en' ? 'en' : 'zh-CN';
  }
}

const initialLocale = readInitialLocale();
syncLocaleEnvironment(initialLocale);

// export i18n instance
const i18n = createI18n({
  locale: initialLocale,
  messages: {
    zh: zhCN,
    en: enUS
  }
});

export function setLocale(locale) {
  if (!supportedLocales.includes(locale)) return;

  i18n.global.locale = locale;
  syncLocaleEnvironment(locale);
  try {
    globalThis.localStorage?.setItem(localeStorageKey, locale);
  } catch (error) {
    // Keep the runtime language usable even when persistence is unavailable.
  }
}

export default i18n;
