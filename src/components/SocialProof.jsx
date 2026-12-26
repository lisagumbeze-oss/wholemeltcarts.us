import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';

const CONFIG = {
  displayMs: 4000,
  startDelayMs: 9000,
  intervalMs: 30000,
  maxPerSession: 4,
  excludePrefixes: ['/cart', '/checkout', '/privacy', '/terms', '/admin', '/login'],
};

const STORAGE_DISMISSED = 'wm_sp_dismissed';
const STORAGE_COUNT = 'wm_sp_count';
const STORAGE_SEEN = 'wm_sp_seen';

function safeGet(key, fallback) {
  try {
    const v = sessionStorage.getItem(key);
    return v === null ? fallback : JSON.parse(v);
  } catch {
    return fallback;
  }
}

function safeSet(key, val) {
  try {
    sessionStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage errors
  }
}

let cachedFeed = null;

export default function SocialProof() {
  const { pathname } = useLocation();
  const [notice, setNotice] = useState(null);
  const [exiting, setExiting] = useState(false);
  const [paused, setPaused] = useState(false);
  const [dismissedForSession, setDismissedForSession] = useState(() => safeGet(STORAGE_DISMISSED, false));

  const itemsRef = useRef([]);
  const hideTimerRef = useRef(null);
  const nextTimerRef = useRef(null);
  const mountedRef = useRef(true);
  const pausedRef = useRef(false);
  const pathnameRef = useRef(pathname);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const isExcludedRoute = useCallback((path) => {
    return CONFIG.excludePrefixes.some((prefix) => path.startsWith(prefix));
  }, []);

  const clearTimers = useCallback(() => {
    clearTimeout(hideTimerRef.current);
    clearTimeout(nextTimerRef.current);
  }, []);

  const scheduleHide = useCallback(() => {
    clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      if (!mountedRef.current) return;
      if (pausedRef.current || document.hidden) {
        scheduleHide();
        return;
      }
      setExiting(true);
      setTimeout(() => {
        if (!mountedRef.current) return;
        setNotice(null);
        setExiting(false);
      }, 280);
    }, CONFIG.displayMs);
  }, []);

  const handleDismiss = useCallback((e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    clearTimers();
    setExiting(true);
    safeSet(STORAGE_DISMISSED, true);
    setDismissedForSession(true);
    setTimeout(() => {
      if (mountedRef.current) {
        setNotice(null);
        setExiting(false);
      }
    }, 200);
  }, [clearTimers]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && notice) {
        handleDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [notice, handleDismiss]);

  useEffect(() => {
    if (isExcludedRoute(pathname)) {
      clearTimers();
      setNotice(null);
      setExiting(false);
    }
  }, [pathname, isExcludedRoute, clearTimers]);

  useEffect(() => {
    mountedRef.current = true;
    if (dismissedForSession) return undefined;

    const showNext = () => {
      if (!mountedRef.current || document.hidden) {
        nextTimerRef.current = setTimeout(showNext, 5000);
        return;
      }
      if (isExcludedRoute(pathnameRef.current)) {
        nextTimerRef.current = setTimeout(showNext, CONFIG.intervalMs);
        return;
      }
      const shownCount = safeGet(STORAGE_COUNT, 0);
      if (shownCount >= CONFIG.maxPerSession) return;

      const seen = new Set(safeGet(STORAGE_SEEN, []));
      const currentPath = pathnameRef.current;

      const next = itemsRef.current.find(
        (item) =>
          item.productId &&
          !seen.has(item.productId) &&
          item.productUrl !== currentPath
      );
      if (!next) return;

      seen.add(next.productId);
      safeSet(STORAGE_SEEN, Array.from(seen));
      safeSet(STORAGE_COUNT, shownCount + 1);

      setNotice(next);
      setExiting(false);
      scheduleHide();

      if (shownCount + 1 < CONFIG.maxPerSession) {
        nextTimerRef.current = setTimeout(showNext, CONFIG.intervalMs + CONFIG.displayMs);
      }
    };

    const loadAndStart = async () => {
      try {
        if (!cachedFeed) {
          const resp = await fetch('/api/data', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'social_proof' }),
          });
          if (!resp.ok) return;
          cachedFeed = await resp.json();
        }
        if (!mountedRef.current || !cachedFeed?.enabled || !Array.isArray(cachedFeed.items) || cachedFeed.items.length === 0) {
          return;
        }
        itemsRef.current = cachedFeed.items;
        nextTimerRef.current = setTimeout(showNext, CONFIG.startDelayMs);
      } catch {
        // Silent fail — never disrupt storefront
      }
    };

    if (typeof window.requestIdleCallback === 'function') {
      const idleId = window.requestIdleCallback(loadAndStart, { timeout: 4000 });
      return () => {
        mountedRef.current = false;
        window.cancelIdleCallback?.(idleId);
        clearTimers();
      };
    }

    const startTimer = setTimeout(loadAndStart, 2000);
    return () => {
      mountedRef.current = false;
      clearTimeout(startTimer);
      clearTimers();
    };
  }, [dismissedForSession, isExcludedRoute, clearTimers, scheduleHide]);

  if (!notice || dismissedForSession || isExcludedRoute(pathname)) return null;

  const targetUrl = `${notice.productUrl}?utm_source=site&utm_medium=social_proof&utm_campaign=${notice.type}`;
  const headline =
    notice.type === 'purchase' && notice.locationLabel
      ? `Someone in ${notice.locationLabel} bought ${notice.productName}`
      : notice.type === 'promo'
      ? `Current offer: ${notice.productName}`
      : `In stock now: ${notice.productName}`;

  const subline =
    notice.type === 'purchase'
      ? `${notice.timeBucket} · Verified purchase`
      : notice.type === 'promo'
      ? 'Special pricing available · View product'
      : 'Authentic catalog release · View product';

  return (
    <div
      className={`social-proof-popup${exiting ? ' exit' : ''}`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <Link
        to={targetUrl}
        className="social-proof-popup__link"
        aria-label={`${headline}. ${subline}`}
      >
        {notice.productImage ? (
          <img
            src={notice.productImage}
            alt=""
            width="50"
            height="50"
            loading="lazy"
            className="social-proof-popup__img"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        ) : null}
        <div className="social-proof-popup__content">
          <div className="social-proof-popup__text">{headline}</div>
          <div className="social-proof-popup__time">{subline}</div>
        </div>
      </Link>
      <button
        type="button"
        className="social-proof-popup__close"
        onClick={handleDismiss}
        aria-label="Dismiss notification and hide for this session"
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
