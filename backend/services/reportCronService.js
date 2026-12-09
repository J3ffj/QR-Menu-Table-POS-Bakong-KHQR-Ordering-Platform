const cron = require('node-cron');
const db = require('../config/database');
const { sendTelegramMessage } = require('./telegramService');
const { sendDailyReportEmail } = require('./emailService');

/**
 * Generate daily report for a specified date (YYYY-MM-DD)
 */
async function generateDailyReport(targetDate = null) {
  const dateStr = targetDate || new Date().toISOString().split('T')[0];
  console.log(`[ReportService] Generating daily report for ${dateStr}...`);

  try {
    // 1. Order stats
    const [orderStats] = await db.query(
      `
      SELECT 
        COUNT(*) as total_orders,
        SUM(CASE WHEN order_status = 'completed' THEN 1 ELSE 0 END) as completed_orders,
        SUM(CASE WHEN order_status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_orders,
        SUM(CASE WHEN payment_status = 'paid' OR order_status = 'completed' THEN total_amount ELSE 0 END) as total_revenue
      FROM orders
      WHERE DATE(created_at) = ?
    `,
      [dateStr]
    );

    const stats = orderStats[0] || {};
    const totalOrders = stats.total_orders || 0;
    const completedOrders = stats.completed_orders || 0;
    const cancelledOrders = stats.cancelled_orders || 0;
    const totalRevenue = parseFloat(stats.total_revenue || 0);

    // 2. Total items sold & top products
    const [topProducts] = await db.query(
      `
      SELECT 
        oi.product_name,
        SUM(oi.quantity) as total_quantity,
        SUM(oi.subtotal) as total_sales
      FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      WHERE DATE(o.created_at) = ? AND o.order_status != 'cancelled'
      GROUP BY oi.product_name
      ORDER BY total_quantity DESC
      LIMIT 5
    `,
      [dateStr]
    );

    const totalItemsSold = topProducts.reduce((sum, item) => sum + parseInt(item.total_quantity || 0, 10), 0);

    // 3. Payment breakdown
    const [payments] = await db.query(
      `
      SELECT 
        payment_method,
        COUNT(*) as count,
        SUM(total_amount) as amount
      FROM orders
      WHERE DATE(created_at) = ? AND (payment_status = 'paid' OR order_status = 'completed')
      GROUP BY payment_method
    `,
      [dateStr]
    );

    // 4. Shop settings for expenses
    const [settingsRows] = await db.query('SELECT * FROM shop_settings WHERE id = 1');
    const settings = settingsRows[0] || {};
    const expenses = parseFloat(settings.daily_expenses || 0);
    const netProfit = totalRevenue - expenses;

    // 5. Store / update in database
    const reportData = {
      report_date: dateStr,
      total_orders: totalOrders,
      completed_orders: completedOrders,
      cancelled_orders: cancelledOrders,
      total_revenue: totalRevenue,
      total_items_sold: totalItemsSold,
      top_selling_products: JSON.stringify(topProducts),
      payment_breakdown: JSON.stringify(payments),
      daily_expenses: expenses,
      net_profit: netProfit,
    };

    await db.query(
      `
      INSERT INTO daily_reports 
        (report_date, total_orders, completed_orders, cancelled_orders, total_revenue, total_items_sold, top_selling_products, payment_breakdown, daily_expenses, net_profit)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        total_orders = VALUES(total_orders),
        completed_orders = VALUES(completed_orders),
        cancelled_orders = VALUES(cancelled_orders),
        total_revenue = VALUES(total_revenue),
        total_items_sold = VALUES(total_items_sold),
        top_selling_products = VALUES(top_selling_products),
        payment_breakdown = VALUES(payment_breakdown),
        daily_expenses = VALUES(daily_expenses),
        net_profit = VALUES(net_profit)
    `,
      [
        reportData.report_date,
        reportData.total_orders,
        reportData.completed_orders,
        reportData.cancelled_orders,
        reportData.total_revenue,
        reportData.total_items_sold,
        reportData.top_selling_products,
        reportData.payment_breakdown,
        reportData.daily_expenses,
        reportData.net_profit,
      ]
    );

    console.log(`[ReportService] Daily report for ${dateStr} saved to database.`);

    // 6. Format Telegram Broadcast
    const topList = topProducts.length > 0
      ? topProducts.map((p, i) => `  ${i + 1}. ${p.product_name} (${p.total_quantity} sold)`).join('\n')
      : '  No sales recorded today';

    const isKhr = (settings.currency || 'KHR').toUpperCase() === 'KHR';
    const formatMoney = (val) => isKhr ? `៛${Math.round(val || 0).toLocaleString('en-US')}` : `$${(parseFloat(val) || 0).toFixed(2)}`;

    const telegramMessage = `
📊 <b>DAILY BUSINESS REPORT (${dateStr})</b>
━━━━━━━━━━━━━━━━━━━━
🏬 <b>Shop:</b> ${settings.shop_name || 'Khmer Taste Kitchen'}
💰 <b>Total Revenue:</b> <b>${formatMoney(totalRevenue)}</b>
📦 <b>Total Orders:</b> ${totalOrders} (✅ ${completedOrders} Completed | ❌ ${cancelledOrders} Cancelled)
🥗 <b>Total Items Sold:</b> ${totalItemsSold}

🏆 <b>Top Selling Items:</b>
${topList}

📉 <b>Operating Expenses:</b> ${formatMoney(expenses)}
💵 <b>Estimated Net Profit:</b> <b>${formatMoney(netProfit)}</b>
━━━━━━━━━━━━━━━━━━━━
<i>Generated automatically by system at ${new Date().toLocaleTimeString()}</i>
`;

    // Dispatch Telegram and Email notifications
    await sendTelegramMessage(telegramMessage, settings.telegram_bot_token, settings.telegram_chat_id);
    await sendDailyReportEmail({ report: reportData, shopSettings: settings });

    return reportData;
  } catch (error) {
    console.error('[ReportService] Error generating daily report:', error);
    throw error;
  }
}

