import { useState, useEffect, useMemo } from 'react';
import { api, formatPrice, formatDate, getImageUrl } from '../../utils/api';
import { printOrderInvoice } from '../../utils/invoice';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../components/Toast/Toast';
import Skeleton from '../../components/Skeleton/Skeleton';
import './AdminOrders.css';

const STATUSES = [
  'all',
  'pending',
  'confirmed',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'returned',
  'refunded',
];

const EDITABLE_STATUSES = [
  'pending',
  'confirmed',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'returned',
  'refunded',
];

const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all');

  // Detail & Edit Modal State
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form Fields for Editing Order
  const [editStatus, setEditStatus] = useState('');
  const [editPaymentStatus, setEditPaymentStatus] = useState('');
  const [editTracking, setEditTracking] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editState, setEditState] = useState('');
  const [editPostalCode, setEditPostalCode] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const toast = useToast();
  const { siteName, siteSubtitle, getSetting } = useTheme();

  useEffect(() => {
    loadOrders();
  }, []);

  async function loadOrders() {
    setLoading(true);
    try {
      const res = await api.get('/admin/orders');
      setOrders(Array.isArray(res?.orders) ? res.orders : []);
    } catch (err) {
      console.error('Failed to load orders:', err);
      toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  }

  const filteredOrders = useMemo(() => {
    return orders.filter((ord) => {
      const status = String(ord.status || 'pending').toLowerCase();
      if (selectedFilter !== 'all' && status !== selectedFilter) {
        return false;
      }

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();

      const orderNumber = String(ord.order_number || ord.orderNumber || ord.id || '').toLowerCase();
      const name = String(ord.shipping_name || ord.customer?.name || '').toLowerCase();
      const phone = String(ord.shipping_phone || ord.customer?.phone || '').toLowerCase();
      const email = String(ord.shipping_email || ord.customer?.email || '').toLowerCase();

      return (
        orderNumber.includes(q) ||
        name.includes(q) ||
        phone.includes(q) ||
        email.includes(q)
      );
    });
  }, [orders, selectedFilter, searchQuery]);

  const handleOpenOrderDetail = async (orderId) => {
    setLoadingDetail(true);
    try {
      const res = await api.get(`/admin/orders/${orderId}`);
      const ord = res?.order || orders.find((o) => o.id === orderId || o.order_number === orderId);
      if (!ord) throw new Error('Order not found');

      setSelectedOrder(ord);

      // Populate form state with fallbacks
      setEditStatus(ord.status || 'pending');
      setEditPaymentStatus(ord.payment_status || (ord.payment_method === 'cod' ? 'pending' : 'paid'));
      setEditTracking(ord.courier_tracking || '');
      setEditName(ord.shipping_name || ord.customer?.name || '');
      setEditEmail(ord.shipping_email || ord.customer?.email || '');
      setEditPhone(ord.shipping_phone || ord.customer?.phone || '');
      setEditAddress(
        ord.shipping_address ||
        (ord.shippingAddress ? [ord.shippingAddress.address_line1, ord.shippingAddress.address_line2].filter(Boolean).join(', ') : '')
      );
      setEditCity(ord.shipping_city || ord.shippingAddress?.city || '');
      setEditState(ord.shipping_state || ord.shippingAddress?.state || '');
      setEditPostalCode(ord.shipping_postal_code || ord.shippingAddress?.postal_code || '');
      setEditNotes(ord.notes || '');
    } catch (err) {
      console.error('Failed to load order details:', err);
      toast.error('Failed to load order details');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSaveChanges = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;

    setSaving(true);
    try {
      await api.put(`/admin/orders/${selectedOrder.id || selectedOrder.order_number}`, {
        status: editStatus,
        payment_status: editPaymentStatus,
        courier_tracking: editTracking,
        shipping_name: editName,
        shipping_email: editEmail,
        shipping_phone: editPhone,
        shipping_address: editAddress,
        shipping_city: editCity,
        shipping_state: editState,
        shipping_postal_code: editPostalCode,
        notes: editNotes,
      });

      toast.success('Order details updated successfully!');
      setSelectedOrder(null);
      loadOrders();
    } catch (err) {
      console.error('Failed to update order:', err);
      toast.error('Failed to update order');
    } finally {
      setSaving(false);
    }
  };

  // Ultra-Detailed Printable Invoice Generator
  const handlePrintUltraInvoice = (ord) => {
    const ok = printOrderInvoice(ord, {
      siteName,
      siteSubtitle,
      storeAddress: getSetting('general', 'address', 'Surat, India'),
      gstNumber: getSetting('general', 'gst_number', ''),
      supportEmail: getSetting('general', 'contact_email', 'kavy6565@gmail.com'),
    });
    if (!ok) {
      toast.error('Please allow popups to print invoices');
    }
  };

  return (
    <div className="admin-orders animate-fade-in">
      <div className="admin-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 'var(--space-md)' }}>
        <div>
          <h1 className="text-h1">Order Management</h1>
          <p className="text-secondary">
            Manage customer orders, track fulfillment status, update shipping details, and generate tax invoices.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--outline btn--sm"
          onClick={loadOrders}
          disabled={loading}
        >
          {loading ? 'Refreshing...' : '🔄 Refresh Orders'}
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="admin-orders__toolbar">
        <div className="admin-orders__search-wrap">
          <svg className="admin-orders__search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            className="admin-orders__search-input"
            placeholder="Search by Order #, Customer, Phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="admin-orders__filters">
          {STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              className={`admin-filter-pill ${selectedFilter === st ? 'admin-filter-pill--active' : ''}`}
              onClick={() => setSelectedFilter(st)}
            >
              {st.replace(/_/g, ' ').toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Skeleton variant="page" />
      ) : filteredOrders.length === 0 ? (
        <div className="admin-card admin-orders__empty">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ margin: '0 auto', opacity: 0.4 }}>
            <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          <h3 style={{ marginTop: 'var(--space-sm)' }}>No orders found</h3>
          <p>
            {searchQuery || selectedFilter !== 'all'
              ? 'Try changing your search term or status filter.'
              : 'New orders will appear here as customers place them.'}
          </p>
        </div>
      ) : (
        <div className="admin-card" style={{ overflowX: 'auto' }}>
          <table className="admin-table admin-table--interactive">
            <thead>
              <tr>
                <th>Order #</th>
                <th>Customer</th>
                <th>Date</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Tracking</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((ord) => {
                const orderNum = ord.order_number || ord.orderNumber || ord.id || 'N/A';
                const customerName = ord.shipping_name || ord.customer?.name || 'Customer';
                const customerPhone = ord.shipping_phone || ord.customer?.phone || '—';
                const paymentMethod = String(ord.payment_method || ord.paymentMethod || 'cod').toUpperCase();
                const statusStr = String(ord.status || 'pending');

                return (
                  <tr
                    key={ord.id || orderNum}
                    onClick={() => handleOpenOrderDetail(ord.id || orderNum)}
                    title="Click to view & edit order details"
                  >
                    <td><strong>#{orderNum}</strong></td>
                    <td>
                      <div>
                        <span>{customerName}</span>
                        <br />
                        <small className="text-secondary">{customerPhone}</small>
                      </div>
                    </td>
                    <td>{formatDate(ord.created_at)}</td>
                    <td><strong>{formatPrice(ord.total || 0)}</strong></td>
                    <td>
                      <span className="badge badge--new">
                        {ord.cod_advance ? `COD (₹${ord.cod_advance.advance_paid} ADV)` : paymentMethod}
                      </span>
                      {ord.cod_advance?.utr && (
                        <div>
                          <small className="text-secondary" style={{ fontSize: '11px' }}>
                            UTR: {ord.cod_advance.utr}
                          </small>
                        </div>
                      )}
                    </td>
                    <td>
                      <code>{ord.courier_tracking || 'No Tracking'}</code>
                    </td>
                    <td>
                      <span className={`badge badge--status badge--${statusStr}`}>
                        {statusStr.replace(/_/g, ' ').toUpperCase()}
                      </span>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          className="btn btn--outline btn--sm"
                          onClick={() => handleOpenOrderDetail(ord.id || orderNum)}
                        >
                          View / Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          title="Print Invoice"
                          onClick={() => handlePrintUltraInvoice(ord)}
                        >
                          📄
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ULTRA-DETAILED VIEW & EDIT ORDER MODAL */}
      {selectedOrder && (
        <div className="modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="modal-content modal-content--lg animate-scale-in" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Order #{selectedOrder.order_number || selectedOrder.orderNumber || selectedOrder.id} Details</h2>
                <span className="text-secondary" style={{ fontSize: 'var(--text-xs)' }}>
                  Placed on {formatDate(selectedOrder.created_at)}
                </span>
              </div>

              <div style={{ display: 'flex', gap: 'var(--space-xs)' }}>
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={() => handlePrintUltraInvoice(selectedOrder)}
                >
                  📄 Download Tax Invoice
                </button>
                <button
                  type="button"
                  className="admin-modal-close"
                  onClick={() => setSelectedOrder(null)}
                >
                  ✕
                </button>
              </div>
            </div>

            {loadingDetail ? (
              <Skeleton variant="page" />
            ) : (
              <form onSubmit={handleSaveChanges} className="order-edit-form">
                {/* 1. Status & Tracking Bar */}
                <div className="admin-form-card">
                  <h3>Order & Payment Status</h3>
                  <div className="admin-form-grid-3">
                    <div className="input-group">
                      <label className="input-label">Order Timeline Status</label>
                      <select
                        className="input"
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value)}
                      >
                        {EDITABLE_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st.replace(/_/g, ' ').toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="input-group">
                      <label className="input-label">Payment Status</label>
                      <select
                        className="input"
                        value={editPaymentStatus}
                        onChange={(e) => setEditPaymentStatus(e.target.value)}
                      >
                        {PAYMENT_STATUSES.map((pst) => (
                          <option key={pst} value={pst}>
                            {pst.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="input-group">
                      <label className="input-label">Courier Tracking / AWB #</label>
                      <input
                        type="text"
                        className="input"
                        placeholder="e.g. AWB987654321"
                        value={editTracking}
                        onChange={(e) => setEditTracking(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Customer Contact & Address Info (Editable) */}
                <div className="admin-form-card">
                  <h3>Customer & Shipping Information</h3>
                  <div className="admin-form-grid-2">
                    <div className="input-group">
                      <label className="input-label">Customer Name</label>
                      <input
                        type="text"
                        className="input"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        required
                      />
                    </div>

                    <div className="input-group">
                      <label className="input-label">Customer Email</label>
                      <input
                        type="email"
                        className="input"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                      />
                    </div>

                    <div className="input-group">
                      <label className="input-label">Customer Phone</label>
                      <input
                        type="tel"
                        className="input"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                      />
                    </div>

                    <div className="input-group">
                      <label className="input-label">PIN Code</label>
                      <input
                        type="text"
                        className="input"
                        value={editPostalCode}
                        onChange={(e) => setEditPostalCode(e.target.value)}
                      />
                    </div>

                    <div className="input-group full-width">
                      <label className="input-label">Shipping Address Line</label>
                      <input
                        type="text"
                        className="input"
                        value={editAddress}
                        onChange={(e) => setEditAddress(e.target.value)}
                      />
                    </div>

                    <div className="input-group">
                      <label className="input-label">City</label>
                      <input
                        type="text"
                        className="input"
                        value={editCity}
                        onChange={(e) => setEditCity(e.target.value)}
                      />
                    </div>

                    <div className="input-group">
                      <label className="input-label">State</label>
                      <input
                        type="text"
                        className="input"
                        value={editState}
                        onChange={(e) => setEditState(e.target.value)}
                      />
                    </div>

                    <div className="input-group full-width">
                      <label className="input-label">Order Notes / Return &amp; Delivery Log</label>
                      <textarea
                        className="input"
                        rows="2"
                        style={{ height: 'auto', padding: '10px 12px' }}
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Ordered Products Table */}
                <div className="admin-form-card">
                  <h3>Purchased Products ({selectedOrder.items?.length || 0} items)</h3>
                  <div className="admin-order-items-list">
                    {(selectedOrder.items || []).map((item, idx) => (
                      <div key={item.id || idx} className="admin-order-item-row">
                        <img
                          src={getImageUrl(item.image || '/storage/products/tee-crew-front.jpg')}
                          alt={item.title || 'Product'}
                          className="admin-order-item-img"
                        />
                        <div className="admin-order-item-info">
                          <strong style={{ fontSize: 'var(--text-small)' }}>{item.title || 'Product'}</strong>
                          {item.variant_info && (
                            <span className="text-secondary" style={{ fontSize: 'var(--text-xs)' }}>
                              Variant: {item.variant_info}
                            </span>
                          )}
                          <span className="text-secondary" style={{ fontSize: 'var(--text-xs)' }}>
                            Unit Price: {formatPrice(item.price || 0)} | Qty: {item.quantity || 1}
                          </span>
                        </div>
                        <span className="admin-order-item-total">{formatPrice(item.total || 0)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 4. Financial Breakdown */}
                <div className="admin-form-card admin-financials-summary">
                  <div className="financial-row">
                    <span>Subtotal:</span>
                    <span>{formatPrice(selectedOrder.subtotal || 0)}</span>
                  </div>
                  <div className="financial-row">
                    <span>Shipping Fee:</span>
                    <span>{Number(selectedOrder.shipping_cost || 0) === 0 ? 'FREE' : formatPrice(selectedOrder.shipping_cost)}</span>
                  </div>
                  {Number(selectedOrder.discount || 0) > 0 && (
                    <div className="financial-row text-success">
                      <span>Discount ({selectedOrder.coupon_code || 'Coupon'}):</span>
                      <span>-{formatPrice(selectedOrder.discount)}</span>
                    </div>
                  )}
                  <div className="divider" style={{ margin: 'var(--space-xs) 0' }} />
                  <div className="financial-row total-row">
                    <span>Grand Total:</span>
                    <span>{formatPrice(selectedOrder.total || 0)}</span>
                  </div>
                  {selectedOrder.cod_advance && (
                    <>
                      <div className="financial-row text-success" style={{ marginTop: '6px' }}>
                        <span>COD Advance Paid (UPI • UTR: {selectedOrder.cod_advance.utr || '—'}):</span>
                        <span>-{formatPrice(selectedOrder.cod_advance.advance_paid || 0)}</span>
                      </div>
                      <div className="financial-row" style={{ fontWeight: 700, color: '#b45309' }}>
                        <span>Collect Cash on Delivery:</span>
                        <span>{formatPrice(selectedOrder.cod_advance.cod_balance ?? 0)}</span>
                      </div>
                    </>
                  )}
                </div>

                {/* Footer Buttons */}
                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={() => setSelectedOrder(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn--primary"
                    disabled={saving}
                  >
                    {saving ? 'Saving Changes...' : 'Save Order Changes'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
