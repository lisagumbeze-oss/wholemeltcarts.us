import { Link } from 'react-router-dom';

/**
 * Self-contained Quick Answer callout (40-60 words) for AI Search / GEO extraction.
 * Styled to match the bright Atelier Ivory design system.
 */
export default function QuickAnswer({ id = 'page', question, answer, linkTo = null, linkLabel = null }) {
  if (!question || !answer) return null;

  return (
    <section
      className="quick-answer"
      data-qa-auto="1"
      aria-labelledby={`qa-${id}`}
      style={{
        background: 'var(--bg-surface)',
        borderLeft: '3px solid var(--primary)',
        borderRadius: '0 var(--radius-md) var(--radius-md) 0',
        padding: '1.15rem 1.4rem',
        margin: '0 auto 2rem',
        maxWidth: '920px',
        textAlign: 'left',
        borderTop: '1px solid rgba(24, 22, 18, 0.06)',
        borderRight: '1px solid rgba(24, 22, 18, 0.06)',
        borderBottom: '1px solid rgba(24, 22, 18, 0.06)',
      }}
    >
      <h2
        id={`qa-${id}`}
        style={{
          fontFamily: 'var(--font-sans)',
          fontSize: '0.82rem',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.07em',
          color: 'var(--primary-dark)',
          margin: '0 0 0.45rem',
          lineHeight: 1.4,
        }}
      >
        Quick answer: {question}
      </h2>
      <p
        style={{
          fontSize: '0.96rem',
          lineHeight: 1.65,
          color: 'var(--text-primary)',
          margin: 0,
        }}
      >
        {answer}{' '}
        {linkTo && linkLabel ? (
          <Link
            to={linkTo}
            style={{
              color: 'var(--primary)',
              fontWeight: 600,
              textDecoration: 'underline',
              textUnderlineOffset: '3px',
            }}
          >
            {linkLabel}
          </Link>
        ) : null}
      </p>
    </section>
  );
}
