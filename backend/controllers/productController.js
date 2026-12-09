const db = require('../config/database');
const path = require('path');
const fs = require('fs');

/**
 * Get products (Customer and Admin)
 * Supports query params: ?type=food|drink&category=1&search=beef&available=1&admin=true
 */
// Helper to select the proper name based on language
const getLocalizedName = (product, lang) => {
  if (lang === 'km' && product.name_km) return product.name_km;
  if (lang === 'zh' && product.name_zh) return product.name_zh;
  return product.name; // fallback to English
};

// Updated getAllProducts to support ?lang=km|zh
async function getAllProducts(req, res) {
  const { category, search, available, admin, type, productType, lang } = req.query;
  const isAdmin = admin === 'true';
  const filterType = type || productType;
  
  try {
    let sql = `
      SELECT 
        p.*, 
        c.name as category_name,
        c.name_km as category_name_km,
        c.name_zh as category_name_zh,
        c.slug as category_slug,
        c.type as category_type
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE 1=1
    `;
    const params = [];

    // Filter by product_type (food or drink)
    if (filterType && (filterType === 'food' || filterType === 'drink')) {
      sql += ' AND p.product_type = ?';
      params.push(filterType);
    }

    // Filter available only for customer unless admin=true
    if (!isAdmin) {
      sql += ' AND p.is_available = 1 AND c.is_active = 1';
    } else if (available !== undefined && available !== '') {
      sql += ' AND p.is_available = ?';
      params.push(available === '1' || available === 'true' ? 1 : 0);
    }

    if (category) {
      sql += ' AND (p.category_id = ? OR c.slug = ?)';
      params.push(category, category);
    }

    if (search) {
      sql += ' AND (p.name LIKE ? OR p.description LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    sql += ' ORDER BY c.display_order ASC, p.id DESC';

    const [products] = await db.query(sql, params);

    if (products.length > 0) {
      const productIds = products.map((p) => p.id);
      const pkgSql = isAdmin
        ? 'SELECT * FROM product_packagings WHERE product_id IN (?) ORDER BY units_per_package ASC, price ASC'
        : 'SELECT * FROM product_packagings WHERE product_id IN (?) AND is_available = 1 ORDER BY units_per_package ASC, price ASC';

      const [packagings] = await db.query(pkgSql, [productIds]);

      const pkgMap = {};
      packagings.forEach((pkg) => {
        if (!pkgMap[pkg.product_id]) pkgMap[pkg.product_id] = [];
        pkgMap[pkg.product_id].push(pkg);
      });

      products.forEach((p) => {
        p.packagings = pkgMap[p.id] || [];
        // Add a display_name field respecting requested language
        p.display_name = getLocalizedName(p, lang);
      });
    }

    res.json({ success: true, count: products.length, products });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Get single product by ID with packagings
 */
async function getProductById(req, res) {
  const { id } = req.params;
  try {
    const [rows] = await db.query(
      `SELECT p.*, c.name as category_name, c.type as category_type 
       FROM products p 
       LEFT JOIN categories c ON p.category_id = c.id 
       WHERE p.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const product = rows[0];
    const [packagings] = await db.query(
      'SELECT * FROM product_packagings WHERE product_id = ? ORDER BY units_per_package ASC, price ASC',
      [id]
    );
    product.packagings = packagings || [];

    res.json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Create new Product (Admin)
 */
async function createProduct(req, res) {
  const {
    categoryId,
    name,
    name_km,
    name_zh,
    productType = 'food',
    description,
    description_km,
    description_zh,
    price,
    currency,
    isAvailable,
    imageUrl,
    hasPackaging,
    packagings,
  } = req.body;

  if (!categoryId || (!name && !name_km)) {
    return res.status(400).json({
      success: false,
      message: 'Category and Product Name are required.',
    });
  }

  // Khmer name support: if name_km is provided, ensure both name and name_km are handled
  const finalName = name ? name.trim() : (name_km ? name_km.trim() : '');
  const finalNameKm = name_km ? name_km.trim() : (name ? name.trim() : null);

  let parsedPackagings = [];
  if (packagings) {
    try {
      parsedPackagings = typeof packagings === 'string' ? JSON.parse(packagings) : packagings;
    } catch {
      parsedPackagings = [];
    }
  }

  const finalProductType = productType === 'drink' ? 'drink' : 'food';
  const isDrinkPackaging = (hasPackaging == '1' || hasPackaging === true) || (finalProductType === 'drink' && parsedPackagings.length > 0);

  let finalPrice = parseFloat(price || 0);
  if (isDrinkPackaging && parsedPackagings.length > 0 && (!price || parseFloat(price) === 0)) {
    finalPrice = parseFloat(parsedPackagings[0].price || 0);
  }

  // Image handling:
  // If an image file was uploaded, use the uploaded local server path.
  // Else if an external image URL was provided (http/https), use it.
  // Otherwise null.
  let finalImageUrl = null;
  if (req.file) {
    finalImageUrl = `/uploads/products/${req.file.filename}`;
  } else if (imageUrl && typeof imageUrl === 'string' && imageUrl.trim() !== '') {
    finalImageUrl = imageUrl.trim();
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [result] = await conn.query(
      `INSERT INTO products (category_id, name, name_km, name_zh, product_type, description, description_km, description_zh, price, currency, image_url, is_available, has_packaging)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        categoryId,
        finalName,
        finalNameKm,
        name_zh ? name_zh.trim() : null,
        finalProductType,
        description || null,
        description_km || null,
        description_zh || null,
        finalPrice,
        currency || 'KHR',
        finalImageUrl,
        isAvailable !== undefined ? (isAvailable == '1' || isAvailable === true ? 1 : 0) : 1,
        isDrinkPackaging ? 1 : 0,
      ]
    );

    const productId = result.insertId;

    if (isDrinkPackaging && Array.isArray(parsedPackagings) && parsedPackagings.length > 0) {
      for (const pkg of parsedPackagings) {
        if (pkg.packaging_name && pkg.packaging_name.trim()) {
          await conn.query(
            `INSERT INTO product_packagings (product_id, packaging_name, units_per_package, price, is_available, is_default)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              productId,
              pkg.packaging_name.trim(),
              parseInt(pkg.units_per_package, 10) || 1,
              parseFloat(pkg.price || 0),
              pkg.is_available !== undefined ? (pkg.is_available == '1' || pkg.is_available === true ? 1 : 0) : 1,
              pkg.is_default ? 1 : 0,
            ]
          );
        }
      }
    }

    await conn.commit();

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      productId,
    });
  } catch (error) {
    await conn.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    conn.release();
  }
}

/**
 * Update Product (Admin)
 */
async function updateProduct(req, res) {
  const { id } = req.params;
  const {
    categoryId,
    name,
    name_km,
    name_zh,
    productType,
    description,
    description_km,
    description_zh,
    price,
    currency,
    isAvailable,
    imageUrl,
    hasPackaging,
    packagings,
  } = req.body;

  const conn = await db.getConnection();
  try {
    const [existing] = await conn.query('SELECT * FROM products WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    // Image logic:
    // 1. If replacement image file is uploaded, use the new file path and unlink old file if local
    // 2. If external imageUrl is explicitly provided (non-empty string starting with http or data or not empty), use it
    // 3. Otherwise, preserve existing[0].image_url!
    let finalImageUrl = existing[0].image_url;
    if (req.file) {
      finalImageUrl = `/uploads/products/${req.file.filename}`;
      if (existing[0].image_url && existing[0].image_url.startsWith('/uploads/')) {
        const oldPath = path.join(__dirname, '..', existing[0].image_url);
        if (fs.existsSync(oldPath)) {
          try { fs.unlinkSync(oldPath); } catch (e) { /* ignore unlink error */ }
        }
      }
    } else if (imageUrl !== undefined && typeof imageUrl === 'string' && imageUrl.trim() !== '') {
      finalImageUrl = imageUrl.trim();
    }

    let parsedPackagings = null;
    if (packagings !== undefined) {
      try {
        parsedPackagings = typeof packagings === 'string' ? JSON.parse(packagings) : packagings;
      } catch {
        parsedPackagings = [];
      }
    }

    const finalProductType = productType !== undefined
      ? (productType === 'drink' ? 'drink' : 'food')
      : existing[0].product_type;

    const isDrinkPackaging = hasPackaging !== undefined
      ? (hasPackaging == '1' || hasPackaging === true ? 1 : 0)
      : (finalProductType === 'drink' && parsedPackagings && parsedPackagings.length > 0 ? 1 : existing[0].has_packaging);

    let finalPrice = price !== undefined ? parseFloat(price) : parseFloat(existing[0].price);
    if (isDrinkPackaging && parsedPackagings && parsedPackagings.length > 0 && finalPrice === 0) {
      finalPrice = parseFloat(parsedPackagings[0].price || 0);
    }

    await conn.beginTransaction();

    await conn.query(
      `UPDATE products 
       SET category_id = COALESCE(?, category_id),
           name = COALESCE(?, name),
           name_km = COALESCE(?, name_km),
           name_zh = COALESCE(?, name_zh),
           product_type = ?,
           description = COALESCE(?, description),
           description_km = COALESCE(?, description_km),
           description_zh = COALESCE(?, description_zh),
           price = ?,
           currency = COALESCE(?, currency),
           image_url = ?,
           is_available = COALESCE(?, is_available),
           has_packaging = ?
       WHERE id = ?`,
      [
        categoryId || null,
        name ? name.trim() : null,
        name_km !== undefined ? (name_km ? name_km.trim() : null) : null,
        name_zh !== undefined ? (name_zh ? name_zh.trim() : null) : null,
        finalProductType,
        description !== undefined ? description : null,
        description_km !== undefined ? description_km : null,
        description_zh !== undefined ? description_zh : null,
        finalPrice,
        currency || null,
        finalImageUrl,
        isAvailable !== undefined ? (isAvailable == '1' || isAvailable === true ? 1 : 0) : null,
        isDrinkPackaging,
        id,
      ]
    );

    if (parsedPackagings !== null) {
      await conn.query('DELETE FROM product_packagings WHERE product_id = ?', [id]);

      if (isDrinkPackaging === 1 && Array.isArray(parsedPackagings)) {
        for (const pkg of parsedPackagings) {
          if (pkg.packaging_name && pkg.packaging_name.trim()) {
            await conn.query(
              `INSERT INTO product_packagings (product_id, packaging_name, units_per_package, price, is_available, is_default)
               VALUES (?, ?, ?, ?, ?, ?)`,
              [
                id,
                pkg.packaging_name.trim(),
                parseInt(pkg.units_per_package, 10) || 1,
                parseFloat(pkg.price || 0),
                pkg.is_available !== undefined ? (pkg.is_available == '1' || pkg.is_available === true ? 1 : 0) : 1,
                pkg.is_default ? 1 : 0,
              ]
            );
          }
        }
      }
    }

    await conn.commit();

    res.json({ success: true, message: 'Product updated successfully' });
  } catch (error) {
    await conn.rollback();
    res.status(500).json({ success: false, message: error.message });
  } finally {
    conn.release();
  }
}

/**
 * Delete Product (Admin)
 */
async function deleteProduct(req, res) {
  const { id } = req.params;

  try {
    const [existing] = await db.query('SELECT * FROM products WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    if (existing[0].image_url && existing[0].image_url.startsWith('/uploads/')) {
      const oldPath = path.join(__dirname, '..', existing[0].image_url);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }

    await db.query('DELETE FROM products WHERE id = ?', [id]);
    res.json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Quick Toggle Product Availability (Admin)
 */
async function toggleAvailability(req, res) {
  const { id } = req.params;
  try {
    const [existing] = await db.query('SELECT is_available FROM products WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const newStatus = existing[0].is_available === 1 ? 0 : 1;
    await db.query('UPDATE products SET is_available = ? WHERE id = ?', [newStatus, id]);

    res.json({
      success: true,
      message: `Product is now ${newStatus === 1 ? 'Available' : 'Unavailable'}`,
      isAvailable: newStatus,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Standalone Packaging Controller Endpoints
 */
async function getPackagingsByProductId(req, res) {
  const { id } = req.params;
  try {
    const [packagings] = await db.query(
      'SELECT * FROM product_packagings WHERE product_id = ? ORDER BY units_per_package ASC, price ASC',
      [id]
    );
    res.json({ success: true, packagings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function addPackaging(req, res) {
  const { id } = req.params;
  const { packagingName, unitsPerPackage, price, isAvailable, isDefault } = req.body;

  if (!packagingName || price === undefined) {
    return res.status(400).json({ success: false, message: 'Packaging name and price are required' });
  }

  try {
    const [result] = await db.query(
      `INSERT INTO product_packagings (product_id, packaging_name, units_per_package, price, is_available, is_default)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id,
        packagingName.trim(),
        parseInt(unitsPerPackage, 10) || 1,
        parseFloat(price),
        isAvailable !== undefined ? (isAvailable ? 1 : 0) : 1,
        isDefault ? 1 : 0,
      ]
    );

    await db.query('UPDATE products SET has_packaging = 1 WHERE id = ?', [id]);

    res.status(201).json({ success: true, packagingId: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function updatePackaging(req, res) {
  const { id } = req.params;
  const { packagingName, unitsPerPackage, price, isAvailable, isDefault } = req.body;

  try {
    await db.query(
      `UPDATE product_packagings 
       SET packaging_name = COALESCE(?, packaging_name),
           units_per_package = COALESCE(?, units_per_package),
           price = COALESCE(?, price),
           is_available = COALESCE(?, is_available),
           is_default = COALESCE(?, is_default)
       WHERE id = ?`,
      [
        packagingName || null,
        unitsPerPackage !== undefined ? parseInt(unitsPerPackage, 10) : null,
        price !== undefined ? parseFloat(price) : null,
        isAvailable !== undefined ? (isAvailable ? 1 : 0) : null,
        isDefault !== undefined ? (isDefault ? 1 : 0) : null,
        id,
      ]
    );
    res.json({ success: true, message: 'Packaging updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

async function deletePackaging(req, res) {
  const { id } = req.params;
  try {
    await db.query('DELETE FROM product_packagings WHERE id = ?', [id]);
    res.json({ success: true, message: 'Packaging deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  toggleAvailability,
  getPackagingsByProductId,
  addPackaging,
  updatePackaging,
  deletePackaging,
};
