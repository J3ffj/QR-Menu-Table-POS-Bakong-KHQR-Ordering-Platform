import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import {
  Banknote,
  ShoppingBag,
  Clock,
  CheckCircle2,
  XCircle,
  TrendingUp,
  ArrowRight,
  ChefHat,
} from 'lucide-react';
import api from '../../services/api';
import { formatPrice } from '../../utils/currency';

export default function AdminDashboardPage() {
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    try {
      const res = await api.get('/reports/dashboard');
      if (res.data.success) {
        setData(res.data);
      }
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 10000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return <div style={{ padding: 40, textAlign: 'center' }}>Loading live dashboard analytics...</div>;
  }

  const stats = data?.stats || {};
  const recentOrders = data?.recentOrders || [];
  const weeklySales = data?.charts?.weeklySales || [];

  return (
    <div>
      {/* Top Title Banner */}
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800 }}>{t('dashboardOverview')}</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Real-time shop sales & kitchen metrics</p>
        </div>
        <Link to="/admin/orders" className="btn btn-primary btn-sm">
          <span>{t('manageOrders')}</span>
          <ArrowRight size={14} />
        </Link>
      </div>

      {/* KPI Stats Grid */}
      <div className="stats-grid">
        {/* Sales Today */}
        <div className="stat-card">
          <div>
            <div className="stat-title">{t('salesToday')}</div>
            <div className="stat-value" style={{ color: '#047857' }}>
              {formatPrice(stats.salesToday)}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              {t('netProfit')}: {formatPrice(stats.netProfitToday)}
            </div>
          </div>
          <div className="stat-icon" style={{ background: '#d1fae5', color: '#047857' }}>
            <Banknote size={24} />
          </div>
        </div>

        {/* Total Orders Today */}
        <div className="stat-card">
          <div>
            <div className="stat-title">{t('ordersToday')}</div>
            <div className="stat-value">{stats.totalOrdersToday || 0}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              {stats.completedOrders || 0} {t('completed')}
            </div>
          </div>
          <div className="stat-icon" style={{ background: '#eff6ff', color: '#1d4ed8' }}>
            <ShoppingBag size={24} />
          </div>
        </div>

        {/* Pending Orders */}
        <div className="stat-card">
          <div>
            <div className="stat-title">{t('pendingOrders')}</div>
            <div className="stat-value" style={{ color: '#b45309' }}>
              {stats.pendingOrders || 0}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{t('needsConfirmation')}</div>
          </div>
          <div className="stat-icon" style={{ background: '#fef3c7', color: '#b45309' }}>
            <Clock size={24} />
          </div>
        </div>

        {/* In Kitchen / Preparing */}
        <div className="stat-card">
          <div>
            <div className="stat-title">{t('preparingInKitchen')}</div>
            <div className="stat-value" style={{ color: '#0284c7' }}>
              {stats.preparingOrders || 0}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{t('currentlyCooking')}</div>
          </div>
          <div className="stat-icon" style={{ background: '#e0f2fe', color: '#0284c7' }}>
            <ChefHat size={24} />
          </div>
        </div>

        {/* Ready to Serve */}
        <div className="stat-card">
          <div>
            <div className="stat-title">{t('readyForPickup')}</div>
            <div className="stat-value" style={{ color: '#7e22ce' }}>
              {stats.readyOrders || 0}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{t('serveToTable')}</div>
          </div>
          <div className="stat-icon" style={{ background: '#f3e8ff', color: '#7e22ce' }}>
            <CheckCircle2 size={24} />
          </div>
        </div>

        {/* Cancelled */}
        <div className="stat-card">
          <div>
            <div className="stat-title">{t('cancelledOrders')}</div>
            <div className="stat-value" style={{ color: '#dc2626' }}>
              {stats.cancelledOrders || 0}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>Today's cancellations</div>
          </div>
          <div className="stat-icon" style={{ background: '#fee2e2', color: '#dc2626' }}>
            <XCircle size={24} />
          </div>
        </div>
      </div>

      {/* Weekly Revenue Visual Summary */}
      <div className="table-card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <TrendingUp size={18} color="var(--primary)" />
            <span>{t('last7DaysTrend')}</span>
          </h3>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Auto-updated daily</span>
        </div>

        {weeklySales.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No sales records found in the last 7 days.</p>
        ) : (
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, height: 160, paddingTop: 20 }}>
            {weeklySales.map((item, idx) => {
              const maxRev = Math.max(...weeklySales.map((w) => parseFloat(w.revenue || 0)), 50);
              const heightPct = Math.max(15, (parseFloat(item.revenue || 0) / maxRev) * 100);

              return (
                <div key={idx} style={{ flex: 1, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', marginBottom: 4 }}>
                    {formatPrice(item.revenue)}
                  </div>
                  <div
                    style={{
                      width: '100%',
                      maxWidth: 44,
                      height: `${heightPct}%`,
                      background: 'var(--primary)',
                      borderRadius: '6px 6px 0 0',
                      transition: 'height 0.3s ease',
                    }}
                  />
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                    {String(item.sale_date).slice(5)}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                    {item.order_count} {t('ordersToday')}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Orders Table */}
      <div className="table-card">
        <div className="table-header-bar">
          <h3 style={{ fontSize: 16, fontWeight: 700 }}>{t('recentCustomerOrders')}</h3>
          <Link to="/admin/orders" style={{ fontSize: 13, color: 'var(--primary-dark)', fontWeight: 600 }}>
            {t('manageOrders')} &rarr;
          </Link>
        </div>

        <div className="table-responsive" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Order #</th>
                <th>{t('table')}</th>
                <th>Customer</th>
                <th>Amount</th>
                <th>{t('paymentMethod')}</th>
                <th>{t('status')}</th>
                <th>{t('time')}</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>
                    No recent orders yet.
                  </td>
                </tr>
              ) : (
                recentOrders.map((ord) => (
                  <tr key={ord.id}>
                    <td>
                      <span style={{ fontWeight: 700, fontFamily: 'monospace' }}>{ord.order_number}</span>
                    </td>
                    <td>
                      <span className="badge" style={{ background: 'var(--bg-subtle)', color: 'var(--text-main)' }}>
                        {t('table')} #{ord.table_number}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{ord.customer_name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{ord.customer_phone !== 'N/A' ? ord.customer_phone : ''}</div>
                    </td>
                    <td>
                      <span style={{ fontWeight: 800, color: 'var(--accent)' }}>
                        {formatPrice(ord.total_amount, ord.currency)}
                      </span>
                    </td>
                    <td>
                      <span className={`badge badge-${ord.payment_status}`}>
                        {ord.payment_status}
                      </span>
                    </td>
                    <td>
                      <span className={`badge badge-${ord.order_status}`}>
                        {ord.order_status}
                      </span>
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {new Date(ord.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
