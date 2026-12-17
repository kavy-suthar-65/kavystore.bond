import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatPrice, formatDate, getImageUrl } from '../../utils/api';
import { usePageMeta } from '../../utils/seo';

export default function TrackOrder() {
  const [orderNumber, setOrderNumber] = useState('');
  const [contact, setContact] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState(null);

  usePageMeta({ title: 'Track Your Order — KavyStore', description: 'Track live shipping status and AWB updates for your KavyStore order.' });

  const handleTrack = async (e) => {
    e.preventDefault();
    setError('');
    setOrder(null);
    if (!orderNumber.trim() || !contact.trim()) {
      setError('Please enter both Order Number and your Email or Phone Number.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/orders/track', {
        orderNumber: orderNumber.trim(),
        contact: contact.trim(),
      });
      setOrder(res.order);
    } catch (err) {
      setError(err.message || 'Could not locate order. Please verify details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: '820px', padding: '48px 20px 72px', minHeight: '65vh' }}>
      <div style={{ textAlign: 'center', marginBottom: '32px' }}>
        <h1 className="text-h1">Track Your Order</h1>
        <p style={{ color: '#64748b', marginTop: '8px' }}>
          Enter your Order Number and the Email or Phone Number used during checkout to view live status.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        style={{
          background: '#FDFBF6',
          border: '1px solid var(--color-border, #E5DEC9)',
          borderRadius: '14px',
          padding: '24px',
          boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '14px',
          alignItems: 'end',
        }}
      >
        <div className="input-group">
          <label className="input-label" htmlFor="track-order-num">Order Number *</label>
          <input
            id="track-order-num"
            type="text"
            className="input"
            placeholder="e.g. KAVY-20261121-1234"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            required
          />
        </div>

        <div className="input-group">
          <label className="input-label" htmlFor="track-contact">Email or 10-Digit Phone *</label>
          <input
            id="track-contact"
            type="text"
            className="input"
            placeholder="you@gmail.com or 9876543210"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            required
          />
        </div>

        <button type="submit" className="btn btn--primary" style={{ height: '46px' }} disabled={loading}>
          {loading ? 'Searching...' : 'Track Order'}
        </button>
      </form>

      {error && (
        <div style={{ marginTop: '16px', padding: '12px 16px', background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: '10px', fontSize: '14px' }}>
          {error}
        </div>
      )}

      {order && (
        <div style={{ marginTop: '28px', background: '#FDFBF6', border: '1px solid var(--color-border, #E5DEC9)', borderRadius: '14px', padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
            <div>
              <h2 style={{ margin: 0 }}>Order #{order.order_number}</h2>
              <span style={{ fontSize: '13px', color: '#64748b' }}>
                Placed on {formatDate(order.created_at)} • {order.shipping_city}{order.shipping_state ? `, ${order.shipping_state}` : ''}
              </span>
            </div>
            <span style={{ padding: '6px 14px', borderRadius: '999px', background: '#0f172a', color: '#fff', fontSize: '12px', fontWeight: 700 }}>
              {String(order.status || 'pending').replace(/_/g, ' ').toUpperCase()}
            </span>
          </div>

          {order.courier_tracking && (
            <div style={{ padding: '12px 16px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', marginBottom: '20px', fontSize: '14px' }}>
              🚚 Courier AWB Tracking #: <strong>{order.courier_tracking}</strong>
            </div>
          )}

          {/* Timeline */}
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${order.timeline?.length || 1}, 1fr)`, gap: '8px', marginBottom: '24px' }}>
            {order.timeline?.map((step, i) => (
              <div
                key={i}
                style={{
                  padding: '10px 8px',
                  borderRadius: '8px',
                  textAlign: 'center',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  background: step.completed ? '#0f172a' : '#f1f5f9',
                  color: step.completed ? '#fff' : '#64748b',
                }}
              >
                {step.completed ? '✓ ' : ''}{step.label}
              </div>
            ))}
          </div>

          <h3 style={{ fontSize: '15px', marginBottom: '12px' }}>Items ({order.items?.length || 0})</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '18px' }}>
            {order.items?.map((item, idx) => (
              <div key={item.id || idx} style={{ display: 'flex', alignItems: 'center', gap: '12px', paddingBottom: '10px', borderBottom: '1px solid #f1f5f9' }}>
                <img
                  src={getImageUrl(item.image || '/storage/products/tee-crew-front.jpg')}
                  alt={item.title}
                  style={{ width: '52px', height: '64px', objectFit: 'cover', borderRadius: '6px' }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>{item.title}</div>
                  {item.variant_info && <div style={{ fontSize: '12px', color: '#64748b' }}>{item.variant_info}</div>}
                  <div style={{ fontSize: '12px', color: '#64748b' }}>Qty: {item.quantity}</div>
                </div>
                <div style={{ fontWeight: 600 }}>{formatPrice(item.total || item.price * item.quantity)}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '16px', paddingTop: '8px' }}>
            <span>Total ({String(order.payment_method || 'COD').toUpperCase()})</span>
            <span>{formatPrice(order.total)}</span>
          </div>

          {order.cod_advance && (
            <div style={{ marginTop: '12px', padding: '12px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', fontSize: '13.5px', color: '#166534', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>COD Advance Paid via UPI {order.cod_advance.utr ? `(UTR: ${order.cod_advance.utr})` : ''}</span>
                <strong>-{formatPrice(order.cod_advance.advance_paid)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                <span>Balance Payable on Delivery (Cash)</span>
                <span>{formatPrice(order.cod_advance.cod_balance)}</span>
              </div>
            </div>
          )}

          <div style={{ marginTop: '20px', textAlign: 'center' }}>
            <Link to="/contact" style={{ fontSize: '13.5px', textDecoration: 'underline', color: '#475569' }}>
              Need help with this order? Contact Support
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
