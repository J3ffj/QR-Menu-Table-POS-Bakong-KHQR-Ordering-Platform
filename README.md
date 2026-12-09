# Food Shop Ordering & Management System with Bakong KHQR

A complete full-stack restaurant and food shop management platform designed for the Cambodian market. Customers scan a single QR code at their table or in the shop, browse the digital menu, place orders, and pay with **Cambodia Bakong KHQR**. The shop owner manages the food menu, tracks live orders, views daily sales analytics, and receives automated reports via **Telegram Bot** and **Email (Nodemailer)**.

---

## Key Features

### 1. Customer Digital Web Menu (`/` and `/?table=X`)
- **Table QR Auto-Detection:** Scanning a table QR code automatically populates the customer's table number (e.g. `/?table=5`).
- **Interactive Food Catalogue:** Filter by category, real-time search, photos, descriptions, and USD/KHR pricing.
- **Shopping Cart Drawer:** Modify item quantities, add kitchen notes, choose payment method (Bakong KHQR or Cash).
- **Bakong KHQR Payment Flow:**
  - Generates authentic, NBC EMVCo-compliant KHQR codes with dynamic amounts and order numbers.
  - 15-minute countdown timer with automatic regeneration if expired.
  - Real-time payment verification polling against the official Bakong Open API.
  - Strict server-side verification: orders are **never** marked as paid from frontend responses alone.
- **Live Order Tracking (`/track/:orderNumber`):** Progress steps (`Placed` -> `Kitchen Preparing` -> `Ready` -> `Completed`).
- **Printable / Downloadable Digital Receipt:** Thermal-style receipt ready for 80mm printers or PDF export.

### 2. Admin Management Dashboard (`/admin`)
- **Secure JWT Authentication:** Passwords hashed with `bcryptjs`. Default login: `admin` / `admin123`.
- **Dashboard Overview (`/admin`):**
  - KPI Stat Cards: Today's sales, total orders, pending, preparing, ready, completed, cancelled, and estimated net profit.
  - Last 7 days daily sales chart & trends.
  - Recent orders board.
- **Menu Management (`/admin/menu`):**
  - Full CRUD for dishes and categories.
  - Image upload support (via Multer) or external image URLs.
  - One-click instant availability toggle (86 / restock dishes).
- **Order Management (`/admin/orders`):**
  - Live kitchen tickets with real-time status updater (`Preparing`, `Ready`, `Completed`, `Cancelled`).
  - Cash payment confirmation toggle.
  - Thermal customer receipt printing.
- **Shop Settings & Table QR Generator (`/admin/settings`):**
  - Update Shop Name, Logo, Phone, Address, and Daily Fixed Operating Expenses.
  - Configure Telegram Bot Token & Chat ID with "Send Test Message" trigger.
  - Configure Bakong Merchant Account ID, Merchant Name, and Merchant City.
  - **Interactive Table QR Code Generator:** Input table number, preview QR code, and download high-resolution PNG for printing.
- **Daily Sales Reports (`/admin/reports`):**
  - Materialized historical daily revenue, volume, and net profit ledger.
  - "Generate & Broadcast Today's Report" button for instant Telegram & Email dispatch.

---

## Technology Stack

- **Frontend:** React.js 18, Vite, React Router 6, Axios, Lucide React, QRCode React.
- **Backend:** Node.js, Express.js, MySQL (mysql2 pool with transactions), JWT, Bcryptjs, Multer.
- **Integrations:**
  - Cambodia Bakong KHQR (`bakong-khqr` NBC official library)
  - Telegram Bot API (Axios HTTP webhook/post)
  - Nodemailer SMTP (Email confirmations and daily owner summaries)
  - Node-Cron (Automated daily 22:00 report execution)

---

## Directory Structure

