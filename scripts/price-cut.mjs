import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { query, getPool } from '../api/_utils/db.js';

dotenv.config();

const ROOT = process.cwd();
const CONFIG_PATH = path.join(ROOT, 'seo', 'price-cut.config.json');
const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));

function seededUnit(seed, key) {
  const hash = crypto.createHash('sha256').update(`${seed}:${key}`).digest();
  // Use first 4 bytes as unsigned 32-bit int mapped to [0, 1)
  return hash.readUInt32BE(0) / 0x100000000;
}

function choosePercent(seed, key) {
  const { minPercent, maxPercent, stepPercent } = config;
  const steps = Math.round((maxPercent - minPercent) / stepPercent);
  const u = seededUnit(seed, key);
  const chosenStep = Math.round(u * steps);
  return Number((minPercent + chosenStep * stepPercent).toFixed(1));
}

function roundToValidPrice(rawNewPrice, originalPrice) {
  const { minPercent, maxPercent, minimumPrice = 1 } = config;
  const minAllowed = originalPrice * (1 - maxPercent / 100);
  const maxAllowed = originalPrice * (1 - minPercent / 100);

  // Try .99 endings around rawNewPrice that keep effective % inside [minPercent, maxPercent]
  const baseFloor = Math.floor(rawNewPrice);
  const candidates = [
    baseFloor + 0.99,
    baseFloor - 0.01,
    baseFloor + 1.99,
    Math.round(rawNewPrice * 100) / 100,
    Math.round(rawNewPrice),
  ];

  for (const c of candidates) {
    if (c >= minimumPrice && c >= minAllowed - 0.0001 && c <= maxAllowed + 0.0001) {
      return Number(c.toFixed(2));
    }
  }
  return Number(Math.max(minimumPrice, Math.round(rawNewPrice * 100) / 100).toFixed(2));
}

