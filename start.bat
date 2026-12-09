@echo off
echo ===================================================
echo Starting Food Shop Ordering & Management System
echo ===================================================
echo 1. Starting Backend API on http://localhost:5000 ...
start "Food Shop Backend" cmd /k "cd /d %~dp0backend && npm start"

echo 2. Starting Frontend Web on http://localhost:5173 ...
start "Food Shop Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo Both servers are launching!
echo - Customer Menu: http://localhost:5173
echo - Admin Dashboard: http://localhost:5173/admin
echo.
pause
