import { useNavigate } from 'react-router-dom';
import './MegaMenu.css';

/* ═══════════════════════════════════════════════════════════════════
   Realistic 3D-shaded SVG Icons for Categories & Quick Shop Buttons
   ═══════════════════════════════════════════════════════════════════ */

const REALISTIC_CATEGORY_ICONS = {
  men: (
    <svg viewBox="0 0 40 40" className="mm-realistic-svg" aria-hidden="true">
      <defs>
        <linearGradient id="mm-men-coat" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="55%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="mm-men-lapel" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id="mm-men-shirt" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id="mm-men-tie" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </linearGradient>
      </defs>
      {/* Subtle drop shadow */}
      <ellipse cx="20" cy="36" rx="11" ry="2.2" fill="rgba(15,23,42,0.16)" />
      {/* Blazer body */}
      <path
        d="M11 9.5L15.5 7.5H24.5L29 9.5L34.5 14.5L31.8 22L28.5 20.8V33.5C28.5 34.3 27.8 35 27 35H13C12.2 35 11.5 34.3 11.5 33.5V20.8L8.2 22L5.5 14.5L11 9.5Z"
        fill="url(#mm-men-coat)"
      />
      {/* Crisp inner shirt V */}
      <path d="M16 7.5H24L20 21.5L16 7.5Z" fill="url(#mm-men-shirt)" />
      {/* Shirt collar wings */}
      <path d="M15.8 7.5L19.8 11.5L17.4 13L15.2 9.2Z" fill="#F8FAFC" />
      <path d="M24.2 7.5L20.2 11.5L22.6 13L24.8 9.2Z" fill="#E2E8F0" />
      {/* Tie */}
      <path d="M19.1 11.2H20.9L21.7 19.2L20 22L18.3 19.2L19.1 11.2Z" fill="url(#mm-men-tie)" />
      {/* Lapels */}
      <path d="M15.5 7.5L13 13.5L15.2 14.6L14.2 16.2L20 22.2L16.2 11.5Z" fill="url(#mm-men-lapel)" />
      <path d="M24.5 7.5L27 13.5L24.8 14.6L25.8 16.2L20 22.2L23.8 11.5Z" fill="url(#mm-men-lapel)" />
      {/* Pocket square */}
      <path d="M22.5 23.2L25.8 21.8L26.5 23.8H22.5Z" fill="#F8FAFC" opacity="0.92" />
      {/* Brass buttons */}
      <circle cx="20" cy="25.5" r="1.05" fill="#F59E0B" />
      <circle cx="20" cy="29.5" r="1.05" fill="#F59E0B" />
    </svg>
  ),

  women: (
    <svg viewBox="0 0 40 40" className="mm-realistic-svg" aria-hidden="true">
      <defs>
        <linearGradient id="mm-women-top" x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="50%" stopColor="#E11D48" />
          <stop offset="100%" stopColor="#9F1239" />
        </linearGradient>
        <linearGradient id="mm-women-shade" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#881337" stopOpacity="0.4" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#881337" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id="mm-women-belt" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#78350F" />
          <stop offset="50%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#78350F" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="36" rx="10.5" ry="2.2" fill="rgba(136,19,55,0.16)" />
      {/* Chic ruffled wrap blouse */}
      <path
        d="M14.5 7.5C14.5 7.5 16.5 12.2 20 12.2C23.5 12.2 25.5 7.5 25.5 7.5L31.5 10.8L34 19.5L29.2 20.6L27.5 15.8L26.8 23.5L29.5 33.8C24.5 35 15.5 35 10.5 33.8L13.2 23.5L12.5 15.8L10.8 20.6L6 19.5L8.5 10.8L14.5 7.5Z"
        fill="url(#mm-women-top)"
      />
      {/* Silk highlight & wrap fold */}
      <path
        d="M14.5 7.5C16.5 12.2 20 12.2 20 12.2L26.8 23.5L29.5 33.8C24.5 35 15.5 35 10.5 33.8L13.2 23.5L14.5 7.5Z"
        fill="url(#mm-women-shade)"
      />
      <path d="M15 8.5L23.5 22.5" stroke="#FFE4E6" strokeWidth="1" strokeLinecap="round" opacity="0.65" />
      {/* Waist sash & gold buckle */}
      <rect x="12.8" y="21.8" width="14.4" height="2.6" rx="1.2" fill="url(#mm-women-belt)" />
      <rect x="18.3" y="21.4" width="3.4" height="3.4" rx="0.8" fill="#FBBF24" stroke="#92400E" strokeWidth="0.6" />
    </svg>
  ),

  tshirt: (
    <svg viewBox="0 0 40 40" className="mm-realistic-svg" aria-hidden="true">
      <defs>
        <linearGradient id="mm-tee-body" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="52%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id="mm-tee-collar" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#1E3A8A" />
          <stop offset="100%" stopColor="#172554" />
        </linearGradient>
        <linearGradient id="mm-tee-light" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="36" rx="11" ry="2.2" fill="rgba(30,58,138,0.16)" />
      {/* T-Shirt silhouette */}
      <path
        d="M14.2 7.5C15.5 9.8 17.6 10.8 20 10.8C22.4 10.8 24.5 9.8 25.8 7.5L35 12.2L32 20L28 18.2V33.5C28 34.3 27.3 35 26.5 35H13.5C12.7 35 12 34.3 12 33.5V18.2L8 20L5 12.2L14.2 7.5Z"
        fill="url(#mm-tee-body)"
      />
      {/* Fabric lighting overlay */}
      <path
        d="M14.2 7.5C15.5 9.8 17.6 10.8 20 10.8C22.4 10.8 24.5 9.8 25.8 7.5L35 12.2L32 20L28 18.2V33.5C28 34.3 27.3 35 26.5 35H13.5C12.7 35 12 34.3 12 33.5V18.2L8 20L5 12.2L14.2 7.5Z"
        fill="url(#mm-tee-light)"
      />
      {/* Ribbed crew neck inside */}
      <path
        d="M14.2 7.5C15.5 10.4 17.6 11.7 20 11.7C22.4 11.7 24.5 10.4 25.8 7.5C24 8.5 22.1 9 20 9C17.9 9 16 8.5 14.2 7.5Z"
        fill="url(#mm-tee-collar)"
      />
      {/* Sleeve & hem stitching */}
      <path d="M12.5 32.8H27.5" stroke="#93C5FD" strokeWidth="0.8" strokeDasharray="1.5 1.5" opacity="0.7" />
      <path d="M6.2 18.2L8.4 19.1" stroke="#BFDBFE" strokeWidth="0.9" opacity="0.6" />
      <path d="M33.8 18.2L31.6 19.1" stroke="#1E3A8A" strokeWidth="0.9" opacity="0.6" />
    </svg>
  ),

  shirt: (
    <svg viewBox="0 0 40 40" className="mm-realistic-svg" aria-hidden="true">
      <defs>
        <linearGradient id="mm-shirt-fabric" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="55%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#BAE6FD" />
        </linearGradient>
        <linearGradient id="mm-shirt-collar" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="36" rx="11" ry="2.2" fill="rgba(14,116,144,0.16)" />
      {/* Long-sleeve button-down */}
      <path
        d="M14 7.5H26L33.5 11.5L36 25.5L31.5 26.8L29 17.5V33.5C29 34.3 28.3 35 27.5 35H12.5C11.7 35 11 34.3 11 33.5V17.5L8.5 26.8L4 25.5L6.5 11.5L14 7.5Z"
        fill="url(#mm-shirt-fabric)"
        stroke="#94A3B8"
        strokeWidth="0.6"
      />
      {/* Placket */}
      <rect x="19" y="12" width="2" height="22.8" fill="#E2E8F0" opacity="0.8" />
      {/* Collar flaps */}
      <path d="M14 7.5L20 12.2L15.2 14.2L12.6 9.5Z" fill="url(#mm-shirt-collar)" stroke="#94A3B8" strokeWidth="0.5" />
      <path d="M26 7.5L20 12.2L24.8 14.2L27.4 9.5Z" fill="url(#mm-shirt-collar)" stroke="#94A3B8" strokeWidth="0.5" />
      {/* Chest pocket */}
      <path d="M22.5 16.5H27V20.5C27 21.3 25.8 22 24.75 22C23.7 22 22.5 21.3 22.5 20.5V16.5Z" fill="#E0F2FE" stroke="#7DD3FC" strokeWidth="0.7" />
      {/* Pearl buttons */}
      <circle cx="20" cy="15.5" r="0.9" fill="#475569" />
      <circle cx="20" cy="20.2" r="0.9" fill="#475569" />
      <circle cx="20" cy="24.9" r="0.9" fill="#475569" />
      <circle cx="20" cy="29.6" r="0.9" fill="#475569" />
    </svg>
  ),

  jeans: (
    <svg viewBox="0 0 40 40" className="mm-realistic-svg" aria-hidden="true">
      <defs>
        <linearGradient id="mm-jeans-denim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="45%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id="mm-jeans-fade" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#93C5FD" stopOpacity="0.28" />
          <stop offset="55%" stopColor="#60A5FA" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.25" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="36.5" rx="10" ry="2" fill="rgba(30,58,138,0.18)" />
      {/* Denim legs & waist */}
      <path
        d="M11.5 5.5H28.5L29.8 14.5L28 34.5C28 35.1 27.5 35.5 26.9 35.5H22.2C21.6 35.5 21.1 35 21.1 34.4L20 18.5L18.9 34.4C18.9 35 18.4 35.5 17.8 35.5H13.1C12.5 35.5 12 35.1 12 34.5L10.2 14.5L11.5 5.5Z"
        fill="url(#mm-jeans-denim)"
      />
      {/* Natural denim wash highlight */}
      <path
        d="M12.5 12H18.5L18 33H13.5L12.5 12ZM21.5 12H27.5L26.5 33H22L21.5 12Z"
        fill="url(#mm-jeans-fade)"
      />
      {/* Waistband & belt loops */}
      <rect x="11.2" y="5.5" width="17.6" height="3.3" rx="0.8" fill="#1E40AF" />
      <rect x="13.5" y="5.2" width="1.4" height="3.8" rx="0.4" fill="#172554" />
      <rect x="25.1" y="5.2" width="1.4" height="3.8" rx="0.4" fill="#172554" />
      {/* Gold contrast stitching */}
      <path d="M11.2 8.7H28.8" stroke="#F59E0B" strokeWidth="0.75" strokeDasharray="1.6 1" />
      <path d="M11.5 12.8C14 12.8 15.8 11.4 16.2 9.2" fill="none" stroke="#F59E0B" strokeWidth="0.8" />
      <path d="M28.5 12.8C26 12.8 24.2 11.4 23.8 9.2" fill="none" stroke="#F59E0B" strokeWidth="0.8" />
      <path d="M20 9V16.5C20 17.5 19.3 18 18.6 18" fill="none" stroke="#F59E0B" strokeWidth="0.8" />
      {/* Brass button & rivets */}
      <circle cx="20" cy="7.2" r="1.15" fill="#FBBF24" stroke="#92400E" strokeWidth="0.5" />
      <circle cx="15.8" cy="10.2" r="0.6" fill="#F59E0B" />
      <circle cx="24.2" cy="10.2" r="0.6" fill="#F59E0B" />
    </svg>
  ),

  dress: (
    <svg viewBox="0 0 40 40" className="mm-realistic-svg" aria-hidden="true">
      <defs>
        <linearGradient id="mm-dress-silk" x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#C084FC" />
          <stop offset="45%" stopColor="#9333EA" />
          <stop offset="100%" stopColor="#581C87" />
        </linearGradient>
        <linearGradient id="mm-dress-pleat" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#3B0764" stopOpacity="0.32" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="36.5" rx="11.5" ry="2" fill="rgba(88,28,135,0.18)" />
      {/* Shoulder straps & fitted bodice */}
      <path d="M14.5 5.5H16.6L17.4 10.5H14.2L14.5 5.5Z" fill="#7E22CE" />
      <path d="M23.4 5.5H25.5L25.8 10.5H22.6L23.4 5.5Z" fill="#7E22CE" />
      {/* Dress body & flowing pleated A-line skirt */}
      <path
        d="M14.2 10C16.2 11.4 18 11.8 20 11.8C22 11.8 23.8 11.4 25.8 10L25 18.2L32.5 33.8C25.5 35.8 14.5 35.8 7.5 33.8L15 18.2L14.2 10Z"
        fill="url(#mm-dress-silk)"
      />
      {/* Pleat shading */}
      <path d="M16.5 19.5L12.5 34.2L16.5 34.7L18.5 19.5Z" fill="url(#mm-dress-pleat)" />
      <path d="M23.5 19.5L27.5 34.2L23.5 34.7L21.5 19.5Z" fill="url(#mm-dress-pleat)" />
      {/* Satin waist belt */}
      <rect x="14.5" y="17.2" width="11" height="2.4" rx="1" fill="#FDE047" />
      <circle cx="20" cy="18.4" r="1.4" fill="#F59E0B" />
    </svg>
  ),

  shoes: (
    <svg viewBox="0 0 40 40" className="mm-realistic-svg" aria-hidden="true">
      <defs>
        <linearGradient id="mm-shoe-upper" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F97316" />
          <stop offset="60%" stopColor="#EA580C" />
          <stop offset="100%" stopColor="#9A3412" />
        </linearGradient>
        <linearGradient id="mm-shoe-sole" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="32.5" rx="13.5" ry="2.2" fill="rgba(0,0,0,0.16)" />
      {/* Sneaker upper */}
      <path
        d="M6.5 24.5L9.2 13.5C11.2 15.5 14 15.8 16.5 13L23.5 19.2C26.2 21.5 30.5 21.2 33 23.2C34 24 34.5 25.2 34.5 26.5H6.5V24.5Z"
        fill="url(#mm-shoe-upper)"
      />
      {/* Cushion midsole */}
      <path d="M5.8 26.5H34.8C35.1 28.5 34.2 30 32.5 30H7.5C6.2 30 5.5 28.5 5.8 26.5Z" fill="url(#mm-shoe-sole)" stroke="#CBD5E1" strokeWidth="0.6" />
      {/* Laces */}
      <path d="M18.2 15.5L20.5 14.5M20.2 17.5L22.5 16.5M22.2 19.5L24.5 18.5" stroke="#FFF7ED" strokeWidth="1.3" strokeLinecap="round" />
      {/* White stripe accent */}
      <path d="M10.5 23.5L17.5 19L19.5 23.5Z" fill="#FFFFFF" opacity="0.9" />
    </svg>
  ),

  bag: (
    <svg viewBox="0 0 40 40" className="mm-realistic-svg" aria-hidden="true">
      <defs>
        <linearGradient id="mm-bag-leather" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#D97706" />
          <stop offset="55%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#78350F" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="35.5" rx="11.5" ry="2" fill="rgba(120,53,15,0.18)" />
      {/* Leather handle */}
      <path d="M14.5 14.5V11C14.5 7.9 16.9 5.5 20 5.5C23.1 5.5 25.5 7.9 25.5 11V14.5" fill="none" stroke="#78350F" strokeWidth="2.4" strokeLinecap="round" />
      {/* Bag body */}
      <path d="M8.5 14H31.5L33.5 32C33.6 33.1 32.7 34 31.6 34H8.4C7.3 34 6.4 33.1 6.5 32L8.5 14Z" fill="url(#mm-bag-leather)" />
      {/* Flap */}
      <path d="M8.5 14H31.5L30.5 21.5C25 23.2 15 23.2 9.5 21.5L8.5 14Z" fill="#D97706" opacity="0.85" />
      {/* Brass clasp */}
      <rect x="17.8" y="20.2" width="4.4" height="3.8" rx="1" fill="#FBBF24" stroke="#92400E" strokeWidth="0.6" />
    </svg>
  ),

  default: (
    <svg viewBox="0 0 40 40" className="mm-realistic-svg" aria-hidden="true">
      <defs>
        <linearGradient id="mm-def-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
      </defs>
      <rect x="7" y="7" width="11.5" height="11.5" rx="3" fill="url(#mm-def-grad)" />
      <rect x="21.5" y="7" width="11.5" height="11.5" rx="3" fill="#6366F1" />
      <rect x="7" y="21.5" width="11.5" height="11.5" rx="3" fill="#818CF8" />
      <rect x="21.5" y="21.5" width="11.5" height="11.5" rx="3" fill="url(#mm-def-grad)" />
    </svg>
  ),
};

