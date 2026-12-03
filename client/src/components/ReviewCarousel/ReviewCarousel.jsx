import { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../Toast/Toast';
import { api, formatDate } from '../../utils/api';
import './ReviewCarousel.css';

const DEFAULT_REVIEWS = [
  {
    id: 'default-1',
    name: 'Ananya Deshmukh',
    initials: 'AD',
    city: 'Mumbai',
    rating: 5,
    date: '2d ago',
    comment: 'Premium finish & super fast delivery! Packaging felt like a luxury unboxing and build quality is solid.',
    product: 'Aero Leather Tote',
  },
  {
    id: 'default-2',
    name: 'Rohan Mehta',
    initials: 'RM',
    city: 'Ahmedabad',
    rating: 5,
    date: '1w ago',
    comment: 'Worth every rupee. Fits like a dream and the fabric breathes really well in Indian weather.',
    product: 'Linen Overshirt',
  },
  {
    id: 'default-3',
    name: 'Priya Nair',
    initials: 'PN',
    city: 'Bengaluru',
    rating: 5,
    date: '2w ago',
    comment: 'Minimalist, elegant & sturdy. Bought this as a gift and delivered in less than 48 hours.',
    product: 'Chrono Slate Watch',
  },
  {
    id: 'default-4',
    name: 'Vikram Singh',
    initials: 'VS',
    city: 'New Delhi',
    rating: 4,
    date: '3w ago',
    comment: 'Great product and super smooth doorstep exchange within 2 days. Very durable feel.',
    product: 'Urban Backpack',
  },
  {
    id: 'default-5',
    name: 'Sneha Kulkarni',
    initials: 'SK',
    city: 'Pune',
    rating: 5,
    date: '1m ago',
    comment: 'My fourth order from KavyStore. Consistent quality every single time with clean detailing.',
    product: 'Matte Travel Flask',
  },
  {
    id: 'default-6',
    name: 'Kabir Malhotra',
    initials: 'KM',
    city: 'Chandigarh',
    rating: 5,
    date: '1m ago',
    comment: 'Looks even better in person. Product photos are 100% accurate and comfort is top-notch.',
    product: 'Comfort Sneakers',
  },
];

function getInitials(name) {
  const parts = String(name || 'VB').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'VB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function formatRelativeDate(dateStr) {
  if (!dateStr) return 'Verified';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return 'Verified';
  const diffDays = Math.floor((Date.now() - parsed.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Today';
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)}m ago`;
  return formatDate(dateStr);
}

function StarIcon({ filled = true, className = 'kr-star-icon' }) {
  return (
    <svg
      className={`${className} ${filled ? 'kr-star-icon--filled' : 'kr-star-icon--empty'}`}
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

export default function ReviewCarousel({ reviews = [], products = [] }) {
  const { siteName } = useTheme();
  const { user } = useAuth();
  const toast = useToast();

  const brandName = (siteName || 'KavyStore').trim();
  const wrapperRef = useRef(null);

  const [customReviews, setCustomReviews] = useState([]);
  const [desktopPage, setDesktopPage] = useState(0);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalRating, setModalRating] = useState(5);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerProduct, setReviewerProduct] = useState('');
  const [reviewerText, setReviewerText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Deduplicated product list for datalist autocomplete & backend matching
  const uniqueProducts = useMemo(() => {
    const map = new Map();
    for (const p of products) {
      if (p?.title && p?.slug && !map.has(p.slug)) {
        map.set(p.slug, p);
      }
    }
    return Array.from(map.values());
  }, [products]);

  // Normalize API reviews + prepend newly submitted reviews
  const allReviews = useMemo(() => {
    const base =
      reviews && reviews.length > 0
        ? reviews.map((r, idx) => {
            const name = (r.user_name || r.name || 'Verified Buyer').trim();
            return {
              id: r.id || `rev-${idx}`,
              name,
              initials: r.initials || getInitials(name),
              city: r.city || 'India',
              rating: Math.min(5, Math.max(1, Number(r.rating) || 5)),
              date: r.date || formatRelativeDate(r.created_at),
              comment: r.comment || '',
              product: r.product_title || r.product || `${brandName} Collection`,
              productSlug: r.product_slug || null,
            };
          })
        : DEFAULT_REVIEWS;

    return [...customReviews, ...base];
  }, [reviews, customReviews, brandName]);

  // Responsive breakpoint listener (lg: 1024px)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Clamp desktopPage if reviews count changes
  const maxPages = Math.max(1, Math.ceil(allReviews.length / 3));
  useEffect(() => {
    if (desktopPage >= maxPages) {
      setDesktopPage(0);
    }
  }, [desktopPage, maxPages]);

  // Pre-fill logged-in user's name when opening modal
  useEffect(() => {
    if (isModalOpen && user && !reviewerName) {
      const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ').trim();
      if (fullName) setReviewerName(fullName);
    }
  }, [isModalOpen, user, reviewerName]);

  // Close modal on Escape key
  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  const avgRating = useMemo(() => {
    if (allReviews.length === 0) return '4.8';
    const sum = allReviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0);
    return (sum / allReviews.length).toFixed(1);
  }, [allReviews]);

  const visibleReviews = isDesktop
    ? allReviews.slice(desktopPage * 3, desktopPage * 3 + 3)
    : allReviews;

  const slideReviews = (direction) => {
    if (isDesktop) {
      setDesktopPage((prev) => (prev + direction + maxPages) % maxPages);
    } else if (wrapperRef.current) {
      const scrollAmount = wrapperRef.current.clientWidth * 0.82;
      wrapperRef.current.scrollBy({ left: direction * scrollAmount, behavior: 'smooth' });
    }
  };

  const openModal = () => {
    setModalRating(5);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (!submitting) setIsModalOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const name = reviewerName.trim();
    const productInput = reviewerProduct.trim();
    const comment = reviewerText.trim();

    if (!name || !productInput || comment.length < 5) {
      toast.error('Please enter your name, product, and at least 5 characters.');
      return;
    }

    setSubmitting(true);
    const matchedProduct = uniqueProducts.find(
      (p) =>
        p.title.toLowerCase() === productInput.toLowerCase() ||
        p.slug.toLowerCase() === productInput.toLowerCase()
    );

    if (matchedProduct) {
      try {
        await api.post(`/products/${matchedProduct.slug}/reviews`, {
          user_name: name,
          rating: modalRating,
          comment,
        });
      } catch {
        // Keep optimistic card insertion even if backend is offline
      }
    }

    const newCard = {
      id: `local-${Date.now()}`,
      name,
      initials: getInitials(name),
      city: 'India',
      rating: modalRating,
      date: 'Just now',
      comment,
      product: matchedProduct ? matchedProduct.title : productInput,
      productSlug: matchedProduct ? matchedProduct.slug : null,
    };

    setCustomReviews((prev) => [newCard, ...prev]);
    setDesktopPage(0);
    setReviewerProduct('');
    setReviewerText('');
    setModalRating(5);
    setSubmitting(false);
    setIsModalOpen(false);
    toast.success('Review added! Thank you for your feedback.');
  };

  return (
    <div className="kr-section">
      {/* ─── Slim Header Bar ─── */}
      <div className="kr-header">
        <div className="kr-header__left">
          <div className="kr-header__title-row">
            <h2 className="kr-title">Customer Reviews</h2>
            <div className="kr-rating-pill" aria-label={`${avgRating} out of 5 stars`}>
              <div className="kr-rating-pill__stars">
                {[1, 2, 3, 4, 5].map((s) => (
                  <StarIcon key={s} filled className="kr-star-icon kr-star-icon--sm" />
                ))}
              </div>
              <span className="kr-rating-pill__score">{avgRating}/5</span>
              <span className="kr-rating-pill__count">
                ({allReviews.length} {allReviews.length === 1 ? 'review' : 'reviews'})
              </span>
            </div>
          </div>
          <p className="kr-subtitle">
            Verified feedback from {brandName} shoppers across India
          </p>
        </div>

        {/* Right Actions: Write a Review + Prev / Next Arrows */}
        <div className="kr-actions">
          <button
            type="button"
            className="kr-write-btn"
            onClick={openModal}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z" />
            </svg>
            <span>Write a Review</span>
          </button>

          <div className="kr-nav-arrows">
            <button
              type="button"
              className="kr-arrow-btn"
              onClick={() => slideReviews(-1)}
              aria-label="Previous Reviews"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
            <button
              type="button"
              className="kr-arrow-btn"
              onClick={() => slideReviews(1)}
              aria-label="Next Reviews"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* ─── Compact Review Cards Track / 3-Column Grid ─── */}
      <div ref={wrapperRef} className="kr-cards-track">
        {visibleReviews.map((review) => (
          <article key={review.id} className="kr-card">
            <div className="kr-card__top">
              <div className="kr-card__header-meta">
                <div className="kr-card__stars" aria-label={`${review.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <StarIcon
                      key={star}
                      filled={star <= review.rating}
                      className="kr-star-icon kr-star-icon--sm"
                    />
                  ))}
                </div>
                <span className="kr-card__date">{review.date}</span>
              </div>

              <p className="kr-card__comment">&ldquo;{review.comment}&rdquo;</p>
            </div>

            <div className="kr-card__footer">
              <div className="kr-card__author-wrap">
                <div className="kr-card__avatar" aria-hidden="true">
                  {review.initials}
                </div>
                <div className="kr-card__author-info">
                  <div className="kr-card__name-row">
                    <p className="kr-card__name">{review.name}</p>
                    <svg
                      className="kr-verified-icon"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-label="Verified Buyer"
                    >
                      <title>Verified Buyer</title>
                      <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                  </div>
                  {review.productSlug ? (
                    <Link to={`/product/${review.productSlug}`} className="kr-card__product kr-card__product--link">
                      {review.product}
                    </Link>
                  ) : (
                    <p className="kr-card__product">{review.product}</p>
                  )}
                </div>
              </div>
              <span className="kr-card__city">{review.city}</span>
            </div>
          </article>
        ))}
      </div>

      {/* ─── Compact Write a Review Modal ─── */}
      {isModalOpen && (
        <div
          className="kr-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kr-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="kr-modal">
            <div className="kr-modal__header">
              <h3 id="kr-modal-title" className="kr-modal__title">Write a Review</h3>
              <button
                type="button"
                className="kr-modal__close"
                onClick={closeModal}
                aria-label="Close modal"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="kr-modal__form">
              <div>
                <label className="kr-modal__label">Rating</label>
                <div className="kr-modal__stars">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className="kr-modal__star-btn"
                      onClick={() => setModalRating(star)}
                      aria-label={`Rate ${star} out of 5 stars`}
                    >
                      <StarIcon filled={star <= modalRating} className="kr-star-icon kr-star-icon--lg" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <input
                  type="text"
                  required
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="Your Name (e.g., Aarav Sharma)"
                  className="kr-modal__input"
                />
              </div>

              <div>
                <input
                  type="text"
                  required
                  list="kr-product-suggestions"
                  value={reviewerProduct}
                  onChange={(e) => setReviewerProduct(e.target.value)}
                  placeholder="Product Purchased (e.g., Leather Tote)"
                  className="kr-modal__input"
                />
                {uniqueProducts.length > 0 && (
                  <datalist id="kr-product-suggestions">
                    {uniqueProducts.map((p) => (
                      <option key={p.slug} value={p.title} />
                    ))}
                  </datalist>
                )}
              </div>

              <div>
                <textarea
                  rows={2}
                  required
                  minLength={5}
                  value={reviewerText}
                  onChange={(e) => setReviewerText(e.target.value)}
                  placeholder="Share your quick feedback..."
                  className="kr-modal__textarea"
                />
              </div>

              <div className="kr-modal__footer">
                <button
                  type="button"
                  onClick={closeModal}
                  className="kr-modal__btn kr-modal__btn--cancel"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="kr-modal__btn kr-modal__btn--submit"
                  disabled={submitting}
                >
                  {submitting ? 'Posting...' : 'Post Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
