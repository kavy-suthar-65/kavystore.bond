import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { useToast } from '../Toast/Toast';
import { formatPrice, calcDiscount, getImageUrl } from '../../utils/api';
import { useReveal } from '../../hooks/useHooks';
import './ProductCard.css';

/**
 * Product Card Component
 */
export default function ProductCard({ product, index = 0 }) {
  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const toast = useToast();
  const [ref, isRevealed] = useReveal();
  const [isHovered, setIsHovered] = useState(false);
  const [hasHovered, setHasHovered] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  const wishlisted = isWishlisted(product?.slug);
  const isOutOfStock = product?.stock <= 0;
  const discountPercent = calcDiscount(product?.price, product?.compare_at_price);
  const subtitleText = product?.brand_name || product?.brand || product?.category_name || 'KavyStore';

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (isOutOfStock || isAdding) return;

    setIsAdding(true);
    try {
      addItem({
        productId: product.id,
        variantId: null,
        title: product.title,
        price: product.price,
        image: product.primary_image,
        slug: product.slug,
        stock: product.stock,
        quantity: 1,
      });
      toast.success(`${product.title} added to cart`);
    } catch (err) {
      console.error(err);
    } finally {
      setTimeout(() => {
        setIsAdding(false);
      }, 400);
    }
  };

  return (
    <article
      ref={ref}
      className={`dawn-product-card product-card ${isRevealed ? 'revealed' : ''}`}
      style={{ animationDelay: `${(index % 8) * 60}ms` }}
      onMouseEnter={() => {
        setIsHovered(true);
        if (!hasHovered) setHasHovered(true);
      }}
      onMouseLeave={() => setIsHovered(false)}
    >
      <Link to={`/product/${product.slug}`} className="dawn-product-card__link">
        {/* Inner Rounded Light Image Frame */}
        <div className="dawn-product-card__image-wrap">
          <div className="dawn-product-card__image-container">
            <img
              src={getImageUrl(product.primary_image)}
              alt={product.title}
              className={`dawn-product-card__img dawn-product-card__img--primary ${
                isHovered && product.secondary_image ? 'dawn-product-card__img--hidden' : ''
              }`}
              loading="lazy"
              decoding="async"
            />
            {hasHovered && product.secondary_image && (
              <img
                src={getImageUrl(product.secondary_image)}
                alt={`${product.title} alternative`}
                className={`dawn-product-card__img dawn-product-card__img--secondary ${
                  isHovered ? 'dawn-product-card__img--visible' : ''
                }`}
                decoding="async"
              />
            )}
          </div>

          {/* Badges: Sale & Out of Stock (top-left) */}
          {(discountPercent > 0 || isOutOfStock) && (
            <div className="dawn-product-card__badges">
              {discountPercent > 0 && (
                <span className="dawn-badge dawn-badge--sale">{discountPercent}% OFF</span>
              )}
              {isOutOfStock && <span className="dawn-badge dawn-badge--out">SOLD OUT</span>}
            </div>
          )}

          {/* Wishlist Heart Button (top-right dark circle) */}
          <button
            type="button"
            className={`dawn-wishlist-btn ${wishlisted ? 'is-active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const added = toggleWishlist(product.slug);
              if (added) toast.success(`${product.title} saved to Wishlist`);
              else toast.info(`${product.title} removed from Wishlist`);
            }}
            aria-label={wishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
            title={wishlisted ? 'Remove from Wishlist' : 'Save to Wishlist'}
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill={wishlisted ? '#ff3b5c' : 'none'}
              stroke={wishlisted ? '#ff3b5c' : '#ffffff'}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </button>
        </div>

        {/* Product Info & Action Footer */}
        <div className="dawn-product-card__info">
          <div className="dawn-product-card__meta">
            <h3 className="dawn-product-card__title" title={product.title}>
              {product.title}
            </h3>
            <span className="dawn-product-card__category" title={subtitleText}>
              {subtitleText}
            </span>
          </div>

          <div className="dawn-product-card__footer">
            <div className="dawn-product-card__price-row">
              <span className="dawn-price__current">{formatPrice(product.price)}</span>
              {product.compare_at_price && product.compare_at_price > product.price && (
                <span className="dawn-price__compare">{formatPrice(product.compare_at_price)}</span>
              )}
            </div>

            <button
              type="button"
              className={`dawn-product-card__bag-btn ${isAdding ? 'is-adding' : ''}`}
              onClick={handleQuickAdd}
              aria-label={isOutOfStock ? `${product.title} is out of stock` : `Add ${product.title} to cart`}
              title={isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
              disabled={isOutOfStock || isAdding}
            >
              {isAdding ? (
                <svg
                  className="dawn-spin"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  aria-hidden="true"
                >
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                </svg>
              ) : (
                <svg
                  width="21"
                  height="21"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.95"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {/* Shopping bag body + top handle */}
                  <path d="M8 7V6a4 4 0 0 1 8 0v1" />
                  <path d="M13 19H7.2a2.2 2.2 0 0 1-2.18-1.92L4.2 10.3A2 2 0 0 1 6.18 8h11.64a2 2 0 0 1 1.98 2.3l-.3 2.5" />
                  {/* Upward arrow on bottom-right */}
                  <path d="M18 20v-5.5" />
                  <path d="M15.75 16.75L18 14.5l2.25 2.25" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </Link>
    </article>
  );
}
