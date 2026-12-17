import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import siteLogo from '../../Assets/logo.png';
import './MobileNav.css';

export default function MobileNav({ isOpen, onClose, navLinks }) {
  const location = useLocation();
  const drawerRef = useRef(null);
  const { user, isAuthenticated } = useAuth();
  const { siteName } = useTheme();
  const brandName = (siteName || 'KavyStore').trim();

  const accountLink = isAuthenticated
    ? (user?.role === 'admin' ? '/kavy-admin-x7' : '/account')
    : '/login';
  const accountLabel = isAuthenticated
    ? (user?.first_name ? `My Account (${user.first_name})` : 'My Account')
    : 'Sign In / Register';

  // Lock body scroll
  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('scroll-locked');
    } else {
      document.body.classList.remove('scroll-locked');
    }
    return () => document.body.classList.remove('scroll-locked');
  }, [isOpen]);

  // Close on escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="mobile-nav-overlay" onClick={onClose}>
      <nav
        ref={drawerRef}
        className="mobile-nav"
        onClick={(e) => e.stopPropagation()}
        role="navigation"
        aria-label="Mobile navigation"
      >
        {/* Close Button */}
        <div className="mobile-nav__header">
          <Link to="/" className="mobile-nav__logo" onClick={onClose} aria-label={brandName}>
            <img src={siteLogo} alt={brandName} className="mobile-logo-img" />
          </Link>
          <button
            className="mobile-nav__close"
            onClick={onClose}
            aria-label="Close menu"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Links */}
        <div className="mobile-nav__links">
          {navLinks.map((link, idx) => (
            <Link
              key={link.id || link.path}
              to={link.path}
              className={`mobile-nav__link ${link.isSpecialButton ? 'mobile-nav__link--special' : ''} ${location.pathname === link.path ? 'mobile-nav__link--active' : ''
                }`}
              onClick={onClose}
              style={{ animationDelay: `${idx * 50}ms` }}
            >
              <span className="mobile-nav__icon">{link.icon}</span>
              <span>{link.label}</span>
            </Link>
          ))}
        </div>

        {/* Footer */}
        <div className="mobile-nav__footer">
          <Link
            to={accountLink}
            className="mobile-nav__footer-link"
            onClick={onClose}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span>{accountLabel}</span>
          </Link>

          <Link
            to="/wishlist"
            className="mobile-nav__footer-link"
            onClick={onClose}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            <span>My Wishlist</span>
          </Link>

          <Link
            to="/track-order"
            className="mobile-nav__footer-link"
            onClick={onClose}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="1" y="3" width="15" height="13" />
              <polygon points="16 8 20 8 23 11 23 16 16 16" />
              <circle cx="5.5" cy="18.5" r="2.5" />
              <circle cx="18.5" cy="18.5" r="2.5" />
            </svg>
            <span>Track Order</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
