import React, { useEffect, useState } from 'react';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../context/LanguageContext';
import { Hash, Check, RefreshCw } from 'lucide-react';
import api from '../../services/api';

export default function TableNumberSelector({ compact = false }) {
  const { tableNumber, setTableNumber } = useCart();
  const { t } = useLanguage();
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchActiveTables = async () => {
    try {
      const res = await api.get('/tables?status=active');
      if (res.data.success) {
        setTables(res.data.tables || []);

        // If currently selected table is no longer in active tables, clear it
        if (tableNumber) {
          const isStillActive = (res.data.tables || []).some(
            (t) => String(t.table_number) === String(tableNumber)
          );
          if (!isStillActive && res.data.tables?.length > 0) {
            // Default to empty or first table if previous was deleted/disabled
            setTableNumber('');
          }
        }
      }
    } catch (err) {
      console.error('Failed to load active table numbers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActiveTables();
  }, []);

  if (loading && tables.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '16px 0', color: 'var(--text-muted)' }}>
        <RefreshCw size={18} style={{ animation: 'spin 1.5s linear infinite', margin: '0 auto 6px' }} />
        <span style={{ fontSize: 12 }}>Loading available numbers...</span>
      </div>
    );
  }

  if (tables.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '16px 0', color: 'var(--text-muted)', fontSize: 13 }}>
        {t('noActiveTables')}
      </div>
    );
  }

  return (
    <div
      style={{
        background: compact ? 'transparent' : 'var(--bg-card)',
        borderRadius: compact ? 0 : 'var(--radius-lg)',
        border: compact ? 'none' : '1px solid var(--border)',
        padding: compact ? '8px 0' : '20px 16px',
        margin: compact ? 0 : '16px auto 20px',
        maxWidth: compact ? '100%' : 680,
        boxShadow: compact ? 'none' : 'var(--shadow-sm)',
        textAlign: 'center',
      }}
    >
      {/* Header: SELECT YOUR NUMBER */}
      <div style={{ marginBottom: 14 }}>
        <h3
          style={{
            fontSize: compact ? 13 : 15,
            fontWeight: 900,
            letterSpacing: 1.2,
            textTransform: 'uppercase',
            color: 'var(--text-main)',
            margin: 0,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Hash size={compact ? 15 : 18} color="var(--primary)" />
          <span>{t('selectYourNumber')}</span>
        </h3>
        {!compact && (
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            Tap your dining number below to connect your order to your table
          </p>
        )}
      </div>

      {/* Grid of Clickable Number Buttons: NUMBERS ONLY */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(54px, 1fr))',
          gap: 10,
          justifyContent: 'center',
          maxWidth: 520,
          margin: '0 auto',
        }}
      >
        {tables.map((tbl) => {
          const isSelected = String(tableNumber) === String(tbl.table_number);
          const num = tbl.table_number;

          return (
            <button
              key={tbl.id}
              type="button"
              onClick={() => setTableNumber(String(num))}
              aria-label={`Select number ${num}`}
              style={{
                height: compact ? 44 : 52,
                borderRadius: 'var(--radius-md)',
                border: isSelected ? '2.5px solid var(--primary)' : '1.5px solid var(--border)',
                background: isSelected ? 'var(--primary)' : 'var(--bg-subtle)',
                color: isSelected ? '#ffffff' : 'var(--text-main)',
                fontSize: compact ? 16 : 18,
                fontWeight: 900,
                fontFamily: 'monospace',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: isSelected ? '0 4px 12px rgba(245, 158, 11, 0.4)' : 'none',
                transform: isSelected ? 'scale(1.06)' : 'scale(1)',
                transition: 'all 0.15s ease',
              }}
            >
              {num}
            </button>
          );
        })}
      </div>

      {/* Selected Indicator Pill */}
      {tableNumber && (
        <div style={{ marginTop: 14 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(245, 158, 11, 0.12)',
              color: 'var(--primary-dark)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              borderRadius: 'var(--radius-full)',
              padding: '4px 14px',
              fontSize: 12,
              fontWeight: 800,
            }}
          >
            <Check size={14} />
            <span>{t('selectedNumber')}:</span>
            <span style={{ fontSize: 14, fontFamily: 'monospace' }}>#{tableNumber}</span>
          </span>
        </div>
      )}
    </div>
  );
}
