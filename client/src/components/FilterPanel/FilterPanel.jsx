import { useState, useEffect } from 'react';
import './FilterPanel.css';

const AVAILABILITY = [
  { label: 'All Items', value: '' },
  { label: 'In Stock Only', value: 'in_stock' },
  { label: 'Out of Stock', value: 'out_of_stock' },
];

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '28', '30', '32', '34'];

export const FILTER_COLORS = [
  { name: 'Black', hex: '#111111' },
  { name: 'White', hex: '#FFFFFF', light: true },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Green', hex: '#16A34A' },
  { name: 'Beige', hex: '#D6C7A9', light: true },
  { name: 'Grey', hex: '#64748B' },
  { name: 'Brown', hex: '#7C4A2D' },
  { name: 'Pink', hex: '#EC4899' },
  { name: 'Red', hex: '#DC2626' },
];

const PRICE_PRESETS = [
  { label: 'Under ₹1,500', min: '', max: '1500' },
  { label: '₹1,500 – ₹3,000', min: '1500', max: '3000' },
  { label: '₹3,000 – ₹5,000', min: '3000', max: '5000' },
  { label: '₹5,000+', min: '5000', max: '' },
];

const RATINGS = [
  { label: 'All Ratings', value: '' },
  { label: '4★ & above', value: '4' },
  { label: '3★ & above', value: '3' },
];

