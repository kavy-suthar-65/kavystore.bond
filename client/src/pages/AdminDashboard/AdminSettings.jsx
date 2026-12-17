import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../components/Toast/Toast';
import { api } from '../../utils/api';
import MaintenancePage from '../../components/MaintenancePage/MaintenancePage';
import './AdminSettings.css';

const DEFAULT_ANNO_TEXT = '✨ SPECIAL OFFER: GET 20% OFF YOUR FIRST ORDER — USE CODE: WELCOME10';
const DEFAULT_MAINT_TITLE = "We'll Be Right Back";
const DEFAULT_MAINT_MSG =
  'Our store is undergoing a quick scheduled upgrade to bring you fresh drops. Please check back shortly!';

export default function AdminSettings() {
  const { settings, siteName, siteSubtitle, getSetting, reloadSettings } = useTheme();
  const toast = useToast();

  // General Settings
  const [name, setName] = useState(siteName);
  const [subtitle, setSubtitle] = useState(siteSubtitle);
  const [email, setEmail] = useState(getSetting('general', 'contact_email', ''));
  const [phone, setPhone] = useState(getSetting('general', 'contact_phone', ''));
  const [address, setAddress] = useState(getSetting('general', 'address', ''));
  const [whatsapp, setWhatsapp] = useState(getSetting('general', 'whatsapp_number', ''));
  const [gstNumber, setGstNumber] = useState(getSetting('general', 'gst_number', ''));
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(
    getSetting('shipping', 'free_shipping_threshold', '1999')
  );
  const [defaultShippingCost, setDefaultShippingCost] = useState(
    getSetting('shipping', 'default_shipping_cost', '99')
  );

  // Maintenance Mode States
  const [maintenanceMode, setMaintenanceMode] = useState(
    getSetting('general', 'maintenance_mode', '0') === '1'
  );
  const [maintenanceTitle, setMaintenanceTitle] = useState(
    getSetting('general', 'maintenance_title', DEFAULT_MAINT_TITLE)
  );
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    getSetting('general', 'maintenance_message', DEFAULT_MAINT_MSG)
  );
  const [maintenanceEta, setMaintenanceEta] = useState(
    getSetting('general', 'maintenance_eta', '')
  );
  const [maintenanceShowContact, setMaintenanceShowContact] = useState(
    getSetting('general', 'maintenance_show_contact', '1') !== '0'
  );
  const [previewMaintenance, setPreviewMaintenance] = useState(false);

  // Announcement Bar States
  const [annoEnabled, setAnnoEnabled] = useState(() => {
    const val = getSetting('announcement', 'announcement_enabled', '1');
    return val === '1' || val === 'true' || val === true;
  });
  const [annoText, setAnnoText] = useState(
    getSetting('announcement', 'announcement_text', DEFAULT_ANNO_TEXT)
  );
  const [annoLink, setAnnoLink] = useState(getSetting('announcement', 'announcement_link', '/shop'));
  const [annoBgColor, setAnnoBgColor] = useState(
    getSetting('announcement', 'announcement_bg_color', '#000000')
  );
  const [annoTextColor, setAnnoTextColor] = useState(
    getSetting('announcement', 'announcement_text_color', '#FFFFFF')
  );

  // Social Media States
  const [socialInstagram, setSocialInstagram] = useState(getSetting('social', 'instagram_url', ''));
  const [socialFacebook, setSocialFacebook] = useState(getSetting('social', 'facebook_url', ''));
  const [socialTwitter, setSocialTwitter] = useState(getSetting('social', 'twitter_url', ''));
  const [socialYoutube, setSocialYoutube] = useState(getSetting('social', 'youtube_url', ''));
  const [socialPinterest, setSocialPinterest] = useState(getSetting('social', 'pinterest_url', ''));

  const [savingGeneral, setSavingGeneral] = useState(false);
  const [savingMaintenance, setSavingMaintenance] = useState(false);
  const [savingAnno, setSavingAnno] = useState(false);
  const [savingSocial, setSavingSocial] = useState(false);
  const [backupStatus, setBackupStatus] = useState('');

  // Keep form inputs synced whenever settings load or refresh from server
  useEffect(() => {
    setName(getSetting('general', 'site_name', 'KavyStore') || 'KavyStore');
    setSubtitle(getSetting('general', 'site_subtitle', 'Premium Clothing'));
    setEmail(getSetting('general', 'contact_email', ''));
    setPhone(getSetting('general', 'contact_phone', ''));
    setAddress(getSetting('general', 'address', ''));
    setWhatsapp(getSetting('general', 'whatsapp_number', ''));
    setGstNumber(getSetting('general', 'gst_number', ''));
    setFreeShippingThreshold(getSetting('shipping', 'free_shipping_threshold', '1999'));
    setDefaultShippingCost(getSetting('shipping', 'default_shipping_cost', '99'));

    const maintRaw = getSetting('general', 'maintenance_mode', '0');
    setMaintenanceMode(maintRaw === '1' || maintRaw === 'true' || maintRaw === true);
    setMaintenanceTitle(getSetting('general', 'maintenance_title', DEFAULT_MAINT_TITLE) || DEFAULT_MAINT_TITLE);
    setMaintenanceMessage(getSetting('general', 'maintenance_message', DEFAULT_MAINT_MSG) || DEFAULT_MAINT_MSG);
    setMaintenanceEta(getSetting('general', 'maintenance_eta', ''));
    const showContactRaw = getSetting('general', 'maintenance_show_contact', '1');
    setMaintenanceShowContact(showContactRaw !== '0' && showContactRaw !== 'false');

    const annoRaw = getSetting('announcement', 'announcement_enabled', '1');
    setAnnoEnabled(annoRaw === '1' || annoRaw === 'true' || annoRaw === true);
    setAnnoText(getSetting('announcement', 'announcement_text', DEFAULT_ANNO_TEXT));
    setAnnoLink(getSetting('announcement', 'announcement_link', '/shop'));
    setAnnoBgColor(getSetting('announcement', 'announcement_bg_color', '#000000') || '#000000');
    setAnnoTextColor(getSetting('announcement', 'announcement_text_color', '#FFFFFF') || '#FFFFFF');

    setSocialInstagram(getSetting('social', 'instagram_url', ''));
    setSocialFacebook(getSetting('social', 'facebook_url', ''));
    setSocialTwitter(getSetting('social', 'twitter_url', ''));
    setSocialYoutube(getSetting('social', 'youtube_url', ''));
    setSocialPinterest(getSetting('social', 'pinterest_url', ''));
  }, [settings, getSetting]);

  const handleSaveGeneral = async (e) => {
    e.preventDefault();
    setSavingGeneral(true);
    try {
      await api.post('/admin/settings', {
        settings: [
          { key: 'site_name', value: name.trim() || 'KavyStore', group_name: 'general' },
          { key: 'site_subtitle', value: subtitle.trim(), group_name: 'general' },
          { key: 'contact_email', value: email.trim(), group_name: 'general' },
          { key: 'contact_phone', value: phone.trim(), group_name: 'general' },
          { key: 'address', value: address.trim(), group_name: 'general' },
          { key: 'whatsapp_number', value: whatsapp.trim(), group_name: 'general' },
          { key: 'gst_number', value: gstNumber.trim().toUpperCase(), group_name: 'general' },
          {
            key: 'free_shipping_threshold',
            value: freeShippingThreshold !== '' ? String(freeShippingThreshold) : '1999',
            group_name: 'shipping',
          },
          {
            key: 'default_shipping_cost',
            value: defaultShippingCost !== '' ? String(defaultShippingCost) : '99',
            group_name: 'shipping',
          },
        ],
      });
      await reloadSettings();
      toast.success('General settings saved & updated live!');
    } catch (err) {
      toast.error(err.message || 'Failed to save general settings');
    } finally {
      setSavingGeneral(false);
    }
  };

  const persistMaintenanceSettings = async (nextEnabled) => {
    setSavingMaintenance(true);
    try {
      await api.post('/admin/settings', {
        settings: [
          { key: 'maintenance_mode', value: nextEnabled ? '1' : '0', group_name: 'general' },
          {
            key: 'maintenance_title',
            value: maintenanceTitle.trim() || DEFAULT_MAINT_TITLE,
            group_name: 'general',
          },
          {
            key: 'maintenance_message',
            value: maintenanceMessage.trim() || DEFAULT_MAINT_MSG,
            group_name: 'general',
          },
          { key: 'maintenance_eta', value: maintenanceEta.trim(), group_name: 'general' },
          {
            key: 'maintenance_show_contact',
            value: maintenanceShowContact ? '1' : '0',
            group_name: 'general',
          },
        ],
      });
      await reloadSettings();
      toast.success(
        nextEnabled
          ? 'Maintenance Mode enabled — storefront is now paused for customers'
          : 'Maintenance Mode disabled — store is live!'
      );
    } catch (err) {
      toast.error(err.message || 'Failed to update maintenance mode');
    } finally {
      setSavingMaintenance(false);
    }
  };

  const handleToggleMaintenance = async (checked) => {
    setMaintenanceMode(checked);
    await persistMaintenanceSettings(checked);
  };

  const handleSaveMaintenance = async (e) => {
    e.preventDefault();
    await persistMaintenanceSettings(maintenanceMode);
  };

  const handleSaveAnno = async (e) => {
    e.preventDefault();
    setSavingAnno(true);
    try {
      await api.post('/admin/settings', {
        settings: [
          { key: 'announcement_enabled', value: annoEnabled ? '1' : '0', group_name: 'announcement' },
          { key: 'announcement_text', value: annoText.trim(), group_name: 'announcement' },
          { key: 'announcement_link', value: annoLink.trim(), group_name: 'announcement' },
          { key: 'announcement_bg_color', value: annoBgColor || '#000000', group_name: 'announcement' },
          { key: 'announcement_text_color', value: annoTextColor || '#FFFFFF', group_name: 'announcement' },
        ],
      });
      await reloadSettings();
      toast.success('Announcement bar saved & updated live!');
    } catch (err) {
      toast.error(err.message || 'Failed to save announcement bar settings');
    } finally {
      setSavingAnno(false);
    }
  };

  const handleSaveSocial = async (e) => {
    e.preventDefault();
    setSavingSocial(true);
    try {
      await api.post('/admin/settings', {
        settings: [
          { key: 'instagram_url', value: socialInstagram.trim(), group_name: 'social' },
          { key: 'facebook_url', value: socialFacebook.trim(), group_name: 'social' },
          { key: 'twitter_url', value: socialTwitter.trim(), group_name: 'social' },
          { key: 'youtube_url', value: socialYoutube.trim(), group_name: 'social' },
          { key: 'pinterest_url', value: socialPinterest.trim(), group_name: 'social' },
        ],
      });
      await reloadSettings();
      toast.success('Social media links saved & updated live!');
    } catch (err) {
      toast.error(err.message || 'Failed to save social media settings');
    } finally {
      setSavingSocial(false);
    }
  };

  const handleBackup = async () => {
    setBackupStatus('Checking backup status...');
    try {
      const res = await api.post('/admin/backups', {});
      setBackupStatus(
        res.backup?.filename
          ? `Snapshot: ${res.backup.filename} — ${res.message}`
          : res.message || 'Backup synced'
      );
      toast.success('Backup status checked');
    } catch {
      setBackupStatus('Backup failed');
      toast.error('Failed');
    }
  };

  return (
    <div className="admin-page animate-fade-in">
      {previewMaintenance && (
        <MaintenancePage previewMode onClosePreview={() => setPreviewMaintenance(false)} />
      )}

      <div className="admin-page-topbar">
        <h1 className="admin-page-title">Settings</h1>
      </div>

      <div className="admin-settings-layout">
        <div className="admin-settings-col">
          {/* 1. Announcement Bar Settings */}
          <div className="admin-card admin-card--padded">
            <h3 className="admin-section-heading">Top Notification Offer Bar</h3>
            <p className="admin-settings-desc">
              Display a clickable offer or announcement bar at the top of every page above the main header.
            </p>

            <form onSubmit={handleSaveAnno}>
              <div className="input-group">
                <label className="input-label checkbox-label" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={annoEnabled}
                    onChange={(e) => setAnnoEnabled(e.target.checked)}
                  />
                  <span>Enable Top Announcement Bar</span>
                </label>
              </div>

              <div className="input-group">
                <label className="input-label">Announcement Title / Offer Text</label>
                <input
                  type="text"
                  className="input"
                  value={annoText}
                  onChange={(e) => setAnnoText(e.target.value)}
                  placeholder="e.g. ✨ SUMMER SALE: GET 20% OFF — USE CODE: SUMMER2026"
                  required={annoEnabled}
                />
              </div>

              <div className="input-group">
                <label className="input-label">Clickable Target Link (Product / Category / Offer URL)</label>
                <input
                  type="text"
                  className="input"
                  value={annoLink}
                  onChange={(e) => setAnnoLink(e.target.value)}
                  placeholder="e.g. /shop, /product/linen-classic-shirt, or https://..."
                />
                <span className="help-text" style={{ fontSize: '11px', color: '#6B7280', marginTop: '4px', display: 'block' }}>
                  Internal routes start with <code>/</code> (e.g. <code>/shop</code>, <code>/product/slug</code>). External URLs start with <code>https://</code>.
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                <div className="input-group">
                  <label className="input-label">Background Color</label>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input
                      type="color"
                      style={{ width: '36px', height: '36px', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                      value={annoBgColor}
                      onChange={(e) => setAnnoBgColor(e.target.value)}
                    />
                    <input
                      type="text"
                      className="input"
                      value={annoBgColor}
                      onChange={(e) => setAnnoBgColor(e.target.value)}
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label">Text Color</label>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input
                      type="color"
                      style={{ width: '36px', height: '36px', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                      value={annoTextColor}
                      onChange={(e) => setAnnoTextColor(e.target.value)}
                    />
                    <input
                      type="text"
                      className="input"
                      value={annoTextColor}
                      onChange={(e) => setAnnoTextColor(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="admin-anno-preview">
                <div className="admin-anno-preview__label">Live Preview</div>
                {annoEnabled ? (
                  <div
                    className="admin-anno-preview__bar"
                    style={{ backgroundColor: annoBgColor || '#000000', color: annoTextColor || '#FFFFFF' }}
                  >
                    {annoText || 'Enter your announcement text above'}
                  </div>
                ) : (
                  <div className="admin-anno-preview__bar" style={{ background: '#f3f4f6', color: '#6b7280' }}>
                    Announcement bar is disabled (hidden on website)
                  </div>
                )}
              </div>

              <button type="submit" className="btn btn--primary btn--full" disabled={savingAnno}>
                {savingAnno ? 'Saving...' : 'Save Announcement Bar'}
              </button>
            </form>
          </div>

          {/* 2. Maintenance Mode Feature */}
          <div className="admin-card admin-card--padded">
            <div className="admin-maint-header">
              <h3 className="admin-section-heading">Maintenance Mode</h3>
              <span
                className={`admin-maint-status ${
                  maintenanceMode ? 'admin-maint-status--on' : 'admin-maint-status--live'
                }`}
              >
                {maintenanceMode ? 'Maintenance Active' : 'Store Live'}
              </span>
            </div>
            <p className="admin-settings-desc">
              Temporarily pause the public storefront for upgrades or restocks while keeping the Admin Panel accessible.
            </p>

            <form onSubmit={handleSaveMaintenance}>
              <label className="admin-maint-toggle-box">
                <div>
                  <strong>{maintenanceMode ? 'Maintenance Mode is ON' : 'Enable Maintenance Mode'}</strong>
                  <span>
                    {maintenanceMode
                      ? 'Visitors see the maintenance screen. Logged-in admins can still access the site.'
                      : 'Switch on to immediately pause customer access to the storefront.'}
                  </span>
                </div>
                <span className="admin-maint-switch">
                  <input
                    type="checkbox"
                    checked={maintenanceMode}
                    disabled={savingMaintenance}
                    onChange={(e) => handleToggleMaintenance(e.target.checked)}
                  />
                  <span className="admin-maint-slider" />
                </span>
              </label>

              <div className="input-group">
                <label className="input-label">Maintenance Heading</label>
                <input
                  type="text"
                  className="input"
                  value={maintenanceTitle}
                  onChange={(e) => setMaintenanceTitle(e.target.value)}
                  placeholder="We'll Be Right Back"
                  required
                />
              </div>

              <div className="input-group">
                <label className="input-label">Maintenance Message</label>
                <textarea
                  className="input"
                  rows="3"
                  value={maintenanceMessage}
                  onChange={(e) => setMaintenanceMessage(e.target.value)}
                  placeholder="Tell customers why the store is paused and when to check back..."
                  required
                />
              </div>

              <div className="input-group">
                <label className="input-label">Estimated Return / ETA (Optional)</label>
                <input
                  type="text"
                  className="input"
                  value={maintenanceEta}
                  onChange={(e) => setMaintenanceEta(e.target.value)}
                  placeholder="e.g. Back online today at 8:00 PM IST"
                />
              </div>

              <div className="input-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px' }}>
                  <input
                    type="checkbox"
                    checked={maintenanceShowContact}
                    onChange={(e) => setMaintenanceShowContact(e.target.checked)}
                  />
                  <span>Show Support Email &amp; WhatsApp button on Maintenance Page</span>
                </label>
              </div>

              <div className="admin-maint-actions">
                <button type="submit" className="btn btn--primary" disabled={savingMaintenance}>
                  {savingMaintenance ? 'Saving...' : 'Save Maintenance Settings'}
                </button>
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => setPreviewMaintenance(true)}
                >
                  Preview Page
                </button>
              </div>
            </form>
          </div>

          {/* 3. Social Media */}
          <div className="admin-card admin-card--padded">
            <h3 className="admin-section-heading">Social Media Links</h3>
            <p className="admin-settings-desc">
              Add your social media profile URLs. These will appear as icons in the website footer. Leave blank to hide an icon.
            </p>

            <form onSubmit={handleSaveSocial}>
              <div className="input-group">
                <label className="input-label">Instagram URL</label>
                <input
                  type="url"
                  className="input"
                  value={socialInstagram}
                  onChange={(e) => setSocialInstagram(e.target.value)}
                  placeholder="https://instagram.com/yourprofile"
                />
              </div>
              <div className="input-group">
                <label className="input-label">Facebook URL</label>
                <input
                  type="url"
                  className="input"
                  value={socialFacebook}
                  onChange={(e) => setSocialFacebook(e.target.value)}
                  placeholder="https://facebook.com/yourpage"
                />
              </div>
              <div className="input-group">
                <label className="input-label">Twitter / X URL</label>
                <input
                  type="url"
                  className="input"
                  value={socialTwitter}
                  onChange={(e) => setSocialTwitter(e.target.value)}
                  placeholder="https://twitter.com/yourhandle"
                />
              </div>
              <div className="input-group">
                <label className="input-label">YouTube URL</label>
                <input
                  type="url"
                  className="input"
                  value={socialYoutube}
                  onChange={(e) => setSocialYoutube(e.target.value)}
                  placeholder="https://youtube.com/@yourchannel"
                />
              </div>
              <div className="input-group">
                <label className="input-label">Pinterest URL</label>
                <input
                  type="url"
                  className="input"
                  value={socialPinterest}
                  onChange={(e) => setSocialPinterest(e.target.value)}
                  placeholder="https://pinterest.com/yourprofile"
                />
              </div>
              <button type="submit" className="btn btn--primary btn--full" disabled={savingSocial}>
                {savingSocial ? 'Saving...' : 'Save Social Media Links'}
              </button>
            </form>
          </div>
        </div>

        <div className="admin-settings-col">
          {/* 4. General */}
          <div className="admin-card admin-card--padded">
            <h3 className="admin-section-heading">General Settings</h3>
            <form onSubmit={handleSaveGeneral}>
              <div className="input-group">
                <label className="input-label">Website Name</label>
                <input type="text" className="input" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="input-group">
                <label className="input-label">Tagline</label>
                <input type="text" className="input" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} />
              </div>
              <div className="input-group">
                <label className="input-label">Contact Email</label>
                <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="input-group">
                <label className="input-label">Phone</label>
                <input type="text" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="input-group">
                <label className="input-label">Address</label>
                <textarea className="input" rows="2" value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>
              <div className="input-group">
                <label className="input-label">WhatsApp Number (with country code, no + or spaces)</label>
                <input type="text" className="input" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="e.g. 919876543210" />
                <span className="help-text" style={{ fontSize: '11px', color: '#6B7280', marginTop: '4px', display: 'block' }}>
                  Include country code without <code>+</code>. Example: <code>91</code> for India, then number.
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="input-group">
                  <label className="input-label">Free Shipping Above (₹)</label>
                  <input type="number" className="input" value={freeShippingThreshold} onChange={(e) => setFreeShippingThreshold(e.target.value)} min="0" />
                </div>
                <div className="input-group">
                  <label className="input-label">Standard Shipping Fee (₹)</label>
                  <input type="number" className="input" value={defaultShippingCost} onChange={(e) => setDefaultShippingCost(e.target.value)} min="0" />
                </div>
              </div>
              <div className="input-group">
                <label className="input-label">Business GSTIN (Optional — shown on Tax Invoices)</label>
                <input type="text" className="input" value={gstNumber} onChange={(e) => setGstNumber(e.target.value.toUpperCase())} placeholder="e.g. 24ABCDE1234F1Z5" />
              </div>
              <button type="submit" className="btn btn--primary btn--full" disabled={savingGeneral}>
                {savingGeneral ? 'Saving...' : 'Save General Settings'}
              </button>
            </form>
          </div>

          {/* 5. Backup */}
          <div className="admin-card admin-card--padded">
            <h3 className="admin-section-heading">Backup</h3>
            <p className="admin-settings-desc">
              Database backups and snapshots are managed via Supabase.
            </p>
            <button type="button" className="btn btn--outline btn--full" onClick={handleBackup}>
              Create Backup
            </button>
            {backupStatus && <p className="admin-settings-status">{backupStatus}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
