import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../Toast/Toast';
import { api } from '../../utils/api';
import logoIcon from '../../Assets/logo-icon.png';
import './Footer.css';

export default function Footer() {
  const { siteName, siteSubtitle, getSetting } = useTheme();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState('idle');

  const brandName = (siteName || 'KavyStore').trim();
  const brandTagline = (siteSubtitle || 'Premium Clothing').trim();
  const contactPhone = getSetting('general', 'contact_phone', '+229 0129892228');
  const contactEmail = getSetting('general', 'contact_email', 'kavy6565@gmail.com');
  const storeAddress = getSetting('general', 'address', 'Surat, Gujarat — 395006');
  const instaUrl = getSetting('social', 'instagram_url', 'https://instagram.com/bykavy');
  const fbUrl = getSetting('social', 'facebook_url', 'https://facebook.com/bykavy');
  const twitterUrl = getSetting('social', 'twitter_url', '');
  const ytUrl = getSetting('social', 'youtube_url', 'https://youtube.com/@bykavy');
  const pinUrl = getSetting('social', 'pinterest_url', 'https://pinterest.com/bykavy');

  const iconMaskStyle = {
    WebkitMaskImage: `url(${logoIcon})`,
    maskImage: `url(${logoIcon})`,
  };

  const handleNewsletterSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setNewsletterStatus('loading');
    try {
      await api.post('/contact/newsletter', { email: email.trim() });
      setNewsletterStatus('success');
      toast.success(`Subscribed to ${brandName} updates!`);
      setEmail('');
      setTimeout(() => setNewsletterStatus('idle'), 4000);
    } catch (err) {
      setNewsletterStatus('idle');
      toast.error(err.message || 'Subscription failed');
    }
  };

  return (
    <footer className="site-footer" role="contentinfo">
      <div className="footer-container">

        {/* ─── Top Multi-Column Section ─── */}
        <div className="footer-top">

          {/* Brand Intro */}
          <div className="footer-brand">
            <Link to="/" className="footer-brand__logo-link" aria-label={brandName}>
              <span
                className="footer-brand__logo-icon"
                style={iconMaskStyle}
                aria-hidden="true"
              />
            </Link>
            <p className="footer-brand__tagline">
              {brandTagline}
            </p>
            <div className="footer-social">
              {instaUrl && (
                <a href={instaUrl} target="_blank" rel="noopener noreferrer" className="footer-social__link" aria-label="Instagram">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                  </svg>
                </a>
              )}
              {fbUrl && (
                <a href={fbUrl} target="_blank" rel="noopener noreferrer" className="footer-social__link" aria-label="Facebook">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                  </svg>
                </a>
              )}
              {twitterUrl && (
                <a href={twitterUrl} target="_blank" rel="noopener noreferrer" className="footer-social__link" aria-label="Twitter / X">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>
              )}
              {ytUrl && (
                <a href={ytUrl} target="_blank" rel="noopener noreferrer" className="footer-social__link" aria-label="YouTube">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19.1c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
                    <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill="#000000" />
                  </svg>
                </a>
              )}
              {pinUrl && (
                <a href={pinUrl} target="_blank" rel="noopener noreferrer" className="footer-social__link" aria-label="Pinterest">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2C6.48 2 2 6.48 2 12c0 4.25 2.67 7.87 6.42 9.31-.09-.78-.17-1.99.04-2.84.18-.78 1.2-5.1 1.2-5.1s-.31-.61-.31-1.51c0-1.42.82-2.48 1.84-2.48.87 0 1.29.65 1.29 1.43 0 .87-.56 2.18-.84 3.39-.24 1.01.5 1.83 1.49 1.83 1.79 0 3.17-1.89 3.17-4.61 0-2.41-1.73-4.1-4.21-4.1-2.87 0-4.55 2.15-4.55 4.37 0 .87.33 1.79.75 2.3.08.1.09.19.07.29l-.28 1.13c-.04.19-.15.23-.35.14-1.31-.61-2.13-2.53-2.13-4.07 0-3.31 2.41-6.36 6.94-6.36 3.65 0 6.48 2.6 6.48 6.07 0 3.62-2.28 6.53-5.45 6.53-1.06 0-2.06-.55-2.4-1.2l-.65 2.49c-.24.91-.88 2.05-1.32 2.74.99.31 2.04.47 3.13.47 5.52 0 10-4.48 10-10S17.52 2 12 2z" />
                  </svg>
                </a>
              )}
            </div>
          </div>

          {/* Col 1: Shop */}
          <div className="footer-col">
            <h4 className="footer-col__title">Shop</h4>
            <ul className="footer-links">
              <li><Link to="/shop?category=men" className="footer-link">Men&apos;s Fashion</Link></li>
              <li><Link to="/shop?category=women" className="footer-link">Women&apos;s Fashion</Link></li>
              <li><Link to="/shop?category=t-shirts" className="footer-link">T-Shirts</Link></li>
              <li><Link to="/shop?category=shirts" className="footer-link">Shirts</Link></li>
              <li><Link to="/shop?category=jeans" className="footer-link">Jeans</Link></li>
              <li><Link to="/shop?category=dresses" className="footer-link">Dresses</Link></li>
              <li><Link to="/shop?category=accessories" className="footer-link">Accessories</Link></li>
              <li><Link to="/collections" className="footer-link">Collections</Link></li>
            </ul>
          </div>

          {/* Col 2: Quick Links */}
          <div className="footer-col">
            <h4 className="footer-col__title">Quick Links</h4>
            <ul className="footer-links">
              <li><Link to="/" className="footer-link">Home</Link></li>
              <li><Link to="/shop" className="footer-link">Shop All</Link></li>
              <li><Link to="/collections" className="footer-link">Collections</Link></li>
              <li><Link to="/page/about" className="footer-link">About Us</Link></li>
              <li><Link to="/contact" className="footer-link">Contact</Link></li>
              <li><Link to="/page/faqs" className="footer-link">FAQs</Link></li>
              <li><Link to="/track-order" className="footer-link">Track Order</Link></li>
              <li><Link to="/wishlist" className="footer-link">My Wishlist</Link></li>
              <li><Link to="/cart" className="footer-link">Shopping Cart</Link></li>
            </ul>
          </div>

          {/* Col 3: Customer Care */}
          <div className="footer-col">
            <h4 className="footer-col__title">Customer Care</h4>
            <ul className="footer-links">
              <li><Link to="/page/shipping-policy" className="footer-link">Shipping Policy</Link></li>
              <li><Link to="/page/refund-policy" className="footer-link">Return &amp; Refund</Link></li>
              <li><Link to="/page/privacy-policy" className="footer-link">Privacy Policy</Link></li>
              <li><Link to="/page/terms-and-conditions" className="footer-link">Terms &amp; Conditions</Link></li>
              <li><Link to="/page/faqs" className="footer-link">Help Center</Link></li>
            </ul>
          </div>

          {/* Col 4: Contact Us */}
          <div className="footer-col">
            <h4 className="footer-col__title">Contact Us</h4>
            <ul className="footer-links footer-links--contact">
              {contactPhone && (
                <li>
                  <a href={`tel:${contactPhone.replace(/[^+\d]/g, '')}`} className="footer-link">
                    {contactPhone}
                  </a>
                </li>
              )}
              {contactEmail && (
                <li>
                  <a href={`mailto:${contactEmail}`} className="footer-link">
                    {contactEmail}
                  </a>
                </li>
              )}
              <li>
                <span className="footer-link footer-link--static">Mon–Sat, 10AM–7PM IST</span>
              </li>
              {storeAddress && (
                <li>
                  <span className="footer-link footer-link--static">{storeAddress}</span>
                </li>
              )}
            </ul>
          </div>

          {/* Newsletter */}
          <div className="footer-newsletter">
            <h4 className="footer-newsletter__title">
              Subscribe to our<br />Newsletter
            </h4>
            <p className="footer-newsletter__subtitle">
              Get the latest updates, offers and more.
            </p>
            <form className="footer-newsletter__form" onSubmit={handleNewsletterSubmit}>
              <div className="footer-newsletter__row">
                <div className="footer-newsletter__input-wrap">
                  <svg className="footer-newsletter__mail-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                  <input
                    type="email"
                    className="footer-newsletter__input"
                    placeholder="Enter your email"
                    aria-label="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="footer-newsletter__btn"
                  disabled={newsletterStatus === 'loading'}
                >
                  {newsletterStatus === 'loading'
                    ? 'Sending…'
                    : newsletterStatus === 'success'
                      ? 'Subscribed'
                      : 'Subscribe'}
                </button>
              </div>
            </form>
          </div>

        </div>

        {/* ─── Middle Giant Brand Lockup ─── */}
        <div className="footer-hero-brand">
          <Link to="/" className="footer-hero-brand__link" aria-label={brandName}>
            <span
              className="footer-hero-brand__icon"
              style={iconMaskStyle}
              aria-hidden="true"
            />
            <span className="footer-hero-brand__name">
              {brandName.toUpperCase()}
            </span>
          </Link>
        </div>

        {/* ─── Bottom Copyright Bar ─── */}
        <div className="footer-bottom">
          <p className="footer-copyright">
            © {new Date().getFullYear()} {brandName}. All rights reserved.
          </p>
        </div>

      </div>
    </footer>
  );
}
