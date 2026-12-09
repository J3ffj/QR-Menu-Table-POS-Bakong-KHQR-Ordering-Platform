const db = require('../config/database');
const QRCode = require('qrcode');

/**
 * Get all tables (Customer & Admin)
 * Supports query: ?status=active
 */
async function getAllTables(req, res) {
  const { status } = req.query;

  try {
    let sql = 'SELECT * FROM `tables`';
    const params = [];

    if (status) {
      sql += ' WHERE status = ?';
      params.push(status);
    }

    // Natural numeric ordering: 1, 2, ..., 9, 10, 11
    sql += ' ORDER BY CAST(table_number AS UNSIGNED), table_number ASC';

    const [tables] = await db.query(sql, params);

    // Fetch active order count and unpaid total per table for quick dashboard visibility
    const [orderStats] = await db.query(`
      SELECT 
        table_number,
        COUNT(CASE WHEN order_status != 'cancelled' THEN 1 END) as total_orders_count,
        COUNT(CASE WHEN payment_status = 'unpaid' AND order_status != 'cancelled' THEN 1 END) as active_unpaid_count,
        COALESCE(SUM(CASE WHEN payment_status = 'unpaid' AND order_status != 'cancelled' THEN total_amount ELSE 0 END), 0) as active_unpaid_amount
      FROM orders
      GROUP BY table_number
    `);

    const statsMap = {};
    orderStats.forEach((st) => {
      statsMap[String(st.table_number).trim()] = {
        totalOrdersCount: parseInt(st.total_orders_count, 10) || 0,
        activeUnpaidCount: parseInt(st.active_unpaid_count, 10) || 0,
        activeUnpaidAmount: parseFloat(st.active_unpaid_amount) || 0,
      };
    });

    const enrichedTables = tables.map((tbl) => {
      const st = statsMap[String(tbl.table_number).trim()] || {
        totalOrdersCount: 0,
        activeUnpaidCount: 0,
        activeUnpaidAmount: 0,
      };
      return {
        ...tbl,
        ...st,
      };
    });

    res.json({
      success: true,
      tables: enrichedTables,
      total: enrichedTables.length,
    });
  } catch (error) {
    console.error('Get tables error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Create a new table number (Admin)
 */
async function createTable(req, res) {
  const { tableNumber, tableName, tableType = 'dine_in', status = 'active' } = req.body;

  if (!tableNumber || !String(tableNumber).trim()) {
    return res.status(400).json({
      success: false,
      message: 'Table number is required.',
    });
  }

  const cleanNumber = String(tableNumber).trim();
  const cleanStatus = status === 'inactive' ? 'inactive' : 'active';
  const cleanType = tableType === 'online' ? 'online' : 'dine_in';
  const cleanName = tableName && String(tableName).trim() ? String(tableName).trim() : null;

  try {
    // Check for duplicate table number
    const [existing] = await db.query('SELECT id FROM `tables` WHERE table_number = ? LIMIT 1', [cleanNumber]);
    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Table number "${cleanNumber}" already exists. Duplicate numbers are not allowed.`,
      });
    }

    const [result] = await db.query(
      'INSERT INTO `tables` (table_number, table_name, table_type, status) VALUES (?, ?, ?, ?)',
      [cleanNumber, cleanName, cleanType, cleanStatus]
    );

    const [newTable] = await db.query('SELECT * FROM `tables` WHERE id = ?', [result.insertId]);

    res.status(201).json({
      success: true,
      message: `Table number "${cleanNumber}" created successfully.`,
      table: newTable[0],
    });
  } catch (error) {
    console.error('Create table error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Update an existing table number (Admin)
 */
async function updateTable(req, res) {
  const { id } = req.params;
  const { tableNumber, tableName, tableType, status } = req.body;

  try {
    const [existingRows] = await db.query('SELECT * FROM `tables` WHERE id = ?', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Table not found.',
      });
    }

    const currentTable = existingRows[0];
    const newNumber = tableNumber !== undefined ? String(tableNumber).trim() : currentTable.table_number;
    const newName = tableName !== undefined ? (String(tableName).trim() || null) : currentTable.table_name;
    const newType = tableType !== undefined ? (tableType === 'online' ? 'online' : 'dine_in') : (currentTable.table_type || 'dine_in');
    const newStatus = status !== undefined ? (status === 'inactive' ? 'inactive' : 'active') : currentTable.status;

    if (!newNumber) {
      return res.status(400).json({
        success: false,
        message: 'Table number cannot be empty.',
      });
    }

    // Check duplicate table number on other records
    if (newNumber !== currentTable.table_number) {
      const [duplicate] = await db.query(
        'SELECT id FROM `tables` WHERE table_number = ? AND id != ? LIMIT 1',
        [newNumber, id]
      );
      if (duplicate.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Table number "${newNumber}" already exists. Duplicate numbers are not allowed.`,
        });
      }
    }

    await db.query(
      'UPDATE `tables` SET table_number = ?, table_name = ?, table_type = ?, status = ? WHERE id = ?',
      [newNumber, newName, newType, newStatus, id]
    );

    const [updatedRows] = await db.query('SELECT * FROM `tables` WHERE id = ?', [id]);

    res.json({
      success: true,
      message: `Table number "${newNumber}" updated successfully.`,
      table: updatedRows[0],
    });
  } catch (error) {
    console.error('Update table error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Delete a table number (Admin)
 * Historical orders maintain their table_number string.
 */
async function deleteTable(req, res) {
  const { id } = req.params;

  try {
    const [existingRows] = await db.query('SELECT * FROM `tables` WHERE id = ?', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Table not found.',
      });
    }

    const tableToDelete = existingRows[0];

    await db.query('DELETE FROM `tables` WHERE id = ?', [id]);

    res.json({
      success: true,
      message: `Table number "${tableToDelete.table_number}" deleted successfully.`,
      deletedId: id,
    });
  } catch (error) {
    console.error('Delete table error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Get QR code data for a specific table
 */
async function getTableQR(req, res) {
  const { id } = req.params;
  const { baseUrl } = req.query;

  try {
    const [rows] = await db.query(
      'SELECT * FROM `tables` WHERE id = ? OR table_number = ? LIMIT 1',
      [id, id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Table not found.' });
    }

    const table = rows[0];
    const clientBase = (baseUrl || process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
    const menuUrl = `${clientBase}/?table=${encodeURIComponent(table.table_number)}`;

    const qrDataUrl = await QRCode.toDataURL(menuUrl, {
      width: 450,
      margin: 2,
      color: {
        dark: '#1e293b',
        light: '#ffffff',
      },
    });

    res.json({
      success: true,
      table,
      targetUrl: menuUrl,
      qrImage: qrDataUrl,
    });
  } catch (error) {
    console.error('Table QR generation error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = {
  getAllTables,
  createTable,
  updateTable,
  deleteTable,
  getTableQR,
};
