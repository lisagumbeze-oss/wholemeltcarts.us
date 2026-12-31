import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import ContactChannelIcons from '../components/ContactChannelIcons';

export default function NotFoundPage() {
  return (
    <div className="container section" style={{ textAlign: 'center', minHeight: '60vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <SEO
        title="Page Not Found | Whole Melt Extracts"
        description="The page you were looking for could not be found."
      />
      <span className="section-header__tag">404</span>
      <h1 className="page-header__title" style={{ marginTop: '0.5rem' }}>Page Not Found</h1>
      <p style={{ color: 'var(--text-secondary)', maxWidth: '48ch', margin: '0.75rem auto 2rem' }}>
        We couldn&apos;t find the page you requested. Browse our official catalog or message our team directly if you need help finding a product.
      </p>
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '2rem' }}>
        <Link to="/shop" className="btn btn-primary">Browse Shop</Link>
        <Link to="/" className="btn btn-outline">Return Home</Link>
      </div>
      <ContactChannelIcons
        mode="general"
        variant="buttons"
        location="not_found"
        page="/404"
        caption="Need help finding a product?"
      />
    </div>
  );
}
