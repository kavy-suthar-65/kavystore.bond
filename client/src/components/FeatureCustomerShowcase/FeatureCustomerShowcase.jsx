import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import mainImg from '../../Assets/showcase/showcase-main.jpg';
import card1Img from '../../Assets/showcase/showcase-card1.jpg';
import card2Img from '../../Assets/showcase/showcase-card2.jpg';
import card3Img from '../../Assets/showcase/showcase-card3.jpg';
import card4Img from '../../Assets/showcase/showcase-card4.jpg';
import iconWomens from '../../Assets/showcase/icon-womens-exact.png';
import iconMens from '../../Assets/showcase/icon-mens-exact.png';
import iconTextiles from '../../Assets/showcase/icon-textiles-exact.png';
import './FeatureCustomerShowcase.css';

const FILTER_OPTIONS = [
  { key: 'all', label: 'All Stories' },
  { key: 'women', label: 'Women' },
  { key: 'men', label: 'Men' },
  { key: 'home', label: 'Home' },
];

const SIZES = ['S', 'M', 'L', 'XL'];

const SHOWCASE_DATA = {
  'hero-edit': {
    badge: 'Lookbook Spotlight',
    category: '100% Organic Cotton & Linen',
    title: 'Organic Linen & Cotton Edit',
    price: '₹2,499',
    image: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=800&q=85',
    fallbackImage: mainImg,
    reviewer: 'Ananya K. • Verified Purchase',
    reviewText: '“Softest organic drape I have owned. Effortless from morning meetings to evening dinners.”',
    shopLink: '/shop?category=women',
  },
  'card-a': {
    badge: 'Verified Buyer',
    category: 'Men’s Tailored Essentials',
    title: 'Obsidian Poplin Classic Shirt',
    price: '₹2,299',
    image: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=85',
    fallbackImage: card1Img,
    reviewer: 'Aarav M. • Bengaluru',
    reviewText: '“Super fast 2-day delivery & zero shrinkage even after multiple washes!”',
    shopLink: '/shop?category=men',
  },
  'card-b': {
    badge: '180 GSM Weave',
    category: 'Signature White Collection',
    title: 'Pure White Artisanal Linen Shirt',
    price: '₹2,599',
    image: 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=800&q=85',
    fallbackImage: card2Img,
    reviewer: 'Riya S. • Mumbai',
    reviewText: '“The weave and fit feel bespoke. Crisp collar structure without feeling stiff.”',
    shopLink: '/shop?category=women',
  },
  'card-c': {
    badge: 'Trending Fit',
    category: 'Relaxed Resort Linen',
    title: 'Terracotta Washed Linen Shirt',
    price: '₹2,199',
    image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=85',
    fallbackImage: card3Img,
    reviewer: 'Kabir V. • New Delhi',
    reviewText: '“Rich earthy tone and super airy fabric—my go-to weekend shirt.”',
    shopLink: '/shop?category=men',
  },
  'card-d': {
    badge: 'Curated Drop • 12 Pieces',
    category: 'Capsule Wardrobe',
    title: 'The Minimalist Knit Polo',
    price: '₹2,399',
    image: 'https://images.unsplash.com/photo-1586363104862-3a5e2ab60d99?auto=format&fit=crop&w=800&q=85',
    fallbackImage: card4Img,
    reviewer: 'Meera D. • Pune',
    reviewText: '“Pairs effortlessly with tailored trousers or relaxed denim.”',
    shopLink: '/shop?category=women',
  },
  'cat-women': {
    badge: '24 Styles Available',
    category: 'Category Spotlight',
    title: 'Women’s Tailored Shirts Collection',
    price: 'Starting ₹1,999',
    image: 'https://images.unsplash.com/photo-1598554747436-c9293d6a588f?auto=format&fit=crop&w=800&q=85',
    fallbackImage: iconWomens,
    reviewer: 'Community Favorite • 4.9★',
    reviewText: '“Architecturally tailored silhouettes crafted in breathable European flax and organic cotton.”',
    shopLink: '/shop?category=women',
  },
  'cat-men': {
    badge: '38 Styles Available',
    category: 'Category Spotlight',
    title: 'Men’s Everyday Linen Collection',
    price: 'Starting ₹2,099',
    image: 'https://images.unsplash.com/photo-1620012253295-c15cc3e65df4?auto=format&fit=crop&w=800&q=85',
    fallbackImage: iconMens,
    reviewer: 'Bestseller Edit • 4.8★',
    reviewText: '“Pre-washed for immediate softness and tailored for all-day Indian weather comfort.”',
    shopLink: '/shop?category=men',
  },
  'cat-home': {
    badge: '16 Styles Available',
    category: 'Category Spotlight',
    title: 'Artisanal Home Textiles',
    price: 'Starting ₹1,499',
    image: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=85',
    fallbackImage: iconTextiles,
    reviewer: 'Home Studio • 4.9★',
    reviewText: '“Hand-loomed organic cotton throws, waffle towels, and stonewashed linen cushions.”',
    shopLink: '/shop',
  },
};

