import { Helmet } from 'react-helmet-async';

/**
 * Centralized SEO & GEO Component for dynamic meta tags, canonicals, and JSON-LD.
 */
export default function SEO({
  title,
  description,
  canonical,
  ogImage = 'https://wholemeltcarts.us/images/brand/hero-banner.png',
  ogType = 'website',
  noindex = false,
  schema,
}) {
  const siteName = 'Whole Melt Extracts Official';
  const fullTitle = title
    ? title.toLowerCase().includes('whole melt')
      ? title
      : `${title} | ${siteName}`
    : siteName;
  const url = canonical ? `https://wholemeltcarts.us${canonical}` : 'https://wholemeltcarts.us';

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />
      <meta name="robots" content={noindex ? 'noindex, nofollow' : 'index, follow'} />

      {/* Open Graph */}
      <meta property="og:type" content={ogType} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:site_name" content={siteName} />

      {/* Twitter / X */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={ogImage} />

      {/* Structured Data (JSON-LD) */}
      {schema && (
        <script type="application/ld+json">
          {JSON.stringify(schema)}
        </script>
      )}
    </Helmet>
  );
}
