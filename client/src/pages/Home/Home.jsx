import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../utils/api';
import { usePageMeta } from '../../utils/seo';
import { useReveal } from '../../hooks/useHooks';
import ProductCard from '../../components/ProductCard/ProductCard';
import Skeleton from '../../components/Skeleton/Skeleton';
import CategoryShowcase from '../../components/CategoryShowcase/CategoryShowcase';
import heroVideo from '../../Assets/AU26 video desktop.mp4';
import banner1 from '../../Assets/banners/banner-1.avif';
import banner2 from '../../Assets/banners/banner-2.avif';
import banner3 from '../../Assets/banners/banner-3.avif';
import banner4 from '../../Assets/banners/banner-4.avif';
import banner5 from '../../Assets/banners/banner-5.avif';
import banner6 from '../../Assets/banners/banner-6.avif';
import banner7 from '../../Assets/banners/banner-7.avif';
import './Home.css';

const ReviewCarousel = lazy(() => import('../../components/ReviewCarousel/ReviewCarousel'));
const FeatureCustomerShowcase = lazy(() => import('../../components/FeatureCustomerShowcase/FeatureCustomerShowcase'));

const HOME_CACHE_KEY = 'kavy_home_cache';

function readHomeCache() {
  try {
    const raw = sessionStorage.getItem(HOME_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - (parsed.ts || 0) < 5 * 60 * 1000) {
      return parsed.data;
    }
  } catch { /* ignore */ }
  return null;
}

function ScrollSection({ children, className = '', ...props }) {
  const [ref, isRevealed] = useReveal({ threshold: 0.08 });
  return (
    <section
      ref={ref}
      className={`reveal ${isRevealed ? 'revealed' : ''} ${className}`}
      {...props}
    >
      {children}
    </section>
  );
}

const SALE_BANNERS = [
  { src: banner1, alt: 'The Land of Warriors Collection', href: '/shop?category=outerwear' },
  { src: banner2, alt: 'The Fantastic Four Jacket - Member Early Access', href: '/shop?category=outerwear' },
  { src: banner3, alt: 'The Solar Activated Doom Tee - Now Live', href: '/shop?category=t-shirts' },
  { src: banner4, alt: 'Introducing Daily Essentials - Explore Now', href: '/shop' },
  { src: banner5, alt: 'Heat Blast Is Officially Here', href: '/shop?category=outerwear' },
  { src: banner6, alt: 'Back On Popular Demand', href: '/shop?category=men' },
  { src: banner7, alt: 'Designer Denims - Shop Now', href: '/shop?category=jeans' },
];

function SaleBannerSlider() {
  const [current, setCurrent] = useState(0);
  const timerRef = useRef(null);

  const startTimer = () => {
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCurrent(prev => (prev + 1) % SALE_BANNERS.length);
    }, 5000);
  };

  useEffect(() => {
    startTimer();
    return () => clearInterval(timerRef.current);
  }, []);

  const goTo = (idx) => {
    setCurrent(idx);
    startTimer();
  };

  const prevSlide = () => {
    setCurrent(prev => (prev - 1 + SALE_BANNERS.length) % SALE_BANNERS.length);
    startTimer();
  };

  const nextSlide = () => {
    setCurrent(prev => (prev + 1) % SALE_BANNERS.length);
    startTimer();
  };

  return (
    <section className="sale-slider-section">
      <div className="sale-slider-track">
        {SALE_BANNERS.map((banner, idx) => (
          <Link
            key={idx}
            to={banner.href}
            className={`sale-slide ${idx === current ? 'sale-slide--active' : ''}`}
            tabIndex={idx === current ? 0 : -1}
            aria-hidden={idx !== current}
          >
            <img
              src={banner.src}
              alt={banner.alt}
              className="sale-slide__img"
              loading={idx === 0 ? 'eager' : 'lazy'}
              decoding="async"
            />
          </Link>
        ))}
      </div>

      <button
        type="button"
        className="sale-slider-arrow sale-slider-arrow--prev"
        onClick={prevSlide}
        aria-label="Previous banner"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>

      <button
        type="button"
        className="sale-slider-arrow sale-slider-arrow--next"
        onClick={nextSlide}
        aria-label="Next banner"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>

      <div className="sale-slider-dots">
        {SALE_BANNERS.map((_, idx) => (
          <button
            type="button"
            key={idx}
            className={`sale-dot ${idx === current ? 'sale-dot--active' : ''}`}
            onClick={() => goTo(idx)}
            aria-label={`Banner ${idx + 1}`}
          />
        ))}
      </div>
    </section>
  );
}

