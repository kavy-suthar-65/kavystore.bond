import { useEffect, useState } from 'react';
import { useRoutes, useLocation, Link } from 'react-router-dom';
import { CartProvider } from './context/CartContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { WishlistProvider } from './context/WishlistContext';
import { ToastProvider } from './components/Toast/Toast';
import Header from './components/Header/Header';
import Footer from './components/Footer/Footer';
import CartDrawer from './components/CartDrawer/CartDrawer';
import WhatsAppButton from './components/WhatsAppButton/WhatsAppButton';
import IntroOverlay from './components/IntroOverlay/IntroOverlay';
import MaintenancePage from './components/MaintenancePage/MaintenancePage';
import routes from './router';

function AppShell() {
  const routeElements = useRoutes(routes);
  const location = useLocation();
  const { getSetting } = useTheme();
  const { isAdmin: isLoggedAdmin } = useAuth();
  const [previewMaintenance, setPreviewMaintenance] = useState(false);

  const isAdminRoute = location.pathname.startsWith('/kavy-admin-x7');
  const isAuthRoute =
    location.pathname === '/login' ||
    location.pathname === '/register' ||
    location.pathname === '/forgot-password' ||
    location.pathname === '/reset-password';
  const maintenanceRaw = getSetting('general', 'maintenance_mode', '0');
  const maintenanceEnabled = maintenanceRaw === '1' || maintenanceRaw === 'true' || maintenanceRaw === true;

  useEffect(() => {
    document.body.classList.remove('scroll-locked');
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.pathname]);

  if (maintenanceEnabled && !isAdminRoute && !isAuthRoute && !isLoggedAdmin) {
    return <MaintenancePage />;
  }

  if (isAdminRoute) {
    return <>{routeElements}</>;
  }

  if (previewMaintenance && isLoggedAdmin) {
    return <MaintenancePage previewMode onClosePreview={() => setPreviewMaintenance(false)} />;
  }

  return (
    <div className="page">
      {maintenanceEnabled && isLoggedAdmin && (
        <div
          style={{
            background: '#92400e',
            color: '#fef3c7',
            padding: '8px 16px',
            fontSize: '12.5px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            zIndex: 1100,
          }}
        >
          <span>Maintenance Mode is ACTIVE — Customers see the maintenance page.</span>
          <button
            type="button"
            onClick={() => setPreviewMaintenance(true)}
            style={{
              background: '#fef3c7',
              color: '#78350f',
              border: 'none',
              borderRadius: '4px',
              padding: '3px 10px',
              fontSize: '11.5px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Preview Page
          </button>
          <Link
            to="/kavy-admin-x7/settings"
            style={{ color: '#ffffff', textDecoration: 'underline', fontSize: '12px' }}
          >
            Manage in Settings
          </Link>
        </div>
      )}
      <Header />
      <main className="page__content">
        {routeElements}
      </main>
      <Footer />
      <CartDrawer />
      <WhatsAppButton />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <WishlistProvider>
          <CartProvider>
            <ToastProvider>
              <IntroOverlay />
              <AppShell />
            </ToastProvider>
          </CartProvider>
        </WishlistProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
