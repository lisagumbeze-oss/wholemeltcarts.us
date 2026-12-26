import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import keywordsConfig from '../../seo/keywords.json';

/**
 * Renders a compact, keyword-anchored internal link hub sourced directly from seo/keywords.json.
 * Excludes self-links and caps links at maxLinks (default 6).
 */
export default function RelatedInternalLinks({ currentPath = '/', maxLinks = 6, heading = 'Explore More' }) {
  const entries = (keywordsConfig?.keywords || [])
    .filter(k => k.target && k.target !== currentPath)
    .slice(0, maxLinks);

  if (entries.length === 0) return null;

  return (
    <nav
      aria-label={heading}
      data-autolink="1"
      style={{
        marginTop: '2.25rem',
        paddingTop: '1.5rem',
        borderTop: '1px solid rgba(24, 22, 18, 0.08)',
      }}
    >
      <div
        style={{
          fontSize: '0.72rem',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.12em',
          color: 'var(--text-muted)',
          marginBottom: '0.85rem',
        }}
      >
        {heading}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
        {entries.map((item) => (
          <Link
            key={item.target}
            to={item.target}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              padding: '0.42rem 0.85rem',
              borderRadius: '999px',
              background: 'var(--bg-surface)',
              border: '1px solid rgba(24, 22, 18, 0.09)',
              color: 'var(--text-primary)',
              fontSize: '0.82rem',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            <span style={{ textTransform: 'capitalize' }}>{item.keyword}</span>
            <ArrowUpRight size={13} color="var(--primary)" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </nav>
  );
}
