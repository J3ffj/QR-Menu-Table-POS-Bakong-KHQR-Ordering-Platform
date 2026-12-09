const db = require('../config/database');

async function runStage2Migration() {
  console.log('--- Executing Stage 2 Database Migration ---');
  try {
    // 1. categories.type
    const [catCols] = await db.query('DESCRIBE categories');
    if (!catCols.some((c) => c.Field === 'type')) {
      await db.query("ALTER TABLE categories ADD COLUMN type ENUM('food', 'drink') NOT NULL DEFAULT 'food' AFTER slug");
      console.log('✓ Added column `type` to `categories`');
    }

    // 2. products.product_type and has_packaging
    const [prodCols] = await db.query('DESCRIBE products');
    if (!prodCols.some((c) => c.Field === 'product_type')) {
      await db.query("ALTER TABLE products ADD COLUMN product_type ENUM('food', 'drink') NOT NULL DEFAULT 'food' AFTER name");
      console.log('✓ Added column `product_type` to `products`');
    }
    if (!prodCols.some((c) => c.Field === 'has_packaging')) {
      await db.query('ALTER TABLE products ADD COLUMN has_packaging TINYINT(1) NOT NULL DEFAULT 0 AFTER is_available');
      console.log('✓ Added column `has_packaging` to `products`');
    }

    // 3. product_packagings table & is_default column
    await db.query(`
      CREATE TABLE IF NOT EXISTS product_packagings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        packaging_name VARCHAR(100) NOT NULL,
        units_per_package INT NOT NULL DEFAULT 1,
        price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        is_available TINYINT(1) NOT NULL DEFAULT 1,
        is_default TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
        INDEX idx_pkg_product (product_id),
        INDEX idx_pkg_available (is_available)
      ) ENGINE=InnoDB;
    `);
    const [pkgCols] = await db.query('DESCRIBE product_packagings');
    if (!pkgCols.some((c) => c.Field === 'is_default')) {
      await db.query('ALTER TABLE product_packagings ADD COLUMN is_default TINYINT(1) NOT NULL DEFAULT 0 AFTER is_available');
      console.log('✓ Added column `is_default` to `product_packagings`');
    }
    console.log('✓ Verified table `product_packagings`');

    // 4. order_items columns
    const [orderCols] = await db.query('DESCRIBE order_items');
    if (!orderCols.some((c) => c.Field === 'packaging_id')) {
      await db.query('ALTER TABLE order_items ADD COLUMN packaging_id INT NULL AFTER product_id');
      console.log('✓ Added column `packaging_id` to `order_items`');
    }
    if (!orderCols.some((c) => c.Field === 'packaging_name')) {
      await db.query('ALTER TABLE order_items ADD COLUMN packaging_name VARCHAR(100) NULL AFTER product_name');
      console.log('✓ Added column `packaging_name` to `order_items`');
    }
    if (!orderCols.some((c) => c.Field === 'units_per_package')) {
      await db.query('ALTER TABLE order_items ADD COLUMN units_per_package INT NOT NULL DEFAULT 1 AFTER packaging_name');
      console.log('✓ Added column `units_per_package` to `order_items`');
    }
    if (!orderCols.some((c) => c.Field === 'package_count')) {
      await db.query('ALTER TABLE order_items ADD COLUMN package_count INT NOT NULL DEFAULT 1 AFTER units_per_package');
      console.log('✓ Added column `package_count` to `order_items`');
    }

    // 5. shop_settings columns
    const [setCols] = await db.query('DESCRIBE shop_settings');
    if (!setCols.some((c) => c.Field === 'customer_name_enabled')) {
      await db.query('ALTER TABLE shop_settings ADD COLUMN customer_name_enabled TINYINT(1) NOT NULL DEFAULT 1 AFTER address');
      console.log('✓ Added `customer_name_enabled` to `shop_settings`');
    }
    if (!setCols.some((c) => c.Field === 'customer_phone_enabled')) {
      await db.query('ALTER TABLE shop_settings ADD COLUMN customer_phone_enabled TINYINT(1) NOT NULL DEFAULT 1 AFTER customer_name_enabled');
      console.log('✓ Added `customer_phone_enabled` to `shop_settings`');
    }
    if (!setCols.some((c) => c.Field === 'customer_email_enabled')) {
      await db.query('ALTER TABLE shop_settings ADD COLUMN customer_email_enabled TINYINT(1) NOT NULL DEFAULT 0 AFTER customer_phone_enabled');
      console.log('✓ Added `customer_email_enabled` to `shop_settings`');
    }
    if (!setCols.some((c) => c.Field === 'cash_enabled')) {
      await db.query('ALTER TABLE shop_settings ADD COLUMN cash_enabled TINYINT(1) NOT NULL DEFAULT 1 AFTER currency');
      console.log('✓ Added `cash_enabled` to `shop_settings`');
    }
    if (!setCols.some((c) => c.Field === 'khqr_enabled')) {
      await db.query('ALTER TABLE shop_settings ADD COLUMN khqr_enabled TINYINT(1) NOT NULL DEFAULT 1 AFTER cash_enabled');
      console.log('✓ Added `khqr_enabled` to `shop_settings`');
    }
    if (!setCols.some((c) => c.Field === 'default_payment_method')) {
      await db.query("ALTER TABLE shop_settings ADD COLUMN default_payment_method ENUM('cash', 'bakong_khqr') NOT NULL DEFAULT 'cash' AFTER khqr_enabled");
      console.log('✓ Added `default_payment_method` to `shop_settings`');
    }
    if (!setCols.some((c) => c.Field === 'khqr_tracking_enabled')) {
      await db.query('ALTER TABLE shop_settings ADD COLUMN khqr_tracking_enabled TINYINT(1) NOT NULL DEFAULT 1 AFTER default_payment_method');
      console.log('✓ Added `khqr_tracking_enabled` to `shop_settings`');
    }

    // 6. Update category & product classifications
    await db.query("UPDATE categories SET type = 'drink' WHERE name LIKE '%Drink%' OR name LIKE '%Beverage%' OR slug = 'drinks-beverages'");
    await db.query("UPDATE products SET product_type = 'drink' WHERE name LIKE '%Beer%' OR name LIKE '%Coffee%' OR name LIKE '%Soda%' OR name LIKE '%Juice%'");
    await db.query("UPDATE products SET product_type = 'food' WHERE product_type IS NULL OR product_type = ''");

    // 7. Seed Coca-Cola as another drink example with multiple packaging options
    const [existingCoke] = await db.query("SELECT id FROM products WHERE name LIKE '%Coca-Cola%' OR name LIKE '%Coke%' LIMIT 1");
    let cokeId;
    if (existingCoke.length === 0) {
      const [catRows] = await db.query("SELECT id FROM categories WHERE type = 'drink' LIMIT 1");
      const drinkCatId = catRows[0]?.id || 4;
      const [insertRes] = await db.query(`
        INSERT INTO products (category_id, name, product_type, description, price, currency, image_url, is_available, has_packaging)
        VALUES (?, 'Coca-Cola Original', 'drink', 'Classic refreshing ice-cold soda in can or carton.', 0.75, 'USD', 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500', 1, 1)
      `, [drinkCatId]);
      cokeId = insertRes.insertId;
      console.log('✓ Seeded Coca-Cola Original (ID: ' + cokeId + ')');
    } else {
      cokeId = existingCoke[0].id;
    }

    const [cokePkgs] = await db.query('SELECT id FROM product_packagings WHERE product_id = ?', [cokeId]);
    if (cokePkgs.length === 0) {
      await db.query(`
        INSERT INTO product_packagings (product_id, packaging_name, units_per_package, price, is_available, is_default) VALUES
        (?, '1 Can', 1, 0.75, 1, 1),
        (?, '6 Cans (Pack)', 6, 4.00, 1, 0),
        (?, '24 Cans (Carton)', 24, 15.00, 1, 0)
      `, [cokeId, cokeId, cokeId]);
      console.log('✓ Seeded packaging options for Coca-Cola: 1 Can ($0.75), 6 Cans ($4.00), 24 Cans ($15.00)');
    }

    console.log('=== Stage 2 Migration Finished Successfully! ===');
    process.exit(0);
  } catch (err) {
    console.error('Migration error:', err);
    process.exit(1);
  }
}

runStage2Migration();
