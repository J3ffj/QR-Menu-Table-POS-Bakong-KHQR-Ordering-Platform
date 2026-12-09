import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

// Layouts
import CustomerLayout from '../layouts/CustomerLayout';
import AdminLayout from '../layouts/AdminLayout';

// Customer Pages
import MenuPage from '../pages/customer/MenuPage';
import OrderTrackingPage from '../pages/customer/OrderTrackingPage';

// Admin Pages
import AdminLoginPage from '../pages/admin/AdminLoginPage';
import AdminDashboardPage from '../pages/admin/AdminDashboardPage';
import AdminOrdersPage from '../pages/admin/AdminOrdersPage';
import AdminMenuPage from '../pages/admin/AdminMenuPage';
import AdminSettingsPage from '../pages/admin/AdminSettingsPage';
import AdminReportsPage from '../pages/admin/AdminReportsPage';
import AdminTablesPage from '../pages/admin/AdminTablesPage';
import AdminUsersPage from '../pages/admin/AdminUsersPage';

export default function AppRoutes() {
  return (
    <Routes>
      {/* Customer Online Menu & Order Routes */}
      <Route element={<CustomerLayout />}>
        <Route path="/" element={<MenuPage />} />
        <Route path="/table/:tableNumber" element={<MenuPage />} />
        <Route path="/t/:tableNumber" element={<MenuPage />} />
        <Route path="/track/:orderNumber" element={<OrderTrackingPage />} />
      </Route>

      {/* Admin Public Route */}
      <Route path="/admin/login" element={<AdminLoginPage />} />

      {/* Admin Protected Routes */}
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboardPage />} />
        <Route path="orders" element={<AdminOrdersPage />} />
        <Route path="menu" element={<AdminMenuPage />} />
        <Route path="tables" element={<AdminTablesPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="reports" element={<AdminReportsPage />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
