const db = require('../config/database');
const { generateDailyReport } = require('../services/reportCronService');

/**
 * Get Comprehensive Dashboard Overview Statistics (Admin)
 */
async function getDashboardOverview(req, res) {
  try {
    const today = new Date().toISOString().split('T')[0];

    // 1. Today's metrics
    const [todayMetrics] = await db.query(
      `
      SELECT 
        COUNT(*) as total_orders_today,
        SUM(CASE WHEN order_status = 'pending' THEN 1 ELSE 0 END) as pending_orders,
        SUM(CASE WHEN order_status = 'preparing' THEN 1 ELSE 0 END) as preparing_orders,
        SUM(CASE WHEN order_status = 'ready' THEN 1 ELSE 0 END) as ready_orders,
        SUM(CASE WHEN order_status = 'completed' THEN 1 ELSE 0 END) as completed_orders,
        SUM(CASE WHEN order_status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_orders,
        SUM(CASE WHEN payment_status = 'paid' OR order_status = 'completed' THEN total_amount ELSE 0 END) as sales_today
      FROM orders
      WHERE DATE(created_at) = ?
    `,
      [today]
    );

    // 2. All-time metrics & Total products
    const [productCount] = await db.query('SELECT COUNT(*) as total_products FROM products');
    const [totalRevenueRow] = await db.query(
      "SELECT SUM(total_amount) as total_all_time_revenue FROM orders WHERE payment_status = 'paid' OR order_status = 'completed'"
    );

    // 3. Last 7 Days Daily Sales Chart Data
    const [weeklySales] = await db.query(`
      SELECT 
        DATE(created_at) as sale_date,
        COUNT(*) as order_count,
        SUM(CASE WHEN payment_status = 'paid' OR order_status = 'completed' THEN total_amount ELSE 0 END) as revenue
      FROM orders
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
      GROUP BY DATE(created_at)
      ORDER BY sale_date ASC
    `);

    // 4. Monthly Sales (Current year grouped by month)
    const [monthlySales] = await db.query(`
      SELECT 
        DATE_FORMAT(created_at, '%Y-%m') as month,
        COUNT(*) as order_count,
        SUM(CASE WHEN payment_status = 'paid' OR order_status = 'completed' THEN total_amount ELSE 0 END) as revenue
      FROM orders
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
      GROUP BY month
      ORDER BY month ASC
    `);

    // 5. Recent 8 Orders
    const [recentOrders] = await db.query(`
      SELECT id, order_number, customer_name, customer_phone, table_number, total_amount, currency, order_status, payment_status, payment_method, created_at
      FROM orders
      ORDER BY id DESC
      LIMIT 8
    `);

    // 6. Shop settings for expenses
    const [settings] = await db.query('SELECT daily_expenses FROM shop_settings WHERE id = 1');
    const expenses = parseFloat(settings[0]?.daily_expenses || 0);
    const salesToday = parseFloat(todayMetrics[0]?.sales_today || 0);

    res.json({
      success: true,
      stats: {
        salesToday,
        totalOrdersToday: todayMetrics[0]?.total_orders_today || 0,
        pendingOrders: todayMetrics[0]?.pending_orders || 0,
        preparingOrders: todayMetrics[0]?.preparing_orders || 0,
        readyOrders: todayMetrics[0]?.ready_orders || 0,
        completedOrders: todayMetrics[0]?.completed_orders || 0,
        cancelledOrders: todayMetrics[0]?.cancelled_orders || 0,
        totalProducts: productCount[0]?.total_products || 0,
        totalAllTimeRevenue: parseFloat(totalRevenueRow[0]?.total_all_time_revenue || 0),
        dailyExpenses: expenses,
        netProfitToday: salesToday - expenses,
      },
      charts: {
        weeklySales,
        monthlySales,
      },
      recentOrders,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Get Historical Daily Reports
 * Auto-materializes today's summary if accessed after 12:00 PM and not yet generated
 */
async function getReports(req, res) {
  const { limit = 30 } = req.query;

  try {
    // If current time is 12:00 PM or later (Asia/Phnom_Penh), ensure today's summary is materialized
    try {
      const now = new Date();
      const cambodiaDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh' }).format(now);
      const cambodiaHour = parseInt(
        new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Phnom_Penh', hour: 'numeric', hour12: false }).format(now),
        10
      );

      if (cambodiaHour >= 12) {
        const [existing] = await db.query(
          'SELECT id FROM daily_reports WHERE DATE(report_date) = ?',
          [cambodiaDate]
        );
        if (existing.length === 0) {
          console.log(`[Auto-Report] Past 12:00 PM (${cambodiaHour}:00). Auto-generating daily summary for ${cambodiaDate}...`);
          await generateDailyReport(cambodiaDate);
        }
      }
    } catch (autoErr) {
      console.warn('[Auto-Report] Lazy generation note:', autoErr.message);
    }

    const [reports] = await db.query(
      `SELECT id, DATE_FORMAT(report_date, '%Y-%m-%d') as report_date, total_orders, completed_orders, 
              cancelled_orders, total_revenue, daily_expenses, net_profit, total_items_sold, 
              top_selling_products, telegram_sent, created_at 
       FROM daily_reports ORDER BY report_date DESC LIMIT ?`,
      [parseInt(limit, 10)]
    );

    res.json({ success: true, reports });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Trigger On-Demand Report Generation (Admin)
 */
async function triggerReportGeneration(req, res) {
  const { date } = req.body;
  try {
    const report = await generateDailyReport(date);
    res.json({
      success: true,
      message: `Daily report for ${report.report_date} generated & dispatched!`,
      report,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Get all detailed orders for a specific day with items and breakdown (Admin)
 */
async function getDailyOrders(req, res) {
  const { date } = req.params;

  try {
    const targetDate = date ? String(date).split('T')[0].trim() : new Date().toISOString().split('T')[0];

    // Fetch all orders of this day
    const [orders] = await db.query(
      `SELECT o.*, 
              (SELECT khqr_md5 FROM payments WHERE order_id = o.id ORDER BY id DESC LIMIT 1) as khqr_md5
       FROM orders o
       WHERE DATE(o.created_at) = ? OR DATE_FORMAT(o.created_at, '%Y-%m-%d') = ?
       ORDER BY o.id ASC`,
      [targetDate, targetDate]
    );

    // Fetch all order_items for these orders
    let allItems = [];
    if (orders.length > 0) {
      const orderIds = orders.map((o) => o.id);
      const [itemRows] = await db.query(
        `SELECT oi.*, p.image_url 
         FROM order_items oi 
         LEFT JOIN products p ON oi.product_id = p.id 
         WHERE oi.order_id IN (?)
         ORDER BY oi.id ASC`,
        [orderIds]
      );
      allItems = itemRows;
    }

    // Attach items array to each order
    const ordersWithItems = orders.map((o) => ({
      ...o,
      items: allItems.filter((i) => i.order_id === o.id),
    }));

    // Calculate daily summary metrics
    let totalRevenue = 0;
    let cashRevenue = 0;
    let khqrRevenue = 0;
    let completedOrders = 0;
    let cancelledOrders = 0;
    let totalItemsSold = 0;

    orders.forEach((o) => {
      const amount = parseFloat(o.total_amount || 0);
      if (o.order_status === 'completed' || o.payment_status === 'paid') {
        totalRevenue += amount;
        if (o.payment_method === 'cash') cashRevenue += amount;
        if (o.payment_method === 'bakong_khqr') khqrRevenue += amount;
      }
      if (o.order_status === 'completed') completedOrders += 1;
      if (o.order_status === 'cancelled') cancelledOrders += 1;
    });

    allItems.forEach((i) => {
      const parentOrder = orders.find((o) => o.id === i.order_id);
      if (parentOrder && parentOrder.order_status !== 'cancelled') {
        totalItemsSold += parseInt(i.quantity, 10) || 1;
      }
    });

    const [settings] = await db.query('SELECT shop_name, phone, address, email, currency, daily_expenses FROM shop_settings WHERE id = 1');
    const shopSettings = settings[0] || {};
    const expenses = parseFloat(shopSettings.daily_expenses || 0);
    const netProfit = totalRevenue - expenses;

    res.json({
      success: true,
      date: targetDate,
      summary: {
        totalOrders: orders.length,
        completedOrders,
        cancelledOrders,
        totalRevenue,
        cashRevenue,
        khqrRevenue,
        totalItemsSold,
        dailyExpenses: expenses,
        netProfit,
      },
      orders: ordersWithItems,
      shopSettings,
    });
  } catch (error) {
    console.error('Get daily orders error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = {
  getDashboardOverview,
  getReports,
  triggerReportGeneration,
  getDailyOrders,
};
