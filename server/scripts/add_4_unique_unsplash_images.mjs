import 'dotenv/config';
import { supabase } from '../config/supabase.js';

const CATEGORY_QUERIES = {
  1: [
    'mens streetwear outfit',
    'mens casual fashion',
    'mens hoodie sweatshirt',
    'menswear editorial',
    'mens pullover sweater',
    'mens trousers chinos',
    'mens fashion lookbook',
    'menswear model studio',
    'mens polo shirt',
    'mens jogger outfit',
  ],
  2: [
    'womens casual fashion',
    'womens cardigan sweater',
    'womens minimalist outfit',
    'womenswear editorial',
    'womens blouse top',
    'womens skirt trousers',
    'womens knitwear fashion',
    'womens fashion studio',
    'womens jumpsuit outfit',
    'womens summer style',
  ],
  3: [
    'mens t-shirt fashion',
    'white t-shirt outfit',
    'black t-shirt streetwear',
    'oversized t-shirt fashion',
    'graphic tee streetwear',
    'casual t-shirt model',
    'cotton crewneck tee',
    't-shirt portrait fashion',
    'womens t-shirt casual',
    'streetwear tee outfit',
  ],
  4: [
    'button down shirt fashion',
    'white oxford shirt',
    'linen shirt fashion',
    'flannel plaid shirt',
    'mens dress shirt',
    'silk blouse fashion',
    'collared shirt outfit',
    'mens casual shirt',
    'striped shirt fashion',
    'chambray shirt outfit',
  ],
  5: [
    'blue denim jeans fashion',
    'black jeans outfit',
    'denim pants streetwear',
    'vintage denim jeans',
    'mens jeans fashion',
    'womens jeans denim',
    'straight leg jeans',
    'denim style outfit',
    'wide leg jeans fashion',
    'skinny jeans fashion',
  ],
  6: [
    'summer dress fashion',
    'midi dress woman',
    'evening dress gown',
    'linen dress outfit',
    'floral maxi dress',
    'cocktail dress fashion',
    'womens fashion dress',
    'satin slip dress',
    'boho dress fashion',
    'black dress editorial',
  ],
  7: [
    'leather handbag fashion',
    'luxury wristwatch minimal',
    'fashion sunglasses editorial',
    'leather belt bag',
    'white sneakers fashion',
    'leather boots fashion',
    'tote bag hat accessories',
    'leather wallet minimal',
    'gold jewelry fashion',
    'crossbody bag fashion',
  ],
  8: [
    'leather jacket fashion',
    'bomber jacket outfit',
    'denim jacket streetwear',
    'wool trench coat',
    'puffer jacket winter',
    'overcoat mens fashion',
    'windbreaker jacket fashion',
    'blazer coat fashion',
    'shearling jacket outfit',
    'parka coat winter',
  ],
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchUnsplashQuery(query, page = 1) {
  const url = `https://unsplash.com/napi/search/photos?query=${encodeURIComponent(query)}&per_page=30&page=${page}`;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'KavyStore/1.0 (https://bykavy.bond)' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        if (res.status === 429) await sleep(1200 * attempt);
        continue;
      }
      const data = await res.json();
      return (data.results || [])
        .filter(
          (item) =>
            item &&
            !item.premium &&
            !item.plus &&
            item.urls?.regular &&
            !item.urls.regular.includes('plus.unsplash.com')
        )
        .map((item) => ({ id: item.id, url: item.urls.regular }));
    } catch {
      await sleep(500);
    }
  }
  return [];
}

async function main() {
  console.log('Fetching active products and existing images from Supabase...');
  const [{ data: products, error: prodErr }, { data: existingImages, error: imgErr }] = await Promise.all([
    supabase.from('products').select('id, title, slug, category_id').eq('is_active', true).order('id'),
    supabase.from('product_images').select('id, product_id, url, position, is_primary'),
  ]);

  if (prodErr) throw prodErr;
  if (imgErr) throw imgErr;

  const usedBaseUrls = new Set();
  const usedPhotoIds = new Set();
  const existingByProduct = new Map();

  for (const img of existingImages || []) {
    const baseUrl = String(img.url || '').split('?')[0];
    usedBaseUrls.add(baseUrl);
    if (!existingByProduct.has(img.product_id)) {
      existingByProduct.set(img.product_id, []);
    }
    existingByProduct.get(img.product_id).push(img);
  }

  const byCategory = new Map();
  for (const p of products || []) {
    const imgs = existingByProduct.get(p.id) || [];
    const existingUnsplash = imgs.filter((i) => String(i.url).includes('images.unsplash.com')).length;
    if (existingUnsplash >= 4) continue;
    const needed = 4 - existingUnsplash;
    if (!byCategory.has(p.category_id)) byCategory.set(p.category_id, []);
    byCategory.get(p.category_id).push({ product: p, existing: imgs, needed });
  }

  let totalNeeded = 0;
  for (const list of byCategory.values()) {
    for (const item of list) totalNeeded += item.needed;
  }
  console.log(`Active products: ${products.length}, Total extra images needed: ${totalNeeded}`);

  if (totalNeeded === 0) {
    console.log('All products already have 4 extra Unsplash images.');
    return;
  }

  for (const [catId, list] of byCategory.entries()) {
    const neededCount = list.reduce((sum, x) => sum + x.needed, 0);
    const queries = CATEGORY_QUERIES[catId] || CATEGORY_QUERIES[1];
    const pool = [];

    console.log(`\nCategory ${catId}: fetching ${neededCount} unique images...`);
    for (let page = 1; page <= 4 && pool.length < neededCount; page++) {
      // Run queries in parallel batches of 5 for speed
      for (let i = 0; i < queries.length && pool.length < neededCount; i += 5) {
        const batchQueries = queries.slice(i, i + 5);
        const batchResults = await Promise.all(batchQueries.map((q) => fetchUnsplashQuery(q, page)));
        for (const items of batchResults) {
          for (const item of items) {
            const baseUrl = item.url.split('?')[0];
            if (usedPhotoIds.has(item.id) || usedBaseUrls.has(baseUrl)) continue;
            usedPhotoIds.add(item.id);
            usedBaseUrls.add(baseUrl);
            pool.push(item.url);
            if (pool.length >= neededCount) break;
          }
          if (pool.length >= neededCount) break;
        }
        await sleep(200);
      }
    }

    if (pool.length < neededCount) {
      throw new Error(`Category ${catId}: only collected ${pool.length}/${neededCount} unique images!`);
    }

    const rowsToInsert = [];
    let cursor = 0;
    for (const { product, existing, needed } of list) {
      const maxPos = existing.reduce((m, i) => Math.max(m, Number(i.position) || 0), -1);
      for (let i = 0; i < needed; i++) {
        const url = pool[cursor++];
        rowsToInsert.push({
          product_id: product.id,
          url,
          alt_text: `${product.title} - View ${existing.length + i + 1}`,
          position: maxPos + 1 + i,
          is_primary: false,
        });
      }
    }

    const { error } = await supabase.from('product_images').insert(rowsToInsert);
    if (error) throw error;
    console.log(`Category ${catId}: inserted ${rowsToInsert.length} unique images into Supabase.`);
  }

  console.log('\nAll categories complete!');
}

main().catch((err) => {
  console.error('Failed:', err);
  process.exit(1);
});