export default function Home() {
  usePageMeta({
    title: 'KavyStore — ELEVATE YOUR EVERYDAY',
    description: 'KavyStore — Premium clothing for the modern individual. Shop the latest collections.',
  });
  const initialCache = readHomeCache();
  const [featuredProducts, setFeaturedProducts] = useState(() => initialCache?.featured || []);
  const [newArrivals, setNewArrivals] = useState(() => initialCache?.newArrivals || []);
  const [bestSellers, setBestSellers] = useState(() => initialCache?.bestSellers || []);
  const [reviews, setReviews] = useState(() => initialCache?.reviews || []);
  const [loading, setLoading] = useState(() => !initialCache);
  const [loadHeroVideo, setLoadHeroVideo] = useState(false);

  // Defer heavy hero video until after initial page render & critical API/images settle
  useEffect(() => {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
      return;
    }
    const schedule = window.requestIdleCallback || ((cb) => setTimeout(cb, 350));
    const cancel = window.cancelIdleCallback || clearTimeout;
    const id = schedule(() => setLoadHeroVideo(true), { timeout: 1000 });
    return () => cancel(id);
  }, []);

  useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        const res = await api.get('/products/home');
        if (!active) return;

        const data = {
          featured: res.featured || [],
          newArrivals: res.newArrivals || [],
          bestSellers: res.bestSellers || [],
          reviews: res.reviews || [],
        };

        setFeaturedProducts(data.featured);
        setNewArrivals(data.newArrivals);
        setBestSellers(data.bestSellers);
        setReviews(data.reviews);

        try {
          sessionStorage.setItem(HOME_CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
        } catch { /* ignore quota */ }
      } catch (err) {
        console.error('Failed to load homepage data:', err);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadData();
    return () => { active = false; };
  }, []);

  return (
    <div className="home-page">
      {/* Background Decorative Soft-Blue Wave Elements matching photo */}
      <div className="home-bg-waves" aria-hidden="true">
        <div className="home-wave-shape home-wave--top" />
        <div className="home-wave-shape home-wave--middle" />
        <div className="home-wave-shape home-wave--bottom" />
      </div>

      {/* 1. Full Screen Video Hero Banner (UNTOUCHED) */}
      <section className="hero-banner hero-banner--fullscreen">
        <div className="hero-banner__bg">
          {loadHeroVideo && (
            <video
              autoPlay
              loop
              muted
              playsInline
              disablePictureInPicture
              disableRemotePlayback
              aria-hidden="true"
              preload="metadata"
              className="hero-banner__video"
            >
              <source src={heroVideo} type="video/mp4" />
            </video>
          )}
          <div className="hero-banner__overlay" />
        </div>

        <div className="hero-banner__bottom-wrap container">
          <div className="hero-banner__meta animate-fade-up">
            <span className="hero-banner__tagline">KAVYSTORE — SUMMER 2026</span>
            <h1 className="hero-banner__title">Redefining Minimal Elegance</h1>
          </div>

          <div className="hero-banner__cta animate-fade-up stagger-1">
            <Link to="/shop" className="btn btn--hero-sm btn--hero-primary">
              Explore Collection
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </Link>
            <Link to="/shop?sort=newest" className="btn btn--hero-sm btn--hero-secondary">
              New Arrivals
            </Link>
          </div>
        </div>
      </section>

      {/* 1.5 — View Our Collections (Category Circles) */}
      <CategoryShowcase />

      {/* 2. Featured Collection */}
      <ScrollSection className="section">
        <div className="container">
          <div className="section__header section__header--gaming-badge">
            <div className="gaming-title-badge">
              <span className="badge-slash">/</span>
              <h2 className="badge-text">FEATURED COLLECTION</h2>
              <div className="badge-trail-line" />
            </div>
            <p className="section__subtitle">
              Explore our handpicked curation of seasonal essentials, signature styles, and trendsetting pieces designed for your everyday wardrobe.
            </p>
          </div>
          {loading ? (
            <Skeleton variant="product-grid" count={4} />
          ) : (
            <div className="product-grid">
              {featuredProducts.map((p, idx) => (
                <ProductCard key={p.id} product={p} index={idx} />
              ))}
            </div>
          )}
        </div>
      </ScrollSection>

      {/* 3. New Arrivals */}
      <ScrollSection className="section section--alt">
        <div className="container">
          <div className="section__header section__header--gaming-badge">
            <div className="gaming-title-badge">
              <span className="badge-slash">/</span>
              <h2 className="badge-text">NEW ARRIVALS</h2>
              <div className="badge-trail-line" />
            </div>
            <p className="section__subtitle">
              Stay ahead of the curve with our latest drops, fresh silhouettes, and contemporary designs updated weekly.
            </p>
          </div>
          {loading ? (
            <Skeleton variant="product-grid" count={4} />
          ) : (
            <div className="product-grid">
              {newArrivals.map((p, idx) => (
                <ProductCard key={p.id} product={p} index={idx} />
              ))}
            </div>
          )}
        </div>
      </ScrollSection>

      {/* 3.5 — Sale Banners Slideshow (Black Friday) */}
      <SaleBannerSlider />

      {/* 4. Best Sellers */}
      <ScrollSection className="section">
        <div className="container">
          <div className="section__header section__header--gaming-badge">
            <div className="gaming-title-badge">
              <span className="badge-slash">/</span>
              <h2 className="badge-text">BEST SELLERS</h2>
              <div className="badge-trail-line" />
            </div>
            <p className="section__subtitle">
              Explore the most-loved pieces and timeless favorites chosen and highly rated by thousands of satisfied shoppers.
            </p>
          </div>
          {loading ? (
            <Skeleton variant="product-grid" count={4} />
          ) : (
            <div className="product-grid">
              {bestSellers.map((p, idx) => (
                <ProductCard key={p.id} product={p} index={idx} />
              ))}
            </div>
          )}
        </div>
      </ScrollSection>

      {/* 5. Customer Reviews */}
      {reviews.length > 0 && (
        <ScrollSection className="section section--reviews">
          <div className="container">
            <div className="section__header section__header--gaming-badge">
              <div className="gaming-title-badge">
                <span className="badge-slash">/</span>
                <h2 className="badge-text">CUSTOMER REVIEWS</h2>
                <div className="badge-trail-line" />
              </div>
              <p className="section__subtitle">
                Read genuine experiences and honest feedback from our valued customers who love the quality and comfort of our products.
              </p>
            </div>
            <Suspense fallback={<Skeleton variant="product-grid" count={3} />}>
              <ReviewCarousel reviews={reviews} />
            </Suspense>
          </div>
        </ScrollSection>
      )}

      {/* 6. Feature and Customer Showcase */}
      <ScrollSection>
        <Suspense fallback={<div style={{ minHeight: 320 }} />}>
          <FeatureCustomerShowcase />
        </Suspense>
      </ScrollSection>
    </div>
  );
}
