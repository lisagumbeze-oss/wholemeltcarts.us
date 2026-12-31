import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { query, getPool } from '../api/_utils/db.js';
import { blogPosts as blogs } from '../src/data/blogs.js';

dotenv.config();

const ORIGIN = 'https://wholemeltcarts.us';
const TODAY = new Date().toISOString().slice(0, 10);

const STATIC_ROUTES = [
  { loc: '/', changefreq: 'daily', priority: '1.0' },
  { loc: '/shop', changefreq: 'daily', priority: '0.9' },
  { loc: '/wholesale', changefreq: 'weekly', priority: '0.9' },
  { loc: '/deals', changefreq: 'daily', priority: '0.8' },
  { loc: '/strains', changefreq: 'weekly', priority: '0.7' },
  { loc: '/lab-results', changefreq: 'weekly', priority: '0.7' },
  { loc: '/about', changefreq: 'monthly', priority: '0.7' },
  { loc: '/blog', changefreq: 'weekly', priority: '0.8' },
  { loc: '/faq', changefreq: 'monthly', priority: '0.7' },
  { loc: '/contact', changefreq: 'monthly', priority: '0.6' },
  { loc: '/shipping', changefreq: 'monthly', priority: '0.6' },
  { loc: '/how-to-pay-with-crypto', changefreq: 'monthly', priority: '0.7' },
  { loc: '/privacy', changefreq: 'yearly', priority: '0.3' },
  { loc: '/terms', changefreq: 'yearly', priority: '0.3' },
];

function xmlEscape(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const prodRes = await query(
  "SELECT slug, created_at FROM public.products WHERE slug IS NOT NULL AND slug <> '' ORDER BY id::int"
);

const entries = [
  ...STATIC_ROUTES.map(r => ({
    loc: r.loc === '/' ? ORIGIN : `${ORIGIN}${r.loc}`,
    lastmod: TODAY,
    changefreq: r.changefreq,
    priority: r.priority,
  })),
  ...prodRes.rows.map(p => ({
    loc: `${ORIGIN}/product/${p.slug}`,
    lastmod: TODAY,
    changefreq: 'weekly',
    priority: '0.8',
  })),
  ...(Array.isArray(blogs) ? blogs : [])
    .filter(b => b && b.slug)
    .map(b => ({
      loc: `${ORIGIN}/blog/${b.slug}`,
      lastmod: TODAY,
      changefreq: 'monthly',
      priority: '0.7',
    })),
];

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entries.map(
    e => `  <url>
    <loc>${xmlEscape(e.loc)}</loc>
    <lastmod>${e.lastmod}</lastmod>
    <changefreq>${e.changefreq}</changefreq>
    <priority>${e.priority}</priority>
  </url>`
  ),
  '</urlset>',
  '',
].join('\n');

const outPath = path.join(process.cwd(), 'public', 'sitemap.xml');
fs.writeFileSync(outPath, xml, 'utf8');
console.log(`Generated ${outPath}: ${entries.length} canonical URLs (${prodRes.rows.length} products, ${STATIC_ROUTES.length} static routes, ${entries.length - prodRes.rows.length - STATIC_ROUTES.length} blog posts).`);
await getPool().end();
