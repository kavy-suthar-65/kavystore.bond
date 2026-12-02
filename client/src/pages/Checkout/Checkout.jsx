import { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../components/Toast/Toast';
import { api, formatPrice, getImageUrl } from '../../utils/api';
import './Checkout.css';

function loadScript(src) {
  return new Promise((resolve) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function Checkout() {
  const { items, subtotal, clearCart } = useCart();
  const { user, refetchUser } = useAuth();
  const { getSetting } = useTheme();
  const navigate = useNavigate();
  const toast = useToast();

  const ALL_PAYMENTS = useMemo(() => [
    { id: 'cod', name: 'Cash on Delivery (COD)', desc: 'Pay with cash upon delivery' },
    { id: 'razorpay', name: 'Razorpay', desc: 'UPI, Cards, Netbanking, Wallets' },
    { id: 'cashfree', name: 'Cashfree Payments', desc: 'Pay via Cashfree PG Gateway' },
    { id: 'phonepe', name: 'PhonePe', desc: 'Pay instantly via PhonePe UPI' },
  ], []);

  const enabledMethods = useMemo(() => ALL_PAYMENTS.filter((p) => {
    if (p.id === 'cod') return getSetting('payment', 'cod_enabled', '1') === '1';
    if (p.id === 'razorpay') return getSetting('payment', 'razorpay_enabled', '0') === '1';
    if (p.id === 'cashfree') return getSetting('payment', 'cashfree_enabled', '0') === '1';
    if (p.id === 'phonepe') return getSetting('payment', 'phonepe_enabled', '0') === '1';
    return false;
  }), [ALL_PAYMENTS, getSetting]);

  // Contact info
  const [email, setEmail] = useState(user?.email || '');
  const [name, setName] = useState(user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [guestPassword, setGuestPassword] = useState('');

  // Saved Addresses
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [saveThisAddress, setSaveThisAddress] = useState(true);

  // Shipping Address
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Maharashtra');
  const [postalCode, setPostalCode] = useState('');
  const [country] = useState('India');
  const [notes, setNotes] = useState('');

  // Payment & Coupon
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [couponCode, setCouponCode] = useState('');
  const [activeCoupons, setActiveCoupons] = useState([]);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (enabledMethods.length > 0 && !enabledMethods.find((m) => m.id === paymentMethod)) {
      setPaymentMethod(enabledMethods[0].id);
    }
  }, [enabledMethods, paymentMethod]);

  useEffect(() => {
    if (items.length === 0) {
      navigate('/shop');
    }
  }, [items, navigate]);

  useEffect(() => {
    api.get('/coupons/active')
      .then((res) => setActiveCoupons(res.coupons || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user) {
      setEmail(user.email || '');
      if (user.first_name) {
        setName(`${user.first_name} ${user.last_name || ''}`.trim());
      }
      if (user.phone) setPhone(user.phone);

      api.get('/addresses')
        .then((res) => {
          const list = res.addresses || [];
          setSavedAddresses(list);
          const def = list.find((a) => a.is_default) || list[0];
          if (def) {
            applySavedAddress(def);
          }
        })
        .catch(() => {});
    }
  }, [user]);

  const applySavedAddress = (addr) => {
    setSelectedAddressId(String(addr.id));
    setAddressLine1(addr.address_line1 || '');
    setAddressLine2(addr.address_line2 || '');
    setCity(addr.city || '');
    setState(addr.state || '');
    setPostalCode(addr.postal_code || '');
    if (addr.phone) setPhone(addr.phone);
    if (addr.first_name) setName([addr.first_name, addr.last_name].filter(Boolean).join(' '));
  };

  // Dynamic shipping & COD rules from settings
  const freeShippingThreshold = parseFloat(getSetting('shipping', 'free_shipping_threshold', '1999')) || 1999;
  const defaultShippingCost = parseFloat(getSetting('shipping', 'default_shipping_cost', '99')) || 99;
  const codCharge = paymentMethod === 'cod' ? (parseFloat(getSetting('payment', 'cod_charge', '0')) || 0) : 0;

  const baseShipping = subtotal >= freeShippingThreshold ? 0 : defaultShippingCost;
  const shippingCost = baseShipping + codCharge;
  const discountAmount = appliedCoupon ? appliedCoupon.discount : 0;
  const grandTotal = Math.max(0, subtotal + shippingCost - discountAmount);

  const handleApplyCoupon = async (e, overrideCode) => {
    if (e) e.preventDefault();
    const codeToApply = (overrideCode || couponCode).trim();
    if (!codeToApply) return;

    setApplyingCoupon(true);
    try {
      const data = await api.post('/coupons/apply', { code: codeToApply, subtotal });
      setAppliedCoupon(data);
      setCouponCode(data.code);
      toast.success(`Coupon ${data.code} applied! Saved ₹${data.discount}`);
    } catch (err) {
      toast.error(err.message || 'Invalid coupon code');
    } finally {
      setApplyingCoupon(false);
    }
  };

  const finishOrder = (orderNumber, accessToken) => {
    if (accessToken) {
      try {
        sessionStorage.setItem(`kavy_order_access_${orderNumber}`, accessToken);
      } catch { /* ignore */ }
    }
    clearCart();
    navigate(`/order-confirmation/${orderNumber}${accessToken ? `?access=${encodeURIComponent(accessToken)}` : ''}`);
  };

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    setError('');

    if (!email || !email.includes('@')) {
      setError('Please provide a valid Gmail or Email address');
      return;
    }
    if (!name || name.trim().length < 2) {
      setError('Please enter your full name (minimum 2 characters)');
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 10) {
      setError('Please enter a valid 10-digit mobile or WhatsApp phone number');
      return;
    }
    if (!addressLine1 || addressLine1.trim().length < 4) {
      setError('Please enter your complete address (House/Flat No., Building, Street)');
      return;
    }
    if (!city || city.trim().length < 2) {
      setError('Please enter your City or Town');
      return;
    }
    const cleanPostal = postalCode.replace(/\D/g, '');
    if (!cleanPostal || cleanPostal.length !== 6) {
      setError('Please enter a valid 6-digit Indian PIN code');
      return;
    }

    setSubmitting(true);
    try {
      // Save address for logged-in user if new
      if (user && saveThisAddress && !selectedAddressId) {
        const nameParts = name.trim().split(' ');
        api.post('/addresses', {
          first_name: nameParts[0] || name,
          last_name: nameParts.slice(1).join(' '),
          phone,
          address_line1: addressLine1,
          address_line2: addressLine2,
          city,
          state,
          postal_code: postalCode,
          country,
          is_default: savedAddresses.length === 0,
        }).catch(() => {});
      }

      const formattedItems = items.map((item, idx) => ({
        productId: item.productId || item.id,
        variantId: item.variantId || null,
        title: item.title,
        price: Number(item.price) || 0,
        quantity: Number(item.quantity) || 1,
        image: item.image || '',
        variantLabel: item.variantLabel || '',
      }));

      const orderPayload = {
        customer: { email, name, phone, password: guestPassword },
        shippingAddress: {
          address_line1: addressLine1,
          address_line2: addressLine2,
          city,
          state,
          postal_code: postalCode,
          country,
        },
        items: formattedItems,
        paymentMethod,
        couponCode: appliedCoupon ? appliedCoupon.code : '',
        notes,
      };

      const orderRes = await api.post('/orders', orderPayload);
      const orderNumber = orderRes.orderNumber;
      const accessToken = orderRes.accessToken || '';

      if (orderRes.token) {
        localStorage.setItem('kavy_token', orderRes.token);
        refetchUser?.();
      }

      if (!orderNumber) {
        throw new Error('Order creation failed to retrieve an order reference number.');
      }

      const payInit = await api.post('/payments/process', {
        orderNumber,
        gateway: paymentMethod,
      });

      if (paymentMethod === 'cod') {
        toast.success('Order placed successfully!');
        finishOrder(orderNumber, accessToken);
        return;
      }

      if (paymentMethod === 'razorpay') {
        const sdkLoaded = await loadScript('https://checkout.razorpay.com/v1/checkout.js');
        if (!sdkLoaded || !window.Razorpay) {
          throw new Error('Failed to load Razorpay Checkout SDK. Please try again.');
        }

        const rzp = new window.Razorpay({
          key: payInit.key_id,
          amount: payInit.amount,
          currency: payInit.currency || 'INR',
          name: 'KavyStore',
          description: `Order #${orderNumber}`,
          order_id: payInit.order_id,
          prefill: payInit.customer || { name, email, contact: phone },
          theme: { color: '#000000' },
          handler: async (response) => {
            try {
              await api.post('/payments/verify', {
                orderNumber,
                gateway: 'razorpay',
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              });
              toast.success('Payment verified & order confirmed!');
              finishOrder(orderNumber, accessToken);
            } catch (verErr) {
              setError(verErr.message || 'Payment verification failed');
              setSubmitting(false);
            }
          },
          modal: {
            ondismiss: () => {
              setSubmitting(false);
              toast.info('Payment cancelled. Your order was not paid.');
            },
          },
        });
        rzp.open();
        return;
      }

      if (paymentMethod === 'phonepe' && payInit.redirect_url) {
        if (accessToken) {
          try { sessionStorage.setItem(`kavy_order_access_${orderNumber}`, accessToken); } catch { /* ignore */ }
        }
        clearCart();
        window.location.href = payInit.redirect_url;
        return;
      }

      if (paymentMethod === 'cashfree' && payInit.payment_session_id) {
        if (accessToken) {
          try { sessionStorage.setItem(`kavy_order_access_${orderNumber}`, accessToken); } catch { /* ignore */ }
        }
        const cfLoaded = await loadScript('https://sdk.cashfree.com/js/v3/cashfree.js');
        if (cfLoaded && window.Cashfree) {
          clearCart();
          const cashfree = window.Cashfree({ mode: payInit.env === 'production' ? 'production' : 'sandbox' });
          await cashfree.checkout({ paymentSessionId: payInit.payment_session_id, redirectTarget: '_self' });
          return;
        }
        throw new Error('Failed to load Cashfree SDK.');
      }
    } catch (err) {
      setError(err.message || 'Failed to place order. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="checkout-page container">
      <div className="checkout-header">
        <div className="checkout-header__title-wrap">
          <h1 className="checkout-page-title">Checkout</h1>
          <Link to="/shop" className="checkout-back-link">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <span>Continue Shopping</span>
          </Link>
        </div>
        <div className="checkout-badge">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <span>Secure 256-bit Encrypted Checkout</span>
        </div>
      </div>

      {error && <div className="auth-error animate-fade-down">{error}</div>}

      <form onSubmit={handleSubmitOrder} className="checkout-layout">
        <div className="checkout-form-column">
          {/* Section 1 */}
          <section className="checkout-section">
            <h2 className="checkout-section__title">1. Account &amp; Customer Details</h2>
            {user ? (
              <div className="checkout-account-banner checkout-account-banner--verified">
                <span className="checkout-banner-icon">✓</span>
                <div className="checkout-banner-text">
                  <strong>Logged in as {user.email}</strong>
                  <span>Your order confirmation &amp; live tracking will be linked to your account.</span>
                </div>
              </div>
            ) : (
              <div className="checkout-account-banner">
                <span className="checkout-banner-icon">👤</span>
                <div className="checkout-banner-text">
                  <strong>Guest Checkout</strong>
                  <span>
                    Provide your details below to place order, or{' '}
                    <Link to="/login?redirect=/checkout" className="checkout-signin-link">
                      Sign in with Gmail
                    </Link>{' '}
                    for 1-click checkout.
                  </span>
                </div>
              </div>
            )}

            <div className="checkout-form-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="checkout-email">Email Address *</label>
                <input
                  id="checkout-email"
                  type="email"
                  className="input"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="input-group">
                <label className="input-label" htmlFor="checkout-name">Full Name *</label>
                <input
                  id="checkout-name"
                  type="text"
                  className="input"
                  placeholder="Rahul Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="input-group">
                <label className="input-label" htmlFor="checkout-phone">Phone Number *</label>
                <input
                  id="checkout-phone"
                  type="tel"
                  className="input"
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>

              {!user && (
                <div className="input-group">
                  <label className="input-label" htmlFor="checkout-password">Account Password (Optional)</label>
                  <input
                    id="checkout-password"
                    type="password"
                    className="input"
                    placeholder="Min. 6 chars to save account"
                    value={guestPassword}
                    onChange={(e) => setGuestPassword(e.target.value)}
                  />
                  <span className="input-hint">Set a password to track all future orders with your email.</span>
                </div>
              )}
            </div>
          </section>

          {/* Section 2: Saved Addresses + Shipping */}
          <section className="checkout-section">
            <h2 className="checkout-section__title">2. Shipping Address</h2>

            {user && savedAddresses.length > 0 && (
              <div style={{ marginBottom: '16px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => applySavedAddress(addr)}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: selectedAddressId === String(addr.id) ? '2px solid #000' : '1px solid var(--color-border, #E5DEC9)',
                      background: selectedAddressId === String(addr.id) ? 'var(--color-surface, #F3ECE0)' : '#FDFBF6',
                      fontSize: '12.5px',
                      cursor: 'pointer',
                    }}
                  >
                    <strong>{addr.first_name} {addr.last_name}</strong>
                    <div style={{ color: '#475569' }}>{addr.address_line1}, {addr.city} - {addr.postal_code}</div>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAddressId('');
                    setAddressLine1('');
                    setAddressLine2('');
                    setCity('');
                    setPostalCode('');
                  }}
                  style={{ padding: '10px 12px', borderRadius: '8px', border: '1px dashed #94a3b8', fontSize: '12.5px', cursor: 'pointer' }}
                >
                  + Use New Address
                </button>
              </div>
            )}

            <div className="checkout-form-grid">
              <div className="input-group full-width">
                <label className="input-label" htmlFor="chk-addr1">Address Line 1 *</label>
                <input
                  id="chk-addr1"
                  type="text"
                  className="input"
                  placeholder="House/Flat No., Building Name, Street"
                  value={addressLine1}
                  onChange={(e) => { setAddressLine1(e.target.value); setSelectedAddressId(''); }}
                  required
                />
              </div>

              <div className="input-group full-width">
                <label className="input-label" htmlFor="chk-addr2">Address Line 2 (Optional)</label>
                <input
                  id="chk-addr2"
                  type="text"
                  className="input"
                  placeholder="Landmark, Area"
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                />
              </div>

              <div className="input-group">
                <label className="input-label" htmlFor="chk-city">City *</label>
                <input
                  id="chk-city"
                  type="text"
                  className="input"
                  placeholder="Surat"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                />
              </div>

              <div className="input-group">
                <label className="input-label" htmlFor="chk-state">State *</label>
                <input
                  id="chk-state"
                  type="text"
                  className="input"
                  placeholder="Gujarat"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  required
                />
              </div>

              <div className="input-group">
                <label className="input-label" htmlFor="chk-pincode">PIN Code *</label>
                <input
                  id="chk-pincode"
                  type="text"
                  maxLength={6}
                  className="input"
                  placeholder="395006"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ''))}
                  required
                />
              </div>

              <div className="input-group">
                <label className="input-label" htmlFor="chk-country">Country</label>
                <input id="chk-country" type="text" className="input" value={country} disabled />
              </div>

              <div className="input-group full-width">
                <label className="input-label" htmlFor="chk-notes">Delivery Instructions / Order Notes (Optional)</label>
                <input
                  id="chk-notes"
                  type="text"
                  className="input"
                  placeholder="e.g. Call before delivery, leave with security..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            {user && !selectedAddressId && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px', fontSize: '13px', cursor: 'pointer' }}>
                <input type="checkbox" checked={saveThisAddress} onChange={(e) => setSaveThisAddress(e.target.checked)} />
                <span>Save this address to my account for faster checkout next time</span>
              </label>
            )}
          </section>

          {/* Section 3: Payment Method */}
          <section className="checkout-section">
            <h2 className="checkout-section__title">3. Payment Method</h2>
            <div className="payment-options">
              {enabledMethods.map((p) => (
                <label key={p.id} className={`payment-option ${paymentMethod === p.id ? 'selected' : ''}`}>
                  <input
                    type="radio"
                    name="payment"
                    value={p.id}
                    checked={paymentMethod === p.id}
                    onChange={() => setPaymentMethod(p.id)}
                  />
                  <div className="payment-option__info">
                    <span className="payment-option__name">{p.name}</span>
                    <span className="payment-option__desc">{p.desc}</span>
                  </div>
                </label>
              ))}
            </div>
          </section>

          <button
            type="submit"
            className="btn btn--primary btn--lg btn--full submit-order-btn"
            disabled={submitting}
          >
            {submitting ? 'Processing Order...' : `Complete Order — ${formatPrice(grandTotal)}`}
          </button>
        </div>

        {/* Right Column */}
        <div className="checkout-summary-column">
          <div className="checkout-summary-card">
            <h3 className="summary-title">Order Summary ({items.length} items)</h3>

            <div className="summary-items">
              {items.map((item, idx) => (
                <div key={idx} className="summary-item">
                  <div className="summary-item__img-wrap">
                    <img src={getImageUrl(item.image)} alt={item.title} className="summary-item__img" />
                    <span className="summary-item__qty">{item.quantity}</span>
                  </div>
                  <div className="summary-item__info">
                    <span className="summary-item__title">{item.title}</span>
                    {item.variantLabel && <span className="summary-item__variant">{item.variantLabel}</span>}
                  </div>
                  <span className="summary-item__price">{formatPrice(item.price * item.quantity)}</span>
                </div>
              ))}
            </div>

            <div className="divider" />

            <div className="coupon-box">
              <input
                type="text"
                className="input input--sm"
                placeholder="Discount code"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
              />
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={(e) => handleApplyCoupon(e)}
                disabled={applyingCoupon}
              >
                Apply
              </button>
            </div>

            {activeCoupons.length > 0 && !appliedCoupon && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                {activeCoupons.slice(0, 3).map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => handleApplyCoupon(null, c.code)}
                    style={{
                      fontSize: '11.5px',
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: '1px dashed #059669',
                      background: '#ecfdf5',
                      color: '#065f46',
                      cursor: 'pointer',
                    }}
                  >
                    Use <strong>{c.code}</strong> ({c.type === 'percentage' ? `${c.value}% OFF` : `₹${c.value} OFF`})
                  </button>
                ))}
              </div>
            )}

            {appliedCoupon && (
              <div className="applied-coupon-tag">
                <span>Code {appliedCoupon.code} applied (-₹{appliedCoupon.discount})</span>
                <button type="button" onClick={() => setAppliedCoupon(null)}>✕</button>
              </div>
            )}

            <div className="divider" />

            <div className="summary-lines">
              <div className="summary-line">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <div className="summary-line">
                <span>Shipping</span>
                <span>{baseShipping === 0 ? <strong className="text-success">FREE</strong> : formatPrice(baseShipping)}</span>
              </div>
              {codCharge > 0 && (
                <div className="summary-line">
                  <span>COD Handling Fee</span>
                  <span>{formatPrice(codCharge)}</span>
                </div>
              )}
              {appliedCoupon && (
                <div className="summary-line discount">
                  <span>Discount</span>
                  <span>-{formatPrice(discountAmount)}</span>
                </div>
              )}
              <div className="divider" />
              <div className="summary-line total-line">
                <span>Total (Incl. all taxes)</span>
                <span>{formatPrice(grandTotal)}</span>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
