const nodemailer = require('nodemailer');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

function createTransporter() {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = parseInt(process.env.SMTP_PORT, 10) || 587;
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASSWORD;

  if (!user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

/**
 * Send order confirmation and digital receipt
 */
async function sendOrderReceiptEmail({ toEmail, order, items, shopSettings }) {
  const transporter = createTransporter();
  if (!transporter) {
    console.log('[EmailService] SMTP credentials not set. Skipping receipt email.');
    return false;
  }

  const shopName = shopSettings?.shop_name || 'Khmer Taste Kitchen';
  const isKhr = (order.currency || 'KHR').toUpperCase() === 'KHR';
  const formatMoney = (val) => isKhr ? `៛${Math.round(val || 0).toLocaleString('en-US')}` : `$${(parseFloat(val) || 0).toFixed(2)}`;

  const rows = items
    .map(
      (item) => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #eee;">${item.product_name}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">${formatMoney(item.unit_price)}</td>
        <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">${formatMoney(item.subtotal)}</td>
      </tr>
    `
    )
    .join('');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
      <h2 style="color: #d97706; text-align: center; margin-bottom: 5px;">${shopName}</h2>
      <p style="text-align: center; color: #666; margin-top: 0;">Official Order Receipt</p>
      <hr style="border: none; border-top: 1px dashed #ccc; margin: 20px 0;">

      <table style="width: 100%; margin-bottom: 15px; font-size: 14px;">
        <tr>
          <td><strong>Order #:</strong> ${order.order_number}</td>
          <td style="text-align: right;"><strong>Table:</strong> ${order.table_number}</td>
        </tr>
        <tr>
          <td><strong>Customer:</strong> ${order.customer_name}</td>
          <td style="text-align: right;"><strong>Date:</strong> ${new Date(order.created_at || Date.now()).toLocaleDateString()}</td>
        </tr>
      </table>

      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <thead>
          <tr style="background-color: #f8f9fa;">
            <th style="padding: 8px; text-align: left;">Item</th>
            <th style="padding: 8px; text-align: center;">Qty</th>
            <th style="padding: 8px; text-align: right;">Price</th>
            <th style="padding: 8px; text-align: right;">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>

      <div style="margin-top: 20px; text-align: right; font-size: 15px;">
        <p style="margin: 4px 0;">Subtotal: <strong>${formatMoney(order.subtotal)}</strong></p>
        <p style="margin: 4px 0; font-size: 18px; color: #16a34a;">Total Amount: <strong>${formatMoney(order.total_amount)}</strong></p>
        <p style="margin: 4px 0; color: #666;">Payment Method: <strong>${order.payment_method.toUpperCase()}</strong></p>
        <p style="margin: 4px 0; color: #666;">Payment Status: <strong>${order.payment_status.toUpperCase()}</strong></p>
      </div>

      <div style="margin-top: 30px; text-align: center; font-size: 12px; color: #888;">
        <p>Thank you for dining with us!</p>
        <p>${shopSettings?.phone || ''} | ${shopSettings?.address || ''}</p>
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"${shopName}" <${process.env.EMAIL_USER}>`,
      to: toEmail,
      subject: `Order Receipt - ${order.order_number} (${shopName})`,
      html,
    });
    return true;
  } catch (err) {
    console.error('[EmailService] Failed to send receipt email:', err.message);
    return false;
  }
}

/**
 * Send daily sales report email to the shop owner
 */
async function sendDailyReportEmail({ report, shopSettings }) {
  const transporter = createTransporter();
  const ownerEmail = shopSettings?.email || process.env.SHOP_OWNER_EMAIL;

  if (!transporter || !ownerEmail) {
    console.log('[EmailService] SMTP credentials or owner email missing. Skipping report email.');
    return false;
  }

  const shopName = shopSettings?.shop_name || 'Khmer Taste Kitchen';
  const isKhr = (shopSettings?.currency || 'KHR').toUpperCase() === 'KHR';
  const formatMoney = (val) => isKhr ? `៛${Math.round(val || 0).toLocaleString('en-US')}` : `$${(parseFloat(val) || 0).toFixed(2)}`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto; padding: 25px; border: 1px solid #ddd; border-radius: 8px;">
      <h2 style="color: #1e3a8a; margin-top: 0;">Daily Sales Report - ${report.report_date}</h2>
      <p style="color: #666;">Shop: <strong>${shopName}</strong></p>
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 20px;">
        <div style="background: #eff6ff; padding: 15px; border-radius: 6px;">
          <div style="font-size: 12px; color: #1e40af;">Total Revenue</div>
          <div style="font-size: 22px; font-weight: bold; color: #1d4ed8;">${formatMoney(report.total_revenue)}</div>
        </div>
        <div style="background: #f0fdf4; padding: 15px; border-radius: 6px;">
          <div style="font-size: 12px; color: #15803d;">Completed Orders</div>
          <div style="font-size: 22px; font-weight: bold; color: #16a34a;">${report.completed_orders} / ${report.total_orders}</div>
        </div>
      </div>

      <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 20px;">
        <tr style="border-bottom: 1px solid #eee;">
          <td style="padding: 10px 0;">Total Orders Placed:</td>
          <td style="padding: 10px 0; text-align: right; font-weight: bold;">${report.total_orders}</td>
        </tr>
        <tr style="border-bottom: 1px solid #eee;">
          <td style="padding: 10px 0;">Cancelled Orders:</td>
          <td style="padding: 10px 0; text-align: right; color: #dc2626; font-weight: bold;">${report.cancelled_orders}</td>
        </tr>
        <tr style="border-bottom: 1px solid #eee;">
          <td style="padding: 10px 0;">Total Items Sold:</td>
          <td style="padding: 10px 0; text-align: right; font-weight: bold;">${report.total_items_sold}</td>
        </tr>
        <tr style="border-bottom: 1px solid #eee;">
          <td style="padding: 10px 0;">Daily Operating Expenses:</td>
          <td style="padding: 10px 0; text-align: right; color: #b91c1c; font-weight: bold;">${formatMoney(report.daily_expenses)}</td>
        </tr>
        <tr style="background-color: #fafafa; font-size: 16px;">
          <td style="padding: 12px 0;"><strong>Estimated Net Profit:</strong></td>
          <td style="padding: 12px 0; text-align: right; color: #047857; font-weight: bold;">${formatMoney(report.net_profit || report.total_revenue)}</td>
        </tr>
      </table>

      <div style="font-size: 12px; color: #999; text-align: center; margin-top: 30px;">
        Automated Daily Report generated by Food Shop Management System.
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"${shopName} System" <${process.env.EMAIL_USER}>`,
      to: ownerEmail,
      subject: `[Daily Report] ${report.report_date} - ${shopName}`,
      html,
    });
    return true;
  } catch (err) {
    console.error('[EmailService] Failed to send daily report email:', err.message);
    return false;
  }
}

module.exports = {
  sendOrderReceiptEmail,
  sendDailyReportEmail,
};
