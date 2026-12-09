import React, { useState, useEffect } from 'react';
import {
  Search,
  CheckCircle2,
  Clock,
  Printer,
  Eye,
  Edit2,
  X,
  ChefHat,
  Banknote,
  XCircle,
  RefreshCw,
} from 'lucide-react';
import api from '../../services/api';
import { formatPrice } from '../../utils/currency';
import ReceiptModal from '../../components/customer/ReceiptModal';
import EditOrderModal from '../../components/admin/EditOrderModal';

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState('all');
  const [loading, setLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [search, setSearch] = useState('');

  // Selected Order for detail & receipt
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderItems, setOrderItems] = useState([]);
  const [shopSettings, setShopSettings] = useState(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);

  const fetchOrders = async () => {
    try {
      let url = `/orders?status=${selectedStatus}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      if (selectedTable && selectedTable !== 'all') url += `&tableNumber=${encodeURIComponent(selectedTable)}`;
      const res = await api.get(url);
      if (res.data.success) {
        setOrders(res.data.orders);
      }
    } catch (err) {
      console.error('Failed to load orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const fetchTableList = async () => {
      try {
        const res = await api.get('/tables');
        if (res.data.success) {
          setTables(res.data.tables || []);
        }
      } catch (err) {
        console.error('Failed to load tables list for filter:', err);
      }
    };
    fetchTableList();
  }, []);

  useEffect(() => {
    fetchOrders();
    // Auto-refresh orders every 5 seconds for real-time kitchen display
    const interval = setInterval(fetchOrders, 5000);
    return () => clearInterval(interval);
  }, [selectedStatus, search, selectedTable]);

  const handleOpenDetail = async (order) => {
    try {
      const res = await api.get(`/orders/track/${order.order_number}`);
      if (res.data.success) {
        setSelectedOrder(res.data.order);
        setOrderItems(res.data.items);
        setShopSettings(res.data.shopSettings);
        setIsDetailOpen(true);
      }
    } catch (err) {
      alert('Failed to load order details: ' + err.message);
    }
  };

  const handleOpenEdit = async (order) => {
    try {
      const res = await api.get(`/orders/track/${order.order_number}`);
      if (res.data.success) {
        setEditingOrder({
          ...res.data.order,
          items: res.data.items,
        });
        setIsEditOpen(true);
      }
    } catch (err) {
      alert('Failed to load order for editing: ' + err.message);
    }
  };

  const handleOrderSaved = (updatedOrder, updatedItems) => {
    fetchOrders();
    if (selectedOrder && selectedOrder.id === updatedOrder.id) {
      setSelectedOrder(updatedOrder);
      setOrderItems(updatedItems);
    }
  };

  const handleUpdateStatus = async (orderId, newStatus) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { orderStatus: newStatus });
      fetchOrders();
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder((prev) => ({
          ...prev,
          order_status: newStatus,
          payment_status: newStatus === 'cancelled' ? 'cancelled' : prev.payment_status,
        }));
      }
    } catch (err) {
      alert('Error updating status: ' + err.message);
    }
  };

  const handleUpdatePayment = async (orderId, newPaymentStatus) => {
    try {
      await api.patch(`/orders/${orderId}/payment-status`, { paymentStatus: newPaymentStatus });
      fetchOrders();
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder((prev) => ({
          ...prev,
          payment_status: newPaymentStatus,
          order_status:
            newPaymentStatus === 'paid'
              ? 'completed'
              : newPaymentStatus === 'cancelled'
              ? 'cancelled'
              : prev.order_status,
        }));
      }
    } catch (err) {
      alert('Error updating payment: ' + err.message);
    }
  };

  const statusTabs = [
    { key: 'all', label: 'All Orders' },
    { key: 'pending', label: 'Pending' },
    { key: 'preparing', label: 'Preparing' },
    { key: 'ready', label: 'Ready' },
    { key: 'completed', label: 'Completed' },
    { key: 'cancelled', label: 'Cancelled' },
  ];

  return (
    <div>
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800 }}>Order Management</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Track incoming kitchen tickets, accept payments, and update preparation progress
          </p>
        </div>
        <button onClick={fetchOrders} className="btn btn-outline btn-sm">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Tabs & Search */}
      <div className="table-card" style={{ padding: 16, marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
          {/* Status Tabs */}
          <div className="status-tabs-scroll" style={{ display: 'flex', gap: 8, overflowX: 'auto', WebkitOverflowScrolling: 'touch', maxWidth: '100%', paddingBottom: 4 }}>
            {statusTabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setSelectedStatus(tab.key)}
                className={`btn btn-sm ${selectedStatus === tab.key ? 'btn-primary' : 'btn-outline'}`}
                style={{ flexShrink: 0 }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search box & Table filter */}
          <div className="orders-filter-row" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', width: 'auto' }}>
            <div style={{ minWidth: 140, flex: 1 }}>
              <select
                value={selectedTable}
                onChange={(e) => setSelectedTable(e.target.value)}
                className="form-select"
                style={{ fontSize: 13 }}
              >
                <option value="all">All Numbers</option>
                {tables.map((t) => (
                  <option key={t.id} value={t.table_number}>
                    Table [ {t.table_number} ]
                  </option>
                ))}
              </select>
            </div>

            <div style={{ position: 'relative', minWidth: 200, flex: 2 }}>
              <Search
                size={16}
                color="var(--text-muted)"
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="text"
                placeholder="Search order #, phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="form-input"
                style={{ paddingLeft: 38 }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="table-card">
        <div className="table-responsive" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Order #</th>
                <th>Table</th>
                <th>Customer</th>
                <th>Amount</th>
                <th>Payment</th>
                <th>Workflow Status</th>
                <th>Time</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: 30 }}>
                    Loading orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>
                    No orders found in this status category.
                  </td>
                </tr>
              ) : (
                orders.map((ord) => (
                  <tr key={ord.id}>
                    <td>
                      <span style={{ fontWeight: 800, fontFamily: 'monospace' }}>{ord.order_number}</span>
                    </td>
                    <td>
                      <span className="badge" style={{ background: '#f1f5f9', color: '#1e293b' }}>
                        Table #{ord.table_number}
                      </span>
                      {(ord.is_online_order == 1 || ord.table_number === 'O' || ord.delivery_address) && (
                        <div style={{ marginTop: 3 }}>
                          <span
                            style={{
                              background: '#fef3c7',
                              color: '#b45309',
                              border: '1px solid #f59e0b',
                              fontSize: 10,
                              fontWeight: 800,
                              padding: '1px 5px',
                              borderRadius: 4,
                              display: 'inline-block',
                            }}
                          >
                            🛵 Online
                          </span>
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{ord.customer_name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{ord.customer_phone}</div>
                      {ord.delivery_address && (
                        <div
                          style={{
                            fontSize: 11,
                            color: '#b45309',
                            marginTop: 2,
                            maxWidth: 160,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                          title={ord.delivery_address}
                        >
                          📍 {ord.delivery_address}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 800, color: 'var(--accent)' }}>
                        {formatPrice(ord.total_amount, ord.currency)}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{ord.item_count || 1} items</div>
                    </td>
                    <td>
                      <span className={`badge badge-${ord.payment_status}`}>
                        {ord.payment_status}
                      </span>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2, textTransform: 'uppercase' }}>
                        {ord.payment_method}
                      </div>
                    </td>
                    <td>
                      <span className={`badge badge-${ord.order_status}`}>
                        {ord.order_status}
                      </span>
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {new Date(ord.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        onClick={() => handleOpenEdit(ord)}
                        className="btn btn-outline btn-sm"
                        style={{ marginRight: 6 }}
                        title="Edit order items, table, customer, or payment"
                      >
                        <Edit2 size={14} /> Edit
                      </button>
                      <button
                        onClick={() => handleOpenDetail(ord)}
                        className="btn btn-primary btn-sm"
                      >
                        <Eye size={14} /> View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Drawer / Modal */}
      {isDetailOpen && selectedOrder && (
        <div className="modal-backdrop no-print">
          <div className="modal-card" style={{ maxWidth: 540 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 800 }}>Order: {selectedOrder.order_number}</h3>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Placed at {new Date(selectedOrder.created_at).toLocaleString()}
                </span>
              </div>
              <button onClick={() => setIsDetailOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} color="var(--text-muted)" />
              </button>
            </div>

            {/* Customer & Table details */}
            <div style={{ padding: '12px 0 16px', borderBottom: '1px solid var(--border)', marginBottom: 16, fontSize: 13 }}>
              <div className="form-row-2col">
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Table:</span>{' '}
                  <span style={{ fontWeight: 800 }}>Table #{selectedOrder.table_number}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Customer:</span>{' '}
                  <span style={{ fontWeight: 700 }}>{selectedOrder.customer_name}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Phone:</span>{' '}
                  <span>{selectedOrder.customer_phone || 'N/A'}</span>
                </div>
                {selectedOrder.delivery_address && (
                  <div style={{ gridColumn: 'span 2' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Delivery Address:</span>{' '}
                    <span style={{ fontWeight: 600, color: '#b45309' }}>📍 {selectedOrder.delivery_address}</span>
                  </div>
                )}
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Payment:</span>{' '}
                  <span style={{ textTransform: 'uppercase', fontWeight: 700 }}>
                    {selectedOrder.payment_method}
                  </span>{' '}
                  <span className={`badge badge-${selectedOrder.payment_status}`} style={{ fontSize: 11, padding: '2px 6px', marginLeft: 4 }}>
                    {selectedOrder.payment_status}
                  </span>
                </div>
              </div>
              {selectedOrder.customer_notes && (
                <div
                  style={{
                    marginTop: 10,
                    padding: '8px 12px',
                    background: 'rgba(245, 158, 11, 0.12)',
                    borderRadius: 6,
                    color: 'var(--text-main)',
                    border: '1px solid rgba(245, 158, 11, 0.25)',
                  }}
                >
                  <strong style={{ color: 'var(--accent)' }}>Kitchen Note:</strong> {selectedOrder.customer_notes}
                </div>
              )}
            </div>

            {/* Items */}
            <div style={{ marginBottom: 20 }}>
              <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>Order Items</h4>
              <div style={{ borderTop: '1px solid var(--border)' }}>
                {orderItems.map((item) => (
                  <div
                    key={item.id}
                    style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}
                  >
                    <div>
                      <span style={{ fontWeight: 600 }}>{item.product_name}</span>
                      {item.packaging_name && (
                        <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700, marginLeft: 6 }}>
                          ({item.packaging_name})
                        </span>
                      )}
                      <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>x{item.quantity}</span>
                      {parseInt(item.quantity, 10) > 1 && (
                        <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 6 }}>
                          ({formatPrice(item.unit_price, selectedOrder.currency)} ea)
                        </span>
                      )}
                    </div>
                    <div style={{ fontWeight: 700 }}>{formatPrice(item.subtotal, selectedOrder.currency)}</div>
                  </div>
                ))}
              </div>
              <div style={{ textAlign: 'right', marginTop: 10, fontSize: 18, fontWeight: 800, color: 'var(--accent)' }}>
                Total: {formatPrice(selectedOrder.total_amount, selectedOrder.currency)}
              </div>
            </div>

            {/* Quick Status Control Buttons */}
            <div style={{ marginBottom: 20 }}>
              <div className="form-label">Update Preparation Status</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  onClick={() => handleUpdateStatus(selectedOrder.id, 'preparing')}
                  className={`btn btn-sm ${selectedOrder.order_status === 'preparing' ? 'btn-primary' : 'btn-outline'}`}
                >
                  <ChefHat size={14} /> Start Preparing
                </button>
                <button
                  onClick={() => handleUpdateStatus(selectedOrder.id, 'ready')}
                  className={`btn btn-sm ${selectedOrder.order_status === 'ready' ? 'btn-primary' : 'btn-outline'}`}
                >
                  <CheckCircle2 size={14} /> Ready to Serve
                </button>
                <button
                  onClick={() => handleUpdateStatus(selectedOrder.id, 'completed')}
                  className={`btn btn-sm ${selectedOrder.order_status === 'completed' ? 'btn-success' : 'btn-outline'}`}
                >
                  <CheckCircle2 size={14} /> Complete Order
                </button>
                <button
                  onClick={() => handleUpdateStatus(selectedOrder.id, 'cancelled')}
                  className="btn btn-outline btn-sm"
                  style={{ color: '#dc2626' }}
                >
                  <XCircle size={14} /> Cancel
                </button>
              </div>
            </div>

            {/* Payment Status Control */}
            <div style={{ marginBottom: 20 }}>
              <div className="form-label">Payment Status Controller</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  onClick={() => handleUpdatePayment(selectedOrder.id, 'paid')}
                  className={`btn btn-sm ${selectedOrder.payment_status === 'paid' ? 'btn-success' : 'btn-outline'}`}
                >
                  <Banknote size={14} /> Mark as Paid (Cash / Verified)
                </button>
                <button
                  onClick={() => handleUpdatePayment(selectedOrder.id, 'unpaid')}
                  className={`btn btn-sm ${selectedOrder.payment_status === 'unpaid' ? 'btn-danger' : 'btn-outline'}`}
                >
                  Mark Unpaid
                </button>
                <button
                  onClick={() => handleUpdatePayment(selectedOrder.id, 'cancelled')}
                  className={`btn btn-sm ${selectedOrder.payment_status === 'cancelled' ? 'btn-danger' : 'btn-outline'}`}
                  style={{ color: selectedOrder.payment_status === 'cancelled' ? '#ffffff' : '#dc2626' }}
                >
                  <XCircle size={14} /> Mark as Cancelled
                </button>
              </div>
            </div>

            {/* Print Receipt & Edit Trigger */}
            <div style={{ display: 'flex', gap: 10, borderTop: '1px solid var(--border)', paddingTop: 16 }}>
              <button
                onClick={() => {
                  setEditingOrder({
                    ...selectedOrder,
                    items: orderItems,
                  });
                  setIsEditOpen(true);
                }}
                className="btn btn-outline"
                style={{ flex: 1 }}
              >
                <Edit2 size={16} /> Edit Order
              </button>
              <button
                onClick={() => setIsReceiptOpen(true)}
                className="btn btn-outline"
                style={{ flex: 1 }}
              >
                <Printer size={16} /> Print Receipt
              </button>
              <button onClick={() => setIsDetailOpen(false)} className="btn btn-primary" style={{ flex: 1 }}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Order Modal */}
      <EditOrderModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        order={editingOrder}
        onOrderUpdated={handleOrderSaved}
      />

      {/* Printable Receipt Modal */}
      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        order={selectedOrder}
        items={orderItems}
        shopSettings={shopSettings}
      />
    </div>
  );
}
