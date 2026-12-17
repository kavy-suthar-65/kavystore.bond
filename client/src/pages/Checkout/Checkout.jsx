import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import QRCode from 'qrcode';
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
  const { siteName, getSetting } = useTheme();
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
  const [codUpiModal, setCodUpiModal] = useState(null);
  const [utrInput, setUtrInput] = useState('');
  const [utrError, setUtrError] = useState('');
  const [verifyingUtr, setVerifyingUtr] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [paymentSecondsLeft, setPaymentSecondsLeft] = useState(600);
  const expiringRef = useRef(false);
  const orderCompletedRef = useRef(false);
  const codUpiModalRef = useRef(null);
  codUpiModalRef.current = codUpiModal;

  useEffect(() => {
    if (enabledMethods.length > 0 && !enabledMethods.find((m) => m.id === paymentMethod)) {
      setPaymentMethod(enabledMethods[0].id);
    }
  }, [enabledMethods, paymentMethod]);

  useEffect(() => {
    if (items.length === 0 && !orderCompletedRef.current) {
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
  const rawThreshold = parseFloat(getSetting('shipping', 'free_shipping_threshold', '1999'));
  const rawDefaultShipping = parseFloat(getSetting('shipping', 'default_shipping_cost', '99'));
  const freeShippingThreshold = Number.isFinite(rawThreshold) ? rawThreshold : 1999;
  const defaultShippingCost = Number.isFinite(rawDefaultShipping) ? rawDefaultShipping : 99;
  const codCharge = paymentMethod === 'cod' ? (parseFloat(getSetting('payment', 'cod_charge', '0')) || 0) : 0;

  const baseShipping = subtotal >= freeShippingThreshold ? 0 : defaultShippingCost;
  const shippingCost = baseShipping + codCharge;
  const discountAmount = appliedCoupon ? appliedCoupon.discount : 0;
  const grandTotal = Math.max(0, subtotal + shippingCost - discountAmount);

  const codAdvanceEnabled = getSetting('payment', 'cod_advance_enabled', '1') !== '0';
  const rawAdvanceAmount = parseFloat(getSetting('payment', 'cod_advance_amount', '199'));
  const configuredAdvanceAmount = Number.isFinite(rawAdvanceAmount) && rawAdvanceAmount > 0 ? rawAdvanceAmount : 199;
  const codAdvancePayable = paymentMethod === 'cod' && codAdvanceEnabled
    ? Math.min(configuredAdvanceAmount, grandTotal)
    : 0;
  const codRemainingAmount = Math.max(0, grandTotal - codAdvancePayable);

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

  const showCheckoutError = useCallback((msg) => {
    const message = msg || 'Failed to place order. Please try again.';
    setError(message);
    toast.error(message);
  }, [toast]);

  const finishOrder = (orderNumber, accessToken) => {
    orderCompletedRef.current = true;
    if (accessToken) {
      try {
        sessionStorage.setItem(`kavy_order_access_${orderNumber}`, accessToken);
      } catch { /* ignore */ }
    }
    navigate(`/order-confirmation/${orderNumber}${accessToken ? `?access=${encodeURIComponent(accessToken)}` : ''}`);
    clearCart();
  };

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    setError('');

    if (!email || !email.includes('@')) {
      showCheckoutError('Please provide a valid Gmail or Email address');
      return;
    }
    if (!name || name.trim().length < 2) {
      showCheckoutError('Please enter your full name (minimum 2 characters)');
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 10) {
      showCheckoutError('Please enter a valid 10-digit mobile or WhatsApp phone number');
      return;
    }
    if (!addressLine1 || addressLine1.trim().length < 4) {
      showCheckoutError('Please enter your complete address (House/Flat No., Building, Street)');
      return;
    }
    if (!city || city.trim().length < 2) {
      showCheckoutError('Please enter your City or Town');
      return;
    }
    const cleanPostal = postalCode.replace(/\D/g, '');
    if (!cleanPostal || cleanPostal.length !== 6) {
      showCheckoutError('Please enter a valid 6-digit Indian PIN code');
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
        if (payInit.codAdvance) {
          let generatedQr = '';
          if (payInit.upiUri) {
            try {
              generatedQr = await QRCode.toDataURL(payInit.upiUri, { width: 220, margin: 1 });
            } catch { /* ignore */ }
          }
          setUtrInput('');
          setUtrError('');
          setCopiedUpi(false);
          expiringRef.current = false;
          const validSeconds = Number(payInit.expiresInSeconds);
          const expiresAtMs = Number.isFinite(validSeconds) && validSeconds > 0
            ? Date.now() + validSeconds * 1000
            : (payInit.expiresAt ? new Date(payInit.expiresAt).getTime() : Date.now() + 10 * 60 * 1000);
          setPaymentSecondsLeft(Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 1000)));
          setCodUpiModal({ ...payInit, accessToken, generatedQr, expiresAtMs });
          setSubmitting(false);
          return;
        }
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
          name: (siteName || 'KavyStore').trim(),
          description: `Order #${orderNumber}`,
          order_id: payInit.order_id,
          timeout: 600,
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
        orderCompletedRef.current = true;
        if (accessToken) {
          try { sessionStorage.setItem(`kavy_order_access_${orderNumber}`, accessToken); } catch { /* ignore */ }
        }
        clearCart();
        window.location.href = payInit.redirect_url;
        return;
      }

      if (paymentMethod === 'cashfree' && payInit.payment_session_id) {
        orderCompletedRef.current = true;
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
        orderCompletedRef.current = false;
        throw new Error('Failed to load Cashfree SDK.');
      }

      throw new Error(payInit?.error || 'Could not open payment page. Please try again.');
    } catch (err) {
      showCheckoutError(err.message || 'Failed to place order. Please try again.');
      setSubmitting(false);
    }
  };

  const handleCopyUpi = async () => {
    if (!codUpiModal?.upiId) return;
    try {
      await navigator.clipboard.writeText(codUpiModal.upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      toast.info(`UPI ID: ${codUpiModal.upiId}`);
    }
  };

  const handleVerifyCodAdvance = async (e) => {
    e.preventDefault();
    if (!codUpiModal) return;
    setUtrError('');
    const cleanUtr = utrInput.trim().replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z0-9]{8,30}$/.test(cleanUtr)) {
      setUtrError('Please enter a valid 8–30 character UPI Reference / UTR number from your payment app.');
      return;
    }

    setVerifyingUtr(true);
    try {
      const verifyRes = await api.post('/payments/verify', {
        orderNumber: codUpiModal.orderNumber,
        gateway: 'cod_upi_advance',
        utr: cleanUtr,
      });
      toast.success(verifyRes.message || '₹199 COD advance verified & order confirmed!');
      const { orderNumber, accessToken } = codUpiModal;
      setCodUpiModal(null);
      finishOrder(orderNumber, accessToken);
    } catch (err) {
      setUtrError(err.message || 'Could not verify UTR. Please check and try again.');
    } finally {
      setVerifyingUtr(false);
    }
  };

  const closeCodModalWithCancel = useCallback(async (reason = 'cancelled') => {
    const currentModal = codUpiModalRef.current;
    if (!currentModal) return;
    codUpiModalRef.current = null;
    setCodUpiModal(null);
    await api.post('/payments/cod-cancel', {
      orderNumber: currentModal.orderNumber,
      accessToken: currentModal.accessToken,
      reason,
    }).catch(() => {});
  }, []);

  const handleCancelCodModal = async () => {
    if (!codUpiModal || verifyingUtr) return;
    await closeCodModalWithCancel('cancelled');
    toast.info('COD advance payment cancelled. Complete ₹199 payment to place a COD order.');
  };

  useEffect(() => {
    if (!codUpiModal?.expiresAtMs) return undefined;

    const tick = () => {
      const secs = Math.max(0, Math.ceil((codUpiModal.expiresAtMs - Date.now()) / 1000));
      setPaymentSecondsLeft(secs);
      if (secs <= 0 && !expiringRef.current) {
        expiringRef.current = true;
        closeCodModalWithCancel('expired');
        const msg = 'Payment session expired after 10 minutes and was automatically closed. Please try again.';
        setError(msg);
        toast.error(msg);
      }
    };

    tick();
    const timerId = setInterval(tick, 1000);
    return () => clearInterval(timerId);
  }, [codUpiModal, closeCodModalWithCancel, toast]);

  const timerMinutes = String(Math.floor(paymentSecondsLeft / 60)).padStart(2, '0');
  const timerSeconds = String(paymentSecondsLeft % 60).padStart(2, '0');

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
              {enabledMethods.map((p) => {
                const isCodAdvance = p.id === 'cod' && codAdvanceEnabled;
                return (
                  <label key={p.id} className={`payment-option ${paymentMethod === p.id ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="payment"
                      value={p.id}
                      checked={paymentMethod === p.id}
                      onChange={() => setPaymentMethod(p.id)}
                    />
                    <div className="payment-option__info">
                      <span className="payment-option__name">
                        {p.name}
                        {isCodAdvance && (
                          <span className="cod-advance-badge">
                            ₹{configuredAdvanceAmount} UPI Advance
                          </span>
                        )}
                      </span>
                      <span className="payment-option__desc">
                        {isCodAdvance
                          ? `Pay ₹${configuredAdvanceAmount} via UPI now to confirm COD order & pay remaining amount in cash on delivery.`
                          : p.desc}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>

            {paymentMethod === 'cod' && codAdvancePayable > 0 && (
              <div className="cod-split-notice animate-fade-down">
                <div className="cod-split-notice__title">
                  Partial COD Split Payment Breakdown
                </div>
                <div className="cod-split-notice__rows">
                  <div>
                    <span>Pay Now (via UPI QR / App):</span>
                    <strong>{formatPrice(codAdvancePayable)}</strong>
                  </div>
                  <div>
                    <span>Pay on Delivery (Cash):</span>
                    <strong>{formatPrice(codRemainingAmount)}</strong>
                  </div>
                </div>
              </div>
            )}
          </section>

          {error && <div className="auth-error animate-fade-down" style={{ marginTop: '14px' }}>{error}</div>}

          <button
            type="submit"
            className="btn btn--primary btn--lg btn--full submit-order-btn"
            disabled={submitting}
          >
            {submitting
              ? 'Processing Order...'
              : codAdvancePayable > 0
                ? `Pay ${formatPrice(codAdvancePayable)} via UPI & Confirm COD Order`
                : `Complete Order — ${formatPrice(grandTotal)}`}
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
              {codAdvancePayable > 0 && (
                <div className="summary-cod-split">
                  <div className="summary-line summary-cod-split__now">
                    <span>Pay Now (COD Advance via UPI)</span>
                    <strong>{formatPrice(codAdvancePayable)}</strong>
                  </div>
                  <div className="summary-line">
                    <span>Balance Cash on Delivery</span>
                    <strong>{formatPrice(codRemainingAmount)}</strong>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </form>

      {codUpiModal && (
        <div className="upi-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="upi-modal-title">
          <div className="upi-modal animate-scale-in">
            <div className="upi-modal__header">
              <div>
                <h2 id="upi-modal-title">Pay {formatPrice(codUpiModal.advanceAmount)} COD Advance</h2>
                <p>Order #{codUpiModal.orderNumber}</p>
              </div>
              <button
                type="button"
                className="upi-modal__close"
                onClick={handleCancelCodModal}
                disabled={verifyingUtr}
                aria-label="Cancel payment"
              >
                ✕
              </button>
            </div>

            <div className={`upi-timer-bar ${paymentSecondsLeft <= 60 ? 'upi-timer-bar--urgent' : ''}`}>
              <span>⏱️ Complete payment within</span>
              <strong>{timerMinutes}:{timerSeconds}</strong>
              <span className="upi-timer-bar__sub">(Auto-closes after 10 min)</span>
            </div>

            <div className="upi-modal__split">
              <div className="upi-split-pill upi-split-pill--now">
                <span>Pay Now (UPI)</span>
                <strong>{formatPrice(codUpiModal.advanceAmount)}</strong>
              </div>
              <div className="upi-split-pill">
                <span>Cash on Delivery</span>
                <strong>{formatPrice(codUpiModal.remainingCodAmount)}</strong>
              </div>
            </div>

            <div className="upi-modal__qr-section">
              {(codUpiModal.qrUrl || codUpiModal.generatedQr) && (
                <div className="upi-qr-frame">
                  <img
                    src={codUpiModal.qrUrl ? getImageUrl(codUpiModal.qrUrl) : codUpiModal.generatedQr}
                    alt={`Scan to pay ₹${codUpiModal.advanceAmount} via UPI`}
                    onError={(e) => {
                      if (codUpiModal.generatedQr && e.currentTarget.src !== codUpiModal.generatedQr) {
                        e.currentTarget.src = codUpiModal.generatedQr;
                      } else if (codUpiModal.qrUrl && !e.currentTarget.dataset.retriedLocal) {
                        e.currentTarget.dataset.retriedLocal = '1';
                        e.currentTarget.src = codUpiModal.qrUrl;
                      }
                    }}
                  />
                </div>
              )}
              <p className="upi-scan-hint">
                Scan with <strong>GPay, PhonePe, Paytm, BHIM</strong> or any UPI app to pay{' '}
                <strong>{formatPrice(codUpiModal.advanceAmount)}</strong>
              </p>

              {codUpiModal.upiId && (
                <div className="upi-id-copy-box">
                  <span>UPI ID: <strong>{codUpiModal.upiId}</strong></span>
                  <button type="button" className="btn btn--outline btn--sm" onClick={handleCopyUpi}>
                    {copiedUpi ? 'Copied ✓' : 'Copy'}
                  </button>
                </div>
              )}

              {codUpiModal.upiUri && (
                <a href={codUpiModal.upiUri} className="btn btn--outline btn--full upi-app-btn">
                  Open UPI App to Pay {formatPrice(codUpiModal.advanceAmount)}
                </a>
              )}
            </div>

            <form onSubmit={handleVerifyCodAdvance} className="upi-utr-form">
              <label className="input-label" htmlFor="cod-utr-input">
                Enter 12-Digit UPI Reference / UTR Number *
              </label>
              <input
                id="cod-utr-input"
                type="text"
                className="input"
                placeholder="e.g. 432819283746"
                value={utrInput}
                onChange={(e) => setUtrInput(e.target.value)}
                required
                autoFocus
              />
              <span className="input-hint">
                After paying {formatPrice(codUpiModal.advanceAmount)}, copy the 12-digit UTR / UPI Transaction ID from your UPI payment screen and enter it above.
              </span>

              {utrError && <div className="auth-error" style={{ marginTop: '8px' }}>{utrError}</div>}

              <div className="upi-modal__actions">
                <button
                  type="submit"
                  className="btn btn--primary btn--lg btn--full"
                  disabled={verifyingUtr}
                >
                  {verifyingUtr
                    ? 'Verifying & Confirming...'
                    : `Verify ${formatPrice(codUpiModal.advanceAmount)} Payment & Confirm Order`}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--full"
                  onClick={handleCancelCodModal}
                  disabled={verifyingUtr}
                >
                  Cancel &amp; Go Back
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
