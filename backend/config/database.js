const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const pool = process.env.MYSQL_URL
  ? mysql.createPool(process.env.MYSQL_URL)
  : mysql.createPool({
      host: process.env.DB_HOST || process.env.MYSQLHOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || process.env.MYSQLPORT, 10) || 3306,
      user: process.env.DB_USER || process.env.MYSQLUSER || 'root',
      password: process.env.DB_PASSWORD || process.env.MYSQLPASSWORD || '',
      database: process.env.DB_NAME || process.env.MYSQLDATABASE || 'food_shop_db',
      waitForConnections: true,
      connectionLimit: 15,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    });

// Test connection helper
pool.getConnection()
  .then((conn) => {
    console.log('MySQL Pool connected successfully to database:', process.env.DB_NAME || 'food_shop_db');
    conn.release();
  })
  .catch((err) => {
    console.warn('MySQL Connection Warning:', err.message);
    console.warn('Make sure MySQL/Wamp/Laragon is running on port', process.env.DB_PORT || 3306);
  });

module.exports = pool;
