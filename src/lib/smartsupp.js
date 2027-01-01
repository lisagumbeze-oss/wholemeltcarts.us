/** Smartsupp live chat — only active on storefront routes (not /admin). */
const KEY = '0bdb3fb9e0920fff6f5fa54237b5821e00ff112f';
const SCRIPT_ATTR = 'data-wme-smartsupp-loader';

let paintTimers = [];

function paintSmartsuppLauncher() {
  const container = document.getElementById('smartsupp-widget-container');
  if (!container) return;

  const buttons = container.querySelectorAll('button, [role="button"]');
  buttons.forEach((el) => {
    el.style.setProperty('background', 'linear-gradient(135deg, #B88F30 0%, #9A7422 55%, #755615 100%)', 'important');
    el.style.setProperty('box-shadow', '0 6px 20px rgba(154, 116, 34, 0.28), 0 8px 24px rgba(24, 22, 18, 0.14)', 'important');
    el.style.setProperty('border-color', '#9A7422', 'important');
    el.style.setProperty('color', '#FFFFFF', 'important');
  });
}

function schedulePaint() {
  // Paint a few times after Smartsupp loads — no MutationObserver needed
  paintTimers = [1000, 3000, 6000].map(ms =>
    window.setTimeout(paintSmartsuppLauncher, ms)
  );
}

function clearPaintTimers() {
  paintTimers.forEach(id => window.clearTimeout(id));
  paintTimers = [];
}

export function startSmartsuppBrandObserver() {
  schedulePaint();
}

export function stopSmartsuppBrandObserver() {
  clearPaintTimers();
}

export function ensureSmartsuppOnStorefront() {
  if (typeof document === 'undefined') return;
  if (/^(\/[a-z]{2})?\/admin(\/|$)/i.test(window.location.pathname)) return;

  window._smartsupp = window._smartsupp || {};
  window._smartsupp.key = KEY;
  window._smartsupp.color = '#9A7422';
  
  // Natively tell Smartsupp API to elevate the widget on mobile so it clears the bottom nav (64px + 24px)
  const isMobile = window.innerWidth <= 768;
  window._smartsupp.offsetY = isMobile ? 92 : 20;

  const existingLoader = document.querySelector(`script[${SCRIPT_ATTR}]`);
  if (existingLoader) {
    schedulePaint();
    return;
  }

  (function (d) {
    var s,
      c,
      o = (window.smartsupp = function () {
        o._.push(arguments);
      });
    o._ = [];
    s = d.getElementsByTagName('script')[0];
    c = d.createElement('script');
    c.type = 'text/javascript';
    c.charset = 'utf-8';
    c.async = true;
    c.src = 'https://www.smartsuppchat.com/loader.js?';
    c.setAttribute(SCRIPT_ATTR, '');
    s.parentNode.insertBefore(c, s);
  })(document);

  schedulePaint();
}

export function purgeSmartsuppFromAdminUI() {
  if (typeof document === 'undefined') return;

  clearPaintTimers();

  if (typeof window.smartsupp === 'function') {
    try {
      window.smartsupp('chat:close');
      window.smartsupp('chat:hide');
    } catch (_) {}
  }

  // We rely on CSS body.admin-route to display: none the widget container.
  // Do NOT remove the DOM elements, as the loader script won't re-initialize them
  // when navigating back to the storefront.
}

export function maybeShowSmartsuppAfterLeavingAdmin() {
  if (typeof window.smartsupp !== 'function') return;
  try {
    window.smartsupp('chat:show');
    schedulePaint();
  } catch (_) {}
}

export function applySmartsuppBrandColorsOnLoad() {
  paintSmartsuppLauncher();
}

