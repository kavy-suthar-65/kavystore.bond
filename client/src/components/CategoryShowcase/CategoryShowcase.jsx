import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api, getImageUrl } from '../../utils/api';
import './CategoryShowcase.css';

const BASE_CATEGORIES = [
  {
    name: 'Shirts',
    slug: 'shirts',
    fullTitle: 'Formal & Casual Shirts',
    tag: 'Tailored',
    description: 'Crisp button-downs, relaxed overshirts, and everyday woven staples.',
    image: '/storage/products/cat-shirts.jpg',
  },
  {
    name: 'T-Shirts',
    slug: 't-shirts',
    fullTitle: 'Graphic & Essential Tees',
    tag: 'Everyday',
    description: 'Heavyweight cotton crewnecks, graphic prints, and breathable daily fits.',
    image: '/storage/products/cat-tshirts.jpg',
  },
  {
    name: 'Outerwear',
    slug: 'outerwear',
    fullTitle: 'Jackets & Outerwear',
    tag: 'Statement',
    description: 'Structured leather jackets, utility layers, and all-season outer shells.',
    image: '/storage/products/cat-outerwear.jpg',
  },
  {
    name: 'Accessories',
    slug: 'accessories',
    fullTitle: 'Curated Accessories',
    tag: 'Complete Look',
    description: 'Timepieces, eyewear, and refined finishing accents for every outfit.',
    image: '/storage/products/cat-accessories.jpg',
  },
  {
    name: 'Shoes',
    slug: 'shoes',
    fullTitle: 'Footwear & Sneakers',
    tag: 'Footwear',
    description: 'Sculpted court sneakers, everyday trainers, and elevated footwear edits.',
    image: '/storage/products/cat-shoes.jpg',
  },
  {
    name: 'Shorts',
    slug: 'shorts',
    fullTitle: 'Summer & Lounge Shorts',
    tag: 'Resort Fit',
    description: 'Tailored chino shorts, relaxed linen cuts, and warm-weather essentials.',
    image: '/storage/products/cat-shorts.jpg',
  },
  {
    name: 'Bags',
    slug: 'bags',
    fullTitle: 'Bags & Leather Goods',
    tag: 'Bestseller',
    description: 'Handcrafted totes, structured crossbodies, and everyday carry essentials.',
    image: '/storage/products/cat-bags.jpg',
  },
  {
    name: 'Ethnic Wear',
    slug: 'ethnic',
    fullTitle: 'Festive & Ethnic Wear',
    tag: 'Festive Edit',
    description: 'Intricately embroidered lehengas, silk sarees, and timeless occasion silhouettes.',
    image: '/storage/products/cat-ethnic.jpg',
  },
  {
    name: "Women's",
    slug: 'women',
    fullTitle: "Women's Contemporary",
    tag: 'New Season',
    description: 'Tailored blazers, effortless separates, and modern wardrobe staples.',
    image: '/storage/products/cat-women.jpg',
  },
  {
    name: "Men's",
    slug: 'men',
    fullTitle: "Men's Tailored & Casual",
    tag: 'Trending',
    description: 'Sharp suiting, structured outerwear, and refined everyday essentials.',
    image: '/storage/products/cat-men.jpg',
  },
  {
    name: 'Dresses',
    slug: 'dresses',
    fullTitle: 'Statement Dresses',
    tag: 'Editor Pick',
    description: 'Flowing midi silhouettes, pleated evening dresses, and daytime wraps.',
    image: '/storage/products/cat-dresses.jpg',
  },
  {
    name: 'Jeans',
    slug: 'jeans',
    fullTitle: 'Artisan Denim & Jeans',
    tag: 'Core Fit',
    description: 'Selvedge denim, relaxed straight-leg cuts, and vintage-washed finishes.',
    image: '/storage/products/cat-jeans.jpg',
  },
  {
    name: 'Activewear',
    slug: 'activewear',
    fullTitle: 'Performance Activewear',
    tag: 'Studio Ready',
    description: 'Breathable sculpted sets engineered for movement, studio, and street.',
    image: '/storage/products/cat-activewear.jpg',
  },
];

const SLIDE_SPEED_PX_PER_SEC = 42;
const MANUAL_PAUSE_MS = 3500;

