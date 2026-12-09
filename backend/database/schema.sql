-- ============================================================
-- Database Schema for Food Shop Ordering & Management System
-- Database Name: food_shop_db
-- ============================================================

CREATE DATABASE IF NOT EXISTS `food_shop_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `food_shop_db`;

-- 1. Admins Table
CREATE TABLE IF NOT EXISTS `admins` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(50) NOT NULL UNIQUE,
  `email` VARCHAR(100) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `full_name` VARCHAR(100) NOT NULL DEFAULT 'Shop Admin',
  `role` ENUM('admin', 'manager') NOT NULL DEFAULT 'admin',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `last_login` DATETIME NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Customers Table
CREATE TABLE IF NOT EXISTS `customers` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `phone` VARCHAR(30) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_customer_phone` (`phone`)
) ENGINE=InnoDB;

-- 3. Categories Table
CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL UNIQUE,
  `slug` VARCHAR(100) NOT NULL UNIQUE,
  `description` VARCHAR(255) NULL,
  `image_url` VARCHAR(255) NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 4. Products Table
CREATE TABLE IF NOT EXISTS `products` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `category_id` INT NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `description` TEXT NULL,
  `price` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'KHR',
  `image_url` VARCHAR(255) NULL,
  `is_available` TINYINT(1) NOT NULL DEFAULT 1,
  `has_packaging` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE CASCADE,
  INDEX `idx_product_category` (`category_id`),
  INDEX `idx_product_available` (`is_available`)
) ENGINE=InnoDB;

-- 4b. Product Packagings Table (Drinks / Multipack variants)
CREATE TABLE IF NOT EXISTS `product_packagings` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `product_id` INT NOT NULL,
  `packaging_name` VARCHAR(100) NOT NULL,
  `units_per_package` INT NOT NULL DEFAULT 1,
  `price` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `is_available` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE,
  INDEX `idx_pkg_product` (`product_id`),
  INDEX `idx_pkg_available` (`is_available`)
) ENGINE=InnoDB;

-- 5. Orders Table
CREATE TABLE IF NOT EXISTS `orders` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `order_number` VARCHAR(50) NOT NULL UNIQUE,
  `customer_id` INT NULL,
  `customer_name` VARCHAR(100) NOT NULL,
  `customer_phone` VARCHAR(30) NOT NULL,
  `table_number` VARCHAR(20) NOT NULL,
  `subtotal` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `total_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'KHR',
  `order_status` ENUM('pending', 'preparing', 'ready', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
  `payment_status` ENUM('unpaid', 'pending_verification', 'paid', 'failed', 'cancelled') NOT NULL DEFAULT 'unpaid',
  `payment_method` ENUM('bakong_khqr', 'cash') NOT NULL DEFAULT 'bakong_khqr',
  `customer_notes` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE SET NULL,
  INDEX `idx_order_number` (`order_number`),
  INDEX `idx_order_status` (`order_status`),
  INDEX `idx_payment_status` (`payment_status`),
  INDEX `idx_order_created_at` (`created_at`)
) ENGINE=InnoDB;

-- 6. Order Items Table
CREATE TABLE IF NOT EXISTS `order_items` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `order_id` INT NOT NULL,
  `product_id` INT NULL,
  `packaging_id` INT NULL,
  `product_name` VARCHAR(150) NOT NULL,
  `name_km` VARCHAR(150) NULL,
  `name_zh` VARCHAR(150) NULL,
  `packaging_name` VARCHAR(100) NULL,
  `units_per_package` INT NOT NULL DEFAULT 1,
  `unit_price` DECIMAL(10, 2) NOT NULL,
  `quantity` INT NOT NULL DEFAULT 1,
  `subtotal` DECIMAL(10, 2) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE SET NULL,
  INDEX `idx_order_item_order` (`order_id`)
) ENGINE=InnoDB;

-- 7. Payments Table
CREATE TABLE IF NOT EXISTS `payments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `order_id` INT NOT NULL,
  `payment_method` VARCHAR(30) NOT NULL DEFAULT 'bakong_khqr',
  `transaction_hash` VARCHAR(120) NULL UNIQUE,
  `khqr_md5` VARCHAR(64) NULL UNIQUE,
  `amount` DECIMAL(10, 2) NOT NULL,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'KHR',
  `status` ENUM('pending', 'success', 'failed') NOT NULL DEFAULT 'pending',
  `raw_response` JSON NULL,
  `paid_at` DATETIME NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE,
  INDEX `idx_payment_khqr_md5` (`khqr_md5`),
  INDEX `idx_payment_order_id` (`order_id`)
) ENGINE=InnoDB;

