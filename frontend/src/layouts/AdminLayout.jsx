import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import api from '../services/api';
import { setActiveCurrency } from '../utils/currency';
import {
  LayoutDashboard,
  UtensilsCrossed,
  ShoppingBag,
  Settings,
  BarChart3,
  LogOut,
  ExternalLink,
  Shield,
  Sun,
  Moon,
  Globe,
  Grid,
  Users,
  Menu,
  X,
} from 'lucide-react';

export default function AdminLayout() {
  const { admin, logout, isAuthenticated, loading } = useAuth();
  const { theme, toggleTheme, isDark } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Close mobile sidebar on route transition
  useEffect(() => {
    setIsSidebarOpen(false);
  }, [location.pathname]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (isSidebarOpen) {
      document.body.classList.add('mobile-drawer-open');
    } else {
      document.body.classList.remove('mobile-drawer-open');
    }
    return () => {
      document.body.classList.remove('mobile-drawer-open');
    };
  }, [isSidebarOpen]);

  // Sync shop currency on admin load
  useEffect(() => {
    api.get('/settings').then(res => {
      if (res.data?.success && res.data.settings?.currency) {
        setActiveCurrency(res.data.settings.currency);
      }
    }).catch(() => {});
  }, []);

  if (loading) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p>Verifying admin session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    navigate('/admin/login');
    return null;
  }

  const navItems = [
    { to: '/admin', label: t('dashboardOverview'), icon: LayoutDashboard, end: true },
    { to: '/admin/orders', label: t('customerOrders'), icon: ShoppingBag },
    { to: '/admin/menu', label: t('menuManagement'), icon: UtensilsCrossed },
    { to: '/admin/tables', label: t('tableManagement'), icon: Grid },
    { to: '/admin/settings', label: t('shopSettings'), icon: Settings },
    { to: '/admin/users', label: t('userManagement') || 'User Management', icon: Users },
    { to: '/admin/reports', label: t('dailyReports'), icon: BarChart3 },
  ];

  return (
    <div className="admin-layout">
      {/* Mobile Drawer Backdrop */}
      <div
        className={`admin-sidebar-overlay ${isSidebarOpen ? 'active' : ''}`}
        onClick={() => setIsSidebarOpen(false)}
        aria-hidden="true"
      />

      {/* Sidebar (Desktop static, Tablet collapsed icon-only, Mobile off-canvas drawer) */}
      <aside className={`admin-sidebar ${isSidebarOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-header">
          <div className="admin-brand-wrap" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              className="admin-brand-icon"
              style={{
                width: 38,
                height: 38,
                borderRadius: 8,
                background: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
              title="Shop Admin Console"
            >
              <Shield size={20} color="#fff" />
            </div>
            <div className="admin-brand-text">
              <div style={{ fontWeight: 700, fontSize: 15, color: '#fff' }}>Shop Admin</div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>{t('adminConsole')}</div>
            </div>
          </div>

          {/* Close button inside mobile drawer */}
          <button
            type="button"
            className="admin-sidebar-close"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        <ul className="admin-menu-list">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={() => setIsSidebarOpen(false)}
                  className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
                  title={item.label}
                >
                  <Icon size={18} className="admin-nav-icon" />
                  <span className="admin-nav-label">{item.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>

        {/* View Customer Website Link */}
        <div className="admin-sidebar-footer" style={{ padding: '16px 14px', borderTop: '1px solid #1e293b' }}>
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="admin-nav-item"
            style={{ margin: 0, color: '#38bdf8' }}
            title={t('openCustomerMenu')}
          >
            <ExternalLink size={16} className="admin-nav-icon" />
            <span className="admin-nav-label">{t('openCustomerMenu')}</span>
          </a>
        </div>
      </aside>

      {/* Main Container */}
      <div className="admin-main">
        {/* Topbar */}
        <header className="admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            {/* Hamburger button visible on tablet & mobile */}
            <button
              type="button"
              className="admin-menu-toggle"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Open admin navigation menu"
            >
              <Menu size={22} />
            </button>

            <div className="admin-topbar-welcome">
              <span className="welcome-prefix">{t('welcomeBack')}, </span>
              <span style={{ color: 'var(--primary-dark)', fontWeight: 700 }}>
                {admin?.fullName || admin?.username || 'Admin'}
              </span>
            </div>
          </div>

          <div className="admin-topbar-actions">
            {/* Language Switcher */}
            <div className="ctrl-pill admin-lang-pill">
              <Globe size={14} color="var(--primary)" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="lang-select"
                aria-label="Admin language selection"
              >
                <option value="km">KM</option>
                <option value="en">EN</option>
                <option value="zh">ZH</option>
              </select>
            </div>

            {/* Dark/Light Mode Switcher */}
            <button
              onClick={toggleTheme}
              className="ctrl-pill"
              title={isDark ? t('lightMode') : t('darkMode')}
              style={{ padding: '6px 10px' }}
              aria-label="Toggle theme"
            >
              {isDark ? <Sun size={16} color="#f59e0b" /> : <Moon size={16} color="var(--text-muted)" />}
            </button>

            <span className="admin-role-badge">
              {admin?.role?.toUpperCase()}
            </span>

            <button
              onClick={() => {
                logout();
                navigate('/admin/login');
              }}
              className="btn btn-outline btn-sm admin-signout-btn"
              title={t('signOut')}
            >
              <LogOut size={14} />
              <span className="admin-signout-text">{t('signOut')}</span>
            </button>
          </div>
        </header>

        {/* Dynamic Admin Page Outlet */}
        <div className="admin-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
