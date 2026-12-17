import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useWishlist } from '../../context/WishlistContext';
import { useToast } from '../../components/Toast/Toast';
import { api, formatPrice, formatDate, getImageUrl } from '../../utils/api';
import { printOrderInvoice } from '../../utils/invoice';
import ProductCard from '../../components/ProductCard/ProductCard';
import Skeleton from '../../components/Skeleton/Skeleton';
import './CustomerDashboard.css';

export default function CustomerDashboard() {
  const { user, logout, loading, refetchUser } = useAuth();
  const { siteName, siteSubtitle, getSetting } = useTheme();
  const { wishlist } = useWishlist();
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    if (!loading && !user) {
      navigate('/login?redirect=/account', { replace: true });
    }
  }, [user, loading, navigate]);

  const [activeTab, setActiveTab] = useState('orders'); // orders | wishlist | addresses | profile | password
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Wishlist products
  const [wishlistProducts, setWishlistProducts] = useState([]);
  const [loadingWishlist, setLoadingWishlist] = useState(false);

  // Addresses state
  const [addresses, setAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [addrForm, setAddrForm] = useState({
    first_name: '', last_name: '', phone: '', address_line1: '', address_line2: '',
    city: '', state: '', postal_code: '', is_default: false,
  });
  const [savingAddr, setSavingAddr] = useState(false);

  // Profile form state
  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [updatingProfile, setUpdatingProfile] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      setFirstName(user.first_name || '');
      setLastName(user.last_name || '');
      setPhone(user.phone || '');
      setAddrForm((prev) => ({
        ...prev,
        first_name: prev.first_name || user.first_name || '',
        last_name: prev.last_name || user.last_name || '',
        phone: prev.phone || user.phone || '',
      }));
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    loadOrders();
    loadAddresses(true);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    if (activeTab === 'orders') loadOrders();
    if (activeTab === 'addresses') loadAddresses();
  }, [activeTab, user]);

  useEffect(() => {
    if (!user || activeTab !== 'wishlist') return;
    loadWishlist();
  }, [activeTab, user, wishlist]);

  async function loadOrders() {
    setLoadingOrders(true);
    try {
      const data = await api.get('/orders/my-orders');
      setOrders(data.orders || []);
    } catch (err) {
      console.error('Failed to load orders:', err);
    } finally {
      setLoadingOrders(false);
    }
  }

  async function loadOrderDetail(orderNumber) {
    try {
      const data = await api.get(`/orders/${orderNumber}`);
      setSelectedOrder(data.order);
    } catch {
      toast.error('Failed to load order details');
    }
  }

  async function loadAddresses(silent = false) {
    if (!silent) setLoadingAddresses(true);
    try {
      const res = await api.get('/addresses');
      setAddresses(res.addresses || []);
    } catch {
      if (!silent) toast.error('Failed to load addresses');
    } finally {
      if (!silent) setLoadingAddresses(false);
    }
  }

  async function loadWishlist() {
    if (!wishlist || wishlist.length === 0) {
      setWishlistProducts([]);
      return;
    }
    setLoadingWishlist(true);
    try {
      const res = await api.get(`/products?slugs=${encodeURIComponent(wishlist.join(','))}&limit=50`);
      setWishlistProducts(res.products || []);
    } catch {
      toast.error('Failed to load wishlist');
    } finally {
      setLoadingWishlist(false);
    }
  }

  const handleCancelOrder = async (orderNumber) => {
    const reason = window.prompt('Optional: Please enter a reason for cancellation:', 'Changed my mind');
    if (reason === null) return;
    setActionLoading(true);
    try {
      await api.post(`/orders/${orderNumber}/cancel`, { reason });
      toast.success('Order cancelled successfully');
      await loadOrderDetail(orderNumber);
      loadOrders();
    } catch (err) {
      toast.error(err.message || 'Cannot cancel order');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReturnRequest = async (orderNumber) => {
    const typeChoice = window.prompt('Type "exchange" for Size Exchange or "return" for Refund:', 'exchange');
    if (!typeChoice) return;
    const reason = window.prompt('Please describe reason (and new size if exchanging):', 'Size does not fit');
    if (!reason) return;
    setActionLoading(true);
    try {
      const res = await api.post(`/orders/${orderNumber}/return-request`, {
        type: typeChoice.toLowerCase().includes('return') ? 'return' : 'exchange',
        reason,
      });
      toast.success(res.message || 'Return/exchange request submitted');
      await loadOrderDetail(orderNumber);
      loadOrders();
    } catch (err) {
      toast.error(err.message || 'Failed to submit request');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    setSavingAddr(true);
    try {
      await api.post('/addresses', addrForm);
      toast.success('Address saved!');
      setAddrForm({
        first_name: user?.first_name || '', last_name: user?.last_name || '', phone: user?.phone || '',
        address_line1: '', address_line2: '', city: '', state: '', postal_code: '', is_default: false,
      });
      loadAddresses();
    } catch (err) {
      toast.error(err.message || 'Failed to save address');
    } finally {
      setSavingAddr(false);
    }
  };

  const handleDeleteAddress = async (id) => {
    if (!window.confirm('Delete this saved address?')) return;
    try {
      await api.delete(`/addresses/${id}`);
      toast.success('Address removed');
      loadAddresses();
    } catch {
      toast.error('Failed to delete address');
    }
  };

  const handleSetDefaultAddress = async (id) => {
    try {
      await api.put(`/addresses/${id}`, { is_default: true });
      toast.success('Default address updated');
      loadAddresses();
    } catch {
      toast.error('Failed to update default address');
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setUpdatingProfile(true);
    try {
      await api.put('/auth/update-profile', { first_name: firstName, last_name: lastName, phone });
      await refetchUser();
      toast.success('Profile updated successfully');
    } catch (err) {
      toast.error(err.message || 'Update failed');
    } finally {
      setUpdatingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      toast.error('New passwords do not match');
      return;
    }
    setChangingPassword(true);
    try {
      await api.put('/auth/change-password', { current_password: currentPassword, new_password: newPassword });
      toast.success('Password changed successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      toast.error(err.message || 'Failed to change password');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.info('Logged out');
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="dashboard-page container page-padding">
        <Skeleton variant="page" />
      </div>
    );
  }

  if (!user) return null;

  const displayName = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.email?.split('@')[0] || 'Customer';
  const initials = (
    (user?.first_name?.[0] || '') + (user?.last_name?.[0] || '') ||
    (user?.email?.[0] || 'K')
  ).toUpperCase();

  const selectTab = (tab) => {
    setActiveTab(tab);
    if (tab === 'orders') setSelectedOrder(null);
  };

  return (
    <div className="dashboard-page container">
      {/* Desktop Header */}
      <div className="dashboard-header">
        <h1 className="text-h1">My Account</h1>
        <p className="dashboard-welcome">
          Welcome back, {user?.first_name || user?.email}!
        </p>
      </div>

      {/* Mobile Profile Hero Card */}
      <section className="mobile-account-hero" aria-label="Account summary">
        <div className="mobile-account-hero__top">
          <div className="mobile-account-hero__identity">
            <div className="mobile-account-avatar" aria-hidden="true">
              {initials}
              <span className="mobile-account-avatar__dot" />
            </div>
            <div className="mobile-account-hero__text">
              <span className="mobile-account-badge">KavyStore Member</span>
              <h1 className="mobile-account-name">{displayName}</h1>
              <p className="mobile-account-email">{user?.email}</p>
            </div>
          </div>

          <button
            type="button"
            className="mobile-account-edit-btn"
            onClick={() => selectTab('profile')}
            aria-label="Edit profile"
            title="Edit profile"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
          </button>
        </div>

        <div className="mobile-account-stats">
          <button
            type="button"
            className={`mobile-stat-card ${activeTab === 'orders' ? 'is-active' : ''}`}
            onClick={() => selectTab('orders')}
          >
            <span className="mobile-stat-card__value">{orders.length}</span>
            <span className="mobile-stat-card__label">Orders</span>
          </button>
          <button
            type="button"
            className={`mobile-stat-card ${activeTab === 'wishlist' ? 'is-active' : ''}`}
            onClick={() => selectTab('wishlist')}
          >
            <span className="mobile-stat-card__value">{wishlist.length}</span>
            <span className="mobile-stat-card__label">Wishlist</span>
          </button>
          <button
            type="button"
            className={`mobile-stat-card ${activeTab === 'addresses' ? 'is-active' : ''}`}
            onClick={() => selectTab('addresses')}
          >
            <span className="mobile-stat-card__value">{addresses.length}</span>
            <span className="mobile-stat-card__label">Addresses</span>
          </button>
        </div>
      </section>

      <div className="dashboard-layout">
        <aside className="dashboard-nav" aria-label="Account sections">
          <button
            className={`dashboard-nav__btn ${activeTab === 'orders' ? 'active' : ''}`}
            onClick={() => selectTab('orders')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
              <line x1="3" y1="6" x2="21" y2="6" />
            </svg>
            <span>My Orders</span>
          </button>

          <button
            className={`dashboard-nav__btn ${activeTab === 'wishlist' ? 'active' : ''}`}
            onClick={() => selectTab('wishlist')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            <span>Wishlist ({wishlist.length})</span>
          </button>

          <button
            className={`dashboard-nav__btn ${activeTab === 'addresses' ? 'active' : ''}`}
            onClick={() => selectTab('addresses')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span>Addresses</span>
          </button>

          <button
            className={`dashboard-nav__btn ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => selectTab('profile')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span>Profile</span>
          </button>

          <button
            className={`dashboard-nav__btn ${activeTab === 'password' ? 'active' : ''}`}
            onClick={() => selectTab('password')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0110 0v4" />
            </svg>
            <span>Security</span>
          </button>

          <button className="dashboard-nav__btn dashboard-nav__btn--logout" onClick={handleLogout}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Logout</span>
          </button>
        </aside>

        <main className="dashboard-content">
          {/* TAB 1: ORDERS */}
          {activeTab === 'orders' && (
            <div className="animate-fade-in">
              {selectedOrder ? (
                <div className="order-detail-view">
                  <button
                    className="btn btn--ghost btn--sm dashboard-back-btn"
                    onClick={() => setSelectedOrder(null)}
                  >
                    ← Back to Order History
                  </button>

                  <div className="order-detail-header">
                    <h2>Order #{selectedOrder.order_number || selectedOrder.orderNumber || selectedOrder.id}</h2>
                    <span className={`badge badge--status badge--${selectedOrder.status || 'pending'}`}>
                      {String(selectedOrder.status || 'pending').replace(/_/g, ' ').toUpperCase()}
                    </span>
                  </div>
                  <p className="order-date">Placed on {formatDate(selectedOrder.created_at)}</p>

                  {/* Action Buttons */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', margin: '14px 0' }}>
                    <button
                      type="button"
                      className="btn btn--outline btn--sm"
                      onClick={() => {
                        const ok = printOrderInvoice(selectedOrder, {
                          siteName,
                          siteSubtitle,
                          storeAddress: getSetting('general', 'address', 'Surat, India'),
                          gstNumber: getSetting('general', 'gst_number', ''),
                          supportEmail: getSetting('general', 'contact_email', 'kavy6565@gmail.com'),
                        });
                        if (!ok) toast.error('Allow popups to print invoice');
                      }}
                    >
                      📄 Download Invoice
                    </button>

                    {['pending', 'confirmed'].includes(selectedOrder.status) && (
                      <button
                        type="button"
                        className="btn btn--outline btn--sm"
                        style={{ color: '#dc2626', borderColor: '#fecaca' }}
                        disabled={actionLoading}
                        onClick={() => handleCancelOrder(selectedOrder.order_number)}
                      >
                        ✕ Cancel Order
                      </button>
                    )}

                    {selectedOrder.status === 'delivered' && (
                      <button
                        type="button"
                        className="btn btn--outline btn--sm"
                        disabled={actionLoading}
                        onClick={() => handleReturnRequest(selectedOrder.order_number)}
                      >
                        🔄 Request 7-Day Return / Exchange
                      </button>
                    )}
                  </div>

                  {selectedOrder.courier_tracking && (
                    <div style={{ padding: '10px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', marginBottom: '16px', fontSize: '13.5px' }}>
                      🚚 Courier Tracking / AWB #: <strong>{selectedOrder.courier_tracking}</strong>
                    </div>
                  )}

                  <div className="order-timeline">
                    <h3 className="timeline-title">Order Status Timeline</h3>
                    <div className="timeline-steps">
                      {selectedOrder.timeline?.map((step, idx) => (
                        <div
                          key={step.status || idx}
                          className={`timeline-step ${step.completed ? 'completed' : ''} ${step.current ? 'current' : ''}`}
                        >
                          <div className="timeline-dot" />
                          {idx < selectedOrder.timeline.length - 1 && (
                            <div className={`timeline-line ${step.completed ? 'completed' : ''}`} />
                          )}
                          <span className="timeline-label">{step.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="order-items-summary">
                    <h3>Items in Order</h3>
                    <div className="order-items-list">
                      {selectedOrder.items?.map((item, idx) => (
                        <div key={item.id || idx} className="order-item-row">
                          <img src={getImageUrl(item.image || '/storage/products/tee-crew-front.jpg')} alt={item.title || 'Product'} className="order-item-img" />
                          <div className="order-item-info">
                            <span className="order-item-title">{item.title}</span>
                            {item.variant_info && (
                              <span className="order-item-variant">{item.variant_info}</span>
                            )}
                            <span className="order-item-qty">Qty: {item.quantity || 1} × {formatPrice(item.price || 0)}</span>
                          </div>
                          <span className="order-item-total">{formatPrice(item.total || 0)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="order-meta-grid">
                    <div>
                      <h4>Shipping Address</h4>
                      <p>{selectedOrder.shipping_name || 'Customer'}</p>
                      <p>{selectedOrder.shipping_address || 'Address on file'}</p>
                      <p>{[selectedOrder.shipping_city, selectedOrder.shipping_state, selectedOrder.shipping_postal_code].filter(Boolean).join(', ')}</p>
                      <p>Phone: {selectedOrder.shipping_phone || '—'}</p>
                    </div>

                    <div>
                      <h4>Payment &amp; Summary</h4>
                      <p>Method: <strong>{String(selectedOrder.payment_method || selectedOrder.paymentMethod || 'COD').toUpperCase()}</strong></p>
                      <p>Status: <strong>{String(selectedOrder.payment_status || 'PENDING').toUpperCase()}</strong></p>
                      <div className="divider" />
                      <p>Subtotal: {formatPrice(selectedOrder.subtotal || 0)}</p>
                      <p>Shipping: {Number(selectedOrder.shipping_cost || 0) === 0 ? 'FREE' : formatPrice(selectedOrder.shipping_cost)}</p>
                      {Number(selectedOrder.discount || 0) > 0 && <p>Discount: -{formatPrice(selectedOrder.discount)}</p>}
                      <p className="order-total-highlight">Total: {formatPrice(selectedOrder.total || 0)}</p>
                      {selectedOrder.cod_advance && (
                        <>
                          <p style={{ color: '#166534' }}>
                            COD Advance Paid (UPI{selectedOrder.cod_advance.utr ? ` • ${selectedOrder.cod_advance.utr}` : ''}): -{formatPrice(selectedOrder.cod_advance.advance_paid)}
                          </p>
                          <p style={{ fontWeight: 700 }}>
                            Cash on Delivery Due: {formatPrice(selectedOrder.cod_advance.cod_balance)}
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="orders-list-view">
                  <div className="dashboard-section-head">
                    <h2>Order History</h2>
                    <Link to="/track-order" className="dashboard-section-link">
                      Track Order
                    </Link>
                  </div>
                  {loadingOrders ? (
                    <Skeleton variant="page" />
                  ) : orders.length === 0 ? (
                    <div className="dashboard-empty dashboard-empty--card">
                      <div className="dashboard-empty__icon" aria-hidden="true">
                        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
                          <line x1="3" y1="6" x2="21" y2="6" />
                          <path d="M16 10a4 4 0 01-8 0" />
                        </svg>
                      </div>
                      <h3 className="dashboard-empty__title">No orders placed yet</h3>
                      <p className="dashboard-empty__text">
                        Explore our latest drops and seasonal collections. Your orders and live tracking will appear here.
                      </p>
                      <button className="btn btn--primary dashboard-empty__cta" onClick={() => navigate('/shop')}>
                        Start Shopping
                      </button>
                    </div>
                  ) : (
                    <div className="orders-table">
                      {orders.map((ord) => {
                        const ordNum = ord.order_number || ord.orderNumber || ord.id || 'N/A';
                        const statusStr = String(ord.status || 'pending');
                        return (
                          <div key={ord.id || ordNum} className="order-card" onClick={() => loadOrderDetail(ordNum)}>
                            <img src={getImageUrl(ord.first_item_image || '/storage/products/tee-crew-front.jpg')} alt="Order item" className="order-card__img" />
                            <div className="order-card__info">
                              <span className="order-card__number">#{ordNum}</span>
                              <span className="order-card__date">{formatDate(ord.created_at)}</span>
                              <span className="order-card__items-count">{ord.item_count} {ord.item_count === 1 ? 'item' : 'items'}</span>
                            </div>
                            <div className="order-card__status">
                              <span className={`badge badge--status badge--${statusStr}`}>
                                {statusStr.replace(/_/g, ' ').toUpperCase()}
                              </span>
                              <span className="order-card__total">{formatPrice(ord.total || 0)}</span>
                            </div>
                            <span className="order-card__chevron" aria-hidden="true">›</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: WISHLIST */}
          {activeTab === 'wishlist' && (
            <div className="animate-fade-in">
              <div className="dashboard-section-head">
                <h2>Saved Wishlist ({wishlistProducts.length})</h2>
                <Link to="/wishlist" className="btn btn--outline btn--sm">Open Full Page</Link>
              </div>
              {loadingWishlist ? (
                <Skeleton variant="product-grid" count={4} />
              ) : wishlistProducts.length === 0 ? (
                <div className="dashboard-empty dashboard-empty--card">
                  <div className="dashboard-empty__icon" aria-hidden="true">
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                    </svg>
                  </div>
                  <h3 className="dashboard-empty__title">Your wishlist is empty</h3>
                  <p className="dashboard-empty__text">
                    Tap the heart icon on any piece you love to save it here for later.
                  </p>
                  <Link to="/shop" className="btn btn--primary dashboard-empty__cta">Explore Products</Link>
                </div>
              ) : (
                <div className="product-grid">
                  {wishlistProducts.map((p, idx) => (
                    <ProductCard key={p.id} product={p} index={idx} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SAVED ADDRESSES */}
          {activeTab === 'addresses' && (
            <div className="animate-fade-in dashboard-tab-panel dashboard-tab-panel--wide">
              <div className="dashboard-section-head">
                <h2>Saved Addresses</h2>
              </div>
              {loadingAddresses ? (
                <Skeleton variant="page" />
              ) : addresses.length === 0 ? (
                <div className="dashboard-address-empty">
                  No saved addresses yet. Add your delivery address below for faster checkout.
                </div>
              ) : (
                <div className="dashboard-address-grid">
                  {addresses.map((addr) => (
                    <div key={addr.id} className={`dashboard-address-card ${addr.is_default ? 'is-default' : ''}`}>
                      <div className="dashboard-address-card__head">
                        <strong>{addr.first_name} {addr.last_name}</strong>
                        {addr.is_default && <span className="dashboard-default-pill">Default</span>}
                      </div>
                      <p className="dashboard-address-card__body">
                        {addr.address_line1}{addr.address_line2 ? `, ${addr.address_line2}` : ''}<br />
                        {addr.city}, {addr.state} — {addr.postal_code}<br />
                        Phone: {addr.phone || '—'}
                      </p>
                      <div className="dashboard-address-card__actions">
                        {!addr.is_default && (
                          <button type="button" className="btn btn--outline btn--sm" onClick={() => handleSetDefaultAddress(addr.id)}>
                            Set Default
                          </button>
                        )}
                        <button type="button" className="btn btn--ghost btn--sm dashboard-delete-btn" onClick={() => handleDeleteAddress(addr.id)}>
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="dashboard-card-box">
                <h3 className="dashboard-card-box__title">Add New Address</h3>
                <form onSubmit={handleAddAddress} className="auth-form">
                  <div className="dashboard-form-row-2">
                    <div className="input-group">
                      <label className="input-label">First Name *</label>
                      <input type="text" className="input" value={addrForm.first_name} onChange={(e) => setAddrForm({ ...addrForm, first_name: e.target.value })} required />
                    </div>
                    <div className="input-group">
                      <label className="input-label">Last Name</label>
                      <input type="text" className="input" value={addrForm.last_name} onChange={(e) => setAddrForm({ ...addrForm, last_name: e.target.value })} />
                    </div>
                  </div>
                  <div className="input-group">
                    <label className="input-label">Phone *</label>
                    <input type="tel" className="input" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} required />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Address Line 1 *</label>
                    <input type="text" className="input" value={addrForm.address_line1} onChange={(e) => setAddrForm({ ...addrForm, address_line1: e.target.value })} required />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Address Line 2</label>
                    <input type="text" className="input" value={addrForm.address_line2} onChange={(e) => setAddrForm({ ...addrForm, address_line2: e.target.value })} />
                  </div>
                  <div className="dashboard-form-row-3">
                    <div className="input-group">
                      <label className="input-label">City *</label>
                      <input type="text" className="input" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} required />
                    </div>
                    <div className="input-group">
                      <label className="input-label">State *</label>
                      <input type="text" className="input" value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} required />
                    </div>
                    <div className="input-group">
                      <label className="input-label">PIN Code *</label>
                      <input type="text" maxLength={6} className="input" value={addrForm.postal_code} onChange={(e) => setAddrForm({ ...addrForm, postal_code: e.target.value.replace(/\D/g, '') })} required />
                    </div>
                  </div>
                  <label className="dashboard-checkbox-row">
                    <input type="checkbox" checked={addrForm.is_default} onChange={(e) => setAddrForm({ ...addrForm, is_default: e.target.checked })} />
                    <span>Set as default shipping address</span>
                  </label>
                  <button type="submit" className="btn btn--primary dashboard-submit-btn" disabled={savingAddr}>
                    {savingAddr ? 'Saving...' : 'Save Address'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 4: PROFILE */}
          {activeTab === 'profile' && (
            <div className="animate-fade-in dashboard-tab-panel">
              <div className="dashboard-card-box">
                <h2 className="dashboard-card-box__heading">Edit Profile</h2>
                <form onSubmit={handleUpdateProfile} className="auth-form">
                  <div className="input-group">
                    <label className="input-label">Email Address</label>
                    <input type="email" className="input" value={user?.email || ''} disabled />
                    <span className="input-hint">Email cannot be changed</span>
                  </div>
                  <div className="dashboard-form-row-2">
                    <div className="input-group">
                      <label className="input-label">First Name</label>
                      <input type="text" className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                    </div>
                    <div className="input-group">
                      <label className="input-label">Last Name</label>
                      <input type="text" className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} />
                    </div>
                  </div>
                  <div className="input-group">
                    <label className="input-label">Phone Number</label>
                    <input type="tel" className="input" placeholder="+91 98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                  <button type="submit" className="btn btn--primary dashboard-submit-btn" disabled={updatingProfile}>
                    {updatingProfile ? 'Saving...' : 'Save Changes'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 5: PASSWORD */}
          {activeTab === 'password' && (
            <div className="animate-fade-in dashboard-tab-panel">
              <div className="dashboard-card-box">
                <h2 className="dashboard-card-box__heading">Change Password</h2>
                <form onSubmit={handleChangePassword} className="auth-form">
                  <div className="input-group">
                    <label className="input-label">Current Password</label>
                    <input type="password" className="input" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
                  </div>
                  <div className="input-group">
                    <label className="input-label">New Password</label>
                    <input type="password" className="input" placeholder="At least 6 characters" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Confirm New Password</label>
                    <input type="password" className="input" placeholder="Re-enter new password" value={confirmNewPassword} onChange={(e) => setConfirmNewPassword(e.target.value)} required />
                  </div>
                  <button type="submit" className="btn btn--primary dashboard-submit-btn" disabled={changingPassword}>
                    {changingPassword ? 'Updating Password...' : 'Update Password'}
                  </button>
                </form>
                <p className="dashboard-security-note">
                  Signed up via OTP or Guest Checkout without a password? Use{' '}
                  <Link to="/forgot-password" className="dashboard-security-link">
                    Reset Password via Email
                  </Link>.
                </p>
              </div>
            </div>
          )}

          {/* Mobile Footer Actions */}
          <div className="mobile-account-footer">
            <button type="button" className="mobile-logout-btn" onClick={handleLogout}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>Log Out of Account</span>
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
