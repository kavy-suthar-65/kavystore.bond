import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../components/Toast/Toast';
import { api, formatPrice, getImageUrl } from '../../utils/api';
import './Checkout.css';

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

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
    { id: 'razorpay', name: 'Full Online Payment', desc: 'Instant confirmation via PhonePe, GPay, Paytm, or Cards.', badge: 'UPI / Cards / NetBanking' },
    { id: 'cashfree', name: 'Cashfree Payments', desc: 'Pay via Cashfree PG Gateway', badge: 'UPI / Cards / Wallets' },
    { id: 'phonepe', name: 'PhonePe', desc: 'Pay instantly via PhonePe UPI', badge: 'UPI' },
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
  const [state, setState] = useState('Gujarat');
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

  const stateOptions = useMemo(() => {
    if (state && !INDIAN_STATES.includes(state)) {
      return [state, ...INDIAN_STATES];
    }
    return INDIAN_STATES;
  }, [state]);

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

      const formattedItems = items.map((item) => ({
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
  const totalItemCount = items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);

  return (
    <div className="checkout-wrapper">
      <div className="checkout-page">
        {/* Breadcrumb & Security Header */}
        <div className="checkout-header">
          <div className="checkout-header__title-wrap">
            <h1 className="checkout-page-title">Checkout</h1>
            <span className="checkout-header__divider" aria-hidden="true" />
            <Link to="/shop" className="checkout-back-link">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m12 19-7-7 7-7" />
                <path d="M19 12H5" />
              </svg>
              <span>Continue Shopping</span>
            </Link>
          </div>
          <div className="checkout-badge">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <span>Secure 256-Bit Encrypted Checkout</span>
          </div>
        </div>

        {error && <div className="checkout-error-alert animate-fade-down">{error}</div>}

        {/* Two-Column Responsive Layout */}
        <form onSubmit={handleSubmitOrder} className="checkout-layout">
          {/* LEFT COLUMN: Checkout Form */}
          <div className="checkout-form-column">
            {/* Card 1: Account & Customer Details */}
            <section className="checkout-section">
              <div className="checkout-section__header">
                <span className="checkout-step-badge">1</span>
                <h2 className="checkout-section__title">Account &amp; Customer Details</h2>
              </div>

              {user ? (
                <div className="checkout-account-banner checkout-account-banner--verified">
                  <div className="checkout-banner-left">
                    <div className="checkout-banner-icon" aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    </div>
                    <div className="checkout-banner-text">
                      <strong>Logged in as {user.email}</strong>
                      <span>Your order confirmation &amp; live tracking will be linked to your account.</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="checkout-account-banner">
                  <div className="checkout-banner-left">
                    <div className="checkout-banner-icon" aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <polyline points="16 11 18 13 22 9" />
                      </svg>
                    </div>
                    <div className="checkout-banner-text">
                      <strong>Guest Checkout</strong>
                      <span>Provide details below or sign in for 1-click checkout.</span>
                    </div>
                  </div>
                  <Link to="/login?redirect=/checkout" className="checkout-google-btn">
                    <svg width="14" height="14" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                    </svg>
                    <span>Sign in with Google</span>
                  </Link>
                </div>
              )}

              <div className="checkout-form-grid">
                <div className="checkout-field">
                  <label className="checkout-label" htmlFor="checkout-email">
                    Email Address <span className="checkout-required">*</span>
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    className="input-modern"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="checkout-field">
                  <label className="checkout-label" htmlFor="checkout-name">
                    Full Name <span className="checkout-required">*</span>
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    className="input-modern"
                    placeholder="Rahul Sharma"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>

                <div className="checkout-field">
                  <label className="checkout-label" htmlFor="checkout-phone">
                    Phone Number <span className="checkout-required">*</span>
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    className="input-modern"
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>

                {!user && (
                  <div className="checkout-field">
                    <label className="checkout-label" htmlFor="checkout-password">
                      Account Password <span className="checkout-optional">(Optional)</span>
                    </label>
                    <input
                      id="checkout-password"
                      type="password"
                      className="input-modern"
                      placeholder="Min. 6 chars to save account"
                      value={guestPassword}
                      onChange={(e) => setGuestPassword(e.target.value)}
                    />
                    <span className="checkout-hint">Set a password to track all future orders with your email.</span>
                  </div>
                )}
              </div>
            </section>

            {/* Card 2: Shipping Address */}
            <section className="checkout-section">
              <div className="checkout-section__header">
                <span className="checkout-step-badge">2</span>
                <h2 className="checkout-section__title">Shipping Address</h2>
              </div>

              {user && savedAddresses.length > 0 && (
                <div className="checkout-saved-addresses">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => applySavedAddress(addr)}
                      className={`checkout-saved-addr-btn ${selectedAddressId === String(addr.id) ? 'active' : ''}`}
                    >
                      <strong>{addr.first_name} {addr.last_name}</strong>
                      <span>{addr.address_line1}, {addr.city} - {addr.postal_code}</span>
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
                    className="checkout-saved-addr-btn checkout-saved-addr-btn--new"
                  >
                    + Use New Address
                  </button>
                </div>
              )}

              <div className="checkout-form-grid">
                <div className="checkout-field checkout-field--full">
                  <label className="checkout-label" htmlFor="chk-addr1">
                    Address Line 1 <span className="checkout-required">*</span>
                  </label>
                  <input
                    id="chk-addr1"
                    type="text"
                    className="input-modern"
                    placeholder="House/Flat No., Building Name, Street"
                    value={addressLine1}
                    onChange={(e) => { setAddressLine1(e.target.value); setSelectedAddressId(''); }}
                    required
                  />
                </div>

                <div className="checkout-field checkout-field--full">
                  <label className="checkout-label" htmlFor="chk-addr2">
                    Address Line 2 <span className="checkout-optional">(Optional)</span>
                  </label>
                  <input
                    id="chk-addr2"
                    type="text"
                    className="input-modern"
                    placeholder="Landmark, Area, Colony"
                    value={addressLine2}
                    onChange={(e) => setAddressLine2(e.target.value)}
                  />
                </div>

                <div className="checkout-field">
                  <label className="checkout-label" htmlFor="chk-city">
                    City <span className="checkout-required">*</span>
                  </label>
                  <input
                    id="chk-city"
                    type="text"
                    className="input-modern"
                    placeholder="e.g. Surat"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    required
                  />
                </div>

                <div className="checkout-field">
                  <label className="checkout-label" htmlFor="chk-state">
                    State <span className="checkout-required">*</span>
                  </label>
                  <select
                    id="chk-state"
                    className="input-modern"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    required
                  >
                    {stateOptions.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>

                <div className="checkout-field">
                  <label className="checkout-label" htmlFor="chk-pincode">
                    PIN Code <span className="checkout-required">*</span>
                  </label>
                  <input
                    id="chk-pincode"
                    type="text"
                    maxLength={6}
                    className="input-modern"
                    placeholder="e.g. 395006"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ''))}
                    required
                  />
                </div>

                <div className="checkout-field">
                  <label className="checkout-label" htmlFor="chk-country">Country</label>
                  <input
                    id="chk-country"
                    type="text"
                    className="input-modern"
                    value={country}
                    readOnly
                  />
                </div>

                <div className="checkout-field checkout-field--full">
                  <label className="checkout-label" htmlFor="chk-notes">
                    Delivery Instructions / Order Notes <span className="checkout-optional">(Optional)</span>
                  </label>
                  <input
                    id="chk-notes"
                    type="text"
                    className="input-modern"
                    placeholder="e.g. Call before delivery, leave with security..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>

              {user && !selectedAddressId && (
                <label className="checkout-save-addr-check">
                  <input
                    type="checkbox"
                    checked={saveThisAddress}
                    onChange={(e) => setSaveThisAddress(e.target.checked)}
                  />
                  <span>Save this address to my account for faster checkout next time</span>
                </label>
              )}
            </section>

            {/* Card 3: Payment Method */}
            <section className="checkout-section">
              <div className="checkout-section__header">
                <span className="checkout-step-badge">3</span>
                <h2 className="checkout-section__title">Payment Method</h2>
              </div>

              <div className="payment-options">
                {enabledMethods.map((p) => {
                  const isSelected = paymentMethod === p.id;
                  const isCodAdvance = p.id === 'cod' && codAdvanceEnabled;
                  const showSplitBox = isSelected && p.id === 'cod' && codAdvancePayable > 0;
                  return (
                    <label key={p.id} className={`payment-card ${isSelected ? 'active' : ''}`}>
                      <div className="payment-card__row">
                        <input
                          type="radio"
                          name="payment"
                          value={p.id}
                          checked={isSelected}
                          onChange={() => setPaymentMethod(p.id)}
                          className="payment-card__radio"
                        />
                        <div className="payment-card__body">
                          <div className={`payment-card__head ${p.id !== 'cod' ? 'payment-card__head--split' : ''}`}>
                            <div>
                              <div className="payment-card__title-wrap">
                                <span className="payment-card__name">{p.name}</span>
                                {isCodAdvance && (
                                  <span className="cod-advance-badge">
                                    ₹{configuredAdvanceAmount} UPI Advance
                                  </span>
                                )}
                                {p.badge && (
                                  <span className="payment-method-pill">{p.badge}</span>
                                )}
                              </div>
                              <p className="payment-card__desc">
                                {isCodAdvance
                                  ? `Pay ₹${configuredAdvanceAmount} via UPI now to confirm your COD order & pay the remaining amount in cash on delivery.`
                                  : p.desc}
                              </p>
                            </div>
                            {p.id !== 'cod' && (
                              <div className="payment-card__icons" aria-hidden="true">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
                                  <path d="M12 18h.01" />
                                </svg>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <rect width="20" height="14" x="2" y="5" rx="2" />
                                  <line x1="2" x2="22" y1="10" y2="10" />
                                </svg>
                              </div>
                            )}
                          </div>

                          {showSplitBox && (
                            <div className="cod-split-notice animate-fade-down">
                              <div className="cod-split-notice__title">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M16 3h5v5" />
                                  <path d="M8 3H3v5" />
                                  <path d="M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3" />
                                  <path d="m15 9 6-6" />
                                </svg>
                                <span>Partial COD Split Payment Breakdown</span>
                              </div>
                              <div className="cod-split-notice__rows">
                                <div className="cod-split-notice__row">
                                  <span>Pay Now (via UPI QR / App):</span>
                                  <strong>{formatPrice(codAdvancePayable)}</strong>
                                </div>
                                <div className="cod-split-notice__row cod-split-notice__row--border">
                                  <span>Pay on Delivery (Cash):</span>
                                  <strong>{formatPrice(codRemainingAmount)}</strong>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </section>

            {error && <div className="checkout-error-alert checkout-error-alert--inline animate-fade-down">{error}</div>}

            {/* Primary CTA Button */}
            <div className="checkout-cta-wrap">
              <button
                type="submit"
                className="submit-order-btn"
                disabled={submitting}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span className="submit-order-btn__label">
                  {submitting ? (
                    'Processing Order...'
                  ) : codAdvancePayable > 0 ? (
                    <>
                      <span className="submit-order-btn__text-desktop">
                        PAY {formatPrice(codAdvancePayable)} VIA UPI &amp; CONFIRM COD ORDER
                      </span>
                      <span className="submit-order-btn__text-mobile">
                        <span>Pay {formatPrice(codAdvancePayable)} via UPI</span>
                        <span className="submit-order-btn__sub">Confirm COD Order</span>
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="submit-order-btn__text-desktop">
                        PAY {formatPrice(grandTotal)} ONLINE &amp; PLACE ORDER
                      </span>
                      <span className="submit-order-btn__text-mobile">
                        <span>Pay {formatPrice(grandTotal)} Online</span>
                        <span className="submit-order-btn__sub">Place Order Securely</span>
                      </span>
                    </>
                  )}
                </span>
              </button>
              <p className="checkout-cta-note">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
                </svg>
                <span>Safe &amp; encrypted payments powered by Razorpay / UPI</span>
              </p>
            </div>
          </div>

          {/* RIGHT COLUMN: Sticky Order Summary Card */}
          <aside className="checkout-summary-column">
            <div className="checkout-summary-card">
              <div className="summary-header">
                <h2 className="summary-title">
                  Order Summary <span>({totalItemCount} {totalItemCount === 1 ? 'Item' : 'Items'})</span>
                </h2>
                <span className="summary-ready-pill">Ready to Ship</span>
              </div>

              {/* Product Rows */}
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
                      <div className="summary-item__meta">
                        <span className="summary-item__price">{formatPrice(item.price * item.quantity)}</span>
                        <span className="summary-item__stock">In Stock</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Discount Code Input */}
              <div className="summary-coupon-section">
                <div className="coupon-box">
                  <input
                    type="text"
                    className="coupon-input"
                    placeholder="Discount code"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                  />
                  <button
                    type="button"
                    className="coupon-apply-btn"
                    onClick={(e) => handleApplyCoupon(e)}
                    disabled={applyingCoupon}
                  >
                    {applyingCoupon ? '...' : 'APPLY'}
                  </button>
                </div>

                {activeCoupons.length > 0 && !appliedCoupon && (
                  <div className="coupon-hints">
                    {activeCoupons.slice(0, 3).map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => handleApplyCoupon(null, c.code)}
                        className="coupon-chip"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
                          <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
                        </svg>
                        <span>
                          Use <strong>{c.code}</strong> ({c.type === 'percentage' ? `${c.value}% OFF` : `₹${c.value} OFF`})
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {appliedCoupon && (
                  <div className="applied-coupon-tag">
                    <span className="applied-coupon-tag__info">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <path d="m9 12 2 2 4-4" />
                      </svg>
                      <span>
                        <strong>{appliedCoupon.code}</strong> applied (-₹{appliedCoupon.discount})
                      </span>
                    </span>
                    <button
                      type="button"
                      className="applied-coupon-remove"
                      onClick={() => setAppliedCoupon(null)}
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              {/* Price Breakdown */}
              <div className="summary-lines">
                <div className="summary-line">
                  <span>Subtotal</span>
                  <span className="summary-line__value">{formatPrice(subtotal)}</span>
                </div>
                {appliedCoupon && (
                  <div className="summary-line discount">
                    <span>Discount ({appliedCoupon.code})</span>
                    <span>-{formatPrice(discountAmount)}</span>
                  </div>
                )}
                <div className="summary-line">
                  <span>Shipping</span>
                  {baseShipping === 0
                    ? <span className="summary-line__free">FREE</span>
                    : <span className="summary-line__value">{formatPrice(baseShipping)}</span>}
                </div>
                {codCharge > 0 && (
                  <div className="summary-line">
                    <span>COD Handling Fee</span>
                    <span className="summary-line__value">{formatPrice(codCharge)}</span>
                  </div>
                )}
                <div className="summary-line total-line">
                  <div className="summary-total-label">
                    <strong>Total</strong>
                    <span>(Incl. all taxes)</span>
                  </div>
                  <span className="summary-total-amount">{formatPrice(grandTotal)}</span>
                </div>
              </div>

              {/* Highlighted Partial COD Split Box */}
              {codAdvancePayable > 0 && (
                <div className="summary-cod-split">
                  <div className="summary-cod-split__row">
                    <span className="summary-cod-split__now">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />
                      </svg>
                      Pay Now (COD Advance via UPI)
                    </span>
                    <strong className="summary-cod-split__now">{formatPrice(codAdvancePayable)}</strong>
                  </div>
                  <div className="summary-cod-split__row">
                    <span className="summary-cod-split__balance-label">Balance Cash on Delivery</span>
                    <strong className="summary-cod-split__balance-val">{formatPrice(codRemainingAmount)}</strong>
                  </div>
                </div>
              )}

              {/* Trust Badges Row */}
              <div className="summary-trust-grid">
                <div className="summary-trust-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                    <path d="M3 3v5h5" />
                  </svg>
                  <span>Easy 7-Day Returns</span>
                </div>
                <div className="summary-trust-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
                    <path d="M15 18H9" />
                    <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
                    <circle cx="17" cy="18" r="2" />
                    <circle cx="7" cy="18" r="2" />
                  </svg>
                  <span>Fast Delivery India</span>
                </div>
                <div className="summary-trust-item">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526" />
                    <circle cx="12" cy="8" r="6" />
                  </svg>
                  <span>Authentic Quality</span>
                </div>
              </div>
            </div>
          </aside>
        </form>
      </div>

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
                  <button type="button" className="upi-copy-btn" onClick={handleCopyUpi}>
                    {copiedUpi ? 'Copied ✓' : 'Copy'}
                  </button>
                </div>
              )}

              {codUpiModal.upiUri && (
                <a href={codUpiModal.upiUri} className="upi-app-btn">
                  Open UPI App to Pay {formatPrice(codUpiModal.advanceAmount)}
                </a>
              )}
            </div>

            <form onSubmit={handleVerifyCodAdvance} className="upi-utr-form">
              <label className="checkout-label" htmlFor="cod-utr-input">
                Enter 12-Digit UPI Reference / UTR Number <span className="checkout-required">*</span>
              </label>
              <input
                id="cod-utr-input"
                type="text"
                className="input-modern"
                placeholder="e.g. 432819283746"
                value={utrInput}
                onChange={(e) => setUtrInput(e.target.value)}
                required
                autoFocus
              />
              <span className="checkout-hint">
                After paying {formatPrice(codUpiModal.advanceAmount)}, copy the 12-digit UTR / UPI Transaction ID from your UPI payment screen and enter it above.
              </span>

              {utrError && <div className="checkout-error-alert checkout-error-alert--inline">{utrError}</div>}

              <div className="upi-modal__actions">
                <button
                  type="submit"
                  className="submit-order-btn"
                  disabled={verifyingUtr}
                >
                  {verifyingUtr
                    ? 'Verifying & Confirming...'
                    : `VERIFY ${formatPrice(codUpiModal.advanceAmount)} PAYMENT & CONFIRM ORDER`}
                </button>
                <button
                  type="button"
                  className="upi-modal-cancel-btn"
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
