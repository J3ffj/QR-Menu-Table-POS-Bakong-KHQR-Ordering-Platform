import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  Send,
  Calendar,
  TrendingUp,
  Package,
  CheckCircle2,
  RefreshCw,
  Eye,
  Printer,
  X,
  CreditCard,
  Banknote,
  Clock,
} from 'lucide-react';
import api from '../../services/api';
import { formatPrice } from '../../utils/currency';

export default function AdminReportsPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  // Daily Orders modal state
  const [isOrdersModalOpen, setIsOrdersModalOpen] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [dailyReportData, setDailyReportData] = useState(null);

  const fetchReports = async () => {
    try {
      const res = await api.get('/reports/daily');
      if (res.data.success) {
        setReports(res.data.reports);
      }
    } catch (err) {
      console.error('Failed to load reports:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleGenerateNow = async () => {
    setGenerating(true);
    setSuccessMsg('');
    try {
      const today = new Date().toISOString().split('T')[0];
      const res = await api.post('/reports/generate', { date: today });
      if (res.data.success) {
        setSuccessMsg(res.data.message || 'Report generated & sent to Telegram and Email!');
        fetchReports();
        setTimeout(() => setSuccessMsg(''), 4000);
      }
    } catch (err) {
      alert('Error triggering report: ' + (err.response?.data?.message || err.message));
    } finally {
      setGenerating(false);
    }
  };

  const formatDateOnly = (dateVal) => {
    if (!dateVal) return '';
    if (typeof dateVal === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateVal.trim())) {
      return dateVal.trim();
    }
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return String(dateVal).split('T')[0];
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const handleViewDayOrders = async (dateStr) => {
    const cleanDate = formatDateOnly(dateStr);
    setLoadingOrders(true);
    setIsOrdersModalOpen(true);
    setDailyReportData(null);
    try {
      const res = await api.get(`/reports/daily/${cleanDate}/orders`);
      if (res.data.success) {
        setDailyReportData(res.data);
      }
    } catch (err) {
      alert('Failed to load daily orders: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoadingOrders(false);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800 }}>Daily Sales Reports</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Automated daily revenue, item volume, expenses, and net profit analytics
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            onClick={() => handleViewDayOrders(new Date().toISOString().split('T')[0])}
            className="btn btn-outline"
          >
            <Eye size={16} />
            <span>View Today's Orders</span>
          </button>
          <button
            onClick={handleGenerateNow}
            disabled={generating}
            className="btn btn-primary"
          >
            <Send size={16} />
            <span>{generating ? 'Broadcasting...' : 'Generate & Broadcast Today\'s Report'}</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div style={{ background: '#d1fae5', color: '#065f46', padding: 12, borderRadius: 8, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
          <CheckCircle2 size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Reports Table */}
      <div className="table-card">
        <div className="table-header-bar">
          <h3 style={{ fontSize: 16, fontWeight: 700 }}>Materialized Daily Summaries</h3>
          <button onClick={fetchReports} className="btn btn-outline btn-sm">
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        <div className="table-responsive" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Orders (Done / Cancelled)</th>
                <th>Items Sold</th>
                <th>Total Revenue</th>
                <th>Expenses</th>
                <th>Net Profit</th>
                <th>Top Seller</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: 30 }}>
                    Loading reports...
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>
                    No reports generated yet. Click "Generate & Broadcast Today's Report" above.
                  </td>
                </tr>
              ) : (
                reports.map((r) => {
                  let topProducts = [];
                  try {
                    topProducts = typeof r.top_selling_products === 'string'
                      ? JSON.parse(r.top_selling_products)
                      : r.top_selling_products || [];
                  } catch {
                    topProducts = [];
                  }

                  const topName = topProducts.length > 0 ? topProducts[0].product_name : 'None';
                  const topQty = topProducts.length > 0 ? topProducts[0].total_quantity : 0;

                  return (
                    <tr key={r.id}>
                      <td>
                        <span style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <Calendar size={14} color="var(--primary)" />
                          {formatDateOnly(r.report_date)}
                        </span>
                      </td>
                      <td>
                        <div><strong>{r.total_orders}</strong> total</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          <span style={{ color: '#059669' }}>{r.completed_orders} done</span> &bull;{' '}
                          <span style={{ color: '#dc2626' }}>{r.cancelled_orders} cancelled</span>
                        </div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 600 }}>{r.total_items_sold}</span> items
                      </td>
                      <td>
                        <span style={{ fontWeight: 800, color: '#047857', fontSize: 15 }}>
                          {formatPrice(r.total_revenue)}
                        </span>
                      </td>
                      <td>
                        <span style={{ color: '#dc2626', fontWeight: 600 }}>
                          {formatPrice(r.daily_expenses || 0)}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontWeight: 800, color: '#059669', fontSize: 15 }}>
                          {formatPrice(r.net_profit || r.total_revenue)}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{topName}</div>
                        {topQty > 0 && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{topQty} sold</div>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          onClick={() => handleViewDayOrders(r.report_date)}
                          className="btn btn-primary btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                          <Eye size={14} /> View Orders
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Daily Orders List & Printable PDF Modal */}
      {isOrdersModalOpen && (
        <div className="modal-backdrop">
          <div
            className="modal-card"
            id="printable-daily-report"
            style={{ maxWidth: 880, width: '95%', maxHeight: '90vh', overflowY: 'auto' }}
          >
            {/* Modal Header */}
            <div
              className="no-print"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: 16,
                borderBottom: '1px solid var(--border)',
                marginBottom: 20,
              }}
            >
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Calendar size={20} color="var(--primary)" />
                  <span>Daily Orders Report - {formatDateOnly(dailyReportData?.date)}</span>
                </h2>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  View all customer tickets, line items, and export/print as PDF
                </span>
              </div>

              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <button
                  onClick={handlePrintPdf}
                  className="btn btn-primary btn-sm"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  title="Print or Save as PDF"
                >
                  <Printer size={15} /> Save / Print as PDF
                </button>
                <button
                  onClick={() => setIsOrdersModalOpen(false)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
                >
                  <X size={22} color="var(--text-muted)" />
                </button>
              </div>
            </div>

            {loadingOrders ? (
              <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)' }}>
                <RefreshCw size={28} style={{ animation: 'spin 1.5s linear infinite', margin: '0 auto 12px' }} />
                <p>Loading daily orders breakdown...</p>
              </div>
            ) : !dailyReportData ? (
              <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
                Unable to load orders for this date.
              </div>
            ) : (
              <div>
                {/* Printable Header: Shown only when printing to PDF */}
                <div className="print-only" style={{ display: 'none', textAlign: 'center', marginBottom: 20 }}>
                  <h1 style={{ fontSize: 22, fontWeight: 900, textTransform: 'uppercase', margin: 0 }}>
                    {dailyReportData.shopSettings?.shop_name || 'Khmer Taste Kitchen'}
                  </h1>
                  <p style={{ fontSize: 12, color: '#444', margin: '4px 0' }}>
                    {dailyReportData.shopSettings?.address || 'Phnom Penh, Cambodia'} | Tel: {dailyReportData.shopSettings?.phone || '+855 23 888 999'}
                  </p>
                  <h3 style={{ fontSize: 16, fontWeight: 800, marginTop: 8, borderTop: '1px solid #333', borderBottom: '1px solid #333', padding: '6px 0' }}>
                    OFFICIAL DAILY SALES & ORDERS REPORT &bull; {formatDateOnly(dailyReportData.date)}
                  </h3>
                </div>

                {/* Summary Statistics Cards */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                    gap: 12,
                    marginBottom: 20,
                  }}
                >
                  <div style={{ background: 'var(--bg-subtle)', padding: 12, borderRadius: 8, border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total Revenue</div>
                    <div style={{ fontSize: 20, fontWeight: 900, color: '#059669', marginTop: 2 }}>
                      {formatPrice(dailyReportData.summary.totalRevenue)}
                    </div>
                  </div>

                  <div style={{ background: 'var(--bg-subtle)', padding: 12, borderRadius: 8, border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Orders Count</div>
                    <div style={{ fontSize: 20, fontWeight: 900, color: 'var(--text-main)', marginTop: 2 }}>
                      {dailyReportData.summary.totalOrders}
                      <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-muted)', marginLeft: 4 }}>
                        ({dailyReportData.summary.completedOrders} done)
                      </span>
                    </div>
                  </div>

                  <div style={{ background: 'var(--bg-subtle)', padding: 12, borderRadius: 8, border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Items Sold</div>
                    <div style={{ fontSize: 20, fontWeight: 900, color: 'var(--accent)', marginTop: 2 }}>
                      {dailyReportData.summary.totalItemsSold}
                    </div>
                  </div>

                  <div style={{ background: 'var(--bg-subtle)', padding: 12, borderRadius: 8, border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>CASH Sales</div>
                    <div style={{ fontSize: 20, fontWeight: 900, color: '#2563eb', marginTop: 2 }}>
                      {formatPrice(dailyReportData.summary.cashRevenue)}
                    </div>
                  </div>

                  <div style={{ background: 'var(--bg-subtle)', padding: 12, borderRadius: 8, border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Bakong KHQR Sales</div>
                    <div style={{ fontSize: 20, fontWeight: 900, color: '#dc2626', marginTop: 2 }}>
                      {formatPrice(dailyReportData.summary.khqrRevenue)}
                    </div>
                  </div>
                </div>

                {/* Orders List Table */}
                {dailyReportData.orders.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
                    No orders were recorded on {formatDateOnly(dailyReportData.date)}.
                  </div>
                ) : (
                  <div className="table-responsive" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                    <table className="data-table" style={{ fontSize: 12 }}>
                      <thead>
                        <tr>
                          <th>Order #</th>
                          <th>Time</th>
                          <th>Table</th>
                          <th>Customer</th>
                          <th>Items Ordered</th>
                          <th>Amount</th>
                          <th>Payment</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dailyReportData.orders.map((ord) => (
                          <tr key={ord.id} style={{ verticalAlign: 'top' }}>
                            <td>
                              <span style={{ fontWeight: 800, fontFamily: 'monospace' }}>
                                {ord.order_number}
                              </span>
                            </td>
                            <td>
                              <span style={{ color: 'var(--text-muted)' }}>
                                {new Date(ord.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </td>
                            <td>
                              <span className="badge" style={{ background: '#f1f5f9', color: '#1e293b', fontWeight: 700 }}>
                                #{ord.table_number}
                              </span>
                            </td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{ord.customer_name}</div>
                              {ord.customer_phone && ord.customer_phone !== 'N/A' && (
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{ord.customer_phone}</div>
                              )}
                            </td>
                            <td>
                              <div style={{ maxWidth: 280 }}>
                                {ord.items && ord.items.map((it, idx) => (
                                  <div key={idx} style={{ padding: '2px 0', display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                                    <span>
                                      {it.product_name}
                                      {it.packaging_name && (
                                        <span style={{ color: 'var(--accent)', fontWeight: 600, marginLeft: 4 }}>
                                          [{it.packaging_name}]
                                        </span>
                                      )}
                                      <span style={{ color: 'var(--text-muted)', marginLeft: 4 }}>x{it.quantity}</span>
                                    </span>
                                    <span style={{ fontWeight: 600 }}>{formatPrice(it.subtotal)}</span>
                                  </div>
                                ))}
                              </div>
                            </td>
                            <td>
                              <span style={{ fontWeight: 800, color: 'var(--accent)', fontSize: 13 }}>
                                {formatPrice(ord.total_amount)}
                              </span>
                            </td>
                            <td>
                              <div style={{ textTransform: 'uppercase', fontWeight: 700, fontSize: 11 }}>
                                {ord.payment_method}
                              </div>
                              <span
                                className="badge"
                                style={{
                                  fontSize: 10,
                                  marginTop: 2,
                                  background: ord.payment_status === 'paid' ? '#d1fae5' : '#fee2e2',
                                  color: ord.payment_status === 'paid' ? '#065f46' : '#991b1b',
                                }}
                              >
                                {ord.payment_status}
                              </span>
                            </td>
                            <td>
                              <span className={`badge badge-${ord.order_status}`} style={{ fontSize: 11 }}>
                                {ord.order_status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Printable Footer */}
                <div
                  className="print-only"
                  style={{
                    display: 'none',
                    marginTop: 30,
                    paddingTop: 12,
                    borderTop: '1px dashed #333',
                    textAlign: 'center',
                    fontSize: 11,
                    color: '#555',
                  }}
                >
                  <p>Report Generated: {new Date().toLocaleString()} &bull; Total Orders: {dailyReportData.summary.totalOrders} &bull; Total Sales: {formatPrice(dailyReportData.summary.totalRevenue)}</p>
                  <p>Thank you for using Khmer Taste Kitchen POS & Management System</p>
                </div>

                <div className="no-print" style={{ marginTop: 24, textAlign: 'right', borderTop: '1px solid var(--border)', paddingTop: 14 }}>
                  <button onClick={() => setIsOrdersModalOpen(false)} className="btn btn-outline btn-sm">
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
