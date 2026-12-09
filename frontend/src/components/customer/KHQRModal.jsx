import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { CheckCircle2, RefreshCw, X, ShieldCheck } from 'lucide-react';
import api from '../../services/api';
import { formatPrice } from '../../utils/currency';

export default function KHQRModal({ isOpen, onClose, order, initialKhqr }) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [khqrData, setKhqrData] = useState(initialKhqr);
  const [isPaid, setIsPaid] = useState(false);
  const [timeLeft, setTimeLeft] = useState(15 * 60); // 15 mins
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    setKhqrData(initialKhqr);
    setTimeLeft(15 * 60);
    setIsPaid(false);
  }, [initialKhqr]);

  // Countdown timer
  useEffect(() => {
    if (!isOpen || isPaid) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, isPaid]);

  // Polling for Bakong payment verification every 3.5 seconds
  useEffect(() => {
    if (!isOpen || isPaid || !order?.order_number) return;

    const pollInterval = setInterval(async () => {
      try {
        setVerifying(true);
        const res = await api.post(`/payments/verify/${order.order_number}`);
        if (res.data.success && res.data.isPaid) {
          setIsPaid(true);
          clearInterval(pollInterval);
          setTimeout(() => {
            navigate(`/track/${order.order_number}`);
          }, 2000);
        }
      } catch (err) {
        console.error('Payment polling error:', err);
      } finally {
        setVerifying(false);
      }
    }, 3500);

    return () => clearInterval(pollInterval);
  }, [isOpen, isPaid, order, navigate]);

  if (!isOpen || !order) return null;

  const minutes = Math.floor(timeLeft / 60);
  const seconds = String(timeLeft % 60).padStart(2, '0');

  const handleRegenerate = async () => {
    try {
      const res = await api.post(`/payments/regenerate-khqr/${order.order_number}`);
      if (res.data.success) {
        setKhqrData(res.data.khqr);
        setTimeLeft(15 * 60);
      }
    } catch (err) {
      alert('Failed to regenerate KHQR: ' + (err.response?.data?.message || err.message));
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: 440, textAlign: 'center' }}>
        <button
          onClick={onClose}
          style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', cursor: 'pointer' }}
        >
          <X size={20} color="var(--text-muted)" />
        </button>

        {isPaid ? (
          <div style={{ padding: '30px 10px', animation: 'modalScale 0.3s ease' }}>
            <CheckCircle2 size={72} color="#10b981" style={{ margin: '0 auto 16px' }} />
            <h2 style={{ fontSize: 22, fontWeight: 800, color: '#047857', marginBottom: 8 }}>
              {t('paymentSuccessful')}
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
              Order <strong>{order.order_number}</strong> {t('orderConfirmedMessage')}
            </p>
            <p style={{ fontSize: 13, color: 'var(--text-light)', marginTop: 12 }}>
              {t('redirecting')}
            </p>
          </div>
        ) : (
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#dc2626', fontWeight: 800, fontSize: 20, marginBottom: 4 }}>
              <span>KHQR</span>
              <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 500 }}>{t('khqrTitle')}</span>
            </div>

            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {t('khqrSubtitle')}
            </p>

            {/* QR Code Container */}
            <div className="khqr-box">
              {khqrData?.qrImage ? (
                <img
                  src={khqrData.qrImage}
                  alt="Bakong KHQR"
                  className="khqr-image"
                />
              ) : (
                <div style={{ padding: 40 }}>{t('loadingQr')}</div>
              )}

              <div style={{ marginTop: 16 }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  {t('totalDue')}
                </div>
                <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--accent)', marginTop: 2 }}>
                  {formatPrice(order.total_amount, order.currency)}
                </div>
              </div>
            </div>

            {/* Status & Expiry Bar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--bg-subtle)', borderRadius: 8, fontSize: 13, marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <span className="pulse-ring" />
                <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                  {verifying ? t('checkingPayment') : t('waitingPayment')}
                </span>
              </div>
              <div style={{ color: timeLeft < 60 ? '#dc2626' : 'var(--text-muted)', fontWeight: 700 }}>
                {minutes}:{seconds}
              </div>
            </div>

            {timeLeft === 0 && (
              <button onClick={handleRegenerate} className="btn btn-outline btn-sm" style={{ width: '100%', marginBottom: 12 }}>
                <RefreshCw size={14} />
                <span>{t('qrExpired')}</span>
              </button>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => navigate(`/track/${order.order_number}`)}
                className="btn btn-outline"
                style={{ flex: 1, fontSize: 13 }}
              >
                {t('trackOrder')}
              </button>
              <button
                onClick={async () => {
                  setVerifying(true);
                  const res = await api.post(`/payments/verify/${order.order_number}`);
                  if (res.data.isPaid) {
                    setIsPaid(true);
                    setTimeout(() => navigate(`/track/${order.order_number}`), 1500);
                  } else {
                    alert('Payment not detected yet. If you completed payment in your banking app, please allow a few seconds.');
                  }
                  setVerifying(false);
                }}
                className="btn btn-primary"
                style={{ flex: 1, fontSize: 13 }}
              >
                <ShieldCheck size={16} />
                <span>{t('iHavePaid')}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
