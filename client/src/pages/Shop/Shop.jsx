import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../../utils/api';
import { useTheme } from '../../context/ThemeContext';
import { usePageMeta } from '../../utils/seo';
import ProductCard from '../../components/ProductCard/ProductCard';
import FilterPanel, { FILTER_COLORS } from '../../components/FilterPanel/FilterPanel';
import Skeleton from '../../components/Skeleton/Skeleton';
import './Shop.css';

const SORT_LABELS = {
  newest: 'Newest First',
  bestseller: 'Best Sellers',
  rating_desc: 'Top Rated',
  price_asc: 'Price: Low to High',
  price_desc: 'Price: High to Low',
  name_asc: 'Name: A to Z',
  name_desc: 'Name: Z to A',
};

function getPageNumbers(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) pages.push('ellipsis-left');
  for (let i = left; i <= right; i += 1) {
    pages.push(i);
  }
  if (right < total - 1) pages.push('ellipsis-right');
  pages.push(total);
  return pages;
}

function formatSlugLabel(slug) {
  if (!slug) return '';
  return slug
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export default function Shop() {
  const { category: urlCategory } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [gridCols, setGridCols] = useState(3); // 3 or 4 on desktop

  const search = searchParams.get('search') || '';
  const rawSort = searchParams.get('sort') || 'newest';
  const sort = rawSort === 'bestsellers' ? 'bestseller' : rawSort;
  const category = urlCategory || searchParams.get('category') || '';
  const gender = searchParams.get('gender') || '';
  const collection = searchParams.get('collection') || '';
  const sale = searchParams.get('sale') || '';
  const size = searchParams.get('size') || '';
  const color = searchParams.get('color') || '';
  const rating = searchParams.get('rating') || '';
  const min_price = searchParams.get('min_price') || searchParams.get('minPrice') || '';
  const max_price = searchParams.get('max_price') || searchParams.get('maxPrice') || '';
  const availability = searchParams.get('availability') || '';
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const limit = parseInt(searchParams.get('limit') || '12', 10) || 12;

  const [searchInput, setSearchInput] = useState(search);
  const searchDebounceRef = useRef(null);

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  const filters = {
    category,
    gender,
    collection,
    sale,
    size,
    color,
    rating,
    min_price,
    max_price,
    availability,
    search,
    sort,
    page,
    limit,
  };

  useEffect(() => {
    api.get('/categories')
      .then((data) => setCategories(data.categories || []))
      .catch((err) => console.error(err));
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const queryParams = new URLSearchParams();
      if (category) queryParams.set('category', category);
      if (gender) queryParams.set('gender', gender);
      if (collection) queryParams.set('collection', collection);
      if (sale) queryParams.set('sale', sale);
      if (size) queryParams.set('size', size);
      if (color) queryParams.set('color', color);
      if (rating) queryParams.set('rating', rating);
      if (search) queryParams.set('search', search);
      if (sort) queryParams.set('sort', sort);
      if (min_price) queryParams.set('min_price', min_price);
      if (max_price) queryParams.set('max_price', max_price);
      if (availability) queryParams.set('availability', availability);
      queryParams.set('page', String(page));
      queryParams.set('limit', String(limit));

      const res = await api.get(`/products?${queryParams.toString()}`);
      setProducts(res.products || []);
      setPagination(res.pagination || { page: 1, total: 0, pages: 1 });
    } catch (err) {
      console.error('Failed to fetch products:', err);
    } finally {
      setLoading(false);
    }
  }, [category, gender, collection, sale, size, color, rating, search, sort, min_price, max_price, availability, page, limit]);

  useEffect(() => {
    fetchProducts();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [fetchProducts]);

  const applyParamUpdates = useCallback(
    (updates) => {
      const newParams = new URLSearchParams(searchParams);
      let shouldLeaveUrlCategory = false;

      Object.entries(updates).forEach(([key, value]) => {
        if (key === 'category' && urlCategory) {
          shouldLeaveUrlCategory = true;
        }
        if (value) {
          newParams.set(key, String(value));
        } else {
          newParams.delete(key);
          if (key === 'max_price') newParams.delete('maxPrice');
          if (key === 'min_price') newParams.delete('minPrice');
        }
      });

      if (!Object.prototype.hasOwnProperty.call(updates, 'page')) {
        newParams.set('page', '1');
      }

      if (shouldLeaveUrlCategory) {
        const qs = newParams.toString();
        navigate(qs ? `/shop?${qs}` : '/shop');
      } else {
        setSearchParams(newParams);
      }
    },
    [searchParams, setSearchParams, urlCategory, navigate]
  );

  const updateParam = useCallback(
    (key, value) => {
      applyParamUpdates({ [key]: value });
    },
    [applyParamUpdates]
  );

  const clearAllFilters = useCallback(() => {
    const newParams = new URLSearchParams();
    if (sort && sort !== 'newest') newParams.set('sort', sort);
    if (limit !== 12) newParams.set('limit', String(limit));
    if (urlCategory) {
      const qs = newParams.toString();
      navigate(qs ? `/shop?${qs}` : '/shop');
    } else {
      setSearchParams(newParams);
    }
  }, [sort, limit, urlCategory, navigate, setSearchParams]);

  const handleSearchInputChange = (val) => {
    setSearchInput(val);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      updateParam('search', val.trim());
    }, 350);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    updateParam('search', searchInput.trim());
  };

  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, []);

  const activeFilterCount = [
    category,
    gender,
    collection,
    sale === 'true' ? 'sale' : '',
    size,
    color,
    rating,
    min_price || max_price ? 'price' : '',
    availability,
    search,
  ].filter(Boolean).length;

  const hasFilters = activeFilterCount > 0;

  const matchedCategory = useMemo(
    () => categories.find((c) => c.slug === category),
    [categories, category]
  );

  const pageTitle = search
    ? `Results for "${search}"`
    : sale === 'true'
    ? 'Sale & Limited Offers'
    : collection
    ? formatSlugLabel(collection)
    : matchedCategory?.name || (category ? formatSlugLabel(category) : gender ? `${formatSlugLabel(gender)}'s Edit` : 'Shop All');

  const pageSubtitle = search
    ? `Curated matches across our entire catalog for "${search}".`
    : sale === 'true'
    ? 'Exclusive markdowns on signature silhouettes, outerwear, and everyday essentials.'
    : matchedCategory?.description ||
      'Modern silhouettes crafted for everyday wear — explore elevated essentials, outerwear, and seasonal drops.';

  const { siteName } = useTheme();
  const brandName = (siteName || 'KavyStore').trim();

  const kickerText = sale === 'true'
    ? 'SEASONAL MARKDOWNS'
    : category
    ? 'CATEGORY EDIT'
    : collection
    ? 'CURATED COLLECTION'
    : `${brandName.toUpperCase()} CATALOG`;

  usePageMeta({
    title: `${pageTitle} — ${brandName}`,
    description: pageSubtitle,
  });

  const startIdx = pagination.total === 0 ? 0 : (page - 1) * limit + 1;
  const endIdx = Math.min(pagination.total, (page - 1) * limit + products.length);
  const pageNumbers = useMemo(() => getPageNumbers(page, pagination.pages || 1), [page, pagination.pages]);

  const activeColorObj = color
    ? FILTER_COLORS.find((c) => c.name.toLowerCase() === color.toLowerCase())
    : null;

  const effectiveCols = desktopSidebarOpen ? gridCols : Math.max(gridCols, 4);

  return (
    <div className="shop-page container">
      {/* ─── 1. Editorial Shop Hero Banner ──────────────────────── */}
      <section className="shop-hero">
        <div className="shop-hero__glow" aria-hidden="true" />

        <div className="shop-hero__top">
          <nav className="shop-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            {category || collection || sale === 'true' || search ? (
              <>
                <Link to="/shop">Shop</Link>
                <span aria-hidden="true">/</span>
                <span className="shop-breadcrumb__current">{pageTitle}</span>
              </>
            ) : (
              <span className="shop-breadcrumb__current">Shop All</span>
            )}
          </nav>

          <div className="shop-hero__trust-pills">
            <span className="shop-hero__trust-pill">
              <span className="shop-hero__trust-dot" />
              {pagination.total} {pagination.total === 1 ? 'Style' : 'Styles'}
            </span>
            <span className="shop-hero__trust-pill">Free Shipping ₹1,999+</span>
          </div>
        </div>

        <div className="shop-hero__body">
          <div className="shop-hero__copy">
            <span className="shop-hero__kicker">
              <span className="shop-hero__kicker-slash">/</span>
              {kickerText}
            </span>
            <h1 className="shop-hero__title">{pageTitle}</h1>
            <p className="shop-hero__subtitle">{pageSubtitle}</p>
          </div>

          <form className="shop-hero__search" onSubmit={handleSearchSubmit} role="search">
            <svg className="shop-hero__search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="search"
              className="shop-hero__search-input"
              placeholder="Search jackets, tees, denim, dresses..."
              aria-label="Search products in shop"
              value={searchInput}
              onChange={(e) => handleSearchInputChange(e.target.value)}
            />
            {searchInput && (
              <button
                type="button"
                className="shop-hero__search-clear"
                aria-label="Clear search"
                onClick={() => {
                  setSearchInput('');
                  updateParam('search', '');
                }}
              >
                ✕
              </button>
            )}
            <button type="submit" className="shop-hero__search-btn">
              Search
            </button>
          </form>
        </div>
      </section>

      {/* ─── 2. Quick Category & Deals Strip ─────────────────────── */}
      <div className="shop-cat-strip" role="navigation" aria-label="Quick category filter">
        <button
          type="button"
          className={`shop-cat-pill ${!category && sale !== 'true' ? 'is-active' : ''}`}
          onClick={() => applyParamUpdates({ category: '', sale: '' })}
        >
          All Styles
        </button>

        <button
          type="button"
          className={`shop-cat-pill shop-cat-pill--sale ${sale === 'true' ? 'is-active' : ''}`}
          onClick={() => updateParam('sale', sale === 'true' ? '' : 'true')}
        >
          <span className="shop-cat-pill__fire" aria-hidden="true">%</span>
          On Sale
        </button>

        {categories.map((cat) => {
          const isActive = category === cat.slug;
          return (
            <button
              type="button"
              key={cat.id}
              className={`shop-cat-pill ${isActive ? 'is-active' : ''}`}
              onClick={() => updateParam('category', isActive ? '' : cat.slug)}
            >
              <span>{cat.name}</span>
              {typeof cat.product_count === 'number' && cat.product_count > 0 && (
                <span className="shop-cat-pill__count">{cat.product_count}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* ─── 3. Sticky Control Toolbar ──────────────────────────── */}
      <div className="shop-toolbar">
        <div className="shop-toolbar__left">
          {/* Desktop Sidebar Toggle */}
          <button
            type="button"
            className="shop-toolbar__filter-btn shop-toolbar__filter-btn--desktop"
            onClick={() => setDesktopSidebarOpen((prev) => !prev)}
            aria-expanded={desktopSidebarOpen}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="4" y1="21" x2="4" y2="14" />
              <line x1="4" y1="10" x2="4" y2="3" />
              <line x1="12" y1="21" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12" y2="3" />
              <line x1="20" y1="21" x2="20" y2="16" />
              <line x1="20" y1="12" x2="20" y2="3" />
              <line x1="1" y1="14" x2="7" y2="14" />
              <line x1="9" y1="8" x2="15" y2="8" />
              <line x1="17" y1="16" x2="23" y2="16" />
            </svg>
            <span>{desktopSidebarOpen ? 'Hide Filters' : 'Show Filters'}</span>
            {activeFilterCount > 0 && (
              <span className="shop-toolbar__badge">{activeFilterCount}</span>
            )}
          </button>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            className="shop-toolbar__filter-btn shop-toolbar__filter-btn--mobile"
            onClick={() => setMobileFiltersOpen(true)}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="shop-toolbar__badge">{activeFilterCount}</span>
            )}
          </button>

          <p className="shop-toolbar__summary">
            {loading ? (
              'Loading collection...'
            ) : pagination.total === 0 ? (
              '0 products found'
            ) : (
              <>
                Showing <strong>{startIdx}–{endIdx}</strong> of <strong>{pagination.total}</strong> products
              </>
            )}
          </p>
        </div>

        <div className="shop-toolbar__right">
          {/* Grid Column Switcher (Desktop) */}
          <div className="shop-density" role="group" aria-label="Grid layout density">
            <button
              type="button"
              className={`shop-density__btn ${effectiveCols === 3 ? 'is-active' : ''}`}
              onClick={() => {
                setDesktopSidebarOpen(true);
                setGridCols(3);
              }}
              title="3-column spacious view"
              aria-label="3-column view"
            >
              <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <rect x="1" y="2" width="3.8" height="12" rx="1" />
                <rect x="6.1" y="2" width="3.8" height="12" rx="1" />
                <rect x="11.2" y="2" width="3.8" height="12" rx="1" />
              </svg>
            </button>
            <button
              type="button"
              className={`shop-density__btn ${effectiveCols === 4 ? 'is-active' : ''}`}
              onClick={() => setGridCols(4)}
              title="4-column compact view"
              aria-label="4-column view"
            >
              <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <rect x="0.8" y="2" width="2.8" height="12" rx="0.8" />
                <rect x="4.6" y="2" width="2.8" height="12" rx="0.8" />
                <rect x="8.4" y="2" width="2.8" height="12" rx="0.8" />
                <rect x="12.2" y="2" width="2.8" height="12" rx="0.8" />
              </svg>
            </button>
          </div>

          <div className="shop-select-wrap">
            <label htmlFor="shop-limit-select" className="shop-select-label">Show</label>
            <select
              id="shop-limit-select"
              className="shop-select"
              value={limit}
              onChange={(e) => updateParam('limit', e.target.value)}
            >
              <option value="12">12</option>
              <option value="24">24</option>
              <option value="48">48</option>
            </select>
          </div>

          <div className="shop-select-wrap shop-select-wrap--sort">
            <label htmlFor="shop-sort-select" className="shop-select-label">Sort</label>
            <select
              id="shop-sort-select"
              className="shop-select shop-select--sort"
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
            >
              {Object.entries(SORT_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ─── 4. Active Filter Chips ─────────────────────────────── */}
      {hasFilters && (
        <div className="shop-active-filters" aria-label="Active filters">
          <span className="shop-active-filters__label">Active:</span>

          {category && (
            <button type="button" className="shop-filter-chip" onClick={() => updateParam('category', '')}>
              <span>Category: {matchedCategory?.name || formatSlugLabel(category)}</span>
              <span className="shop-filter-chip__x" aria-hidden="true">✕</span>
            </button>
          )}

          {gender && (
            <button type="button" className="shop-filter-chip" onClick={() => updateParam('gender', '')}>
              <span>Gender: {formatSlugLabel(gender)}</span>
              <span className="shop-filter-chip__x" aria-hidden="true">✕</span>
            </button>
          )}

          {collection && (
            <button type="button" className="shop-filter-chip" onClick={() => updateParam('collection', '')}>
              <span>Collection: {formatSlugLabel(collection)}</span>
              <span className="shop-filter-chip__x" aria-hidden="true">✕</span>
            </button>
          )}

          {sale === 'true' && (
            <button type="button" className="shop-filter-chip shop-filter-chip--sale" onClick={() => updateParam('sale', '')}>
              <span>On Sale</span>
              <span className="shop-filter-chip__x" aria-hidden="true">✕</span>
            </button>
          )}

          {size && (
            <button type="button" className="shop-filter-chip" onClick={() => updateParam('size', '')}>
              <span>Size: {size}</span>
              <span className="shop-filter-chip__x" aria-hidden="true">✕</span>
            </button>
          )}

          {color && (
            <button type="button" className="shop-filter-chip" onClick={() => updateParam('color', '')}>
              {activeColorObj && (
                <span
                  className="shop-filter-chip__swatch"
                  style={{ backgroundColor: activeColorObj.hex }}
                />
              )}
              <span>Color: {formatSlugLabel(color)}</span>
              <span className="shop-filter-chip__x" aria-hidden="true">✕</span>
            </button>
          )}

          {rating && (
            <button type="button" className="shop-filter-chip" onClick={() => updateParam('rating', '')}>
              <span>{rating}★ &amp; above</span>
              <span className="shop-filter-chip__x" aria-hidden="true">✕</span>
            </button>
          )}

          {(min_price || max_price) && (
            <button
              type="button"
              className="shop-filter-chip"
              onClick={() => applyParamUpdates({ min_price: '', max_price: '' })}
            >
              <span>₹{min_price || 0} – {max_price ? `₹${max_price}` : '∞'}</span>
              <span className="shop-filter-chip__x" aria-hidden="true">✕</span>
            </button>
          )}

          {availability && (
            <button type="button" className="shop-filter-chip" onClick={() => updateParam('availability', '')}>
              <span>{availability === 'in_stock' ? 'In Stock' : 'Out of Stock'}</span>
              <span className="shop-filter-chip__x" aria-hidden="true">✕</span>
            </button>
          )}

          {search && (
            <button
              type="button"
              className="shop-filter-chip"
              onClick={() => {
                setSearchInput('');
                updateParam('search', '');
              }}
            >
              <span>Search: &ldquo;{search}&rdquo;</span>
              <span className="shop-filter-chip__x" aria-hidden="true">✕</span>
            </button>
          )}

          <button type="button" className="shop-active-filters__clear" onClick={clearAllFilters}>
            Clear All
          </button>
        </div>
      )}

      {/* ─── 5. Main Two-Column Shop Layout ─────────────────────── */}
      <div className={`shop-workspace ${desktopSidebarOpen ? 'has-sidebar' : 'no-sidebar'}`}>
        {desktopSidebarOpen && (
          <div className="shop-sidebar-col">
            <FilterPanel
              variant="sidebar"
              categories={categories}
              filters={filters}
              onFilterChange={updateParam}
              onBatchFilterChange={applyParamUpdates}
              onClearFilters={clearAllFilters}
              totalResults={pagination.total}
            />
          </div>
        )}

        <div className="shop-catalog-col">
          {loading ? (
            <div className={`shop-skeleton-wrap shop-cols-${effectiveCols}`}>
              <Skeleton variant="product-grid" count={Math.min(limit, 12)} />
            </div>
          ) : products.length === 0 ? (
            <div className="shop-empty-card">
              <div className="shop-empty-card__icon" aria-hidden="true">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <path d="M21 21l-4.35-4.35" />
                  <path d="M8 11h6" />
                </svg>
              </div>
              <h2 className="shop-empty-card__title">No matching pieces found</h2>
              <p className="shop-empty-card__desc">
                Try clearing a few filters or searching a broader term to explore more of {brandName}.
              </p>
              <div className="shop-empty-card__actions">
                {hasFilters && (
                  <button type="button" className="shop-empty-btn shop-empty-btn--primary" onClick={clearAllFilters}>
                    Reset All Filters
                  </button>
                )}
                <Link to="/collections" className="shop-empty-btn shop-empty-btn--outline">
                  View Collections
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className={`product-grid shop-product-grid shop-cols-${effectiveCols}`}>
                {products.map((p, idx) => (
                  <ProductCard key={p.id} product={p} index={idx} />
                ))}
              </div>

              {/* ─── 6. Smart Numbered Pagination ───────────────── */}
              {pagination.pages > 1 && (
                <nav className="shop-pagination" aria-label="Pagination">
                  <button
                    type="button"
                    className="shop-page-nav"
                    disabled={page <= 1}
                    onClick={() => updateParam('page', String(page - 1))}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="15 18 9 12 15 6" />
                    </svg>
                    <span>Prev</span>
                  </button>

                  <div className="shop-page-numbers">
                    {pageNumbers.map((item, idx) =>
                      typeof item === 'string' ? (
                        <span key={`${item}-${idx}`} className="shop-page-ellipsis" aria-hidden="true">
                          ···
                        </span>
                      ) : (
                        <button
                          type="button"
                          key={item}
                          className={`shop-page-num ${item === page ? 'is-active' : ''}`}
                          onClick={() => updateParam('page', String(item))}
                          aria-current={item === page ? 'page' : undefined}
                        >
                          {item}
                        </button>
                      )
                    )}
                  </div>

                  <span className="shop-page-mobile-info">
                    Page {page} of {pagination.pages}
                  </span>

                  <button
                    type="button"
                    className="shop-page-nav"
                    disabled={page >= pagination.pages}
                    onClick={() => updateParam('page', String(page + 1))}
                  >
                    <span>Next</span>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile / Tablet Filter Drawer */}
      <FilterPanel
        variant="drawer"
        categories={categories}
        filters={filters}
        onFilterChange={updateParam}
        onBatchFilterChange={applyParamUpdates}
        onClearFilters={clearAllFilters}
        isOpenMobile={mobileFiltersOpen}
        onCloseMobile={() => setMobileFiltersOpen(false)}
        totalResults={pagination.total}
      />
    </div>
  );
}
