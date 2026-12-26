import fs from 'fs';
import path from 'path';
import { blogPosts } from '../src/data/blogs.js';

const ROOT = process.cwd();
const keywords = JSON.parse(fs.readFileSync(path.join(ROOT, 'seo', 'keywords.json'), 'utf8'));
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'seo', 'blog.config.json'), 'utf8'));

const existingTitles = new Set(blogPosts.map(p => p.title.toLowerCase()));

const ANGLE_TEMPLATES = [
  { type: 'commercial', prefix: 'Buyer Guide:', suffix: 'What to Look For' },
  { type: 'how-to', prefix: 'How to Choose', suffix: 'for Your Setup' },
  { type: 'comparison', prefix: 'Comparing', suffix: 'Options Side by Side' },
  { type: 'explainer', prefix: 'Complete Overview:', suffix: 'Explained Clearly' },
  { type: 'faq', prefix: 'Key Questions About', suffix: 'Answered' },
];

// Generate 12 weeks x 3 posts/week = 36 planned topics starting Monday 2026-12-28
const startDate = new Date('2026-12-28T09:00:00Z');
const dayOffsets = [0, 2, 4]; // Mon, Wed, Fri

const queue = [];
const kwList = keywords.keywords;

for (let week = 0; week < 12; week += 1) {
  for (let slot = 0; slot < config.postsPerWeek; slot += 1) {
    const idx = week * config.postsPerWeek + slot;
    const kw = kwList[idx % kwList.length];
    const angle = ANGLE_TEMPLATES[idx % ANGLE_TEMPLATES.length];
    const publishDate = new Date(startDate.getTime() + (week * 7 + dayOffsets[slot]) * 86400000);
    const title = `${angle.prefix} ${kw.keyword.replace(/\b\w/g, c => c.toUpperCase())} — ${angle.suffix}`;

    queue.push({
      id: `topic-${String(idx + 1).padStart(3, '0')}`,
      week: week + 1,
      publishAt: publishDate.toISOString().slice(0, 10),
      keyword: kw.keyword,
      intent: kw.intent,
      contentType: angle.type,
      workingTitle: title,
      targetPage: kw.target,
      priority: kw.priority,
      status: existingTitles.has(title.toLowerCase()) ? 'published' : 'planned',
    });
  }
}

const calendar = {
  generatedAt: new Date().toISOString(),
  mode: keywords.mode,
  postsPerWeek: config.postsPerWeek,
  totalWeeks: 12,
  totalPlannedTopics: queue.length,
  publishedPostsInRepo: blogPosts.length,
  killSwitchEnv: config.killSwitchEnv,
  topics: queue,
};

fs.writeFileSync(path.join(ROOT, 'seo', 'topic-queue.json'), JSON.stringify(calendar, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(ROOT, 'seo', 'content-calendar.json'), JSON.stringify(calendar, null, 2) + '\n', 'utf8');

const mdLines = [
  '# Whole Melt Extracts — 12-Week Auto Blog Content Calendar',
  '',
  `- **Cadence:** ${config.postsPerWeek} posts/week (${config.publishDays.join(', ')})`,
  `- **Published posts currently live:** ${blogPosts.length}`,
  `- **Planned upcoming topics:** ${queue.length}`,
  `- **Kill switch:** \`${config.killSwitchEnv}=false\``,
  '',
  '| Week | Date | Keyword | Type | Working Title | Target Page | Status |',
  '| :---: | :--- | :--- | :--- | :--- | :--- | :--- |',
  ...queue.map(t => `| W${t.week} | ${t.publishAt} | ${t.keyword} | ${t.contentType} | ${t.workingTitle} | \`${t.targetPage}\` | ${t.status} |`),
  '',
];

fs.writeFileSync(path.join(ROOT, 'CONTENT_CALENDAR.md'), mdLines.join('\n'), 'utf8');
console.log(`Generated 12-week content calendar: ${queue.length} topics (${blogPosts.length} already published).`);
