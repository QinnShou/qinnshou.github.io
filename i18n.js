(() => {
  const isEn = document.documentElement.lang.toLowerCase().startsWith('en');
  const locale = isEn ? 'en-US' : 'zh-CN';
  const t = (zh, en) => isEn ? en : zh;
  const preferenceKey = 'wf-site-language';
  const pathFor = (value, english = isEn) => {
    const url = new URL(value, location.origin);
    if (url.origin !== location.origin) return value;
    const path = url.pathname.replace(/^\/en(?=\/|$)/, '') || '/';
    const route = path === '/index.html' ? '/' : path;
    return (english ? '/en' : '') + route + url.search + url.hash;
  };

  function storedLanguage() {
    for (const storage of ['sessionStorage', 'localStorage']) {
      try {
        const value = globalThis[storage]?.getItem(preferenceKey);
        if (value === 'en' || value === 'zh') return value;
      } catch { /* Storage can be disabled. */ }
    }
  }

  function rememberLanguage(value) {
    try {
      globalThis.localStorage.setItem(preferenceKey, value);
    } catch {
      try { globalThis.sessionStorage.setItem(preferenceKey, value); } catch { /* Continue via the link. */ }
      return;
    }
    try { globalThis.sessionStorage?.removeItem(preferenceKey); } catch { /* Storage can be disabled. */ }
  }

  function browserLanguage() {
    const preferences = [...(globalThis.navigator?.languages ?? []), globalThis.navigator?.language];
    for (const value of preferences) {
      const match = /^(en|zh)(?:-|$)/i.exec(value || '');
      if (match) return match[1].toLowerCase();
    }
    return 'zh';
  }

  function cameFromEnglish() {
    if (!document.referrer) return false;
    const referrer = new URL(document.referrer);
    return referrer.origin === location.origin && /^\/en(?:\/|$)/.test(referrer.pathname);
  }

  globalThis.WFI18n = Object.freeze({isEn, locale, t, pathFor});
  const isBareHome = !isEn && /^\/(?:index\.html)?$/.test(location.pathname) && !/[?#]/.test(location.href);
  if (isBareHome) {
    const saved = storedLanguage();
    // If both storage types are blocked, the English switch link still reaches Chinese.
    if ((saved ?? (cameFromEnglish() ? 'zh' : browserLanguage())) === 'en') {
      location.replace('/en/');
      return;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const openAboutSection = () => {
      if (!location.hash.startsWith('#about-')) return;
      const target = document.getElementById(location.hash.slice(1));
      if (!target?.matches('details.about-drawer')) return;
      target.open = true;
    };
    openAboutSection();
    globalThis.addEventListener?.('hashchange', openAboutSection);
    // A visitor may close the drawer and follow the same fragment again.
    for (const anchor of document.querySelectorAll('a[href*="#about-"]')) {
      anchor.addEventListener('click', () => {
        if (anchor.hash === location.hash) openAboutSection();
      });
    }
    for (const link of document.querySelectorAll('[data-language-switch]')) {
      const update = () => { link.href = pathFor(location.href, !isEn); };
      update();
      // Some views update the URL with history.replaceState without reloading.
      link.addEventListener('pointerdown', update);
      link.addEventListener('focus', update);
      link.addEventListener('click', () => {
        update();
        rememberLanguage(isEn ? 'zh' : 'en');
      });
    }
  });
})();