function csvEscape(v) {
  const s = String(v ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

async function computePlan() {
  const res = await query(
    'SELECT id, name, category, type, price, original_price, slug FROM public.products ORDER BY category, name'
  );
  const rows = res.rows;
  const plan = [];

  for (const p of rows) {
    const oldPrice = Number(p.price);
    const flags = [];

    if (!Number.isFinite(oldPrice) || oldPrice <= 0) {
      flags.push('skipped:invalid_price');
      plan.push({ ...p, oldPrice, percent: 0, newPrice: oldPrice, effectivePercent: 0, flags });
      continue;
    }
    if ((config.excludeCategories || []).includes(p.category)) {
      flags.push('excluded:category');
      plan.push({ ...p, oldPrice, percent: 0, newPrice: oldPrice, effectivePercent: 0, flags });
      continue;
    }
    if ((config.excludeProducts || []).includes(p.id)) {
      flags.push('excluded:product');
      plan.push({ ...p, oldPrice, percent: 0, newPrice: oldPrice, effectivePercent: 0, flags });
      continue;
    }

    if (p.original_price && Number(p.original_price) > oldPrice) {
      flags.push('on_sale');
    }

    const groupKey = p.category && config.groupBy === 'category' ? p.category : p.id;
    const percent = choosePercent(config.seed, groupKey);
    const rawNew = oldPrice * (1 - percent / 100);
    const newPrice = roundToValidPrice(rawNew, oldPrice);
    const effectivePercent = Number((((oldPrice - newPrice) / oldPrice) * 100).toFixed(2));

    plan.push({ ...p, oldPrice, percent, newPrice, effectivePercent, flags });
  }

  return plan;
}

async function runPreview() {
  const plan = await computePlan();
  const dateStr = new Date().toISOString().slice(0, 10);
  const csvPath = path.join(ROOT, 'seo', `price-cut-preview-${dateStr}.csv`);

  const header = ['id', 'name', 'category', 'old_price', 'target_percent', 'new_price', 'effective_percent', 'flags'];
  const lines = [
    header.join(','),
    ...plan.map(r =>
      [
        r.id,
        r.name,
        r.category,
        r.oldPrice.toFixed(2),
        r.percent.toFixed(1),
        r.newPrice.toFixed(2),
        r.effectivePercent.toFixed(2),
        r.flags.join('|'),
      ]
        .map(csvEscape)
        .join(',')
    ),
  ];
  fs.writeFileSync(csvPath, lines.join('\n') + '\n', 'utf8');

  const changed = plan.filter(r => r.flags.every(f => !f.startsWith('skipped:') && !f.startsWith('excluded:')));
  const skipped = plan.filter(r => r.flags.some(f => f.startsWith('skipped:') || f.startsWith('excluded:')));
  const pcts = changed.map(r => r.effectivePercent).sort((a, b) => a - b);
  const avgPct = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : 0;
  const medianPct = pcts.length ? pcts[Math.floor(pcts.length / 2)] : 0;
  const totalBefore = plan.reduce((a, r) => a + r.oldPrice, 0);
  const totalAfter = plan.reduce((a, r) => a + r.newPrice, 0);

  const histogram = {};
  for (const r of changed) {
    const bucket = `${Math.floor(r.target_percent ?? r.percent)}%-${Math.floor(r.target_percent ?? r.percent) + 1}%`;
    histogram[bucket] = (histogram[bucket] || 0) + 1;
  }

  console.log('\n=== CATALOG PRICE CUT DRY-RUN PREVIEW (NO CHANGES MADE) ===');
  console.log('Preview CSV:', csvPath);
  console.log('Seed:', config.seed);
  console.log('Mode:', config.mode, '| Range:', `${config.minPercent}% - ${config.maxPercent}%`);
  console.log('Total products:', plan.length);
  console.log('Will change:', changed.length);
  console.log('Skipped/Excluded:', skipped.length, skipped.map(s => `${s.id} (${s.category}: ${s.flags.join(',')})`));
  console.log(`Effective % — Min: ${pcts[0]?.toFixed(2)}% | Median: ${medianPct.toFixed(2)}% | Avg: ${avgPct.toFixed(2)}% | Max: ${pcts[pcts.length - 1]?.toFixed(2)}%`);
  console.log(`Catalog value — Before: $${totalBefore.toFixed(2)} | After: $${totalAfter.toFixed(2)} | Savings: $${(totalBefore - totalAfter).toFixed(2)}`);
  console.log('Histogram (target %):', histogram);
  console.log('\nSample preview (first 8 changed):');
  for (const r of changed.slice(0, 8)) {
    console.log(`  [${r.id}] ${r.name.slice(0, 42).padEnd(42)} | $${r.oldPrice.toFixed(2)} -> $${r.newPrice.toFixed(2)} (-${r.effectivePercent.toFixed(2)}%)`);
  }
}

async function runApply() {
  const adjustmentId = `adj-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  const plan = await computePlan();
  const changed = plan.filter(r => r.flags.every(f => !f.startsWith('skipped:') && !f.startsWith('excluded:')));

  // Backup first
  const backupPath = path.join(ROOT, 'seo', `price-backup-${adjustmentId}.json`);
  fs.writeFileSync(
    backupPath,
    JSON.stringify({ adjustmentId, seed: config.seed, createdAt: new Date().toISOString(), products: plan }, null, 2),
    'utf8'
  );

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

  let appliedCount = 0;
  let skippedAlreadyApplied = 0;

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    for (const r of changed) {
      const existing = await client.query(
        'SELECT id FROM public.price_adjustments WHERE product_id = $1 AND seed_id = $2 LIMIT 1',
        [r.id, config.seed]
      );
      if (existing.rows.length > 0) {
        skippedAlreadyApplied += 1;
        continue;
      }

      await client.query(
        `INSERT INTO public.price_adjustments
          (adjustment_id, product_id, original_price, percent, new_price, effective_percent, mode, seed_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [adjustmentId, r.id, r.oldPrice, r.percent, r.newPrice, r.effectivePercent, config.mode, config.seed]
      );

      await client.query('UPDATE public.products SET price = $1 WHERE id = $2', [r.newPrice, r.id]);
      appliedCount += 1;
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  console.log(`\nApplied ${appliedCount} price adjustments (${skippedAlreadyApplied} already applied for seed ${config.seed}).`);
  console.log('Adjustment ID:', adjustmentId);
  console.log('Backup saved to:', backupPath);
}

async function runRollback(adjustmentId) {
  if (!adjustmentId) {
    throw new Error('Usage: node scripts/price-cut.mjs rollback <adjustmentId>');
  }
  const res = await query(
    'SELECT product_id, original_price FROM public.price_adjustments WHERE adjustment_id = $1',
    [adjustmentId]
  );
  if (res.rows.length === 0) {
    throw new Error(`No adjustments found for ID: ${adjustmentId}`);
  }
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    for (const row of res.rows) {
      await client.query('UPDATE public.products SET price = $1 WHERE id = $2', [row.original_price, row.product_id]);
    }
    await client.query('DELETE FROM public.price_adjustments WHERE adjustment_id = $1', [adjustmentId]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  console.log(`Rolled back ${res.rows.length} product prices for adjustment ID: ${adjustmentId}`);
}

const cmd = process.argv[2] || 'preview';
try {
  if (cmd === 'preview') await runPreview();
  else if (cmd === 'apply') await runApply();
  else if (cmd === 'rollback') await runRollback(process.argv[3]);
  else console.error('Unknown command. Use: preview | apply | rollback <adjustmentId>');
} finally {
  await getPool().end();
}
