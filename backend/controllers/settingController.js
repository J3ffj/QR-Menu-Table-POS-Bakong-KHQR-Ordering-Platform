const db = require('../config/database');
const { generateStaticShopKHQR } = require('../services/bakongService');
const QRCode = require('qrcode');
const path = require('path');
const fs = require('fs');

/**
 * Get Shop Settings
 */
async function getSettings(req, res) {
  const isAdmin = req.query.admin === 'true';

  try {
    const [rows] = await db.query('SELECT * FROM shop_settings WHERE id = 1');
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Settings not found' });
    }

    const settings = rows[0];

    // Mask sensitive keys for non-admin customer requests
    if (!isAdmin) {
      delete settings.telegram_bot_token;
      delete settings.telegram_chat_id;
    }

    res.json({ success: true, settings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Update Shop Settings (Admin)
 */
async function updateSettings(req, res) {
  const {
    shopName,
    phone,
    email,
    telegram,
    telegram2,
    address,
    currency,
    exchangeRateKhr,
    telegramBotToken,
    telegramChatId,
    bakongAccountId,
    bakongMerchantName,
    bakongMerchantCity,
    dailyReportTime,
    dailyExpenses,
    // Customer information toggles
    customerNameEnabled,
    customerPhoneEnabled,
    customerEmailEnabled,
    // Payment method toggles
    cashEnabled,
    khqrEnabled,
    defaultPaymentMethod,
    // Order tracking toggles
    khqrTrackingEnabled,
  } = req.body;

  try {
    const [existing] = await db.query('SELECT * FROM shop_settings WHERE id = 1');
    const current = existing[0] || {};

    // Validate payment method toggles: At least one must be enabled!
    const newCash = cashEnabled !== undefined ? (cashEnabled == '1' || cashEnabled === true ? 1 : 0) : current.cash_enabled;
    const newKhqr = khqrEnabled !== undefined ? (khqrEnabled == '1' || khqrEnabled === true ? 1 : 0) : current.khqr_enabled;

    if (newCash === 0 && newKhqr === 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot disable all payment methods. At least one (CASH or Bakong KHQR) must remain enabled.',
      });
    }

    // Default payment method validation
    let finalDefaultMethod = defaultPaymentMethod || current.default_payment_method || 'cash';
    if (newCash === 0 && finalDefaultMethod === 'cash') finalDefaultMethod = 'bakong_khqr';
    if (newKhqr === 0 && finalDefaultMethod === 'bakong_khqr') finalDefaultMethod = 'cash';

    let logoUrl = current.shop_logo;
    if (req.file) {
      logoUrl = `/uploads/settings/${req.file.filename}`;
      if (current.shop_logo && current.shop_logo.startsWith('/uploads/')) {
        const oldPath = path.join(__dirname, '..', current.shop_logo);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
    }

    await db.query(
      `UPDATE shop_settings SET
        shop_name = COALESCE(?, shop_name),
        shop_logo = ?,
        phone = COALESCE(?, phone),
        email = COALESCE(?, email),
        telegram = ?,
        telegram2 = ?,
        address = COALESCE(?, address),
        customer_name_enabled = COALESCE(?, customer_name_enabled),
        customer_phone_enabled = COALESCE(?, customer_phone_enabled),
        customer_email_enabled = COALESCE(?, customer_email_enabled),
        currency = COALESCE(?, currency),
        cash_enabled = ?,
        khqr_enabled = ?,
        default_payment_method = ?,
        khqr_tracking_enabled = COALESCE(?, khqr_tracking_enabled),
        exchange_rate_khr = COALESCE(?, exchange_rate_khr),
        telegram_bot_token = COALESCE(?, telegram_bot_token),
        telegram_chat_id = COALESCE(?, telegram_chat_id),
        bakong_account_id = ?,
        bakong_merchant_name = ?,
        bakong_merchant_city = ?,
        daily_report_time = COALESCE(?, daily_report_time),
        daily_expenses = COALESCE(?, daily_expenses)
      WHERE id = 1`,
      [
        shopName || null,
        logoUrl,
        phone || null,
        email || null,
        telegram !== undefined ? (telegram ? String(telegram).trim() : null) : current.telegram,
        telegram2 !== undefined ? (telegram2 ? String(telegram2).trim() : null) : current.telegram2,
        address || null,
        customerNameEnabled !== undefined ? (customerNameEnabled == '1' || customerNameEnabled === true ? 1 : 0) : null,
        customerPhoneEnabled !== undefined ? (customerPhoneEnabled == '1' || customerPhoneEnabled === true ? 1 : 0) : null,
        customerEmailEnabled !== undefined ? (customerEmailEnabled == '1' || customerEmailEnabled === true ? 1 : 0) : null,
        currency || null,
        newCash,
        newKhqr,
        finalDefaultMethod,
        khqrTrackingEnabled !== undefined ? (khqrTrackingEnabled == '1' || khqrTrackingEnabled === true ? 1 : 0) : null,
        exchangeRateKhr ? parseFloat(exchangeRateKhr) : null,
        telegramBotToken || null,
        telegramChatId || null,
        bakongAccountId !== undefined ? (bakongAccountId ? String(bakongAccountId).trim() : null) : current.bakong_account_id,
        bakongMerchantName !== undefined ? (bakongMerchantName ? String(bakongMerchantName).trim() : null) : current.bakong_merchant_name,
        bakongMerchantCity !== undefined ? (bakongMerchantCity ? String(bakongMerchantCity).trim() : null) : current.bakong_merchant_city,
        dailyReportTime || null,
        dailyExpenses !== undefined ? parseFloat(dailyExpenses) : null,
      ]
    );

    res.json({ success: true, message: 'Shop settings updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Generate Menu Access QR Code for Tables or Shop Counter
 */
async function generateMenuQRCode(req, res) {
  const { tableNumber = '1', clientUrl } = req.query;
  const baseUrl = clientUrl || process.env.CLIENT_URL || 'http://localhost:5173';
  const menuUrl = `${baseUrl}/?table=${encodeURIComponent(tableNumber)}`;

  try {
    const qrDataUrl = await QRCode.toDataURL(menuUrl, {
      width: 400,
      margin: 2,
      color: {
        dark: '#1e293b',
        light: '#ffffff',
      },
    });

    res.json({
      success: true,
      tableNumber,
      targetUrl: menuUrl,
      qrImage: qrDataUrl,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Get or generate Static Shop Bakong KHQR
 */
async function getBakongKHQR(req, res) {
  try {
    const [rows] = await db.query('SELECT * FROM shop_settings WHERE id = 1');
    const settings = rows[0] || {};

    const accountId = settings.bakong_account_id || process.env.BAKONG_ACCOUNT_ID || 'bongpoun@devb';
    const merchantName = settings.bakong_merchant_name || settings.shop_name || 'BONG POUN LAOR 168';
    const merchantCity = settings.bakong_merchant_city || 'Phnom Penh';
    const currency = settings.currency || 'KHR';

    const result = await generateStaticShopKHQR({
      bakong_account_id: accountId,
      bakong_merchant_name: merchantName,
      bakong_merchant_city: merchantCity,
      currency,
    });

    res.json({
      success: true,
      qrImage: result.qrImage,
      qrString: result.qrString,
      md5: result.md5,
      accountId,
      merchantName,
      merchantCity,
      currency,
    });
  } catch (error) {
    console.error('Bakong KHQR generation error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Convert entire menu & shop currency between USD and KHR (Admin)
 */
async function convertShopCurrency(req, res) {
  const { targetCurrency, exchangeRate } = req.body;
  const target = String(targetCurrency || 'KHR').toUpperCase();
  const rate = parseFloat(exchangeRate) || 4000;

  if (target !== 'USD' && target !== 'KHR') {
    return res.status(400).json({ success: false, message: 'targetCurrency must be USD or KHR' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [settingsRows] = await conn.query('SELECT currency, exchange_rate_khr FROM shop_settings WHERE id = 1');
    const currentCurrency = (settingsRows[0]?.currency || 'KHR').toUpperCase();

    if (currentCurrency === target) {
      await conn.rollback();
      return res.json({ success: true, message: `System is already in ${target}. No conversion needed.` });
    }

    if (target === 'KHR') {
      // Converting from USD to KHR: multiply by rate and round to whole Riel
      await conn.query('UPDATE products SET price = ROUND(price * ?), currency = ?', [rate, 'KHR']);
      await conn.query('UPDATE product_packagings SET price = ROUND(price * ?)', [rate]);
      await conn.query('UPDATE shop_settings SET currency = ?, exchange_rate_khr = ? WHERE id = 1', ['KHR', rate]);
    } else {
      // Converting from KHR to USD: divide by rate and round to 2 decimal places
      await conn.query('UPDATE products SET price = ROUND(price / ?, 2), currency = ?', [rate, 'USD']);
      await conn.query('UPDATE product_packagings SET price = ROUND(price / ?, 2)', [rate]);
      await conn.query('UPDATE shop_settings SET currency = ?, exchange_rate_khr = ? WHERE id = 1', ['USD', rate]);
    }

    await conn.commit();
    res.json({
      success: true,
      message: `Successfully converted entire shop currency to ${target} at rate 1 USD = ${rate} KHR.`,
      currency: target,
      exchangeRate: rate,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
}

module.exports = {
  getSettings,
  updateSettings,
  generateMenuQRCode,
  getBakongKHQR,
  convertShopCurrency,
};
