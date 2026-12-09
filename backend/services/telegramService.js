const axios = require('axios');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

/**
 * Send a message via Telegram Bot API
 */
async function sendTelegramMessage(text, customToken = null, customChatId = null) {
  const token = customToken || process.env.TELEGRAM_BOT_TOKEN;
  const chatId = customChatId || process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.log('[TelegramService] Bot token or chat ID not set. Skipping Telegram notification.');
    return false;
  }

  try {
    const url = `https://api.telegram.org/bot${token}/sendMessage`;
    await axios.post(url, {
      chat_id: chatId,
      text: text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    });
    return true;
  } catch (error) {
    console.error('[TelegramService] Failed to send message:', error.response?.data || error.message);
    return false;
  }
}

/**
 * Helper to build the exact thermal-style receipt card matching user's design
 */
function buildReceiptCard(order, items, shopSettings = null, overrideStatus = null) {
  const shopName = (shopSettings?.shop_name || 'KHMER TASTE KITCHEN').trim().toUpperCase();
  const currency = (order.currency || shopSettings?.currency || 'KHR').toUpperCase();
  const isKhr = currency === 'KHR';
  const currencySymbol = isKhr ? '៛' : '$';
  const formatMoney = (val) => isKhr ? `៛${Math.round(val || 0).toLocaleString('en-US')}` : `$${(parseFloat(val) || 0).toFixed(2)}`;
  const width = 36;
  const sepDouble = '='.repeat(width);
  const sepSingle = '-'.repeat(width);

  const center = (text) => {
    const clean = String(text || '');
    const pad = Math.max(0, Math.floor((width - clean.length) / 2));
    return ' '.repeat(pad) + clean;
  };

  const padRight = (str, len) => {
    const s = String(str || '');
    return s.length >= len ? s : s + ' '.repeat(len - s.length);
  };

  const padLeft = (str, len) => {
    const s = String(str || '');
    return s.length >= len ? s : ' '.repeat(len - s.length) + s;
  };

  const dateStr = new Date(order.created_at || Date.now()).toLocaleString('en-US', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const isOnline = Boolean(
    order.is_online_order == 1 ||
    order.is_online_order === true ||
    (order.delivery_address && String(order.delivery_address).trim()) ||
    String(order.table_number).toUpperCase() === 'O' ||
    String(order.table_number).toLowerCase().includes('online')
  );

  const rawPhone = order.customer_phone && order.customer_phone !== 'N/A' ? String(order.customer_phone).trim() : '';
  const custName = order.customer_name || (isOnline ? 'Online Customer' : 'Guest');
  let phoneVal = '';
  if (rawPhone) {
    phoneVal = rawPhone.startsWith('(') ? ` ${rawPhone}` : ` (${rawPhone})`;
  }
  const custLine = `Cust   : ${custName}${phoneVal}`;
  const phoneLine = isOnline && rawPhone ? `Phone  : ${rawPhone}` : null;
  const addressLine = order.delivery_address && String(order.delivery_address).trim() ? `Address: ${String(order.delivery_address).trim()}` : null;
  const typeLine = isOnline ? 'Type   : 🛵 ONLINE ORDER (កម្ម៉ង់អនឡាញ)' : null;
  const tableDisplay = isOnline ? `${order.table_number} [Online]` : order.table_number;

  // Column header: ITEM (22 chars) + QTY (5 chars) + TOTAL (9 chars) = 36 total
  const headerCols = padRight('ITEM', 22) + padRight('QTY', 5) + padLeft('TOTAL', 9);

  const formattedItems = (items || []).map((item) => {
    // Resolve names in Khmer and Chinese, fallback to English
    const nameEn = item.product_name || item.productName || item.name || '';
    const nameKm = item.name_km || item.product_name_km || '';
    const nameZh = item.name_zh || item.product_name_zh || '';
    const pkg = item.packaging_name || item.packagingName;
    // Prefer Khmer, then Chinese, then English. If both Khmer and Chinese exist, combine them.
    let baseName = '';
    if (nameKm && nameZh) {
      baseName = `${nameKm} | ${nameZh}`;
    } else if (nameKm) {
      baseName = nameKm;
    } else if (nameZh) {
      baseName = nameZh;
    } else {
      baseName = nameEn;
    }
    const displayName = pkg ? `${baseName} [${pkg}]` : baseName;

    // Quantity
    const qty = parseInt(item.quantity !== undefined ? item.quantity : (item.qty || 1), 10) || 1;
    const qtyStr = `x${qty}`;

    // Price
    const unitPrice = parseFloat(
      item.unit_price !== undefined ? item.unit_price : (item.unitPrice !== undefined ? item.unitPrice : (item.price || 0))
    ) || 0;
    const subtotal = parseFloat(
      item.subtotal !== undefined ? item.subtotal : (item.sub_total !== undefined ? item.sub_total : (unitPrice * qty))
    ) || (unitPrice * qty);
    const priceStr = formatMoney(subtotal);

    const itemLine = padRight(displayName.slice(0, 21), 22) + padRight(qtyStr, 5) + padLeft(priceStr, 9);
    if (qty > 1) {
      const eaStr = `  └─ (${formatMoney(unitPrice)} ea)`;
      return `${itemLine}\n${eaStr}`;
    }
    return itemLine;
  }).join('\n');

  const subtotalNum = parseFloat(order.subtotal || order.total_amount || 0) || 0;
  const totalNum = parseFloat(order.total_amount || 0) || 0;
  const subtotalStr = formatMoney(subtotalNum);
  const totalStr = formatMoney(totalNum);

  const paymentMethod = (order.payment_method || 'CASH').toUpperCase();
  const paymentStatus = (overrideStatus || order.payment_status || 'UNPAID').toUpperCase();

  const lines = [
    '<pre>',
    sepDouble,
    center(shopName),
    center('OFFICIAL RECEIPT'),
    sepDouble,
    `Order #: ${order.order_number}`,
    ...(typeLine ? [typeLine] : []),
    `Table  : ${tableDisplay}`,
    `Date   : ${dateStr}`,
    custLine,
    ...(addressLine ? [addressLine] : []),
    sepSingle,
    headerCols,
    sepSingle,
    formattedItems,
    sepSingle,
    padRight('Subtotal:', 23) + subtotalStr,
    padRight('TOTAL:', 23) + totalStr,
    padRight('Payment Method:', 23) + paymentMethod,
    padRight('Payment Status:', 23) + paymentStatus,
    sepDouble,
    center(isOnline ? 'Thank you for your order!' : 'Thank you for your visit!'),
    sepDouble,
    '</pre>',
  ];

  return lines.join('\n');
}

/**
 * Format and send new order receipt notification
 */
async function notifyNewOrder(order, items, shopSettings = null) {
  const token = shopSettings?.telegram_bot_token || process.env.TELEGRAM_BOT_TOKEN;
  const chatId = shopSettings?.telegram_chat_id || process.env.TELEGRAM_CHAT_ID;

  const receipt = buildReceiptCard(order, items, shopSettings);
  return sendTelegramMessage(receipt, token, chatId);
}

/**
 * Send notification when payment succeeds
 */
async function notifyPaymentSuccess(order, payment, shopSettings = null) {
  const token = shopSettings?.telegram_bot_token || process.env.TELEGRAM_BOT_TOKEN;
  const chatId = shopSettings?.telegram_chat_id || process.env.TELEGRAM_CHAT_ID;

  // Send receipt with confirmed PAID status
  const receipt = buildReceiptCard(order, order.items || [], shopSettings, 'PAID');
  return sendTelegramMessage(receipt, token, chatId);
}

/**
 * Send formal digital receipt to Telegram
 */
async function sendTelegramReceipt(order, items, shopSettings = null) {
  const token = shopSettings?.telegram_bot_token || process.env.TELEGRAM_BOT_TOKEN;
  const chatId = shopSettings?.telegram_chat_id || process.env.TELEGRAM_CHAT_ID;

  const receipt = buildReceiptCard(order, items, shopSettings, 'PAID');
  return sendTelegramMessage(receipt, token, chatId);
}

module.exports = {
  sendTelegramMessage,
  notifyNewOrder,
  notifyPaymentSuccess,
  sendTelegramReceipt,
  buildReceiptCard,
};
