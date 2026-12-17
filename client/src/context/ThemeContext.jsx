import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { api, clearApiCache } from '../utils/api';

const ThemeContext = createContext(null);

const DEFAULT_THEME = {
  color_background: '#FAF5E8',
  color_text: '#111111',
  color_primary: '#000000',
  color_secondary: '#4A4A4A',
  color_accent: '#000000',
  color_button: '#000000',
  color_border: '#E5DEC9',
  color_surface: '#F3ECE0',
  color_surface_hover: '#EBE2D2',
  color_overlay: 'rgba(0, 0, 0, 0.5)',
  color_success: '#111111',
  color_warning: '#111111',
  color_danger: '#C1121F',
};

const SETTINGS_CACHE_KEY = 'kavy_public_settings';
const SETTINGS_SYNC_KEY = 'kavy_settings_updated_at';

function readCachedSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function ThemeProvider({ children }) {
  const [settings, setSettings] = useState(readCachedSettings);
  const [loading, setLoading] = useState(() => Object.keys(readCachedSettings()).length === 0);
  const lastFetchRef = useRef(0);

  const applyTheme = useCallback((theme) => {
    if (!theme) return;
    const root = document.documentElement;
    const tokenMap = {
      color_background: '--color-background',
      color_text: '--color-text',
      color_primary: '--color-primary',
      color_secondary: '--color-secondary',
      color_accent: '--color-accent',
      color_button: '--color-button',
      color_border: '--color-border',
      color_surface: '--color-surface',
      color_surface_hover: '--color-surface-hover',
      color_overlay: '--color-overlay',
      color_success: '--color-success',
      color_warning: '--color-warning',
      color_danger: '--color-danger',
    };

    Object.entries(tokenMap).forEach(([key, cssVar]) => {
      let value = theme[key] || DEFAULT_THEME[key];
      // Normalize legacy default white theme tokens to cream so cached/DB defaults don't override cream
      if (key === 'color_background' && typeof value === 'string' && value.toLowerCase() === '#ffffff') {
        value = DEFAULT_THEME.color_background;
      }
      if (key === 'color_surface' && typeof value === 'string' && value.toLowerCase() === '#f8f8f8') {
        value = DEFAULT_THEME.color_surface;
      }
      if (key === 'color_surface_hover' && typeof value === 'string' && value.toLowerCase() === '#eeeeee') {
        value = DEFAULT_THEME.color_surface_hover;
      }
      if (key === 'color_border' && typeof value === 'string' && value.toLowerCase() === '#e5e5e5') {
        value = DEFAULT_THEME.color_border;
      }
      if (value) {
        root.style.setProperty(cssVar, value);
      }
    });
  }, []);

  const loadSettings = useCallback(async ({ broadcast = false } = {}) => {
    try {
      clearApiCache();
      const data = await api.get(`/settings/public?_t=${Date.now()}`, {
        noCache: true,
        cache: 'no-store',
      });
      if (data?.settings) {
        lastFetchRef.current = Date.now();
        setSettings(data.settings);
        try {
          localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(data.settings));
          if (broadcast) {
            localStorage.setItem(SETTINGS_SYNC_KEY, String(Date.now()));
          }
        } catch { /* ignore quota */ }

        if (data.settings.theme) {
          applyTheme(data.settings.theme);
        }
      }
    } catch (err) {
      console.error('Failed to load settings:', err);
    } finally {
      setLoading(false);
    }
  }, [applyTheme]);

  useEffect(() => {
    if (settings?.theme) {
      applyTheme(settings.theme);
    }
    loadSettings();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync live across browser tabs & when returning to storefront tab
  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === SETTINGS_CACHE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          setSettings(parsed);
          if (parsed?.theme) applyTheme(parsed.theme);
        } catch { /* ignore */ }
      } else if (e.key === SETTINGS_SYNC_KEY) {
        loadSettings();
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - lastFetchRef.current > 4000) {
        loadSettings();
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [applyTheme, loadSettings]);

  const getSetting = useCallback((group, key, fallback = '') => {
    if (settings && settings[group] && settings[group][key] !== undefined && settings[group][key] !== null) {
      return settings[group][key];
    }
    // Also check root flat key fallback
    if (settings && settings[key] !== undefined && settings[key] !== null) {
      return settings[key];
    }
    return fallback;
  }, [settings]);

  const reloadSettings = useCallback(() => loadSettings({ broadcast: true }), [loadSettings]);

  const siteName = getSetting('general', 'site_name', 'KavyStore') || 'KavyStore';
  const siteSubtitle = getSetting('general', 'site_subtitle', 'Premium Clothing');
  const currencySymbol = getSetting('general', 'currency_symbol', '₹') || '₹';

  const value = {
    settings,
    loading,
    getSetting,
    reloadSettings,
    siteName,
    siteSubtitle,
    currencySymbol,
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
