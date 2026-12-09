import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { Clock, ChefHat, CheckCircle2, AlertCircle, Printer, QrCode, ArrowLeft } from 'lucide-react';
import api from '../../services/api';
import ReceiptModal from '../../components/customer/ReceiptModal';
import KHQRModal from '../../components/customer/KHQRModal';
import { formatPrice } from '../../utils/currency';

export default function OrderTrackingPage() {
  const { orderNumber } = useParams();
  const { t } = useLanguage();
  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [shopSettings, setShopSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isKhqrOpen, setIsKhqrOpen] = useState(false);
  const [khqrData, setKhqrData] = useState(null);

  const fetchOrderDetails = async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const res = await api.get(`/orders/track/${orderNumber}`);
      if (res.data.success) {
        setOrder(res.data.order);
        setItems(res.data.items);
        setShopSettings(res.data.shopSettings);

        if (res.data.payments && res.data.payments.length > 0) {
          const latestPayment = res.data.payments[0];
          if (latestPayment.khqr_md5) {
            setKhqrData({ md5: latestPayment.khqr_md5 });
          }
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Order not found');
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrderDetails(true);
    const interval = setInterval(() => {
      fetchOrderDetails(false);
    }, 4000);
    return () => clearInterval(interval);
  }, [orderNumber]);

  if (loading) {
    return (
      <div className="container" style={{ textAlign: 'center', padding: '80px 0' }}>
        <p>{t('loadingFood')}</p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="container" style={{ textAlign: 'center', padding: '80px 0' }}>
        <AlertCircle size={48} color="#ef4444" style={{ margin: '0 auto 16px' }} />
        <h2>{t('orderNotFound')}</h2>
        <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>{error || 'Unable to locate this order.'}</p>
        <Link to="/" className="btn btn-primary" style={{ marginTop: 20 }}>
          <ArrowLeft size={16} /> {t('backToMenu')}
        </Link>
      </div>
    );
  }

  const steps = [
    { key: 'pending', label: t('stepPlaced'), icon: Clock },
    { key: 'preparing', label: t('stepPreparing'), icon: ChefHat },
    { key: 'ready', label: t('stepReady'), icon: CheckCircle2 },
    { key: 'completed', label: t('stepCompleted'), icon: CheckCircle2 },
  ];

  const currentStepIndex = steps.findIndex((s) => s.key === order.order_status);

  return (
    <div className="container" style={{ maxWidth: 650, padding: '24px 16px 80px' }}>
      <Link to={`/?table=${order.table_number}`} className="no-print" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
        <ArrowLeft size={16} /> {t('backToMenu')}
      </Link>

      <div className="no-print" style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border)', padding: 24, boxShadow: 'var(--shadow-sm)' }}>
        {/* Order Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border)', paddingBottom: 16, marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              {t('liveTracker')}
            </div>
            <h1 style={{ fontSize: 22, fontWeight: 800, marginTop: 2 }}>{order.order_number}</h1>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              {t('table')} #{order.table_number} &bull; {order.customer_name} {order.customer_phone !== 'N/A' ? `(${order.customer_phone})` : ''}
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span className={`badge badge-${order.order_status}`} style={{ fontSize: 13, padding: '6px 12px' }}>
              {order.order_status}
            </span>
            <div style={{ marginTop: 6 }}>
              <span className={`badge badge-${order.payment_status}`}>
                {order.payment_status}
              </span>
            </div>
          </div>
        </div>

        {/* Step Progress Bar */}
        {order.order_status !== 'cancelled' ? (
          <div style={{ margin: '30px 0', display: 'flex', justifyContent: 'space-between', position: 'relative' }}>
            {/* Connecting line */}
            <div
              style={{
                position: 'absolute',
                top: 18,
                left: 20,
                right: 20,
                height: 4,
                background: 'var(--border)',
                zIndex: 1,
              }}
            >
              <div
                style={{
                  height: '100%',
                  background: 'var(--primary)',
                  width: `${(Math.max(0, currentStepIndex) / (steps.length - 1)) * 100}%`,
                  transition: 'width 0.4s ease',
                }}
              />
            </div>

            {steps.map((step, index) => {
              const isDone = index <= currentStepIndex;
              const isCurrent = index === currentStepIndex;
              const IconComponent = step.icon;

              return (
                <div key={step.key} style={{ zIndex: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, minWidth: 0, maxWidth: 80, padding: '0 2px' }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      background: isDone ? 'var(--primary)' : 'var(--bg-subtle)',
                      color: isDone ? '#fff' : 'var(--text-light)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: isCurrent ? '0 0 0 4px var(--primary-light)' : 'none',
                      transition: 'all 0.3s ease',
                    }}
                  >
                    <IconComponent size={18} />
                  </div>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: isCurrent ? 700 : 500,
                      color: isDone ? 'var(--text-main)' : 'var(--text-light)',
                      marginTop: 8,
                      textAlign: 'center',
                    }}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ padding: 16, background: '#fee2e2', color: '#dc2626', borderRadius: 8, textAlign: 'center', margin: '20px 0' }}>
            {t('stepCancelled')}
          </div>
        )}

        {/* Unpaid Alert Banner */}
        {order.payment_status === 'unpaid' && order.payment_method === 'bakong_khqr' && order.order_status !== 'cancelled' && (
          <div
            style={{
              background: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid var(--primary)',
              borderRadius: 8,
              padding: 16,
              marginBottom: 20,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontWeight: 700, color: 'var(--primary-dark)', fontSize: 14 }}>{t('paymentPending')}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {t('scanToPayNotice')}
              </div>
            </div>
            <button
              onClick={async () => {
                if (!khqrData?.qrImage) {
                  const res = await api.post(`/payments/regenerate-khqr/${order.order_number}`);
                  if (res.data.success) {
                    setKhqrData(res.data.khqr);
                  }
                }
                setIsKhqrOpen(true);
              }}
              className="btn btn-primary btn-sm"
            >
              <QrCode size={16} /> {t('payKhqrNow')}
            </button>
          </div>
        )}

        {/* Items List */}
        <div style={{ marginTop: 24 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>{t('itemsInOrder')}</h3>
          <div style={{ borderTop: '1px solid var(--border)' }}>
            {items.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '12px 0',
                  borderBottom: '1px solid var(--border)',
                  fontSize: 14,
                }}
              >
                <div>
                  <span style={{ fontWeight: 600 }}>{item.product_name}</span>
                  {item.packaging_name && (
                    <span style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 700, marginLeft: 6 }}>
                      ({item.packaging_name})
                    </span>
                  )}
                  <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>x{item.quantity}</span>
                  {parseInt(item.quantity, 10) > 1 && (
                    <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 6 }}>
                      ({formatPrice(item.unit_price || item.price, order.currency)} ea)
                    </span>
                  )}
                </div>
                <div style={{ fontWeight: 700 }}>{formatPrice(item.subtotal, order.currency)}</div>
              </div>
            ))}
          </div>

          <div style={{ padding: '16px 0', textAlign: 'right' }}>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {t('subtotal')}: {formatPrice(order.subtotal, order.currency)}
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent)', marginTop: 4 }}>
              {t('totalAmount')}: {formatPrice(order.total_amount, order.currency)}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: 12, marginTop: 20, borderTop: '1px solid var(--border)', paddingTop: 20 }}>
          <button onClick={() => setIsReceiptOpen(true)} className="btn btn-outline" style={{ flex: 1 }}>
            <Printer size={16} /> {t('printReceipt')}
          </button>
          <Link to={`/?table=${order.table_number}`} className="btn btn-primary" style={{ flex: 1 }}>
            {t('orderMoreFood')}
          </Link>
        </div>
      </div>

      {/* Modals */}
      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        order={order}
        items={items}
        shopSettings={shopSettings}
      />

      <KHQRModal
        isOpen={isKhqrOpen}
        onClose={() => setIsKhqrOpen(false)}
        order={order}
        initialKhqr={khqrData}
      />
    </div>
  );
}
