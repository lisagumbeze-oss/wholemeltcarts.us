import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { db } from '../lib/db';
import { products as localProducts } from '../data/products';
import lifestyleBanner from '../assets/images/lifestyle-disposable.png';
import { X, PackageCheck } from 'lucide-react';
import SEO from '../components/SEO';
import ProductSkeleton from '../components/ProductSkeleton';
import ContactChannelIcons from '../components/ContactChannelIcons';
import { WHOLESALE_MOQ, getTopDiscountPercent } from '../lib/wholesalePricing';
import QuickAnswer from '../components/QuickAnswer';

export default function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCategory = searchParams.get('category') || 'all';
  const query = searchParams.get('q') || '';
  const [search, setSearch] = useState(query);
  const [sortBy, setSortBy] = useState('featured');
  const [priceMax, setPriceMax] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (query) setSearch(query);
  }, [query]);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const [prodRes, catRes] = await Promise.all([
          db.from('products').select('*'),
          db.from('categories').select('*')
        ]);

        let finalProducts = prodRes.data || [];

        if (prodRes.error || finalProducts.length === 0 || (finalProducts.length > 0 && !finalProducts[0].slug)) {
          finalProducts = localProducts;
        }

        setProducts(finalProducts);

        if (catRes.data && catRes.data.length > 0) {
          setCategories(catRes.data);
        } else {
          const uniqueCats = [...new Set(localProducts.map(p => p.category))];
          setCategories([
            { id: 'all', name: 'All Products', count: localProducts.length },
            ...uniqueCats.map(c => ({
              id: c,
              name: c.replace('-', ' '),
              count: localProducts.filter(lp => lp.category === c).length
            }))
          ]);
        }
      } catch {
        setProducts(localProducts);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const maxCatalogPrice = useMemo(() => {
    const prices = products.map(p => parseFloat(p.price)).filter(n => Number.isFinite(n) && n > 0);
    return prices.length > 0 ? Math.ceil(Math.max(...prices)) : 2000;
  }, [products]);

  const activeMaxPrice = priceMax !== null ? priceMax : maxCatalogPrice;

  const filtered = useMemo(() => {
    if (loading) return [];
    let result = [...products];

    if (activeCategory !== 'all') {
      result = result.filter(p => p.category === activeCategory);
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(p =>
        p.name.toLowerCase().includes(q) ||
        (p.category && p.category.toLowerCase().includes(q)) ||
        (p.description && p.description.toLowerCase().includes(q))
      );
    }

    if (priceMax !== null) {
      result = result.filter(p => {
        const price = parseFloat(p.price);
        return Number.isFinite(price) && price <= priceMax;
      });
    }

    if (sortBy === 'price-low') result.sort((a, b) => parseFloat(a.price) - parseFloat(b.price));
    if (sortBy === 'price-high') result.sort((a, b) => parseFloat(b.price) - parseFloat(a.price));
    if (sortBy === 'newest') result.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

    return result;
  }, [activeCategory, search, products, loading, sortBy, priceMax]);

  const clearFilters = () => {
    setSearchParams({});
    setSearch('');
    setPriceMax(null);
  };

  return (
    <>
      <SEO
        title={activeCategory !== 'all' ? `Whole Melt ${activeCategory.replace('-', ' ')} | Whole Melt Extracts Official` : 'Shop Whole Melt Carts, 2G Disposables, Dual Chamber & Live Resin Wax Jars'}
        description="Browse all 95 authentic Whole Melt Extracts products: Whole Melt carts, 2G disposables, dual chamber vapes, V6/V7 editions, live resin, and wax jars. Fast discreet US shipping."
        canonical="/shop"
      />

      <div
        className="shop-hero"
        style={{ backgroundImage: `linear-gradient(180deg, rgba(24,22,18,0.52), rgba(24,22,18,0.72)), url(${lifestyleBanner})`, color: '#FFFFFF' }}
      >
        <div className="container">
          <h1 className="page-header__title" style={{ color: '#FFFFFF' }}>Shop</h1>
          <p className="page-header__desc" style={{ color: 'rgba(255,255,255,0.88)' }}>
            Disposables, carts, and solventless concentrates — curated from the official catalog.
          </p>
        </div>
      </div>

      <section className="section" style={{ paddingTop: '2rem' }}>
        <div className="container">
          <QuickAnswer
            id="shop"
            question="Which Whole Melt Extracts products are available to order online?"
            answer="The official catalog carries 95 Whole Melt Extracts products across 2G disposables, dual chamber vapes, V6 and V7 editions, carts, live resin, wax jars, and wholesale master cases. All items feature transparent pricing and discreet US delivery."
            linkTo="/wholesale"
            linkLabel="See bulk tier discounts."
          />

          <Link
            to="/wholesale"
            className="glass-card"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              padding: '0.9rem 1.25rem',
              marginBottom: '1.5rem',
              flexWrap: 'wrap',
              borderColor: 'rgba(154,116,34,0.28)',
              background: 'linear-gradient(90deg, #FAF8F4 0%, #F2EFE8 100%)',
              color: 'var(--text-primary)',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.92rem', fontWeight: 600 }}>
              <PackageCheck size={18} color="var(--primary)" aria-hidden="true" />
              Buying in bulk? Mix &amp; match {WHOLESALE_MOQ}+ units to save up to {getTopDiscountPercent()}% per unit.
            </span>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              See Wholesale Pricing →
            </span>
          </Link>

          <div className="shop-toolbar">
            <div className="shop-toolbar__search">
              <label className="shop-toolbar__label" htmlFor="shop-search">Search</label>
              <input
                id="shop-search"
                className="form-input"
                type="text"
                placeholder="Search products…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            <div className="shop-toolbar__side">
              <div className="shop-toolbar__field">
                <span className="shop-toolbar__label">
                  {priceMax === null ? `All prices (up to $${maxCatalogPrice})` : `Price up to $${activeMaxPrice}`}
                </span>
                <input
                  type="range"
                  min="0"
                  max={maxCatalogPrice}
                  value={activeMaxPrice}
                  onChange={e => {
                    const val = parseInt(e.target.value, 10);
                    setPriceMax(val >= maxCatalogPrice ? null : val);
                  }}
                  style={{ width: '150px', accentColor: 'var(--primary)' }}
                />
              </div>

              <div className="shop-toolbar__field">
                <label className="shop-toolbar__label" htmlFor="shop-sort">Sort</label>
                <select
                  id="shop-sort"
                  className="form-select"
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value)}
                  style={{ width: '180px' }}
                >
                  <option value="featured">Featured</option>
                  <option value="newest">Newest</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                </select>
              </div>
            </div>
          </div>

          <div className="shop-meta">
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              {activeCategory !== 'all' && (
                <span className="shop-chip">
                  {activeCategory.replace('-', ' ')}
                  <button type="button" aria-label="Clear category" onClick={() => setSearchParams({})}>
                    <X size={12} />
                  </button>
                </span>
              )}
              {search && (
                <span className="shop-chip">
                  “{search}”
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => { setSearch(''); setSearchParams({}); }}
                  >
                    <X size={12} />
                  </button>
                </span>
              )}
              {(activeCategory !== 'all' || search) && (
                <button type="button" className="shop-clear" onClick={clearFilters}>Clear all</button>
              )}
            </div>
            <div>
              Showing <strong style={{ color: 'var(--text-primary)' }}>{filtered.length}</strong> products
            </div>
          </div>

          <div className="shop-cats">
            {categories.map(cat => (
              <button
                key={cat.id}
                type="button"
                className={`shop-cat${activeCategory === cat.id ? ' is-active' : ''}`}
                onClick={() => setSearchParams(cat.id === 'all' ? {} : { category: cat.id })}
              >
                {cat.name} ({cat.count})
              </button>
            ))}
          </div>

          {loading ? (
            <div className="product-grid">
              {[...Array(8)].map((_, i) => <ProductSkeleton key={i} />)}
            </div>
          ) : filtered.length > 0 ? (
            <div className="product-grid">
              {filtered.map(p => <ProductCard key={p.id} product={p} />)}
            </div>
          ) : (
            <div className="empty-state" style={{ minHeight: '30vh' }}>
              <p>No products found matching your search.</p>
              <button type="button" className="btn btn-outline" onClick={clearFilters}>Reset filters</button>
              <div style={{ marginTop: '1.5rem' }}>
                <ContactChannelIcons
                  mode="general"
                  variant="icons"
                  location="empty_search"
                  page="/shop"
                  caption="Need help finding a strain? Message us"
                />
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
