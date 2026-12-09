import React, { useState, useEffect } from 'react';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../context/LanguageContext';
import { X, Trash2, Plus, Minus, ShoppingBag, QrCode, Banknote, ArrowRight, Package } from 'lucide-react';
import api from '../../services/api';
import { getProductName, getPackagingName } from '../../i18n/translations';
import { getImageUrl } from '../../utils/imageUrl';
import { formatPrice } from '../../utils/currency';

export default function CartDrawer({ isOpen, onClose, onOrderSuccess, shopSettings }) {
  const {
    items,
    tableNumber,
    isOnlineTable,
    customerInfo,
    setCustomerInfo,
    updateQuantity,
    removeFromCart,
    clearCart,
    cartSubtotal,
    changeItemPackaging,
  } = useCart();

  const { t, language } = useLanguage();

  // Settings-driven toggles
  const cashEnabled = shopSettings ? shopSettings.cash_enabled !== 0 : true;
  const khqrEnabled = shopSettings ? shopSettings.khqr_enabled !== 0 : true;
  const defaultMethod = shopSettings?.default_payment_method || 'cash';

  const customerNameEnabled = shopSettings ? shopSettings.customer_name_enabled !== 0 : true;
  const customerPhoneEnabled = shopSettings ? shopSettings.customer_phone_enabled !== 0 : true;
  const customerEmailEnabled = shopSettings ? shopSettings.customer_email_enabled !== 0 : true;

  const [paymentMethod, setPaymentMethod] = useState(defaultMethod);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Align paymentMethod with available settings
  useEffect(() => {
    if (shopSettings) {
      if (defaultMethod === 'cash' && cashEnabled) {
        setPaymentMethod('cash');
      } else if (defaultMethod === 'bakong_khqr' && khqrEnabled) {
        setPaymentMethod('bakong_khqr');
      } else if (cashEnabled) {
        setPaymentMethod('cash');
      } else if (khqrEnabled) {
        setPaymentMethod('bakong_khqr');
      }
    }
  }, [shopSettings, defaultMethod, cashEnabled, khqrEnabled]);

  if (!isOpen) return null;

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setCustomerInfo((prev) => ({ ...prev, [name]: value }));
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (items.length === 0) {
      setErrorMessage(t('cartEmpty'));
      return;
    }

    // Only Table Number is mandatory
    if (!tableNumber || !tableNumber.trim()) {
      setErrorMessage(t('fillTableRequired'));
      return;
    }

    // If Online Order, Phone Number is required
    if (isOnlineTable && (!customerInfo.phone || !customerInfo.phone.trim())) {
      setErrorMessage(
        language === 'km'
          ? 'សូមបញ្ចូលលេខទូរស័ព្ទរបស់អ្នកសម្រាប់ការកម្ម៉ង់អនឡាញ'
          : 'Please enter your phone number so we can contact you regarding your online order.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const defaultName = isOnlineTable ? 'Online Customer' : `Table ${tableNumber.trim()} Guest`;
      const payload = {
        customerName: customerNameEnabled && customerInfo.name?.trim() ? customerInfo.name.trim() : defaultName,
        customerPhone: customerInfo.phone?.trim() ? customerInfo.phone.trim() : 'N/A',
        customerEmail: customerEmailEnabled && customerInfo.email?.trim() ? customerInfo.email.trim() : null,
        deliveryAddress: isOnlineTable && customerInfo.deliveryAddress?.trim() ? customerInfo.deliveryAddress.trim() : null,
        tableNumber: tableNumber.trim(),
        paymentMethod: paymentMethod,
        customerNotes: customerInfo.notes?.trim() || null,
        items: items.map((i) => ({
          productId: i.id || i.productId,
          quantity: i.quantity,
          packagingId: i.packagingId || i.packaging_id || null,
        })),
      };

      const res = await api.post('/orders', payload);
      if (res.data.success) {
        const orderData = res.data.order;
        const khqrData = res.data.khqr;
        const itemsData = res.data.items || items;
        const isCash = res.data.isCashOrder || paymentMethod === 'cash';

        clearCart();
        onClose();

        if (onOrderSuccess) {
          onOrderSuccess(orderData, khqrData, itemsData, isCash);
        }
      }
    } catch (err) {
      setErrorMessage(err.response?.data?.message || err.message || 'Failed to place order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShoppingBag size={22} color="var(--primary)" />
            <h3 style={{ fontSize: 18, fontWeight: 700 }}>{t('orderCartTitle')}</h3>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={22} color="var(--text-muted)" />
          </button>
        </div>

        {/* Body */}
        <div className="drawer-body">
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
              <ShoppingBag size={48} style={{ opacity: 0.3, marginBottom: 12 }} />
              <p style={{ fontWeight: 600 }}>{t('cartEmpty')}</p>
              <p style={{ fontSize: 13, marginTop: 4 }}>{t('cartEmptySubtitle')}</p>
            </div>
          ) : (
            <div>
              {/* Item List */}
              <div style={{ marginBottom: 20 }}>
                {items.map((item) => {
                  const itemKey = item.cartItemId || item.id;
                  const itemPrice = parseFloat(item.price || 0);

                  return (
                    <div key={itemKey} className="cart-item-card" style={{ alignItems: 'flex-start' }}>
                      <img
                        src={
                          item.image_url
                            ? getImageUrl(item.image_url)
                            : '/no-image.svg'
                        }
                        alt={item.name}
                        className="cart-item-img"
                        style={{ width: 68, height: 68, objectFit: 'cover', borderRadius: 8 }}
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = '/no-image.svg';
                        }}
                      />
                      <div style={{ flexGrow: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <div>
                            <h4 style={{ fontSize: 14, fontWeight: 600, margin: 0 }}>{getProductName(item, language)}</h4>
                            {item.packagingName && (
                              <div
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  fontSize: 11,
                                  fontWeight: 700,
                                  color: 'var(--accent)',
                                  background: 'rgba(234, 88, 12, 0.08)',
                                  padding: '2px 6px',
                                  borderRadius: 4,
                                  marginTop: 3,
                                }}
                              >
                                <Package size={11} /> {getPackagingName(item.packagingName, language)}
                              </div>
                            )}
                          </div>

                          <button
                            onClick={() => removeFromCart(itemKey)}
                            style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 4 }}
                            title="Remove item"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        {/* Packaging switcher dropdown if product has multiple packagings */}
                        {item.hasPackaging && item.packagings && item.packagings.length > 1 && (
                          <div style={{ marginTop: 6 }}>
                            <select
                              value={item.packagingId || ''}
                              onChange={(e) => {
                                const newPkgId = parseInt(e.target.value, 10);
                                const selectedPkg = item.packagings.find((p) => p.id === newPkgId);
                                if (selectedPkg && changeItemPackaging) {
                                  changeItemPackaging(itemKey, selectedPkg);
                                }
                              }}
                              style={{
                                width: '100%',
                                fontSize: 11,
                                padding: '4px 6px',
                                borderRadius: 4,
                                border: '1px solid var(--border)',
                                background: 'var(--bg-card)',
                                color: 'var(--text-main)',
                              }}
                            >
                              {item.packagings.map((pkg) => (
                                <option key={pkg.id} value={pkg.id}>
                                  {getPackagingName(pkg.packaging_name, language)} ({formatPrice(pkg.price)})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                          <div style={{ fontSize: 14, color: 'var(--accent)', fontWeight: 700 }}>
                            {formatPrice(itemPrice * item.quantity)}
                            {item.quantity > 1 && (
                              <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 400, marginLeft: 4 }}>
                                ({formatPrice(itemPrice)} ea)
                              </span>
                            )}
                          </div>

                          <div className="cart-qty-ctrl" style={{ width: 'fit-content' }}>
                            <button className="cart-qty-btn" onClick={() => updateQuantity(itemKey, -1)}>
                              <Minus size={13} />
                            </button>
                            <span style={{ padding: '2px 8px', fontSize: 13, fontWeight: 700 }}>{item.quantity}</span>
                            <button className="cart-qty-btn" onClick={() => updateQuantity(itemKey, 1)}>
                              <Plus size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Customer Details Form */}
              <div style={{ background: 'var(--bg-subtle)', padding: 16, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 12, color: 'var(--text-main)' }}>
                  {t('deliveryInfo')}
                </h4>

                {errorMessage && (
                  <div style={{ background: '#fee2e2', color: '#dc2626', padding: 10, borderRadius: 6, fontSize: 13, marginBottom: 12 }}>
                    {errorMessage}
                  </div>
                )}

                {/* Table / Order Type: Adapted based on whether table is Dine-In or Online */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: isOnlineTable ? 'rgba(245, 158, 11, 0.08)' : 'var(--bg-card)',
                    border: `1.5px solid ${isOnlineTable ? 'var(--primary)' : 'var(--border)'}`,
                    borderRadius: 'var(--radius-md)',
                    padding: '12px 14px',
                    marginBottom: 16,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      style={{
                        background: 'var(--primary)',
                        color: '#ffffff',
                        width: 34,
                        height: 34,
                        borderRadius: 8,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: isOnlineTable ? 17 : 15,
                        fontWeight: 900,
                        fontFamily: 'monospace',
                        boxShadow: '0 2px 6px rgba(245, 158, 11, 0.3)',
                      }}
                    >
                      {isOnlineTable ? '🛵' : `#${tableNumber || '1'}`}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-main)' }}>
                        {isOnlineTable
                          ? (language === 'km' ? 'ការកម្ម៉ង់តាមអនឡាញ / ដឹកជញ្ជូន' : 'Online / Delivery Order')
                          : `${t('table')} #${tableNumber || '1'}`}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {isOnlineTable
                          ? (language === 'km' ? `តុ ${tableNumber} (កម្ម៉ង់តាមអនឡាញ — សូមបញ្ចូលលេខទូរស័ព្ទ)` : `Table #${tableNumber} (Online order — please enter your phone number)`)
                          : (t('tableOrderNotice')
                              ? t('tableOrderNotice').replace('{table}', tableNumber || '1')
                              : `Orders will be served to Table #${tableNumber || '1'}`)}
                      </div>
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      color: isOnlineTable ? '#b45309' : '#059669',
                      background: isOnlineTable ? '#fef3c7' : 'rgba(5, 150, 105, 0.1)',
                      border: `1px solid ${isOnlineTable ? '#f59e0b' : 'rgba(5, 150, 105, 0.25)'}`,
                      padding: '3px 10px',
                      borderRadius: 12,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {isOnlineTable ? '🛵 Online' : '✓ QR Table'}
                  </span>
                </div>

                {/* Your Name: Conditionally rendered via Settings or Online defaults */}
                {customerNameEnabled && (
                  <div className="form-group">
                    <label className="form-label">
                      {isOnlineTable
                        ? (language === 'km' ? 'ឈ្មោះអតិថិជន (ជម្រើស)' : 'Customer Name (Optional)')
                        : t('yourNameOptional')}
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={customerInfo.name || ''}
                      onChange={handleInputChange}
                      placeholder={isOnlineTable ? (language === 'km' ? 'ឧទាហរណ៍៖ សុខា' : 'e.g. John Doe') : t('yourNamePlaceholder')}
                      className="form-input"
                    />
                  </div>
                )}

                {/* Phone Number: Mandatory for Online Orders, optional/configurable for dine-in */}
                {(isOnlineTable || customerPhoneEnabled) && (
                  <div className="form-group">
                    <label className="form-label" style={{ fontWeight: isOnlineTable ? 700 : 500 }}>
                      {language === 'km' ? 'លេខទូរស័ព្ទ' : (t('phone') || 'Phone Number')}{' '}
                      {isOnlineTable ? (
                        <span style={{ color: '#dc2626', fontWeight: 800 }}>
                          * ({language === 'km' ? 'តម្រូវឱ្យបំពេញសម្រាប់ការកម្ម៉ង់អនឡាញ' : 'Required for Online Order'})
                        </span>
                      ) : (
                        `(${t('optional') || 'Optional'})`
                      )}
                    </label>
                    <input
                      type="tel"
                      required={isOnlineTable}
                      name="phone"
                      value={customerInfo.phone || ''}
                      onChange={handleInputChange}
                      placeholder={language === 'km' ? 'សូមបញ្ចូលលេខទូរស័ព្ទ...' : (t('phonePlaceholder') || 'Enter phone number...')}
                      className="form-input"
                      style={isOnlineTable && (!customerInfo.phone || !customerInfo.phone.trim()) ? { borderColor: 'var(--primary)', background: 'rgba(245, 158, 11, 0.04)' } : {}}
                    />
                  </div>
                )}

                {/* Delivery Address / Location Notes: Available for Online Orders */}
                {isOnlineTable && (
                  <div className="form-group">
                    <label className="form-label">
                      {language === 'km' ? 'ទីតាំង / អាសយដ្ឋានដឹកជញ្ជូន (ជម្រើស)' : 'Delivery Address / Location Notes (Optional)'}
                    </label>
                    <textarea
                      name="deliveryAddress"
                      value={customerInfo.deliveryAddress || ''}
                      onChange={handleInputChange}
                      rows={2}
                      placeholder={language === 'km' ? 'ផ្ទះលេខ, ផ្លូវ ឬចំណាំទីតាំងដឹកជញ្ជូន...' : 'e.g. Street, house #, building or delivery instructions...'}
                      className="form-input"
                    />
                  </div>
                )}

                {/* Email: Conditionally rendered via Settings */}
                {customerEmailEnabled && (
                  <div className="form-group">
                    <label className="form-label">{t('emailOptional')}</label>
                    <input
                      type="email"
                      name="email"
                      value={customerInfo.email || ''}
                      onChange={handleInputChange}
                      placeholder={t('emailPlaceholder')}
                      className="form-input"
                    />
                  </div>
                )}

                {/* Kitchen Notes */}
                <div className="form-group">
                  <label className="form-label">{t('notes')}</label>
                  <textarea
                    name="notes"
                    value={customerInfo.notes || ''}
                    onChange={handleInputChange}
                    rows="2"
                    placeholder={t('notesPlaceholder')}
                    className="form-textarea"
                  />
                </div>

                {/* Payment Method Selector (Dynamically rendered based on enabled settings) */}
                <div style={{ marginTop: 14 }}>
                  <label className="form-label">{t('paymentMethod')}</label>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: cashEnabled && khqrEnabled ? '1fr 1fr' : '1fr',
                      gap: 10,
                    }}
                  >
                    {/* CASH Option */}
                    {cashEnabled && (
                      <div
                        onClick={() => setPaymentMethod('cash')}
                        style={{
                          border: `2px solid ${paymentMethod === 'cash' ? 'var(--primary)' : 'var(--border)'}`,
                          background: paymentMethod === 'cash' ? 'var(--primary-light)' : 'var(--bg-card)',
                          padding: 12,
                          borderRadius: 8,
                          cursor: 'pointer',
                          textAlign: 'center',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <Banknote size={20} color="var(--primary-dark)" style={{ margin: '0 auto 4px' }} />
                        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-main)' }}>{t('cashAtCounter')}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t('payWithCash')}</div>
                      </div>
                    )}

                    {/* KHQR Option */}
                    {khqrEnabled && (
                      <div
                        onClick={() => setPaymentMethod('bakong_khqr')}
                        style={{
                          border: `2px solid ${paymentMethod === 'bakong_khqr' ? 'var(--primary)' : 'var(--border)'}`,
                          background: paymentMethod === 'bakong_khqr' ? 'var(--primary-light)' : 'var(--bg-card)',
                          padding: 12,
                          borderRadius: 8,
                          cursor: 'pointer',
                          textAlign: 'center',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <QrCode size={20} color="var(--primary-dark)" style={{ margin: '0 auto 4px' }} />
                        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-main)' }}>{t('bakongKhqr')}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t('scanAndPay')}</div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="drawer-footer">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
              <span style={{ fontSize: 15, color: 'var(--text-muted)' }}>{t('totalAmount')}:</span>
              <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent)' }}>
                {formatPrice(cartSubtotal)}
              </span>
            </div>

            <button
              onClick={handlePlaceOrder}
              disabled={submitting}
              className="btn btn-primary"
              style={{ width: '100%', padding: '14px', fontSize: 16 }}
            >
              {submitting ? (
                t('processingOrder')
              ) : (
                <>
                  <span>{t('placeOrder')}</span>
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
