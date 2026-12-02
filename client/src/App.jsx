import { useEffect } from 'react';
import { useRoutes, useLocation } from 'react-router-dom';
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
import routes from './router';

function AppShell() {
  const routeElements = useRoutes(routes);
  const location = useLocation();
  const { getSetting } = useTheme();
  const { isAdmin: isLoggedAdmin } = useAuth();

  const isAdminRoute = location.pathname.startsWith('/kavy-admin-x7');
  const isAuthRoute = location.pathname === '/login' || location.pathname === '/register';
  const maintenanceEnabled = getSetting('general', 'maintenance_mode', '0') === '1';

  useEffect(() => {
    document.body.classList.remove('scroll-locked');
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.pathname]);

  if (maintenanceEnabled && !isAdminRoute && !isAuthRoute && !isLoggedAdmin) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '32px' }}>
        <h1 style={{ fontSize: '2.25rem', marginBottom: '12px' }}>KavyStore — We&apos;ll Be Right Back</h1>
        <p style={{ color: '#64748b', maxWidth: '480px', lineHeight: 1.6 }}>
          Our store is undergoing a quick scheduled upgrade to bring you fresh drops. Please check back shortly!
        </p>
      </div>
    );
  }

  if (isAdminRoute) {
    return <>{routeElements}</>;
  }

  return (
    <div className="page">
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