export default function CategoryShowcase() {
  const [countsBySlug, setCountsBySlug] = useState({});
  const [activeSlug, setActiveSlug] = useState(BASE_CATEGORIES[0].slug);
  const [hasSelected, setHasSelected] = useState(false);
  const [progressPct, setProgressPct] = useState(25);

  const trackRef = useRef(null);
  const hoveredRef = useRef(false);
  const manualPauseUntilRef = useRef(0);
  const scrollFloatRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    api.get('/categories')
      .then((res) => {
        if (!mounted || !Array.isArray(res?.categories)) return;
        const map = {};
        for (const cat of res.categories) {
          if (cat?.slug && typeof cat.product_count === 'number' && cat.product_count > 0) {
            map[cat.slug] = cat.product_count;
          }
        }
        setCountsBySlug(map);
      })
      .catch(() => { /* fallback gracefully without counts */ });
    return () => { mounted = false; };
  }, []);

  const categories = useMemo(
    () =>
      BASE_CATEGORIES.map((cat) => ({
        ...cat,
        count: countsBySlug[cat.slug] || null,
      })),
    [countsBySlug]
  );

  // Duplicate categories for a seamless infinite left-to-right slideshow
  const loopedCategories = useMemo(
    () => [...categories, ...categories],
    [categories]
  );

  const selectedCategory = useMemo(
    () => categories.find((c) => c.slug === activeSlug) || categories[0],
    [categories, activeSlug]
  );

  const syncProgress = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const singleSetWidth = track.scrollWidth / 2;
    if (singleSetWidth <= 0) return;

    const normalized = ((track.scrollLeft % singleSetWidth) + singleSetWidth) % singleSetWidth;
    const ratio = (singleSetWidth - normalized) / singleSetWidth;
    const pct = Math.min(100, Math.max(15, 15 + ratio * 85));
    setProgressPct(pct);
  }, []);

  // Continuous smooth left-to-right slideshow
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const initPosition = () => {
      const half = track.scrollWidth / 2;
      if (half > 0 && track.scrollLeft === 0) {
        track.scrollLeft = half;
        scrollFloatRef.current = half;
      }
      syncProgress();
    };

    initPosition();

    if (reducedMotion) {
      return undefined;
    }

    let rafId = null;
    let lastTs = 0;

    const tick = (ts) => {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      const half = track.scrollWidth / 2;
      const now = performance.now();

      if (
        half > 0 &&
        !hoveredRef.current &&
        !document.hidden &&
        now >= manualPauseUntilRef.current
      ) {
        if (scrollFloatRef.current === null || Math.abs(scrollFloatRef.current - track.scrollLeft) > 3) {
          scrollFloatRef.current = track.scrollLeft;
        }

        // Decrease scrollLeft so cards glide smoothly from left to right
        let next = scrollFloatRef.current - SLIDE_SPEED_PX_PER_SEC * dt;
        if (next <= 1) {
          next += half;
        }
        scrollFloatRef.current = next;
        track.scrollLeft = next;
        syncProgress();
      } else {
        scrollFloatRef.current = track.scrollLeft;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    window.addEventListener('resize', initPosition);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', initPosition);
    };
  }, [syncProgress]);

  const stepCarousel = (direction) => {
    const track = trackRef.current;
    if (!track) return;

    manualPauseUntilRef.current = performance.now() + MANUAL_PAUSE_MS;
    const step = Math.max(260, track.clientWidth * 0.65);
    const half = track.scrollWidth / 2;

    if (half > 0) {
      if (direction < 0 && track.scrollLeft < step) {
        track.scrollLeft += half;
      } else if (direction > 0 && track.scrollLeft + track.clientWidth > track.scrollWidth - step) {
        track.scrollLeft -= half;
      }
    }

    scrollFloatRef.current = null;
    track.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const handleSelectCategory = (slug) => {
    setActiveSlug(slug);
    setHasSelected(true);
    manualPauseUntilRef.current = performance.now() + MANUAL_PAUSE_MS;
  };

  return (
    <section className="cat-showcase" aria-labelledby="collections-heading">
      <div className="container">
        {/* 1. Editorial Section Header Bar */}
        <div className="cat-showcase__header">
          <div className="cat-showcase__title-wrap">
            <span className="cat-showcase__accent-bar" aria-hidden="true" />
            <div>
              <div className="cat-showcase__title-row">
                <h2 id="collections-heading" className="cat-showcase__heading">
                  View Our Collections
                </h2>
                <span className="cat-showcase__count-badge">
                  {categories.length} Categories
                </span>
              </div>
            </div>
          </div>

          <div className="cat-showcase__controls">
            <Link to="/shop" className="cat-showcase__explore-link">
              <span>Explore All</span>
              <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </Link>

            <div className="cat-showcase__divider" aria-hidden="true" />

            <div className="cat-showcase__arrows">
              <button
                type="button"
                className="cat-showcase__arrow-btn"
                onClick={() => stepCarousel(-1)}
                aria-label="Scroll collections left"
              >
                <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                type="button"
                className="cat-showcase__arrow-btn"
                onClick={() => stepCarousel(1)}
                aria-label="Scroll collections right"
              >
                <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* 2. Horizontal Left-to-Right Slideshow & Carousel */}
        <div
          className="cat-carousel-wrap"
          aria-label="Category collections"
          onMouseEnter={() => { hoveredRef.current = true; }}
          onMouseLeave={() => { hoveredRef.current = false; }}
          onTouchStart={() => { hoveredRef.current = true; }}
          onTouchEnd={() => {
            hoveredRef.current = false;
            manualPauseUntilRef.current = performance.now() + 2000;
          }}
        >
          <div
            ref={trackRef}
            className="cat-carousel-track"
            onScroll={syncProgress}
          >
            {loopedCategories.map((cat, idx) => {
              const isDuplicate = idx >= categories.length;
              const isSelected = cat.slug === activeSlug;

              return (
                <article
                  key={`${cat.slug}-${idx}`}
                  onClick={() => handleSelectCategory(cat.slug)}
                  aria-hidden={isDuplicate || undefined}
                  className={`cat-card${isSelected ? ' cat-card--selected' : ''}`}
                >
                  <div className="cat-card__media">
                    <img
                      src={getImageUrl(cat.image)}
                      alt={isDuplicate ? '' : `${cat.name} collection`}
                      className="cat-card__img"
                      loading="lazy"
                      decoding="async"
                      draggable="false"
                    />

                    <div className="cat-card__tag-wrap">
                      <span className="cat-card__tag">{cat.tag}</span>
                    </div>

                    <div className="cat-card__vignette" aria-hidden="true" />

                    <div className="cat-card__count-wrap">
                      <span className="cat-card__count-pill">
                        {cat.count ? `${cat.count} Items` : 'Curated Edit'}
                      </span>
                    </div>
                  </div>

                  <div className="cat-card__footer">
                    <div className="cat-card__meta">
                      <h3 className="cat-card__title">{cat.name}</h3>
                      <p className="cat-card__hint">Explore collection</p>
                    </div>

                    <Link
                      to={`/shop?category=${cat.slug}`}
                      className="cat-card__arrow"
                      aria-label={`Shop ${cat.name}`}
                      tabIndex={isDuplicate ? -1 : undefined}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Scroll Progress Indicator Bar */}
          <div className="cat-progress-row">
            <div className="cat-progress-track">
              <div
                className="cat-progress-fill"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="cat-progress-status">
              {hasSelected
                ? `Selected: ${selectedCategory.name}${selectedCategory.count ? ` (${selectedCategory.count} items)` : ''}`
                : `Showing all ${categories.length} collections`}
            </span>
          </div>
        </div>

        {/* 3. Live Interactive Category Preview Strip */}
        <div className="cat-preview-drawer">
          <div className="cat-preview-drawer__inner">
            <div className="cat-preview-drawer__info">
              <img
                src={getImageUrl(selectedCategory.image)}
                alt={selectedCategory.fullTitle}
                className="cat-preview-drawer__thumb"
              />
              <div>
                <div className="cat-preview-drawer__kicker">
                  <span className="cat-preview-drawer__dot" aria-hidden="true" />
                  <span>Selected Collection</span>
                </div>
                <h3 className="cat-preview-drawer__title">
                  {selectedCategory.fullTitle}
                </h3>
                <p className="cat-preview-drawer__desc">
                  {selectedCategory.description}
                </p>
              </div>
            </div>

            <div className="cat-preview-drawer__actions">
              <span className="cat-preview-drawer__count">
                {selectedCategory.count ? `${selectedCategory.count} Products` : selectedCategory.tag}
              </span>
              <Link
                to={`/shop?category=${selectedCategory.slug}`}
                className="cat-preview-drawer__cta"
              >
                <span>Shop Collection</span>
                <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
