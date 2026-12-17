import { useState, useRef, useEffect } from 'react';
import { Link, NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../components/Toast/Toast';
import siteLogoWhite from '../../Assets/logo-white.png';
import logoIcon from '../../Assets/logo-icon.png';
import './AdminLayout.css';

const NAV_GROUPS = [
  {
    label: null,
    items: [
      {
        label: 'Home',
        path: '/kavy-admin-x7/dashboard',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
        ),
      },
    ],
  },
  {
    label: 'Store',
    items: [
      {
        label: 'Orders',
        path: '/kavy-admin-x7/orders',
        badge: null,
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <path d="M16 10a4 4 0 01-8 0" />
          </svg>
        ),
      },
      {
        label: 'Products',
        path: '/kavy-admin-x7/products',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        ),
      },
      {
        label: 'Categories',
        path: '/kavy-admin-x7/categories',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
            <rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
          </svg>
        ),
      },
      {
        label: 'Coupons',
        path: '/kavy-admin-x7/coupons',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
            <line x1="7" y1="7" x2="7.01" y2="7" />
          </svg>
        ),
      },
      {
        label: 'Reviews',
        path: '/kavy-admin-x7/reviews',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        ),
      },
      {
        label: 'Inbox',
        path: '/kavy-admin-x7/messages',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
            <polyline points="22,6 12,13 2,6" />
          </svg>
        ),
      },
      {
        label: 'Customers',
        path: '/kavy-admin-x7/customers',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 00-3-3.87" />
            <path d="M16 3.13a4 4 0 010 7.75" />
          </svg>
        ),
      },
      {
        label: 'Payments',
        path: '/kavy-admin-x7/payments',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
            <line x1="1" y1="10" x2="23" y2="10" />
          </svg>
        ),
      },
    ],
  },
  {
    label: 'Content',
    items: [
      {
        label: 'Pages',
        path: '/kavy-admin-x7/pages',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <polyline points="10 9 9 9 8 9" />
          </svg>
        ),
      },
      {
        label: 'Theme',
        path: '/kavy-admin-x7/theme',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 2a14.5 14.5 0 000 20 10 10 0 000-20" />
            <path d="M2 12h20" />
          </svg>
        ),
      },
    ],
  },
  {
    label: 'Admin',
    items: [
      {
        label: 'Settings',
        path: '/kavy-admin-x7/settings',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
          </svg>
        ),
      },
    ],
  },
];

function SearchBar() {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && query.trim()) {
      const q = query.trim().toLowerCase();
      if (q.includes('order') || q.startsWith('kavy-')) navigate('/kavy-admin-x7/orders');
      else if (q.includes('prod')) navigate('/kavy-admin-x7/products');
      else if (q.includes('cust') || q.includes('user')) navigate('/kavy-admin-x7/customers');
      else if (q.includes('coup') || q.includes('disc')) navigate('/kavy-admin-x7/coupons');
      else if (q.includes('cat') || q.includes('col')) navigate('/kavy-admin-x7/categories');
      else if (q.includes('rev')) navigate('/kavy-admin-x7/reviews');
      else if (q.includes('msg') || q.includes('inb') || q.includes('mail')) navigate('/kavy-admin-x7/messages');
      else if (q.includes('pay')) navigate('/kavy-admin-x7/payments');
      else if (q.includes('set')) navigate('/kavy-admin-x7/settings');
      else navigate('/kavy-admin-x7/products');
      setQuery('');
      inputRef.current?.blur();
    }
  };

  return (
    <div className={`admin-search-bar ${focused ? 'admin-search-bar--focused' : ''}`}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
      <input
        ref={inputRef}
        type="text"
        placeholder="Jump to orders, products, coupons... (Ctrl+K)"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="admin-search-bar__input"
      />
      {!focused && <kbd className="admin-search-bar__kbd">⌘K</kbd>}
    </div>
  );
}

