import { Helmet } from 'react-helmet-async';
import { ChevronDown } from 'lucide-react';
import questionBank from '../../seo/questions.json';

/**
 * Server-DOM-present accessible FAQ accordion (<details>/<summary>)
 * powered by seo/questions.json with matching FAQPage JSON-LD schema.
 */
export default function QuestionFaqSection({
  appliesTo = 'home',
  productName = null,
  heading = 'Frequently Asked Questions',
  maxItems = 5,
}) {
  const rawItems = (questionBank?.questions || [])
    .filter(q => q.status === 'ready' && (!appliesTo || q.appliesTo.includes(appliesTo)))
    .slice(0, maxItems);

  if (rawItems.length === 0) return null;

  const items = rawItems.map(q => ({
    ...q,
    question: productName && q.id === 'q-turn-on'
      ? `How do I use and maintain ${productName}?`
      : q.question,
  }));

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(item => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };

  return (
    <section
      data-qa-auto="1"
      style={{
        marginTop: '3.5rem',
        paddingTop: '2.5rem',
        borderTop: '1px solid rgba(24, 22, 18, 0.08)',
      }}
    >
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>

      <h2
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: 'clamp(1.65rem, 3vw, 2.15rem)',
          color: 'var(--text-primary)',
          marginBottom: '1.25rem',
        }}
      >
        {heading}
      </h2>

      <div style={{ display: 'grid', gap: '0.75rem' }}>
        {items.map(item => (
          <details
            key={item.id}
            style={{
              background: '#FFFFFF',
              border: '1px solid rgba(24, 22, 18, 0.09)',
              borderRadius: 'var(--radius-md)',
              padding: '1rem 1.25rem',
            }}
          >
            <summary
              style={{
                cursor: 'pointer',
                listStyle: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                fontWeight: 600,
                fontSize: '0.96rem',
                color: 'var(--text-primary)',
              }}
            >
              <span>{item.question}</span>
              <ChevronDown size={17} color="var(--primary)" style={{ flexShrink: 0 }} aria-hidden="true" />
            </summary>
            <p
              style={{
                marginTop: '0.75rem',
                color: 'var(--text-secondary)',
                fontSize: '0.92rem',
                lineHeight: 1.65,
              }}
            >
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
