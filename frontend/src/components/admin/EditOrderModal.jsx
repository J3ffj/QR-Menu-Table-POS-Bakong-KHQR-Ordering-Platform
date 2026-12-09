import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Check, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import { formatPrice } from '../../utils/currency';

export default function EditOrderModal({ isOpen, onClose, order, onOrderUpdated }) {
  if (!isOpen || !order) return null;

  const [customerName, setCustomerName] = useState(order.customer_name || '');
  const [customerPhone, setCustomerPhone] = useState(order.customer_phone || '');
  const [deliveryAddress, setDeliveryAddress] = useState(order.delivery_address || '');
  const [tableNumber, setTableNumber] = useState(order.table_number || '');
  const [paymentMethod, setPaymentMethod] = useState(order.payment_method || 'cash');
  const [paymentStatus, setPaymentStatus] = useState(order.payment_status || 'unpaid');
  const [orderStatus, setOrderStatus] = useState(order.order_status || 'pending');
  const [customerNotes, setCustomerNotes] = useState(order.customer_notes || '');

  // Items in this order
  const [items, setItems] = useState([]);
  // Catalog of products for adding new items
  const [catalog, setCatalog] = useState([]);
  const [tables, setTables] = useState([]);
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [selectedPackagingId, setSelectedPackagingId] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    // Initialize order data
    setCustomerName(order.customer_name || '');
    setCustomerPhone(order.customer_phone || '');
    setDeliveryAddress(order.delivery_address || '');
    setTableNumber(order.table_number || '');
    setPaymentMethod(order.payment_method || 'cash');
    setPaymentStatus(order.payment_status || 'unpaid');
    setOrderStatus(order.order_status || 'pending');
    setCustomerNotes(order.customer_notes || '');

    // Map existing items
    const initialItems = (order.items || []).map((it) => ({
      productId: it.product_id || it.productId || it.id,
      productName: it.product_name || it.name,
      name_km: it.name_km || null,
      name_zh: it.name_zh || null,
      packagingId: it.packaging_id || it.packagingId || null,
      packagingName: it.packaging_name || it.packagingName || null,
      unitsPerPackage: it.units_per_package || it.unitsPerPackage || 1,
      unitPrice: parseFloat(it.unit_price || it.price || 0),
      quantity: parseInt(it.quantity, 10) || 1,
      subtotal: parseFloat(it.subtotal || 0),
    }));
    setItems(initialItems);

    // Fetch catalog products
    const loadCatalogAndTables = async () => {
      try {
        const [prodRes, tabRes] = await Promise.all([
          api.get('/products?admin=true'),
          api.get('/tables'),
        ]);
        if (prodRes.data.success) {
          setCatalog(prodRes.data.products || []);
        }
        if (tabRes.data.success) {
          setTables(tabRes.data.tables || []);
        }
      } catch (err) {
        console.error('Failed to load catalog for order edit:', err);
      }
    };
    loadCatalogAndTables();
  }, [order]);

  // Recalculate subtotal and total whenever items change
  const subtotal = items.reduce((acc, it) => acc + (it.unitPrice * it.quantity), 0);
  const totalAmount = subtotal;

  const handleQuantityChange = (index, delta) => {
    setItems((prev) => {
      const copy = [...prev];
      const newQty = Math.max(1, copy[index].quantity + delta);
      copy[index].quantity = newQty;
      copy[index].subtotal = copy[index].unitPrice * newQty;
      return copy;
    });
  };

  const handleDirectQuantity = (index, val) => {
    const parsed = parseInt(val, 10);
    const newQty = isNaN(parsed) || parsed < 1 ? 1 : parsed;
    setItems((prev) => {
      const copy = [...prev];
      copy[index].quantity = newQty;
      copy[index].subtotal = copy[index].unitPrice * newQty;
      return copy;
    });
  };

  const handleRemoveItem = (index) => {
    if (items.length <= 1) {
      alert('An order must have at least one item.');
      return;
    }
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAddItem = () => {
    if (!selectedCatalogId) return;
    const prod = catalog.find((p) => String(p.id) === String(selectedCatalogId));
    if (!prod) return;

    let price = parseFloat(prod.price || 0);
    let pkgId = null;
    let pkgName = null;
    let units = 1;

    if (selectedPackagingId && prod.packagings && prod.packagings.length > 0) {
      const pkg = prod.packagings.find((pk) => String(pk.id) === String(selectedPackagingId));
      if (pkg) {
        price = parseFloat(pkg.price);
        pkgId = pkg.id;
        pkgName = pkg.packaging_name;
        units = pkg.units_per_package;
      }
    }

    // Check if item with same productId and packagingId already exists
    const existingIndex = items.findIndex(
      (it) => String(it.productId) === String(prod.id) && String(it.packagingId || '') === String(pkgId || '')
    );

    if (existingIndex >= 0) {
      handleQuantityChange(existingIndex, 1);
    } else {
      const newItem = {
        productId: prod.id,
        productName: pkgName ? `${prod.name} (${pkgName})` : prod.name,
        name_km: prod.name_km || null,
        name_zh: prod.name_zh || null,
        packagingId: pkgId,
        packagingName: pkgName,
        unitsPerPackage: units,
        unitPrice: price,
        quantity: 1,
        subtotal: price * 1,
      };
      setItems((prev) => [...prev, newItem]);
    }

    // Reset picker
    setSelectedCatalogId('');
    setSelectedPackagingId('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (items.length === 0) {
      setErrorMsg('Order must have at least one item.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const payload = {
        customerName,
        customerPhone,
        deliveryAddress,
        tableNumber,
        items,
        paymentMethod,
        paymentStatus,
        orderStatus,
        customerNotes,
      };

      const res = await api.put(`/orders/${order.id}`, payload);
      if (res.data.success) {
        setSuccessMsg('Order updated successfully!');
        if (onOrderUpdated) {
          onOrderUpdated(res.data.order, res.data.items);
        }
        setTimeout(() => {
          onClose();
        }, 600);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || err.message || 'Failed to update order');
    } finally {
      setSaving(false);
    }
  };

  const selectedProdObj = catalog.find((p) => String(p.id) === String(selectedCatalogId));

  return (
    <div className="modal-backdrop no-print">
      <div className="modal-card" style={{ maxWidth: 640, maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h3 style={{ fontSize: 18, fontWeight: 800 }}>Edit Order: {order.order_number}</h3>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Original Time: {new Date(order.created_at).toLocaleString()} (Preserved)
            </span>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <X size={20} color="var(--text-muted)" />
          </button>
        </div>

        {errorMsg && (
          <div style={{ background: '#fee2e2', color: '#dc2626', padding: '10px 14px', borderRadius: 8, marginBottom: 14, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div style={{ background: '#dcfce7', color: '#16a34a', padding: '10px 14px', borderRadius: 8, marginBottom: 14, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Check size={16} />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSave}>
          {/* Customer & Table details */}
          <div style={{ background: 'var(--bg-main, #f8fafc)', padding: 14, borderRadius: 8, marginBottom: 16, border: '1px solid var(--border)' }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10, color: 'var(--text-main)' }}>
              Customer & Table Information
            </div>
            <div className="form-row-2col" style={{ gap: 12 }}>
              <div className="form-group" style={{ marginBottom: 8 }}>
                <label className="form-label" style={{ fontSize: 12 }}>Table Number *</label>
                <select
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  className="form-select"
                  style={{ fontSize: 13, padding: '6px 10px' }}
                  required
                >
                  <option value="">Select Table</option>
                  {tables.map((t) => (
                    <option key={t.id} value={t.table_number}>
                      Table #{t.table_number} ({t.name || `Table ${t.table_number}`})
                    </option>
                  ))}
                  {/* Keep original table number option if custom */}
                  {tableNumber && !tables.some((t) => String(t.table_number) === String(tableNumber)) && (
                    <option value={tableNumber}>Table #{tableNumber}</option>
                  )}
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 8 }}>
                <label className="form-label" style={{ fontSize: 12 }}>Customer Name</label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Table 1 Guest"
                  className="form-input"
                  style={{ fontSize: 13, padding: '6px 10px' }}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 8 }}>
                <label className="form-label" style={{ fontSize: 12 }}>Customer Phone</label>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. 012345678"
                  className="form-input"
                  style={{ fontSize: 13, padding: '6px 10px' }}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 8 }}>
                <label className="form-label" style={{ fontSize: 12 }}>Delivery Address / Location</label>
                <input
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="e.g. Street 2004, Phnom Penh"
                  className="form-input"
                  style={{ fontSize: 13, padding: '6px 10px' }}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 8 }}>
                <label className="form-label" style={{ fontSize: 12 }}>Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="form-select"
                  style={{ fontSize: 13, padding: '6px 10px' }}
                >
                  <option value="cash">Cash at Counter (CASH)</option>
                  <option value="bakong_khqr">Bakong KHQR</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 8 }}>
                <label className="form-label" style={{ fontSize: 12 }}>Payment Status</label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value)}
                  className="form-select"
                  style={{ fontSize: 13, padding: '6px 10px' }}
                >
                  <option value="unpaid">Unpaid</option>
                  <option value="paid">Paid</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 8 }}>
                <label className="form-label" style={{ fontSize: 12 }}>Order Workflow Status</label>
                <select
                  value={orderStatus}
                  onChange={(e) => setOrderStatus(e.target.value)}
                  className="form-select"
                  style={{ fontSize: 13, padding: '6px 10px' }}
                >
                  <option value="pending">Pending</option>
                  <option value="preparing">Preparing</option>
                  <option value="ready">Ready to Serve</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>
          </div>

          {/* Order Items Table */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>Order Items ({items.length})</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Edit quantities or remove items</div>
            </div>

            <div style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
              <table className="data-table" style={{ fontSize: 13, margin: 0 }}>
                <thead>
                  <tr style={{ background: 'var(--bg-main, #f8fafc)' }}>
                    <th>Item Name</th>
                    <th>Price</th>
                    <th style={{ width: 120 }}>Qty</th>
                    <th style={{ textAlign: 'right' }}>Total</th>
                    <th style={{ width: 40, textAlign: 'center' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => (
                    <tr key={`${it.productId}-${it.packagingId || 'default'}-${idx}`}>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {it.name_km ? it.name_km : it.productName}
                        </div>
                        {it.name_km && it.productName && it.productName !== it.name_km && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{it.productName}</div>
                        )}
                        {it.packagingName && (
                          <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>
                            Size: {it.packagingName}
                          </span>
                        )}
                      </td>
                      <td>{formatPrice(it.unitPrice)}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <button
                            type="button"
                            onClick={() => handleQuantityChange(idx, -1)}
                            className="btn btn-outline btn-sm"
                            style={{ padding: '2px 8px', fontSize: 12, height: 26, minWidth: 26 }}
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min="1"
                            value={it.quantity}
                            onChange={(e) => handleDirectQuantity(idx, e.target.value)}
                            style={{ width: 44, textAlign: 'center', fontSize: 13, padding: '2px 4px', border: '1px solid var(--border)', borderRadius: 4 }}
                          />
                          <button
                            type="button"
                            onClick={() => handleQuantityChange(idx, 1)}
                            className="btn btn-outline btn-sm"
                            style={{ padding: '2px 8px', fontSize: 12, height: 26, minWidth: 26 }}
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>
                        {formatPrice(it.subtotal)}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 4 }}
                          title="Remove item"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Add New Food / Drink from Catalog */}
          <div style={{ background: 'var(--bg-main, #f8fafc)', padding: 12, borderRadius: 8, marginBottom: 16, border: '1px dashed var(--border)' }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Plus size={15} color="var(--primary)" /> Add Food or Drink Item
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <select
                value={selectedCatalogId}
                onChange={(e) => {
                  setSelectedCatalogId(e.target.value);
                  setSelectedPackagingId('');
                }}
                className="form-select"
                style={{ flex: 2, minWidth: 180, fontSize: 13 }}
              >
                <option value="">-- Choose item to add --</option>
                {catalog.map((prod) => (
                  <option key={prod.id} value={prod.id}>
                    {prod.name_km ? `${prod.name_km} (${prod.name})` : prod.name} - {formatPrice(prod.price)}
                  </option>
                ))}
              </select>

              {/* Packaging select if product has packagings */}
              {selectedProdObj && selectedProdObj.packagings && selectedProdObj.packagings.length > 0 && (
                <select
                  value={selectedPackagingId}
                  onChange={(e) => setSelectedPackagingId(e.target.value)}
                  className="form-select"
                  style={{ flex: 1.5, minWidth: 140, fontSize: 13 }}
                >
                  <option value="">Default Portion</option>
                  {selectedProdObj.packagings.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.packaging_name} ({formatPrice(pkg.price)})
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={handleAddItem}
                disabled={!selectedCatalogId}
                className="btn btn-primary btn-sm"
                style={{ height: 38, padding: '0 16px' }}
              >
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          {/* Summary */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, marginBottom: 20 }}>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Subtotal: <strong>{formatPrice(subtotal)}</strong>
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent)' }}>
              Total: {formatPrice(totalAmount)}
            </div>
          </div>

          {/* Modal Actions */}
          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="btn btn-outline"
              style={{ minWidth: 100 }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn btn-primary"
              style={{ minWidth: 140 }}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
