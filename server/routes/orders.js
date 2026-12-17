import { Router } from 'express';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { authenticateToken } from '../middleware/auth.js';
import { supabase } from '../config/supabase.js';
import { invalidateCache } from '../utils/cache.js';
import { sendOrderConfirmationEmail } from '../services/email.js';
import {
  attachCodAdvanceDetails,
  computeCodAdvanceBreakdown,
  restoreOrderStock,
} from '../utils/codAdvance.js';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is required');
}

function generateOrderNumber() {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `KAVY-${dateStr}-${randomSuffix}`;
}

function generateOrderAccessToken(orderNumber, email) {
  return jwt.sign(
    { orderNumber, email: String(email || '').toLowerCase().trim(), scope: 'order_receipt' },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function formatOrderTimeline(order) {
  if (['cancelled', 'returned', 'refunded'].includes(order.status)) {
    return [
      { status: 'pending', label: 'ORDER PLACED', completed: true, current: false },
      { status: order.status, label: order.status.replace(/_/g, ' ').toUpperCase(), completed: true, current: true },
    ];
  }
  const statuses = ['pending', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered'];
  const currentStatusIndex = statuses.indexOf(order.status);
  return statuses.map((st, i) => ({
    status: st,
    label: st.replace(/_/g, ' ').toUpperCase(),
    completed: i <= currentStatusIndex && currentStatusIndex !== -1,
    current: st === order.status,
  }));
}

async function getSettingsMap(keys) {
  const { data } = await supabase
    .from('settings')
    .select('key, value')
    .in('key', keys);

  const map = {};
  for (const row of data || []) {
    map[row.key] = row.value;
  }
  return map;
}

// POST /api/orders — Create new order (Server-verified pricing, stock, coupons & shipping)
router.post('/', async (req, res) => {
  try {
    const {
      customer,
      shippingAddress,
      items,
      paymentMethod = 'cod',
      couponCode = '',
      notes = '',
    } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Cart is empty' });
    }

    if (!customer || !customer.email || !customer.name || !customer.phone) {
      return res.status(400).json({ error: 'Customer contact details are required' });
    }

    if (!shippingAddress || !shippingAddress.address_line1 || !shippingAddress.city || !shippingAddress.postal_code) {
      return res.status(400).json({ error: 'Complete shipping address is required' });
    }

    const normalizedEmail = customer.email.toLowerCase().trim();
    let userId = null;
    let autoCreatedAccount = false;
    const authHeader = req.headers['authorization'];
    const token = (authHeader && authHeader.split(' ')[1]) || req.cookies?.token;

    if (token) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        userId = decoded.id;
      } catch {
        // Proceed as guest
      }
    }

    // Guest checkout → link or auto-create account
    if (!userId) {
      const { data: existingUser } = await supabase
        .from('users')
        .select('id')
        .eq('email', normalizedEmail)
        .single();

      if (existingUser) {
        userId = existingUser.id;
      } else {
        const nameParts = customer.name.trim().split(' ');
        const firstName = nameParts[0] || 'Customer';
        const lastName = nameParts.slice(1).join(' ') || '';
        const defaultPassword = customer.password && customer.password.length >= 6
          ? customer.password
          : crypto.randomBytes(16).toString('hex');
        const passwordHash = await bcrypt.hash(defaultPassword, 12);

        const { data: newAccount, error: createError } = await supabase
          .from('users')
          .insert({
            email: normalizedEmail,
            password_hash: passwordHash,
            first_name: firstName,
            last_name: lastName,
            phone: customer.phone,
            role: 'customer',
          })
          .select('id')
          .single();

        if (createError) throw createError;

        userId = newAccount.id;
        autoCreatedAccount = true;
      }
    }

    // Validate items & compute authoritative prices from DB
    let subtotal = 0;
    const validatedItems = [];

    for (const item of items) {
      const productId = item.productId || item.product_id;
      const qty = Math.max(1, parseInt(item.quantity, 10) || 1);

      const { data: product, error: productError } = await supabase
        .from('products')
        .select('id, title, price, stock, continue_selling, is_active')
        .eq('id', productId)
        .single();

      if (productError || !product || product.is_active === false) {
        return res.status(400).json({ error: `Product ID ${productId} is no longer available` });
      }

      if (!product.continue_selling && product.stock < qty) {
        return res.status(400).json({
          error: product.stock <= 0
            ? `"${product.title}" is currently out of stock`
            : `Only ${product.stock} unit(s) left for "${product.title}"`,
        });
      }

      let priceModifier = 0;
      const variantId = item.variantId || item.variant_id || null;
      let variantInfo = item.variantLabel || item.variant_info || '';

      if (variantId) {
        const { data: variant } = await supabase
          .from('product_variants')
          .select('id, type, value, price_modifier, stock')
          .eq('id', variantId)
          .eq('product_id', product.id)
          .single();

        if (variant) {
          if (!product.continue_selling && variant.stock > 0 && variant.stock < qty) {
            return res.status(400).json({
              error: `Only ${variant.stock} unit(s) available for "${product.title}" (${variant.value})`,
            });
          }
          priceModifier = Number(variant.price_modifier) || 0;
          if (!variantInfo) {
            variantInfo = `${variant.type === 'color' ? 'Color' : 'Size'}: ${variant.value}`;
          }
        } else {
          // Ignore stale/invalid variant references that no longer exist in DB
          variantInfo = item.variantLabel || item.variant_info || '';
        }
      }

      const validVariantId = variantId && /^\d+$/.test(String(variantId)) ? String(variantId) : '';
      const itemPrice = Math.max(1, Number(product.price) + priceModifier);
      const itemTotal = itemPrice * qty;
      subtotal += itemTotal;

      validatedItems.push({
        product_id: product.id,
        variant_id: validVariantId,
        title: product.title,
        price: itemPrice,
        quantity: qty,
        total: itemTotal,
        image: item.image || '',
        variant_info: variantInfo,
      });
    }

    // Server-side coupon validation (never trust client discount)
    let serverDiscount = 0;
    let appliedCode = '';
    if (couponCode && String(couponCode).trim()) {
      const { data: coupon } = await supabase
        .from('coupons')
        .select('*')
        .ilike('code', String(couponCode).trim())
        .eq('is_active', true)
        .single();

      if (coupon) {
        const notExpired = !coupon.expires_at || new Date(coupon.expires_at) >= new Date();
        const underLimit = !coupon.usage_limit || coupon.used_count < coupon.usage_limit;
        const meetsMin = subtotal >= Number(coupon.min_order || 0);

        if (notExpired && underLimit && meetsMin) {
          if (coupon.type === 'percentage') {
            serverDiscount = (subtotal * Number(coupon.value)) / 100;
            if (coupon.max_discount && serverDiscount > Number(coupon.max_discount)) {
              serverDiscount = Number(coupon.max_discount);
            }
          } else {
            serverDiscount = Number(coupon.value);
          }
          serverDiscount = Math.min(Math.round(serverDiscount), subtotal);
          appliedCode = coupon.code;
        }
      }
    }

    // Load shipping & COD settings
    const settings = await getSettingsMap([
      'free_shipping_threshold',
      'default_shipping_cost',
      'cod_enabled',
      'cod_min_order',
      'cod_max_order',
      'cod_charge',
      'cod_advance_enabled',
      'cod_advance_amount',
      'cod_upi_id',
      'cod_upi_qr_url',
    ]);

    const freeShippingThreshold = parseFloat(settings.free_shipping_threshold ?? '1999');
    const defaultShippingCost = parseFloat(settings.default_shipping_cost ?? '99');
    let shippingCost = subtotal >= freeShippingThreshold ? 0 : defaultShippingCost;

    // Enforce COD rules
    if (paymentMethod === 'cod') {
      if (settings.cod_enabled === '0') {
        return res.status(400).json({ error: 'Cash on Delivery is currently disabled' });
      }
      const codMin = parseFloat(settings.cod_min_order ?? '0');
      const codMax = parseFloat(settings.cod_max_order ?? '100000');
      const codCharge = parseFloat(settings.cod_charge ?? '0');

      if (subtotal < codMin) {
        return res.status(400).json({ error: `Minimum order value for COD is ₹${codMin}` });
      }
      if (codMax > 0 && subtotal > codMax) {
        return res.status(400).json({ error: `Cash on Delivery is available only up to ₹${codMax}. Please pay online.` });
      }
      shippingCost += codCharge;
    }

    const total = Math.max(0, subtotal + shippingCost - serverDiscount);
    const codAdvance = paymentMethod === 'cod'
      ? computeCodAdvanceBreakdown(total, settings)
      : { enabled: false, advanceAmount: 0, remainingCodAmount: 0 };

    if (paymentMethod === 'cod' && codAdvance.enabled) {
      const hasUpi = Boolean((settings.cod_upi_id || '').trim() || (settings.cod_upi_qr_url || '').trim());
      if (!hasUpi) {
        return res.status(400).json({
          error: 'COD advance UPI payment is not configured yet. Please add UPI ID or QR Code in Admin → Payments.',
        });
      }
    }

    const orderNumber = generateOrderNumber();

    const { data: orderId, error: orderError } = await supabase.rpc('create_order', {
      p_user_id: userId,
      p_order_number: orderNumber,
      p_subtotal: subtotal,
      p_shipping_cost: shippingCost,
      p_discount: serverDiscount,
      p_total: total,
      p_payment_method: paymentMethod,
      p_shipping_name: customer.name.trim(),
      p_shipping_email: normalizedEmail,
      p_shipping_phone: customer.phone.trim(),
      p_shipping_address: shippingAddress.address_line1 + (shippingAddress.address_line2 ? `, ${shippingAddress.address_line2}` : ''),
      p_shipping_city: shippingAddress.city.trim(),
      p_shipping_state: (shippingAddress.state || '').trim(),
      p_shipping_postal_code: shippingAddress.postal_code.trim(),
      p_shipping_country: shippingAddress.country || 'India',
      p_notes: String(notes || '').slice(0, 500),
      p_coupon_code: appliedCode,
      p_items: validatedItems,
    });

    if (orderError) throw orderError;

    invalidateCache('products:');

    let userToken = null;
    if (autoCreatedAccount) {
      userToken = jwt.sign(
        { id: userId, email: normalizedEmail, role: 'customer', first_name: customer.name },
        JWT_SECRET,
        { expiresIn: '365d' }
      );
      res.cookie('token', userToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 365 * 24 * 60 * 60 * 1000,
      });
    }

    const accessToken = generateOrderAccessToken(orderNumber, normalizedEmail);

    // Send confirmation email immediately only if COD has no advance payment gate
    if (paymentMethod === 'cod' && !codAdvance.enabled) {
      sendOrderConfirmationEmail({
        to: normalizedEmail,
        orderNumber,
        customerName: customer.name,
        total,
        items: validatedItems,
        paymentMethod,
      }).catch(() => {});
    }

    res.json({
      message: 'Order created successfully',
      orderId,
      orderNumber,
      subtotal,
      shippingCost,
      discount: serverDiscount,
      total,
      paymentMethod,
      codAdvanceRequired: codAdvance.enabled,
      codAdvanceAmount: codAdvance.advanceAmount,
      codRemainingAmount: codAdvance.remainingCodAmount,
      autoCreatedAccount,
      token: userToken,
      accessToken,
    });
  } catch (err) {
    console.error('[Orders] Create error:', err.message);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// POST /api/orders/track — Public order tracking with Order Number + Email/Phone verification
router.post('/track', async (req, res) => {
  try {
    const { orderNumber, contact } = req.body;
    if (!orderNumber || !contact) {
      return res.status(400).json({ error: 'Order number and Email or Phone number are required' });
    }

    const cleanOrderNum = String(orderNumber).trim().replace(/^#/, '').toUpperCase();
    const cleanContact = String(contact).trim().toLowerCase();
    const cleanContactDigits = cleanContact.replace(/\D/g, '').slice(-10);

    const { data: order, error } = await supabase
      .from('orders')
      .select('*')
      .ilike('order_number', cleanOrderNum)
      .single();

    if (error || !order) {
      return res.status(404).json({ error: 'Order not found. Please check your Order Number.' });
    }

    const orderEmail = String(order.shipping_email || '').toLowerCase().trim();
    const orderPhoneDigits = String(order.shipping_phone || '').replace(/\D/g, '').slice(-10);

    const emailMatch = orderEmail && cleanContact === orderEmail;
    const phoneMatch = cleanContactDigits.length >= 10 && orderPhoneDigits === cleanContactDigits;

    if (!emailMatch && !phoneMatch) {
      return res.status(403).json({ error: 'Email or phone number does not match this order.' });
    }

    const { data: items } = await supabase
      .from('order_items')
      .select('id, title, price, quantity, total, image, variant_info')
      .eq('order_id', order.id);

    const enrichedOrder = await attachCodAdvanceDetails(order);

    res.json({
      order: {
        order_number: order.order_number,
        status: order.status,
        payment_method: order.payment_method,
        payment_status: order.payment_status,
        payment_id: order.payment_id,
        cod_advance: enrichedOrder.cod_advance || null,
        courier_tracking: order.courier_tracking,
        subtotal: order.subtotal,
        shipping_cost: order.shipping_cost,
        discount: order.discount,
        total: order.total,
        shipping_city: order.shipping_city,
        shipping_state: order.shipping_state,
        created_at: order.created_at,
        items: items || [],
        timeline: formatOrderTimeline(order),
      },
    });
  } catch (err) {
    console.error('[Orders] Track error:', err.message);
    res.status(500).json({ error: 'Failed to track order' });
  }
});

// GET /api/orders/my-orders — Get current customer's order history
router.get('/my-orders', authenticateToken, async (req, res) => {
  try {
    const { data: orders, error } = await supabase
      .from('order_list_view')
      .select('id, order_number, status, total, payment_method, payment_status, created_at, item_count')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const ordersWithImages = await Promise.all((orders || []).map(async (order) => {
      const { data: firstItem } = await supabase
        .from('order_items')
        .select('image')
        .eq('order_id', order.id)
        .limit(1)
        .single();

      return { ...order, first_item_image: firstItem?.image || '' };
    }));

    res.json({ orders: ordersWithImages });
  } catch (err) {
    console.error('[Orders] My orders error:', err.message);
    res.status(500).json({ error: 'Failed to fetch order history' });
  }
});

// POST /api/orders/:orderNumber/cancel — Customer cancels eligible order
router.post('/:orderNumber/cancel', authenticateToken, async (req, res) => {
  try {
    const { reason = 'Cancelled by customer' } = req.body;
    const { data: order, error } = await supabase
      .from('orders')
      .select('*')
      .eq('order_number', req.params.orderNumber)
      .single();

    if (error || !order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (order.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to cancel this order' });
    }
    if (!['pending', 'confirmed'].includes(order.status)) {
      return res.status(400).json({ error: 'Orders that are already packed or shipped cannot be cancelled online. Please contact support.' });
    }

    const updatedNotes = [order.notes, `[Cancel Reason]: ${String(reason).slice(0, 250)}`].filter(Boolean).join('\n');

    await supabase
      .from('orders')
      .update({
        status: 'cancelled',
        notes: updatedNotes,
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id);

    // Restore product & variant stock
    await restoreOrderStock(order.id);
    invalidateCache('products:');

    res.json({ message: 'Order cancelled successfully', status: 'cancelled' });
  } catch (err) {
    console.error('[Orders] Cancel error:', err.message);
    res.status(500).json({ error: 'Failed to cancel order' });
  }
});

// POST /api/orders/:orderNumber/return-request — Customer requests 7-day return/exchange
router.post('/:orderNumber/return-request', authenticateToken, async (req, res) => {
  try {
    const { type = 'exchange', reason = '', newSize = '' } = req.body;
    const { data: order, error } = await supabase
      .from('orders')
      .select('*')
      .eq('order_number', req.params.orderNumber)
      .single();

    if (error || !order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (order.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }
    if (order.status !== 'delivered') {
      return res.status(400).json({ error: 'Return or exchange can only be requested after delivery' });
    }

    const requestNote = `[${type.toUpperCase()} REQUEST - ${new Date().toISOString().slice(0, 10)}]: ${reason}${newSize ? ` | Requested Size: ${newSize}` : ''}`;
    const updatedNotes = [order.notes, requestNote].filter(Boolean).join('\n');

    await supabase
      .from('orders')
      .update({
        status: 'returned',
        notes: updatedNotes,
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id);

    res.json({ message: 'Your return/exchange request has been submitted. Our team will arrange pickup within 24–48 hours.', status: 'returned' });
  } catch (err) {
    console.error('[Orders] Return request error:', err.message);
    res.status(500).json({ error: 'Failed to submit return request' });
  }
});

// GET /api/orders/:orderNumber — Single order detail (Authorized owner, admin, or valid receipt access token)
router.get('/:orderNumber', async (req, res) => {
  try {
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('*')
      .eq('order_number', req.params.orderNumber)
      .single();

    if (orderError || !order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Verify access
    let authorized = false;
    const authHeader = req.headers['authorization'];
    const jwtToken = (authHeader && authHeader.split(' ')[1]) || req.cookies?.token;
    if (jwtToken) {
      try {
        const decoded = jwt.verify(jwtToken, JWT_SECRET);
        if (decoded.role === 'admin' || decoded.id === order.user_id) {
          authorized = true;
        }
      } catch { /* ignore */ }
    }

    const accessQuery = req.query.access;
    if (!authorized && accessQuery) {
      try {
        const decodedAccess = jwt.verify(String(accessQuery), JWT_SECRET);
        if (decodedAccess.scope === 'order_receipt' && decodedAccess.orderNumber === order.order_number) {
          authorized = true;
        }
      } catch { /* ignore */ }
    }

    const verifyEmail = String(req.query.email || '').toLowerCase().trim();
    if (!authorized && verifyEmail && verifyEmail === String(order.shipping_email || '').toLowerCase().trim()) {
      authorized = true;
    }

    if (!authorized) {
      return res.status(403).json({ error: 'Authentication required to view this order' });
    }

    const { data: items, error: itemsError } = await supabase
      .from('order_items')
      .select('*')
      .eq('order_id', order.id);

    if (itemsError) throw itemsError;

    const enrichedOrder = await attachCodAdvanceDetails(order);

    res.json({
      order: {
        ...enrichedOrder,
        items: items || [],
        timeline: formatOrderTimeline(order),
      },
    });
  } catch (err) {
    console.error('[Orders] Detail error:', err.message);
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

export default router;
