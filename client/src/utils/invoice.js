import { formatDate, getImageUrl } from './api';

export function printOrderInvoice(
  ord,
  {
    siteName = 'KavyStore',
    siteSubtitle = 'Premium Clothing',
    storeAddress = 'Surat, India',
    gstNumber = '',
    supportEmail = 'kavy6565@gmail.com',
  } = {}
) {
  if (!ord) return false;
  const printWindow = window.open('', '_blank');
  if (!printWindow) return false;
  const brand = (siteName || 'KavyStore').trim();
  const tagline = (siteSubtitle || 'Premium Clothing').trim();

  const items = Array.isArray(ord.items) ? ord.items : [];
  const itemsRows = items
    .map(
      (item) => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #E5E5E5; display: flex; align-items: center; gap: 12px;">
        <img src="${getImageUrl(item.image || '/storage/products/tee-crew-front.jpg')}" alt="${item.title || 'Product'}" style="width: 48px; height: 60px; object-fit: cover; border-radius: 4px; border: 1px solid #eee;" />
        <div>
          <strong style="display: block; font-size: 14px;">${item.title || 'Product'}</strong>
          ${(item.variant_info || item.variantLabel) ? `<span style="font-size: 12px; color: #666;">Variant: ${item.variant_info || item.variantLabel}</span>` : ''}
        </div>
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #E5E5E5; text-align: center;">${item.quantity || 1}</td>
      <td style="padding: 12px; border-bottom: 1px solid #E5E5E5; text-align: right;">₹${Number(item.price || 0).toLocaleString('en-IN')}</td>
      <td style="padding: 12px; border-bottom: 1px solid #E5E5E5; text-align: right; font-weight: 600;">₹${Number(item.total || (item.price || 0) * (item.quantity || 1)).toLocaleString('en-IN')}</td>
    </tr>
  `
    )
    .join('');

  const orderNumber = ord.order_number || ord.orderNumber || ord.id || 'N/A';
  const paymentMethod = String(ord.payment_method || ord.paymentMethod || 'COD').toUpperCase();
  const paymentStatus = String(ord.payment_status || 'PENDING').toUpperCase();
  const orderStatus = String(ord.status || 'PENDING').replace(/_/g, ' ').toUpperCase();

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Invoice #${orderNumber} — ${brand}</title>
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: 'Poppins', -apple-system, BlinkMacSystemFont, sans-serif; padding: 40px; color: #111; background: #FFF; }
          .invoice-header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 24px; border-bottom: 2px solid #111; margin-bottom: 24px; }
          .logo { font-size: 28px; font-weight: 700; letter-spacing: 0.15em; text-transform: uppercase; }
          .inv-title { font-size: 24px; font-weight: 600; text-align: right; color: #333; }
          .inv-meta { text-align: right; font-size: 13px; color: #666; margin-top: 4px; }
          .address-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin-bottom: 32px; font-size: 14px; }
          .address-box h3 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #666; margin-bottom: 8px; }
          .items-table { width: 100%; border-collapse: collapse; margin-bottom: 32px; }
          .items-table th { background: #FAFAFA; padding: 10px 12px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #555; text-align: left; border-bottom: 2px solid #DDD; }
          .totals-table { width: 320px; margin-left: auto; font-size: 14px; }
          .totals-table td { padding: 6px 0; }
          .grand-total { font-size: 18px; font-weight: 700; border-top: 2px solid #111; padding-top: 10px !important; margin-top: 6px; }
          .invoice-footer { margin-top: 48px; padding-top: 20px; border-top: 1px solid #DDD; text-align: center; font-size: 12px; color: #777; }
          @media print { body { padding: 20px; } }
        </style>
      </head>
      <body>
        <div class="invoice-header">
          <div>
            <div class="logo">${brand}</div>
            <p style="font-size: 13px; color: #555; margin-top: 4px;">${tagline}${storeAddress ? ` — ${storeAddress}` : ''}</p>
            ${gstNumber ? `<p style="font-size: 12px; color: #777;">GSTIN: ${gstNumber}</p>` : ''}
          </div>
          <div>
            <div class="inv-title">TAX INVOICE</div>
            <div class="inv-meta">
              <p>Invoice #: <strong>${orderNumber}</strong></p>
              <p>Date: ${formatDate(ord.created_at)}</p>
              <p>Status: <strong>${orderStatus}</strong></p>
            </div>
          </div>
        </div>

        <div class="address-grid">
          <div class="address-box">
            <h3>Billed &amp; Shipped To</h3>
            <p style="font-weight: 600;">${ord.shipping_name || ord.customer?.name || 'Customer'}</p>
            <p>${ord.shipping_address || 'Address on file'}</p>
            <p>${[ord.shipping_city, ord.shipping_state, ord.shipping_postal_code].filter(Boolean).join(', ')}</p>
            <p>Email: ${ord.shipping_email || ord.customer?.email || '—'}</p>
            <p>Phone: ${ord.shipping_phone || ord.customer?.phone || '—'}</p>
          </div>
          <div class="address-box">
            <h3>Payment &amp; Courier Info</h3>
            <p>Method: <strong>${paymentMethod}</strong></p>
            <p>Payment Status: <strong>${paymentStatus}</strong></p>
            ${ord.courier_tracking ? `<p>AWB Tracking #: <strong>${ord.courier_tracking}</strong></p>` : ''}
            ${ord.payment_id ? `<p>Payment Txn ID: <code>${ord.payment_id}</code></p>` : ''}
          </div>
        </div>

        <table class="items-table">
          <thead>
            <tr>
              <th>Item Description</th>
              <th style="text-align: center;">Qty</th>
              <th style="text-align: right;">Unit Price</th>
              <th style="text-align: right;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRows}
          </tbody>
        </table>

        <table class="totals-table">
          <tr>
            <td>Subtotal:</td>
            <td style="text-align: right;">₹${Number(ord.subtotal || 0).toLocaleString('en-IN')}</td>
          </tr>
          <tr>
            <td>Shipping &amp; Handling:</td>
            <td style="text-align: right;">${Number(ord.shipping_cost || 0) === 0 ? 'FREE' : `₹${Number(ord.shipping_cost).toLocaleString('en-IN')}`}</td>
          </tr>
          ${Number(ord.discount || 0) > 0 ? `
            <tr style="color: #065F46;">
              <td>Discount (${ord.coupon_code || 'Applied'}):</td>
              <td style="text-align: right;">-₹${Number(ord.discount).toLocaleString('en-IN')}</td>
            </tr>
          ` : ''}
          <tr class="grand-total">
            <td>Grand Total:</td>
            <td style="text-align: right;">₹${Number(ord.total || 0).toLocaleString('en-IN')}</td>
          </tr>
          ${ord.cod_advance ? `
            <tr style="color: #065F46;">
              <td>COD Advance Paid (UPI${ord.cod_advance.utr ? ` • UTR: ${ord.cod_advance.utr}` : ''}):</td>
              <td style="text-align: right;">-₹${Number(ord.cod_advance.advance_paid || 0).toLocaleString('en-IN')}</td>
            </tr>
            <tr style="font-weight: 700;">
              <td>Balance Payable on Delivery (Cash):</td>
              <td style="text-align: right;">₹${Number(ord.cod_advance.cod_balance ?? 0).toLocaleString('en-IN')}</td>
            </tr>
          ` : ''}
        </table>

        <div class="invoice-footer">
          <p>Thank you for shopping with ${brand}! For customer support, email ${supportEmail}</p>
          <p style="margin-top: 4px;">This is a computer-generated invoice and requires no physical signature.</p>
        </div>
      </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => printWindow.print(), 400);
  return true;
}
