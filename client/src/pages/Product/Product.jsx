import { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api, formatPrice, formatDate, calcDiscount, getImageUrl } from '../../utils/api';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useWishlist } from '../../context/WishlistContext';
import { useToast } from '../../components/Toast/Toast';
import { usePageMeta } from '../../utils/seo';
import Skeleton from '../../components/Skeleton/Skeleton';
import './Product.css';

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', '4XL'];

const COLOR_HEX_MAP = {
  black: '#111111',
  charcoal: '#3f3f46',
  'charcoal gray': '#3f3f46',
  gray: '#9ca3af',
  grey: '#9ca3af',
  'light gray': '#d4d4d8',
  white: '#ffffff',
  ivory: '#faf8f5',
  cream: '#f3ede2',
  beige: '#e5d3b3',
  sand: '#d9c5a0',
  khaki: '#c3b091',
  brown: '#6b4423',
  tobacco: '#784826',
  camel: '#c19a6b',
  navy: '#1e293b',
  blue: '#2563eb',
  indigo: '#312e81',
  denim: '#4a6b8c',
  olive: '#556b2f',
  green: '#15803d',
  sage: '#87a38d',
  red: '#b91c1c',
  burgundy: '#7f1d1d',
  maroon: '#6b1d2f',
  pink: '#ec4899',
  purple: '#7e22ce',
  yellow: '#eab308',
  mustard: '#d97706',
  orange: '#ea580c',
  rust: '#9a3412',
};

function resolveColorHex(value) {
  if (!value) return '#3f3f46';
  const key = String(value).toLowerCase().trim();
  if (COLOR_HEX_MAP[key]) return COLOR_HEX_MAP[key];
  for (const [name, hex] of Object.entries(COLOR_HEX_MAP)) {
    if (key.includes(name)) return hex;
  }
  return null;
}

export function sortSizeVariants(variants) {
  if (!variants || variants.length === 0) return [];
  return variants.slice().sort((a, b) => {
    const idxA = SIZE_ORDER.indexOf(String(a.value).toUpperCase().trim());
    const idxB = SIZE_ORDER.indexOf(String(b.value).toUpperCase().trim());
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    const numA = parseInt(a.value, 10);
    const numB = parseInt(b.value, 10);
    if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
    return String(a.value).localeCompare(String(b.value));
  });
}

export function getSizePrice(basePrice, sizeValue, variant) {
  const base = Number(basePrice) || 0;
  if (variant && variant.price_modifier && Number(variant.price_modifier) !== 0) {
    return Math.max(1, base + Number(variant.price_modifier));
  }
  return base;
}

const RECENT_KEY = 'kavy_recently_viewed';
function recordRecentlyViewed(product) {
  if (!product?.slug) return;
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    let list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) list = [];
    list = list.filter((p) => p.slug !== product.slug);
    list.unshift({
      id: product.id,
      slug: product.slug,
      title: product.title,
      price: product.price,
      compare_at_price: product.compare_at_price,
      primary_image: product.primary_image,
      secondary_image: product.secondary_image,
      stock: product.stock,
      category_name: product.category_name,
      avg_rating: product.avg_rating,
      review_count: product.review_count,
    });
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 8)));
  } catch { /* ignore */ }
}

function getRecentlyViewed(excludeSlug) {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((p) => p.slug !== excludeSlug).slice(0, 4) : [];
  } catch {
    return [];
  }
}

