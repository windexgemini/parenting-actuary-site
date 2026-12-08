(function () {
  'use strict';

  window.initActuaryGA4 = function (ga4Id) {
    if (window.__actuaryGA4Inited) return;
    if (!ga4Id || typeof ga4Id !== 'string' || !ga4Id.trim()) return;
    const id = ga4Id.trim();
    window.__actuaryGA4Inited = true;

    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(s);

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', id);
  };

  window.trackActuaryEvent = function (eventName, params) {
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, params || {});
    }
  };
})();
