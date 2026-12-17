import { Router } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { supabase } from '../config/supabase.js';
import { sendOrderConfirmationEmail } from '../services/email.js';
import { invalidateCache } from '../utils/cache.js';
import {
  buildUpiPaymentUri,
  computeCodAdvanceBreakdown,
  expireCodOrderIfTimedOut,
  getCodPaymentExpiry,
  getDbNowMs,
  restoreOrderStock,
} from '../utils/codAdvance.js';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET;

async function getPaymentSettings() {
  const { data } = await supabase
    .from('settings')
    .select('key, value')
    .eq('group_name', 'payment');

  const map = {};
  for (const s of data || []) {
    map[s.key] = s.value;
  }
  return map;
}

// POST /api/payments/process — Initialize real payment session/order for a gateway
router.post('/process', async (req, res) => {
  try {
    const { orderNumber, gateway } = req.body;
    if (!orderNumber || !gateway) {
      return res.status(400).json({ error: 'Order number and payment gateway are required' });
    }

    const { data: order, error } = await supabase
      .from('orders')
      .select('*')
      .eq('order_number', orderNumber)
      .single();

    if (error || !order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const cfg = await getPaymentSettings();

    if (gateway === 'cod') {
      if (cfg.cod_enabled === '0') {
        return res.status(400).json({ error: 'Cash on Delivery is currently disabled' });
      }

      const codAdvance = computeCodAdvanceBreakdown(order.total, cfg);
      if (codAdvance.enabled) {
        if (await expireCodOrderIfTimedOut(order)) {
          return res.status(400).json({
            error: 'Payment session expired after 10 minutes. Please place a new order.',
          });
        }
        if (order.status === 'cancelled') {
          return res.status(400).json({ error: 'This order was cancelled. Please place a new order.' });
        }

        const upiId = String(cfg.cod_upi_id || '').trim();
        const qrUrl = String(cfg.cod_upi_qr_url || '').trim();
        const upiName = String(cfg.cod_upi_name || 'KavyStore').trim();

        if (!upiId && !qrUrl) {
          return res.status(400).json({
            error: 'Store UPI ID / QR Code is not configured yet in Admin → Payments.',
          });
        }

        const upiUri = buildUpiPaymentUri({
          upiId,
          upiName,
          amount: codAdvance.advanceAmount,
          orderNumber: order.order_number,
        });
        const nowMs = await getDbNowMs();
        const expiry = getCodPaymentExpiry(order, nowMs);

        return res.json({
          success: true,
          gateway: 'cod',
          codAdvance: true,
          orderNumber: order.order_number,
          advanceAmount: codAdvance.advanceAmount,
          remainingCodAmount: codAdvance.remainingCodAmount,
          totalAmount: Number(order.total),
          upiId,
          upiName,
          qrUrl,
          upiUri,
          expiresAt: expiry.expiresAt,
          expiresInSeconds: expiry.expiresInSeconds,
        });
      }

      await supabase
        .from('orders')
        .update({ payment_status: 'pending', status: 'confirmed', updated_at: new Date().toISOString() })
        .eq('id', order.id);

      return res.json({ success: true, gateway: 'cod', codAdvance: false, message: 'Cash on delivery order confirmed', orderNumber });
    }

    if (gateway === 'razorpay') {
      if (cfg.razorpay_enabled !== '1' && !process.env.RAZORPAY_KEY_ID) {
        return res.status(400).json({ error: 'Razorpay is not enabled' });
      }
      const keyId = cfg.razorpay_key_id || process.env.RAZORPAY_KEY_ID;
      const keySecret = cfg.razorpay_key_secret || process.env.RAZORPAY_KEY_SECRET;

      if (!keyId || !keySecret) {
        return res.status(500).json({ error: 'Razorpay API credentials are not configured in Admin → Payments' });
      }

      const amountPaise = Math.round(Number(order.total) * 100);
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: order.order_number,
          notes: { order_number: order.order_number, customer_email: order.shipping_email },
        }),
      });

      const rzpData = await rzpRes.json();
      if (!rzpRes.ok || !rzpData.id) {
        console.error('[Razorpay Order Error]', rzpData);
        return res.status(502).json({ error: rzpData?.error?.description || 'Failed to create Razorpay order' });
      }

      await supabase.from('payments').insert({
        order_id: order.id,
        gateway: 'razorpay',
        gateway_order_id: rzpData.id,
        amount: order.total,
        status: 'created',
        raw_response: JSON.stringify(rzpData),
      });

      return res.json({
        success: true,
        gateway: 'razorpay',
        key_id: keyId,
        order_id: rzpData.id,
        amount: amountPaise,
        currency: 'INR',
        customer: {
          name: order.shipping_name,
          email: order.shipping_email,
          contact: order.shipping_phone,
        },
      });
    }

    if (gateway === 'cashfree') {
      const appId = cfg.cashfree_app_id || process.env.CASHFREE_APP_ID;
      const secretKey = cfg.cashfree_secret_key || process.env.CASHFREE_SECRET_KEY;
      const env = cfg.cashfree_env || 'sandbox';
      if (!appId || !secretKey) {
        return res.status(500).json({ error: 'Cashfree API credentials are not configured in Admin → Payments' });
      }

      const baseUrl = env === 'production'
        ? 'https://api.cashfree.com/pg/orders'
        : 'https://sandbox.cashfree.com/pg/orders';

      const origin = process.env.FRONTEND_URL || req.headers.origin || 'http://localhost:5173';
      const cfRes = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'x-client-id': appId,
          'x-client-secret': secretKey,
          'x-api-version': '2023-08-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          order_id: order.order_number,
          order_amount: Number(order.total),
          order_currency: 'INR',
          customer_details: {
            customer_id: `cust_${order.user_id || order.id}`,
            customer_name: order.shipping_name,
            customer_email: order.shipping_email,
            customer_phone: String(order.shipping_phone).replace(/\D/g, '').slice(-10),
          },
          order_meta: {
            return_url: `${origin.replace(/\/+$/, '')}/order-confirmation/${order.order_number}?gateway=cashfree`,
          },
        }),
      });

      const cfData = await cfRes.json();
      if (!cfRes.ok || !cfData.payment_session_id) {
        return res.status(502).json({ error: cfData?.message || 'Failed to create Cashfree payment session' });
      }

      return res.json({
        success: true,
        gateway: 'cashfree',
        env,
        payment_session_id: cfData.payment_session_id,
        order_id: order.order_number,
      });
    }

    if (gateway === 'phonepe') {
      const merchantId = cfg.phonepe_merchant_id || process.env.PHONEPE_MERCHANT_ID;
      const saltKey = cfg.phonepe_salt_key || process.env.PHONEPE_SALT_KEY;
      const saltIndex = cfg.phonepe_salt_index || process.env.PHONEPE_SALT_INDEX || '1';
      const env = cfg.phonepe_env || 'uat';

      if (!merchantId || !saltKey) {
        return res.status(500).json({ error: 'PhonePe API credentials are not configured in Admin → Payments' });
      }

      const origin = process.env.FRONTEND_URL || req.headers.origin || 'http://localhost:5173';
      const payload = {
        merchantId,
        merchantTransactionId: order.order_number,
        merchantUserId: `MUID_${order.user_id || order.id}`,
        amount: Math.round(Number(order.total) * 100),
        redirectUrl: `${origin.replace(/\/+$/, '')}/order-confirmation/${order.order_number}`,
        redirectMode: 'REDIRECT',
        mobileNumber: String(order.shipping_phone).replace(/\D/g, '').slice(-10),
        paymentInstrument: { type: 'PAY_PAGE' },
      };

      const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64');
      const checksum = crypto
        .createHash('sha256')
        .update(`${base64Payload}/pg/v1/pay${saltKey}`)
        .digest('hex') + `###${saltIndex}`;

      const phonepeUrl = env === 'production'
        ? 'https://api.phonepe.com/apis/hermes/pg/v1/pay'
        : 'https://api-preprod.phonepe.com/apis/pg-sandbox/pg/v1/pay';

      const ppRes = await fetch(phonepeUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-VERIFY': checksum,
        },
        body: JSON.stringify({ request: base64Payload }),
      });

      const ppData = await ppRes.json();
      const redirectUrl = ppData?.data?.instrumentResponse?.redirectInfo?.url;
      if (!ppRes.ok || !redirectUrl) {
        return res.status(502).json({ error: ppData?.message || 'PhonePe initialization failed' });
      }

      return res.json({
        success: true,
        gateway: 'phonepe',
        redirect_url: redirectUrl,
      });
    }

    res.status(400).json({ error: 'Unsupported payment gateway' });
  } catch (err) {
    console.error('[Payments] Process error:', err.message);
    res.status(500).json({ error: 'Payment initialization failed' });
  }
});

