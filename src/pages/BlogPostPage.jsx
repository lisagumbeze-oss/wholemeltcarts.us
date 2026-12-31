import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Calendar, User, Clock, ArrowRight } from 'lucide-react';
import { blogPosts } from '../data/blogs';
import SEO from '../components/SEO';
import { getGeneralContactHref, trackContactClick } from '../lib/contact';
import RelatedInternalLinks from '../components/RelatedInternalLinks';

function estimateReadTime(html = '') {
  const words = html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export default function BlogPostPage() {
  const { slug } = useParams();
  const post = blogPosts.find(p => p.slug === slug);

  if (!post) {
    return (
      <div className="container section text-center" style={{ padding: '6rem 1.5rem' }}>
        <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '2.5rem', marginBottom: '1rem' }}>Article Not Found</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>The guide you&apos;re looking for may have moved.</p>
        <Link to="/blog" className="btn btn-primary">Back to Journal</Link>
      </div>
    );
  }

  const readMins = estimateReadTime(post.content);
  const formattedDate = new Date(post.date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const relatedPosts = [...blogPosts]
    .filter(p => p.slug !== post.slug)
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0) || Number(b.id) - Number(a.id))
    .slice(0, 3);

  return (
    <>
      <SEO
        title={`${post.title} | Whole Melt Extracts`}
        description={post.excerpt}
        canonical={`/blog/${post.slug}`}
        ogImage={post.image || 'https://wholemeltcarts.us/images/products/authentic-nerds-live-resin.jpeg'}
        ogType="article"
        schema={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: post.title,
          image: [post.image || 'https://wholemeltcarts.us/images/products/authentic-nerds-live-resin.jpeg'],
          datePublished: post.date,
          author: { '@type': 'Person', name: 'Whole Melt Editorial Team' },
          publisher: {
            '@type': 'Organization',
            name: 'Whole Melt Extracts',
            logo: 'https://wholemeltcarts.us/images/brand/hero-banner.png',
          },
          description: post.excerpt,
        }}
      />

      <article style={{ background: 'var(--bg-deep)' }}>
        {/* ═══ Bright Editorial Header ═══ */}
        <header
          style={{
            background: 'linear-gradient(180deg, var(--bg-surface) 0%, var(--bg-deep) 100%)',
            borderBottom: '1px solid rgba(24,22,18,0.06)',
            padding: 'clamp(2.5rem, 6vw, 4.5rem) 0 clamp(2rem, 4vw, 3rem)',
          }}
        >
          <div className="container" style={{ maxWidth: '860px', textAlign: 'center' }}>
            <Link
              to="/blog"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                fontSize: '0.82rem',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                color: 'var(--primary)',
                marginBottom: '1.75rem',
              }}
            >
              <ArrowLeft size={15} /> Back to Journal
            </Link>

            <h1
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: 'clamp(2rem, 5vw, 3.35rem)',
                lineHeight: 1.12,
                color: 'var(--text-primary)',
                letterSpacing: '-0.015em',
                margin: '0 auto 1.25rem',
                maxWidth: '22ch',
              }}
            >
              {post.title}
            </h1>

            <p
              style={{
                fontSize: 'clamp(1rem, 1.8vw, 1.12rem)',
                color: 'var(--text-secondary)',
                lineHeight: 1.65,
                maxWidth: '62ch',
                margin: '0 auto 1.75rem',
              }}
            >
              {post.excerpt}
            </p>

            <div
              style={{
                display: 'inline-flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '0.75rem 1.75rem',
                fontSize: '0.82rem',
                color: 'var(--text-muted)',
                fontWeight: 500,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Calendar size={14} color="var(--primary)" /> {formattedDate}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <User size={14} color="var(--primary)" /> Whole Melt Team
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Clock size={14} color="var(--primary)" /> {readMins} min read
              </span>
            </div>
          </div>
        </header>

        {/* ═══ Featured Image ═══ */}
        {post.image && (
          <div className="container" style={{ maxWidth: '920px', marginTop: '-0.5rem', marginBottom: '2.5rem' }}>
            <div
              style={{
                borderRadius: 'var(--radius-xl)',
                overflow: 'hidden',
                border: '1px solid rgba(24,22,18,0.08)',
                boxShadow: '0 20px 50px rgba(24,22,18,0.08)',
                background: '#FFFFFF',
                aspectRatio: '16 / 9',
              }}
            >
              <img
                src={post.image}
                alt={post.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </div>
          </div>
        )}

        {/* ═══ Crisp White Editorial Article Body ═══ */}
        <div className="container" style={{ maxWidth: '820px', paddingBottom: '4rem' }}>
          <div
            className="blog-article-prose"
            style={{
              background: '#FFFFFF',
              border: '1px solid rgba(24,22,18,0.08)',
              borderRadius: 'var(--radius-xl)',
              padding: 'clamp(1.75rem, 5vw, 3.75rem)',
              boxShadow: '0 12px 36px rgba(24,22,18,0.05)',
            }}
          >
            <div dangerouslySetInnerHTML={{ __html: post.content }} />

            {/* Clean Article CTA Band */}
            <div
              style={{
                marginTop: '3.5rem',
                padding: '2.25rem 1.75rem',
                background: 'var(--bg-surface)',
                borderRadius: 'var(--radius-lg)',
                border: '1px solid rgba(154,116,34,0.2)',
                textAlign: 'center',
              }}
            >
              <h2
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontSize: '1.75rem',
                  color: 'var(--text-primary)',
                  margin: '0 0 0.5rem',
                }}
              >
                Explore Official Whole Melt Extracts
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', maxWidth: '48ch', margin: '0 auto 1.5rem' }}>
                Shop authentic 2G disposables, carts, dual chambers, and live resin — or unlock up to 30% off bulk orders.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                <Link to="/shop" className="btn btn-primary">Shop Catalog</Link>
                <Link to="/wholesale" className="btn btn-outline">Wholesale Pricing</Link>
                <a
                  href={getGeneralContactHref('whatsapp', { page: `/blog/${post.slug}`, loc: 'blog_post' })}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  onClick={() => trackContactClick({ channel: 'whatsapp', location: 'blog_post', pageType: 'blog' })}
                  className="btn btn-outline"
                >
                  Chat on WhatsApp
                </a>
                <a
                  href={getGeneralContactHref('telegram', { page: `/blog/${post.slug}`, loc: 'blog_post' })}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  onClick={() => trackContactClick({ channel: 'telegram', location: 'blog_post', pageType: 'blog' })}
                  className="btn btn-outline"
                >
                  Message on Telegram
                </a>
              </div>
            </div>
            <RelatedInternalLinks
              currentPath={`/blog/${post.slug}`}
              maxLinks={6}
              heading="Explore Official Whole Melt Extracts"
            />
          </div>
        </div>

        {/* ═══ Recent Related Articles ═══ */}
        <section style={{ background: 'var(--bg-surface)', borderTop: '1px solid rgba(24,22,18,0.06)', padding: '4rem 0' }}>
          <div className="container">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '2rem', margin: 0 }}>Latest from the Journal</h2>
              <Link to="/blog" style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '0.9rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                View all articles <ArrowRight size={15} />
              </Link>
            </div>
            <div className="blog-grid">
              {relatedPosts.map(rel => (
                <Link key={rel.id} to={`/blog/${rel.slug}`} className="blog-card-link">
                  <div className="blog-card-link__media">
                    <img
                      src={rel.image || '/images/products/authentic-nerds-live-resin.jpeg'}
                      alt={rel.title}
                      loading="lazy"
                    />
                  </div>
                  <div
                    className="blog-card-link__body glass-card"
                    style={{ padding: '1.5rem', borderTopLeftRadius: 0, borderTopRightRadius: 0, borderTop: 0 }}
                  >
                    <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.25rem', color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                      {rel.title}
                    </h3>
                    <span style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      Read article <ArrowRight size={14} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </article>
    </>
  );
}