export default function FilterPanel({
  categories = [],
  filters = {},
  onFilterChange,
  onBatchFilterChange,
  onClearFilters,
  variant = 'sidebar',
  isOpenMobile = false,
  onCloseMobile,
  totalResults = 0,
}) {
  const [expanded, setExpanded] = useState({
    categories: true,
    price: true,
    size: true,
    color: true,
    sale: true,
    rating: false,
    availability: false,
  });

  const [minDraft, setMinDraft] = useState(filters.min_price || '');
  const [maxDraft, setMaxDraft] = useState(filters.max_price || '');

  useEffect(() => {
    setMinDraft(filters.min_price || '');
    setMaxDraft(filters.max_price || '');
  }, [filters.min_price, filters.max_price]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (variant !== 'drawer' || !isOpenMobile) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [variant, isOpenMobile]);

  const toggleSection = (section) => {
    setExpanded((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const applyPriceRange = (minVal, maxVal) => {
    if (onBatchFilterChange) {
      onBatchFilterChange({ min_price: minVal, max_price: maxVal });
    } else {
      onFilterChange('min_price', minVal);
      onFilterChange('max_price', maxVal);
    }
  };

  const handlePriceSubmit = (e) => {
    e.preventDefault();
    applyPriceRange(minDraft.trim(), maxDraft.trim());
  };

  const activeFilterCount = [
    filters.category,
    filters.size,
    filters.color,
    filters.sale === 'true' ? 'sale' : '',
    filters.min_price || filters.max_price ? 'price' : '',
    filters.rating,
    filters.availability,
  ].filter(Boolean).length;

  const isDrawer = variant === 'drawer';

  if (isDrawer && !isOpenMobile) {
    return null;
  }

  const panelBody = (
    <aside className={`fp-panel ${isDrawer ? 'fp-panel--drawer' : ''}`} aria-label="Product filters">
      <div className="fp-header">
        <div className="fp-header__title-wrap">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
          <h2 className="fp-title">Filters</h2>
          {activeFilterCount > 0 && (
            <span className="fp-badge">{activeFilterCount}</span>
          )}
        </div>

        <div className="fp-header__actions">
          {activeFilterCount > 0 && (
            <button type="button" className="fp-clear-btn" onClick={onClearFilters}>
              Reset
            </button>
          )}
          {isDrawer && onCloseMobile && (
            <button
              type="button"
              className="fp-close-btn"
              onClick={onCloseMobile}
              aria-label="Close filters"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="fp-scroll">
        {/* On Sale Quick Switch */}
        <div className="fp-sale-card">
          <label className="fp-switch-row">
            <span className="fp-switch-row__text">
              <span className="fp-switch-row__title">On Sale &amp; Offers</span>
              <span className="fp-switch-row__sub">Show discounted drops only</span>
            </span>
            <span className="fp-switch">
              <input
                type="checkbox"
                checked={filters.sale === 'true'}
                onChange={(e) => onFilterChange('sale', e.target.checked ? 'true' : '')}
              />
              <span className="fp-switch__track" />
            </span>
          </label>
        </div>

        {/* Category */}
        <div className="fp-group">
          <button type="button" className="fp-group__header" onClick={() => toggleSection('categories')}>
            <span>Category</span>
            <svg className={`fp-group__chevron ${expanded.categories ? 'is-open' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
          {expanded.categories && (
            <div className="fp-group__content fp-cat-list">
              <button
                type="button"
                className={`fp-cat-item ${!filters.category ? 'is-active' : ''}`}
                onClick={() => onFilterChange('category', '')}
              >
                <span className="fp-cat-item__dot" />
                <span className="fp-cat-item__name">All Categories</span>
              </button>
              {categories.map((cat) => {
                const active = filters.category === cat.slug;
                return (
                  <button
                    type="button"
                    key={cat.id}
                    className={`fp-cat-item ${active ? 'is-active' : ''}`}
                    onClick={() => onFilterChange('category', active ? '' : cat.slug)}
                  >
                    <span className="fp-cat-item__dot" />
                    <span className="fp-cat-item__name">{cat.name}</span>
                    <span className="fp-cat-item__count">{cat.product_count || 0}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Price Range */}
        <div className="fp-group">
          <button type="button" className="fp-group__header" onClick={() => toggleSection('price')}>
            <span>Price Range</span>
            <svg className={`fp-group__chevron ${expanded.price ? 'is-open' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
          {expanded.price && (
            <div className="fp-group__content">
              <div className="fp-preset-grid">
                {PRICE_PRESETS.map((preset) => {
                  const isSelected =
                    (filters.min_price || '') === preset.min &&
                    (filters.max_price || '') === preset.max;
                  return (
                    <button
                      type="button"
                      key={preset.label}
                      className={`fp-preset-chip ${isSelected ? 'is-active' : ''}`}
                      onClick={() =>
                        isSelected
                          ? applyPriceRange('', '')
                          : applyPriceRange(preset.min, preset.max)
                      }
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <form className="fp-price-form" onSubmit={handlePriceSubmit}>
                <div className="fp-price-field">
                  <span className="fp-price-currency">₹</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="Min"
                    aria-label="Minimum price"
                    value={minDraft}
                    onChange={(e) => setMinDraft(e.target.value)}
                  />
                </div>
                <span className="fp-price-sep">–</span>
                <div className="fp-price-field">
                  <span className="fp-price-currency">₹</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="Max"
                    aria-label="Maximum price"
                    value={maxDraft}
                    onChange={(e) => setMaxDraft(e.target.value)}
                  />
                </div>
                <button type="submit" className="fp-price-apply">
                  Go
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Size */}
        <div className="fp-group">
          <button type="button" className="fp-group__header" onClick={() => toggleSection('size')}>
            <span>Size</span>
            <svg className={`fp-group__chevron ${expanded.size ? 'is-open' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
          {expanded.size && (
            <div className="fp-group__content fp-size-grid">
              {SIZES.map((sz) => {
                const active = filters.size === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    className={`fp-size-chip ${active ? 'is-active' : ''}`}
                    onClick={() => onFilterChange('size', active ? '' : sz)}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Color Swatches */}
        <div className="fp-group">
          <button type="button" className="fp-group__header" onClick={() => toggleSection('color')}>
            <span>Color</span>
            <svg className={`fp-group__chevron ${expanded.color ? 'is-open' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
          {expanded.color && (
            <div className="fp-group__content fp-color-grid">
              {FILTER_COLORS.map((clr) => {
                const active = filters.color?.toLowerCase() === clr.name.toLowerCase();
                return (
                  <button
                    key={clr.name}
                    type="button"
                    className={`fp-color-chip ${active ? 'is-active' : ''}`}
                    onClick={() => onFilterChange('color', active ? '' : clr.name.toLowerCase())}
                    title={clr.name}
                  >
                    <span
                      className={`fp-color-swatch ${clr.light ? 'is-light' : ''}`}
                      style={{ backgroundColor: clr.hex }}
                    />
                    <span className="fp-color-name">{clr.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Customer Rating */}
        <div className="fp-group">
          <button type="button" className="fp-group__header" onClick={() => toggleSection('rating')}>
            <span>Customer Rating</span>
            <svg className={`fp-group__chevron ${expanded.rating ? 'is-open' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
          {expanded.rating && (
            <div className="fp-group__content fp-radio-list">
              {RATINGS.map((r) => {
                const active = (filters.rating || '') === r.value;
                return (
                  <button
                    type="button"
                    key={r.value || 'all'}
                    className={`fp-radio-row ${active ? 'is-active' : ''}`}
                    onClick={() => onFilterChange('rating', r.value)}
                  >
                    <span className="fp-radio-circle" />
                    <span>{r.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Availability */}
        <div className="fp-group">
          <button type="button" className="fp-group__header" onClick={() => toggleSection('availability')}>
            <span>Availability</span>
            <svg className={`fp-group__chevron ${expanded.availability ? 'is-open' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
          {expanded.availability && (
            <div className="fp-group__content fp-radio-list">
              {AVAILABILITY.map((avail) => {
                const active = (filters.availability || '') === avail.value;
                return (
                  <button
                    type="button"
                    key={avail.value || 'all'}
                    className={`fp-radio-row ${active ? 'is-active' : ''}`}
                    onClick={() => onFilterChange('availability', avail.value)}
                  >
                    <span className="fp-radio-circle" />
                    <span>{avail.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {isDrawer && onCloseMobile && (
        <div className="fp-drawer-footer">
          <button type="button" className="fp-drawer-apply" onClick={onCloseMobile}>
            View {totalResults} {totalResults === 1 ? 'Product' : 'Products'}
          </button>
        </div>
      )}
    </aside>
  );

  if (isDrawer) {
    return (
      <div className="fp-drawer-overlay" onClick={onCloseMobile} role="dialog" aria-modal="true" aria-label="Filter products">
        <div className="fp-drawer-sheet" onClick={(e) => e.stopPropagation()}>
          {panelBody}
        </div>
      </div>
    );
  }

  return panelBody;
}
