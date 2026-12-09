const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_food_shop_cambodia_2026';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

/**
 * Admin Login
 */
async function login(req, res) {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: 'Username and password are required',
    });
  }

  try {
    const [rows] = await db.query(
      'SELECT * FROM admins WHERE username = ? OR email = ? LIMIT 1',
      [username.trim(), username.trim()]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    const admin = rows[0];

    if (!admin.is_active) {
      return res.status(403).json({
        success: false,
        message: 'Account is deactivated. Please contact support.',
      });
    }

    const isMatch = await bcrypt.compare(password, admin.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Update last_login
    await db.query('UPDATE admins SET last_login = NOW() WHERE id = ?', [admin.id]);

    const token = jwt.sign(
      {
        id: admin.id,
        username: admin.username,
        email: admin.email,
        role: admin.role,
        fullName: admin.full_name,
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    res.json({
      success: true,
      message: 'Login successful',
      token,
      admin: {
        id: admin.id,
        username: admin.username,
        email: admin.email,
        fullName: admin.full_name,
        role: admin.role,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Server error during login' });
  }
}

/**
 * Get current authenticated admin
 */
async function getProfile(req, res) {
  try {
    const [rows] = await db.query(
      'SELECT id, username, email, full_name, role, is_active, last_login, created_at FROM admins WHERE id = ?',
      [req.admin.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Admin not found' });
    }

    res.json({ success: true, admin: rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Update Admin Password or Profile
 */
async function updateProfile(req, res) {
  const { fullName, email, currentPassword, newPassword } = req.body;

  try {
    const [rows] = await db.query('SELECT * FROM admins WHERE id = ?', [req.admin.id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Admin not found' });
    }

    const admin = rows[0];

    // If changing password, verify current password
    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ success: false, message: 'Current password is required to set new password' });
      }
      const isMatch = await bcrypt.compare(currentPassword, admin.password_hash);
      if (!isMatch) {
        return res.status(400).json({ success: false, message: 'Current password is incorrect' });
      }
      const newHash = await bcrypt.hash(newPassword, 10);
      await db.query('UPDATE admins SET password_hash = ? WHERE id = ?', [newHash, admin.id]);
    }

    // Update details
    await db.query(
      'UPDATE admins SET full_name = ?, email = ? WHERE id = ?',
      [fullName || admin.full_name, email || admin.email, admin.id]
    );

    res.json({ success: true, message: 'Profile updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Get all admin / staff users (Admin)
 */
async function getAllUsers(req, res) {
  try {
    const [users] = await db.query(
      'SELECT id, username, email, full_name, role, is_active, last_login, created_at, updated_at FROM admins ORDER BY id ASC'
    );
    res.json({ success: true, users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Create a new user (Admin)
 */
async function createUser(req, res) {
  const { username, email, password, fullName, role = 'admin', isActive = true } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ success: false, message: 'Username, email, and password are required' });
  }

  if (password.length < 6) {
    return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
  }

  try {
    const [existing] = await db.query(
      'SELECT id FROM admins WHERE username = ? OR email = ? LIMIT 1',
      [username.trim(), email.trim()]
    );

    if (existing.length > 0) {
      return res.status(400).json({ success: false, message: 'Username or email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      `INSERT INTO admins (username, email, password_hash, full_name, role, is_active)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [username.trim(), email.trim(), passwordHash, fullName?.trim() || username.trim(), role, isActive ? 1 : 0]
    );

    res.status(201).json({
      success: true,
      message: 'User created successfully',
      userId: result.insertId,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Update user details & status (Admin)
 */
async function updateUser(req, res) {
  const { id } = req.params;
  const { username, email, fullName, role, isActive } = req.body;

  try {
    const [rows] = await db.query('SELECT * FROM admins WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Check unique username/email if changed
    if (username || email) {
      const [conflict] = await db.query(
        'SELECT id FROM admins WHERE (username = ? OR email = ?) AND id != ? LIMIT 1',
        [username?.trim() || rows[0].username, email?.trim() || rows[0].email, id]
      );
      if (conflict.length > 0) {
        return res.status(400).json({ success: false, message: 'Username or email already in use by another account' });
      }
    }

    await db.query(
      `UPDATE admins 
       SET username = ?, email = ?, full_name = ?, role = ?, is_active = ?
       WHERE id = ?`,
      [
        username !== undefined ? username.trim() : rows[0].username,
        email !== undefined ? email.trim() : rows[0].email,
        fullName !== undefined ? fullName.trim() : rows[0].full_name,
        role !== undefined ? role : rows[0].role,
        isActive !== undefined ? (isActive ? 1 : 0) : rows[0].is_active,
        id,
      ]
    );

    res.json({ success: true, message: 'User updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Reset / Update user password (Admin)
 */
async function updateUserPassword(req, res) {
  const { id } = req.params;
  const { newPassword } = req.body;

  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });
  }

  try {
    const [rows] = await db.query('SELECT id FROM admins WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await db.query('UPDATE admins SET password_hash = ? WHERE id = ?', [passwordHash, id]);

    res.json({ success: true, message: 'Password updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * Delete a user (Admin)
 */
async function deleteUser(req, res) {
  const { id } = req.params;

  // Prevent deleting own account
  if (parseInt(id, 10) === req.admin.id) {
    return res.status(400).json({ success: false, message: 'You cannot delete your own logged-in account' });
  }

  try {
    const [target] = await db.query('SELECT role FROM admins WHERE id = ?', [id]);
    if (target.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Ensure at least one active admin remains
    const [adminCount] = await db.query("SELECT COUNT(*) as count FROM admins WHERE role = 'admin' AND is_active = 1");
    if (target[0].role === 'admin' && adminCount[0].count <= 1) {
      return res.status(400).json({ success: false, message: 'Cannot delete the only active Admin account' });
    }

    await db.query('DELETE FROM admins WHERE id = ?', [id]);
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = {
  login,
  getProfile,
  updateProfile,
  getAllUsers,
  createUser,
  updateUser,
  updateUserPassword,
  deleteUser,
};
