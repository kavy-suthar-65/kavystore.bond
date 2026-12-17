import { Link } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import siteLogo from '../../Assets/logo.png';
import './MaintenancePage.css';

export default function MaintenancePage({ previewMode = false, onClosePreview }) {
  const { siteName, siteSubtitle, getSetting } = useTheme();

  const brandName = (siteName || 'KavyStore').trim();
  const brandTagline = (siteSubtitle || 'Premium Clothing').trim();
  const title = getSetting('general', 'maintenance_title', "We'll Be Right Back") || "We'll Be Right Back";
  const message =
    getSetting(
      'general',
      'maintenance_message',
      'Our store is undergoing a quick scheduled upgrade to bring you fresh drops. Please check back shortly!'
    ) ||
    'Our store is undergoing a quick scheduled upgrade to bring you fresh drops. Please check back shortly!';
  const eta = getSetting('general', 'maintenance_eta', '').trim();
  const showContactRaw = getSetting('general', 'maintenance_show_contact', '1');
  const showContact = showContactRaw === '1' || showContactRaw === 'true' || showContactRaw === true;

  const contactEmail = getSetting('general', 'contact_email', '').trim();
  const rawWhatsapp = getSetting('general', 'whatsapp_number', '').replace(/[^0-9]/g, '');

  return (
    <div className={`maintenance-screen ${previewMode ? 'maintenance-screen--preview' : ''}`}>
      {previewMode && (
        <div className="maintenance-preview-bar">
          <span>Previewing Storefront Maintenance Page</span>
          <button type="button" className="maintenance-preview-close" onClick={onClosePreview}>
            Exit Preview
          </button>
        </div>
      )}

      <div className="maintenance-card animate-fade-in">
        <div className="maintenance-logo-wrap">
          <img src={siteLogo} alt={brandName} className="maintenance-logo" />
        </div>

        <div className="maintenance-badge">
          <span className="maintenance-badge__dot" />
          <span>Scheduled Maintenance</span>
        </div>

        <h1 className="maintenance-title">{title}</h1>
        <p className="maintenance-subtitle">{brandName} — {brandTagline}</p>
        <p className="maintenance-message">{message}</p>

        {eta && (
          <div className="maintenance-eta">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            <span>{eta}</span>
          </div>
        )}

        {showContact && (contactEmail || rawWhatsapp) && (
          <div className="maintenance-contact">
            <p className="maintenance-contact__label">Need urgent assistance with an order?</p>
            <div className="maintenance-contact__actions">
              {rawWhatsapp && (
                <a
                  href={`https://wa.me/${rawWhatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="maintenance-btn maintenance-btn--primary"
                >
                  WhatsApp Support
                </a>
              )}
              {contactEmail && (
                <a
                  href={`mailto:${contactEmail}`}
                  className="maintenance-btn maintenance-btn--outline"
                >
                  {contactEmail}
                </a>
              )}
            </div>
          </div>
        )}

        {!previewMode && (
          <div className="maintenance-footer">
            <Link to="/login" className="maintenance-admin-link">
              Store Owner? Admin Sign In
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
