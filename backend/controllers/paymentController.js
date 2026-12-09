const db = require('../config/database');
const { verifyBakongPayment, generateOrderKHQR } = require('../services/bakongService');
const { notifyPaymentSuccess, sendTelegramReceipt } = require('../services/telegramService');

/**
 * Verify Bakong KHQR Payment for an order
 * Secure server-side check with idempotency protection
 */
async function verifyOrderPayment(req, res) {
  const { orderNumber } = req.params;

  const conn = await db.getConnection();
  try {
    // 1. Fetch Order
    const [orderRows] = await conn.query('SELECT * FROM orders WHERE order_number = ? LIMIT 1', [orderNumber]);
    if (orderRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const order = orderRows[0];

    // Idempotency: If already paid, return immediately
    if (order.payment_status === 'paid') {
      return res.json({
        success: true,
        isPaid: true,
        message: 'Order has already been verified and paid.',
        order,
      });
    }

    // 2. Fetch latest payment attempt with MD5
    const [paymentRows] = await conn.query(
      'SELECT * FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1',
      [order.id]
    );

    if (paymentRows.length === 0 || !paymentRows[0].khqr_md5) {
      return res.status(400).json({
        success: false,
        message: 'No KHQR payment record found for this order.',
      });
    }

    const payment = paymentRows[0];

    // 3. Call Bakong API to verify
    const verification = await verifyBakongPayment({
      md5: payment.khqr_md5,
      expectedAmount: order.total_amount,
      expectedCurrency: order.currency,
    });

    if (!verification.verified) {
      return res.json({
        success: false,
        isPaid: false,
        message: verification.message || 'Payment has not been detected yet.',
      });
    }

    // 4. Update order and payment inside transaction
    await conn.beginTransaction();

    await conn.query(
      `UPDATE payments 
       SET status = 'success',
           transaction_hash = ?,
           raw_response = ?,
           paid_at = NOW()
       WHERE id = ?`,
      [
        verification.transactionHash,
        JSON.stringify(verification.rawResponse || {}),
        payment.id,
      ]
    );

    await conn.query(
      `UPDATE orders 
       SET payment_status = 'paid',
           order_status = CASE WHEN order_status = 'pending' THEN 'preparing' ELSE order_status END
       WHERE id = ?`,
      [order.id]
    );

    // Fetch updated order & items
    const [updatedOrders] = await conn.query('SELECT * FROM orders WHERE id = ?', [order.id]);
    const [items] = await conn.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
    const [settings] = await conn.query('SELECT * FROM shop_settings WHERE id = 1');

    await conn.commit();

    const updatedOrder = updatedOrders[0];
    const shopSettings = settings[0] || {};

    // 5. Fire Telegram notifications
    notifyPaymentSuccess(updatedOrder, verification, shopSettings).catch((err) =>
      console.error('Telegram payment alert error:', err.message)
    );
    sendTelegramReceipt(updatedOrder, items, shopSettings).catch((err) =>
      console.error('Telegram receipt error:', err.message)
    );

    res.json({
      success: true,
      isPaid: true,
      message: 'Payment verified successfully!',
      transactionHash: verification.transactionHash,
      order: updatedOrder,
    });
  } catch (error) {
    await conn.rollback();
    console.error('Verify payment error:', error);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    conn.release();
  }
}

/**
 * Regenerate KHQR for an unpaid order (if expired)
 */
async function regenerateKHQR(req, res) {
  const { orderNumber } = req.params;

  try {
    const [orders] = await db.query('SELECT * FROM orders WHERE order_number = ? LIMIT 1', [orderNumber]);
    if (orders.length === 0) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const order = orders[0];
    if (order.payment_status === 'paid') {
      return res.status(400).json({ success: false, message: 'Order is already paid.' });
    }

    const [settings] = await db.query('SELECT * FROM shop_settings WHERE id = 1');
    const shopSettings = settings[0] || {};

    const khqrResult = await generateOrderKHQR({
      orderNumber: order.order_number,
      amount: order.total_amount,
      currency: order.currency,
      shopSettings,
    });

    await db.query(
      `INSERT INTO payments (order_id, payment_method, khqr_md5, amount, currency, status)
       VALUES (?, 'bakong_khqr', ?, ?, ?, 'pending')`,
      [order.id, khqrResult.md5, order.total_amount, order.currency]
    );

    res.json({
      success: true,
      khqr: khqrResult,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = {
  verifyOrderPayment,
  regenerateKHQR,
};
