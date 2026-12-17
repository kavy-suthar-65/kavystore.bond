import { Router } from 'express';
import { supabase } from '../config/supabase.js';
import { cached } from '../utils/cache.js';

const router = Router();
const SETTINGS_TTL = 2 * 60 * 1000; // 2 minutes

const SAFE_PAYMENT_KEYS = new Set([
  'razorpay_enabled',
  'razorpay_mode',
  'cashfree_enabled',
  'cashfree_env',
  'phonepe_enabled',
  'phonepe_env',
  'cod_enabled',
  'cod_min_order',
  'cod_max_order',
  'cod_charge',
  'cod_advance_enabled',
  'cod_advance_amount',
  'cod_upi_id',
  'cod_upi_name',
  'cod_upi_qr_url',
]);

// GET /api/settings & /api/settings/public — Public settings (no auth required)
const getPublicSettings = async (req, res) => {
  try {
    const { data: settings, error } = await supabase
      .from('settings')
      .select('key, value, group_name')
      .in('group_name', ['general', 'social', 'seo', 'theme', 'shipping', 'announcement', 'payment']);

    if (error) throw error;

    const grouped = {};
    for (const s of (settings || [])) {
      // Never expose secret API keys publicly
      if (s.group_name === 'payment' && !SAFE_PAYMENT_KEYS.has(s.key)) {
        continue;
      }
      if (!grouped[s.group_name]) grouped[s.group_name] = {};
      grouped[s.group_name][s.key] = s.value;
    }

    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    res.json({ settings: grouped });
  } catch (err) {
    console.error('[Settings] Public error:', err.message);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
};

router.get('/', getPublicSettings);
router.get('/public', getPublicSettings);

// GET /api/settings/reviews — Approved reviews for homepage
router.get('/reviews', async (req, res) => {
  try {
    const limitNum = parseInt(req.query.limit || 8);
    const reviews = await cached(`settings:reviews:${limitNum}`, SETTINGS_TTL, async () => {
      const { data, error } = await supabase
        .from('approved_reviews_view')
        .select('*')
        .order('rating', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(limitNum);

      if (error) throw error;
      return data || [];
    });

    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({ reviews });
  } catch (err) {
    console.error('[Settings] Reviews error:', err.message);
    res.status(500).json({ error: 'Failed to fetch reviews' });
  }
});

// GET /api/settings/page/:slug — Get CMS page by slug
router.get('/page/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    const page = await cached(`settings:page:${slug}`, SETTINGS_TTL, async () => {
      const { data, error } = await supabase
        .from('pages')
        .select('id, title, slug, content, meta_title, meta_description')
        .eq('slug', slug)
        .eq('is_published', true)
        .single();

      if (error || !data) return null;
      return data;
    });

    if (!page) {
      return res.status(404).json({ error: 'Page not found' });
    }

    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({ page });
  } catch (err) {
    console.error('[Settings] Page error:', err.message);
    res.status(500).json({ error: 'Failed to fetch page' });
  }
});

export default router;
