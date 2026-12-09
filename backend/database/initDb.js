const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const dbConfig = {
  host: process.env.DB_HOST || process.env.MYSQLHOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT || process.env.MYSQLPORT, 10) || 3306,
  user: process.env.DB_USER || process.env.MYSQLUSER || 'root',
  password: process.env.DB_PASSWORD || process.env.MYSQLPASSWORD || '',
  multipleStatements: true,
};

async function ensureColumn(connection, table, column, definition) {
  try {
    const [cols] = await connection.query(
      `SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [table, column]
    );
    if (cols.length === 0) {
      await connection.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
      console.log(`Added column ${column} to ${table}`);
    }
  } catch (err) {
    console.warn(`Error ensuring column ${column} on ${table}:`, err.message);
  }
}

async function initializeDatabase() {
  console.log(`Connecting to MySQL on ${dbConfig.host}:${dbConfig.port} as '${dbConfig.user}'...`);
  let connection;
  try {
    connection = await mysql.createConnection(dbConfig);
    console.log('Connected to MySQL server.');

    // 1. Run schema.sql
    const schemaPath = path.join(__dirname, 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');
      console.log('Executing schema.sql...');
      await connection.query(schemaSql);
      console.log('Database and base tables initialized.');
    }

    // Switch to target database
    const dbName = process.env.DB_NAME || 'food_shop_db';
    await connection.query(`USE \`${dbName}\`;`);

    // 2. Ensure columns exist via information_schema
    console.log('Ensuring columns in categories...');
    await ensureColumn(connection, 'categories', 'name_km', 'VARCHAR(100) NULL AFTER name');
    await ensureColumn(connection, 'categories', 'name_zh', 'VARCHAR(100) NULL AFTER name_km');
    await ensureColumn(connection, 'categories', 'type', "ENUM('food', 'drink') NOT NULL DEFAULT 'food' AFTER slug");

    console.log('Ensuring columns in products...');
    await ensureColumn(connection, 'products', 'name_km', 'VARCHAR(150) NULL AFTER name');
    await ensureColumn(connection, 'products', 'name_zh', 'VARCHAR(150) NULL AFTER name_km');
    await ensureColumn(connection, 'products', 'product_type', "ENUM('food', 'drink') NOT NULL DEFAULT 'food' AFTER name_zh");
    await ensureColumn(connection, 'products', 'description_km', 'TEXT NULL AFTER description');
    await ensureColumn(connection, 'products', 'description_zh', 'TEXT NULL AFTER description_km');
    await ensureColumn(connection, 'products', 'has_packaging', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER is_available');

    console.log('Ensuring columns in shop_settings...');
    await ensureColumn(connection, 'shop_settings', 'telegram', 'VARCHAR(50) NULL AFTER phone');
    await ensureColumn(connection, 'shop_settings', 'telegram2', 'VARCHAR(50) NULL AFTER telegram');
    await connection.query("UPDATE shop_settings SET telegram = '096 42 44 474', telegram2 = '015 22 76 19' WHERE id = 1");
    await ensureColumn(connection, 'shop_settings', 'customer_name_enabled', 'TINYINT(1) NOT NULL DEFAULT 1 AFTER address');
    await ensureColumn(connection, 'shop_settings', 'customer_phone_enabled', 'TINYINT(1) NOT NULL DEFAULT 1 AFTER customer_name_enabled');
    await ensureColumn(connection, 'shop_settings', 'customer_email_enabled', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER customer_phone_enabled');
    await ensureColumn(connection, 'shop_settings', 'cash_enabled', 'TINYINT(1) NOT NULL DEFAULT 1 AFTER currency');
    await ensureColumn(connection, 'shop_settings', 'khqr_enabled', 'TINYINT(1) NOT NULL DEFAULT 1 AFTER cash_enabled');
    await ensureColumn(connection, 'shop_settings', 'default_payment_method', "ENUM('cash', 'bakong_khqr') NOT NULL DEFAULT 'cash' AFTER khqr_enabled");
    await ensureColumn(connection, 'shop_settings', 'khqr_tracking_enabled', 'TINYINT(1) NOT NULL DEFAULT 1 AFTER default_payment_method');

    console.log('Ensuring columns in order_items...');
    await ensureColumn(connection, 'order_items', 'packaging_id', 'INT NULL AFTER product_id');
    await ensureColumn(connection, 'order_items', 'name_km', 'VARCHAR(150) NULL AFTER product_name');
    await ensureColumn(connection, 'order_items', 'name_zh', 'VARCHAR(150) NULL AFTER name_km');
    await ensureColumn(connection, 'order_items', 'packaging_name', 'VARCHAR(100) NULL AFTER name_zh');
    await ensureColumn(connection, 'order_items', 'units_per_package', 'INT NOT NULL DEFAULT 1 AFTER packaging_name');
    await ensureColumn(connection, 'order_items', 'package_count', 'INT NOT NULL DEFAULT 1 AFTER units_per_package');

    console.log('Ensuring order_status and payment_status support cancelled...');
    try {
      await connection.query("ALTER TABLE `orders` MODIFY COLUMN `order_status` ENUM('pending', 'preparing', 'ready', 'completed', 'cancelled') NOT NULL DEFAULT 'pending'");
      await connection.query("ALTER TABLE `orders` MODIFY COLUMN `payment_status` ENUM('unpaid', 'pending_verification', 'paid', 'failed', 'cancelled') NOT NULL DEFAULT 'unpaid'");
    } catch (e) {
      console.warn('Orders ENUM alter notice:', e.message);
    }

    console.log('Ensuring columns in product_packagings...');
    await ensureColumn(connection, 'product_packagings', 'is_default', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER is_available');

    console.log('Ensuring columns in daily_reports...');
    await ensureColumn(connection, 'daily_reports', 'telegram_sent', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER top_selling_products');

    // 3. Ensure tables table exists & has table_type and delivery configurations
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`tables\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`table_number\` VARCHAR(50) NOT NULL UNIQUE,
        \`table_name\` VARCHAR(100) NULL,
        \`table_type\` ENUM('dine_in', 'online') NOT NULL DEFAULT 'dine_in',
        \`status\` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX \`idx_table_number\` (\`table_number\`),
        INDEX \`idx_table_status\` (\`status\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await ensureColumn(connection, 'tables', 'table_type', "ENUM('dine_in', 'online') NOT NULL DEFAULT 'dine_in' AFTER table_name");
    await ensureColumn(connection, 'orders', 'delivery_address', 'TEXT NULL AFTER customer_notes');
    await ensureColumn(connection, 'orders', 'is_online_order', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER delivery_address');

    // Auto-mark table 'O' or tables with 'online' in name as online type
    try {
      await connection.query("UPDATE `tables` SET `table_type` = 'online' WHERE `table_number` = 'O' OR `table_number` = '0' OR LOWER(`table_name`) LIKE '%online%'");
    } catch (tblErr) {
      console.warn('Could not auto-mark online table:', tblErr.message);
    }

    // Seed tables 1..10 if not present
    for (let i = 1; i <= 10; i++) {
      const tableNumber = String(i);
      const [existing] = await connection.query('SELECT id FROM `tables` WHERE table_number = ?', [tableNumber]);
      if (existing.length === 0) {
        await connection.query(
          'INSERT INTO `tables` (table_number, table_name, status) VALUES (?, ?, ?)',
          [tableNumber, `Table ${tableNumber}`, 'active']
        );
      }
    }

    // 4. Populate authentic restaurant menu & shop settings from seed_menu_data
    const [checkProds] = await connection.query("SELECT id FROM products WHERE name = 'Spicy Stir-Fried Pork Intestines' LIMIT 1");
    const [totalProds] = await connection.query("SELECT COUNT(*) as total FROM products");
    if (checkProds.length === 0 || totalProds[0].total < 48) {
      console.log('Seeding authentic restaurant menu & settings from seed_menu_data...');
      const seedMenu = require('./seed_menu_data');
      await seedMenu();
    }

    // 5. Ensure Currency Conversion to Cambodian Riel (KHR ៛)
    try {
      const [khrCheck] = await connection.query("SELECT COUNT(*) as usdCount FROM products WHERE currency = 'USD' OR price < 500");
      if (khrCheck[0].usdCount > 0) {
        console.log(`Detected ${khrCheck[0].usdCount} products in USD. Running auto-conversion to KHR...`);
        const { runMigration } = require('./convert_currency_to_khr');
        await runMigration();
      }
    } catch (khrErr) {
      console.warn('KHR currency check notice:', khrErr.message);
    }

    // 6. Ensure Transparent PNG Images for Drinks
    try {
      await connection.query("UPDATE products SET image_url = '/uploads/products/cambodia_lite.png' WHERE id = 48 OR name LIKE '%Cambodia Lite%'");
      await connection.query("UPDATE products SET image_url = '/uploads/products/hanuman_lite.png' WHERE id = 49 OR name LIKE '%Hanuman Lite%'");
      await connection.query("UPDATE products SET image_url = '/uploads/products/cambodia_water.png' WHERE id = 50 OR name LIKE '%Cambodia Mineral Water%'");
      await connection.query("UPDATE products SET image_url = '/uploads/products/sting_red.png' WHERE id = 51 OR name LIKE '%Sting%Red%'");
      await connection.query("UPDATE products SET image_url = '/uploads/products/sting_yellow.png' WHERE id = 52 OR name LIKE '%Sting%Gold%' OR name LIKE '%Sting%Yellow%'");
      console.log('Drink product transparent images verified.');
    } catch (imgErr) {
      console.warn('Drink image update notice:', imgErr.message);
    }

    console.log('Database initialization completed successfully!');
    await connection.end();
    return true;
  } catch (error) {
    console.error('Database initialization failed:', error.message);
    if (connection) await connection.end();
    return false;
  }
}

if (require.main === module) {
  initializeDatabase().then((success) => {
    process.exit(success ? 0 : 1);
  });
}

module.exports = initializeDatabase;