```text
c:\Users\ASUS\Desktop\menu\
├── backend/
│   ├── config/
│   │   └── database.js            # MySQL connection pool
│   ├── controllers/
│   │   ├── authController.js      # Admin auth & profile
│   │   ├── categoryController.js  # Category CRUD
│   │   ├── orderController.js     # Order placement & tickets
│   │   ├── paymentController.js   # Bakong verification & KHQR
│   │   ├── productController.js   # Food catalogue CRUD
│   │   ├── reportController.js    # Sales analytics & summaries
│   │   └── settingController.js   # Branding, bot & QR generator
│   ├── database/
│   │   ├── schema.sql             # Complete database schema & seeds
│   │   └── initDb.js              # Auto-migration runner
│   ├── middleware/
│   │   ├── authMiddleware.js      # JWT verification
│   │   ├── errorMiddleware.js     # Centralized error handler
│   │   └── uploadMiddleware.js    # Multer image uploads
│   ├── routes/                    # Express REST endpoints
│   ├── services/
│   │   ├── bakongService.js       # NBC Bakong KHQR generator & API verification
│   │   ├── emailService.js        # Nodemailer receipts & reports
│   │   ├── reportCronService.js   # Automated daily sales cron
│   │   └── telegramService.js     # Telegram Bot notifications
│   ├── uploads/                   # Stored food images & logo
│   ├── utils/                     # Order number generator
│   ├── .env                       # Environment configuration
│   ├── .env.example
│   ├── package.json
│   └── server.js                  # Application entry point
│
└── frontend/
    ├── src/
    │   ├── components/            # CartDrawer, KHQRModal, ReceiptModal
    │   ├── context/               # CartContext, AuthContext
    │   ├── layouts/               # CustomerLayout, AdminLayout
    │   ├── pages/
    │   │   ├── customer/          # MenuPage, OrderTrackingPage
    │   │   └── admin/             # AdminDashboard, Menu, Orders, Settings, Reports, Login
    │   ├── routes/                # AppRoutes.jsx
    │   ├── services/              # Axios API client
    │   ├── styles/                # index.css (responsive design system)
    │   ├── App.jsx
    │   └── main.jsx
    ├── package.json
    └── vite.config.js
```

---

## Quick Start & Installation

### Prerequisites
- Node.js (v18+)
- MySQL (v8.0+ or WAMP / Laragon)

### 1. Database Setup
Ensure MySQL is running on port `3306`. Run the database migration script:
```bash
cd c:\Users\ASUS\Desktop\menu\backend
node database/initDb.js
```
This automatically creates the `food_shop_db` database, tables, default admin account, default settings, and sample food items.

### 2. Configure Backend Environment (`backend/.env`)
Edit `backend/.env` with your desired credentials:
```env
PORT=5000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=food_shop_db
JWT_SECRET=super_secret_jwt_key_food_shop_cambodia_2026

# Bakong KHQR Official Open API
BAKONG_TOKEN=your_official_token
BAKONG_API_URL=https://api-bakong.nbc.gov.kh
BAKONG_ACCOUNT_ID=khmertaste@devb
BAKONG_MERCHANT_NAME=Khmer Taste Kitchen
BAKONG_MERCHANT_CITY=Phnom Penh

# Telegram Bot
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=your_chat_id

# Email SMTP
EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_app_password
SHOP_OWNER_EMAIL=owner@foodshop.com
```

### 3. Start the Backend
```bash
cd c:\Users\ASUS\Desktop\menu\backend
npm start
```
*Server runs at `http://localhost:5000`.*

### 4. Start the Frontend
```bash
cd c:\Users\ASUS\Desktop\menu\frontend
npm run dev
```
*Frontend runs at `http://localhost:5173`.*

---

## How to Test

1. **Customer Order Flow:**
   - Open `http://localhost:5173/?table=3` (or scan your generated Table QR).
   - Select dishes (e.g. *Traditional Fish Amok*, *Khmer Iced Milk Coffee*), click **Add**.
   - Open Cart, enter your name and phone number.
   - Choose **Bakong KHQR** and click **Place Order**.
   - The KHQR modal appears with the dynamic QR code and countdown.
   - Click **I Have Paid** or wait for the automatic verification check.
   - You are redirected to the live Order Tracking page with print receipt capability.

2. **Admin Operations:**
   - Go to `http://localhost:5173/admin`.
   - Log in with `admin` / `admin123`.
   - View your dashboard KPI metrics and the order you just placed.
   - Go to **Customer Orders**: click **Start Preparing**, **Ready**, or **Complete Order**.
   - Go to **Menu Management**: add a new food item or toggle an item's availability.
   - Go to **Shop & QR Settings**: type Table `7`, click **Download Printable QR PNG**.
   - Go to **Daily Sales Reports**: click **Generate & Broadcast Today's Report** to trigger Telegram/email dispatches.