export default function FeatureCustomerShowcase() {
  const [activeFilter, setActiveFilter] = useState('all');
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [progressVal, setProgressVal] = useState(65);
  const [modalKey, setModalKey] = useState(null);
  const [selectedSize, setSelectedSize] = useState('S');
  const [toastState, setToastState] = useState({ visible: false, message: '' });
  const toastTimeoutRef = useRef(null);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = setInterval(() => {
      setProgressVal((prev) => (prev >= 100 ? 15 : prev + 1));
    }, 300);
    return () => clearInterval(timer);
  }, [isPlaying]);

  useEffect(() => {
    if (!modalKey) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setModalKey(null);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [modalKey]);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  const openToast = (message) => {
    setToastState({ visible: true, message });
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setToastState((prev) => ({ ...prev, visible: false }));
    }, 2800);
  };

  const openModal = (key) => {
    if (!SHOWCASE_DATA[key]) return;
    setSelectedSize('S');
    setModalKey(key);
  };

  const closeModal = () => setModalKey(null);

  const handleTogglePlay = () => {
    setIsPlaying((prev) => {
      const next = !prev;
      openToast(next ? 'Lookbook reel resumed' : 'Lookbook reel paused');
      return next;
    });
  };

  const handleToggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      openToast(next ? 'Ambient lookbook audio muted' : 'Ambient lookbook audio enabled');
      return next;
    });
  };

  const handleAddToBag = () => {
    const data = SHOWCASE_DATA[modalKey];
    if (!data) return;
    closeModal();
    openToast(`Added "${data.title}" (${selectedSize}) to your shopping bag`);
  };

  const isCategoryVisible = (category) => activeFilter === 'all' || activeFilter === category;

  const exploreTo =
    activeFilter === 'women'
      ? '/shop?category=women'
      : activeFilter === 'men'
        ? '/shop?category=men'
        : '/shop';

  const activeModalData = modalKey ? SHOWCASE_DATA[modalKey] : null;

  return (
    <section className="fcs-section" aria-label="Feature and Customer Showcase">
      <div className="fcs-container">
        {/* 1. REDESIGNED EDITORIAL HEADER (Clean White Aesthetic) */}
        <div className="fcs-header">
          <div className="fcs-header__copy">
            <h2 className="fcs-title">Feature &amp; Customer Showcase</h2>
            <p className="fcs-subtitle">
              Real stories, everyday tailoring, and breathable organic weaves styled by the KavyStore community.
            </p>
          </div>

          <div className="fcs-controls">
            <div className="fcs-filter-tabs" role="tablist" aria-label="Filter customer stories">
              {FILTER_OPTIONS.map((tab) => {
                const isActive = activeFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveFilter(tab.key)}
                    className={`fcs-filter-btn ${isActive ? 'fcs-filter-btn--active' : ''}`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <Link
              to={exploreTo}
              onClick={() => openToast('Opening KavyStore Community Lookbook...')}
              className="fcs-explore-btn"
            >
              <span>Explore All Looks</span>
              <svg
                className="fcs-explore-btn__icon"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
              </svg>
            </Link>
          </div>
        </div>

        {/* 2. ASYMMETRIC MODERN BENTO GRID (12-Column Architecture) */}
        <div className="fcs-bento-grid">
          {/* COLUMN 1 (5 COLS): HERO SPOTLIGHT REEL CARD */}
          <div
            data-category="women"
            className={`fcs-spotlight ${!isCategoryVisible('women') ? 'fcs-item--dimmed' : ''}`}
          >
            <img
              src="https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1000&q=85"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = mainImg;
              }}
              alt="Organic Linen & Cotton Edit"
              className={`fcs-spotlight__img fcs-reel-motion ${!isPlaying ? 'fcs-reel-paused' : ''}`}
              loading="lazy"
            />

            {/* Top Progress Bar & Glass Media Controls */}
            <div className="fcs-spotlight__top">
              <div className="fcs-progress-bars" aria-hidden="true">
                <div className="fcs-progress-track fcs-progress-track--active">
                  <div className="fcs-progress-fill" style={{ width: `${progressVal}%` }} />
                </div>
                <div className="fcs-progress-track" />
                <div className="fcs-progress-track" />
              </div>

              <div className="fcs-media-row">
                <span className="fcs-reel-pill">
                  <span className="fcs-reel-dot" aria-hidden="true" />
                  Lookbook Reel • 0:24
                </span>

                <div className="fcs-media-actions">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    aria-label={isPlaying ? 'Pause Lookbook Reel' : 'Play Lookbook Reel'}
                    className="fcs-glass-btn"
                  >
                    {isPlaying ? (
                      <svg className="fcs-icon-sm" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M6 5h4v14H6V5zm8 0h4v14h-4V5z" />
                      </svg>
                    ) : (
                      <svg className="fcs-icon-sm fcs-icon-play-nudge" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={isMuted ? 'Unmute Ambient Audio' : 'Mute Ambient Audio'}
                    className="fcs-glass-btn"
                  >
                    {isMuted ? (
                      <svg className="fcs-icon-sm" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                      </svg>
                    ) : (
                      <svg className="fcs-icon-sm fcs-icon-unmuted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive Hotspot Tag in Center */}
            <div className="fcs-hotspot-wrap">
              <button
                type="button"
                onClick={() => openModal('hero-edit')}
                className="fcs-hotspot-btn fcs-hotspot-ring"
              >
                <span className="fcs-hotspot-plus">
                  <svg className="fcs-icon-xs" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                  </svg>
                </span>
                <span>Shop This Look</span>
              </button>
            </div>

            {/* Bottom Clean White Frosted-Glass Product Pill */}
            <div className="fcs-spotlight__bottom">
              <div className="fcs-product-pill">
                <div className="fcs-product-pill__meta">
                  <img
                    src="https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=200&q=80"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = card2Img;
                    }}
                    alt="Pure White Organic Shirt"
                    className="fcs-product-pill__thumb"
                    loading="lazy"
                  />
                  <div className="fcs-product-pill__text">
                    <p className="fcs-product-pill__eyebrow">100% Organic Cotton</p>
                    <h3 className="fcs-product-pill__title">Organic Linen &amp; Cotton Edit</h3>
                    <p className="fcs-product-pill__price">
                      ₹2,499 <span className="fcs-product-pill__compare">₹3,299</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openModal('hero-edit')}
                  className="fcs-quick-view-btn"
                >
                  Quick View
                </button>
              </div>
            </div>
          </div>

          {/* COLUMN 2 (4 COLS): CUSTOMER REVIEW & STYLE CARDS (2x2) */}
          <div className="fcs-cards-grid">
            {/* CARD A: Verified Buyer Photo Card */}
            <article
              data-category="men"
              onClick={() => openModal('card-a')}
              className={`fcs-style-card ${!isCategoryVisible('men') ? 'fcs-item--dimmed' : ''}`}
            >
              <img
                src="https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=600&q=80"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = card1Img;
                }}
                alt="Obsidian Tailored Shirt"
                className="fcs-style-card__img"
                loading="lazy"
              />

              <div className="fcs-style-card__top">
                <span className="fcs-card-badge">
                  <svg className="fcs-icon-check" viewBox="0 0 20 20" fill="currentColor">
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Verified Buyer
                </span>
              </div>

              <div className="fcs-bubble">
                <div className="fcs-bubble__row">
                  <span className="fcs-bubble__author">Aarav M.</span>
                  <span className="fcs-bubble__stars" aria-label="5 out of 5 stars">★★★★★</span>
                </div>
                <p className="fcs-bubble__quote">“Super fast 2-day delivery &amp; zero shrinkage!”</p>
              </div>
            </article>

            {/* CARD B: Fabric & Craft Close-up Card */}
            <article
              data-category="women"
              onClick={() => openModal('card-b')}
              className={`fcs-style-card fcs-style-card--white ${!isCategoryVisible('women') ? 'fcs-item--dimmed' : ''}`}
            >
              <img
                src="https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=600&q=80"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = card2Img;
                }}
                alt="Pure White Linen Weave"
                className="fcs-style-card__img"
                loading="lazy"
              />

              <div className="fcs-style-card__top">
                <span className="fcs-card-badge">
                  <svg className="fcs-icon-zoom" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM10.5 7.5v6m3-3h-6" />
                  </svg>
                  Zoom • 180 GSM Weave
                </span>
              </div>

              <div className="fcs-bubble">
                <p className="fcs-bubble__quote fcs-bubble__quote--dark">“The weave and fit feel bespoke.”</p>
                <div className="fcs-bubble__footer">
                  <span className="fcs-bubble__location">— Riya S., Mumbai</span>
                  <span className="fcs-bubble__action">Inspect</span>
                </div>
              </div>
            </article>

            {/* CARD C: Street Style / Outfit Pairing Card */}
            <article
              data-category="men"
              onClick={() => openModal('card-c')}
              className={`fcs-style-card ${!isCategoryVisible('men') ? 'fcs-item--dimmed' : ''}`}
            >
              <img
                src="https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=600&q=80"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = card3Img;
                }}
                alt="Terracotta Relaxed Shirt"
                className="fcs-style-card__img"
                loading="lazy"
              />

              <div className="fcs-style-card__top">
                <span className="fcs-card-badge fcs-card-badge--dark">Trending Fit</span>
              </div>

              <div className="fcs-quick-shop-bar">
                <div className="fcs-quick-shop-bar__meta">
                  <p className="fcs-quick-shop-bar__title">Terracotta Linen Shirt</p>
                  <p className="fcs-quick-shop-bar__sub">₹2,199 • Relaxed Cut</p>
                </div>
                <span className="fcs-quick-shop-bar__arrow">
                  <svg className="fcs-icon-xs-arrow" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 19.5l15-15m0 0H8.25m11.25 0v11.25" />
                  </svg>
                </span>
              </div>
            </article>

            {/* CARD D: Editorial Curated Drop Card */}
            <article
              data-category="women"
              onClick={() => openModal('card-d')}
              className={`fcs-style-card ${!isCategoryVisible('women') ? 'fcs-item--dimmed' : ''}`}
            >
              <img
                src="https://images.unsplash.com/photo-1586363104862-3a5e2ab60d99?auto=format&fit=crop&w=600&q=80"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = card4Img;
                }}
                alt="The Minimalist Wardrobe"
                className="fcs-style-card__img"
                loading="lazy"
              />

              <div className="fcs-style-card__top fcs-style-card__top--split">
                <span className="fcs-card-badge fcs-card-badge--caps">Curated Drop</span>
                <span className="fcs-card-badge fcs-card-badge--muted">12 Pieces</span>
              </div>

              <div className="fcs-bubble">
                <p className="fcs-bubble__eyebrow">Capsule Edit</p>
                <div className="fcs-bubble__title-row">
                  <h4 className="fcs-bubble__title">The Minimalist Wardrobe</h4>
                  <svg className="fcs-bubble__arrow" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </div>
              </div>
            </article>
          </div>

          {/* COLUMN 3 (3 COLS): INTERACTIVE CATEGORY RAIL */}
          <div className="fcs-category-rail" role="navigation" aria-label="Showcase categories">
            <button
              type="button"
              data-category="women"
              onClick={() => openModal('cat-women')}
              className={`fcs-cat-card ${!isCategoryVisible('women') ? 'fcs-item--dimmed' : ''}`}
            >
              <div className="fcs-cat-card__left">
                <div className="fcs-cat-card__thumb-wrap">
                  <img
                    src="https://images.unsplash.com/photo-1598554747436-c9293d6a588f?auto=format&fit=crop&w=300&q=80"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = iconWomens;
                    }}
                    alt="Women's Tailored Shirts"
                    className="fcs-cat-card__thumb"
                    loading="lazy"
                  />
                </div>
                <div className="fcs-cat-card__text">
                  <span className="fcs-cat-card__count">24 Styles</span>
                  <h3 className="fcs-cat-card__title">Women’s Tailored Shirts</h3>
                  <p className="fcs-cat-card__desc">Crisp poplin &amp; fluid linen</p>
                </div>
              </div>
              <div className="fcs-cat-card__chevron">
                <svg className="fcs-icon-sm" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </button>

            <button
              type="button"
              data-category="men"
              onClick={() => openModal('cat-men')}
              className={`fcs-cat-card ${!isCategoryVisible('men') ? 'fcs-item--dimmed' : ''}`}
            >
              <div className="fcs-cat-card__left">
                <div className="fcs-cat-card__thumb-wrap">
                  <img
                    src="https://images.unsplash.com/photo-1620012253295-c15cc3e65df4?auto=format&fit=crop&w=300&q=80"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = iconMens;
                    }}
                    alt="Men's Everyday Linen"
                    className="fcs-cat-card__thumb"
                    loading="lazy"
                  />
                </div>
                <div className="fcs-cat-card__text">
                  <span className="fcs-cat-card__count">38 Styles</span>
                  <h3 className="fcs-cat-card__title">Men’s Everyday Linen</h3>
                  <p className="fcs-cat-card__desc">Breathable button-downs</p>
                </div>
              </div>
              <div className="fcs-cat-card__chevron">
                <svg className="fcs-icon-sm" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </button>

            <button
              type="button"
              data-category="home"
              onClick={() => openModal('cat-home')}
              className={`fcs-cat-card ${!isCategoryVisible('home') ? 'fcs-item--dimmed' : ''}`}
            >
              <div className="fcs-cat-card__left">
                <div className="fcs-cat-card__thumb-wrap">
                  <img
                    src="https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=300&q=80"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = iconTextiles;
                    }}
                    alt="Artisanal Home Textiles"
                    className="fcs-cat-card__thumb"
                    loading="lazy"
                  />
                </div>
                <div className="fcs-cat-card__text">
                  <span className="fcs-cat-card__count">16 Styles</span>
                  <h3 className="fcs-cat-card__title">Artisanal Home Textiles</h3>
                  <p className="fcs-cat-card__desc">Handloom throws &amp; cushions</p>
                </div>
              </div>
              <div className="fcs-cat-card__chevron">
                <svg className="fcs-icon-sm" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* 3. QUICK-PREVIEW PRODUCT & STORY MODAL */}
      {activeModalData &&
        createPortal(
          <div
            className="fcs-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="fcs-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}
          >
            <div className="fcs-modal">
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="fcs-modal__close"
              >
                <svg className="fcs-icon-sm" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>

              <div className="fcs-modal__grid">
                <div className="fcs-modal__media">
                  <img
                    src={activeModalData.image}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = activeModalData.fallbackImage;
                    }}
                    alt={activeModalData.title}
                    className="fcs-modal__img"
                  />
                  <span className="fcs-modal__badge">{activeModalData.badge}</span>
                </div>

                <div className="fcs-modal__body">
                  <div>
                    <p className="fcs-modal__category">{activeModalData.category}</p>
                    <h3 id="fcs-modal-title" className="fcs-modal__title">
                      {activeModalData.title}
                    </h3>
                    <p className="fcs-modal__price">{activeModalData.price}</p>

                    <div className="fcs-modal__review">
                      <div className="fcs-modal__review-head">
                        <span className="fcs-modal__reviewer">{activeModalData.reviewer}</span>
                        <span className="fcs-bubble__stars" aria-label="5 out of 5 stars">★★★★★</span>
                      </div>
                      <p className="fcs-modal__review-text">{activeModalData.reviewText}</p>
                    </div>

                    <div className="fcs-modal__sizes">
                      <span className="fcs-modal__size-label">Select Size</span>
                      <div className="fcs-modal__size-list">
                        {SIZES.map((size) => (
                          <button
                            key={size}
                            type="button"
                            onClick={() => setSelectedSize(size)}
                            className={`fcs-size-pill ${selectedSize === size ? 'fcs-size-pill--active' : ''}`}
                          >
                            {size}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="fcs-modal__actions">
                    <button type="button" onClick={handleAddToBag} className="fcs-add-bag-btn">
                      <svg className="fcs-icon-sm" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z"
                        />
                      </svg>
                      <span>Add to Bag</span>
                    </button>
                    <Link
                      to={activeModalData.shopLink}
                      onClick={closeModal}
                      className="fcs-modal__shop-link"
                    >
                      Browse Full Collection →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* 4. NON-INTRUSIVE TOAST NOTIFICATION */}
      {createPortal(
        <div className={`fcs-toast ${toastState.visible ? 'fcs-toast--visible' : ''}`} role="status" aria-live="polite">
          <div className="fcs-toast__inner">
            <span className="fcs-toast__dot" aria-hidden="true" />
            <span>{toastState.message || 'Added to your KavyStore bag'}</span>
          </div>
        </div>,
        document.body
      )}
    </section>
  );
}
