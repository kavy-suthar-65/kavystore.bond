import { supabase } from '../config/supabase.js';
import { invalidateCache } from './cache.js';

export const COD_PAYMENT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

let cachedClockOffsetMs = 0;
let clockSyncedAt = 0;
const CLOCK_SYNC_TTL_MS = 5 * 60 * 1000;

/**
 * Resolve current UTC timestamp synchronized with Supabase's server clock
 * so local machine clock skew cannot prematurely expire payment sessions.
 */
export async function getDbNowMs() {
  if (clockSyncedAt > 0 && Date.now() - clockSyncedAt < CLOCK_SYNC_TTL_MS) {
    return Date.now() + cachedClockOffsetMs;
  }
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (supabaseUrl && serviceKey) {
    try {
      const res = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/rest/v1/`, {
        method: 'HEAD',
        headers: { apikey: serviceKey },
      });
      const dateHeader = res.headers.get('date');
      const serverMs = dateHeader ? Date.parse(dateHeader) : NaN;
      if (Number.isFinite(serverMs)) {
        cachedClockOffsetMs = serverMs - Date.now();
        clockSyncedAt = Date.now();
        return Date.now() + cachedClockOffsetMs;
      }
    } catch {
      // Fallback to local clock if network sync fails
    }
  }
  return Date.now();
}

export function getCodPaymentExpiry(order, nowMs = Date.now()) {
  const createdMs = order?.created_at ? new Date(order.created_at).getTime() : nowMs;
  const baseMs = Number.isFinite(createdMs) ? createdMs : nowMs;
  const expiresAtMs = baseMs + COD_PAYMENT_WINDOW_MS;
  const remainingMs = Math.max(0, expiresAtMs - nowMs);
  return {
    expiresAt: new Date(expiresAtMs).toISOString(),
    expiresInSeconds: Math.ceil(remainingMs / 1000),
    isExpired: remainingMs <= 0,
  };
}

/**
 * Auto-cancel a pending COD order if its 10-minute payment window has elapsed.
 */
export async function expireCodOrderIfTimedOut(order) {
  if (!order || order.payment_method !== 'cod' || order.status !== 'pending' || order.payment_status !== 'pending') {
    return false;
  }
  const nowMs = await getDbNowMs();
  const { isExpired } = getCodPaymentExpiry(order, nowMs);
  if (!isExpired) return false;

  const { data: existingAdv } = await supabase
    .from('payments')
    .select('id')
    .eq('order_id', order.id)
    .eq('gateway', 'cod_upi_advance')
    .limit(1);

  if (existingAdv && existingAdv.length > 0) {
    return false;
  }

  const updatedNotes = [order.notes, '[Auto-Closed: ₹199 COD advance payment expired after 10 minutes]']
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
  return true;
}

/**
 * Compute COD advance payment and remaining cash-on-delivery balance.
 */
export function computeCodAdvanceBreakdown(totalAmount, settings = {}) {
  const enabled = settings.cod_advance_enabled !== '0';
  const rawAdvance = settings.cod_advance_amount !== undefined && settings.cod_advance_amount !== ''
    ? Number(settings.cod_advance_amount)
    : 199;
  const configuredAdvance = Number.isFinite(rawAdvance) ? Math.max(0, rawAdvance) : 199;
  const total = Math.max(0, Number(totalAmount) || 0);
  const advanceAmount = enabled && configuredAdvance > 0 ? Math.min(configuredAdvance, total) : 0;
  const remainingCodAmount = Math.max(0, total - advanceAmount);

  return {
    enabled: enabled && advanceAmount > 0,
    configuredAdvance,
    advanceAmount,
    remainingCodAmount,
  };
}

/**
 * Build NPCI-compliant UPI payment URI for QR generation and mobile app deep-links.
 */
export function buildUpiPaymentUri({ upiId, upiName, amount, orderNumber }) {
  const cleanUpi = String(upiId || '').trim();
  if (!cleanUpi) return '';

  const params = new URLSearchParams({
    pa: cleanUpi,
    pn: String(upiName || 'KavyStore').trim() || 'KavyStore',
    am: Number(amount || 0).toFixed(2),
    cu: 'INR',
    tn: `COD Advance ${orderNumber}`,
  });
  return `upi://pay?${params.toString()}`;
}

/**
 * Parse raw_response safely from a payments row.
 */
function parseRawResponse(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

/**
 * Attach `cod_advance` metadata from the `payments` table onto one or many orders.
 */
export async function attachCodAdvanceDetails(orderOrList) {
  const isArray = Array.isArray(orderOrList);
  const list = isArray ? orderOrList : (orderOrList ? [orderOrList] : []);
  if (list.length === 0) return orderOrList;

  const codIds = list
    .filter((o) => o && o.id && String(o.payment_method || '').toLowerCase() === 'cod')
    .map((o) => o.id);

  if (codIds.length === 0) {
    return isArray ? list : list[0];
  }

  const { data: paymentRows } = await supabase
    .from('payments')
    .select('order_id, gateway_payment_id, amount, status, raw_response, created_at')
    .in('order_id', codIds)
    .eq('gateway', 'cod_upi_advance')
    .order('created_at', { ascending: false });

  const byOrderId = new Map();
  for (const row of paymentRows || []) {
    if (byOrderId.has(row.order_id)) continue;
    const meta = parseRawResponse(row.raw_response);
    const advancePaid = Number(meta.advance_amount ?? row.amount ?? 0);
    byOrderId.set(row.order_id, {
      advance_paid: advancePaid,
      cod_balance: meta.cod_balance !== undefined ? Number(meta.cod_balance) : null,
      utr: row.gateway_payment_id || meta.utr || '',
      upi_id: meta.upi_id || '',
      status: row.status || 'paid',
      submitted_at: meta.submitted_at || row.created_at || null,
    });
  }

  const enriched = list.map((ord) => {
    if (!ord) return ord;
    const adv = byOrderId.get(ord.id) || null;
    if (!adv) return ord;
    const computedBalance = adv.cod_balance !== null
      ? adv.cod_balance
      : Math.max(0, Number(ord.total || 0) - adv.advance_paid);
    return {
      ...ord,
      cod_advance: {
        ...adv,
        cod_balance: computedBalance,
      },
    };
  });

  return isArray ? enriched : enriched[0];
}

/**
 * Restore product and variant stock when an order is cancelled.
 */
export async function restoreOrderStock(orderId) {
  const { data: items } = await supabase
    .from('order_items')
    .select('product_id, variant_id, quantity')
    .eq('order_id', orderId);

  for (const item of items || []) {
    const qty = Number(item.quantity) || 0;
    if (!qty) continue;

    if (item.product_id) {
      const { data: prod } = await supabase
        .from('products')
        .select('stock')
        .eq('id', item.product_id)
        .single();
      if (prod) {
        await supabase
          .from('products')
          .update({ stock: (Number(prod.stock) || 0) + qty })
          .eq('id', item.product_id);
      }
    }

    if (item.variant_id) {
      const { data: variant } = await supabase
        .from('product_variants')
        .select('stock')
        .eq('id', item.variant_id)
        .single();
      if (variant) {
        await supabase
          .from('product_variants')
          .update({ stock: (Number(variant.stock) || 0) + qty })
          .eq('id', item.variant_id);
      }
    }
  }
}