const QUICK_SHOP_ICONS = {
  newest: (
    <svg viewBox="0 0 40 40" className="mm-realistic-svg" aria-hidden="true">
      <defs>
        <radialGradient id="mm-qs-new-bg" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </radialGradient>
        <linearGradient id="mm-qs-star-shine" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#FDE68A" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="35.5" rx="10" ry="2" fill="rgba(180,83,9,0.18)" />
      {/* 3D Gold starburst */}
      <path
        d="M21 5.5L24 14.5L33 17.5L24 20.5L21 29.5L18 20.5L9 17.5L18 14.5L21 5.5Z"
        fill="url(#mm-qs-new-bg)"
        stroke="#92400E"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
      <path d="M21 7.5L22.8 14.5L21 17.5L19.2 14.5L21 7.5Z" fill="url(#mm-qs-star-shine)" opacity="0.8" />
      {/* Accent sparkle */}
      <path d="M9.5 7.5L10.8 10.5L13.8 11.8L10.8 13.1L9.5 16.1L8.2 13.1L5.2 11.8L8.2 10.5L9.5 7.5Z" fill="#FBBF24" />
      <circle cx="31.5" cy="27.5" r="2.2" fill="#FDE047" stroke="#D97706" strokeWidth="0.6" />
    </svg>
  ),

  bestseller: (
    <svg viewBox="0 0 40 40" className="mm-realistic-svg" aria-hidden="true">
      <defs>
        <linearGradient id="mm-qs-fire-outer" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="55%" stopColor="#EA580C" />
          <stop offset="100%" stopColor="#9A3412" />
        </linearGradient>
        <linearGradient id="mm-qs-fire-inner" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="36" rx="10" ry="2" fill="rgba(154,52,18,0.18)" />
      {/* 3D Layered Flame */}
      <path
        d="M21.2 5C21.2 5 29.5 12.2 29.5 21.8C29.5 28.8 25.2 33.8 19.8 33.8C13.8 33.8 9.8 29.2 9.8 22.8C9.8 18.2 12.5 14.2 14.8 12.5C14.5 15.2 16 17 17.2 17.5C16.2 13.2 18.5 7.8 21.2 5Z"
        fill="url(#mm-qs-fire-outer)"
      />
      <path
        d="M20.2 15.2C20.2 15.2 25.2 19.5 25.2 24.5C25.2 28.8 22.8 31.8 19.8 31.8C16.6 31.8 14.5 29 14.5 25.2C14.5 22.4 16.2 20 17.8 19C17.6 20.6 18.5 21.8 19.4 22.2C18.8 19.8 19.4 17 20.2 15.2Z"
        fill="url(#mm-qs-fire-inner)"
      />
      <ellipse cx="19.6" cy="27.8" rx="2.4" ry="3" fill="#FFFBEB" opacity="0.85" />
    </svg>
  ),

  sale: (
    <svg viewBox="0 0 40 40" className="mm-realistic-svg" aria-hidden="true">
      <defs>
        <linearGradient id="mm-qs-tag" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F87171" />
          <stop offset="50%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#991B1B" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="36" rx="10.5" ry="2" fill="rgba(153,27,27,0.18)" />
      {/* String loop */}
      <path d="M12.5 11.5C9.5 8.5 10.5 5 14 5.5" fill="none" stroke="#D97706" strokeWidth="1.6" strokeLinecap="round" />
      {/* 3D Price tag */}
      <path
        d="M8.5 9.5C8.5 8.4 9.4 7.5 10.5 7.5H20.2L33.5 20.8C34.3 21.6 34.3 22.9 33.5 23.7L24.7 32.5C23.9 33.3 22.6 33.3 21.8 32.5L8.5 19.2V9.5Z"
        fill="url(#mm-qs-tag)"
      />
      {/* Specular rim */}
      <path d="M10.5 8.6H19.6L32 21" fill="none" stroke="#FCA5A5" strokeWidth="0.9" opacity="0.65" />
      {/* Metal grommet */}
      <circle cx="14" cy="13" r="2.3" fill="#FDFBF6" stroke="#FBBF24" strokeWidth="1.1" />
      {/* Crisp % symbol */}
      <circle cx="20.2" cy="21" r="1.5" fill="#FFFFFF" />
      <circle cx="25.2" cy="26" r="1.5" fill="#FFFFFF" />
      <line x1="25.5" y1="20.5" x2="19.8" y2="26.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),

  budget: (
    <svg viewBox="0 0 40 40" className="mm-realistic-svg" aria-hidden="true">
      <defs>
        <radialGradient id="mm-qs-coin" cx="32%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="50%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </radialGradient>
        <linearGradient id="mm-qs-rim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="36" rx="10.5" ry="2" fill="rgba(4,120,87,0.18)" />
      {/* 3D Emerald & Gold Coin Badge */}
      <circle cx="20" cy="20" r="13.5" fill="url(#mm-qs-rim)" />
      <circle cx="20" cy="20" r="11.2" fill="url(#mm-qs-coin)" />
      <circle cx="20" cy="20" r="9.4" fill="none" stroke="#A7F3D0" strokeWidth="0.7" opacity="0.7" strokeDasharray="2 1.5" />
      {/* Crisp ₹ Symbol */}
      <path
        d="M15.8 14.5H24.2M15.8 18H24.2M17.5 14.5C20.8 14.5 22 16 22 18C22 20.2 20.2 21.5 16.5 21.5L22.8 27"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
};

function getCategoryIcon(cat) {
  const key = `${cat.slug || ''} ${cat.name || ''}`.toLowerCase();
  if (/\bwomen\b|\bwoman\b|\bladies\b|\bgirls\b/.test(key)) return REALISTIC_CATEGORY_ICONS.women;
  if (/\bmen\b|\bman\b|\bmens\b|\bboys\b/.test(key)) return REALISTIC_CATEGORY_ICONS.men;
  if (/t-?shirt|tee/.test(key)) return REALISTIC_CATEGORY_ICONS.tshirt;
  if (/shirt|top|blouse/.test(key)) return REALISTIC_CATEGORY_ICONS.shirt;
  if (/jean|denim|pant|trouser|bottom/.test(key)) return REALISTIC_CATEGORY_ICONS.jeans;
  if (/dress|gown|skirt/.test(key)) return REALISTIC_CATEGORY_ICONS.dress;
  if (/shoe|sneaker|boot|footwear/.test(key)) return REALISTIC_CATEGORY_ICONS.shoes;
  if (/bag|tote|purse|accessor/.test(key)) return REALISTIC_CATEGORY_ICONS.bag;
  return REALISTIC_CATEGORY_ICONS.default;
}

const QUICK_LINKS = [
  {
    id: 'newest',
    label: 'New Arrivals',
    sub: 'Fresh season drops',
    path: '/shop?sort=newest',
    icon: QUICK_SHOP_ICONS.newest,
    accent: 'amber',
  },
  {
    id: 'bestseller',
    label: 'Best Sellers',
    sub: 'Customer favorites',
    path: '/shop?sort=bestseller',
    icon: QUICK_SHOP_ICONS.bestseller,
    accent: 'orange',
  },
  {
    id: 'sale',
    label: 'Sale & Offers',
    sub: 'Limited-time deals',
    path: '/shop?sale=true',
    icon: QUICK_SHOP_ICONS.sale,
    accent: 'crimson',
  },
  {
    id: 'budget',
    label: 'Under ₹999',
    sub: 'Everyday value picks',
    path: '/shop?max_price=999',
    icon: QUICK_SHOP_ICONS.budget,
    accent: 'emerald',
  },
];

const FALLBACK_CATS = [
  { name: 'Men', slug: 'men' },
  { name: 'Women', slug: 'women' },
  { name: 'T-Shirts', slug: 't-shirts' },
  { name: 'Shirts', slug: 'shirts' },
  { name: 'Jeans', slug: 'jeans' },
  { name: 'Dresses', slug: 'dresses' },
];

export default function MegaMenu({ categories = [], isOpen, onClose, onMouseEnter, onMouseLeave }) {
  const navigate = useNavigate();
  if (!isOpen) return null;

  const displayCategories = categories.length > 0 ? categories.slice(0, 6) : FALLBACK_CATS;

  const handleNavigate = (path) => {
    onClose();
    navigate(path);
  };

  return (
    <div className="mm-overlay" onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}>
      <div className="mm-panel" role="menu" aria-label="Shop Menu">
        {/* ── LEFT: Shop by Category Buttons ── */}
        <div className="mm-section mm-section--categories">
          <div className="mm-section-head">
            <p className="mm-label">Shop by Category</p>
            <button
              type="button"
              className="mm-view-all-btn"
              onClick={() => handleNavigate('/shop')}
            >
              View All <span aria-hidden="true">→</span>
            </button>
          </div>

          <div className="mm-cat-grid">
            {displayCategories.map((cat) => (
              <button
                key={cat.id || cat.slug}
                type="button"
                onClick={() => handleNavigate(`/shop/${cat.slug}`)}
                className="mm-cat-btn"
              >
                <span className="mm-icon-badge mm-icon-badge--cat">
                  {getCategoryIcon(cat)}
                </span>
                <span className="mm-cat-info">
                  <span className="mm-cat-name">{cat.name}</span>
                  {typeof cat.product_count === 'number' && cat.product_count > 0 && (
                    <span className="mm-cat-count">{cat.product_count} items</span>
                  )}
                </span>
                <span className="mm-btn-arrow" aria-hidden="true">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* ── DIVIDER ── */}
        <div className="mm-divider" />

        {/* ── RIGHT: Quick Shop Buttons ── */}
        <div className="mm-section mm-section--quick">
          <p className="mm-label">Quick Shop</p>
          <div className="mm-ql-grid">
            {QUICK_LINKS.map((ql) => (
              <button
                key={ql.id}
                type="button"
                onClick={() => handleNavigate(ql.path)}
                className={`mm-ql-btn mm-ql-btn--${ql.accent}`}
              >
                <span className="mm-icon-badge mm-icon-badge--quick">
                  {ql.icon}
                </span>
                <span className="mm-ql-meta">
                  <span className="mm-ql-text">{ql.label}</span>
                  <span className="mm-ql-sub">{ql.sub}</span>
                </span>
                <span className="mm-btn-arrow" aria-hidden="true">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
