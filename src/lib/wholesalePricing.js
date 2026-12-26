/**
 * Centralized Wholesale & Bulk Tier Pricing Engine (Single Source of Truth)
 * Uses integer cents to avoid floating-point rounding drift.
 */

export const WHOLESALE_MOQ = 6;
export const TIER_COUNTING_MODE = 'wholeCart'; // 'perProduct' | 'perCategory' | 'wholeCart'

export const WHOLESALE_TIERS = [
  { id: 'retail', label: 'Retail', minQty: 1, maxQty: 5, discountPercent: 0, badge: null },
  { id: 'bulk-1', label: 'Bulk 1', minQty: 6, maxQty: 11, discountPercent: 10, badge: null },
  { id: 'bulk-2', label: 'Bulk 2', minQty: 12, maxQty: 24, discountPercent: 15, badge: 'Most popular' },
  { id: 'bulk-3', label: 'Bulk 3', minQty: 25, maxQty: 49, discountPercent: 20, badge: null },
  { id: 'bulk-4', label: 'Bulk 4', minQty: 50, maxQty: 99, discountPercent: 25, badge: null },
  { id: 'bulk-5', label: 'Bulk 5', minQty: 100, maxQty: null, discountPercent: 30, badge: 'Best value' },
];

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

export function formatCurrency(amount) {
  return currencyFormatter.format(Number(amount || 0));
}

export function isWholesaleEligible(product) {
  if (!product) return false;
  const price = Number(product.price);
  if (!Number.isFinite(price) || price <= 0) return false;
  // Exclude pre-bundled master-case items so discounts don't stack unintentionally
  return product.category !== 'wholesale';
}

export function getTiers() {
  return WHOLESALE_TIERS;
}

export function getTopDiscountPercent() {
  return WHOLESALE_TIERS[WHOLESALE_TIERS.length - 1].discountPercent;
}

export function getActiveTier(totalQty) {
  const qty = Math.max(0, Math.floor(Number(totalQty) || 0));
  if (qty <= 0) return WHOLESALE_TIERS[0];
  let matched = WHOLESALE_TIERS[0];
  for (const tier of WHOLESALE_TIERS) {
    if (qty >= tier.minQty && (tier.maxQty === null || qty <= tier.maxQty)) {
      matched = tier;
      break;
    }
    if (qty >= tier.minQty) matched = tier;
  }
  return matched;
}

export function getNextTier(totalQty) {
  const qty = Math.max(0, Math.floor(Number(totalQty) || 0));
  for (const tier of WHOLESALE_TIERS) {
    if (qty < tier.minQty) {
      return {
        ...tier,
        unitsNeeded: tier.minQty - qty,
      };
    }
  }
  return null;
}

export function getUnitPrice(product, totalQty) {
  const baseCents = Math.round(Number(product?.price || 0) * 100);
  if (!isWholesaleEligible(product)) {
    return baseCents / 100;
  }
  const tier = getActiveTier(totalQty);
  const discountedCents = Math.round(baseCents * (100 - tier.discountPercent) / 100);
  return discountedCents / 100;
}

export function getLineTotal(product, qty, totalCartQty) {
  const q = Math.max(0, Math.floor(Number(qty) || 0));
  const unitCents = Math.round(getUnitPrice(product, totalCartQty) * 100);
  return (unitCents * q) / 100;
}

export function computeOrderSummary(selectedEntries) {
  // selectedEntries: Array<{ product, qty }>
  const valid = selectedEntries.filter(e => e.product && e.qty > 0);
  const totalQty = valid.reduce((sum, e) => sum + Math.floor(e.qty), 0);
  const eligibleQty = valid.reduce(
    (sum, e) => sum + (isWholesaleEligible(e.product) ? Math.floor(e.qty) : 0),
    0
  );
  const activeTier = getActiveTier(eligibleQty);
  const nextTier = getNextTier(eligibleQty);

  let retailSubtotalCents = 0;
  let discountedSubtotalCents = 0;

  const lines = valid.map(({ product, qty }) => {
    const q = Math.floor(qty);
    const retailUnitCents = Math.round(Number(product.price || 0) * 100);
    const eligible = isWholesaleEligible(product);
    const appliedDiscount = eligible ? activeTier.discountPercent : 0;
    const unitCents = Math.round((retailUnitCents * (100 - appliedDiscount)) / 100);
    const lineRetailCents = retailUnitCents * q;
    const lineTotalCents = unitCents * q;

    retailSubtotalCents += lineRetailCents;
    discountedSubtotalCents += lineTotalCents;

    return {
      product,
      qty: q,
      retailUnitPrice: retailUnitCents / 100,
      unitPrice: unitCents / 100,
      unitSavings: (retailUnitCents - unitCents) / 100,
      lineTotal: lineTotalCents / 100,
      discountPercent: appliedDiscount,
      tierLabel: eligible ? activeTier.label : 'Standard',
    };
  });

  return {
    lines,
    totalQty,
    eligibleQty,
    activeTier,
    nextTier,
    meetsMoq: eligibleQty >= WHOLESALE_MOQ,
    retailSubtotal: retailSubtotalCents / 100,
    totalSavings: (retailSubtotalCents - discountedSubtotalCents) / 100,
    grandTotal: discountedSubtotalCents / 100,
  };
}

export function generateInvoiceNumber() {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `PI-${ymd}-${rand}`;
}
