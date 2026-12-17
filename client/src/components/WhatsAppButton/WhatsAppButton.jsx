import { useState, useEffect, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext';
import whatsappIcon from '../../Assets/whatsapp-icon.png';
import './WhatsAppButton.css';

const QUICK_TOPICS = [
  { label: '📦 Order & Tracking', text: 'Hi! I need help tracking my order.' },
  { label: '👕 Size & Fit Advice', text: 'Hi! Can you help me choose the right size?' },
  { label: '✨ Product Inquiry', text: 'Hi! I have a question about a product on your store.' },
];

export default function WhatsAppButton() {
  const { siteName, getSetting } = useTheme();
  const [open, setOpen] = useState(false);
  const [customMsg, setCustomMsg] = useState('');
  const wrapRef = useRef(null);

  const number = getSetting('general', 'whatsapp_number', '');
  const cleanNumber = String(number || '').replace(/[^0-9]/g, '');
  const brandName = (siteName || 'KavyStore').trim();

  useEffect(() => {
    if (!open) return undefined;
    const handleClickOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  if (!cleanNumber) return null;

  const buildWaUrl = (text) => {
    const base = `https://wa.me/${cleanNumber}`;
    if (!text || !text.trim()) return base;
    return `${base}?text=${encodeURIComponent(text.trim())}`;
  };

  const handleSendCustom = (e) => {
    e.preventDefault();
    const url = buildWaUrl(customMsg || `Hi ${brandName}! I would like to connect.`);
    window.open(url, '_blank', 'noopener,noreferrer');
    setCustomMsg('');
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className={`wa-widget ${open ? 'wa-widget--open' : ''}`}>
      {/* Animated Mini Concierge Chat Popover */}
      <div className="wa-card" role="dialog" aria-label={`Chat with ${brandName} on WhatsApp`} aria-hidden={!open}>
        <div className="wa-card__header">
          <div className="wa-card__avatar">
            <img src={whatsappIcon} alt="" className="wa-card__avatar-img" aria-hidden="true" />
            <span className="wa-card__online-dot" />
          </div>
          <div className="wa-card__meta">
            <div className="wa-card__title">{brandName} Concierge</div>
            <div className="wa-card__status">Typically replies in minutes</div>
          </div>
          <button
            type="button"
            className="wa-card__close"
            onClick={() => setOpen(false)}
            aria-label="Close WhatsApp chat"
          >
            ✕
          </button>
        </div>

        <div className="wa-card__body">
          <div className="wa-bubble">
            Hi there! 👋 How can we help you today? Pick a quick topic or send a message below.
          </div>

          <div className="wa-quick-list">
            {QUICK_TOPICS.map((topic) => (
              <a
                key={topic.label}
                href={buildWaUrl(`${topic.text}`)}
                target="_blank"
                rel="noopener noreferrer"
                className="wa-quick-chip"
                onClick={() => setOpen(false)}
              >
                <span>{topic.label}</span>
                <span className="wa-quick-chip__arrow">→</span>
              </a>
            ))}
          </div>

          <form className="wa-card__form" onSubmit={handleSendCustom}>
            <input
              type="text"
              className="wa-card__input"
              placeholder="Write your message..."
              value={customMsg}
              onChange={(e) => setCustomMsg(e.target.value)}
            />
            <button type="submit" className="wa-card__send" aria-label="Send on WhatsApp">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </form>
        </div>
      </div>

      {/* Floating Animated Launcher */}
      <button
        type="button"
        className="whatsapp-btn"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Chat on WhatsApp"
        aria-expanded={open}
      >
        <span className="whatsapp-btn__label">Chat with us</span>

        <span className="whatsapp-btn__icon-wrap">
          <span className="whatsapp-btn__ring whatsapp-btn__ring--1" aria-hidden="true" />
          <span className="whatsapp-btn__ring whatsapp-btn__ring--2" aria-hidden="true" />

          {open ? (
            <span className="whatsapp-btn__close-orb">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </span>
          ) : (
            <img
              src={whatsappIcon}
              alt="WhatsApp"
              className="whatsapp-btn__photo"
            />
          )}
          {!open && <span className="whatsapp-btn__status-dot" aria-hidden="true" />}
        </span>
      </button>
    </div>
  );
}