-- 8. Shop Settings Table
CREATE TABLE IF NOT EXISTS `shop_settings` (
  `id` INT PRIMARY KEY DEFAULT 1,
  `shop_name` VARCHAR(150) NOT NULL DEFAULT 'My Food Shop',
  `shop_logo` VARCHAR(255) NULL,
  `phone` VARCHAR(50) NOT NULL DEFAULT '+855 12 345 678',
  `email` VARCHAR(100) NOT NULL DEFAULT 'info@foodshop.com',
  `telegram` VARCHAR(100) NULL DEFAULT '096 42 44 474',
  `telegram2` VARCHAR(100) NULL DEFAULT '015 22 76 19',
  `address` VARCHAR(255) NOT NULL DEFAULT 'Phnom Penh, Cambodia',
  `currency` VARCHAR(10) NOT NULL DEFAULT 'KHR',
  `exchange_rate_khr` DECIMAL(10, 2) NOT NULL DEFAULT 4100.00,
  `telegram_bot_token` VARCHAR(255) NULL,
  `telegram_chat_id` VARCHAR(100) NULL,
  `bakong_account_id` VARCHAR(100) NULL DEFAULT NULL,
  `bakong_merchant_name` VARCHAR(100) NULL DEFAULT NULL,
  `bakong_merchant_city` VARCHAR(50) NULL DEFAULT NULL,
  `daily_report_time` TIME NOT NULL DEFAULT '22:00:00',
  `daily_expenses` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 9. Daily Reports Table
CREATE TABLE IF NOT EXISTS `daily_reports` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `report_date` DATE NOT NULL UNIQUE,
  `total_orders` INT NOT NULL DEFAULT 0,
  `completed_orders` INT NOT NULL DEFAULT 0,
  `cancelled_orders` INT NOT NULL DEFAULT 0,
  `total_revenue` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `total_items_sold` INT NOT NULL DEFAULT 0,
  `top_selling_products` JSON NULL,
  `payment_breakdown` JSON NULL,
  `daily_expenses` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `net_profit` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- Initial Seed Data
-- ============================================================

-- Seed Default Admin: username: admin / password: admin123
INSERT INTO `admins` (`id`, `username`, `email`, `password_hash`, `full_name`, `role`, `is_active`)
VALUES (1, 'admin', 'admin@foodshop.com', '$2a$10$inSFm6S3iGoJafGFl5VBM.mxV8XXv1uAnSGAkmx9HOWgzGN327vDu', 'Super Admin', 'admin', 1)
ON DUPLICATE KEY UPDATE `username`=`username`;

-- Seed Default Shop Settings
INSERT INTO `shop_settings` (`id`, `shop_name`, `phone`, `email`, `address`, `currency`, `exchange_rate_khr`, `bakong_account_id`, `bakong_merchant_name`, `bakong_merchant_city`)
VALUES (1, 'Khmer Taste Kitchen', '+855 23 888 999', 'contact@khmertaste.com', '#128 St 2004, Phnom Penh, Cambodia', 'KHR', 4100.00, 'khmertaste@devb', 'Khmer Taste Kitchen', 'Phnom Penh')
ON DUPLICATE KEY UPDATE `shop_name`=`shop_name`;

-- Seed Categories
INSERT INTO `categories` (`id`, `name`, `slug`, `description`, `display_order`, `is_active`) VALUES
(1, 'Popular Signatures', 'popular-signatures', 'Our chef special best-sellers', 1, 1),
(2, 'Main Dishes', 'main-dishes', 'Authentic traditional & modern main courses', 2, 1),
(3, 'Appetizers & Snacks', 'appetizers-snacks', 'Crispy finger foods & light bites', 3, 1),
(4, 'Drinks & Beverages', 'drinks-beverages', 'Fresh juices, iced coffee & teas', 4, 1),
(5, 'Desserts', 'desserts', 'Sweet treats and local delicacies', 5, 1)
ON DUPLICATE KEY UPDATE `name`=`name`;

-- Seed Initial Products
INSERT INTO `products` (`id`, `category_id`, `name`, `description`, `price`, `currency`, `image_url`, `is_available`) VALUES
(1, 1, 'Traditional Fish Amok', 'Steamed curried fish in banana leaf with fragrant kroeung and coconut cream.', 5.50, 'KHR', 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500', 1),
(2, 1, 'Beef Lok Lak', 'Tender stir-fried beef cubes served on lettuce, tomatoes, and lime-pepper dip.', 6.00, 'KHR', 'https://images.unsplash.com/photo-1544025162-d76694265947?w=500', 1),
(3, 2, 'Kuy Teav Phnom Penh', 'Clear pork bone broth rice noodle soup with minced pork, shrimp, and herbs.', 3.50, 'KHR', 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=500', 1),
(4, 2, 'Bai Sach Chrouk', 'Marinated grilled pork with broken jasmine rice, pickled cucumber, and soup.', 3.00, 'KHR', 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=500', 1),
(5, 3, 'Crispy Spring Rolls (4 pcs)', 'Golden fried spring rolls stuffed with seasoned minced pork, taro, and glass noodles.', 2.50, 'KHR', 'https://images.unsplash.com/photo-1544025162-d76694265947?w=500', 1),
(6, 4, 'Khmer Iced Milk Coffee', 'Strong dark drip coffee mixed with sweet condensed milk over ice.', 1.75, 'KHR', 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=500', 1),
(7, 4, 'Fresh Passion Fruit Soda', 'Real fresh passion fruit pulp, sparkling soda, and mint leaves.', 2.25, 'KHR', 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=500', 1),
(8, 5, 'Mango Sticky Rice', 'Sweet ripe mango served with warm coconut sticky rice and roasted sesame seeds.', 3.00, 'KHR', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=500', 1)
ON DUPLICATE KEY UPDATE `name`=`name`;
