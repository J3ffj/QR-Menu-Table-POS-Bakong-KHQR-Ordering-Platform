# QR Menu, Table POS & Bakong KHQR Ordering Platform — Portfolio Case Study

A production-ready, full-stack restaurant and beverage ordering platform built for the Cambodian market. Guests scan a table QR code to browse a trilingual digital menu, place dine-in or online orders, and pay via **National Bank of Cambodia (NBC) Bakong KHQR** or cash—while staff manage live kitchen tickets, tables, inventory, multi-currency pricing, and automated daily P&L reporting from an admin dashboard.

---

## 1. Project Snapshot

| Attribute | Details |
| :--- | :--- |
| **Project Type** | Full-Stack Web Application (Customer Ordering PWA + Admin POS & Backoffice) |
| **Target Domain** | Restaurants, Cafés, Beer Gardens & Food Shops in Cambodia |
| **Frontend** | React 19, Vite 8, React Router 7, Axios, Lucide Icons, `qrcode.react` |
| **Backend** | Node.js, Express 4, MySQL 8 (`mysql2` pool + transactions), JWT, `bcryptjs`, Multer |
| **Payments & Integrations** | NBC `bakong-khqr` & Bakong Open API, Telegram Bot API, Nodemailer SMTP, `node-cron` |
| **Localization & UI** | Trilingual i18n (**English**, **Khmer / ភាសាខ្មែរ**, **Chinese / 中文**), Light & Dark Theme |
| **Deployment Architecture** | Static SPA Frontend (`_redirects` / Cloudflare Pages) + Oracle Cloud Ubuntu VM (PM2, Nginx, MySQL 8, Let's Encrypt SSL, Automated Nightly `mysqldump`) |

---

## 2. Problem & Solution

### The Problem
Local restaurants and food shops often rely on static PDF menus, manual order-taking, and screenshots of QR transfers that staff have to verify one by one—leading to order mistakes during peak hours, slow table turnover, and manual end-of-day sales reconciliation.

### The Solution
I designed and built an end-to-end digital ordering and shop management system tailored to local workflows:
1. **Zero-App Customer Ordering:** Customers scan a table QR (`/?table=X` or `/t/:tableNumber`) to open a mobile-first trilingual menu with instant cart updates and live order status tracking.
2. **Trustworthy Cashless Payments:** Generates dynamic, EMVCo-compliant **Bakong KHQR** codes per order with a 15-minute expiration timer and **server-side payment verification** against the Bakong Open API—preventing screenshot fraud or client-side tampering.
3. **Streamlined Shop Operations:** Gives owners and managers a single dashboard for kitchen ticket status flow, table billing visibility, drink packaging tiers (unit/pack/carton), one-click USD/KHR menu conversion, and automated Telegram/email business reports.

---

## 3. System Architecture

```mermaid
flowchart LR
    Customer["Customer Mobile Browser<br/>(React 19 SPA)"] -->|HTTPS / REST| Nginx["Nginx Reverse Proxy<br/>(SSL + /uploads cache)"]
    Admin["Admin / Kitchen Dashboard<br/>(JWT Protected SPA)"] -->|HTTPS / REST| Nginx
    Nginx --> API["Express.js API Server<br/>(PM2 Managed)"]
    API -->|ACID Transactions| MySQL[("MySQL 8 Database<br/>food_shop_db")]
    API -->|Generate & Verify MD5| Bakong["NBC Bakong Open API<br/>/v1/check_transaction_by_md5"]
    API -->|Instant Alerts & Receipts| Telegram["Telegram Bot API"]
    API -->|Receipts & Reports| Email["Nodemailer SMTP"]
    Cron["node-cron Scheduler<br/>(12:00, 22:00, 00:05 ICT)"] --> API
```

---

## 4. Core Features & Technical Highlights

### A. Customer Ordering Experience
- **QR Table Auto-Detection & Validation:** Supports `/?table=X`, `/table/:tableNumber`, and `/t/:tableNumber`. Validates table existence and `active` status on the backend, and differentiates `dine_in` vs. `online` table types (enforcing phone numbers and supporting delivery addresses for online orders).
- **Food & Drink Separation + Multi-Tier Drink Packaging:** Dedicated Food and Drink sections with category filtering and search. Beverage items support configurable `product_packagings` (e.g., single can, 6-pack, 24-can carton) with distinct unit counts and pricing.
- **Trilingual Localization (`en` / `km` / `zh`) & Theme Support:** Full UI translation layer (`translations.js`) plus multilingual item fields (`name_km`, `name_zh`) and persistent Light/Dark mode (`ThemeContext`).
- **Live Order Tracking & 80mm Thermal Receipts:** Customers track status transitions (`pending` → `preparing` → `ready` → `completed`) at `/track/:orderNumber` and can print or export a thermal-formatted digital receipt.

### B. Secure Checkout & NBC Bakong KHQR Integration
- **Tamper-Proof Server-Side Pricing:** `createOrder` ignores client-supplied prices and recalculates line totals, packaging pricing, and item availability directly from MySQL inside an ACID transaction.
- **Historical Order Snapshots:** `order_items` snapshots `product_name`, `name_km`, `name_zh`, `packaging_name`, `units_per_package`, and `unit_price` at checkout so future menu edits never corrupt past receipts or financial reports.
- **Dynamic KHQR Generation & Strict Verification:**
  - Uses the official `bakong-khqr` SDK (`IndividualInfo`) to build dynamic KHQR payloads with 15-minute expiration timestamps and renders QR images via `qrcode`.
  - Verifies transactions server-side via `POST /v1/check_transaction_by_md5` with **idempotency checks** (preventing duplicate processing) and **strict amount-mismatch validation** (`|txAmount - expectedAmount| <= 0.01`).
  - Automatically transitions paid orders from `pending` to `preparing` and supports QR regeneration if expired, with an automatic sandbox simulation mode when `BAKONG_TOKEN` is unconfigured.

### C. Admin POS, Kitchen & Backoffice (`/admin`)
- **Role-Based Access Control (`admin` & `manager`):** JWT authentication (`bcryptjs` password hashing) with user CRUD, account activation toggles, and password management.
- **KPI Dashboard & Sales Trends:** Real-time daily revenue, order status breakdown, estimated net profit (`salesToday - dailyExpenses`), plus 7-day and 12-month revenue charts.
- **Live Kitchen Order Board & Full Order Editing:** Update order statuses, confirm cash payments, modify existing order items/quantities, and print kitchen/customer thermal receipts.
- **Menu, Packaging & Table QR Management:**
  - Full category & product CRUD with Multer image uploads (5 MB limit, validated image MIME/extensions) and one-click stock availability toggling.
  - Table manager showing live active/unpaid order counts and unpaid totals per table, plus downloadable table QR PNG generation.
- **Dynamic Shop Config & Bulk Currency Conversion:** Toggle checkout fields (`customer_name_enabled`, `customer_phone_enabled`, `customer_email_enabled`) and payment methods (`cash_enabled`, `khqr_enabled`), generate static counter KHQR stands, and atomically convert the entire catalog and packaging prices between **USD** and **KHR** (`POST /api/settings/convert-currency`).

### D. Automated Reporting & Notifications
- **Real-Time Alerts:** Dispatches HTML-formatted order tickets, payment confirmations, and monospaced thermal-style receipt cards to the shop's **Telegram Bot** and sends order confirmation emails via **Nodemailer**.
- **Scheduled Cron Materialization:** `node-cron` runs in `Asia/Phnom_Penh` timezone at **12:00 PM**, **10:00 PM**, and **12:05 AM** (finalizing the previous day) to materialize metrics into `daily_reports` (top-selling products, payment breakdown, expenses, net profit) and broadcast summaries to Telegram and email.

---

## 5. Database Schema Overview (`food_shop_db`)

11 relational InnoDB tables designed with foreign keys, status enums, JSON analytics columns, and indexed query paths:

- `admins` — Staff accounts (`admin` / `manager`), bcrypt hashes, active flags, `last_login`
- `customers` — Customer profiles indexed by phone number
- `categories` — Menu categories split by `type` (`food` / `drink`) and `display_order`
- `products` — Dishes & beverages with availability flags, `product_type`, `has_packaging`, and multilingual fields
- `product_packagings` — Multi-pack variants (`packaging_name`, `units_per_package`, `price`, `is_default`)
- `tables` — Dine-in & online table identifiers with active/inactive status
- `orders` — Order lifecycle (`pending`, `preparing`, `ready`, `completed`, `cancelled`), payment state, table, and totals
- `order_items` — Immutable line-item snapshots tied to orders, products, and packaging
- `payments` — Payment ledger storing `khqr_md5`, `transaction_hash`, `raw_response` JSON, and `paid_at`
- `shop_settings` — Single-row shop config (branding, currency, exchange rate, payment toggles, Telegram & Bakong credentials, daily expenses)
- `daily_reports` — Materialized daily revenue, order counts, `top_selling_products` JSON, `payment_breakdown` JSON, and `net_profit`

---

## 6. REST API Surface

| Domain | Key Endpoints | Auth |
| :--- | :--- | :--- |
| **Auth & Users** | `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile`, CRUD `/api/auth/users` | Public login / JWT |
| **Catalog** | `GET /api/categories`, `GET /api/products`, `GET /api/products/:id/packaging`, Admin CRUD + `PATCH /api/products/:id/toggle-availability` | Public read / JWT write |
| **Tables & QR** | `GET /api/tables`, `GET /api/tables/:id/qr`, Admin CRUD `/api/tables` | Public read / JWT write |
| **Orders** | `POST /api/orders`, `GET /api/orders/track/:orderNumber`, Admin `GET/PUT /api/orders`, `PATCH /:id/status`, `PATCH /:id/payment-status` | Public place & track / JWT admin |
| **Payments** | `POST /api/payments/verify/:orderNumber`, `POST /api/payments/regenerate-khqr/:orderNumber` | Public (server-verified) |
| **Settings & KHQR** | `GET /api/settings`, `GET /api/settings/qr-code`, `GET /api/settings/bakong-khqr`, `PUT /api/settings`, `POST /api/settings/convert-currency` | Public read / JWT write |
| **Reports** | `GET /api/reports/dashboard`, `GET /api/reports/daily`, `GET /api/reports/daily/:date/orders`, `POST /api/reports/generate` | JWT |

---

## 7. Production & DevOps Setup

- **Zero-Cost Cloud Hosting Blueprint:** Configured for **Oracle Cloud Always Free Ubuntu VM** (backend + private MySQL bound to `127.0.0.1`) paired with static SPA hosting (e.g., Cloudflare Pages with `_redirects`).
- **Process & Web Tier:** Managed by **PM2** (`ecosystem.config.cjs`, auto-restart + 300 MB memory cap) behind **Nginx** (10 MB upload limit, 30-day cache headers on `/uploads/`, Let's Encrypt HTTPS via Certbot).
- **Automated Backups:** `production/backup_mysql.sh` runs nightly via cron (`03:00`) using `--single-transaction` compressed `mysqldump` with 14-day automatic retention pruning.

---

## 8. Engineering Challenges & Takeaways

1. **Preventing Payment Spoofing in QR Workflows:** Never trusting frontend payment callbacks; enforcing MD5 lookup against the NBC Bakong API, verifying exact paid amounts, and guarding state updates with DB transactions + idempotency checks.
2. **Supporting Dual-Currency & Multi-Unit Local Commerce:** Handling both KHR (whole-number rounding) and USD (2-decimal precision) across regular items and multi-tier beverage packaging without breaking historical accounting.
3. **Resilient Background Operations:** Decoupling non-critical Telegram/email notifications from the core order transaction commit so customer checkout never fails if an external messaging API is slow.