export default function AdminLayout() {
  const { user, isAdmin, logout } = useAuth();
  const { siteName, getSetting } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const brandName = (siteName || 'KavyStore').trim();
  const maintenanceRaw = getSetting('general', 'maintenance_mode', '0');
  const maintenanceActive = maintenanceRaw === '1' || maintenanceRaw === 'true' || maintenanceRaw === true;

  useEffect(() => {
    document.title = `${brandName} — Admin Panel`;
  }, [location.pathname, brandName]);

  if (!user || !isAdmin) {
    return (
      <div className="admin-denied">
        <div className="admin-denied__icon">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="12" cy="12" r="10" />
            <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
          </svg>
        </div>
        <h2>Access Denied</h2>
        <p>You need admin privileges to view this page.</p>
        <Link to="/login" className="shopify-btn shopify-btn--primary">Go to Login</Link>
      </div>
    );
  }

  const handleLogout = async () => {
    await logout();
    toast.info('Logged out');
    navigate('/login');
  };

  const isActive = (path) => location.pathname.startsWith(path);

  return (
    <div className="shopify-shell">
      {/* Mobile overlay */}
      {mobileOpen && <div className="shopify-overlay" onClick={() => setMobileOpen(false)} />}

      {/* ── Sidebar ───────────────────────────────── */}
      <aside className={`shopify-sidebar ${mobileOpen ? 'shopify-sidebar--open' : ''}`}>

        {/* Store header */}
        <div className="shopify-sidebar__header">
          <Link to="/kavy-admin-x7" className="shopify-store-btn" onClick={() => setMobileOpen(false)}>
            <div className="shopify-store-btn__icon">
              <img src={logoIcon} alt={brandName} />
            </div>
            <div className="shopify-store-btn__info">
              <span className="shopify-store-btn__name">{brandName}</span>
              <span className="shopify-store-btn__sub">Admin Panel</span>
            </div>
            <svg className="shopify-store-btn__chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </Link>
          <button className="shopify-sidebar__close-btn" onClick={() => setMobileOpen(false)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Nav groups */}
        <nav className="shopify-nav">
          {NAV_GROUPS.map((group, gi) => (
            <div key={gi} className="shopify-nav__group">
              {group.label && (
                <span className="shopify-nav__group-label">{group.label}</span>
              )}
              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={`shopify-nav__item ${isActive(item.path) ? 'shopify-nav__item--active' : ''}`}
                  onClick={() => setMobileOpen(false)}
                  title={item.label}
                >
                  <span className="shopify-nav__item-icon">{item.icon}</span>
                  <span className="shopify-nav__item-label">{item.label}</span>
                  {item.badge && (
                    <span className="shopify-nav__item-badge">{item.badge}</span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        {/* Sidebar footer */}
        <div className="shopify-sidebar__footer">
          <a href="/" target="_blank" rel="noopener noreferrer" className="shopify-nav__item shopify-nav__item--footer" onClick={() => setMobileOpen(false)}>
            <span className="shopify-nav__item-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6" />
                <polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" />
              </svg>
            </span>
            <span className="shopify-nav__item-label">View your store</span>
          </a>
        </div>
      </aside>

      {/* ── Main content ───────────────────────────── */}
      <div className="shopify-main">

        {/* Top bar */}
        <header className="shopify-topbar">
          <button className="shopify-topbar__mobile-menu" onClick={() => setMobileOpen(true)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>

          <div className="shopify-topbar__search">
            <SearchBar />
          </div>

          <div className="shopify-topbar__actions">
            {maintenanceActive && (
              <Link
                to="/kavy-admin-x7/settings"
                title="Storefront is paused in Maintenance Mode — click to manage"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '5px 10px',
                  borderRadius: '999px',
                  background: '#fef3c7',
                  color: '#92400e',
                  border: '1px solid #f59e0b',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#d97706' }} />
                <span>Maintenance ON</span>
              </Link>
            )}
            {/* Notifications -> Orders */}
            <button className="shopify-topbar__icon-btn" title="View Orders" onClick={() => navigate('/kavy-admin-x7/orders')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 01-3.46 0" />
              </svg>
            </button>

            {/* Inbox */}
            <button className="shopify-topbar__icon-btn" title="Customer Inbox & Messages" onClick={() => navigate('/kavy-admin-x7/messages')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </button>

            {/* User menu */}
            <div className="shopify-user-menu">
              <button
                className="shopify-user-menu__trigger"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
              >
                <div className="shopify-user-menu__avatar">
                  {(user.first_name || 'A')[0].toUpperCase()}
                </div>
              </button>
              {userMenuOpen && (
                <div className="shopify-user-menu__dropdown">
                  <div className="shopify-user-menu__info">
                    <span className="shopify-user-menu__name">{user.first_name || 'Admin'} {user.last_name || ''}</span>
                    <span className="shopify-user-menu__email">{user.email}</span>
                  </div>
                  <div className="shopify-user-menu__divider" />
                  <Link to="/kavy-admin-x7/settings" className="shopify-user-menu__item" onClick={() => setUserMenuOpen(false)}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" /></svg>
                    Account settings
                  </Link>
                  <a href="/" target="_blank" rel="noopener noreferrer" className="shopify-user-menu__item" onClick={() => setUserMenuOpen(false)}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></svg>
                    View store
                  </a>
                  <div className="shopify-user-menu__divider" />
                  <button className="shopify-user-menu__item shopify-user-menu__item--danger" onClick={handleLogout}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="shopify-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
