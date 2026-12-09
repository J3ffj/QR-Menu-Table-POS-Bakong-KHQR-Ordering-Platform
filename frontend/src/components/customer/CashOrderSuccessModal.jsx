import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { CheckCircle2, Banknote, Printer, ShoppingBag, X } from 'lucide-react';
import { formatPrice } from '../../utils/currency';

export default function CashOrderSuccessModal({ isOpen, onClose, order, onOpenReceipt }) {
  const { t } = useLanguage();

  if (!isOpen || !order) return null;

  return (
    <div className="modal-backdrop no-print">
      <div className="modal-card" style={{ maxWidth: 460, textAlign: 'center', padding: '32px 24px' }}>
        {/* Success Icon */}
        <div
          style={{
            width: 76,
            height: 76,
            borderRadius: '50%',
            background: 'rgba(16, 185, 129, 0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 18px',
          }}
        >
          <CheckCircle2 size={46} color="#10b981" />
        </div>

        {/* Title */}
        <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-main)', marginBottom: 8 }}>
          {t('orderPlacedSuccess')}
        </h2>

        <p style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 20 }}>
          {t('cashOrderNotice')}
        </p>

        {/* Order Details Card */}
        <div
          style={{
            background: 'var(--bg-subtle)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border)',
            padding: '16px 20px',
            marginBottom: 24,
            textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 13 }}>
            <span style={{ color: 'var(--text-muted)' }}>{t('orderNumber')}:</span>
            <span style={{ fontWeight: 800, color: 'var(--text-main)', fontFamily: 'monospace' }}>
              {order.order_number}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 13 }}>
            <span style={{ color: 'var(--text-muted)' }}>{t('table')}:</span>
            <span style={{ fontWeight: 800, color: 'var(--accent)' }}>
              #{order.table_number}
            </span>
          </div>

          {order.customer_name && order.customer_name !== `Table ${order.table_number} Guest` && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 13 }}>
              <span style={{ color: 'var(--text-muted)' }}>{t('customer')}:</span>
              <span style={{ fontWeight: 600 }}>{order.customer_name}</span>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 13 }}>
            <span style={{ color: 'var(--text-muted)' }}>{t('paymentMethod')}:</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, color: '#059669' }}>
              <Banknote size={14} /> {t('cashAtCounter')}
            </span>
          </div>

          <div style={{ borderTop: '1px dashed var(--border)', paddingTop: 10, marginTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>{t('totalAmount')}:</span>
            <span style={{ fontSize: 18, fontWeight: 900, color: 'var(--accent)' }}>
              {formatPrice(order.total_amount || 0, order.currency)}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            onClick={onOpenReceipt}
            className="btn btn-primary"
            style={{ width: '100%', padding: '12px', fontSize: 15 }}
          >
            <Printer size={18} />
            <span>{t('viewPrintReceipt')}</span>
          </button>

          <button
            onClick={onClose}
            className="btn btn-outline"
            style={{ width: '100%', padding: '12px', fontSize: 14 }}
          >
            <ShoppingBag size={16} />
            <span>{t('orderMoreFood')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
