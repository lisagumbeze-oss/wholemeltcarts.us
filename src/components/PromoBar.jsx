import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { X, Sparkles } from 'lucide-react';
import promoCalendar from '../../seo/promo-calendar.json';

const DISMISS_KEY = 'wm_promo_bar_dismissed_nye2027';

export default function PromoBar() {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [active, setActive] = useState(false);

  const campaign = promoCalendar?.activeCampaign;

  useEffect(() => {
    if (!campaign?.enabled) return;
    const now = Date.now();
    const start = new Date(campaign.start).getTime();
    const end = new Date(campaign.end).getTime();
    setActive(now >= start && now <= end);
  }, [campaign]);

  if (!campaign?.enabled || !active || dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div
      role="region"
      aria-label="Current seasonal promotion"
      style={{
        background: 'linear-gradient(90deg, #181612 0%, #242019 50%, #1F5F4A 100%)',
        color: '#FAF8F4',
        fontSize: '0.82rem',
        padding: '0.55rem 2.75rem 0.55rem 1rem',
        textAlign: 'center',
        position: 'relative',
        zIndex: 110,
      }}
    >
      <Link
        to="/deals?utm_source=site&utm_medium=announcement_bar&utm_campaign=nye_2027"
        style={{
          color: '#FAF8F4',
          textDecoration: 'none',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.45rem',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        <Sparkles size={14} color="#E8C547" aria-hidden="true" />
        <span>
          <strong style={{ color: '#F0D999' }}>{campaign.name}:</strong>{' '}
          Free Shipping on orders over <strong>${campaign.freeShippingThreshold}</strong> + save up to <strong>30% off</strong> bulk orders (6+ units)
        </span>
        <span style={{ textDecoration: 'underline', fontWeight: 700, color: '#F0D999', marginLeft: '0.25rem' }}>
          View Deals →
        </span>
      </Link>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss announcement"
        style={{
          position: 'absolute',
          right: '0.65rem',
          top: '50%',
          transform: 'translateY(-50%)',
          background: 'transparent',
          border: 'none',
          color: 'rgba(250,248,244,0.8)',
          cursor: 'pointer',
          padding: '0.25rem',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <X size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
