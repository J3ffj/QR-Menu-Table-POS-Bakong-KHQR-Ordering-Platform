const db = require('../config/database');
const { generateOrderNumber } = require('../utils/orderNumber');
const { generateOrderKHQR } = require('../services/bakongService');
const { notifyNewOrder } = require('../services/telegramService');
const { sendOrderReceiptEmail } = require('../services/emailService');

/**
 * Place a new Order (Customer)
 */
async function createOrder(req, res) {
  const {
    customerName,
    customerPhone,
    customerEmail,
    deliveryAddress,
    tableNumber,
    items,
    paymentMethod = 'bakong_khqr',
    customerNotes,
  } = req.body;

  if (!tableNumber || !String(tableNumber).trim()) {
    return res.status(400).json({
      success: false,
      message: 'Table number is required. Please select your number.',
    });
  }

  const finalTable = String(tableNumber).trim();
  let isOnlineOrder = 0;

  // Validate table existence and active status
  try {
    const [tableRows] = await db.query('SELECT * FROM `tables` WHERE table_number = ? LIMIT 1', [finalTable]);
    if (tableRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: `Table number "${finalTable}" does not exist. Please select a valid number.`,
      });
    }
    if (tableRows[0].status !== 'active') {
      return res.status(400).json({
        success: false,
        message: `Table number "${finalTable}" is currently inactive. Please choose an active number.`,
      });
    }
    if (tableRows[0].table_type === 'online') {
      isOnlineOrder = 1;
    }
  } catch (tableErr) {
    console.error('Table validation error:', tableErr);
  }

  // If online order, require phone number
  if (isOnlineOrder && (!customerPhone || !String(customerPhone).trim())) {
    return res.status(400).json({
      success: false,
      message: 'Phone number is required for online delivery orders.',
    });
  }

  const defaultGuestName = isOnlineOrder ? `Online Customer (${finalTable})` : `Table ${finalTable} Guest`;
  const finalName = customerName && String(customerName).trim() ? String(customerName).trim() : defaultGuestName;
  const finalPhone = customerPhone && String(customerPhone).trim() ? String(customerPhone).trim() : 'N/A';
  const finalAddress = deliveryAddress && String(deliveryAddress).trim() ? String(deliveryAddress).trim() : null;

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Cart is empty. Please select food items.',
    });
  }

  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    // 1. Fetch shop settings
    const [settingsRows] = await conn.query('SELECT * FROM shop_settings WHERE id = 1');
    const shopSettings = settingsRows[0] || {};
    const currency = shopSettings.currency || 'KHR';

    // Verify payment method against shop settings
    if (paymentMethod === 'cash' && shopSettings.cash_enabled === 0) {
      throw new Error('CASH payment method is currently disabled by the shop.');
    }
    if (paymentMethod === 'bakong_khqr' && shopSettings.khqr_enabled === 0) {
      throw new Error('Bakong KHQR payment method is currently disabled by the shop.');
    }

    // 2. Fetch and verify each product from DB to prevent client price tampering
    let subtotal = 0;
    const validatedItems = [];

    for (const item of items) {
      const [productRows] = await conn.query(
        'SELECT id, name, name_km, name_zh, price, is_available, has_packaging FROM products WHERE id = ?',
        [item.productId || item.id]
      );

      if (productRows.length === 0) {
        throw new Error(`Product with ID ${item.productId || item.id} no longer exists.`);
      }

      const product = productRows[0];
      if (!product.is_available) {
        throw new Error(`Item "${product.name}" is currently sold out / unavailable.`);
      }

      const qty = parseInt(item.quantity, 10) || 1;
      let unitPrice = parseFloat(product.price);
      let packagingId = null;
      let packagingName = null;
      let unitsPerPackage = 1;
      let finalItemName = product.name;

      // If packaging option is selected (e.g. for beer/drinks or portion sizes)
      const requestedPackagingId = item.packagingId || item.packaging_id;
      if (requestedPackagingId) {
        const [pkgRows] = await conn.query(
          'SELECT id, packaging_name, units_per_package, price, is_available FROM product_packagings WHERE id = ? AND product_id = ?',
          [requestedPackagingId, product.id]
        );

        if (pkgRows.length > 0) {
          const pkg = pkgRows[0];
          if (!pkg.is_available) {
            throw new Error(`Packaging option "${pkg.packaging_name}" for "${product.name}" is currently unavailable.`);
          }
          packagingId = pkg.id;
          packagingName = pkg.packaging_name;
          unitsPerPackage = pkg.units_per_package;
          unitPrice = parseFloat(pkg.price);
          finalItemName = `${product.name} (${pkg.packaging_name})`;
        }
      }

      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;

      validatedItems.push({
        productId: product.id,
        product_id: product.id,
        packagingId,
        packaging_id: packagingId,
        packagingName,
        packaging_name: packagingName,
        unitsPerPackage,
        units_per_package: unitsPerPackage,
        productName: finalItemName,
        product_name: finalItemName,
        name: product.name,
        name_km: product.name_km || null,
        name_zh: product.name_zh || null,
        unitPrice,
        unit_price: unitPrice,
        price: unitPrice,
        quantity: qty,
        subtotal: lineTotal,
        sub_total: lineTotal,
      });
    }

    const totalAmount = subtotal; // Can add tax or discount logic here if needed

    // 3. Find or register customer if phone is provided
    let customerId = null;
    if (finalPhone !== 'N/A') {
      const [custRows] = await conn.query('SELECT id FROM customers WHERE phone = ? LIMIT 1', [finalPhone]);
      if (custRows.length > 0) {
        customerId = custRows[0].id;
        await conn.query('UPDATE customers SET name = ? WHERE id = ?', [finalName, customerId]);
      } else {
        const [newCust] = await conn.query('INSERT INTO customers (name, phone) VALUES (?, ?)', [
          finalName,
          finalPhone,
        ]);
        customerId = newCust.insertId;
      }
    }

    // 4. Generate unique order number
    const orderNumber = generateOrderNumber();

    // 5. Insert Order
    const [orderResult] = await conn.query(
      `INSERT INTO orders 
        (order_number, customer_id, customer_name, customer_phone, table_number, subtotal, total_amount, currency, order_status, payment_status, payment_method, customer_notes, delivery_address, is_online_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'unpaid', ?, ?, ?, ?)`,
      [
        orderNumber,
        customerId,
        finalName,
        finalPhone,
        finalTable,
        subtotal,
        totalAmount,
        currency,
        paymentMethod,
        customerNotes || null,
        finalAddress,
        isOnlineOrder,
      ]
    );

    const orderId = orderResult.insertId;

    // 6. Insert Order Items (with packaging details and multilingual names)
    for (const item of validatedItems) {
      await conn.query(
        `INSERT INTO order_items (order_id, product_id, packaging_id, product_name, name_km, name_zh, packaging_name, units_per_package, package_count, unit_price, quantity, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          item.productId,
          item.packagingId,
          item.productName,
          item.name_km || null,
          item.name_zh || null,
          item.packagingName,
          item.unitsPerPackage,
          item.quantity,
          item.unitPrice,
          item.quantity,
          item.subtotal,
        ]
      );
    }

    // 7. If Bakong KHQR, generate code and create initial payment record
    let khqrResult = null;
    if (paymentMethod === 'bakong_khqr') {
      khqrResult = await generateOrderKHQR({
        orderNumber,
        amount: totalAmount,
        currency,
        shopSettings,
      });

      await conn.query(
        `INSERT INTO payments (order_id, payment_method, khqr_md5, amount, currency, status)
         VALUES (?, 'bakong_khqr', ?, ?, ?, 'pending')`,
        [orderId, khqrResult.md5, totalAmount, currency]
      );
    }

    await conn.commit();

    const createdOrder = {
      id: orderId,
      order_number: orderNumber,
      customer_name: finalName,
      customer_phone: finalPhone,
      table_number: finalTable,
      subtotal,
      total_amount: totalAmount,
      currency,
      order_status: 'pending',
      payment_status: 'unpaid',
      payment_method: paymentMethod,
      customer_notes: customerNotes,
      delivery_address: finalAddress,
      is_online_order: isOnlineOrder,
      created_at: new Date(),
    };

    // 8. Fire-and-forget Telegram & Email Notification
    notifyNewOrder(createdOrder, validatedItems, shopSettings).catch((err) =>
      console.error('Telegram notification error:', err.message)
    );

    if (customerEmail) {
      sendOrderReceiptEmail({
        toEmail: customerEmail,
        order: createdOrder,
        items: validatedItems,
        shopSettings,
      }).catch((err) => console.error('Receipt email error:', err.message));
    }

    const trackingEnabled = paymentMethod === 'bakong_khqr' && (shopSettings.khqr_tracking_enabled !== 0);

    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      order: createdOrder,
      items: validatedItems,
      khqr: khqrResult,
      trackingEnabled,
      isCashOrder: paymentMethod === 'cash',
    });
  } catch (error) {
    await conn.rollback();
    console.error('Create order error:', error);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    conn.release();
  }
}

/**
 * Get all orders (Admin) with filtering & search
 */
async function getAllOrders(req, res) {
  const { status, paymentStatus, search, date, tableNumber, limit = 50, page = 1 } = req.query;

  try {
    let sql = `
      SELECT o.*,
             (SELECT COALESCE(SUM(quantity), 0) FROM order_items WHERE order_id = o.id) as item_count,
             (SELECT khqr_md5 FROM payments WHERE order_id = o.id ORDER BY id DESC LIMIT 1) as khqr_md5
      FROM orders o
      WHERE 1=1
    `;
    const params = [];

    if (status && status !== 'all') {
      sql += ' AND o.order_status = ?';
      params.push(status);
    }

    if (paymentStatus && paymentStatus !== 'all') {
      sql += ' AND o.payment_status = ?';
      params.push(paymentStatus);
    }

    if (tableNumber && tableNumber !== 'all') {
      sql += ' AND o.table_number = ?';
      params.push(tableNumber);
    }

    if (date) {
      sql += ' AND DATE(o.created_at) = ?';
      params.push(date);
    }

    if (search) {
      sql += ' AND (o.order_number LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ? OR o.table_number LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    sql += ' ORDER BY o.id DESC';

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    sql += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit, 10), offset);

    const [orders] = await db.query(sql, params);

    // Get total count for pagination
    const [countResult] = await db.query('SELECT COUNT(*) as total FROM orders');

    res.json({
      success: true,
      orders,
      total: countResult[0].total,
      page: parseInt(page, 10),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Get single order details with items (Customer Tracking & Admin)
 */
async function getOrderByNumber(req, res) {
  const { orderNumber } = req.params;

  try {
    const [orders] = await db.query('SELECT * FROM orders WHERE order_number = ? LIMIT 1', [orderNumber]);
    if (orders.length === 0) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const order = orders[0];
    const [items] = await db.query(
      `SELECT oi.*, p.image_url,
              COALESCE(oi.name_km, p.name_km) AS name_km,
              COALESCE(oi.name_zh, p.name_zh) AS name_zh,
              COALESCE(p.name, oi.product_name) AS english_name
       FROM order_items oi 
       LEFT JOIN products p ON oi.product_id = p.id 
       WHERE oi.order_id = ?`,
      [order.id]
    );

    const [payments] = await db.query(
      'SELECT id, payment_method, transaction_hash, khqr_md5, amount, currency, status, paid_at FROM payments WHERE order_id = ? ORDER BY id DESC',
      [order.id]
    );

    const [settings] = await db.query('SELECT shop_name, phone, address, email, shop_logo FROM shop_settings WHERE id = 1');

    res.json({
      success: true,
      order,
      items,
      payments,
      shopSettings: settings[0] || {},
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Get single order details by internal ID (Admin)
 */
async function getOrderById(req, res) {
  const { id } = req.params;

  try {
    const [orders] = await db.query('SELECT * FROM orders WHERE id = ? LIMIT 1', [id]);
    if (orders.length === 0) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const order = orders[0];
    const [items] = await db.query(
      `SELECT oi.*, p.image_url,
              COALESCE(oi.name_km, p.name_km) AS name_km,
              COALESCE(oi.name_zh, p.name_zh) AS name_zh,
              COALESCE(p.name, oi.product_name) AS english_name
       FROM order_items oi 
       LEFT JOIN products p ON oi.product_id = p.id 
       WHERE oi.order_id = ?`,
      [order.id]
    );

    const [payments] = await db.query(
      'SELECT id, payment_method, transaction_hash, khqr_md5, amount, currency, status, paid_at FROM payments WHERE order_id = ? ORDER BY id DESC',
      [order.id]
    );

    const [settings] = await db.query('SELECT shop_name, phone, address, email, shop_logo FROM shop_settings WHERE id = 1');

    res.json({
      success: true,
      order,
      items,
      payments,
      shopSettings: settings[0] || {},
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Update Order Workflow Status (Admin)
 */
async function updateOrderStatus(req, res) {
  const { id } = req.params;
  const { orderStatus } = req.body;

  const validStatuses = ['pending', 'preparing', 'ready', 'completed', 'cancelled'];
  if (!validStatuses.includes(orderStatus)) {
    return res.status(400).json({ success: false, message: 'Invalid order status' });
  }

  try {
    const [existing] = await db.query('SELECT * FROM orders WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (orderStatus === 'cancelled') {
      await db.query("UPDATE orders SET order_status = 'cancelled', payment_status = 'cancelled' WHERE id = ?", [id]);
    } else {
      await db.query('UPDATE orders SET order_status = ? WHERE id = ?', [orderStatus, id]);
    }

    res.json({
      success: true,
      message: `Order status updated to ${orderStatus}`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Mark order as Cash Paid or Refunded (Admin)
 */
async function updatePaymentStatus(req, res) {
  const { id } = req.params;
  const { paymentStatus } = req.body;

  const validStatuses = ['unpaid', 'paid', 'failed', 'cancelled'];
  if (!validStatuses.includes(paymentStatus)) {
    return res.status(400).json({ success: false, message: 'Invalid payment status' });
  }

  try {
    if (paymentStatus === 'paid') {
      // When marked as paid in Payment Status Controller, automatically change Workflow Status to completed
      await db.query(
        "UPDATE orders SET payment_status = 'paid', order_status = 'completed' WHERE id = ?",
        [id]
      );
    } else if (paymentStatus === 'cancelled') {
      // When marked as cancelled in Payment Status Controller, automatically change Workflow Status to cancelled
      await db.query(
        "UPDATE orders SET payment_status = 'cancelled', order_status = 'cancelled' WHERE id = ?",
        [id]
      );
    } else {
      await db.query('UPDATE orders SET payment_status = ? WHERE id = ?', [paymentStatus, id]);
    }
    res.json({
      success: true,
      message: `Payment status updated to ${paymentStatus}${paymentStatus === 'paid' ? ' and workflow status changed to completed' : paymentStatus === 'cancelled' ? ' and workflow status changed to cancelled' : ''}`,
      orderStatus: paymentStatus === 'paid' ? 'completed' : paymentStatus === 'cancelled' ? 'cancelled' : undefined,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Edit Full Order (Admin Only)
 * Allows updating items, quantities, customer details, table number, payment method and status.
 * Automatically recalculates subtotal and total, keeping original order number and created_at timestamp.
 */
async function updateOrderFull(req, res) {
  const { id } = req.params;
  const {
    customerName,
    customerPhone,
    deliveryAddress,
    tableNumber,
    items,
    paymentMethod,
    paymentStatus,
    orderStatus,
    customerNotes,
  } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Order must contain at least one item.',
    });
  }

  const conn = await db.getConnection();
  try {
    const [existingOrders] = await conn.query('SELECT * FROM orders WHERE id = ? LIMIT 1', [id]);
    if (existingOrders.length === 0) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    const existingOrder = existingOrders[0];

    const finalTable = tableNumber !== undefined && String(tableNumber).trim() !== ''
      ? String(tableNumber).trim()
      : existingOrder.table_number;

    const finalName = customerName !== undefined && String(customerName).trim() !== ''
      ? String(customerName).trim()
      : existingOrder.customer_name;

    const finalPhone = customerPhone !== undefined && String(customerPhone).trim() !== ''
      ? String(customerPhone).trim()
      : existingOrder.customer_phone;

    const finalPaymentMethod = paymentMethod || existingOrder.payment_method;
    const finalPaymentStatus = paymentStatus || existingOrder.payment_status;
    let finalOrderStatus = orderStatus || existingOrder.order_status;

    if (finalPaymentStatus === 'paid' && finalOrderStatus === 'pending') {
      finalOrderStatus = 'completed';
    } else if (finalPaymentStatus === 'cancelled') {
      finalOrderStatus = 'cancelled';
    }

    // Recalculate each item and validate pricing
    let subtotal = 0;
    const validatedItems = [];

    for (const item of items) {
      const prodId = item.productId || item.product_id || item.id;
      const [productRows] = await conn.query(
        'SELECT id, name, name_km, name_zh, price FROM products WHERE id = ?',
        [prodId]
      );

      if (productRows.length === 0) {
        throw new Error(`Product ID ${prodId} not found in database.`);
      }

      const product = productRows[0];
      const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
      let unitPrice = item.unitPrice !== undefined ? parseFloat(item.unitPrice) : parseFloat(product.price);
      let packagingId = item.packagingId || item.packaging_id || null;
      let packagingName = item.packagingName || item.packaging_name || null;
      let unitsPerPackage = item.unitsPerPackage || item.units_per_package || 1;
      let finalItemName = product.name;

      if (packagingId) {
        const [pkgRows] = await conn.query(
          'SELECT id, packaging_name, units_per_package, price FROM product_packagings WHERE id = ? AND product_id = ?',
          [packagingId, product.id]
        );
        if (pkgRows.length > 0) {
          const pkg = pkgRows[0];
          packagingName = pkg.packaging_name;
          unitsPerPackage = pkg.units_per_package;
          if (item.unitPrice === undefined) {
            unitPrice = parseFloat(pkg.price);
          }
          finalItemName = `${product.name} (${pkg.packaging_name})`;
        }
      }

      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;

      validatedItems.push({
        productId: product.id,
        packagingId,
        packagingName,
        unitsPerPackage,
        productName: finalItemName,
        name_km: item.name_km || product.name_km || null,
        name_zh: item.name_zh || product.name_zh || null,
        unitPrice,
        quantity: qty,
        subtotal: lineTotal,
      });
    }

    const totalAmount = subtotal;

    let finalIsOnline = existingOrder.is_online_order;
    const [tableRows] = await conn.query('SELECT table_type FROM `tables` WHERE table_number = ? LIMIT 1', [finalTable]);
    if (tableRows.length > 0 && tableRows[0].table_type === 'online') {
      finalIsOnline = 1;
    } else if (finalTable.toUpperCase() === 'O' || finalTable.toLowerCase() === 'online') {
      finalIsOnline = 1;
    }

    const finalDeliveryAddress = deliveryAddress !== undefined
      ? (String(deliveryAddress).trim() || null)
      : existingOrder.delivery_address;

    await conn.beginTransaction();

    // 1. Update the Order record in MySQL (keeps order_number and created_at intact!)
    await conn.query(
      `UPDATE orders 
       SET customer_name = ?,
           customer_phone = ?,
           table_number = ?,
           subtotal = ?,
           total_amount = ?,
           payment_method = ?,
           payment_status = ?,
           order_status = ?,
           customer_notes = COALESCE(?, customer_notes),
           delivery_address = ?,
           is_online_order = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        finalName,
        finalPhone,
        finalTable,
        subtotal,
        totalAmount,
        finalPaymentMethod,
        finalPaymentStatus,
        finalOrderStatus,
        customerNotes !== undefined ? customerNotes : null,
        finalDeliveryAddress,
        finalIsOnline,
        id,
      ]
    );

    // 2. Replace order_items cleanly
    await conn.query('DELETE FROM order_items WHERE order_id = ?', [id]);

    for (const item of validatedItems) {
      await conn.query(
        `INSERT INTO order_items (order_id, product_id, packaging_id, product_name, name_km, name_zh, packaging_name, units_per_package, package_count, unit_price, quantity, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          item.productId,
          item.packagingId,
          item.productName,
          item.name_km,
          item.name_zh,
          item.packagingName,
          item.unitsPerPackage,
          item.quantity,
          item.unitPrice,
          item.quantity,
          item.subtotal,
        ]
      );
    }

    await conn.commit();

    // Fetch the fresh updated order
    const [updatedOrderRows] = await conn.query('SELECT * FROM orders WHERE id = ?', [id]);
    const [updatedItemsRows] = await conn.query('SELECT * FROM order_items WHERE order_id = ?', [id]);

    res.json({
      success: true,
      message: 'Order updated successfully',
      order: updatedOrderRows[0],
      items: updatedItemsRows,
    });
  } catch (error) {
    await conn.rollback();
    console.error('Update order full error:', error);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    conn.release();
  }
}

module.exports = {
  createOrder,
  getAllOrders,
  getOrderByNumber,
  getOrderById,
  updateOrderStatus,
  updatePaymentStatus,
  updateOrderFull,
};