/**
 * Initialize daily automated cron job
 * Runs every day at 12:00 PM (midday) and 00:05 AM (midnight finalization)
 */
function initReportCron() {
  // 1. Run at 12:00 PM (Midday daily summary auto-generation)
  cron.schedule('0 12 * * *', async () => {
    console.log('[Cron] Running scheduled 12:00 PM midday daily report...');
    try {
      await generateDailyReport();
      console.log('[Cron] 12:00 PM midday report successfully generated & materialized.');
    } catch (err) {
      console.error('[Cron] 12:00 PM report execution failed:', err);
    }
  }, {
    timezone: 'Asia/Phnom_Penh'
  });

  // 2. Run at 00:05 (12:05 AM midnight) to finalize yesterday's full day report
  cron.schedule('5 0 * * *', async () => {
    try {
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      console.log(`[Cron] Finalizing end-of-day report for yesterday (${yesterday})...`);
      await generateDailyReport(yesterday);
      console.log(`[Cron] End-of-day report for ${yesterday} successfully materialized.`);
    } catch (err) {
      console.error('[Cron] Midnight report execution failed:', err);
    }
  }, {
    timezone: 'Asia/Phnom_Penh'
  });

  // 3. Keep 22:00 (10:00 PM) evening run for dinner service check
  cron.schedule('0 22 * * *', async () => {
    console.log('[Cron] Running scheduled 22:00 (10 PM) evening daily report...');
    try {
      await generateDailyReport();
    } catch (err) {
      console.error('[Cron] Evening report execution failed:', err);
    }
  }, {
    timezone: 'Asia/Phnom_Penh'
  });

  console.log('[Cron] Daily sales report jobs scheduled: 12:00 PM, 22:00 PM, and 00:05 AM (Asia/Phnom_Penh).');
}

module.exports = {
  generateDailyReport,
  initReportCron,
};
