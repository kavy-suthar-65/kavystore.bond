import { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { api, formatPrice, getImageUrl } from '../../utils/api';
import { printOrderInvoice } from '../../utils/invoice';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../components/Toast/Toast';
import Skeleton from '../../components/Skeleton/Skeleton';
import './OrderConfirmation.css';

export default function OrderConfirmation() {
  const { orderNumber } = useParams();
  const [searchParams] = useSearchParams();
  const { siteName, siteSubtitle, getSetting } = useTheme();
  const toast = useToast();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadOrder() {
      if (!orderNumber || orderNumber === 'undefined' || orderNumber === 'null') {
        setLoading(false);
        return;
      }
      try {
        const gateway = searchParams.get('gateway');
        if (gateway === 'cashfree') {
          await api.post('/payments/verify', { orderNumber, gateway: 'cashfree' }).catch(() => {});
        }
        const accessParam =
          searchParams.get('access') ||
          sessionStorage.getItem(`kavy_order_access_${orderNumber}`) ||
          '';
        const qs = accessParam ? `?access=${encodeURIComponent(accessParam)}` : '';
        const data = await api.get(`/orders/${orderNumber}${qs}`);
        setOrder(data.order);
      } catch (err) {
        console.error('Failed to load order:', err);
      } finally {
        setLoading(false);
      }
    }
    loadOrder();
  }, [orderNumber, searchParams]);

  if (loading) {
    return (
      <div className="container page-padding">
        <Skeleton variant="page" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="container page-padding text-center">
        <h2>Order Not Found</h2>
        <p className="text-muted mt-sm" style={{ color: 'var(--color-text-muted, #777)', margin: '1rem 0' }}>
          {orderNumber && orderNumber !== 'undefined'
            ? `We couldn't access order #${orderNumber}. Sign in or use Track Order with your email/phone.`
            : 'No valid order number was provided.'}
        </p>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
          <Link to="/track-order" className="btn btn--primary mt-md">
            Track Order
          </Link>
          <Link to="/shop" className="btn btn--outline mt-md">
            Back to Shop
          </Link>
        </div>
      </div>
    );
  }

  const orderNum = order.order_number || order.orderNumber || order.id;
  const customerEmail = order.shipping_email || order.customer?.email || '';

  const handlePrint = () => {
    const ok = printOrderInvoice(order, {
      siteName,
      siteSubtitle,
      storeAddress: getSetting('general', 'address', 'Surat, India'),
      gstNumber: getSetting('general', 'gst_number', ''),
      supportEmail: getSetting('general', 'contact_email', 'kavy6565@gmail.com'),
    });
    if (!ok) toast.error('Please allow popups to download/print your invoice.');
  };

  return (
    <div className="confirmation-page container container--narrow">
      <div className="confirmation-card animate-scale-in">
        <div className="confirmation-icon">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        </div>

        <h1 className="confirmation-title">Thank You For Your Order!</h1>
        <p className="confirmation-sub">
          Order <strong>#{orderNum}</strong> has been confirmed.
          {customerEmail && (
            <> We&apos;ll send shipping updates to <strong>{customerEmail}</strong>.</>
          )}
        </p>

        {/* Shipping & Payment Info */}
        <div style={{ textAlign: 'left', background: 'var(--color-surface, #F3ECE0)', padding: '14px 16px', borderRadius: '10px', border: '1px solid var(--color-border, #E5DEC9)', marginTop: '18px', fontSize: '13.5px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
          <div>
            <strong style={{ display: 'block', marginBottom: '4px' }}>Delivering To</strong>
            <span>{order.shipping_name}</span><br />
            <span style={{ color: '#475569' }}>{order.shipping_address}</span><br />
            <span style={{ color: '#475569' }}>{[order.shipping_city, order.shipping_state, order.shipping_postal_code].filter(Boolean).join(', ')}</span>
          </div>
          <div>
            <strong style={{ display: 'block', marginBottom: '4px' }}>Payment Details</strong>
            <span>Method: <strong>{String(order.payment_method || 'COD').toUpperCase()}</strong></span><br />
            <span>Status: <strong>{String(order.payment_status || 'PENDING').toUpperCase()}</strong></span>
            {order.cod_advance && (
              <>
                <br />
                <span style={{ color: '#166534' }}>
                  COD Advance Paid (UPI): <strong>{formatPrice(order.cod_advance.advance_paid)}</strong>
                </span>
                {order.cod_advance.utr && (
                  <>
                    <br />
                    <span style={{ fontSize: '12px', color: '#475569' }}>UTR: {order.cod_advance.utr}</span>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* Timeline */}
        <div className="order-timeline mt-xl">
          <h3 className="timeline-title">Order Status</h3>
          <div className="timeline-steps">
            {(order.timeline || [
              { status: 'confirmed', label: 'Order Confirmed', completed: true, current: true },
              { status: 'packed', label: 'Packed' },
              { status: 'shipped', label: 'Shipped' },
              { status: 'delivered', label: 'Delivered' },
            ]).map((step, idx, arr) => (
              <div
                key={step.status || idx}
                className={`timeline-step ${step.completed ? 'completed' : ''} ${step.current ? 'current' : ''}`}
              >
                <div className="timeline-dot" />
                {idx < arr.length - 1 && (
                  <div className={`timeline-line ${step.completed ? 'completed' : ''}`} />
                )}
                <span className="timeline-label">{step.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Summary */}
        <div className="confirmation-items">
          <h3>Items Ordered</h3>
          {order.items?.map((item, idx) => {
            const itemTotal = item.total !== undefined
              ? item.total
              : (Number(item.price || 0) * Number(item.quantity || 1));
            return (
              <div key={item.id || idx} className="summary-item">
                <img src={getImageUrl(item.image || '/storage/products/tee-crew-front.jpg')} alt={item.title} className="summary-item__img" />
                <div className="summary-item__info">
                  <span className="summary-item__title">{item.title}</span>
                  {(item.variant_info || item.variantLabel) && (
                    <span className="summary-item__variant">{item.variant_info || item.variantLabel}</span>
                  )}
                  <span className="summary-item__variant">Qty: {item.quantity}</span>
                </div>
                <span className="summary-item__price">{formatPrice(itemTotal)}</span>
              </div>
            );
          })}
        </div>

        <div className="divider" />

        <div className="confirmation-total-line">
          <span>Total Amount</span>
          <span>{formatPrice(order.total !== undefined ? order.total : (order.subtotal || 0))}</span>
        </div>

        {order.cod_advance && (
          <div style={{ textAlign: 'left', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '12px 16px', marginBottom: '16px', fontSize: '13.5px', color: '#166534', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>COD Advance Paid via UPI {order.cod_advance.utr ? `(UTR: ${order.cod_advance.utr})` : ''}</span>
              <strong>-{formatPrice(order.cod_advance.advance_paid)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14.5px', fontWeight: 700, paddingTop: '4px', borderTop: '1px dashed #bbf7d0' }}>
              <span>Balance Payable on Delivery (Cash)</span>
              <span>{formatPrice(order.cod_advance.cod_balance)}</span>
            </div>
          </div>
        )}

        <div className="confirmation-actions">
          <button type="button" onClick={handlePrint} className="btn btn--outline">
            📄 Download / Print Invoice
          </button>
          <Link to="/account" className="btn btn--primary">
            Track Order in Account
          </Link>
          <Link to="/shop" className="btn btn--outline">
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
