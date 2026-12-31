import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Send,
  Award,
  Globe,
  Database,
  ShieldCheck,
  CheckCircle2,
  PackageSearch,
  Download,
  Mail,
  ShoppingCart,
  Search,
  X,
} from 'lucide-react';
import SEO from '../components/SEO';
import QuickAnswer from '../components/QuickAnswer';
import ContactChannelIcons from '../components/ContactChannelIcons';
import { setLiveContactContext } from '../lib/contact';
import { db } from '../lib/db';
import { useCart } from '../context/CartContext';
import { products as localProducts } from '../data/products';
import {
  WHOLESALE_TIERS,
  WHOLESALE_MOQ,
  isWholesaleEligible,
  computeOrderSummary,
  formatCurrency,
  generateInvoiceNumber,
  getTopDiscountPercent,
} from '../lib/wholesalePricing';

const WHOLESALE_FAQS = [
  {
    q: 'What is the minimum order quantity (MOQ) for bulk pricing?',
    a: `Bulk tier discounts start at ${WHOLESALE_MOQ} total units (mix-and-match across eligible products) for 10% off, scaling up to ${getTopDiscountPercent()}% off at 100+ units.`,
  },
  {
    q: 'Can I mix and match different strains and categories?',
    a: 'Yes. All wholesale-eligible items in your selection count toward your combined volume tier automatically.',
  },
  {
    q: 'Can I get an invoice before I pay?',
    a: 'Yes. Select your products in the bulk order builder and click "Download your invoice" or "Send invoice by email" directly beside Checkout to receive a Proforma Invoice with full pricing details.',
  },
  {
    q: 'How do I complete payment for wholesale orders?',
    a: 'Click Checkout to proceed through our standard encrypted checkout with your applied bulk selection.',
  },
];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openProformaInvoiceWindow(summary, invoiceNumber, buyer = {}) {
  const issueDate = new Date();
  const validUntil = new Date(issueDate.getTime() + 7 * 24 * 60 * 60 * 1000);
  const fmtDate = (d) =>
    d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  const rowsHtml = summary.lines
    .map(
      (line, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${escapeHtml(line.product.name)}</strong><br/><span style="color:#666;font-size:11px;">Category: ${escapeHtml(line.product.category || 'N/A')} · ID: ${escapeHtml(line.product.id)}</span></td>
        <td style="text-align:center;">${line.qty}</td>
        <td style="text-align:right;">${formatCurrency(line.retailUnitPrice)}</td>
        <td style="text-align:center;">${escapeHtml(line.tierLabel)}${line.discountPercent ? ` (-${line.discountPercent}%)` : ''}</td>
        <td style="text-align:right;">${formatCurrency(line.unitPrice)}</td>
        <td style="text-align:right;"><strong>${formatCurrency(line.lineTotal)}</strong></td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Proforma Invoice ${escapeHtml(invoiceNumber)} — Whole Melt Extracts</title>
  <style>
    body { font-family: Arial, sans-serif; color: #181612; margin: 32px; line-height: 1.5; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #9A7422; padding-bottom: 16px; margin-bottom: 24px; }
    .brand { font-size: 22px; font-weight: 700; color: #9A7422; }
    .meta { text-align: right; font-size: 13px; color: #4E493F; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 13px; }
    th { background: #F2EFE8; text-align: left; padding: 10px 8px; border-bottom: 1px solid #d4cfc3; }
    td { padding: 10px 8px; border-bottom: 1px solid #ebe6db; vertical-align: top; }
    .totals { max-width: 340px; margin-left: auto; font-size: 14px; }
    .totals div { display: flex; justify-content: space-between; padding: 5px 0; }
    .grand { font-size: 17px; font-weight: 700; border-top: 2px solid #181612; margin-top: 8px; padding-top: 10px; }
    .note { margin-top: 28px; padding: 12px 14px; background: #FAF8F4; border-left: 3px solid #9A7422; font-size: 12px; color: #4E493F; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:16px;">
    <button onclick="window.print()" style="padding:8px 16px;background:#9A7422;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:600;">Print / Save as PDF</button>
  </div>
  <div class="head">
    <div>
      <div class="brand">Whole Melt Extracts</div>
      <div style="font-size:12px;color:#555;">Official Wholesale &amp; Bulk Division<br/>sales@wholemeltcarts.us · https://wholemeltcarts.us/</div>
    </div>
    <div class="meta">
      <div style="font-size:18px;font-weight:700;color:#181612;">PROFORMA INVOICE</div>
      <div>Invoice #: <strong>${escapeHtml(invoiceNumber)}</strong></div>
      <div>Issue Date: ${fmtDate(issueDate)}</div>
      <div>Valid Until: ${fmtDate(validUntil)}</div>
    </div>
  </div>
  ${buyer.name || buyer.email ? `<div style="margin-bottom:16px;font-size:13px;"><strong>Prepared For:</strong> ${escapeHtml(buyer.name || '')} ${buyer.email ? `(${escapeHtml(buyer.email)})` : ''}</div>` : ''}
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Product Details</th>
        <th style="text-align:center;">Qty</th>
        <th style="text-align:right;">Retail</th>
        <th style="text-align:center;">Tier</th>
        <th style="text-align:right;">Unit Price</th>
        <th style="text-align:right;">Line Total</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="totals">
    <div><span>Retail Subtotal:</span><span>${formatCurrency(summary.retailSubtotal)}</span></div>
    <div style="color:#1F5F4A;"><span>Bulk Tier Savings:</span><span>-${formatCurrency(summary.totalSavings)}</span></div>
    <div><span>Shipping:</span><span>Calculated at checkout</span></div>
    <div><span>Taxes:</span><span>Calculated at checkout</span></div>
    <div class="grand"><span>Estimated Total (USD):</span><span>${formatCurrency(summary.grandTotal)}</span></div>
  </div>
  <div class="note">
    <strong>Important Notice:</strong> This is a <strong>Proforma Invoice</strong> (price quote &amp; order summary), not a receipt or tax invoice. Prices remain valid for 7 days subject to inventory availability. Final shipping and checkout confirmation occur on wholemeltcarts.us.
  </div>
</body>
</html>`;

  const w = window.open('', '_blank', 'noopener,noreferrer');
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
  }
}

export default function WholesalePage() {
  const navigate = useNavigate();
  const { addToCart } = useCart();

  // Catalog state for Bulk Order Builder
  const [catalog, setCatalog] = useState([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [quantities, setQuantities] = useState({});
  const [lastInvoiceNo, setLastInvoiceNo] = useState('');

  // Email Invoice Modal
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [invoiceEmail, setInvoiceEmail] = useState('');
  const [invoiceName, setInvoiceName] = useState('');
  const [invoiceSending, setInvoiceSending] = useState(false);
  const [invoiceStatus, setInvoiceStatus] = useState(null);

  // Inquiry Form
  const [form, setForm] = useState({
    name: '',
    email: '',
    business_name: '',
    location: '',
    estimated_volume: '50-100',
    message: '',
  });
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadCatalog() {
      try {
        const { data } = await db.from('products').select('*');
        if (cancelled) return;
        const rows = data && data.length > 0 ? data : localProducts;
        setCatalog(rows.filter(isWholesaleEligible));
      } catch {
        if (!cancelled) setCatalog(localProducts.filter(isWholesaleEligible));
      }
    }
    loadCatalog();
    return () => { cancelled = true; };
  }, []);

  const categories = useMemo(
    () => ['all', ...new Set(catalog.map((p) => p.category).filter(Boolean))],
    [catalog]
  );

  const filteredCatalog = useMemo(() => {
    return catalog.filter((p) => {
      const matchesCat = catFilter === 'all' || p.category === catFilter;
      const matchesSearch =
        !search.trim() || p.name.toLowerCase().includes(search.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [catalog, catFilter, search]);

  const summary = useMemo(() => {
    const entries = catalog.map((product) => ({
      product,
      qty: Number(quantities[product.id] || 0),
    }));
    return computeOrderSummary(entries);
  }, [catalog, quantities]);

  useEffect(() => {
    setLiveContactContext({
      type: 'wholesale',
      lines: summary.lines,
      category: catFilter,
      invoiceNo: lastInvoiceNo,
    });
    return () => setLiveContactContext(null);
  }, [summary.lines, catFilter, lastInvoiceNo]);

  const updateQty = (productId, rawVal) => {
    const val = Math.max(0, Math.floor(Number(rawVal) || 0));
    setQuantities((prev) => ({ ...prev, [productId]: val }));
  };

  const handleCheckout = () => {
    if (summary.lines.length === 0) return;
    for (const line of summary.lines) {
      addToCart({ ...line.product, price: line.unitPrice }, line.qty);
    }
    navigate('/checkout');
  };

  const handleDownloadInvoice = () => {
    if (summary.lines.length === 0) return;
    const invNo = generateInvoiceNumber();
    setLastInvoiceNo(invNo);
    openProformaInvoiceWindow(summary, invNo);
  };

  const handleSendInvoiceEmail = async (e) => {
    e.preventDefault();
    if (!invoiceEmail || summary.lines.length === 0) return;
    setInvoiceSending(true);
    setInvoiceStatus(null);
    const invNo = generateInvoiceNumber();
    setLastInvoiceNo(invNo);
    const linesText = summary.lines
      .map(
        (l) =>
          `${l.qty}x ${l.product.name} @ ${formatCurrency(l.unitPrice)} (${l.tierLabel}) = ${formatCurrency(l.lineTotal)}`
      )
      .join('\n');

    try {
      const resp = await fetch('/api/wholesale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: invoiceName || 'Wholesale Buyer',
          email: invoiceEmail,
          business_name: `Proforma Invoice ${invNo}`,
          location: 'Online Builder',
          estimated_volume: `${summary.totalQty} units`,
          message: `Proforma Invoice ${invNo}\nEstimated Total: ${formatCurrency(summary.grandTotal)}\nTier Savings: -${formatCurrency(summary.totalSavings)}\n\nSelected Items:\n${linesText}`,
        }),
      });
      const json = await resp.json();
      if (!json.success) throw new Error(json.error || 'Could not send invoice.');
      setInvoiceStatus({ type: 'success', text: `Invoice ${invNo} sent to ${invoiceEmail}.` });
    } catch (err) {
      setInvoiceStatus({ type: 'error', text: err.message || 'Failed to send invoice.' });
    } finally {
      setInvoiceSending(false);
    }
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await fetch('/api/wholesale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (result.success) setSubmitted(true);
      else throw new Error(result.error || 'Failed to send inquiry.');
    } catch (err) {
      console.error('Wholesale inquiry error:', err);
      alert('Failed to send inquiry. Please email sales@wholemeltcarts.us');
    } finally {
      setLoading(false);
    }
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: WHOLESALE_FAQS.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <div className="wholesale-page">
      <SEO
        title="Wholesale & Bulk Orders | Whole Melt Extracts Official"
        description={`Buy Whole Melt Extracts in bulk with public tiered discounts from ${WHOLESALE_MOQ}+ units up to ${getTopDiscountPercent()}% off. Download a Proforma Invoice before checkout.`}
        canonical="/wholesale"
        ogType="website"
        schema={faqSchema}
      />

      {/* ═══ 1. Hero ═══ */}
      <section className="page-header">
        <div className="container text-center">
          <span className="section-header__tag">
            <PackageSearch size={14} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: '4px' }} />
            Public Bulk Pricing
          </span>
          <h1 className="page-header__title">
            Wholesale &amp; <span className="text-gradient">Bulk Orders</span>
          </h1>
          <p className="page-header__desc" style={{ maxWidth: '720px', margin: '0 auto 2rem' }}>
            No login or approval gate required. Mix and match {WHOLESALE_MOQ}+ eligible units across our catalog to unlock automatic tier discounts up to {getTopDiscountPercent()}% off per unit.
          </p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <a href="#bulk-builder" className="btn btn-primary btn-lg">Build Bulk Order</a>
            <a href="#inquiry" className="btn btn-outline btn-lg">Ask About Large Orders</a>
          </div>
        </div>
      </section>

      {/* ═══ 2. Tier Pricing Ladder ═══ */}
      <section className="section">
        <div className="container">
          <QuickAnswer
            id="wholesale"
            question="How do I order Whole Melt Extracts in bulk or wholesale?"
            answer="Anyone can order Whole Melt Extracts in bulk without a login or approval gate. Mix and match 6 or more eligible units in the bulk builder below to unlock automatic tier discounts from 10% up to 30% off at 100+ units, and download a Proforma Invoice before checkout."
            linkTo="/shop"
            linkLabel="Browse the full catalog."
          />
          <div className="text-center" style={{ marginBottom: '2.5rem' }}>
            <h2 style={{ fontSize: '2.2rem', marginBottom: '0.6rem' }}>Quantity Tier Pricing</h2>
            <p style={{ color: 'var(--text-secondary)' }}>Mix-and-match across all eligible products. Every unit lowers your price.</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '1rem' }}>
            {WHOLESALE_TIERS.map((tier) => (
              <div
                key={tier.id}
                className="glass-card"
                style={{
                  padding: '1.5rem 1.25rem',
                  textAlign: 'center',
                  borderColor: tier.badge ? 'var(--primary)' : undefined,
                  position: 'relative',
                }}
              >
                {tier.badge && (
                  <span style={{
                    position: 'absolute',
                    top: '-10px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    background: 'var(--primary)',
                    color: '#FFFFFF',
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    padding: '0.2rem 0.65rem',
                    borderRadius: '999px',
                    whiteSpace: 'nowrap',
                  }}>
                    {tier.badge}
                  </span>
                )}
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  {tier.label}
                </div>
                <div style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--primary)', margin: '0.4rem 0' }}>
                  {tier.discountPercent === 0 ? 'Retail' : `${tier.discountPercent}% OFF`}
                </div>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  {tier.maxQty ? `${tier.minQty}–${tier.maxQty} units` : `${tier.minQty}+ units`}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ 3. Bulk Order Builder + Order Summary + Proforma Invoice ═══ */}
      <section id="bulk-builder" className="section bg-deep">
        <div className="container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
            <div>
              <h2 style={{ fontSize: '2.2rem', marginBottom: '0.35rem' }}>Bulk Order Builder</h2>
              <p style={{ color: 'var(--text-secondary)' }}>Enter quantities below to see live tier pricing and download your Proforma Invoice.</p>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative' }}>
                <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search products…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ paddingLeft: '2.4rem', minWidth: '220px' }}
                />
              </div>
              <select
                className="form-select"
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                aria-label="Filter by category"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c === 'all' ? 'All Categories' : c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.6fr) minmax(300px, 0.9fr)', gap: '2rem', alignItems: 'start' }}>
            {/* Product Table */}
            <div className="admin-card" style={{ padding: 0, overflowX: 'auto' }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Retail</th>
                    <th>Tier Price</th>
                    <th style={{ width: '110px' }}>Qty</th>
                    <th style={{ textAlign: 'right' }}>Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCatalog.map((product) => {
                    const qty = Number(quantities[product.id] || 0);
                    const unitDiscounted =
                      Math.round(Number(product.price) * (100 - summary.activeTier.discountPercent)) / 100;
                    return (
                      <tr key={product.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <img
                              src={product.images?.[0] || product.image}
                              alt=""
                              width="42"
                              height="42"
                              loading="lazy"
                              style={{ borderRadius: '6px', objectFit: 'cover', border: '1px solid rgba(24,22,18,0.08)' }}
                            />
                            <div>
                              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{product.name}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{product.category}</div>
                            </div>
                          </div>
                        </td>
                        <td style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>{formatCurrency(product.price)}</td>
                        <td style={{ fontWeight: 600, color: summary.activeTier.discountPercent > 0 ? 'var(--accent)' : 'var(--text-primary)' }}>
                          {formatCurrency(unitDiscounted)}
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            inputMode="numeric"
                            aria-label={`Quantity for ${product.name}`}
                            className="form-input"
                            style={{ width: '82px', padding: '0.45rem 0.6rem', textAlign: 'center' }}
                            value={qty === 0 ? '' : qty}
                            placeholder="0"
                            onChange={(e) => updateQty(product.id, e.target.value)}
                          />
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>
                          {qty > 0 ? formatCurrency(unitDiscounted * qty) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Running Order Summary */}
            <aside className="glass-card" style={{ padding: '2rem', position: 'sticky', top: '96px' }} aria-live="polite">
              <h3 style={{ fontSize: '1.45rem', marginBottom: '1rem' }}>Order Summary</h3>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Selected Units</span>
                <strong>{summary.totalQty}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Active Tier</span>
                <strong style={{ color: 'var(--primary)' }}>
                  {summary.activeTier.label} ({summary.activeTier.discountPercent}% off)
                </strong>
              </div>
              {summary.nextTier && (
                <div style={{ background: 'var(--bg-surface)', borderRadius: '8px', padding: '0.65rem 0.85rem', fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0.85rem 0' }}>
                  Add <strong>{summary.nextTier.unitsNeeded} more</strong> unit{summary.nextTier.unitsNeeded === 1 ? '' : 's'} to unlock{' '}
                  <strong>{summary.nextTier.discountPercent}% off</strong> ({summary.nextTier.label}).
                </div>
              )}
              <hr style={{ border: 'none', borderTop: '1px solid rgba(24,22,18,0.08)', margin: '1rem 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '0.4rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Retail Subtotal</span>
                <span>{formatCurrency(summary.retailSubtotal)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '0.75rem', color: 'var(--accent)', fontWeight: 600 }}>
                <span>Tier Savings</span>
                <span>-{formatCurrency(summary.totalSavings)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.25rem', fontWeight: 700, marginBottom: '1.5rem' }}>
                <span>Total</span>
                <span>{formatCurrency(summary.grandTotal)}</span>
              </div>

              {/* Required button order: Checkout, Download your invoice, Send invoice by email */}
              <div style={{ display: 'grid', gap: '0.65rem' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  disabled={summary.lines.length === 0}
                  onClick={handleCheckout}
                >
                  <ShoppingCart size={16} /> Checkout
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ width: '100%' }}
                  disabled={summary.lines.length === 0}
                  onClick={handleDownloadInvoice}
                >
                  <Download size={16} /> Download your invoice
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ width: '100%' }}
                  disabled={summary.lines.length === 0}
                  onClick={() => {
                    setInvoiceStatus(null);
                    setInvoiceModalOpen(true);
                  }}
                >
                  <Mail size={16} /> Send invoice by email
                </button>
              </div>
              {summary.lines.length === 0 && (
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center', marginTop: '0.75rem' }}>
                  Select products to create your invoice.
                </p>
              )}
              <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid rgba(24,22,18,0.08)' }}>
                <ContactChannelIcons
                  mode="wholesale"
                  variant="icons"
                  location="wholesale"
                  wholesale={{ lines: summary.lines, category: catFilter, invoiceNo: lastInvoiceNo }}
                  caption="Ask about this bulk order"
                />
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* ═══ 4. Benefits + Large-Order Inquiry Form ═══ */}
      <section id="inquiry" className="section">
        <div className="container">
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 0.85fr)', gap: '3.5rem', alignItems: 'start' }}>
            <div>
              <h2 style={{ fontSize: '2rem', marginBottom: '2rem' }}>Why Partner With Us?</h2>
              <div style={{ display: 'grid', gap: '1.25rem' }}>
                {[
                  { icon: <Award size={22} />, title: 'Direct tier pricing', desc: 'Automatic volume discounts from 6 to 100+ units with no middleman markup.' },
                  { icon: <Globe size={22} />, title: 'Stealth global logistics', desc: 'Multi-layered discreet packaging across USA, Canada, and Europe.' },
                  { icon: <ShieldCheck size={22} />, title: 'Authenticity guarantee', desc: 'Every batch verified with COA documentation for retail partners.' },
                  { icon: <Database size={22} />, title: 'Priority stock allocation', desc: 'Early access to new drops and limited V6 inventory.' },
                ].map((b) => (
                  <div key={b.title} className="glass-card" style={{ padding: '1.25rem 1.5rem', display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
                    <div style={{ width: '42px', height: '42px', borderRadius: '50%', background: 'var(--primary-gradient)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {b.icon}
                    </div>
                    <div>
                      <h3 style={{ fontSize: '1.1rem', marginBottom: '0.3rem' }}>{b.title}</h3>
                      <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>{b.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <aside className="glass-card" style={{ padding: '2.25rem' }}>
              {submitted ? (
                <div style={{ textAlign: 'center', padding: '2.5rem 0' }}>
                  <CheckCircle2 size={52} style={{ margin: '0 auto 1rem', color: 'var(--accent)' }} />
                  <h3 style={{ marginBottom: '0.75rem', fontSize: '1.5rem' }}>Inquiry Received</h3>
                  <p style={{ color: 'var(--text-secondary)' }}>Our distribution team will reply to {form.email} shortly.</p>
                </div>
              ) : (
                <>
                  <h3 style={{ fontSize: '1.45rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Send size={18} color="var(--primary)" /> Custom Quote (500+ Units)
                  </h3>
                  <form onSubmit={handleSubmit}>
                    <div className="form-group" style={{ marginBottom: '1rem' }}>
                      <label className="form-label">Full Name</label>
                      <input type="text" name="name" className="form-input" value={form.name} onChange={handleChange} required />
                    </div>
                    <div className="form-group" style={{ marginBottom: '1rem' }}>
                      <label className="form-label">Business Email</label>
                      <input type="email" name="email" className="form-input" value={form.email} onChange={handleChange} required />
                    </div>
                    <div className="form-group" style={{ marginBottom: '1rem' }}>
                      <label className="form-label">Business Name</label>
                      <input type="text" name="business_name" className="form-input" value={form.business_name} onChange={handleChange} required />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Location</label>
                        <input type="text" name="location" className="form-input" value={form.location} onChange={handleChange} required />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Est. Volume</label>
                        <select name="estimated_volume" className="form-select" value={form.estimated_volume} onChange={handleChange}>
                          <option value="50-100">50–100 units</option>
                          <option value="100-500">100–500 units</option>
                          <option value="500-2000">500–2k units</option>
                          <option value="2000+">2,000+ units</option>
                        </select>
                      </div>
                    </div>
                    <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                      <label className="form-label">Details</label>
                      <textarea name="message" className="form-textarea" style={{ minHeight: '100px' }} value={form.message} onChange={handleChange} required />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
                      {loading ? 'Submitting...' : 'Submit Inquiry'}
                    </button>
                  </form>
                  <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid rgba(24,22,18,0.08)' }}>
                    <ContactChannelIcons
                      mode="wholesale"
                      variant="icons"
                      location="wholesale"
                      wholesale={{ lines: summary.lines, category: catFilter, invoiceNo: lastInvoiceNo }}
                      caption="Or message our wholesale desk directly"
                    />
                  </div>
                </>
              )}
            </aside>
          </div>
        </div>
      </section>

      {/* ═══ 5. FAQ ═══ */}
      <section className="section bg-deep">
        <div className="container" style={{ maxWidth: '820px' }}>
          <h2 className="text-center" style={{ fontSize: '2rem', marginBottom: '2rem' }}>Wholesale FAQs</h2>
          <div style={{ display: 'grid', gap: '1rem' }}>
            {WHOLESALE_FAQS.map((item) => (
              <div key={item.q} className="glass-card" style={{ padding: '1.35rem 1.5rem' }}>
                <h3 style={{ fontSize: '1.1rem', marginBottom: '0.4rem' }}>{item.q}</h3>
                <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)' }}>{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ Email Proforma Invoice Dialog ═══ */}
      {invoiceModalOpen && (
        <div className="admin-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="inv-modal-title">
          <div className="admin-modal">
            <div className="admin-modal__header">
              <h3 id="inv-modal-title" className="admin-modal__title">Send Invoice by Email</h3>
              <button
                type="button"
                className="admin-modal__close"
                onClick={() => setInvoiceModalOpen(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSendInvoiceEmail}>
              <div className="admin-modal__body">
                <p style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>
                  We&apos;ll send your Proforma Invoice ({summary.totalQty} units · <strong>{formatCurrency(summary.grandTotal)}</strong>) to the address below.
                </p>
                <div className="form-group" style={{ marginBottom: '1rem' }}>
                  <label className="form-label">Email Address *</label>
                  <input
                    type="email"
                    className="form-input"
                    required
                    value={invoiceEmail}
                    onChange={(e) => setInvoiceEmail(e.target.value)}
                    placeholder="buyer@company.com"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Name / Company (optional)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={invoiceName}
                    onChange={(e) => setInvoiceName(e.target.value)}
                    placeholder="Your name or business"
                  />
                </div>
                {invoiceStatus && (
                  <div style={{ marginTop: '1rem', fontSize: '0.9rem', color: invoiceStatus.type === 'success' ? 'var(--accent)' : '#b33a3a', fontWeight: 600 }}>
                    {invoiceStatus.text}
                  </div>
                )}
              </div>
              <div className="admin-modal__footer">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setInvoiceModalOpen(false)}>Close</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={invoiceSending}>
                  {invoiceSending ? 'Sending…' : 'Send Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
