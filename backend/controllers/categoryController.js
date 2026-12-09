const db = require('../config/database');

/**
 * Get all active categories (Customer & Admin)
 * Supports query params: ?type=food|drink&admin=true
 */
async function getAllCategories(req, res) {
  try {
    const isAdmin = req.query.admin === 'true';
    const { type } = req.query;

    let query = isAdmin
      ? 'SELECT * FROM categories WHERE 1=1'
      : 'SELECT * FROM categories WHERE is_active = 1';
    const params = [];

    if (type && (type === 'food' || type === 'drink')) {
      query += ' AND type = ?';
      params.push(type);
    }

    query += ' ORDER BY display_order ASC, name ASC';

    const [categories] = await db.query(query, params);
    res.json({ success: true, categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Create a new category (Admin)
 */
async function createCategory(req, res) {
  const { name, name_km, name_zh, nameKm, nameZh, type = 'food', description, displayOrder, isActive } = req.body;

  if (!name || name.trim() === '') {
    return res.status(400).json({ success: false, message: 'Category name is required' });
  }

  const finalKm = (name_km || nameKm || '').trim() || null;
  const finalZh = (name_zh || nameZh || '').trim() || null;

  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');

  try {
    const [result] = await db.query(
      'INSERT INTO categories (name, name_km, name_zh, slug, type, description, display_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        name.trim(),
        finalKm,
        finalZh,
        slug,
        type === 'drink' ? 'drink' : 'food',
        description || null,
        displayOrder || 0,
        isActive !== undefined ? isActive : 1,
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Category created successfully',
      categoryId: result.insertId,
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ success: false, message: 'Category name already exists' });
    }
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Update Category (Admin)
 */
async function updateCategory(req, res) {
  const { id } = req.params;
  const { name, name_km, name_zh, nameKm, nameZh, type, description, displayOrder, isActive } = req.body;

  try {
    const [existing] = await db.query('SELECT * FROM categories WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }

    const current = existing[0];
    const finalKm = name_km !== undefined ? (name_km ? name_km.trim() : null) : (nameKm !== undefined ? (nameKm ? nameKm.trim() : null) : current.name_km);
    const finalZh = name_zh !== undefined ? (name_zh ? name_zh.trim() : null) : (nameZh !== undefined ? (nameZh ? nameZh.trim() : null) : current.name_zh);

    const slug = name
      ? name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')
      : current.slug;

    await db.query(
      `UPDATE categories 
       SET name = COALESCE(?, name),
           name_km = ?,
           name_zh = ?,
           slug = COALESCE(?, slug),
           type = COALESCE(?, type),
           description = COALESCE(?, description),
           display_order = COALESCE(?, display_order),
           is_active = COALESCE(?, is_active)
       WHERE id = ?`,
      [
        name || null,
        finalKm,
        finalZh,
        slug,
        type ? (type === 'drink' ? 'drink' : 'food') : null,
        description !== undefined ? description : null,
        displayOrder !== undefined ? displayOrder : null,
        isActive !== undefined ? isActive : null,
        id,
      ]
    );

    res.json({ success: true, message: 'Category updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Delete Category (Admin)
 */
async function deleteCategory(req, res) {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM categories WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }
    res.json({ success: true, message: 'Category deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = {
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
