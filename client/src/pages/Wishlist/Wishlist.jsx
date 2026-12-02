import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../utils/api';
import { useWishlist } from '../../context/WishlistContext';
import { usePageMeta } from '../../utils/seo';
import ProductCard from '../../components/ProductCard/ProductCard';
import Skeleton from '../../components/Skeleton/Skeleton';

export default function Wishlist() {
  const { wishlist, clearWishlist } = useWishlist();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  usePageMeta({ title: 'My Wishlist — KavyStore', description: 'View and manage your saved favorites on KavyStore.' });

  useEffect(() => {
    let active = true;
    async function loadWishlistProducts() {
      if (!wishlist || wishlist.length === 0) {
        setProducts([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await api.get(`/products?slugs=${encodeURIComponent(wishlist.join(','))}&limit=50`);
        if (active) setProducts(res.products || []);
      } catch (err) {
        console.error('Wishlist fetch error:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadWishlistProducts();
    return () => { active = false; };
  }, [wishlist]);

  return (
    <div className="container" style={{ padding: '40px 20px 72px', minHeight: '65vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '28px' }}>
        <div>
          <h1 className="text-h1">My Wishlist</h1>
          <p style={{ color: '#64748b', marginTop: '4px' }}>
            {products.length} {products.length === 1 ? 'saved item' : 'saved items'}
          </p>
        </div>
        {products.length > 0 && (
          <button type="button" className="btn btn--outline btn--sm" onClick={clearWishlist}>
            Clear Wishlist
          </button>
        )}
      </div>

      {loading ? (
        <Skeleton variant="product-grid" count={4} />
      ) : products.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '64px 20px', background: 'var(--color-surface, #F3ECE0)', borderRadius: '14px', border: '1px solid var(--color-border, #E5DEC9)' }}>
          <div style={{ fontSize: '42px', marginBottom: '12px' }}>🤍</div>
          <h2 style={{ marginBottom: '8px' }}>Your wishlist is empty</h2>
          <p style={{ color: '#64748b', marginBottom: '20px' }}>
            Tap the heart icon on any product to save it here for later.
          </p>
          <Link to="/shop" className="btn btn--primary">
            Explore Products
          </Link>
        </div>
      ) : (
        <div className="product-grid">
          {products.map((p, idx) => (
            <ProductCard key={p.id} product={p} index={idx} />
          ))}
        </div>
      )}
    </div>
  );
}
