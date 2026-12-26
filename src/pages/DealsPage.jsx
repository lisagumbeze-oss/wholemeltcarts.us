import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Truck, Layers, ShieldCheck, Clock } from 'lucide-react';
import SEO from '../components/SEO';
import ProductCard from '../components/ProductCard';
import { db } from '../lib/db';
import { products as localProducts } from '../data/products';
import promoCalendar from '../../seo/promo-calendar.json';
import QuickAnswer from '../components/QuickAnswer';

function getRemainingTime(endIso) {
  const diff = Math.max(0, new Date(endIso).getTime() - Date.now());
  return {
    expired: diff <= 0,
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

const DEALS_FAQS = [
  {
    q: 'What is the New Year 2027 offer at Whole Melt Extracts?',
    a: 'Orders over $150 qualify for Free Shipping automatically during the New Year 2027 Event (through Jan 3, 2027 UTC), alongside our freshly lowered catalog prices and mix-and-match bulk savings up to 30% off at 6+ units.',
  },
  {
    q: 'Do I need a promo code for Free Shipping or bulk savings?',
    a: 'No code is needed. Bulk discounts apply automatically by total unit quantity on the Wholesale page, and Free Shipping applies to qualifying orders over $150.',
  },
  {
    q: 'Can seasonal offers be stacked with wholesale master cases?',
    a: 'Pre-bundled wholesale master cases are already discounted and do not stack with additional bulk percentages. Free Shipping combines with eligible orders over $150.',
  },
];

export default function DealsPage() {
  const campaign = promoCalendar.activeCampaign;
  const [countdown, setCountdown] = useState(() => getRemainingTime(campaign.end));
  const [products, setProducts] = useState([]);

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown(getRemainingTime(campaign.end));
    }, 1000);
    return () => clearInterval(id);
  }, [campaign.end]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const { data } = await db.from('products').select('*').limit(8);
        if (!cancelled) setProducts(data && data.length > 0 ? data : localProducts.slice(0, 8));
      } catch {
        if (!cancelled) setProducts(localProducts.slice(0, 8));
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: DEALS_FAQS.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <div className="deals-page">
      <SEO
        title={`${campaign.name} Deals | Whole Melt Extracts Official`}
        description="Shop seasonal offers from Whole Melt Extracts: Free Shipping on orders over $150, freshly lowered catalog pricing, and mix-and-match bulk savings up to 30% off."
        canonical="/deals"
        schema={faqSchema}
      />

      {/* ═══ Hero ═══ */}
      <section className="page-header">
        <div className="container text-center">
          <span className="section-header__tag">
            <Sparkles size={14} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: '4px' }} />
            {campaign.badge}
          </span>
          <h1 className="page-header__title">{campaign.headline}</h1>
          <p className="page-header__desc" style={{ maxWidth: '720px', margin: '0 auto 2rem' }}>
            {campaign.subheadline}
          </p>

          {!countdown.expired ? (
            <div
              aria-label="Offer countdown"
              style={{
                display: 'inline-flex',
                gap: '0.75rem',
                padding: '0.85rem 1.4rem',
                background: '#FFFFFF',
                border: '1px solid rgba(154,116,34,0.28)',
                borderRadius: 'var(--radius-md)',
                marginBottom: '2rem',
                boxShadow: 'var(--glass-shadow)',
              }}
            >
              <Clock size={18} color="var(--primary)" style={{ alignSelf: 'center' }} aria-hidden="true" />
              {[
                { label: 'Days', value: countdown.days },
                { label: 'Hrs', value: countdown.hours },
                { label: 'Min', value: countdown.minutes },
                { label: 'Sec', value: countdown.seconds },
              ].map((u) => (
                <div key={u.label} style={{ textAlign: 'center', minWidth: '46px' }}>
                  <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.1 }}>
                    {String(u.value).padStart(2, '0')}
                  </div>
                  <div style={{ fontSize: '0.68rem', textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.06em' }}>
                    {u.label}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="glass-card" style={{ display: 'inline-block', padding: '0.85rem 1.5rem', marginBottom: '2rem' }}>
              This seasonal event has ended. Explore our latest pricing and bulk tiers below.
            </div>
          )}

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/shop" className="btn btn-primary btn-lg">Shop All Products</Link>
            <Link to="/wholesale" className="btn btn-outline btn-lg">Build Bulk Order (Up to 30% Off)</Link>
          </div>
        </div>
      </section>

      {/* ═══ Active Offer Package ═══ */}
      <section className="section">
        <div className="container">
          <QuickAnswer
            id="deals"
            question="What is the current seasonal offer at Whole Melt Extracts?"
            answer="During the New Year 2027 Event (through January 3, 2027 UTC), orders over $150 qualify for automatic Free Shipping with no code required. Shoppers also benefit from freshly reduced retail catalog pricing and automatic mix-and-match bulk savings up to 30% off."
            linkTo="/wholesale"
            linkLabel="View wholesale tiers."
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem' }}>
            <div className="glass-card" style={{ padding: '2rem' }}>
              <Truck size={28} color="var(--accent)" style={{ marginBottom: '1rem' }} />
              <h2 style={{ fontSize: '1.45rem', marginBottom: '0.5rem' }}>Free Shipping Over ${campaign.freeShippingThreshold}</h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
                Orders over ${campaign.freeShippingThreshold} qualify for complimentary discreet shipping during the event window. No code required.
              </p>
            </div>
            <div className="glass-card" style={{ padding: '2rem' }}>
              <Layers size={28} color="var(--primary)" style={{ marginBottom: '1rem' }} />
              <h2 style={{ fontSize: '1.45rem', marginBottom: '0.5rem' }}>Mix &amp; Match Bulk Tiers</h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
                Combine 6+ eligible items for 10% off, up to 30% off at 100+ units, with an instant Proforma Invoice before checkout.
              </p>
            </div>
            <div className="glass-card" style={{ padding: '2rem' }}>
              <ShieldCheck size={28} color="var(--accent)" style={{ marginBottom: '1rem' }} />
              <h2 style={{ fontSize: '1.45rem', marginBottom: '0.5rem' }}>New Lower Everyday Prices</h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
                93 retail items were permanently reduced by 10%–15% with transparent pricing across listings, cart, and checkout.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ Featured Picks ═══ */}
      <section className="section bg-deep">
        <div className="container">
          <div className="text-center" style={{ marginBottom: '2.5rem' }}>
            <h2 style={{ fontSize: '2.2rem', marginBottom: '0.5rem' }}>Featured Picks</h2>
            <p style={{ color: 'var(--text-secondary)' }}>Live catalog pricing direct from Whole Melt Extracts.</p>
          </div>
          <div className="product-grid">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      </section>

      {/* ═══ Terms & FAQ ═══ */}
      <section className="section">
        <div className="container" style={{ maxWidth: '820px' }}>
          <h2 className="text-center" style={{ fontSize: '2rem', marginBottom: '1.75rem' }}>Offer Terms &amp; FAQs</h2>
          <div style={{ display: 'grid', gap: '1rem' }}>
            {DEALS_FAQS.map((item) => (
              <div key={item.q} className="glass-card" style={{ padding: '1.35rem 1.5rem' }}>
                <h3 style={{ fontSize: '1.1rem', marginBottom: '0.4rem' }}>{item.q}</h3>
                <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)' }}>{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
