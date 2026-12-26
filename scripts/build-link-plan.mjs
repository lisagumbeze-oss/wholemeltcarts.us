import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const keywords = JSON.parse(fs.readFileSync(path.join(ROOT, 'seo', 'keywords.json'), 'utf8'));
const outbound = JSON.parse(fs.readFileSync(path.join(ROOT, 'seo', 'outbound-sources.json'), 'utf8'));

const EXCLUDED = ['/cart', '/checkout', '/admin', '/wishlist'];
const hubPages = ['/', '/shop', '/wholesale', '/deals', '/lab-results', '/strains', '/blog'];

const links = [];
for (const source of hubPages) {
  let idx = 0;
  for (const kw of keywords.keywords) {
    if (kw.target === source) continue;
    if (EXCLUDED.includes(kw.target)) continue;
    const pool = [kw.keyword, ...(kw.variants || [])];
    // Rotate anchors across primary keyword & variants to avoid over-optimization
    const anchor = pool[idx % pool.length];
    links.push({ source, target: kw.target, anchor, type: 'contextual_hub', priority: kw.priority });
    idx += 1;
  }
}

const plan = {
  generatedAt: new Date().toISOString(),
  mode: keywords.mode,
  totalKeywords: keywords.keywords.length,
  totalPlannedLinks: links.length,
  outboundSourcesCount: outbound.sources.length,
  validation: {
    selfLinks: links.filter(l => l.source === l.target).length,
    excludedTargets: links.filter(l => EXCLUDED.includes(l.target)).length,
  },
  links,
};

const outPath = path.join(ROOT, 'seo', 'link-plan.json');
fs.writeFileSync(outPath, JSON.stringify(plan, null, 2) + '\n', 'utf8');
console.log(`Generated ${outPath}: ${plan.totalPlannedLinks} internal links | selfLinks=${plan.validation.selfLinks} | excludedTargets=${plan.validation.excludedTargets}`);
