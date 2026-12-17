import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useTheme } from '../../context/ThemeContext';
import { formatPrice, getImageUrl } from '../../utils/api';
import { usePageMeta } from '../../utils/seo';

export default function Cart() {
  const { items, subtotal, itemCount, updateQuantity, removeItem, clearCart } = useCart();
  const { getSetting } = useTheme();
  const navigate = useNavigate();

  usePageMeta({ title: 'Shopping Cart — KavyStore' });

  const rawThreshold = parseFloat(getSetting('shipping', 'free_shipping_threshold', '1999'));
  const rawDefaultShipping = parseFloat(getSetting('shipping', 'default_shipping_cost', '99'));
  const freeThreshold = Number.isFinite(rawThreshold) ? rawThreshold : 1999;
  const defaultShipping = Number.isFinite(rawDefaultShipping) ? rawDefaultShipping : 99;
  const remaining = Math.max(0, freeThreshold - subtotal);
  const shippingCost = subtotal >= freeThreshold ? 0 : defaultShipping;
  const progress = freeThreshold <= 0 ? 100 : Math.min(100, Math.round((subtotal / freeThreshold) * 100));

  return (
    <div className="container" style={{ padding: '40px 20px 72px', minHeight: '65vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '24px' }}>
        <div>
          <h1 className="text-h1">Shopping Cart ({itemCount})</h1>
        </div>
        {items.length > 0 && (
          <button type="button" className="btn btn--outline btn--sm" onClick={clearCart}>
            Clear Cart
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '64px 20px', background: 'var(--color-surface, #F3ECE0)', borderRadius: '14px', border: '1px solid var(--color-border, #E5DEC9)' }}>
          <h2 style={{ marginBottom: '8px' }}>Your shopping cart is empty</h2>
          <p style={{ color: '#64748b', marginBottom: '20px' }}>Looks like you haven&apos;t added anything to your cart yet.</p>
          <Link to="/shop" className="btn btn--primary">
            Continue Shopping
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 360px', gap: '28px', alignItems: 'start' }} className="cart-page-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ padding: '14px 18px', background: 'var(--color-surface, #F3ECE0)', borderRadius: '10px', border: '1px solid var(--color-border, #E5DEC9)' }}>
              <p style={{ fontSize: '13.5px', marginBottom: '8px', fontWeight: 500 }}>
                {remaining === 0
                  ? '🎉 Congratulations! You unlocked FREE Express Shipping.'
                  : <>Add <strong>{formatPrice(remaining)}</strong> more for <strong>FREE Shipping</strong></>}
              </p>
              <div style={{ height: '7px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                <div style={{ width: `${progress}%`, height: '100%', background: '#0f172a', transition: 'width 0.3s ease' }} />
              </div>
            </div>

            {items.map((item, idx) => (
              <div
                key={`${item.productId}-${item.variantId}-${idx}`}
                style={{
                  display: 'flex',
                  gap: '16px',
                  padding: '16px',
                  background: '#FDFBF6',
                  border: '1px solid var(--color-border, #E5DEC9)',
                  borderRadius: '12px',
                  alignItems: 'center',
                }}
              >
                <Link to={`/product/${item.slug}`} style={{ flexShrink: 0 }}>
                  <img
                    src={getImageUrl(item.image)}
                    alt={item.title}
                    style={{ width: '84px', height: '108px', objectFit: 'cover', borderRadius: '8px', background: 'var(--color-surface, #F3ECE0)' }}
                  />
                </Link>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Link to={`/product/${item.slug}`} style={{ fontWeight: 600, fontSize: '15px', display: 'block', marginBottom: '4px' }}>
                    {item.title}
                  </Link>
                  {item.variantLabel && (
                    <span style={{ fontSize: '12.5px', color: '#64748b', display: 'block', marginBottom: '6px' }}>
                      {item.variantLabel}
                    </span>
                  )}
                  <span style={{ fontWeight: 600, fontSize: '14px' }}>{formatPrice(item.price)}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '10px' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '6px' }}>
                      <button
                        type="button"
                        onClick={() => updateQuantity(idx, item.quantity - 1)}
                        style={{ padding: '4px 10px', cursor: 'pointer' }}
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <span style={{ padding: '4px 10px', fontWeight: 600, fontSize: '13px' }}>{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(idx, item.quantity + 1)}
                        disabled={item.stock && item.quantity >= Number(item.stock)}
                        style={{ padding: '4px 10px', cursor: 'pointer' }}
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      style={{ fontSize: '12.5px', color: '#dc2626', cursor: 'pointer' }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <div style={{ fontWeight: 700, fontSize: '15px' }}>
                  {formatPrice(item.price * item.quantity)}
                </div>
              </div>
            ))}
          </div>

          <div style={{ padding: '24px', background: 'var(--color-surface, #F3ECE0)', borderRadius: '14px', border: '1px solid var(--color-border, #E5DEC9)' }}>
            <h2 style={{ fontSize: '18px', marginBottom: '16px' }}>Order Summary</h2>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', fontSize: '14px' }}>
              <span>Subtotal</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '14px', fontSize: '14px' }}>
              <span>Estimated Shipping</span>
              <span style={{ color: shippingCost === 0 ? '#059669' : undefined, fontWeight: shippingCost === 0 ? 700 : 400 }}>
                {shippingCost === 0 ? 'FREE' : formatPrice(shippingCost)}
              </span>
            </div>
            <div style={{ borderTop: '1px solid #cbd5e1', paddingTop: '14px', marginBottom: '18px', display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '17px' }}>
              <span>Total</span>
              <span>{formatPrice(subtotal + shippingCost)}</span>
            </div>
            <button type="button" className="btn btn--primary btn--full" onClick={() => navigate('/checkout')}>
              Proceed to Checkout
            </button>
            <Link to="/shop" className="btn btn--outline btn--full" style={{ marginTop: '10px', textAlign: 'center' }}>
              Continue Shopping
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