// POST /api/payments/verify — Cryptographic payment signature verification
router.post('/verify', async (req, res) => {
  try {
    const {
      orderNumber,
      gateway,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      paymentId,
    } = req.body;

    if (!orderNumber) {
      return res.status(400).json({ error: 'Order number is required' });
    }

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('*')
      .eq('order_number', orderNumber)
      .single();

    if (orderError || !order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const cfg = await getPaymentSettings();
    const activeGateway = gateway || order.payment_method;
    let verifiedPaymentId = razorpay_payment_id || paymentId || '';

    if (activeGateway === 'razorpay') {
      const keySecret = cfg.razorpay_key_secret || process.env.RAZORPAY_KEY_SECRET;
      if (!keySecret || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return res.status(400).json({ error: 'Missing Razorpay verification parameters' });
      }

      const expected = crypto
        .createHmac('sha256', keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      const sigBuf = Buffer.from(String(razorpay_signature));
      const expBuf = Buffer.from(expected);
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        await supabase
          .from('orders')
          .update({ payment_status: 'failed', updated_at: new Date().toISOString() })
          .eq('id', order.id);
        return res.status(400).json({ error: 'Invalid payment signature' });
      }
      verifiedPaymentId = razorpay_payment_id;
    } else if (activeGateway === 'cashfree') {
      const appId = cfg.cashfree_app_id || process.env.CASHFREE_APP_ID;
      const secretKey = cfg.cashfree_secret_key || process.env.CASHFREE_SECRET_KEY;
      const env = cfg.cashfree_env || 'sandbox';
      const statusUrl = env === 'production'
        ? `https://api.cashfree.com/pg/orders/${order.order_number}`
        : `https://sandbox.cashfree.com/pg/orders/${order.order_number}`;

      const cfRes = await fetch(statusUrl, {
        headers: {
          'x-client-id': appId,
          'x-client-secret': secretKey,
          'x-api-version': '2023-08-01',
        },
      });
      const cfData = await cfRes.json();
      if (cfData?.order_status !== 'PAID') {
        return res.status(400).json({ error: 'Payment not completed with Cashfree' });
      }
      verifiedPaymentId = cfData.cf_order_id || order.order_number;
    } else if (activeGateway === 'cod_upi_advance') {
      const cleanUtr = String(req.body.utr || paymentId || '')
        .trim()
        .replace(/\s+/g, '')
        .toUpperCase();

      if (!/^[A-Z0-9]{8,30}$/.test(cleanUtr)) {
        return res.status(400).json({
          error: 'Please enter a valid 8 to 30 character UPI Reference / UTR Number from your UPI payment receipt.',
        });
      }

      const codAdvance = computeCodAdvanceBreakdown(order.total, cfg);
      if (!codAdvance.enabled) {
        return res.status(400).json({ error: 'COD advance payment is not active for this order.' });
      }

      if (await expireCodOrderIfTimedOut(order)) {
        return res.status(400).json({
          error: 'Payment window expired after 10 minutes and this order was auto-closed. Please place a new order.',
        });
      }
      if (order.status === 'cancelled') {
        return res.status(400).json({
          error: 'This order was cancelled. Please place a new order.',
        });
      }

      // Prevent reusing the same UTR across different orders
      const { data: duplicateUtr } = await supabase
        .from('payments')
        .select('id, order_id')
        .eq('gateway', 'cod_upi_advance')
        .eq('gateway_payment_id', cleanUtr)
        .neq('order_id', order.id)
        .limit(1);

      if (duplicateUtr && duplicateUtr.length > 0) {
        return res.status(400).json({
          error: 'This UPI Reference / UTR Number has already been used for another order.',
        });
      }

      // Idempotent guard if already submitted for this order
      const { data: existingAdv } = await supabase
        .from('payments')
        .select('id')
        .eq('order_id', order.id)
        .eq('gateway', 'cod_upi_advance')
        .limit(1);

      if (existingAdv && existingAdv.length > 0) {
        return res.json({
          success: true,
          message: 'COD advance payment already verified and order confirmed.',
          advanceAmount: codAdvance.advanceAmount,
          remainingCodAmount: codAdvance.remainingCodAmount,
          utr: cleanUtr,
        });
      }

      const advNote = `[COD Advance ₹${codAdvance.advanceAmount} Paid via UPI | UTR: ${cleanUtr} | Cash on Delivery Due: ₹${codAdvance.remainingCodAmount}]`;
      const updatedNotes = [order.notes, advNote].filter(Boolean).join('\n');
      const finalPaymentStatus = codAdvance.remainingCodAmount === 0 ? 'paid' : 'pending';

      await supabase
        .from('orders')
        .update({
          payment_status: finalPaymentStatus,
          status: 'confirmed',
          payment_id: cleanUtr,
          notes: updatedNotes,
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id);

      await supabase.from('payments').insert({
        order_id: order.id,
        gateway: 'cod_upi_advance',
        gateway_order_id: order.order_number,
        gateway_payment_id: cleanUtr,
        amount: codAdvance.advanceAmount,
        status: 'paid',
        raw_response: JSON.stringify({
          type: 'cod_advance',
          advance_amount: codAdvance.advanceAmount,
          cod_balance: codAdvance.remainingCodAmount,
          utr: cleanUtr,
          upi_id: String(cfg.cod_upi_id || '').trim(),
          submitted_at: new Date().toISOString(),
        }),
      });

      const { data: items } = await supabase
        .from('order_items')
        .select('title, price, quantity, total, variant_info')
        .eq('order_id', order.id);

      sendOrderConfirmationEmail({
        to: order.shipping_email,
        orderNumber: order.order_number,
        customerName: order.shipping_name,
        total: order.total,
        items: items || [],
        paymentMethod: 'cod',
        codAdvance: {
          advanceAmount: codAdvance.advanceAmount,
          remainingCodAmount: codAdvance.remainingCodAmount,
          utr: cleanUtr,
        },
      }).catch(() => {});

      return res.json({
        success: true,
        message: `₹${codAdvance.advanceAmount} COD advance recorded & order confirmed!`,
        advanceAmount: codAdvance.advanceAmount,
        remainingCodAmount: codAdvance.remainingCodAmount,
        utr: cleanUtr,
      });
    } else {
      return res.status(400).json({ error: 'Unsupported gateway verification' });
    }

    await supabase
      .from('orders')
      .update({
        payment_status: 'paid',
        status: 'confirmed',
        payment_id: verifiedPaymentId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id);

    await supabase.from('payments').insert({
      order_id: order.id,
      gateway: activeGateway,
      gateway_order_id: razorpay_order_id || order.order_number,
      gateway_payment_id: verifiedPaymentId,
      amount: order.total,
      status: 'paid',
    });

    const { data: items } = await supabase
      .from('order_items')
      .select('title, price, quantity, total, variant_info')
      .eq('order_id', order.id);

    sendOrderConfirmationEmail({
      to: order.shipping_email,
      orderNumber: order.order_number,
      customerName: order.shipping_name,
      total: order.total,
      items: items || [],
      paymentMethod: activeGateway,
    }).catch(() => { });

    return res.json({ success: true, message: 'Payment verified and order confirmed' });
  } catch (err) {
    console.error('[Payments] Verify error:', err.message);
    res.status(500).json({ error: 'Payment verification failed' });
  }
});

// POST /api/payments/cod-cancel — Cancel an unpaid draft COD order if user aborts the ₹199 UPI modal
router.post('/cod-cancel', async (req, res) => {
  try {
    const { orderNumber, accessToken } = req.body;
    if (!orderNumber) {
      return res.status(400).json({ error: 'Order number is required' });
    }

    const { data: order, error } = await supabase
      .from('orders')
      .select('*')
      .eq('order_number', orderNumber)
      .single();

    if (error || !order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    let authorized = false;
    if (accessToken && JWT_SECRET) {
      try {
        const decoded = jwt.verify(String(accessToken), JWT_SECRET);
        if (decoded.scope === 'order_receipt' && decoded.orderNumber === order.order_number) {
          authorized = true;
        }
      } catch { /* ignore */ }
    }

    const authHeader = req.headers['authorization'];
    const userToken = (authHeader && authHeader.split(' ')[1]) || req.cookies?.token;
    if (!authorized && userToken && JWT_SECRET) {
      try {
        const decoded = jwt.verify(userToken, JWT_SECRET);
        if (decoded.role === 'admin' || decoded.id === order.user_id) {
          authorized = true;
        }
      } catch { /* ignore */ }
    }

    if (!authorized) {
      return res.status(403).json({ error: 'Not authorized to cancel this unpaid order' });
    }

    if (order.payment_method !== 'cod' || order.status !== 'pending' || order.payment_status !== 'pending') {
      return res.json({ success: true, skipped: true });
    }

    const { data: existingAdv } = await supabase
      .from('payments')
      .select('id')
      .eq('order_id', order.id)
      .eq('gateway', 'cod_upi_advance')
      .limit(1);

    if (existingAdv && existingAdv.length > 0) {
      return res.status(400).json({ error: 'Advance payment already submitted for this order' });
    }

    const reasonLabel = req.body?.reason === 'expired'
      ? '[Auto-Closed: ₹199 COD advance payment expired after 10 minutes]'
      : '[Cancelled: Customer closed ₹199 COD advance payment]';

    const updatedNotes = [order.notes, reasonLabel]
      .filter(Boolean)
      .join('\n');

    await supabase
      .from('orders')
      .update({
        status: 'cancelled',
        notes: updatedNotes,
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id);

    await restoreOrderStock(order.id);
    invalidateCache('products:');

    return res.json({ success: true, message: 'Unpaid COD draft cancelled and stock restored' });
  } catch (err) {
    console.error('[Payments] COD cancel error:', err.message);
    res.status(500).json({ error: 'Failed to cancel unpaid COD order' });
  }
});

export default router;
