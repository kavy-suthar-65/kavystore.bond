import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { supabase } from '../config/supabase.js';
import { invalidateCache } from '../utils/cache.js';
import { sendOrderStatusEmail } from '../services/email.js';
import { attachCodAdvanceDetails } from '../utils/codAdvance.js';

const router = Router();

// Protect ALL admin routes with requireAdmin middleware
router.use(requireAdmin);

// ─── 1. Dashboard Analytics ──────────────────────────────────
router.get('/analytics', async (req, res) => {
  try {
    const { data, error } = await supabase.rpc('get_admin_analytics');

    if (error) throw error;

    res.json(data);
  } catch (err) {
    console.error('[Admin] Analytics error:', err.message);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

// ─── 2. Product Management (CRUD + Bulk) ────────────────────
router.get('/products', async (req, res) => {
  try {
    const { data: products, error } = await supabase
      .from('admin_product_view')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json({ products: products || [] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

router.get('/products/:id', async (req, res) => {
  try {
    const { data: product, error: productError } = await supabase
      .from('admin_product_view')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (productError || !product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const { data: images } = await supabase
      .from('product_images')
      .select('url')
      .eq('product_id', product.id)
      .order('position', { ascending: true });

    const { data: variants } = await supabase
      .from('product_variants')
      .select('*')
      .eq('product_id', product.id);

    res.json({
      product: {
        ...product,
        images: (images || []).map(i => i.url),
        variants: variants || [],
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

router.post('/products', async (req, res) => {
  try {
    const {
      title, slug, description, price, compare_at_price, category_id, collection_id,
      sku, stock, is_featured, is_active = true, tags = '', meta_title = '', meta_description = '',
      images = [], variants = [],
    } = req.body;

    const baseSlug = (slug || title).toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/[\s_]+/g, '-');
    const slugValue = `${baseSlug}-${Date.now().toString().slice(-4)}`;

    const { data: product, error } = await supabase
      .from('products')
      .insert({
        title,
        slug: slugValue,
        description: description || '',
        price,
        compare_at_price: compare_at_price || null,
        category_id: category_id || null,
        collection_id: collection_id || null,
        sku: sku || '',
        stock: stock || 0,
        is_featured: !!is_featured,
        is_active: !!is_active,
        tags: tags || '',
        meta_title: meta_title || '',
        meta_description: meta_description || '',
      })
      .select('id')
      .single();

    if (error) throw error;

    const productId = product.id;

    // Add images
    if (Array.isArray(images) && images.length > 0) {
      const imageRows = images.map((imgUrl, i) => ({
        product_id: productId,
        url: typeof imgUrl === 'string' ? imgUrl : imgUrl.url,
        is_primary: i === 0,
        position: i,
      }));
      await supabase.from('product_images').insert(imageRows);
    }

    // Add variants
    if (Array.isArray(variants) && variants.length > 0) {
      const variantRows = variants
        .filter((v) => v.value && String(v.value).trim())
        .map((v) => ({
          product_id: productId,
          name: v.name || v.value,
          type: v.type || 'size',
          value: String(v.value).trim(),
          price_modifier: Number(v.price_modifier) || 0,
          stock: parseInt(v.stock, 10) || 0,
          sku: v.sku || '',
        }));
      if (variantRows.length > 0) {
        await supabase.from('product_variants').insert(variantRows);
      }
    }

    invalidateCache('products:');
    invalidateCache('categories:');
    invalidateCache('collections:');
    res.json({ message: 'Product created successfully', productId });
  } catch (err) {
    console.error('[Admin] Create product error:', err.message);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

router.put('/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title, price, compare_at_price, category_id, collection_id, sku, stock,
      is_featured, is_active, description, tags, meta_title, meta_description,
      images, variants,
    } = req.body;

    const updates = {
      title,
      price,
      compare_at_price: compare_at_price || null,
      category_id: category_id || null,
      sku: sku || '',
      stock: stock || 0,
      is_featured: !!is_featured,
      is_active: is_active !== undefined ? !!is_active : true,
      description: description || '',
      updated_at: new Date().toISOString(),
    };
    if (collection_id !== undefined) updates.collection_id = collection_id || null;
    if (tags !== undefined) updates.tags = tags || '';
    if (meta_title !== undefined) updates.meta_title = meta_title || '';
    if (meta_description !== undefined) updates.meta_description = meta_description || '';

    const { error } = await supabase
      .from('products')
      .update(updates)
      .eq('id', id);

    if (error) throw error;

    // Sync images if provided
    if (Array.isArray(images)) {
      await supabase.from('product_images').delete().eq('product_id', id);
      if (images.length > 0) {
        const imageRows = images.map((imgUrl, i) => ({
          product_id: Number(id),
          url: typeof imgUrl === 'string' ? imgUrl : imgUrl.url,
          is_primary: i === 0,
          position: i,
        }));
        await supabase.from('product_images').insert(imageRows);
      }
    }

    // Sync variants if provided
    if (Array.isArray(variants)) {
      await supabase.from('product_variants').delete().eq('product_id', id);
      const variantRows = variants
        .filter((v) => v.value && String(v.value).trim())
        .map((v) => ({
          product_id: Number(id),
          name: v.name || v.value,
          type: v.type || 'size',
          value: String(v.value).trim(),
          price_modifier: Number(v.price_modifier) || 0,
          stock: parseInt(v.stock, 10) || 0,
          sku: v.sku || '',
        }));
      if (variantRows.length > 0) {
        await supabase.from('product_variants').insert(variantRows);
      }
    }

    invalidateCache('products:');
    invalidateCache('categories:');
    invalidateCache('collections:');
    res.json({ message: 'Product updated successfully' });
  } catch (err) {
    console.error('[Admin] Update product error:', err.message);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

router.delete('/products/:id', async (req, res) => {
  try {
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', req.params.id);

    if (error) throw error;

    invalidateCache('products:');
    invalidateCache('categories:');
    res.json({ message: 'Product deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

router.post('/products/bulk-delete', async (req, res) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids)) return res.status(400).json({ error: 'Product IDs required' });

    const { error } = await supabase
      .from('products')
      .delete()
      .in('id', ids);

    if (error) throw error;

    invalidateCache('products:');
    invalidateCache('categories:');
    res.json({ message: `${ids.length} products deleted` });
  } catch (err) {
    res.status(500).json({ error: 'Bulk delete failed' });
  }
});

// ─── 3. Order Management ────────────────────────────────────
router.get('/orders', async (req, res) => {
  try {
    const { data: orders, error } = await supabase
      .from('order_list_view')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const enrichedOrders = await attachCodAdvanceDetails(orders || []);
    res.json({ orders: enrichedOrders });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

router.get('/orders/:id', async (req, res) => {
  try {
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (orderError || !order) return res.status(404).json({ error: 'Order not found' });

    const { data: items } = await supabase
      .from('order_items')
      .select('*')
      .eq('order_id', order.id);

    const enrichedOrder = await attachCodAdvanceDetails(order);
    res.json({ order: { ...enrichedOrder, items: items || [] } });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch order details' });
  }
});

router.put('/orders/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      status,
      payment_status,
      courier_tracking,
      shipping_name,
      shipping_email,
      shipping_phone,
      shipping_address,
      shipping_city,
      shipping_state,
      shipping_postal_code,
      notes,
    } = req.body;

    // Build update object with only provided fields
    const updates = { updated_at: new Date().toISOString() };
    if (status !== undefined) updates.status = status;
    if (payment_status !== undefined) updates.payment_status = payment_status;
    if (courier_tracking !== undefined) updates.courier_tracking = courier_tracking;
    if (shipping_name !== undefined) updates.shipping_name = shipping_name;
    if (shipping_email !== undefined) updates.shipping_email = shipping_email;
    if (shipping_phone !== undefined) updates.shipping_phone = shipping_phone;
    if (shipping_address !== undefined) updates.shipping_address = shipping_address;
    if (shipping_city !== undefined) updates.shipping_city = shipping_city;
    if (shipping_state !== undefined) updates.shipping_state = shipping_state;
    if (shipping_postal_code !== undefined) updates.shipping_postal_code = shipping_postal_code;
    if (notes !== undefined) updates.notes = notes;

    const { data: existingOrder } = await supabase
      .from('orders')
      .select('order_number, status, shipping_email, courier_tracking')
      .eq('id', id)
      .single();

    const { error } = await supabase
      .from('orders')
      .update(updates)
      .eq('id', id);

    if (error) throw error;

    if (existingOrder && (status !== existingOrder.status || (courier_tracking && courier_tracking !== existingOrder.courier_tracking))) {
      sendOrderStatusEmail({
        to: shipping_email || existingOrder.shipping_email,
        orderNumber: existingOrder.order_number,
        status: status || existingOrder.status,
        trackingNumber: courier_tracking || existingOrder.courier_tracking,
      }).catch(() => {});
    }

    res.json({ message: 'Order updated successfully' });
  } catch (err) {
    console.error('[Admin] Update order error:', err.message);
    res.status(500).json({ error: 'Failed to update order' });
  }
});

router.put('/orders/:id/status', async (req, res) => {
  try {
    const { status, courier_tracking } = req.body;

    const allowedStatuses = ['pending','confirmed','packed','shipped','out_for_delivery','delivered','cancelled','returned','refunded'];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid order status' });
    }

    const updates = { status, updated_at: new Date().toISOString() };
    if (courier_tracking) updates.courier_tracking = courier_tracking;

    const { error } = await supabase
      .from('orders')
      .update(updates)
      .eq('id', req.params.id);

    if (error) throw error;

    res.json({ message: `Order status updated to ${status}` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

// ─── 4. Customer Management ────────────────────────────────
router.get('/customers', async (req, res) => {
  try {
    const { data: customers, error } = await supabase
      .from('customer_list_view')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json({ customers: customers || [] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
});

router.put('/customers/:id/block', async (req, res) => {
  try {
    const { is_blocked } = req.body;

    const { error } = await supabase
      .from('users')
      .update({ is_blocked: !!is_blocked })
      .eq('id', req.params.id);

    if (error) throw error;

    res.json({ message: `Customer ${is_blocked ? 'blocked' : 'unblocked'}` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update customer status' });
  }
});

// ─── 5. Settings & Theme Customization ──────────────────────
router.get('/settings', async (req, res) => {
  try {
    const { data: settings, error } = await supabase
      .from('settings')
      .select('key, value, group_name');

    if (error) throw error;

    res.json({ settings: settings || [] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

router.post('/settings', async (req, res) => {
  try {
    const { settings } = req.body; // array of { key, value, group_name }
    if (!Array.isArray(settings) || settings.length === 0) {
      return res.status(400).json({ error: 'Settings array is required' });
    }

    // Upsert settings in Supabase
    const rows = settings
      .filter((s) => s && typeof s.key === 'string' && s.key.trim())
      .map((s) => ({
        key: s.key.trim(),
        value: s.value !== undefined && s.value !== null ? String(s.value) : '',
        group_name: s.group_name || 'general',
      }));

    if (rows.length === 0) {
      return res.status(400).json({ error: 'No valid settings provided' });
    }

    const { error } = await supabase
      .from('settings')
      .upsert(rows, { onConflict: 'key' });

    if (error) throw error;

    invalidateCache('settings:');
    res.json({ message: 'Settings saved successfully', settings: rows });
  } catch (err) {
    console.error('[Admin] Save settings error:', err.message);
    res.status(500).json({ error: 'Failed to save settings' });
  }
});

// ─── 6. CMS Pages Management ────────────────────────────────
router.get('/pages', async (req, res) => {
  try {
    const { data: pages, error } = await supabase
      .from('pages')
      .select('*')
      .order('title', { ascending: true });

    if (error) throw error;

    res.json({ pages: pages || [] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch CMS pages' });
  }
});

router.put('/pages/:id', async (req, res) => {
  try {
    const { content, meta_title, meta_description, is_published } = req.body;

    const { error } = await supabase
      .from('pages')
      .update({
        content: content || '',
        meta_title: meta_title || '',
        meta_description: meta_description || '',
        is_published: !!is_published,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id);

    if (error) throw error;

    invalidateCache('settings:page:');
    res.json({ message: 'CMS page updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update CMS page' });
  }
});

// ─── 7. Coupons Management ──────────────────────────────────
router.get('/coupons', async (req, res) => {
  try {
    const { data, error } = await supabase.from('coupons').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ coupons: data || [] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch coupons' });
  }
});

router.post('/coupons', async (req, res) => {
  try {
    const { code, type = 'percentage', value, min_order = 0, max_discount = null, usage_limit = null, expires_at = null, is_active = true } = req.body;
    if (!code || !value) return res.status(400).json({ error: 'Coupon code and value are required' });

    const { data, error } = await supabase
      .from('coupons')
      .insert({
        code: String(code).trim().toUpperCase(),
        type,
        value: Number(value),
        min_order: Number(min_order) || 0,
        max_discount: max_discount ? Number(max_discount) : null,
        usage_limit: usage_limit ? parseInt(usage_limit, 10) : null,
        expires_at: expires_at || null,
        is_active: !!is_active,
      })
      .select('*')
      .single();

    if (error) throw error;
    res.status(201).json({ coupon: data, message: 'Coupon created' });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to create coupon' });
  }
});

router.put('/coupons/:id', async (req, res) => {
  try {
    const { code, type, value, min_order, max_discount, usage_limit, expires_at, is_active } = req.body;
    const { error } = await supabase
      .from('coupons')
      .update({
        code: code ? String(code).trim().toUpperCase() : undefined,
        type,
        value: value !== undefined ? Number(value) : undefined,
        min_order: min_order !== undefined ? Number(min_order) : undefined,
        max_discount: max_discount ? Number(max_discount) : null,
        usage_limit: usage_limit ? parseInt(usage_limit, 10) : null,
        expires_at: expires_at || null,
        is_active: is_active !== undefined ? !!is_active : undefined,
      })
      .eq('id', req.params.id);

    if (error) throw error;
    res.json({ message: 'Coupon updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update coupon' });
  }
});

router.delete('/coupons/:id', async (req, res) => {
  try {
    const { error } = await supabase.from('coupons').delete().eq('id', req.params.id);
    if (error) throw error;
    res.json({ message: 'Coupon deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete coupon' });
  }
});

// ─── 8. Categories & Collections Management ─────────────────
router.get('/categories', async (req, res) => {
  try {
    const { data, error } = await supabase.from('category_list_view').select('*').order('position', { ascending: true });
    if (error) throw error;
    res.json({ categories: data || [] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

router.post('/categories', async (req, res) => {
  try {
    const { name, slug, description = '', image = '', position = 0 } = req.body;
    if (!name) return res.status(400).json({ error: 'Category name is required' });
    const cleanSlug = (slug || name).toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/[\s_]+/g, '-');

    const { data, error } = await supabase
      .from('categories')
      .insert({ name: name.trim(), slug: cleanSlug, description, image, position: parseInt(position, 10) || 0 })
      .select('*')
      .single();

    if (error) throw error;
    invalidateCache('categories:');
    res.status(201).json({ category: data, message: 'Category created' });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to create category' });
  }
});

router.delete('/categories/:id', async (req, res) => {
  try {
    const { error } = await supabase.from('categories').delete().eq('id', req.params.id);
    if (error) throw error;
    invalidateCache('categories:');
    res.json({ message: 'Category deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

router.get('/collections', async (req, res) => {
  try {
    const { data, error } = await supabase.from('collections').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ collections: data || [] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch collections' });
  }
});

router.post('/collections', async (req, res) => {
  try {
    const { name, slug, description = '', image = '' } = req.body;
    if (!name) return res.status(400).json({ error: 'Collection name is required' });
    const cleanSlug = (slug || name).toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/[\s_]+/g, '-');

    const { data, error } = await supabase
      .from('collections')
      .insert({ name: name.trim(), slug: cleanSlug, description, image })
      .select('*')
      .single();

    if (error) throw error;
    invalidateCache('collections:');
    res.status(201).json({ collection: data, message: 'Collection created' });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to create collection' });
  }
});

router.delete('/collections/:id', async (req, res) => {
  try {
    const { error } = await supabase.from('collections').delete().eq('id', req.params.id);
    if (error) throw error;
    invalidateCache('collections:');
    res.json({ message: 'Collection deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete collection' });
  }
});

// ─── 9. Reviews Moderation ──────────────────────────────────
router.get('/reviews', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('reviews')
      .select('id, product_id, user_name, rating, comment, is_approved, created_at, products(title, slug)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ reviews: data || [] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch reviews' });
  }
});

router.put('/reviews/:id', async (req, res) => {
  try {
    const { is_approved } = req.body;
    const { error } = await supabase
      .from('reviews')
      .update({ is_approved: !!is_approved })
      .eq('id', req.params.id);
    if (error) throw error;
    invalidateCache('products:');
    invalidateCache('settings:reviews');
    res.json({ message: `Review ${is_approved ? 'approved' : 'hidden'}` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update review' });
  }
});

router.delete('/reviews/:id', async (req, res) => {
  try {
    const { error } = await supabase.from('reviews').delete().eq('id', req.params.id);
    if (error) throw error;
    invalidateCache('products:');
    invalidateCache('settings:reviews');
    res.json({ message: 'Review deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete review' });
  }
});

// ─── 10. Contact Messages & Newsletter Subscribers ──────────
router.get('/messages', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('contact_messages')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) return res.json({ messages: [] });
    res.json({ messages: data || [] });
  } catch {
    res.json({ messages: [] });
  }
});

router.put('/messages/:id', async (req, res) => {
  try {
    const { status } = req.body;
    const { error } = await supabase.from('contact_messages').update({ status }).eq('id', req.params.id);
    if (error) throw error;
    res.json({ message: 'Status updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update message status' });
  }
});

router.get('/subscribers', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('newsletter_subscribers')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) return res.json({ subscribers: [] });
    res.json({ subscribers: data || [] });
  } catch {
    res.json({ subscribers: [] });
  }
});

// ─── 11. Database Backups (Snapshot + Supabase) ─────────────
router.post('/backups', async (req, res) => {
  const filename = `supabase-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
  res.json({
    message: 'Database backups are managed by Supabase. Visit your Supabase Dashboard → Database → Backups.',
    info: 'Supabase automatically manages point-in-time recovery and daily backups.',
    backup: { filename, created_at: new Date().toISOString() },
  });
});

router.get('/backups', (req, res) => {
  res.json({
    backups: [],
    message: 'Backups are managed by Supabase. Visit Dashboard → Database → Backups.',
  });
});

export default router;
