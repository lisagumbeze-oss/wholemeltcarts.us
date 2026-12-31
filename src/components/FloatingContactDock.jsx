import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ChevronUp } from 'lucide-react';
import { useCart } from '../context/CartContext';
import {
  CONTACT_CONFIG,
  getEnabledChannels,
  isPageExcluded,
  getProductContactHref,
  getCartContactHref,
  getWholesaleContactHref,
  getGeneralContactHref,
  getLiveContactContext,
  subscribeLiveContactContext,
  trackContactClick,
} from '../lib/contact';

export default function FloatingContactDock() {
  const { pathname } = useLocation();
  const { cart, drawerOpen } = useCart();
  const sentinelRef = useRef(null);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [liveCtx, setLiveCtx] = useState(() => getLiveContactContext());
  const [overlayOpen, setOverlayOpen] = useState(false);

  const channels = getEnabledChannels();
  const dockCfg = CONTACT_CONFIG.dock || {};
  const backToTopEnabled = dockCfg.backToTop !== false;
  const side = dockCfg.side === 'right' ? 'right' : 'left';
  const showAfterPx = Number(dockCfg.showAfterScrollPx) || 300;
  const iconStyle = CONTACT_CONFIG.iconStyle || 'brand';

  // Subscribe to live page context (PDP product/variant/qty, Wholesale selection)
  useEffect(() => {
    setLiveCtx(getLiveContactContext());
    return subscribeLiveContactContext(setLiveCtx);
  }, []);

  // IntersectionObserver on a top sentinel (no scroll listener)
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowBackToTop(!entry.isIntersecting);
      },
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [pathname]);

  // Hide dock when modals, mobile menu, or drawers are open
  useEffect(() => {
    const checkOverlays = () => {
      const hasModal = Boolean(
        document.querySelector('[aria-modal="true"], .navbar__mobile-panel, .cart-drawer.open')
      );
      setOverlayOpen(hasModal);
    };
    checkOverlays();
    const mo = new MutationObserver(checkOverlays);
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-modal'] });
    return () => mo.disconnect();
  }, [drawerOpen]);

  if (isPageExcluded(pathname) || (channels.length === 0 && !backToTopEnabled)) {
    return null;
  }

  const isHidden = drawerOpen || overlayOpen;

  const resolveDockHref = (channel) => {
    if (pathname.startsWith('/product/') && liveCtx?.type === 'product' && liveCtx.product) {
      return getProductContactHref(channel, liveCtx.product, {
        variant: liveCtx.variant || null,
        qty: liveCtx.qty || 1,
        loc: 'dock',
      });
    }
    if (pathname === '/cart') {
      return getCartContactHref(channel, cart, { loc: 'dock' });
    }
    if (pathname === '/wholesale') {
      return getWholesaleContactHref(channel, {
        lines: liveCtx?.type === 'wholesale' ? liveCtx.lines : [],
        category: liveCtx?.type === 'wholesale' ? liveCtx.category : '',
        invoiceNo: liveCtx?.type === 'wholesale' ? liveCtx.invoiceNo : '',
        loc: 'dock',
      });
    }
    if (pathname === '/how-to-pay-with-crypto') {
      return getGeneralContactHref(channel, { ctx: 'crypto', loc: 'dock' });
    }
    return getGeneralContactHref(channel, { page: pathname, ctx: 'general', loc: 'dock' });
  };

  const resolveDockLabel = (channel) => {
    const prodName = pathname.startsWith('/product/') && liveCtx?.type === 'product' ? liveCtx.product?.name : '';
    if (channel === 'whatsapp') {
      return prodName ? `Chat on WhatsApp about ${prodName}` : 'Chat on WhatsApp';
    }
    return prodName ? `Message us on Telegram about ${prodName}` : 'Message us on Telegram';
  };

  const handleBackToTop = () => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
    const topTarget = document.getElementById('top-anchor') || document.querySelector('main');
    if (topTarget) {
      topTarget.focus({ preventScroll: true });
    }
  };

  const isCheckoutPage = pathname === '/checkout';

  return (
    <>
      {/* Top sentinel for IntersectionObserver (height = showAfterScrollPx) */}
      <div
        ref={sentinelRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '1px',
          height: `${showAfterPx}px`,
          pointerEvents: 'none',
        }}
      />

      <aside
        aria-label="Chat with us and back to top"
        className={`contact-dock contact-dock--${side} contact-dock--style-${iconStyle}${isHidden ? ' is-hidden' : ''}${isCheckoutPage ? ' is-checkout' : ''}`}
        aria-hidden={isHidden || undefined}
      >
        {channels.map((channel) => {
          const label = resolveDockLabel(channel);
          const symbolId = channel === 'whatsapp' ? '#icon-whatsapp' : '#icon-telegram';
          return (
            <a
              key={channel}
              href={resolveDockHref(channel)}
              target="_blank"
              rel="noopener noreferrer nofollow"
              aria-label={label}
              title={label}
              tabIndex={isHidden ? -1 : 0}
              data-contact-channel={channel}
              data-contact-location="dock"
              onClick={() =>
                trackContactClick({
                  channel,
                  location: 'dock',
                  productId: liveCtx?.type === 'product' ? liveCtx.product?.id || '' : '',
                  category: liveCtx?.type === 'product' ? liveCtx.product?.category || '' : '',
                  pageType: pathname,
                })
              }
              className={`contact-dock__btn contact-dock__btn--${channel}`}
            >
              <svg className="contact-dock__svg" aria-hidden="true" focusable="false">
                <use href={symbolId} />
              </svg>
            </a>
          );
        })}

        {backToTopEnabled && (
          <div className="contact-dock__slot">
            <button
              type="button"
              className={`contact-dock__btn contact-dock__btn--top${showBackToTop ? ' is-visible' : ''}`}
              onClick={handleBackToTop}
              aria-label="Back to top"
              title="Back to top"
              tabIndex={showBackToTop && !isHidden ? 0 : -1}
              aria-hidden={!showBackToTop || isHidden || undefined}
            >
              <ChevronUp size={22} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
