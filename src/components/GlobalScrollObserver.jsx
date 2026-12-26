import { useEffect } from 'react';

const TARGET_SELECTORS = [
  '.animate-reveal',
  '.scroll-reveal',
  '[data-animate]',
  '.product-card',
  '.category-card',
  '.section-header',
  '.feature-card',
  '.about-block',
  '.info-panel',
].join(', ');

const MAX_STAGGER_INDEX = 5;

/**
 * Single shared IntersectionObserver for progressive-enhancement scroll reveals.
 * - Immediately unobserves elements after first reveal
 * - Respects prefers-reduced-motion
 * - Caps simultaneous stagger delays (max 225ms)
 * - Batches MutationObserver rescans via requestAnimationFrame
 */
export default function GlobalScrollObserver() {
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const revealAll = () => {
      document.querySelectorAll(TARGET_SELECTORS).forEach((el) => {
        el.classList.add('is-visible');
      });
    };

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      revealAll();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        let batchIdx = 0;
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const stagger = Math.min(batchIdx, MAX_STAGGER_INDEX);
          el.style.setProperty('--stagger-idx', String(stagger));
          el.classList.add('is-visible');
          observer.unobserve(el);
          batchIdx += 1;
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    const observeExisting = () => {
      document.querySelectorAll(TARGET_SELECTORS).forEach((el) => {
        if (el.dataset.revealInit || el.classList.contains('is-visible')) return;
        // Never hide hero LCP containers
        if (el.closest('.hero-video')) {
          el.classList.add('is-visible');
          el.dataset.revealInit = '1';
          return;
        }
        el.dataset.revealInit = '1';
        if (!el.hasAttribute('data-animate') && !el.classList.contains('scroll-reveal')) {
          el.classList.add('animate-reveal');
        }
        observer.observe(el);
      });
    };

    observeExisting();

    let rafId = null;
    const mutationObserver = new MutationObserver((mutations) => {
      if (rafId !== null) return;
      const hasAdded = mutations.some((m) => m.addedNodes.length > 0);
      if (!hasAdded) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        observeExisting();
      });
    });

    mutationObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      mutationObserver.disconnect();
    };
  }, []);

  return null;
}
