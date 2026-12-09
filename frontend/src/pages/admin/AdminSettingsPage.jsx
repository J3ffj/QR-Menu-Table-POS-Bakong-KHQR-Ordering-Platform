import React, { useState, useEffect } from 'react';
import {
  Save,
  QrCode,
  Download,
  Printer,
  Send,
  Building,
  CreditCard,
  Bell,
  Banknote,
  CheckCircle2,
  Users,
  Compass,
  AlertTriangle,
  Info,
  RefreshCw,
  X,
} from 'lucide-react';
import api from '../../services/api';
import { getImageUrl } from '../../utils/imageUrl';
import { setActiveCurrency, getCurrencySymbol } from '../../utils/currency';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState({
    shopName: '',
    phone: '',
    email: '',
    telegram: '',
    telegram2: '',
    address: '',
    currency: 'KHR',
    exchangeRateKhr: '4000',
    telegramBotToken: '',
    telegramChatId: '',
    bakongAccountId: '',
    bakongMerchantName: '',
    bakongMerchantCity: '',
    dailyExpenses: '0.00',
    // Customer Info toggles
    customerNameEnabled: true,
    customerPhoneEnabled: true,
    customerEmailEnabled: true,
    // Payment Method toggles
    cashEnabled: true,
    khqrEnabled: true,
    defaultPaymentMethod: 'cash',
    // Order Tracking rules
    khqrTrackingEnabled: true,
  });

  const [logoPreview, setLogoPreview] = useState(null);
  const [logoFile, setLogoFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [validationError, setValidationError] = useState('');

  // Bakong KHQR Stand state
  const [bakongQR, setBakongQR] = useState(null);
  const [khqrLoading, setKhqrLoading] = useState(false);

  // Currency Conversion state
  const [converting, setConverting] = useState(false);
  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [targetCurrency, setTargetCurrency] = useState('USD');
  const [convertSuccessMsg, setConvertSuccessMsg] = useState('');

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await api.get('/settings?admin=true');
      if (res.data.success) {
        const s = res.data.settings;
        setActiveCurrency(s.currency);
        setSettings({
          shopName: s.shop_name || '',
          phone: s.phone || '',
          email: s.email || '',
          telegram: s.telegram || '',
          telegram2: s.telegram2 || '',
          address: s.address || '',
          currency: s.currency || 'KHR',
          exchangeRateKhr: String(s.exchange_rate_khr || 4100),
          telegramBotToken: s.telegram_bot_token || '',
          telegramChatId: s.telegram_chat_id || '',
          bakongAccountId: s.bakong_account_id || '',
          bakongMerchantName: s.bakong_merchant_name || '',
          bakongMerchantCity: s.bakong_merchant_city || '',
          dailyExpenses: String(s.daily_expenses || '0.00'),
          customerNameEnabled: s.customer_name_enabled !== 0,
          customerPhoneEnabled: s.customer_phone_enabled !== 0,
          customerEmailEnabled: s.customer_email_enabled !== 0,
          cashEnabled: s.cash_enabled !== 0,
          khqrEnabled: s.khqr_enabled !== 0,
          defaultPaymentMethod: s.default_payment_method || 'cash',
          khqrTrackingEnabled: s.khqr_tracking_enabled !== 0,
        });
        if (s.shop_logo) {
          setLogoPreview(getImageUrl(s.shop_logo));
        }
      }
    } catch (err) {
      console.error('Failed to load settings:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchBakongKHQR = async () => {
    setKhqrLoading(true);
    try {
      const res = await api.get('/settings/bakong-khqr');
      if (res.data.success) {
        setBakongQR(res.data);
      }
    } catch (err) {
      console.error('Failed to generate Bakong KHQR Stand:', err);
    } finally {
      setKhqrLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
    fetchBakongKHQR();
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setValidationError('');

    // Validation: At least one payment method must remain active
    if (!settings.cashEnabled && !settings.khqrEnabled) {
      setValidationError('You cannot disable all payment methods. At least one (CASH or Bakong KHQR) must remain enabled.');
      return;
    }

    setSaving(true);
    setSaveSuccess(false);

    const formData = new FormData();
    formData.append('shopName', settings.shopName);
    formData.append('phone', settings.phone);
    formData.append('email', settings.email);
    formData.append('telegram', settings.telegram);
    formData.append('telegram2', settings.telegram2);
    formData.append('address', settings.address);
    formData.append('currency', settings.currency);
    formData.append('exchangeRateKhr', settings.exchangeRateKhr);
    formData.append('telegramBotToken', settings.telegramBotToken);
    formData.append('telegramChatId', settings.telegramChatId);
    formData.append('bakongAccountId', settings.bakongAccountId);
    formData.append('bakongMerchantName', settings.bakongMerchantName);
    formData.append('bakongMerchantCity', settings.bakongMerchantCity);
    formData.append('dailyExpenses', settings.dailyExpenses);

    // Toggles
    formData.append('customerNameEnabled', settings.customerNameEnabled ? 1 : 0);
    formData.append('customerPhoneEnabled', settings.customerPhoneEnabled ? 1 : 0);
    formData.append('customerEmailEnabled', settings.customerEmailEnabled ? 1 : 0);
    formData.append('cashEnabled', settings.cashEnabled ? 1 : 0);
    formData.append('khqrEnabled', settings.khqrEnabled ? 1 : 0);
    formData.append('defaultPaymentMethod', settings.defaultPaymentMethod);
    formData.append('khqrTrackingEnabled', settings.khqrTrackingEnabled ? 1 : 0);

    if (logoFile) {
      formData.append('logo', logoFile);
    }

    try {
      const res = await api.put('/settings', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data.success) {
        setSaveSuccess(true);
        setActiveCurrency(settings.currency);
        fetchBakongKHQR();
        setTimeout(() => setSaveSuccess(false), 3500);
      }
    } catch (err) {
      setValidationError(err.response?.data?.message || err.message || 'Error updating settings');
    } finally {
      setSaving(false);
    }
  };

  const handleConvertCurrency = async () => {
    setConverting(true);
    setConvertSuccessMsg('');
    try {
      const res = await api.post('/settings/convert-currency', {
        targetCurrency,
        exchangeRate: parseFloat(settings.exchangeRateKhr) || 4000,
      });
      if (res.data.success) {
        setConvertSuccessMsg(res.data.message);
        setActiveCurrency(targetCurrency);
        setSettings((prev) => ({ ...prev, currency: targetCurrency }));
        await fetchSettings();
        await fetchBakongKHQR();
        setTimeout(() => setConvertSuccessMsg(''), 6000);
      }
    } catch (err) {
      setValidationError(err.response?.data?.message || err.message || 'Conversion failed');
    } finally {
      setConverting(false);
      setConvertModalOpen(false);
    }
  };

  const handleTestTelegram = async () => {
    if (!settings.telegramBotToken || !settings.telegramChatId) {
      alert('Please fill in both Telegram Bot Token and Chat ID first!');
      return;
    }
    try {
      await api.post('/reports/generate', {
        customToken: settings.telegramBotToken,
        customChatId: settings.telegramChatId,
      });
      alert('Test alert triggered! Check your Telegram channel/chat.');
    } catch (err) {
      alert('Test message failed: ' + (err.response?.data?.message || err.message));
    }
  };

  if (loading) {
    return <div style={{ padding: 40, textAlign: 'center' }}>Loading shop settings...</div>;
  }

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 800 }}>Shop & Integration Settings</h1>
        <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          Configure customer checkout fields, payment methods, order tracking rules, branding, and table QR codes
        </p>
      </div>

      {saveSuccess && (
        <div style={{ background: '#d1fae5', color: '#065f46', padding: 14, borderRadius: 8, display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <CheckCircle2 size={20} />
          <span style={{ fontWeight: 600 }}>Settings saved successfully!</span>
        </div>
      )}

      {validationError && (
        <div style={{ background: '#fee2e2', color: '#dc2626', padding: 14, borderRadius: 8, display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <AlertTriangle size={20} />
          <span style={{ fontWeight: 600 }}>{validationError}</span>
        </div>
      )}

      <div className="admin-settings-layout">
        {/* Settings Form Column */}
        <div>
          <form onSubmit={handleSaveSettings}>
            {/* 1. Customer Checkout Information Section */}
            <div className="table-card" style={{ padding: 20, marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={18} color="var(--primary)" />
                <span>Customer Checkout Information</span>
              </h3>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
                Choose which optional fields customers see when checking out. Table Number is always mandatory for table ordering.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--bg-subtle)', borderRadius: 8, cursor: 'pointer' }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>Customer Name Field</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Allow customer to enter their name</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.customerNameEnabled}
                    onChange={(e) => setSettings({ ...settings, customerNameEnabled: e.target.checked })}
                    style={{ width: 18, height: 18, cursor: 'pointer' }}
                  />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--bg-subtle)', borderRadius: 8, cursor: 'pointer' }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>Customer Phone Number Field</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Allow customer to enter contact phone</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.customerPhoneEnabled}
                    onChange={(e) => setSettings({ ...settings, customerPhoneEnabled: e.target.checked })}
                    style={{ width: 18, height: 18, cursor: 'pointer' }}
                  />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--bg-subtle)', borderRadius: 8, cursor: 'pointer' }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>Customer Email Field</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Allow customer to receive e-receipt via email</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.customerEmailEnabled}
                    onChange={(e) => setSettings({ ...settings, customerEmailEnabled: e.target.checked })}
                    style={{ width: 18, height: 18, cursor: 'pointer' }}
                  />
                </label>
              </div>
            </div>

            {/* 2. Payment Methods Management Section */}
            <div className="table-card" style={{ padding: 20, marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                <CreditCard size={18} color="var(--accent)" />
                <span>Payment Methods Management</span>
              </h3>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
                Enable or disable payment options. At least one payment method must remain active.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 16 }}>
                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--bg-subtle)', borderRadius: 8, cursor: 'pointer' }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>💵 CASH Payment</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Pay at counter or when served</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.cashEnabled}
                    onChange={(e) => setSettings({ ...settings, cashEnabled: e.target.checked })}
                    style={{ width: 18, height: 18, cursor: 'pointer' }}
                  />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--bg-subtle)', borderRadius: 8, cursor: 'pointer' }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>📱 Bakong KHQR Payment</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Direct Cambodian bank app scan & pay</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.khqrEnabled}
                    onChange={(e) => setSettings({ ...settings, khqrEnabled: e.target.checked })}
                    style={{ width: 18, height: 18, cursor: 'pointer' }}
                  />
                </label>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Default Selected Payment Method</label>
                <select
                  value={settings.defaultPaymentMethod}
                  onChange={(e) => setSettings({ ...settings, defaultPaymentMethod: e.target.value })}
                  className="form-select"
                >
                  <option value="cash" disabled={!settings.cashEnabled}>
                    CASH (Pay at Counter) {settings.cashEnabled ? '' : '(Disabled)'}
                  </option>
                  <option value="bakong_khqr" disabled={!settings.khqrEnabled}>
                    Bakong KHQR (Scan & Pay) {settings.khqrEnabled ? '' : '(Disabled)'}
                  </option>
                </select>
              </div>
            </div>

            {/* 3. Order Tracking Rules Section */}
            <div className="table-card" style={{ padding: 20, marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Compass size={18} color="#059669" />
                <span>Order Tracking Rules</span>
              </h3>

              {/* Informational Box about Cash orders */}
              <div
                style={{
                  background: 'rgba(5, 150, 105, 0.08)',
                  border: '1px solid rgba(5, 150, 105, 0.25)',
                  borderRadius: 8,
                  padding: 12,
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-start',
                  marginBottom: 16,
                }}
              >
                <Info size={18} color="#059669" style={{ flexShrink: 0, marginTop: 2 }} />
                <div style={{ fontSize: 12, color: 'var(--text-main)', lineHeight: 1.5 }}>
                  <strong>CASH Orders:</strong> Order tracking is permanently disabled for CASH orders.
                  Customers immediately receive an on-screen order confirmation modal with a printable receipt button.
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--bg-subtle)', borderRadius: 8, cursor: 'pointer' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>Enable Live Tracking for Bakong KHQR Orders</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    When enabled, KHQR payers are redirected to the live step-by-step preparation tracker
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.khqrTrackingEnabled}
                  onChange={(e) => setSettings({ ...settings, khqrTrackingEnabled: e.target.checked })}
                  style={{ width: 18, height: 18, cursor: 'pointer' }}
                />
              </label>
            </div>

            {/* 4. Shop Identity & Contact */}
            <div className="table-card" style={{ padding: 20, marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Building size={18} color="var(--primary)" />
                <span>Shop Identity & Contact</span>
              </h3>

              <div className="form-group">
                <label className="form-label">Shop Name</label>
                <input
                  type="text"
                  value={settings.shopName}
                  onChange={(e) => setSettings({ ...settings, shopName: e.target.value })}
                  className="form-input"
                  required
                />
              </div>

              <div className="form-row-2col">
                <div className="form-group">
                  <label className="form-label">Phone Number</label>
                  <input
                    type="text"
                    value={settings.phone}
                    onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                    className="form-input"
                    placeholder="e.g. +855 12 345 678"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    value={settings.email}
                    onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                    className="form-input"
                    placeholder="e.g. info@khmertaste.com"
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Send size={14} color="#0284c7" />
                  <span>Telegram Contact 1</span>
                </label>
                <input
                  type="text"
                  value={settings.telegram}
                  onChange={(e) => setSettings({ ...settings, telegram: e.target.value })}
                  className="form-input"
                  placeholder="e.g. 096 42 44 474"
                />
                <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginTop: 4 }}>
                  Primary Telegram number or link shown in customer footer and receipts.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Send size={14} color="#0284c7" />
                  <span>Telegram Contact 2</span>
                </label>
                <input
                  type="text"
                  value={settings.telegram2}
                  onChange={(e) => setSettings({ ...settings, telegram2: e.target.value })}
                  className="form-input"
                  placeholder="e.g. 015 22 76 19"
                />
                <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginTop: 4 }}>
                  Secondary Telegram number or link shown in customer footer and receipts.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">Shop Address</label>
                <input
                  type="text"
                  value={settings.address}
                  onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Shop Logo</label>
                {logoPreview && (
                  <div style={{ marginBottom: 10 }}>
                    <img
                      src={logoPreview}
                      alt="Logo"
                      style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--border)' }}
                    />
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files[0];
                    if (f) {
                      setLogoFile(f);
                      setLogoPreview(URL.createObjectURL(f));
                    }
                  }}
                  className="form-input"
                />
              </div>
            </div>

            {/* 5. Bakong KHQR Settings (Optional) */}
            <div className="table-card" style={{ padding: 20, marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CreditCard size={18} color="var(--accent)" />
                  <span>Cambodia Bakong KHQR Credentials</span>
                </h3>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', background: 'var(--bg-subtle)', padding: '2px 8px', borderRadius: 6, border: '1px solid var(--border)' }}>
                  Optional
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">Bakong Account ID (Optional — e.g. your_shop@devb or @aclb)</label>
                <input
                  type="text"
                  value={settings.bakongAccountId}
                  onChange={(e) => setSettings({ ...settings, bakongAccountId: e.target.value })}
                  className="form-input"
                  placeholder="e.g. shop@devb (Optional)"
                />
                <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginTop: 4 }}>
                  Optional. Only needed if you want customers to scan and pay via Bakong KHQR mobile banking.
                </span>
              </div>

              <div className="form-row-2col">
                <div className="form-group">
                  <label className="form-label">Merchant Name (Optional)</label>
                  <input
                    type="text"
                    value={settings.bakongMerchantName}
                    onChange={(e) => setSettings({ ...settings, bakongMerchantName: e.target.value })}
                    className="form-input"
                    placeholder="e.g. Khmer Taste"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Merchant City (Optional)</label>
                  <input
                    type="text"
                    value={settings.bakongMerchantCity}
                    onChange={(e) => setSettings({ ...settings, bakongMerchantCity: e.target.value })}
                    className="form-input"
                    placeholder="e.g. Phnom Penh"
                  />
                </div>
              </div>

              <div className="form-row-2col">
                <div className="form-group">
                  <label className="form-label">Shop Default Currency</label>
                  <select
                    value={settings.currency}
                    onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
                    className="form-select"
                  >
                    <option value="KHR">KHR (៛) - Cambodian Riel</option>
                    <option value="USD">USD ($) - US Dollar</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Exchange Rate (1 USD = KHR)</label>
                  <input
                    type="number"
                    value={settings.exchangeRateKhr}
                    onChange={(e) => setSettings({ ...settings, exchangeRateKhr: e.target.value })}
                    className="form-input"
                    placeholder="4000"
                  />
                </div>
              </div>

              {/* Automatic Menu Currency Conversion Tool */}
              <div
                style={{
                  marginTop: 14,
                  padding: 16,
                  background: 'rgba(234, 88, 12, 0.06)',
                  borderRadius: 8,
                  border: '1.5px solid rgba(234, 88, 12, 0.25)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <RefreshCw size={15} color="var(--accent)" />
                      <span>Convert All Menu Prices Automatically</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                      Currently in <strong>{settings.currency === 'USD' ? 'USD ($)' : 'Cambodian Riel (៛)'}</strong>. Convert all dish and packaging prices using 1 USD = {settings.exchangeRateKhr || 4000} KHR.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTargetCurrency(settings.currency === 'USD' ? 'KHR' : 'USD');
                      setConvertModalOpen(true);
                    }}
                    className="btn btn-accent btn-sm"
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    Convert Entire Menu to {settings.currency === 'USD' ? 'KHR (៛)' : 'USD ($)'}
                  </button>
                </div>
              </div>

              {convertSuccessMsg && (
                <div style={{ marginTop: 12, padding: '10px 14px', background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', borderRadius: 6, fontSize: 13, fontWeight: 600 }}>
                  ✓ {convertSuccessMsg}
                </div>
              )}
            </div>

            {/* 6. Telegram Notifications */}
            <div className="table-card" style={{ padding: 20, marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Bell size={18} color="#0284c7" />
                <span>Telegram Bot Notifications</span>
              </h3>

              <div className="form-group">
                <label className="form-label">Telegram Bot Token</label>
                <input
                  type="text"
                  value={settings.telegramBotToken}
                  onChange={(e) => setSettings({ ...settings, telegramBotToken: e.target.value })}
                  placeholder="e.g. 7123456789:AAH..."
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Telegram Chat ID / Channel ID</label>
                <input
                  type="text"
                  value={settings.telegramChatId}
                  onChange={(e) => setSettings({ ...settings, telegramChatId: e.target.value })}
                  placeholder="e.g. -100123456789 or 987654321"
                  className="form-input"
                />
              </div>

              <button
                type="button"
                onClick={handleTestTelegram}
                className="btn btn-outline btn-sm"
              >
                <Send size={14} /> Send Test Telegram Message
              </button>
            </div>

            {/* 7. Operating Expenses */}
            <div className="table-card" style={{ padding: 20, marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Banknote size={18} color="#059669" />
                <span>Daily Operating Expenses</span>
              </h3>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Estimated Daily Fixed Expenses (៛ KHR)</label>
                <input
                  type="number"
                  step="100"
                  value={settings.dailyExpenses}
                  onChange={(e) => setSettings({ ...settings, dailyExpenses: e.target.value })}
                  className="form-input"
                  placeholder="e.g. 50000"
                />
                <span style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginTop: 4 }}>
                  Used to automatically compute estimated Net Profit in your daily sales reports.
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="btn btn-primary"
              style={{ width: '100%', padding: 14, fontSize: 16 }}
            >
              <Save size={18} />
              <span>{saving ? 'Saving...' : 'Save All Settings'}</span>
            </button>
          </form>
        </div>

        {/* Cambodia Bakong KHQR Stand Column */}
        <div>
          <div className="table-card" style={{ padding: 24, textAlign: 'center' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px', background: 'rgba(225, 29, 72, 0.12)', color: '#e11d48', borderRadius: 999, fontSize: 12, fontWeight: 700, marginBottom: 12 }}>
              <span>🇰🇭 Official KHQR Standard</span>
            </div>
            <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <QrCode size={22} color="#e11d48" />
              <span>Cambodia Bakong KHQR Stand</span>
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>
              Official static Cambodia Bakong KHQR Stand for your cashier counter. Customers scan to pay with Bakong, ABA, Wing, ACLEDA, or any Cambodian bank app.
            </p>

            {/* Stand Preview Box */}
            <div
              id="printable-khqr-stand"
              style={{
                background: '#ffffff',
                border: '2px solid #e11d48',
                borderRadius: '18px',
                width: '100%',
                maxWidth: 320,
                margin: '0 auto 20px',
                boxShadow: '0 8px 30px rgba(225, 29, 72, 0.15)',
                overflow: 'hidden',
                textAlign: 'center',
              }}
            >
              {/* KHQR Red Top Banner */}
              <div style={{ background: '#e11d48', padding: '16px 14px 12px', color: '#ffffff' }}>
                <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: '2px', lineHeight: 1 }}>
                  KHQR
                </div>
                <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.5px', marginTop: 4, opacity: 0.95 }}>
                  SCAN TO PAY WITH ANY BANK
                </div>
              </div>

              {/* Stand Body */}
              <div style={{ padding: '20px 16px 16px', background: '#ffffff', color: '#111827' }}>
                <div style={{ fontWeight: 800, fontSize: 16, color: '#111827', marginBottom: 2 }}>
                  {settings.bakongMerchantName || settings.shopName || 'ហាងបងប្អូនល្អ168 好兄弟168'}
                </div>
                <div style={{ fontSize: 12, color: '#4b5563', marginBottom: 14 }}>
                  {settings.bakongAccountId || 'reach_roth@aclb'}
                </div>

                {/* QR Code */}
                <div
                  style={{
                    background: '#ffffff',
                    padding: 8,
                    borderRadius: 12,
                    display: 'inline-block',
                    border: '1px solid #f3f4f6',
                  }}
                >
                  {khqrLoading ? (
                    <div style={{ width: 220, height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6b7280', fontSize: 13 }}>
                      Generating KHQR...
                    </div>
                  ) : bakongQR?.qrImage ? (
                    <img
                      src={bakongQR.qrImage}
                      alt="Bakong KHQR Stand"
                      style={{ width: 220, height: 220, display: 'block' }}
                    />
                  ) : (
                    <div style={{ width: 220, height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444', fontSize: 13, padding: 12 }}>
                      Bakong Account not configured. Enter details on the left.
                    </div>
                  )}
                </div>

                {/* Currency & City */}
                <div style={{ marginTop: 14, display: 'flex', justifyContent: 'center', gap: 8 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', background: '#fef2f2', color: '#b91c1c', borderRadius: 6, border: '1px solid #fecaca' }}>
                    CURRENCY: {settings.currency || 'KHR'}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 8px', background: '#f3f4f6', color: '#374151', borderRadius: 6 }}>
                    {settings.bakongMerchantCity || 'Phnom Penh'}
                  </span>
                </div>

                {/* Supported Bank Logos / Text */}
                <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px dashed #e5e7eb', fontSize: 10, color: '#6b7280', letterSpacing: '0.5px', fontWeight: 600 }}>
                  ABA • WING • ACLEDA • CANADIA • BAKONG
                </div>
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {bakongQR?.qrImage && (
                <a
                  href={bakongQR.qrImage}
                  download={`Bakong-KHQR-${settings.currency || 'KHR'}.png`}
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  <Download size={16} /> Download KHQR Stand (PNG)
                </a>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="btn btn-outline"
                style={{ width: '100%', justifyContent: 'center' }}
              >
                <Printer size={16} /> Print Stand Card
              </button>

              <div style={{ marginTop: 12, padding: 12, background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', fontSize: 12, color: 'var(--text-muted)', textAlign: 'left' }}>
                💡 <strong>Looking for Dining Table QRs?</strong> Table-specific QR codes for customer ordering are managed under <a href="/admin/tables" style={{ color: 'var(--accent)', fontWeight: 700, textDecoration: 'underline' }}>Table Management</a>.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal for Menu Currency Conversion */}
      {convertModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 460, padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={22} color="#f59e0b" />
                <h3 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Confirm Menu Currency Conversion</h3>
              </div>
              <button
                type="button"
                onClick={() => setConvertModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer' }}
              >
                <X size={20} color="var(--text-muted)" />
              </button>
            </div>

            <p style={{ fontSize: 14, color: 'var(--text-main)', lineHeight: 1.6, marginBottom: 16 }}>
              Are you sure you want to convert all product and packaging prices from <strong>{settings.currency}</strong> to <strong>{targetCurrency}</strong> using the rate <strong>1 USD = {settings.exchangeRateKhr || 4000} KHR</strong>?
            </p>

            <div style={{ padding: 12, background: '#fef3c7', borderRadius: 6, fontSize: 12, color: '#92400e', marginBottom: 20 }}>
              ⚠️ This will update all existing product and size prices in the database and switch the active shop currency immediately.
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setConvertModalOpen(false)}
                className="btn btn-outline"
                disabled={converting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConvertCurrency}
                className="btn btn-accent"
                disabled={converting}
              >
                {converting ? 'Converting Prices...' : `Yes, Convert to ${targetCurrency}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
