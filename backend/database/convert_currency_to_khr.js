const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const RATE = 4000;

async function runMigration() {
  let conn;
  if (process.env.MYSQL_URL) {
    conn = await mysql.createConnection(process.env.MYSQL_URL + '?multipleStatements=true');
  } else {
    conn = await mysql.createConnection({
      host: process.env.DB_HOST || process.env.MYSQLHOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || process.env.MYSQLPORT, 10) || 3306,
      user: process.env.DB_USER || process.env.MYSQLUSER || 'root',
      password: process.env.DB_PASSWORD || process.env.MYSQLPASSWORD || '',
      database: process.env.DB_NAME || process.env.MYSQLDATABASE || 'food_shop_db',
      multipleStatements: true,
    });
  }

  console.log('=== Starting Database Conversion to Cambodian Riel (KHR ៛) ===');

  try {
    await conn.beginTransaction();

    // 1. Expand columns to DECIMAL(14,2) to safely accommodate larger Riel values
    console.log('1. Expanding numeric column definitions...');
    await conn.query(`
      ALTER TABLE products MODIFY COLUMN price DECIMAL(14, 2) NOT NULL DEFAULT 0.00;
      ALTER TABLE products MODIFY COLUMN currency VARCHAR(10) NOT NULL DEFAULT 'KHR';

      ALTER TABLE product_packagings MODIFY COLUMN price DECIMAL(14, 2) NOT NULL DEFAULT 0.00;

      ALTER TABLE orders MODIFY COLUMN subtotal DECIMAL(14, 2) NOT NULL DEFAULT 0.00;
      ALTER TABLE orders MODIFY COLUMN total_amount DECIMAL(14, 2) NOT NULL DEFAULT 0.00;
      ALTER TABLE orders MODIFY COLUMN currency VARCHAR(10) NOT NULL DEFAULT 'KHR';

      ALTER TABLE order_items MODIFY COLUMN unit_price DECIMAL(14, 2) NOT NULL DEFAULT 0.00;
      ALTER TABLE order_items MODIFY COLUMN subtotal DECIMAL(14, 2) NOT NULL DEFAULT 0.00;

      ALTER TABLE payments MODIFY COLUMN amount DECIMAL(14, 2) NOT NULL DEFAULT 0.00;
      ALTER TABLE payments MODIFY COLUMN currency VARCHAR(10) NOT NULL DEFAULT 'KHR';

      ALTER TABLE shop_settings MODIFY COLUMN currency VARCHAR(10) NOT NULL DEFAULT 'KHR';
      ALTER TABLE shop_settings MODIFY COLUMN daily_expenses DECIMAL(14, 2) NOT NULL DEFAULT 0.00;

      ALTER TABLE daily_reports MODIFY COLUMN total_revenue DECIMAL(14, 2) NOT NULL DEFAULT 0.00;
      ALTER TABLE daily_reports MODIFY COLUMN daily_expenses DECIMAL(14, 2) NOT NULL DEFAULT 0.00;
      ALTER TABLE daily_reports MODIFY COLUMN net_profit DECIMAL(14, 2) NOT NULL DEFAULT 0.00;
    `);

    // 2. Convert products
    console.log('2. Converting products prices to KHR...');
    const [prodRes] = await conn.query(
      `UPDATE products 
       SET price = ROUND(price * ?), currency = 'KHR' 
       WHERE currency = 'USD' OR price < 500`,
      [RATE]
    );
    console.log(`   Updated ${prodRes.affectedRows} products.`);

    // 3. Convert product_packagings
    console.log('3. Converting packaging prices to KHR...');
    const [pkgRes] = await conn.query(
      `UPDATE product_packagings 
       SET price = ROUND(price * ?) 
       WHERE price < 500`,
      [RATE]
    );
    console.log(`   Updated ${pkgRes.affectedRows} packaging options.`);

    // 4. Convert order_items
    console.log('4. Converting order items to KHR...');
    const [oiRes] = await conn.query(
      `UPDATE order_items 
       SET unit_price = ROUND(unit_price * ?), subtotal = ROUND(subtotal * ?) 
       WHERE unit_price < 500`,
      [RATE, RATE]
    );
    console.log(`   Updated ${oiRes.affectedRows} order items.`);

    // 5. Convert orders
    console.log('5. Converting orders to KHR...');
    const [ordRes] = await conn.query(
      `UPDATE orders 
       SET subtotal = ROUND(subtotal * ?), total_amount = ROUND(total_amount * ?), currency = 'KHR' 
       WHERE total_amount < 500`,
      [RATE, RATE]
    );
    console.log(`   Updated ${ordRes.affectedRows} orders.`);

    // 6. Convert payments
    console.log('6. Converting payments to KHR...');
    const [pmtRes] = await conn.query(
      `UPDATE payments 
       SET amount = ROUND(amount * ?), currency = 'KHR' 
       WHERE amount < 500`,
      [RATE]
    );
    console.log(`   Updated ${pmtRes.affectedRows} payment records.`);

    // 7. Convert shop_settings
    console.log('7. Updating shop_settings to KHR...');
    const [settingsRows] = await conn.query('SELECT * FROM shop_settings WHERE id = 1');
    if (settingsRows.length > 0) {
      const curExp = parseFloat(settingsRows[0].daily_expenses || 0);
      const newExp = curExp < 500 ? Math.round(curExp * RATE) : curExp;
      await conn.query(
        `UPDATE shop_settings 
         SET currency = 'KHR', daily_expenses = ? 
         WHERE id = 1`,
        [newExp]
      );
      console.log('   Shop settings currency updated to KHR.');
    }

    // 8. Convert daily_reports (including JSON fields)
    console.log('8. Converting daily reports to KHR...');
    const [reports] = await conn.query('SELECT * FROM daily_reports');
    for (const rpt of reports) {
      const curRev = parseFloat(rpt.total_revenue || 0);
      if (curRev < 500) {
        const newRev = Math.round(curRev * RATE);
        const curExp = parseFloat(rpt.daily_expenses || 0);
        const newExp = curExp < 500 ? Math.round(curExp * RATE) : curExp;
        const newProfit = newRev - newExp;

        // Process JSON top_selling_products
        let topSelling = rpt.top_selling_products;
        if (typeof topSelling === 'string') {
          try { topSelling = JSON.parse(topSelling); } catch (e) {}
        }
        if (Array.isArray(topSelling)) {
          topSelling = topSelling.map(item => ({
            ...item,
            total_sales: parseFloat(item.total_sales || 0) < 500 ? Math.round(parseFloat(item.total_sales || 0) * RATE) : item.total_sales
          }));
        }

        // Process JSON payment_breakdown
        let breakdown = rpt.payment_breakdown;
        if (typeof breakdown === 'string') {
          try { breakdown = JSON.parse(breakdown); } catch (e) {}
        }
        if (Array.isArray(breakdown)) {
          breakdown = breakdown.map(item => ({
            ...item,
            amount: parseFloat(item.amount || 0) < 500 ? Math.round(parseFloat(item.amount || 0) * RATE) : item.amount
          }));
        }

        await conn.query(
          `UPDATE daily_reports 
           SET total_revenue = ?, daily_expenses = ?, net_profit = ?, top_selling_products = ?, payment_breakdown = ? 
           WHERE id = ?`,
          [newRev, newExp, newProfit, JSON.stringify(topSelling), JSON.stringify(breakdown), rpt.id]
        );
      }
    }
    console.log(`   Updated ${reports.length} daily reports.`);

    await conn.commit();
    console.log('=== All Database Conversions to KHR Committed Successfully! ===');

    // Verification sample
    const [pSample] = await conn.query('SELECT id, name, price, currency FROM products LIMIT 5');
    console.log('\nSample Converted Products:', pSample);

    const [pkgSample] = await conn.query('SELECT id, product_id, packaging_name, price FROM product_packagings LIMIT 5');
    console.log('\nSample Converted Packagings:', pkgSample);

    const [oSample] = await conn.query('SELECT id, order_number, total_amount, currency FROM orders LIMIT 5');
    console.log('\nSample Converted Orders:', oSample);

    const [sSample] = await conn.query('SELECT id, shop_name, currency, daily_expenses FROM shop_settings');
    console.log('\nShop Settings:', sSample);

  } catch (err) {
    await conn.rollback();
    console.error('Migration failed, rolled back:', err);
    throw err;
  } finally {
    await conn.end();
  }
}

if (require.main === module) {
  runMigration().catch(err => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { runMigration };
