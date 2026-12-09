const db = require('../config/database');

async function runPackagingMigration() {
  console.log('Running Drink Packaging Migration...');
  try {
    // 1. Create product_packagings table
    await db.query(`
      CREATE TABLE IF NOT EXISTS product_packagings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        packaging_name VARCHAR(100) NOT NULL,
        units_per_package INT NOT NULL DEFAULT 1,
        price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        is_available TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
        INDEX idx_pkg_product (product_id),
        INDEX idx_pkg_available (is_available)
      ) ENGINE=InnoDB;
    `);
    console.log('product_packagings table created or exists.');

    // 2. Add has_packaging column to products if not exists
    const [prodCols] = await db.query('DESCRIBE products');
    const hasPkgCol = prodCols.some((c) => c.Field === 'has_packaging');
    if (!hasPkgCol) {
      await db.query('ALTER TABLE products ADD COLUMN has_packaging TINYINT(1) NOT NULL DEFAULT 0 AFTER is_available');
      console.log('Added has_packaging column to products.');
    }

    // 3. Add packaging columns to order_items if not exists
    const [orderCols] = await db.query('DESCRIBE order_items');
    if (!orderCols.some((c) => c.Field === 'packaging_id')) {
      await db.query('ALTER TABLE order_items ADD COLUMN packaging_id INT NULL AFTER product_id');
      console.log('Added packaging_id column to order_items.');
    }
    if (!orderCols.some((c) => c.Field === 'packaging_name')) {
      await db.query('ALTER TABLE order_items ADD COLUMN packaging_name VARCHAR(100) NULL AFTER product_name');
      console.log('Added packaging_name column to order_items.');
    }
    if (!orderCols.some((c) => c.Field === 'units_per_package')) {
      await db.query('ALTER TABLE order_items ADD COLUMN units_per_package INT DEFAULT 1 AFTER packaging_name');
      console.log('Added units_per_package column to order_items.');
    }

    // 4. Seed sample drink product with multiple packaging options if not exists
    const [existingBeer] = await db.query("SELECT id FROM products WHERE name = 'Angkor Premium Beer' LIMIT 1");
    let beerId;
    if (existingBeer.length === 0) {
      const [insertRes] = await db.query(`
        INSERT INTO products (category_id, name, description, price, currency, image_url, is_available, has_packaging)
        VALUES (4, 'Angkor Premium Beer', 'Cambodia finest premium lager beer. Crisp, refreshing taste.', 1.00, 'USD', 'https://images.unsplash.com/photo-1608270146746-99e71ec91834?w=500', 1, 1)
      `);
      beerId = insertRes.insertId;
      console.log('Seeded Angkor Premium Beer (ID: ' + beerId + ')');
    } else {
      beerId = existingBeer[0].id;
      await db.query('UPDATE products SET has_packaging = 1 WHERE id = ?', [beerId]);
    }

    // Seed packaging options for the beer
    const [existingPackagings] = await db.query('SELECT id FROM product_packagings WHERE product_id = ?', [beerId]);
    if (existingPackagings.length === 0) {
      await db.query(`
        INSERT INTO product_packagings (product_id, packaging_name, units_per_package, price, is_available) VALUES
        (?, '1 Can', 1, 1.00, 1),
        (?, '12 Cans (Pack)', 12, 10.00, 1),
        (?, '24 Cans (Carton)', 24, 18.00, 1)
      `, [beerId, beerId, beerId]);
      console.log('Seeded 3 packaging options for Angkor Premium Beer: 1 Can ($1), 12 Cans Pack ($10), 24 Cans Carton ($18)');
    }

    console.log('Drink packaging migration completed successfully!');
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exit(1);
  }
}

runPackagingMigration();
