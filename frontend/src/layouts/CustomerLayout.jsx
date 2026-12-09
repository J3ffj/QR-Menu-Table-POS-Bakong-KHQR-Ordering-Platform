import React, { useState, useEffect } from 'react';
import { useSearchParams, useParams, Link, Outlet, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { ShoppingBag, UtensilsCrossed, Phone, MapPin, Sun, Moon, Globe, Send } from 'lucide-react';
import CartDrawer from '../components/customer/CartDrawer';
import KHQRModal from '../components/customer/KHQRModal';
import CashOrderSuccessModal from '../components/customer/CashOrderSuccessModal';
import ReceiptModal from '../components/customer/ReceiptModal';
import api, { API_BASE_URL } from '../services/api';
import { getImageUrl } from '../utils/imageUrl';
import { formatPrice, setActiveCurrency } from '../utils/currency';

const SERVER_BASE = API_BASE_URL.replace(/\/api\/?$/, '');

export default function CustomerLayout() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const params = useParams();
  const { tableNumber, setTableNumber, isOnlineTable, cartCount, cartSubtotal } = useCart();
  const { theme, toggleTheme, isDark } = useTheme();
  const { language, setLanguage, t } = useLanguage();

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [shopSettings, setShopSettings] = useState(null);

  // Completed order & modals state
  const [placedOrder, setPlacedOrder] = useState(null);
  const [placedItems, setPlacedItems] = useState([]);
  const [orderKhqr, setOrderKhqr] = useState(null);
  const [isKhqrOpen, setIsKhqrOpen] = useState(false);
  const [isCashSuccessOpen, setIsCashSuccessOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

  // Sync Table Number from QR code URL query ?table=5 or route /table/5
  useEffect(() => {
    const tableFromUrl = searchParams.get('table') || params.tableNumber;
    if (tableFromUrl) {
      setTableNumber(String(tableFromUrl).trim());
    }
  }, [searchParams, params.tableNumber, setTableNumber]);

  // Fetch shop details for branding
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await api.get('/settings');
        if (res.data.success) {
          setShopSettings(res.data.settings);
          if (res.data.settings.currency) {
            setActiveCurrency(res.data.settings.currency);
          }
        }
      } catch (err) {
        console.error('Failed to load shop settings:', err);
      }
    };
    fetchSettings();
  }, []);

  const handleOrderSuccess = (order, khqr, items, isCash) => {
    setPlacedOrder(order);
    setPlacedItems(items || []);

    try {
      localStorage.setItem('foodshop_last_order', JSON.stringify({
        order_number: order.order_number,
        table_number: order.table_number,
        total_amount: order.total_amount,
        currency: order.currency,
        created_at: order.created_at || new Date().toISOString()
      }));
    } catch (e) {}

    if (isCash || order.payment_method === 'cash') {
      // CASH orders: strictly show order confirmation dialog + receipt. No tracking page.
      setIsCashSuccessOpen(true);
    } else if (khqr && order.payment_method === 'bakong_khqr') {
      setOrderKhqr(khqr);
      setIsKhqrOpen(true);
    } else {
      // KHQR fallback via SPA navigate (no full page reload)
      navigate(`/track/${order.order_number}`);
    }
  };

  return (
    <div className="customer-layout-root" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <header className="customer-header no-print">
        <div className="container customer-nav">
          <Link to={`/?table=${tableNumber}`} className="shop-brand">
            {shopSettings?.shop_logo ? (
              <img
                src={getImageUrl(shopSettings.shop_logo)}
                alt="Logo"
                className="shop-logo-img"
              />
            ) : (
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  background: 'var(--primary-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <UtensilsCrossed size={22} color="var(--primary-dark)" />
              </div>
            )}
            <div className="shop-brand-info">
              <div className="shop-title">{shopSettings?.shop_name || 'Khmer Taste Kitchen'}</div>
              <div className="shop-subtitle">{t('shopSubtitle')}</div>
            </div>
          </Link>

          <div className="customer-header-actions">
            {/* Language Selector Dropdown */}
            <div className="ctrl-pill customer-lang-pill">
              <Globe size={14} color="var(--primary)" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="lang-select"
                aria-label="Language selection"
              >
                <option value="km">KM</option>
                <option value="en">EN</option>
                <option value="zh">ZH</option>
              </select>
            </div>

            {/* Dark/Light Mode Switcher */}
            <button
              onClick={toggleTheme}
              className="ctrl-pill customer-theme-toggle"
              title={isDark ? t('lightMode') : t('darkMode')}
              aria-label="Toggle theme"
            >
              {isDark ? <Sun size={16} color="#f59e0b" /> : <Moon size={16} color="var(--text-muted)" />}
            </button>

            {/* Cart Trigger Button */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="btn btn-primary customer-cart-btn"
              aria-label="Open cart"
              style={{ position: 'relative' }}
            >
              <ShoppingBag size={18} />
              <span className="cart-btn-text">{t('cart')}</span>
              {cartCount > 0 ? (
                <span className="cart-badge-count">
                  {cartCount}
                </span>
              ) : null}
            </button>
          </div>
        </div>
      </header>

      {/* Table / Online Notification Banner */}
      {tableNumber && (
        <div
          className="table-dining-banner no-print"
          style={{
            background: isOnlineTable
              ? 'linear-gradient(90deg, rgba(245, 158, 11, 0.16), rgba(245, 158, 11, 0.08))'
              : 'linear-gradient(90deg, rgba(245, 158, 11, 0.12), rgba(245, 158, 11, 0.05))',
            borderBottom: isOnlineTable
              ? '1px solid rgba(245, 158, 11, 0.35)'
              : '1px solid rgba(245, 158, 11, 0.25)',
            padding: '8px 16px',
            textAlign: 'center',
            fontSize: 13,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              background: 'var(--primary)',
              color: '#ffffff',
              fontSize: 12,
              fontWeight: 900,
              padding: '2px 10px',
              borderRadius: 'var(--radius-full)',
              letterSpacing: '0.5px',
              fontFamily: 'monospace',
              boxShadow: '0 2px 6px rgba(245, 158, 11, 0.3)',
            }}
          >
            {isOnlineTable ? `🛵 ONLINE (TABLE #${tableNumber})` : `TABLE #${tableNumber}`}
          </span>
          <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>
            {isOnlineTable
              ? (language === 'km'
                  ? 'ការកម្ម៉ង់តាមអនឡាញ / ដឹកជញ្ជូន — សូមបញ្ចូលលេខទូរស័ព្ទរបស់អ្នកពេលបញ្ជាទិញ'
                  : 'Online / Delivery Order — Please provide your phone number at checkout')
              : (t('tableOrderNotice') ? t('tableOrderNotice').replace('{table}', tableNumber) : `Orders will be served to Table #${tableNumber}`)}
          </span>
        </div>
      )}

      {/* Main Outlet */}
      <main style={{ flexGrow: 1, paddingBottom: cartCount > 0 ? 90 : 20 }}>
        <Outlet context={{ shopSettings }} />
      </main>

      {/* Floating Mobile Cart Bar */}
      {cartCount > 0 && !isCartOpen && (
        <div className="floating-cart-bar no-print" onClick={() => setIsCartOpen(true)}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                background: 'var(--primary)',
                color: '#fff',
                borderRadius: '50%',
                width: 28,
                height: 28,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: 13,
              }}
            >
              {cartCount}
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{t('viewOrderCart')}</div>
              <div style={{ fontSize: 11, opacity: 0.8 }}>{t('table')} #{tableNumber}</div>
            </div>
          </div>
          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--primary)' }}>
            {formatPrice(cartSubtotal)}
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="no-print" style={{ background: 'var(--bg-card)', borderTop: '1px solid var(--border)', padding: '24px 0', marginTop: 40, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
        <div className="container">
          <p style={{ fontWeight: 600, color: 'var(--text-main)', marginBottom: 6 }}>
            {shopSettings?.shop_name || 'Khmer Taste Kitchen'}
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 20, flexWrap: 'wrap', marginBottom: 12 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Phone size={14} /> {shopSettings?.phone || '+855 23 888 999'}
            </span>
            {shopSettings?.telegram && (
              <a
                href={
                  shopSettings.telegram.startsWith('http')
                    ? shopSettings.telegram
                    : `https://t.me/+855${shopSettings.telegram.replace(/\D/g, '').replace(/^0/, '')}`
                }
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  color: 'inherit',
                  textDecoration: 'none',
                }}
              >
                <Send size={14} color="#0284c7" />
                <span>Telegram 1: {shopSettings.telegram}</span>
              </a>
            )}
            {shopSettings?.telegram2 && (
              <a
                href={
                  shopSettings.telegram2.startsWith('http')
                    ? shopSettings.telegram2
                    : `https://t.me/+855${shopSettings.telegram2.replace(/\D/g, '').replace(/^0/, '')}`
                }
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  color: 'inherit',
                  textDecoration: 'none',
                }}
              >
                <Send size={14} color="#0284c7" />
                <span>Telegram 2: {shopSettings.telegram2}</span>
              </a>
            )}
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <MapPin size={14} /> {shopSettings?.address || 'Phnom Penh, Cambodia'}
            </span>
          </div>
          <p style={{ fontSize: 12, opacity: 0.7 }}>
            {t('poweredBy')}
          </p>
        </div>
      </footer>

      {/* Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        onOrderSuccess={handleOrderSuccess}
        shopSettings={shopSettings}
      />

      {/* CASH Order Success Modal (No tracking page - direct receipt) */}
      <CashOrderSuccessModal
        isOpen={isCashSuccessOpen}
        onClose={() => setIsCashSuccessOpen(false)}
        order={placedOrder}
        onOpenReceipt={() => {
          setIsCashSuccessOpen(false);
          setIsReceiptOpen(true);
        }}
      />

      {/* Official Receipt Modal */}
      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        order={placedOrder}
        items={placedItems}
        shopSettings={shopSettings}
      />

      {/* KHQR Payment Modal */}
      <KHQRModal
        isOpen={isKhqrOpen}
        onClose={() => setIsKhqrOpen(false)}
        order={placedOrder}
        initialKhqr={orderKhqr}
      />
    </div>
  );
}
