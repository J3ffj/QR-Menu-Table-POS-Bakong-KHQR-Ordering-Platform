import React, { useState, useEffect } from 'react';
import {
  Users,
  UserPlus,
  Key,
  Shield,
  UserCheck,
  UserX,
  Edit2,
  Trash2,
  Search,
  Check,
  X,
  ToggleLeft,
  ToggleRight,
  AlertCircle,
  RefreshCw,
  Eye,
  EyeOff,
} from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';

export default function AdminUsersPage() {
  const { t } = useLanguage();
  const { admin: currentAdmin } = useAuth();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all'); // 'all', 'admin', 'manager'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all', 'active', 'inactive'

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const [selectedUser, setSelectedUser] = useState(null);
  const [formError, setFormError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Form states
  const [addForm, setAddForm] = useState({
    username: '',
    fullName: '',
    email: '',
    password: '',
    role: 'admin',
    isActive: true,
  });

  const [editForm, setEditForm] = useState({
    username: '',
    fullName: '',
    email: '',
    role: 'admin',
    isActive: true,
  });

  const [passwordForm, setPasswordForm] = useState({
    newPassword: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get('/auth/users');
      if (res.data.success) {
        setUsers(res.data.users || []);
      }
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const triggerSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  // Add User
  const handleOpenAdd = () => {
    setFormError('');
    setAddForm({
      username: '',
      fullName: '',
      email: '',
      password: '',
      role: 'admin',
      isActive: true,
    });
    setIsAddModalOpen(true);
  };

  const handleSaveAdd = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!addForm.username.trim() || !addForm.email.trim() || !addForm.password) {
      setFormError('Username, email, and password are required.');
      return;
    }
    if (addForm.password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/auth/users', addForm);
      if (res.data.success) {
        setIsAddModalOpen(false);
        triggerSuccess(`User "${addForm.username}" created successfully!`);
        fetchUsers();
      }
    } catch (err) {
      setFormError(err.response?.data?.message || err.message || 'Failed to create user');
    } finally {
      setSubmitting(false);
    }
  };

  // Edit User
  const handleOpenEdit = (user) => {
    setSelectedUser(user);
    setFormError('');
    setEditForm({
      username: user.username,
      fullName: user.full_name || '',
      email: user.email || '',
      role: user.role || 'admin',
      isActive: Boolean(user.is_active),
    });
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!editForm.username.trim() || !editForm.email.trim()) {
      setFormError('Username and email are required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.put(`/auth/users/${selectedUser.id}`, editForm);
      if (res.data.success) {
        setIsEditModalOpen(false);
        triggerSuccess(`User "${editForm.username}" updated successfully!`);
        fetchUsers();
      }
    } catch (err) {
      setFormError(err.response?.data?.message || err.message || 'Failed to update user');
    } finally {
      setSubmitting(false);
    }
  };

  // Change Password
  const handleOpenPassword = (user) => {
    setSelectedUser(user);
    setFormError('');
    setPasswordForm({ newPassword: '', confirmPassword: '' });
    setShowPassword(false);
    setIsPasswordModalOpen(true);
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!passwordForm.newPassword) {
      setFormError('New password is required.');
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.put(`/auth/users/${selectedUser.id}/password`, {
        newPassword: passwordForm.newPassword,
      });
      if (res.data.success) {
        setIsPasswordModalOpen(false);
        triggerSuccess(`Password for "${selectedUser.username}" changed successfully!`);
      }
    } catch (err) {
      setFormError(err.response?.data?.message || err.message || 'Failed to update password');
    } finally {
      setSubmitting(false);
    }
  };

  // Toggle Active Status
  const handleToggleStatus = async (user) => {
    if (user.id === currentAdmin?.id) {
      alert('You cannot deactivate your own logged-in account.');
      return;
    }

    const newStatus = !user.is_active;
    try {
      await api.put(`/auth/users/${user.id}`, { isActive: newStatus });
      fetchUsers();
      triggerSuccess(`User "${user.username}" status updated to ${newStatus ? 'Active' : 'Inactive'}.`);
    } catch (err) {
      alert('Failed to update status: ' + (err.response?.data?.message || err.message));
    }
  };

  // Delete User
  const handleOpenDelete = (user) => {
    if (user.id === currentAdmin?.id) {
      alert('You cannot delete your own logged-in account.');
      return;
    }
    setSelectedUser(user);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedUser) return;
    setSubmitting(true);
    try {
      const res = await api.delete(`/auth/users/${selectedUser.id}`);
      if (res.data.success) {
        setIsDeleteModalOpen(false);
        triggerSuccess(`User "${selectedUser.username}" deleted successfully.`);
        fetchUsers();
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Failed to delete user');
    } finally {
      setSubmitting(false);
    }
  };

  // Filter users
  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (statusFilter === 'active' && !u.is_active) return false;
    if (statusFilter === 'inactive' && u.is_active) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = (u.full_name || '').toLowerCase().includes(q);
      const matchUsername = (u.username || '').toLowerCase().includes(q);
      const matchEmail = (u.email || '').toLowerCase().includes(q);
      if (!matchName && !matchUsername && !matchEmail) return false;
    }

    return true;
  });

  const activeCount = users.filter((u) => u.is_active).length;
  const adminCount = users.filter((u) => u.role === 'admin').length;
  const managerCount = users.filter((u) => u.role === 'manager').length;

  return (
    <div>
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800 }}>{t('userManagement')}</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Manage staff & admin logins, assign roles, and update passwords
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button onClick={fetchUsers} className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
          <button onClick={handleOpenAdd} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <UserPlus size={16} />
            <span>{t('addUser')}</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div style={{ background: '#d1fae5', color: '#065f46', padding: 12, borderRadius: 8, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
          <Check size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Summary Stat Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 16,
          marginBottom: 20,
        }}
      >
        <div className="table-card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 12 }}>
            <Users size={16} color="var(--primary)" />
            <span>Total Accounts</span>
          </div>
          <div style={{ fontSize: 26, fontWeight: 900, color: 'var(--text-main)', marginTop: 4 }}>
            {users.length}
          </div>
        </div>

        <div className="table-card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 12 }}>
            <UserCheck size={16} color="#059669" />
            <span>Active Logins</span>
          </div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#059669', marginTop: 4 }}>
            {activeCount}
          </div>
        </div>

        <div className="table-card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 12 }}>
            <Shield size={16} color="#2563eb" />
            <span>Administrators</span>
          </div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#2563eb', marginTop: 4 }}>
            {adminCount}
          </div>
        </div>

        <div className="table-card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 12 }}>
            <Shield size={16} color="#f59e0b" />
            <span>Managers / Staff</span>
          </div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#f59e0b', marginTop: 4 }}>
            {managerCount}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="table-card" style={{ padding: 16, marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
          {/* Role Filters */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              onClick={() => setRoleFilter('all')}
              className={`btn btn-sm ${roleFilter === 'all' ? 'btn-primary' : 'btn-outline'}`}
            >
              All Roles ({users.length})
            </button>
            <button
              onClick={() => setRoleFilter('admin')}
              className={`btn btn-sm ${roleFilter === 'admin' ? 'btn-primary' : 'btn-outline'}`}
            >
              Admins ({adminCount})
            </button>
            <button
              onClick={() => setRoleFilter('manager')}
              className={`btn btn-sm ${roleFilter === 'manager' ? 'btn-primary' : 'btn-outline'}`}
            >
              Managers ({managerCount})
            </button>
          </div>

          {/* Search Box */}
          <div style={{ position: 'relative', minWidth: 260 }}>
            <Search
              size={16}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              placeholder="Search user, name, or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="form-input"
              style={{ paddingLeft: 38 }}
            />
          </div>
        </div>
      </div>

      {/* Users Data Table */}
      <div className="table-card">
        <div className="table-responsive" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>User Account</th>
                <th>Email Address</th>
                <th>Role</th>
                <th>Account Status</th>
                <th>Last Login</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: 30 }}>
                    Loading user accounts...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>
                    No users found matching your filters.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isActive = Boolean(u.is_active);
                  const isCurrent = u.id === currentAdmin?.id;
                  const initials = (u.full_name || u.username)
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2);

                  return (
                    <tr key={u.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div
                            style={{
                              width: 38,
                              height: 38,
                              borderRadius: '50%',
                              background: u.role === 'admin' ? 'rgba(37, 99, 235, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                              color: u.role === 'admin' ? '#2563eb' : '#d97706',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 800,
                              fontSize: 13,
                            }}
                          >
                            {initials}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span>{u.full_name || u.username}</span>
                              {isCurrent && (
                                <span
                                  style={{
                                    fontSize: 10,
                                    background: 'var(--primary)',
                                    color: '#fff',
                                    padding: '2px 6px',
                                    borderRadius: 4,
                                    fontWeight: 700,
                                  }}
                                >
                                  You
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                              @{u.username}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span style={{ fontSize: 13, color: 'var(--text-main)' }}>{u.email}</span>
                      </td>

                      <td>
                        <span
                          className="badge"
                          style={{
                            fontSize: 11,
                            padding: '3px 8px',
                            textTransform: 'uppercase',
                            background: u.role === 'admin' ? 'rgba(37, 99, 235, 0.12)' : 'rgba(245, 158, 11, 0.12)',
                            color: u.role === 'admin' ? '#2563eb' : '#d97706',
                            border: `1px solid ${u.role === 'admin' ? 'rgba(37, 99, 235, 0.25)' : 'rgba(245, 158, 11, 0.25)'}`,
                          }}
                        >
                          {u.role === 'admin' ? 'Admin' : 'Manager'}
                        </span>
                      </td>

                      <td>
                        <button
                          onClick={() => handleToggleStatus(u)}
                          disabled={isCurrent}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: isCurrent ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            fontSize: 12,
                            fontWeight: 700,
                            color: isActive ? '#059669' : '#dc2626',
                            opacity: isCurrent ? 0.75 : 1,
                          }}
                          title={isCurrent ? 'You cannot deactivate your own account' : 'Click to toggle status'}
                        >
                          {isActive ? <ToggleRight size={22} /> : <ToggleLeft size={22} />}
                          <span>{isActive ? 'Active' : 'Inactive'}</span>
                        </button>
                      </td>

                      <td>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {u.last_login ? new Date(u.last_login).toLocaleString() : 'Never logged in'}
                        </span>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            onClick={() => handleOpenPassword(u)}
                            className="btn btn-outline btn-sm"
                            title="Change Password"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                          >
                            <Key size={13} color="var(--primary)" />
                            <span>Password</span>
                          </button>

                          <button
                            onClick={() => handleOpenEdit(u)}
                            className="btn btn-outline btn-sm"
                            title="Edit User"
                          >
                            <Edit2 size={13} />
                          </button>

                          <button
                            onClick={() => handleOpenDelete(u)}
                            disabled={isCurrent}
                            className="btn btn-outline btn-sm"
                            title={isCurrent ? 'Cannot delete current account' : 'Delete User'}
                            style={{ color: '#dc2626', opacity: isCurrent ? 0.4 : 1, cursor: isCurrent ? 'not-allowed' : 'pointer' }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================
          MODAL: ADD NEW USER
         ======================================================== */}
      {isAddModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 480 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 18, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <UserPlus size={18} color="var(--primary)" />
                <span>{t('addUser')}</span>
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} color="var(--text-muted)" />
              </button>
            </div>

            {formError && (
              <div style={{ background: '#fee2e2', color: '#dc2626', padding: 12, borderRadius: 8, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <AlertCircle size={16} />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSaveAdd}>
              <div className="form-group">
                <label className="form-label">{t('userUsername')} *</label>
                <input
                  type="text"
                  required
                  value={addForm.username}
                  onChange={(e) => setAddForm({ ...addForm, username: e.target.value })}
                  className="form-input"
                  style={{ fontFamily: 'monospace', fontWeight: 600 }}
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('userFullName')} *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sok Piseth"
                  value={addForm.fullName}
                  onChange={(e) => setAddForm({ ...addForm, fullName: e.target.value })}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('userEmail')} *</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. manager@khmertaste.com"
                  value={addForm.email}
                  onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('userPassword')} * (Min. 6 chars)</label>
                <input
                  type="password"
                  required
                  value={addForm.password}
                  onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('userRole')}</label>
                <select
                  value={addForm.role}
                  onChange={(e) => setAddForm({ ...addForm, role: e.target.value })}
                  className="form-select"
                >
                  <option value="admin">{t('roleAdmin')}</option>
                  <option value="manager">{t('roleManager')}</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">{t('userStatus')}</label>
                <select
                  value={addForm.isActive ? 'active' : 'inactive'}
                  onChange={(e) => setAddForm({ ...addForm, isActive: e.target.value === 'active' })}
                  className="form-select"
                >
                  <option value="active">Active (Permitted to log in)</option>
                  <option value="inactive">Inactive (Access blocked)</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="btn btn-outline" style={{ flex: 1 }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn btn-primary" style={{ flex: 1 }}>
                  {submitting ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: EDIT USER
         ======================================================== */}
      {isEditModalOpen && selectedUser && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 480 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 18, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Edit2 size={18} color="var(--primary)" />
                <span>{t('editUser')}: {selectedUser.username}</span>
              </h3>
              <button onClick={() => setIsEditModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} color="var(--text-muted)" />
              </button>
            </div>

            {formError && (
              <div style={{ background: '#fee2e2', color: '#dc2626', padding: 12, borderRadius: 8, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <AlertCircle size={16} />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSaveEdit}>
              <div className="form-group">
                <label className="form-label">{t('userUsername')} *</label>
                <input
                  type="text"
                  required
                  value={editForm.username}
                  onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                  className="form-input"
                  style={{ fontFamily: 'monospace', fontWeight: 600 }}
                />
                <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginTop: 4 }}>
                  Used to sign in to the Admin Dashboard.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">{t('userFullName')} *</label>
                <input
                  type="text"
                  required
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('userEmail')} *</label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('userRole')}</label>
                <select
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                  className="form-select"
                >
                  <option value="admin">{t('roleAdmin')}</option>
                  <option value="manager">{t('roleManager')}</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">{t('userStatus')}</label>
                <select
                  value={editForm.isActive ? 'active' : 'inactive'}
                  onChange={(e) => setEditForm({ ...editForm, isActive: e.target.value === 'active' })}
                  className="form-select"
                  disabled={selectedUser.id === currentAdmin?.id}
                >
                  <option value="active">Active (Permitted to log in)</option>
                  <option value="inactive">Inactive (Access blocked)</option>
                </select>
                {selectedUser.id === currentAdmin?.id && (
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginTop: 4 }}>
                    You cannot deactivate your own logged-in account.
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
                <button type="button" onClick={() => setIsEditModalOpen(false)} className="btn btn-outline" style={{ flex: 1 }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn btn-primary" style={{ flex: 1 }}>
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: CHANGE PASSWORD
         ======================================================== */}
      {isPasswordModalOpen && selectedUser && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 440 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 18, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Key size={18} color="var(--primary)" />
                <span>{t('changeUserPassword')}: {selectedUser.username}</span>
              </h3>
              <button onClick={() => setIsPasswordModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} color="var(--text-muted)" />
              </button>
            </div>

            {formError && (
              <div style={{ background: '#fee2e2', color: '#dc2626', padding: 12, borderRadius: 8, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <AlertCircle size={16} />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSavePassword}>
              <div className="form-group">
                <label className="form-label">New Password * (Min. 6 characters)</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                    className="form-input"
                    style={{ paddingRight: 40 }}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute',
                      right: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: 'var(--text-muted)',
                    }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Confirm New Password *</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                  className="form-input"
                />
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
                <button type="button" onClick={() => setIsPasswordModalOpen(false)} className="btn btn-outline" style={{ flex: 1 }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn btn-primary" style={{ flex: 1 }}>
                  {submitting ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: CONFIRM DELETE USER
         ======================================================== */}
      {isDeleteModalOpen && selectedUser && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 420, textAlign: 'center', padding: 24 }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: '#fee2e2',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
              }}
            >
              <Trash2 size={28} />
            </div>

            <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>
              Delete User Account?
            </h3>

            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>
              Are you sure you want to permanently delete user{' '}
              <strong style={{ color: 'var(--text-main)' }}>@{selectedUser.username}</strong> ({selectedUser.full_name})?
              This action cannot be undone.
            </p>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="btn btn-outline"
                style={{ flex: 1 }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={submitting}
                className="btn btn-danger"
                style={{ flex: 1 }}
              >
                {submitting ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
