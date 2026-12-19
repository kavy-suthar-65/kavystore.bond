import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useTheme } from '../../context/ThemeContext';
import { api, formatPrice, calcDiscount, getImageUrl } from '../../utils/api';
import './CartDrawer.css';

export default function CartDrawer() {
  const { items, isOpen, closeCart, addItem, updateQuantity, removeItem, subtotal, itemCount } = useCart();
  const { getSetting } = useTheme();
  const drawerRef = useRef(null);
  const navigate = useNavigate();
  const [highlights, setHighlights] = useState([]);
  const [loadingHighlights, setLoadingHighlights] = useState(false);

  const rawThreshold = parseFloat(getSetting('shipping', 'free_shipping_threshold', '1999'));
  const freeShippingThreshold = Number.isFinite(rawThreshold) ? rawThreshold : 1999;
  const remainingForFree = Math.max(0, freeShippingThreshold - subtotal);
  const shippingProgress = freeShippingThreshold <= 0
    ? 100
    : Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100));

  // Close on escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') closeCart();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, closeCart]);

  // Fetch product highlights when drawer opens and cart is empty
  useEffect(() => {
    if (!isOpen || items.length > 0 || highlights.length > 0) return;
    let active = true;
    setLoadingHighlights(true);
    api.get('/products/best-sellers?limit=4')
      .then((res) => {
        if (active && Array.isArray(res?.products)) {
          setHighlights(res.products.slice(0, 4));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingHighlights(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, items.length, highlights.length]);

  const handleQuickAddHighlight = (product) => {
    addItem({
      productId: product.id,
      variantId: null,
      title: product.title,
      price: product.price,
      compareAtPrice: product.compare_at_price || 0,
      image: getImageUrl(product.primary_image),
      slug: product.slug,
      stock: product.stock > 0 ? product.stock : 10,
      quantity: 1,
      openDrawer: true,
    });
  };

  const handleCheckout = () => {
    closeCart();
    navigate('/checkout');
  };

  if (!isOpen) return null;

  return (
    <div className="cart-overlay" onClick={closeCart}>
      <aside
        ref={drawerRef}
        className="cart-drawer"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Shopping bag"
        aria-modal="true"
      >
        {/* Redesigned Header */}
        <div className="cart-drawer__header">
          <div className="cart-drawer__brand-head">
            <div className="cart-drawer__icon-badge" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 7h14l-1.2 12.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 7Z" />
                <path d="M9 10a3 3 0 0 0 6 0" />
                <path d="M8.5 7 10 4h4l1.5 3" />
              </svg>
            </div>
            <div className="cart-drawer__title-group">
              <h2 className="cart-drawer__title">
                <span>YOUR BAG</span>
                <span className="cart-drawer__count-pill">{itemCount}</span>
              </h2>
              <p className="cart-drawer__subtitle">
                {itemCount === 0
                  ? 'Handpicked styles ready to ship'
                  : `${itemCount} ${itemCount === 1 ? 'item' : 'items'} selected`}
              </p>
            </div>
          </div>
          <button
            className="cart-drawer__close"
            onClick={closeCart}
            aria-label="Close cart"
            id="cart-close-btn"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Cart Body */}
        {items.length === 0 ? (
          <div className="cart-drawer__empty-scroll">
            <div className="cart-drawer__empty">
              <div className="cart-empty-icon" aria-hidden="true">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 7h14l-1.2 12.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 7Z" />
                  <path d="M9 10a3 3 0 0 0 6 0" />
                  <path d="M8.5 7 10 4h4l1.5 3" />
                </svg>
              </div>
              <h3 className="cart-drawer__empty-title">Your bag is currently empty</h3>
              <p className="cart-drawer__empty-text">
                Explore our bestsellers below or browse the full collection.
              </p>
              <button
                className="cart-empty-cta"
                onClick={() => { closeCart(); navigate('/shop'); }}
              >
                <span>CONTINUE SHOPPING</span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </button>
            </div>

            {/* Promo Banner */}
            <div className="cart-promo-strip">
              <span className="cart-promo-dot" aria-hidden="true" />
              <span>
                Free Express Shipping on orders over <strong>{formatPrice(freeShippingThreshold)}</strong>
              </span>
            </div>

            {/* Product Highlights / Ads */}
            <div className="cart-highlights">
              <div className="cart-highlights__head">
                <span className="cart-highlights__title">TRENDING HIGHLIGHTS</span>
                <Link to="/shop" className="cart-highlights__link" onClick={closeCart}>
                  View All →
                </Link>
              </div>

              {loadingHighlights ? (
                <div className="cart-highlights__grid">
                  {[0, 1, 2, 3].map((n) => (
                    <div key={n} className="cart-hl-card cart-hl-card--skeleton" />
                  ))}
                </div>
              ) : (
                <div className="cart-highlights__grid">
                  {highlights.map((prod) => {
                    const discount = calcDiscount(prod.price, prod.compare_at_price);
                    return (
                      <article key={prod.id} className="cart-hl-card">
                        <Link
                          to={`/product/${prod.slug}`}
                          className="cart-hl-card__media"
                          onClick={closeCart}
                        >
                          <img
                            src={getImageUrl(prod.primary_image)}
                            alt={prod.title}
                            loading="lazy"
                          />
                          {discount > 0 && (
                            <span className="cart-hl-card__badge">-{discount}%</span>
                          )}
                        </Link>
                        <div className="cart-hl-card__info">
                          <Link
                            to={`/product/${prod.slug}`}
                            className="cart-hl-card__title"
                            onClick={closeCart}
                            title={prod.title}
                          >
                            {prod.title}
                          </Link>
                          <div className="cart-hl-card__bottom">
                            <div className="cart-hl-card__prices">
                              <span className="cart-hl-card__price">{formatPrice(prod.price)}</span>
                              {prod.compare_at_price > prod.price && (
                                <span className="cart-hl-card__compare">
                                  {formatPrice(prod.compare_at_price)}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              className="cart-hl-card__add"
                              onClick={() => handleQuickAddHighlight(prod)}
                              disabled={prod.stock <= 0}
                              aria-label={`Add ${prod.title} to bag`}
                            >
                              {prod.stock <= 0 ? 'OUT' : '+ ADD'}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Free Shipping Progress Bar */}
            <div className="cart-shipping-bar">
              <p className="cart-shipping-bar__text">
                {remainingForFree === 0
                  ? '🎉 You unlocked FREE Express Shipping!'
                  : <>Add <strong>{formatPrice(remainingForFree)}</strong> more for <strong>FREE Shipping</strong></>}
              </p>
              <div className="cart-shipping-bar__track">
                <div className="cart-shipping-bar__fill" style={{ width: `${shippingProgress}%` }} />
              </div>
            </div>

            {/* Items */}
            <div className="cart-drawer__items">
              {items.map((item, index) => (
                <div key={`${item.productId}-${item.variantId}-${index}`} className="cart-item">
                  <Link
                    to={`/product/${item.slug}`}
                    className="cart-item__image-link"
                    onClick={closeCart}
                  >
                    <img
                      src={getImageUrl(item.image)}
                      alt={item.title}
                      className="cart-item__img"
                      loading="lazy"
                    />
                  </Link>
                  <div className="cart-item__details">
                    <Link
                      to={`/product/${item.slug}`}
                      className="cart-item__title"
                      onClick={closeCart}
                    >
                      {item.title}
                    </Link>
                    {item.variantLabel && (
                      <span className="cart-item__variant">{item.variantLabel}</span>
                    )}
                    <span className="cart-item__price">{formatPrice(item.price)}</span>

                    <div className="cart-item__actions">
                      {/* Quantity */}
                      <div className="cart-item__qty">
                        <button
                          className="cart-item__qty-btn"
                          onClick={() => updateQuantity(index, item.quantity - 1)}
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span className="cart-item__qty-value">{item.quantity}</span>
                        <button
                          className="cart-item__qty-btn"
                          onClick={() => updateQuantity(index, item.quantity + 1)}
                          aria-label="Increase quantity"
                          disabled={item.stock && item.quantity >= Number(item.stock)}
                        >
                          +
                        </button>
                      </div>

                      {/* Remove */}
                      <button
                        className="cart-item__remove"
                        onClick={() => removeItem(index)}
                        aria-label={`Remove ${item.title}`}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Line Total */}
                  <span className="cart-item__total">{formatPrice(item.price * item.quantity)}</span>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="cart-drawer__footer">
              <div className="cart-drawer__subtotal">
                <span>Subtotal</span>
                <span className="cart-drawer__subtotal-value">{formatPrice(subtotal)}</span>
              </div>
              <p className="cart-drawer__shipping-note">Shipping calculated at checkout</p>
              <button
                className="btn btn--primary btn--full btn--lg"
                onClick={handleCheckout}
                id="cart-checkout-btn"
              >
                Checkout — {formatPrice(subtotal)}
              </button>
              <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                <button
                  className="btn btn--outline btn--full"
                  onClick={() => { closeCart(); navigate('/cart'); }}
                >
                  View Cart
                </button>
                <button
                  className="btn btn--ghost btn--full"
                  onClick={() => { closeCart(); navigate('/shop'); }}
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
