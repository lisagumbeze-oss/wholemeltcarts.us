#!/usr/bin/env node
/**
 * Catalog Price Cut Engine — wholemeltcarts.us
 * Supports:
 *   node scripts/price-cut.mjs --dry-run
 *   node scripts/price-cut.mjs --apply
 *   node scripts/price-cut.mjs --rollback <backupFile>
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { query, getPool } from '../api/_utils/db.js';

dotenv.config();

const ROOT = process.cwd();
const SEO_DIR = path.join(ROOT, 'seo');
const CONFIG_PATH = path.join(SEO_DIR, 'price-cut.config.json');
const LEDGER_PATH = path.join(SEO_DIR, 'price-adjustments.json');
const LOCAL_PRODUCTS_PATH = path.join(ROOT, 'src', 'data', 'products.js');

function loadConfig() {
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
}

function getLedgerPath(seed) {
  return String(seed || '').includes('round2')
    ? path.join(SEO_DIR, 'price-adjustments-round2.json')
    : LEDGER_PATH;
}

function loadLedger(ledgerPath = LEDGER_PATH) {
  if (!fs.existsSync(ledgerPath)) {
    return { adjustments: {} };
  }
  const data = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
  data.adjustments = data.adjustments || {};
  return data;
}

// Deterministic sha256(seed + ":" + groupKey) -> [0, 1)
function seededUnit(seed, key) {
  const hash = crypto.createHash('sha256').update(`${seed}:${key}`).digest();
  return hash.readUInt32BE(0) / 0x100000000;
}

function deriveGroupKey(product) {
  const base = String(product.slug || product.name || product.id)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-(?:\d+-?packs?|\d+-?pcs?|\d+g|\d+oz|1-ounce|box-of-\d+)$/i, '')
    .replace(/^-|-$/g, '');
  return base || String(product.id);
}

function choosePercent(seed, key, config) {
  const { minPercent, maxPercent, stepPercent } = config;
  const steps = Math.round((maxPercent - minPercent) / stepPercent);
  const u = seededUnit(seed, key);
  const chosenStep = Math.min(steps, Math.round(u * steps));
  return Number((minPercent + chosenStep * stepPercent).toFixed(1));
}

// Integer minor-unit (cents) calculation + smart .99 rounding strictly inside [minP, maxP]
function computeNewCents(origCents, targetPercent, minP, maxP, minimumPrice = 1) {
  const rawCents = Math.round((origCents * (10000 - Math.round(targetPercent * 100))) / 10000);
  const minAllowedCents = Math.ceil((origCents * (10000 - Math.round(maxP * 100))) / 10000);
  const maxAllowedCents = Math.floor((origCents * (10000 - Math.round(minP * 100))) / 10000);
  const floorCents = Math.round(minimumPrice * 100);

  const baseDollars = Math.floor(rawCents / 100);
  const candidates = [];
  for (let d = baseDollars - 2; d <= baseDollars + 2; d++) {
    if (d < 0) continue;
    const c = d * 100 + 99;
    if (c >= floorCents && c >= minAllowedCents && c <= maxAllowedCents) {
      candidates.push(c);
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => Math.abs(a - rawCents) - Math.abs(b - rawCents));
    return candidates[0];
  }

  return Math.max(floorCents, Math.max(minAllowedCents, Math.min(maxAllowedCents, rawCents)));
}

function formatCents(c) {
  return Number((c / 100).toFixed(2));
}

function csvEscape(v) {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function readLocalProductsMap() {
  if (!fs.existsSync(LOCAL_PRODUCTS_PATH)) return new Map();
  const mod = await import(`file://${LOCAL_PRODUCTS_PATH.replace(/\\/g, '/')}`);
  const map = new Map();
  for (const p of mod.products || []) {
    map.set(String(p.id), Number(p.price));
  }
  return map;
}

function updateLocalProductsJs(priceById) {
  if (!fs.existsSync(LOCAL_PRODUCTS_PATH)) return 0;
  let src = fs.readFileSync(LOCAL_PRODUCTS_PATH, 'utf8');
  let updated = 0;
  for (const [id, newPrice] of priceById.entries()) {
    const escapedId = String(id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`("id":\\s*${escapedId},\\s*\\n\\s*"name":[^\\n]*\\n\\s*"category":[^\\n]*\\n\\s*"strain":[^\\n]*\\n\\s*"price":\\s*)([0-9]+(?:\\.[0-9]+)?)`, 'm');
    if (re.test(src)) {
      src = src.replace(re, `$1${newPrice}`);
      updated += 1;
    }
  }
  fs.writeFileSync(LOCAL_PRODUCTS_PATH, src, 'utf8');
  return updated;
}

async function loadExistingDbAdjustments(seed) {
  const map = new Map();
  try {
    const res = await query(
      'SELECT product_id, original_price, percent, new_price, effective_percent, adjustment_id, seed_id FROM public.price_adjustments WHERE seed_id = $1',
      [seed]
    );
    for (const row of res.rows) {
      map.set(String(row.product_id), {
        originalPrice: Number(row.original_price),
        percent: Number(row.percent),
        newPrice: Number(row.new_price),
        effectivePercent: Number(row.effective_percent),
        adjustmentId: row.adjustment_id,
        seed: row.seed_id,
      });
    }
  } catch {
    // Table may not exist yet on a fresh DB
  }
  return map;
}

async function computePlan(config) {
  const res = await query(
    'SELECT id, name, category, type, price, original_price, slug FROM public.products ORDER BY category, name'
  );
  const rows = res.rows;
  const dbAdjMap = await loadExistingDbAdjustments(config.seed);
  const ledgerPath = getLedgerPath(config.seed);
  const ledger = loadLedger(ledgerPath);
  const localMap = await readLocalProductsMap();
  const plan = [];

  for (const p of rows) {
    const idStr = String(p.id);
    const ledgerAdj = ledger.adjustments[idStr];
    const existingAdj =
      dbAdjMap.get(idStr) || (ledgerAdj && ledgerAdj.seed === config.seed ? ledgerAdj : null);
    const flags = [];

    // Idempotency: ALWAYS base calculations on stored originalPrice if already adjusted for THIS seed
    const oldPrice = existingAdj ? Number(existingAdj.originalPrice) : Number(p.price);
    const oldOriginalPrice = p.original_price != null ? Number(p.original_price) : null;

    if (existingAdj) {
      flags.push('already_adjusted_in_db');
    }

    let skipReason = null;
    if (!Number.isFinite(oldPrice) || oldPrice <= 0) skipReason = 'invalid_price';
    else if ((config.excludeCategories || []).includes(p.category)) skipReason = 'excluded_category';
    else if ((config.excludeProducts || []).includes(idStr)) skipReason = 'excluded_product';

    const groupKey = deriveGroupKey(p);

    if (skipReason) {
      flags.push(`skipped:${skipReason}`);
      plan.push({
        ...p,
        groupKey,
        skipped: true,
        skipReason,
        oldPrice,
        oldOriginalPrice,
        percent: 0,
        newPrice: oldPrice,
        newOriginalPrice: oldOriginalPrice,
        effectivePercent: 0,
        flags,
      });
      continue;
    }

    const isOnSale = oldOriginalPrice != null && oldOriginalPrice > oldPrice;
    if (isOnSale) flags.push('on_sale');

    let percent;
    let newPrice;
    let effectivePercent;

    if (existingAdj && existingAdj.seed === config.seed) {
      // Preserve exact already-applied adjustment for this seed (never double-cut or drift)
      percent = Number(existingAdj.percent);
      newPrice = Number(existingAdj.newPrice);
      effectivePercent = Number(existingAdj.effectivePercent);
    } else {
      percent = choosePercent(config.seed, groupKey, config);
      const origCents = Math.round(oldPrice * 100);
      const newCents = computeNewCents(
        origCents,
        percent,
        config.minPercent,
        config.maxPercent,
        config.minimumPrice || 1
      );
      newPrice = formatCents(newCents);
      effectivePercent = Number((((origCents - newCents) / origCents) * 100).toFixed(2));
    }

    let newOriginalPrice = oldOriginalPrice;
    if (isOnSale && config.onSaleProducts === 'adjustBoth') {
      const regCents = Math.round(oldOriginalPrice * 100);
      const newRegCents = computeNewCents(
        regCents,
        percent,
        config.minPercent,
        config.maxPercent,
        config.minimumPrice || 1
      );
      newOriginalPrice = formatCents(newRegCents);
    }

    if (localMap.has(idStr) && Math.abs(localMap.get(idStr) - newPrice) > 0.005) {
      flags.push('local_file_out_of_sync');
    }

    plan.push({
      ...p,
      groupKey,
      skipped: false,
      skipReason: null,
      oldPrice,
      oldOriginalPrice,
      percent,
      newPrice,
      newOriginalPrice,
      effectivePercent,
      flags,
    });
  }

  return { plan, ledger, ledgerPath, localCount: localMap.size };
}

async function runDryRun(config) {
  const { plan, localCount } = await computePlan(config);
  const dateStr = new Date().toISOString().slice(0, 10);
  const isRound2 = String(config.seed || '').includes('round2');
  const csvPath = path.join(
    SEO_DIR,
    isRound2 ? `price-cut-preview-round2-${dateStr}.csv` : `price-cut-preview-${dateStr}.csv`
  );

  const header = [
    'id',
    'name',
    'category',
    'groupKey',
    'old_price',
    'target_percent',
    'new_price',
    'effective_percent',
    'margin_before',
    'margin_after',
    'flags',
  ];
  const lines = [
    header.join(','),
    ...plan.map((r) =>
      [
        r.id,
        r.name,
        r.category,
        r.groupKey,
        r.oldPrice.toFixed(2),
        r.percent.toFixed(1),
        r.newPrice.toFixed(2),
        r.effectivePercent.toFixed(2),
        'N/A',
        'N/A',
        r.flags.join('|'),
      ]
        .map(csvEscape)
        .join(',')
    ),
  ];
  fs.mkdirSync(SEO_DIR, { recursive: true });
  fs.writeFileSync(csvPath, lines.join('\n') + '\n', 'utf8');

  const changed = plan.filter((r) => !r.skipped);
  const skipped = plan.filter((r) => r.skipped);
  const alreadyAdjusted = changed.filter((r) => r.flags.includes('already_adjusted_in_db'));
  const localOutOfSync = changed.filter((r) => r.flags.includes('local_file_out_of_sync'));
  const pcts = changed.map((r) => r.effectivePercent).sort((a, b) => a - b);
  const avgPct = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : 0;
  const medianPct =
    pcts.length === 0
      ? 0
      : pcts.length % 2 === 1
        ? pcts[Math.floor(pcts.length / 2)]
        : Number(((pcts[pcts.length / 2 - 1] + pcts[pcts.length / 2]) / 2).toFixed(2));
  const totalBefore = changed.reduce((a, r) => a + r.oldPrice, 0);
  const totalAfter = changed.reduce((a, r) => a + r.newPrice, 0);
  const outOfRange = changed.filter((r) => r.effectivePercent < 10 || r.effectivePercent > 15);

  const histogram = {};
  for (const r of changed) {
    const bucket = `${r.percent.toFixed(1)}%`;
    histogram[bucket] = (histogram[bucket] || 0) + 1;
  }

  const stats = {
    totalProducts: plan.length,
    changedCount: changed.length,
    alreadyAdjustedInDbCount: alreadyAdjusted.length,
    pendingDbApplyCount: changed.length - alreadyAdjusted.length,
    skippedCount: skipped.length,
    skipReasons: skipped.reduce((acc, s) => {
      acc[s.skipReason] = (acc[s.skipReason] || 0) + 1;
      return acc;
    }, {}),
    localFallbackProductsCount: localCount,
    localFileOutOfSyncCount: localOutOfSync.length,
    minEffectivePercent: pcts[0] || 0,
    avgEffectivePercent: Number(avgPct.toFixed(2)),
    medianEffectivePercent: Number(medianPct.toFixed(2)),
    maxEffectivePercent: pcts[pcts.length - 1] || 0,
    totalBefore: Number(totalBefore.toFixed(2)),
    totalAfter: Number(totalAfter.toFixed(2)),
    totalSavings: Number((totalBefore - totalAfter).toFixed(2)),
    marginFloorHits: 0,
    outOfRangeCount: outOfRange.length,
    histogram,
  };

  console.log('=== DRY-RUN PREVIEW REPORT (NO CHANGES APPLIED) ===');
  console.log('Storefront: wholemeltcarts.us');
  console.log('Preview CSV:', csvPath);
  console.log('Seed:', config.seed);
  console.log('Stats:', JSON.stringify(stats, null, 2));
  console.log('\nSkipped products:');
  for (const s of skipped) {
    console.log(`  [${s.id}] ${s.name} ($${s.oldPrice.toFixed(2)}, category=${s.category}) — ${s.skipReason}`);
  }
  console.log('\nSample 5 products:');
  for (const r of changed.slice(0, 5)) {
    console.log(
      `  [${r.id}] ${r.name.slice(0, 44).padEnd(44)} | $${r.oldPrice.toFixed(2).padStart(7)} -> $${r.newPrice.toFixed(2).padStart(7)} (-${r.effectivePercent.toFixed(2)}%, target ${r.percent.toFixed(1)}%) [${r.flags.join(', ')}]`
    );
  }
}

async function runApply(config) {
  const { plan, ledger, ledgerPath } = await computePlan(config);
  const toApplyDb = plan.filter((r) => !r.skipped && !r.flags.includes('already_adjusted_in_db'));
  const localOutOfSync = plan.filter((r) => !r.skipped && r.flags.includes('local_file_out_of_sync'));

  if (toApplyDb.length === 0 && localOutOfSync.length === 0) {
    console.log('Idempotency check: All eligible DB and local products are already adjusted for this seed. No-op.');
    return;
  }

  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const dateStr = new Date().toISOString().slice(0, 10);
  const isRound2 = String(config.seed || '').includes('round2');
  const adjustmentId = isRound2 ? `adj-round2-${ts}` : `adj-${ts}`;
  const backupPath = path.join(
    SEO_DIR,
    isRound2 ? `price-backup-round2-${dateStr}.json` : `price-backup-${ts}.json`
  );

  fs.mkdirSync(SEO_DIR, { recursive: true });
  fs.writeFileSync(
    backupPath,
    JSON.stringify(
      {
        adjustmentId,
        seed: config.seed,
        mode: config.mode,
        ledgerPath: path.relative(ROOT, ledgerPath),
        createdAt: new Date().toISOString(),
        localProductsSnapshot: fs.existsSync(LOCAL_PRODUCTS_PATH)
          ? fs.readFileSync(LOCAL_PRODUCTS_PATH, 'utf8')
          : null,
        products: plan.map((r) => ({
          id: r.id,
          name: r.name,
          category: r.category,
          originalPrice: r.oldPrice,
          originalRegularPrice: r.oldOriginalPrice,
        })),
      },
      null,
      2
    ),
    'utf8'
  );
  console.log('Backup saved to:', backupPath);

  await query(`
    CREATE TABLE IF NOT EXISTS public.price_adjustments (
      id SERIAL PRIMARY KEY,
      adjustment_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      original_price NUMERIC NOT NULL,
      percent NUMERIC NOT NULL,
      new_price NUMERIC NOT NULL,
      effective_percent NUMERIC NOT NULL,
      mode TEXT NOT NULL,
      seed_id TEXT NOT NULL,
      applied_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
      UNIQUE (product_id, seed_id)
    );
  `);

  let appliedDb = 0;
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    for (const r of toApplyDb) {
      await client.query(
        `INSERT INTO public.price_adjustments
          (adjustment_id, product_id, original_price, percent, new_price, effective_percent, mode, seed_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (product_id, seed_id) DO NOTHING`,
        [adjustmentId, String(r.id), r.oldPrice, r.percent, r.newPrice, r.effectivePercent, config.mode, config.seed]
      );
      await client.query('UPDATE public.products SET price = $1, original_price = $2 WHERE id = $3', [
        r.newPrice,
        r.newOriginalPrice,
        String(r.id),
      ]);
      appliedDb += 1;
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  const priceById = new Map(plan.filter((r) => !r.skipped).map((r) => [String(r.id), r.newPrice]));
  const updatedLocal = updateLocalProductsJs(priceById);

  const appliedAt = new Date().toISOString();
  for (const r of plan.filter((x) => !x.skipped)) {
    ledger.adjustments[String(r.id)] = {
      adjustmentId,
      productId: String(r.id),
      variantId: null,
      currency: 'USD',
      originalPrice: r.oldPrice,
      percent: r.percent,
      newPrice: r.newPrice,
      effectivePercent: r.effectivePercent,
      appliedAt,
      mode: config.mode,
      seed: config.seed,
    };
  }
  ledger.lastAdjustmentId = adjustmentId;
  ledger.lastBackupPath = path.relative(ROOT, backupPath);
  fs.writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2), 'utf8');

  console.log(`Applied ${appliedDb} DB updates and ${updatedLocal} local products.js updates.`);
  console.log(`Rollback command: node scripts/price-cut.mjs --rollback "${path.relative(ROOT, backupPath)}"`);
}

async function runRollback(backupArg) {
  if (!backupArg) {
    throw new Error('Usage: node scripts/price-cut.mjs --rollback <backupFile>');
  }
  const backupPath = path.isAbsolute(backupArg) ? backupArg : path.join(ROOT, backupArg);
  const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));

  const client = await getPool().connect();
  let restored = 0;
  try {
    await client.query('BEGIN');
    for (const item of backup.products || []) {
      const origPrice = item.originalPrice ?? item.oldPrice;
      const origReg = item.originalRegularPrice ?? null;
      await client.query('UPDATE public.products SET price = $1, original_price = $2 WHERE id = $3', [
        origPrice,
        origReg,
        String(item.id),
      ]);
      restored += 1;
    }
    if (backup.adjustmentId) {
      await client.query('DELETE FROM public.price_adjustments WHERE adjustment_id = $1', [backup.adjustmentId]);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  if (backup.localProductsSnapshot && fs.existsSync(LOCAL_PRODUCTS_PATH)) {
    fs.writeFileSync(LOCAL_PRODUCTS_PATH, backup.localProductsSnapshot, 'utf8');
  }

  const targetLedgerPath = backup.ledgerPath
    ? path.join(ROOT, backup.ledgerPath)
    : getLedgerPath(backup.seed);
  if (fs.existsSync(targetLedgerPath)) {
    const ledger = loadLedger(targetLedgerPath);
    for (const item of backup.products || []) {
      delete ledger.adjustments[String(item.id)];
    }
    fs.writeFileSync(targetLedgerPath, JSON.stringify(ledger, null, 2), 'utf8');
  }

  console.log(`Rolled back ${restored} products from ${backupPath}.`);
}

const args = process.argv.slice(2);
const config = loadConfig();
try {
  if (args.includes('--dry-run') || args.includes('dry-run') || args.includes('preview') || args.length === 0) {
    await runDryRun(config);
  } else if (args.includes('--apply') || args.includes('apply')) {
    await runApply(config);
  } else if (args.includes('--rollback') || args.includes('rollback')) {
    const idx = args.indexOf('--rollback') !== -1 ? args.indexOf('--rollback') : args.indexOf('rollback');
    await runRollback(args[idx + 1]);
  } else {
    console.error('Usage: node scripts/price-cut.mjs --dry-run | --apply | --rollback <backupFile>');
    process.exitCode = 1;
  }
} finally {
  await getPool().end();
}
