const db = require('../config/database');

async function runTableMigration() {
  console.log('--- RUNNING TABLE MANAGEMENT MIGRATION ---');

  const createTableSql = `
    CREATE TABLE IF NOT EXISTS \`tables\` (
      \`id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`table_number\` VARCHAR(50) NOT NULL UNIQUE,
      \`table_name\` VARCHAR(100) NULL,
      \`status\` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX \`idx_table_number\` (\`table_number\`),
      INDEX \`idx_table_status\` (\`status\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `;

  try {
    await db.query(createTableSql);
    console.log('✓ `tables` table created or already exists.');

    // Seed initial table numbers 1 to 10 if not present
    for (let i = 1; i <= 10; i++) {
      const tableNumber = String(i);
      const [existing] = await db.query('SELECT id FROM `tables` WHERE table_number = ?', [tableNumber]);
      if (existing.length === 0) {
        await db.query(
          'INSERT INTO `tables` (table_number, table_name, status) VALUES (?, ?, ?)',
          [tableNumber, `Table ${tableNumber}`, 'active']
        );
        console.log(`  + Seeded table number: [ ${tableNumber} ]`);
      } else {
        console.log(`  * Table number [ ${tableNumber} ] already exists.`);
      }
    }

    const [allTables] = await db.query('SELECT * FROM `tables` ORDER BY CAST(table_number AS UNSIGNED), table_number ASC');
    console.log(`\nTotal tables in database: ${allTables.length}`);
    allTables.forEach((t) => {
      console.log(`  - ID: ${t.id} | Number: [ ${t.table_number} ] | Status: ${t.status} | Name: ${t.table_name || 'N/A'}`);
    });

    console.log('✓ Table migration completed successfully.');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

runTableMigration();
