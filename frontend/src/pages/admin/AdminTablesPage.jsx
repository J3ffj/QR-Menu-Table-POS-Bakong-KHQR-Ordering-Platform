import React, { useState, useEffect } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Search,
  Check,
  X,
  ToggleLeft,
  ToggleRight,
  Hash,
  AlertCircle,
  RefreshCw,
  QrCode,
  Printer,
  Download,
  Copy,
  ExternalLink,
  ShoppingBag,
  Eye,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import EditOrderModal from '../../components/admin/EditOrderModal';
import ReceiptModal from '../../components/customer/ReceiptModal';
import { formatPrice } from '../../utils/currency';

export default function AdminTablesPage() {
  const { t } = useLanguage();
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all', 'active', 'inactive'

  // Shop settings for branded QR table cards
  const [shopSettings, setShopSettings] = useState(null);

  // QR Modal states
  const [selectedQrTable, setSelectedQrTable] = useState(null);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isPrintAllOpen, setIsPrintAllOpen] = useState(false);
  const [hostUrl, setHostUrl] = useState(() => {
    return window.location.origin;
  });
  const [copied, setCopied] = useState(false);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [formState, setFormState] = useState({
    tableNumber: '',
    tableName: '',
    tableType: 'dine_in',
    status: 'active',
  });

  // Table Orders Management Modal states
  const [activeTableForOrders, setActiveTableForOrders] = useState(null);
  const [tableOrders, setTableOrders] = useState([]);
  const [loadingTableOrders, setLoadingTableOrders] = useState(false);
  const [isTableOrdersOpen, setIsTableOrdersOpen] = useState(false);

  // Edit Order modal state (from table view)
  const [editingOrder, setEditingOrder] = useState(null);
  const [isEditOrderOpen, setIsEditOrderOpen] = useState(false);

  // Receipt modal state
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [receiptItems, setReceiptItems] = useState([]);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

  const fetchTables = async () => {
    setLoading(true);
    try {
      const res = await api.get('/tables');
      if (res.data.success) {
        setTables(res.data.tables || []);
      }
    } catch (err) {
      console.error('Failed to load tables:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchShopSettings = async () => {
    try {
      const res = await api.get('/settings');
      if (res.data.success) {
        setShopSettings(res.data.settings);
      }
    } catch (err) {
      console.error('Failed to load shop settings for QR:', err);
    }
  };

  useEffect(() => {
    fetchTables();
    fetchShopSettings();
  }, []);

  const getTableUrl = (tableNum) => {
    const base = (hostUrl || window.location.origin).replace(/\/$/, '');
    return `${base}/?table=${encodeURIComponent(tableNum)}`;
  };

  const handleDownloadQr = (tableNum) => {
    const canvas = document.getElementById(`qr-canvas-${tableNum}`);
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `table-${tableNum}-qr.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleCopyUrl = (url) => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleOpenAdd = () => {
    setEditingTable(null);
    setFormError('');

    // Suggest next logical number
    const maxNum = tables.reduce((acc, t) => {
      const parsed = parseInt(t.table_number, 10);
      return !isNaN(parsed) && parsed > acc ? parsed : acc;
    }, 0);

    setFormState({
      tableNumber: maxNum > 0 ? String(maxNum + 1) : '1',
      tableName: '',
      tableType: 'dine_in',
      status: 'active',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (tbl) => {
    setEditingTable(tbl);
    setFormError('');
    setFormState({
      tableNumber: tbl.table_number,
      tableName: tbl.table_name || '',
      tableType: tbl.table_type || (String(tbl.table_number).toUpperCase() === 'O' || tbl.table_name?.toLowerCase().includes('online') ? 'online' : 'dine_in'),
      status: tbl.status || 'active',
    });
    setIsModalOpen(true);
  };

  const handleOpenTableOrders = async (tbl) => {
    setActiveTableForOrders(tbl);
    setIsTableOrdersOpen(true);
    setLoadingTableOrders(true);
    try {
      const res = await api.get(`/orders?tableNumber=${encodeURIComponent(tbl.table_number)}&limit=100`);
      if (res.data.success) {
        setTableOrders(res.data.orders || []);
      }
    } catch (err) {
      console.error('Failed to load table orders:', err);
    } finally {
      setLoadingTableOrders(false);
    }
  };

  const handleOpenEditOrderFromTable = async (orderSummary) => {
    try {
      const res = await api.get(`/orders/track/${orderSummary.order_number}`);
      if (res.data.success) {
        setEditingOrder({
          ...res.data.order,
          items: res.data.items,
        });
        setIsEditOrderOpen(true);
      }
    } catch (err) {
      alert('Failed to load order for editing: ' + err.message);
    }
  };

  const handleOpenReceiptFromTable = async (orderSummary) => {
    try {
      const res = await api.get(`/orders/track/${orderSummary.order_number}`);
      if (res.data.success) {
        setReceiptOrder(res.data.order);
        setReceiptItems(res.data.items);
        setIsReceiptOpen(true);
      }
    } catch (err) {
      alert('Failed to load receipt: ' + err.message);
    }
  };

  const handleOrderUpdatedFromTable = (updatedOrder) => {
    // Refresh table orders list
    if (activeTableForOrders) {
      handleOpenTableOrders(activeTableForOrders);
    }
    // Refresh tables summary
    fetchTables();
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formState.tableNumber || !String(formState.tableNumber).trim()) {
      setFormError('Table number is required.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingTable) {
        await api.put(`/tables/${editingTable.id}`, formState);
      } else {
        await api.post('/tables', formState);
      }
      setIsModalOpen(false);
      fetchTables();
    } catch (err) {
      setFormError(err.response?.data?.message || err.message || 'Error saving table number.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (tbl) => {
    const newStatus = tbl.status === 'active' ? 'inactive' : 'active';
    try {
      await api.put(`/tables/${tbl.id}`, { status: newStatus });
      fetchTables();
    } catch (err) {
      alert('Error updating table status: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleDelete = async (tbl) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete Table Number [ ${tbl.table_number} ]?\nPast orders will still preserve this table record.`
    );
    if (!confirmed) return;

    try {
      await api.delete(`/tables/${tbl.id}`);
      fetchTables();
    } catch (err) {
      alert('Error deleting table: ' + (err.response?.data?.message || err.message));
    }
  };

  const filteredTables = tables.filter((t) => {
    const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
    const matchesSearch =
      t.table_number.toLowerCase().includes(search.toLowerCase()) ||
      (t.table_name && t.table_name.toLowerCase().includes(search.toLowerCase()));
    return matchesStatus && matchesSearch;
  });

  const activeCount = tables.filter((t) => t.status === 'active').length;
  const inactiveCount = tables.filter((t) => t.status === 'inactive').length;

  return (
    <div>
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800 }}>{t('tableManagement')}</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Configure and manage table numbers and generate individual QR codes for each table
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button onClick={fetchTables} className="btn btn-outline btn-sm">
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            onClick={() => setIsPrintAllOpen(true)}
            className="btn btn-outline btn-sm"
            style={{ color: 'var(--primary-dark)', borderColor: 'var(--primary)' }}
          >
            <Printer size={15} /> {t('printAllQrs')}
          </button>
          <button onClick={handleOpenAdd} className="btn btn-primary btn-sm">
            <Plus size={16} /> {t('addTable')}
          </button>
        </div>
      </div>

      {/* KPI Counters */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, marginBottom: 20 }}>
        <div className="table-card" style={{ padding: 16 }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Total Table Numbers</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: 'var(--text-main)', marginTop: 4 }}>
            {tables.length}
          </div>
        </div>

        <div className="table-card" style={{ padding: 16 }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Active Numbers</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#059669', marginTop: 4 }}>
            {activeCount}
          </div>
        </div>

        <div className="table-card" style={{ padding: 16 }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Inactive / Disabled</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#dc2626', marginTop: 4 }}>
            {inactiveCount}
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="table-card" style={{ padding: 16, marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
          {/* Status Buttons */}
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={() => setStatusFilter('all')}
              className={`btn btn-sm ${statusFilter === 'all' ? 'btn-primary' : 'btn-outline'}`}
            >
              All Numbers ({tables.length})
            </button>
            <button
              onClick={() => setStatusFilter('active')}
              className={`btn btn-sm ${statusFilter === 'active' ? 'btn-primary' : 'btn-outline'}`}
            >
              Active ({activeCount})
            </button>
            <button
              onClick={() => setStatusFilter('inactive')}
              className={`btn btn-sm ${statusFilter === 'inactive' ? 'btn-primary' : 'btn-outline'}`}
            >
              Inactive ({inactiveCount})
            </button>
          </div>

          {/* Search box */}
          <div style={{ position: 'relative', minWidth: 260 }}>
            <Search
              size={16}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              placeholder="Search table number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="form-input"
              style={{ paddingLeft: 38 }}
            />
          </div>
        </div>
      </div>

      {/* Tables Data Table */}
      <div className="table-card">
        <div className="table-responsive" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 90 }}>Table #</th>
                <th>Reference Name</th>
                <th>Orders & Bill</th>
                <th>Customer Visibility</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: 30 }}>
                    Loading table numbers...
                  </td>
                </tr>
              ) : filteredTables.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>
                    No table numbers found. Click "Add Table Number" to create one.
                  </td>
                </tr>
              ) : (
                filteredTables.map((tbl) => {
                  const isActive = tbl.status === 'active';

                  return (
                    <tr key={tbl.id}>
                      <td>
                        <span
                          style={{
                            fontSize: 16,
                            fontWeight: 900,
                            fontFamily: 'monospace',
                            background: isActive ? 'rgba(245, 158, 11, 0.12)' : 'var(--bg-subtle)',
                            color: isActive ? 'var(--primary-dark)' : 'var(--text-muted)',
                            padding: '4px 12px',
                            borderRadius: 6,
                            border: `1.5px solid ${isActive ? 'var(--primary)' : 'var(--border)'}`,
                            display: 'inline-block',
                          }}
                        >
                          {tbl.table_number}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 600 }}>{tbl.table_name || '—'}</span>
                          {tbl.table_type === 'online' || String(tbl.table_number).toUpperCase() === 'O' || tbl.table_name?.toLowerCase().includes('online') ? (
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 800,
                                background: '#fef3c7',
                                color: '#b45309',
                                border: '1px solid #f59e0b',
                                padding: '2px 8px',
                                borderRadius: 12,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              🛵 Online Order
                            </span>
                          ) : (
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 600,
                                background: '#f1f5f9',
                                color: '#64748b',
                                padding: '2px 8px',
                                borderRadius: 12,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              🍽️ Dine-In
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <button
                          onClick={() => handleOpenTableOrders(tbl)}
                          className="btn btn-outline btn-sm"
                          style={{
                            padding: '3px 8px',
                            fontSize: 11,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            background: tbl.activeUnpaidCount > 0 ? 'rgba(234, 88, 12, 0.1)' : 'var(--bg-main)',
                            borderColor: tbl.activeUnpaidCount > 0 ? 'var(--accent)' : 'var(--border)',
                            color: tbl.activeUnpaidCount > 0 ? 'var(--accent)' : 'var(--text-main)',
                            fontWeight: tbl.activeUnpaidCount > 0 ? 700 : 500,
                          }}
                          title="View and edit orders for this table"
                        >
                          <ShoppingBag size={13} />
                          <span>
                            {tbl.activeUnpaidCount > 0
                              ? `${tbl.activeUnpaidCount} Unpaid (${formatPrice(tbl.activeUnpaidAmount)})`
                              : `${tbl.totalOrdersCount || 0} Orders`}
                          </span>
                        </button>
                      </td>
                      <td>
                        <span style={{ fontSize: 12, color: isActive ? '#059669' : '#dc2626' }}>
                          {isActive ? '● Visible to customers' : '○ Hidden from customers'}
                        </span>
                      </td>
                      <td>
                        <button
                          onClick={() => handleToggleStatus(tbl)}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            fontSize: 12,
                            fontWeight: 700,
                            color: isActive ? '#059669' : '#dc2626',
                          }}
                          title="Click to toggle active status"
                        >
                          {isActive ? <ToggleRight size={22} /> : <ToggleLeft size={22} />}
                          <span>{isActive ? 'Active' : 'Inactive'}</span>
                        </button>
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button
                          onClick={() => handleOpenTableOrders(tbl)}
                          className="btn btn-primary btn-sm"
                          style={{
                            marginRight: 6,
                            fontWeight: 600,
                          }}
                          title="View & Edit Orders for this table"
                        >
                          <ShoppingBag size={14} style={{ marginRight: 4 }} />
                          <span>Orders</span>
                        </button>
                        <button
                          onClick={() => {
                            setSelectedQrTable(tbl);
                            setIsQrModalOpen(true);
                          }}
                          className="btn btn-outline btn-sm"
                          style={{
                            marginRight: 6,
                            color: 'var(--primary-dark)',
                            borderColor: 'var(--primary)',
                            background: 'rgba(245, 158, 11, 0.08)',
                            fontWeight: 700,
                          }}
                          title={t('tableQrCode')}
                        >
                          <QrCode size={14} style={{ marginRight: 4 }} />
                          <span>QR</span>
                        </button>
                        <button
                          onClick={() => handleOpenEdit(tbl)}
                          className="btn btn-outline btn-sm"
                          style={{ marginRight: 6 }}
                          title="Edit table number or name"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(tbl)}
                          className="btn btn-outline btn-sm"
                          style={{ color: '#dc2626' }}
                          title="Delete table"
                        >
                          <Trash2 size={14} />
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

      {/* Add / Edit Table Modal */}
      {isModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 460 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 18, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Hash size={18} color="var(--primary)" />
                <span>{editingTable ? 'Edit Table Number' : 'Add New Table Number'}</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer' }}
              >
                <X size={20} color="var(--text-muted)" />
              </button>
            </div>

            {formError && (
              <div
                style={{
                  background: '#fee2e2',
                  color: '#dc2626',
                  padding: 12,
                  borderRadius: 8,
                  fontSize: 13,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 16,
                }}
              >
                <AlertCircle size={16} />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSave}>
              <div className="form-group">
                <label className="form-label">Table Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 11, 12, A1..."
                  value={formState.tableNumber}
                  onChange={(e) => setFormState({ ...formState, tableNumber: e.target.value })}
                  className="form-input"
                  style={{ fontSize: 16, fontWeight: 800, fontFamily: 'monospace' }}
                  autoFocus
                />
                <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginTop: 4 }}>
                  This exact number will be displayed as a selectable button on the customer ordering website.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">Reference Name (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Window Booth, VIP Room, Patio 2"
                  value={formState.tableName}
                  onChange={(e) => setFormState({ ...formState, tableName: e.target.value })}
                  className="form-input"
                />
                <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginTop: 4 }}>
                  For admin reference only. Not displayed to customers.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">Table Type</label>
                <select
                  value={formState.tableType}
                  onChange={(e) => setFormState({ ...formState, tableType: e.target.value })}
                  className="form-select"
                >
                  <option value="dine_in">🍽️ Dine-In Table (តុអង្គុយញ៉ាំក្នុងហាង)</option>
                  <option value="online">🛵 Online / Delivery Order (កម្ម៉ង់អនឡាញ / ដឹកជញ្ជូន)</option>
                </select>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginTop: 4 }}>
                  {formState.tableType === 'online'
                    ? 'When customers scan this QR or select this table, it is processed as an Online Order where customers provide their phone number and delivery info.'
                    : 'Standard in-store dining. Orders will be served directly to this table.'}
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  value={formState.status}
                  onChange={(e) => setFormState({ ...formState, status: e.target.value })}
                  className="form-select"
                >
                  <option value="active">Active (Visible for ordering)</option>
                  <option value="inactive">Inactive (Hidden from customer menu)</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn btn-outline"
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                >
                  {submitting ? 'Saving...' : 'Save Table Number'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Single Table QR Modal */}
      {isQrModalOpen && selectedQrTable && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 460, textAlign: 'center' }}>
            <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
                <QrCode size={20} color="var(--primary)" />
                <span>Table #{selectedQrTable.table_number} QR Code</span>
              </h3>
              <button
                onClick={() => setIsQrModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer' }}
              >
                <X size={20} color="var(--text-muted)" />
              </button>
            </div>

            <p className="no-print" style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
              Customers scanning this QR code will automatically order for <strong>Table #{selectedQrTable.table_number}</strong>.
            </p>

            {/* Printable Tent Card Preview */}
            <div
              id="printable-table-qr"
              style={{
                background: '#ffffff',
                border: '2px solid var(--border)',
                borderRadius: 16,
                padding: '24px 20px',
                margin: '0 auto 16px',
                boxShadow: 'var(--shadow-md)',
                maxWidth: 320,
              }}
            >
              <div style={{ fontWeight: 800, fontSize: 18, color: '#1e293b', marginBottom: 2 }}>
                {shopSettings?.shop_name || 'Khmer Taste Kitchen'}
              </div>
              <div style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 14 }}>
                Scan • Order • Enjoy
              </div>

              {/* High-Res QR Canvas */}
              <div style={{ background: '#ffffff', padding: 10, display: 'inline-block', borderRadius: 10, border: '1px solid #e2e8f0' }}>
                <QRCodeCanvas
                  id={`qr-canvas-${selectedQrTable.table_number}`}
                  value={getTableUrl(selectedQrTable.table_number)}
                  size={200}
                  level="H"
                  includeMargin={true}
                />
              </div>

              <div style={{ marginTop: 14 }}>
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 900,
                    fontFamily: 'monospace',
                    color: '#0f172a',
                    background: 'rgba(245, 158, 11, 0.15)',
                    border: '2px solid #f59e0b',
                    borderRadius: 8,
                    padding: '4px 16px',
                    display: 'inline-block',
                  }}
                >
                  {selectedQrTable.table_type === 'online'
                    ? `🛵 ONLINE (TABLE #${selectedQrTable.table_number})`
                    : `TABLE #${selectedQrTable.table_number}`}
                </div>
                {selectedQrTable.table_name && (
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                    ({selectedQrTable.table_name})
                  </div>
                )}
              </div>

              <div style={{ fontSize: 12, color: '#475569', marginTop: 10, fontWeight: 600 }}>
                {selectedQrTable.table_type === 'online'
                  ? 'Scan to Order Online / Delivery (កម្ម៉ង់អនឡាញ)'
                  : t('scanToOrder')}
              </div>
            </div>

            {/* Link & Host Customization */}
            <div className="no-print" style={{ background: 'var(--bg-subtle)', padding: 12, borderRadius: 10, marginBottom: 16, textAlign: 'left' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <label className="form-label" style={{ fontSize: 11, margin: 0 }}>
                  {t('hostUrlNotice')}
                </label>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>e.g. WiFi IP</span>
              </div>
              <input
                type="text"
                value={hostUrl}
                onChange={(e) => setHostUrl(e.target.value)}
                placeholder="http://192.168.1.50:5173"
                className="form-input"
                style={{ fontSize: 12, marginBottom: 8, padding: '6px 10px' }}
              />
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <input
                  type="text"
                  readOnly
                  value={getTableUrl(selectedQrTable.table_number)}
                  className="form-input"
                  style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)', padding: '6px 10px' }}
                />
                <button
                  type="button"
                  onClick={() => handleCopyUrl(getTableUrl(selectedQrTable.table_number))}
                  className="btn btn-outline btn-sm"
                  style={{ whiteSpace: 'nowrap', padding: '6px 10px' }}
                >
                  {copied ? <Check size={13} color="#059669" /> : <Copy size={13} />}
                  <span>{copied ? t('copied') : t('copyLink')}</span>
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="no-print" style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => handleDownloadQr(selectedQrTable.table_number)}
                className="btn btn-outline"
                style={{ flex: 1 }}
              >
                <Download size={15} />
                <span>{t('downloadQr')}</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="btn btn-primary"
                style={{ flex: 1 }}
              >
                <Printer size={15} />
                <span>{t('printQrCode')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print All Table QRs Modal */}
      {isPrintAllOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 880, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h3 style={{ fontSize: 20, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Printer size={22} color="var(--primary)" />
                  <span>{t('printAllQrs')} ({tables.filter((t) => t.status === 'active').length} Active Tables)</span>
                </h3>
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Each table card has its own unique QR code. Print and place on each table!
                </p>
              </div>
              <button
                onClick={() => setIsPrintAllOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer' }}
              >
                <X size={22} color="var(--text-muted)" />
              </button>
            </div>

            {/* Host URL config bar in modal */}
            <div className="no-print" style={{ background: 'var(--bg-subtle)', padding: 12, borderRadius: 8, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, fontWeight: 700 }}>Host/Domain:</span>
              <input
                type="text"
                value={hostUrl}
                onChange={(e) => setHostUrl(e.target.value)}
                placeholder="http://192.168.1.50:5173"
                className="form-input"
                style={{ flex: 1, minWidth: 200, fontSize: 13, padding: '6px 10px' }}
              />
              <button onClick={handlePrint} className="btn btn-primary btn-sm">
                <Printer size={15} /> Print All Table Cards Now
              </button>
            </div>

            {/* Printable Grid of All Active Table Cards */}
            <div id="printable-all-tables-qr">
              {tables
                .filter((t) => t.status === 'active')
                .map((tbl) => (
                  <div
                    key={tbl.id}
                    className="table-qr-print-card"
                    style={{
                      border: '2px dashed #94a3b8',
                      borderRadius: 16,
                      padding: 20,
                      textAlign: 'center',
                      background: '#ffffff',
                      marginBottom: 16,
                    }}
                  >
                    <div style={{ fontWeight: 800, fontSize: 16, color: '#1e293b' }}>
                      {shopSettings?.shop_name || 'Khmer Taste Kitchen'}
                    </div>
                    <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 10 }}>
                      Scan to Order • Table Dining
                    </div>

                    <div style={{ background: '#ffffff', padding: 8, display: 'inline-block', borderRadius: 8, border: '1px solid #e2e8f0', margin: '0 auto' }}>
                      <QRCodeCanvas
                        id={`qr-canvas-all-${tbl.table_number}`}
                        value={getTableUrl(tbl.table_number)}
                        size={150}
                        level="H"
                        includeMargin={true}
                      />
                    </div>

                    <div style={{ marginTop: 10 }}>
                      <span
                        style={{
                          fontSize: 20,
                          fontWeight: 900,
                          fontFamily: 'monospace',
                          color: '#0f172a',
                          background: 'rgba(245, 158, 11, 0.15)',
                          border: '2px solid #f59e0b',
                          borderRadius: 6,
                          padding: '3px 14px',
                          display: 'inline-block',
                        }}
                      >
                        TABLE #{tbl.table_number}
                      </span>
                      {tbl.table_name && (
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>
                          ({tbl.table_name})
                        </div>
                      )}
                    </div>

                    <div style={{ fontSize: 11, color: '#475569', marginTop: 8, fontWeight: 600 }}>
                      {t('scanToOrder')}
                    </div>
                  </div>
                ))}
            </div>

            <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 24 }}>
              <button onClick={() => setIsPrintAllOpen(false)} className="btn btn-outline">
                Close
              </button>
              <button onClick={handlePrint} className="btn btn-primary">
                <Printer size={16} /> Print All Tables
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Table Orders Drawer / Modal */}
      {isTableOrdersOpen && activeTableForOrders && (
        <div className="modal-backdrop no-print">
          <div className="modal-card" style={{ maxWidth: 680, maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ShoppingBag size={20} color="var(--primary)" />
                  <span>Orders for Table #{activeTableForOrders.table_number}</span>
                </h3>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  View, edit items, change quantities, update payment, or print receipts
                </span>
              </div>
              <button onClick={() => setIsTableOrdersOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} color="var(--text-muted)" />
              </button>
            </div>

            {loadingTableOrders ? (
              <div style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>
                Loading table orders...
              </div>
            ) : tableOrders.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 36, background: 'var(--bg-main)', borderRadius: 8, border: '1px dashed var(--border)' }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>No orders placed for Table #{activeTableForOrders.table_number} yet</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                  Orders placed by customers through this table's QR code will appear here.
                </div>
              </div>
            ) : (
              <div style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
                <table className="data-table" style={{ fontSize: 13, margin: 0 }}>
                  <thead>
                    <tr style={{ background: 'var(--bg-main, #f8fafc)' }}>
                      <th>Order #</th>
                      <th>Customer</th>
                      <th>Amount</th>
                      <th>Payment</th>
                      <th>Status</th>
                      <th>Time</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tableOrders.map((ord) => (
                      <tr key={ord.id}>
                        <td>
                          <span style={{ fontWeight: 800, fontFamily: 'monospace' }}>{ord.order_number}</span>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{ord.customer_name}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{ord.customer_phone}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 800, color: 'var(--accent)' }}>
                            {formatPrice(ord.total_amount)}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{ord.item_count || 1} items</div>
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
                        <td style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {new Date(ord.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <button
                            onClick={() => handleOpenEditOrderFromTable(ord)}
                            className="btn btn-outline btn-sm"
                            style={{ marginRight: 6 }}
                            title="Edit this order"
                          >
                            <Edit2 size={13} style={{ marginRight: 4 }} />
                            <span>Edit</span>
                          </button>
                          <button
                            onClick={() => handleOpenReceiptFromTable(ord)}
                            className="btn btn-outline btn-sm"
                            title="Print receipt"
                          >
                            <Printer size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
              <button onClick={() => setIsTableOrdersOpen(false)} className="btn btn-primary btn-sm">
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Order Modal (Reusable directly from Table Management) */}
      <EditOrderModal
        isOpen={isEditOrderOpen}
        onClose={() => setIsEditOrderOpen(false)}
        order={editingOrder}
        onOrderUpdated={handleOrderUpdatedFromTable}
      />

      {/* Printable Receipt Modal */}
      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        order={receiptOrder}
        items={receiptItems}
        shopSettings={shopSettings}
      />
    </div>
  );
}