export default function Product() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { user } = useAuth();
  const { siteName } = useTheme();
  const brandName = (siteName || 'KavyStore').trim();
  const { isWishlisted: checkWishlisted, toggleWishlist } = useWishlist();
  const toast = useToast();

  const [productData, setProductData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState('');
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [zoomScale, setZoomScale] = useState(1);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const imgWrapRef = useRef(null);
  const thumbsRef = useRef(null);
  const [activeTab, setActiveTab] = useState('details');
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [pincode, setPincode] = useState('');
  const [pincodeInfo, setPincodeInfo] = useState(null);
  const [recentlyViewed, setRecentlyViewed] = useState([]);

  // Review form state
  const [reviews, setReviews] = useState([]);
  const [reviewName, setReviewName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const isWishlisted = checkWishlisted(slug);

  const handleToggleWishlist = () => {
    const added = toggleWishlist(slug);
    if (added) {
      toast.success(`${productData?.product?.title || 'Product'} added to Wishlist!`);
    } else {
      toast.info(`${productData?.product?.title || 'Product'} removed from Wishlist`);
    }
  };

  useEffect(() => {
    async function loadProduct() {
      setLoading(true);
      setSelectedSize('');
      setSelectedColor('');
      setSelectedVariant(null);
      setQuantity(1);
      setZoomScale(1);
      setActiveTab('details');
      setPincodeInfo(null);
      try {
        const res = await api.get(`/products/${slug}`);
        setProductData(res);
        const p = res.product;
        setReviews(p.reviews || []);
        recordRecentlyViewed(p);
        setRecentlyViewed(getRecentlyViewed(slug));

        if (p.images && p.images.length > 0) {
          const primary = p.images.find((img) => (typeof img === 'object' ? img.is_primary : false)) || p.images[0];
          const primaryUrl = typeof primary === 'string' ? primary : (primary?.url || p.primary_image);
          setSelectedImage(getImageUrl(primaryUrl));
        } else if (p.primary_image) {
          setSelectedImage(getImageUrl(p.primary_image));
        }

        if (p.variants && p.variants.length > 0) {
          const sizes = sortSizeVariants(p.variants.filter((v) => v.type === 'size'));
          const firstAvailableSize = sizes.find((v) => v.stock === undefined || v.stock === null || v.stock > 0) || sizes[0];
          if (firstAvailableSize) {
            setSelectedSize(firstAvailableSize.value);
            setSelectedVariant(firstAvailableSize);
          }
          const colors = p.variants.filter((v) => v.type === 'color');
          if (colors[0]) {
            setSelectedColor(colors[0].value);
          }
        }
      } catch (err) {
        console.error('Failed to load product:', err);
      } finally {
        setLoading(false);
      }
    }

    loadProduct();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [slug]);

  useEffect(() => {
    if (user && !reviewName) {
      setReviewName([user.first_name, user.last_name].filter(Boolean).join(' '));
    }
  }, [user]);

  const jsonLd = useMemo(() => {
    const p = productData?.product;
    if (!p) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: p.title,
      url: `https://bykavy.bond/product/${p.slug}`,
      brand: {
        '@type': 'Brand',
        name: brandName,
      },
      image: getImageUrl(p.primary_image),
      description: p.description || p.title,
      sku: p.sku || undefined,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: p.price,
        availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      },
    };
  }, [productData, brandName]);

  usePageMeta({
    title: productData?.product ? `${productData.product.meta_title || productData.product.title} — ${brandName}` : `Product — ${brandName}`,
    description: productData?.product?.meta_description || productData?.product?.description?.slice(0, 155),
    jsonLd,
  });

  useEffect(() => {
    const el = imgWrapRef.current;
    if (!el) return;

    const onWheel = (e) => {
      e.preventDefault();
      setZoomScale((prev) => {
        const step = 0.3;
        let next = e.deltaY < 0 ? prev + step : prev - step;
        if (next < 1) next = 1;
        if (next > 4) next = 4;
        return Number(next.toFixed(2));
      });
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
    };
  }, [loading, selectedImage]);

  const galleryImages = useMemo(() => {
    const p = productData?.product;
    if (!p) return [];
    const list = [];
    const seen = new Set();
    const rawList = Array.isArray(p.images) && p.images.length > 0
      ? p.images
      : (p.primary_image ? [{ url: p.primary_image, alt_text: p.title, is_primary: true }] : []);

    for (let i = 0; i < rawList.length; i++) {
      const img = rawList[i];
      const rawUrl = typeof img === 'string' ? img : (img?.url || img?.src || '');
      if (!rawUrl) continue;
      const resolvedUrl = getImageUrl(rawUrl);
      if (seen.has(resolvedUrl)) continue;
      seen.add(resolvedUrl);
      list.push({
        key: (typeof img === 'object' && img?.id) ? img.id : i,
        url: resolvedUrl,
        alt: (typeof img === 'object' && img?.alt_text) ? img.alt_text : `${p.title} - View ${i + 1}`,
      });
    }
    return list;
  }, [productData]);

  if (loading) {
    return (
      <div className="product-page-shell">
        <div className="product-page container">
          <Skeleton variant="page" />
        </div>
      </div>
    );
  }

  if (!productData || !productData.product) {
    return (
      <div className="product-page-shell">
        <div className="product-page container page-padding text-center">
          <h2>Product Not Found</h2>
          <p className="text-secondary mt-md">
            The product you are looking for does not exist or has been removed.
          </p>
          <Link to="/shop" className="btn btn--primary">
            Back to Shop
          </Link>
        </div>
      </div>
    );
  }

  const { product, related } = productData;
  const isOutOfStock = product.stock <= 0;

  const sizeVariants = sortSizeVariants(
    product.variants ? product.variants.filter((v) => v.type === 'size') : []
  );
  const colorVariants = product.variants ? product.variants.filter((v) => v.type === 'color') : [];
  const variantLabelParts = [
    selectedSize ? `Size: ${selectedSize}` : '',
    selectedColor ? `Color: ${selectedColor}` : '',
  ].filter(Boolean);
  const variantLabel = variantLabelParts.join(' / ');

  const currentPrice = getSizePrice(product.price, selectedSize, selectedVariant);
  const currentComparePrice = product.compare_at_price
    ? getSizePrice(product.compare_at_price, selectedSize, selectedVariant)
    : 0;
  const discount = calcDiscount(currentPrice, currentComparePrice);

  const isShoe = /\b(shoe|sneaker|boot|footwear|loafer|clog|flat)\b/i.test(`${product.title} ${product.category_slug || ''}`);
  const isDenim = /\b(jean|denim|trouser|chino|pant|short)\b/i.test(`${product.title} ${product.category_slug || ''}`);

  const showcaseImageUrl =
    (galleryImages[1] && galleryImages[1].url) ||
    (galleryImages[0] && galleryImages[0].url) ||
    getImageUrl(product.primary_image);

  const reviewCount = reviews.length || Number(product.review_count) || 0;
  const avgRatingNum = Number(product.avg_rating) || (reviews.length > 0
    ? Number((reviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) / reviews.length).toFixed(1))
    : 0);

  const isNewArrival = Boolean(
    product.tags && (
      product.tags.toLowerCase().includes('new-arrival') ||
      product.tags.toLowerCase().includes('new arrival')
    )
  );
  const isBestseller = Boolean(
    product.is_bestseller ||
    product.is_featured ||
    (product.tags && (
      product.tags.toLowerCase().includes('bestseller') ||
      product.tags.toLowerCase().includes('best-seller')
    ))
  );

  const handleNextThumb = () => {
    if (galleryImages.length <= 1) return;
    const currentIndex = galleryImages.findIndex((g) => g.url === selectedImage);
    const nextIndex = currentIndex >= 0 ? (currentIndex + 1) % galleryImages.length : 0;
    setSelectedImage(galleryImages[nextIndex].url);
    setZoomScale(1);

    if (thumbsRef.current) {
      const btn = thumbsRef.current.children[nextIndex];
      if (btn) {
        btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      }
    }
  };

  const handleToggleZoom = (e) => {
    if (e) e.stopPropagation();
    setZoomScale((prev) => (prev > 1 ? 1 : 2));
    if (zoomScale > 1) {
      setZoomOrigin({ x: 50, y: 50 });
    }
  };

  const handleCheckPincode = (e) => {
    e.preventDefault();
    const clean = pincode.replace(/\D/g, '');
    if (clean.length !== 6) {
      setPincodeInfo({ valid: false, text: 'Please enter a valid 6-digit Indian PIN code.' });
      return;
    }
    const metroPrefixes = ['1', '3', '4', '5', '6'];
    const days = metroPrefixes.includes(clean[0]) ? '2–4 business days' : '4–6 business days';
    setPincodeInfo({ valid: true, text: `Delivery available to ${clean} • Estimated in ${days} (COD & Prepaid available)` });
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewName.trim() || !reviewComment.trim()) {
      toast.error('Please enter your name and review comment');
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await api.post(`/products/${slug}/reviews`, {
        user_name: reviewName.trim(),
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      if (res.review) {
        setReviews((prev) => [res.review, ...prev]);
      }
      setReviewComment('');
      toast.success('Thank you! Your review has been posted.');
    } catch (err) {
      toast.error(err.message || 'Failed to submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleMouseMove = (e) => {
    if (!imgWrapRef.current) return;
    const { left, top, width, height } = imgWrapRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - left) / width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - top) / height) * 100));
    setZoomOrigin({ x, y });
  };

  const handleMouseLeave = () => {
    setZoomScale(1);
    setZoomOrigin({ x: 50, y: 50 });
  };

  const handleResetZoom = (e) => {
    if (e) e.stopPropagation();
    setZoomScale(1);
    setZoomOrigin({ x: 50, y: 50 });
  };

  const handleAddToCart = (openDrawer = true) => {
    if (isOutOfStock) return;
    addItem({
      productId: product.id,
      variantId: selectedVariant ? selectedVariant.id : null,
      variantLabel,
      title: product.title,
      price: currentPrice,
      compareAtPrice: currentComparePrice,
      image: selectedImage || getImageUrl(product.primary_image),
      slug: product.slug,
      stock: selectedVariant?.stock > 0 ? selectedVariant.stock : product.stock,
      quantity,
      openDrawer,
    });
    if (openDrawer) {
      toast.success(`${product.title}${variantLabel ? ` (${variantLabel})` : ''} added to cart`);
    }
  };

  const handleBuyNow = () => {
    handleAddToCart(false);
    navigate('/checkout');
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: product.title,
          text: `Check out ${product.title} on ${brandName}`,
          url: window.location.href,
        });
      } catch {
        copyToClipboard();
      }
    } else {
      copyToClipboard();
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success('Product link copied to clipboard!');
  };

  return (
    <div className="product-page-shell">
      <div className="product-page container">
        {/* Subtle Breadcrumb */}
        <nav className="sp-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span className="sp-breadcrumb__sep">/</span>
          <Link to="/shop">Shop</Link>
          {product.category_name && (
            <>
              <span className="sp-breadcrumb__sep">/</span>
              <Link to={`/shop/${product.category_slug}`}>{product.category_name}</Link>
            </>
          )}
          <span className="sp-breadcrumb__sep">/</span>
          <span className="sp-breadcrumb__current">{product.title}</span>
        </nav>

        {/* ─── Top Hero Two-Column Section ─── */}
        <div className="sp-hero">
          {/* Left: Vertical Thumbnail Strip + Main Image */}
          <div className="sp-gallery">
            {galleryImages.length > 1 && (
              <div className="sp-gallery__thumbs-col">
                <div className="sp-gallery__thumbs-list" ref={thumbsRef}>
                  {galleryImages.map((img) => (
                    <button
                      key={img.key}
                      type="button"
                      className={`sp-gallery__thumb ${selectedImage === img.url ? 'is-active' : ''}`}
                      onClick={() => {
                        setSelectedImage(img.url);
                        setZoomScale(1);
                      }}
                      aria-label={img.alt}
                    >
                      <img src={img.url} alt={img.alt} />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="sp-gallery__next-btn"
                  onClick={handleNextThumb}
                  aria-label="Next product image"
                  title="Next image"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <polyline points="19 12 12 19 5 12" />
                  </svg>
                </button>
              </div>
            )}

            <div className="sp-gallery__main-col">
              <div
                ref={imgWrapRef}
                className={`sp-gallery__main-frame ${zoomScale > 1 ? 'is-zoomed' : ''}`}
                onMouseMove={handleMouseMove}
                onMouseLeave={handleMouseLeave}
                onClick={zoomScale > 1 ? handleResetZoom : undefined}
              >
                <img
                  src={selectedImage || getImageUrl(product.primary_image)}
                  alt={product.title}
                  className="sp-gallery__main-img"
                  style={{
                    transform: `scale(${zoomScale})`,
                    transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                  }}
                />
                <button
                  type="button"
                  className="sp-gallery__zoom-btn"
                  onClick={handleToggleZoom}
                  aria-label={zoomScale > 1 ? 'Reset image zoom' : 'Zoom image'}
                  title={zoomScale > 1 ? 'Reset zoom' : 'Zoom in'}
                >
                  {zoomScale > 1 ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                      <line x1="8" y1="11" x2="14" y2="11" />
                    </svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                      <line x1="11" y1="8" x2="11" y2="14" />
                      <line x1="8" y1="11" x2="14" y2="11" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Product Info Panel */}
          <div className="sp-info">
            <div className="sp-info__badge-row">
              <div className="sp-info__badges">
                {product.category_name && (
                  <span className="sp-pill">{product.category_name}</span>
                )}
                {isNewArrival && !product.category_name && (
                  <span className="sp-pill">New Arrival</span>
                )}
                {isBestseller && (
                  <span className="sp-pill sp-pill--dark">Bestseller</span>
                )}
              </div>
              <div className="sp-badge-actions">
                <button
                  type="button"
                  className={`sp-share-btn sp-wish-icon-btn ${isWishlisted ? 'is-active' : ''}`}
                  onClick={handleToggleWishlist}
                  title={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                  aria-label="Wishlist"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill={isWishlisted ? '#111111' : 'none'}
                    stroke="#111111"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="sp-share-btn"
                  onClick={handleShare}
                  aria-label="Share product"
                  title="Share Product"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="18" cy="5" r="3" />
                    <circle cx="6" cy="12" r="3" />
                    <circle cx="18" cy="19" r="3" />
                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                  </svg>
                </button>
              </div>
            </div>

            <h1 className="sp-info__title">{product.title}</h1>

            {/* Rating */}
            <a href="#reviews" className="sp-info__rating">
              <div className="sp-stars" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((star) => {
                  const filled = avgRatingNum > 0 ? star <= Math.round(avgRatingNum) : false;
                  return (
                    <svg
                      key={star}
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill={filled ? '#111111' : 'none'}
                      stroke="#111111"
                      strokeWidth="1.8"
                    >
                      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                    </svg>
                  );
                })}
              </div>
              <span className="sp-info__rating-text">
                {reviewCount > 0
                  ? `${avgRatingNum || '5.0'} (${reviewCount} ${reviewCount === 1 ? 'review' : 'reviews'})`
                  : '0.0 (0 reviews)'}
              </span>
            </a>

            {/* Price */}
            <div className="sp-info__price-row" key={`${selectedSize}-${currentPrice}`}>
              <span className="sp-price-current">{formatPrice(currentPrice)}</span>
              {currentComparePrice > currentPrice && (
                <span className="sp-price-compare">{formatPrice(currentComparePrice)}</span>
              )}
              {discount > 0 && (
                <span className="sp-discount-badge">{discount}% OFF</span>
              )}
            </div>

            {/* Short Product Description (Original Unchanged Text) */}
            {product.description && (
              <p className="sp-info__short-desc">{product.description}</p>
            )}

            {/* Color Variants (rendered when product has color options) */}
            {colorVariants.length > 0 && (
              <div className="sp-option">
                <div className="sp-option__header">
                  <span className="sp-option__label">
                    Color: <strong>{selectedColor}</strong>
                  </span>
                </div>
                <div className="sp-color-list">
                  {colorVariants.map((v) => {
                    const hex = resolveColorHex(v.value);
                    const isSelected = selectedColor === v.value;
                    if (hex) {
                      return (
                        <button
                          key={v.id}
                          type="button"
                          className={`sp-color-swatch ${isSelected ? 'is-active' : ''}`}
                          style={{ backgroundColor: hex }}
                          onClick={() => setSelectedColor(v.value)}
                          title={v.value}
                          aria-label={`Color ${v.value}`}
                        />
                      );
                    }
                    return (
                      <button
                        key={v.id}
                        type="button"
                        className={`sp-size-chip ${isSelected ? 'is-active' : ''}`}
                        onClick={() => setSelectedColor(v.value)}
                      >
                        {v.value}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size Variants */}
            {sizeVariants.length > 0 && (
              <div className="sp-option">
                <div className="sp-option__header">
                  <span className="sp-option__label">
                    Size: <strong>{selectedSize}</strong>
                    {selectedVariant && Number(selectedVariant.price_modifier) !== 0 && (
                      <span className="sp-option__price-delta">
                        ({Number(selectedVariant.price_modifier) > 0 ? '+' : ''}
                        {formatPrice(selectedVariant.price_modifier)})
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    className="sp-size-guide-btn"
                    onClick={() => setShowSizeGuide(true)}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z" />
                      <path d="m14.5 12.5 2-2" />
                      <path d="m11.5 9.5 2-2" />
                      <path d="m8.5 6.5 2-2" />
                      <path d="m17.5 15.5 2-2" />
                    </svg>
                    <span>Size Guide</span>
                  </button>
                </div>
                <div className="sp-size-grid">
                  {sizeVariants.map((v) => {
                    const isSelected = selectedSize === v.value;
                    const sizeOut = v.stock !== undefined && v.stock !== null && Number(v.stock) <= 0;
                    const sizePrice = getSizePrice(product.price, v.value, v);
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={sizeOut}
                        className={`sp-size-chip ${isSelected ? 'is-active' : ''} ${sizeOut ? 'is-disabled' : ''}`}
                        onClick={() => {
                          setSelectedSize(v.value);
                          setSelectedVariant(v);
                        }}
                        title={sizeOut ? `Size ${v.value} — Out of Stock` : `Size ${v.value} — ${formatPrice(sizePrice)}`}
                      >
                        {v.value}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity Row */}
            <div className="sp-qty-row">
              <div className="sp-qty-wrap">
                <span className="sp-qty-label">Quantity</span>
                <div className="sp-qty-stepper">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <span>{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(product.stock || 99, q + 1))}
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
              </div>
              {quantity > 1 && (
                <span className="sp-qty-subtotal">
                  Total: <strong>{formatPrice(currentPrice * quantity)}</strong>
                </span>
              )}
            </div>

            {/* Side-by-Side Dual CTA Row (White & Black Theme) */}
            <div className={`sp-cta-dual ${isOutOfStock ? 'is-single' : ''}`}>
              <button
                type="button"
                className="sp-btn-add-cart"
                onClick={() => handleAddToCart(true)}
                disabled={isOutOfStock}
              >
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 7h14l-1.2 12.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 7Z" />
                  <path d="M9 10a3 3 0 0 0 6 0" />
                  <path d="M8.5 7 10 4h4l1.5 3" />
                </svg>
                <span>{isOutOfStock ? 'SOLD OUT' : 'ADD TO CART'}</span>
              </button>

              {!isOutOfStock && (
                <button
                  type="button"
                  className="sp-btn-buy-now"
                  onClick={handleBuyNow}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                  </svg>
                  <span>BUY IT NOW</span>
                </button>
              )}
            </div>

            {/* 3-Column Trust Badges */}
            <div className="sp-trust-strip">
              <div className="sp-trust-item">
                <div className="sp-trust-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="1" y="3" width="15" height="13" />
                    <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                    <circle cx="5.5" cy="18.5" r="2.5" />
                    <circle cx="18.5" cy="18.5" r="2.5" />
                  </svg>
                </div>
                <div className="sp-trust-text">
                  <strong>Free Shipping</strong>
                  <span>On orders over ₹999</span>
                </div>
              </div>

              <div className="sp-trust-item">
                <div className="sp-trust-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                    <path d="M3 3v5h5" />
                  </svg>
                </div>
                <div className="sp-trust-text">
                  <strong>Easy Returns</strong>
                  <span>7-day return policy</span>
                </div>
              </div>

              <div className="sp-trust-item">
                <div className="sp-trust-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </div>
                <div className="sp-trust-text">
                  <strong>Secure Payment</strong>
                  <span>100% secure checkout</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ─── Middle Section: Details / Materials / Size & Fit / Shipping Tabs + Detail Photo ─── */}
        <section className="sp-tabs-section">
          <div className="sp-tabs-nav" role="tablist" aria-label="Product information tabs">
            {[
              { id: 'details', label: 'Details' },
              { id: 'materials', label: 'Materials' },
              { id: 'size-fit', label: 'Size & Fit' },
              { id: 'shipping', label: 'Shipping & Returns' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`sp-tab-btn ${activeTab === tab.id ? 'is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="sp-tabs-grid">
            <div className="sp-tabs-content">
              {activeTab === 'details' && (
                <div className="sp-tab-panel">
                  {product.description && (
                    <p className="sp-tab-desc">{product.description}</p>
                  )}
                  <ul className="sp-spec-list">
                    <li>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a16 16 0 0 0 13.8 13.8l3.47.58a2 2 0 0 0 2.23-1.34L22 16a4 4 0 0 1 0-8l-1.62-4.54Z" />
                      </svg>
                      <span>{product.category_name ? `${product.category_name} — Modern tailored silhouette` : 'Modern tailored silhouette'}</span>
                    </li>
                    <li>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                        <polygon points="12 2 2 7 12 12 22 7 12 2" />
                        <polyline points="2 17 12 22 22 17" />
                        <polyline points="2 12 12 17 22 12" />
                      </svg>
                      <span>Soft &amp; breathable premium quality construction</span>
                    </li>
                    <li>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      </svg>
                      <span>Quality-inspected stitching &amp; pre-shrunk durability</span>
                    </li>
                    <li>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                      <span>Dispatched within 24 hours with live tracking</span>
                    </li>
                    <li>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                      <span>{product.sku ? `Authentic ${brandName} piece • SKU: ${product.sku}` : `Authentic ${brandName} craftsmanship`}</span>
                    </li>
                  </ul>
                </div>
              )}

              {activeTab === 'materials' && (
                <div className="sp-tab-panel">
                  <p className="sp-tab-desc">
                    Crafted with carefully sourced, skin-friendly materials selected for long-lasting comfort, breathable wear, and clean color retention wash after wash.
                  </p>
                  <ul className="sp-spec-list">
                    <li>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
                      </svg>
                      <span>Gentle cold machine wash or hand wash with mild detergent</span>
                    </li>
                    <li>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="5" />
                        <line x1="12" y1="1" x2="12" y2="3" />
                        <line x1="12" y1="21" x2="12" y2="23" />
                        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                        <line x1="1" y1="12" x2="3" y2="12" />
                        <line x1="21" y1="12" x2="23" y2="12" />
                      </svg>
                      <span>Dry in shade; tumble dry low to maintain natural texture</span>
                    </li>
                    <li>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                        <polyline points="22 4 12 14.01 9 11.01" />
                      </svg>
                      <span>Pre-shrunk &amp; anti-fade finish for everyday longevity</span>
                    </li>
                  </ul>
                </div>
              )}

              {activeTab === 'size-fit' && (
                <div className="sp-tab-panel">
                  <p className="sp-tab-desc">
                    True-to-size fit designed for effortless everyday comfort. If you are between sizes, we recommend sizing up for a slightly more relaxed drape.
                  </p>
                  <button
                    type="button"
                    className="sp-inline-guide-btn"
                    onClick={() => setShowSizeGuide(true)}
                  >
                    Open Full Size Chart →
                  </button>
                </div>
              )}

              {activeTab === 'shipping' && (
                <div className="sp-tab-panel">
                  <p className="sp-tab-desc">
                    All orders are dispatched within 24 hours with express 2–4 day delivery across metro cities and 7-day hassle-free size exchanges or returns. Cash on Delivery (COD) and secure prepaid checkout supported.
                  </p>
                  <form onSubmit={handleCheckPincode} className="sp-pincode-box">
                    <label htmlFor="pincode-check" className="sp-pincode-label">
                      Check Delivery Availability
                    </label>
                    <div className="sp-pincode-row">
                      <input
                        id="pincode-check"
                        type="text"
                        maxLength={6}
                        className="sp-pincode-input"
                        placeholder="Enter 6-digit PIN code (e.g. 395006)"
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                      />
                      <button type="submit" className="sp-pincode-btn">
                        Check
                      </button>
                    </div>
                    {pincodeInfo && (
                      <p className={`sp-pincode-msg ${pincodeInfo.valid ? 'is-valid' : 'is-invalid'}`}>
                        {pincodeInfo.text}
                      </p>
                    )}
                  </form>
                </div>
              )}
            </div>

            <div className="sp-tabs-media">
              <img src={showcaseImageUrl} alt={`${product.title} detail`} loading="lazy" />
            </div>
          </div>
        </section>

        {/* ─── Bottom Section: You May Also Like ─── */}
        {related && related.length > 0 && (
          <section className="sp-related-section">
            <div className="sp-related-header">
              <h2 className="sp-related-title">You May Also Like</h2>
              <Link
                to={product.category_slug ? `/shop/${product.category_slug}` : '/shop'}
                className="sp-related-view-all"
              >
                <span>View All</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </Link>
            </div>

            <div className="sp-related-grid">
              {related.slice(0, 4).map((item) => {
                const itemWishlisted = checkWishlisted(item.slug);
                return (
                  <article key={item.id} className="sp-rel-card">
                    <Link to={`/product/${item.slug}`} className="sp-rel-card__img-wrap">
                      <img
                        src={getImageUrl(item.primary_image)}
                        alt={item.title}
                        loading="lazy"
                      />
                    </Link>
                    <div className="sp-rel-card__footer">
                      <Link to={`/product/${item.slug}`} className="sp-rel-card__meta">
                        <h3 className="sp-rel-card__title">{item.title}</h3>
                        <span className="sp-rel-card__price">{formatPrice(item.price)}</span>
                      </Link>
                      <button
                        type="button"
                        className={`sp-rel-card__wish ${itemWishlisted ? 'is-active' : ''}`}
                        onClick={() => {
                          const added = toggleWishlist(item.slug);
                          if (added) toast.success(`${item.title} added to Wishlist!`);
                          else toast.info(`${item.title} removed from Wishlist`);
                        }}
                        aria-label={itemWishlisted ? `Remove ${item.title} from wishlist` : `Save ${item.title} to wishlist`}
                      >
                        <svg
                          width="17"
                          height="17"
                          viewBox="0 0 24 24"
                          fill={itemWishlisted ? '#ef4444' : 'none'}
                          stroke={itemWishlisted ? '#ef4444' : '#111111'}
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                        </svg>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* ─── Customer Reviews ─── */}
        <section className="sp-reviews-section" id="reviews">
          <div className="sp-related-header">
            <h2 className="sp-related-title">Customer Reviews ({reviews.length})</h2>
          </div>

          <div className="sp-reviews-grid">
            <div className="sp-reviews-list">
              {reviews.length === 0 ? (
                <div className="sp-reviews-empty">
                  No reviews yet for this item. Be the first to share your thoughts!
                </div>
              ) : (
                reviews.map((rev) => (
                  <div key={rev.id} className="sp-review-card">
                    <div className="sp-review-card__top">
                      <strong>{rev.user_name || 'Verified Buyer'}</strong>
                      <span>{formatDate(rev.created_at)}</span>
                    </div>
                    <div className="sp-review-card__stars">
                      {'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}
                    </div>
                    <p className="sp-review-card__body">{rev.comment}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleReviewSubmit} className="sp-review-form">
              <h3>Write a Review</h3>
              <div className="sp-form-field">
                <label>Your Name</label>
                <input
                  type="text"
                  placeholder="e.g. Aarav Patel"
                  value={reviewName}
                  onChange={(e) => setReviewName(e.target.value)}
                  required
                />
              </div>
              <div className="sp-form-field">
                <label>Rating</label>
                <div className="sp-rating-picker">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className={star <= reviewRating ? 'is-active' : ''}
                      aria-label={`${star} stars`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
              <div className="sp-form-field">
                <label>Your Review</label>
                <textarea
                  rows={3}
                  placeholder="How was the fit, fabric quality, and delivery?"
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="sp-review-submit" disabled={submittingReview}>
                {submittingReview ? 'Submitting...' : 'Submit Review'}
              </button>
            </form>
          </div>
        </section>

        {/* ─── Recently Viewed ─── */}
        {recentlyViewed.length > 0 && (
          <section className="sp-related-section">
            <div className="sp-related-header">
              <h2 className="sp-related-title">Recently Viewed</h2>
            </div>
            <div className="sp-related-grid">
              {recentlyViewed.map((item) => {
                const itemWishlisted = checkWishlisted(item.slug);
                return (
                  <article key={item.slug} className="sp-rel-card">
                    <Link to={`/product/${item.slug}`} className="sp-rel-card__img-wrap">
                      <img
                        src={getImageUrl(item.primary_image)}
                        alt={item.title}
                        loading="lazy"
                      />
                    </Link>
                    <div className="sp-rel-card__footer">
                      <Link to={`/product/${item.slug}`} className="sp-rel-card__meta">
                        <h3 className="sp-rel-card__title">{item.title}</h3>
                        <span className="sp-rel-card__price">{formatPrice(item.price)}</span>
                      </Link>
                      <button
                        type="button"
                        className={`sp-rel-card__wish ${itemWishlisted ? 'is-active' : ''}`}
                        onClick={() => {
                          const added = toggleWishlist(item.slug);
                          if (added) toast.success(`${item.title} added to Wishlist!`);
                          else toast.info(`${item.title} removed from Wishlist`);
                        }}
                        aria-label={itemWishlisted ? `Remove ${item.title} from wishlist` : `Save ${item.title} to wishlist`}
                      >
                        <svg
                          width="17"
                          height="17"
                          viewBox="0 0 24 24"
                          fill={itemWishlisted ? '#ef4444' : 'none'}
                          stroke={itemWishlisted ? '#ef4444' : '#111111'}
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                        </svg>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Size Guide Modal */}
        {showSizeGuide && (
          <div className="size-guide-modal-overlay" onClick={() => setShowSizeGuide(false)}>
            <div className="size-guide-modal" onClick={(e) => e.stopPropagation()}>
              <div className="size-guide-modal__header">
                <div>
                  <h3>Size Guide &amp; Measurements</h3>
                  <p>Standard apparel dimensions in inches</p>
                </div>
                <button
                  type="button"
                  className="size-guide-modal__close"
                  onClick={() => setShowSizeGuide(false)}
                  aria-label="Close size guide"
                >
                  ✕
                </button>
              </div>
              <div className="size-guide-modal__body">
                {isShoe ? (
                  <table className="size-guide-table">
                    <thead>
                      <tr>
                        <th>UK / India</th>
                        <th>EU</th>
                        <th>US</th>
                        <th>Foot Length (cm)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[['6', '40', '7', '25.0'], ['7', '41', '8', '25.7'], ['8', '42', '9', '26.4'], ['9', '43', '10', '27.1'], ['10', '44', '11', '27.9'], ['11', '45', '12', '28.6']].map(([uk, eu, us, cm]) => (
                        <tr key={uk} className={selectedSize === uk ? 'active-size-row' : ''}>
                          <td><strong>{uk}</strong></td><td>{eu}</td><td>{us}</td><td>{cm} cm</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : isDenim ? (
                  <table className="size-guide-table">
                    <thead>
                      <tr>
                        <th>Waist Size</th>
                        <th>Waist (in)</th>
                        <th>Hips (in)</th>
                        <th>Inseam (in)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[['28', '28 - 29', '35 - 36', '30'], ['30', '30 - 31', '37 - 38', '30.5'], ['32', '32 - 33', '39 - 40', '31'], ['34', '34 - 35', '41 - 42', '31.5'], ['36', '36 - 37', '43 - 44', '32']].map(([sz, w, h, ins]) => (
                        <tr key={sz} className={selectedSize === sz ? 'active-size-row' : ''}>
                          <td><strong>{sz}</strong></td><td>{w}</td><td>{h}</td><td>{ins}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="size-guide-table">
                    <thead>
                      <tr>
                        <th>Size</th>
                        <th>Chest / Bust (in)</th>
                        <th>Waist (in)</th>
                        <th>Shoulder (in)</th>
                        <th>Length (in)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ['XS', '34 - 36', '28 - 30', '16.5', '26.5'],
                        ['S', '36 - 38', '30 - 32', '17.0', '27.5'],
                        ['M', '38 - 40', '32 - 34', '17.5', '28.5'],
                        ['L', '40 - 42', '34 - 36', '18.2', '29.5'],
                        ['XL', '42 - 44', '36 - 38', '19.0', '30.5'],
                        ['XXL', '44 - 46', '38 - 40', '19.8', '31.5'],
                      ].map(([sz, ch, w, sh, len]) => (
                        <tr key={sz} className={selectedSize === sz ? 'active-size-row' : ''}>
                          <td><strong>{sz}</strong></td><td>{ch}</td><td>{w}</td><td>{sh}</td><td>{len}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <div className="size-guide-modal__tips">
                  <p>If you are between sizes, we recommend ordering one size up for a comfortable relaxed fit.</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
