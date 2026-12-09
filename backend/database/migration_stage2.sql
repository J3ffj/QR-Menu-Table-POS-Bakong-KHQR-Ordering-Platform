-- ============================================================
-- Migration: Stage 2 - Food/Drink Separation, Packaging,
-- Customer Settings & Payment Method Management
-- Database: food_shop_db
-- ============================================================

USE `food_shop_db`;

-- 1. Add category_type to categories table
ALTER TABLE `categories` 
  ADD COLUMN IF NOT EXISTS `type` ENUM('food', 'drink') NOT NULL DEFAULT 'food' AFTER `slug`;

-- 2. Add product_type and has_packaging to products table
ALTER TABLE `products` 
  ADD COLUMN IF NOT EXISTS `product_type` ENUM('food', 'drink') NOT NULL DEFAULT 'food' AFTER `name`,
  ADD COLUMN IF NOT EXISTS `has_packaging` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_available`;

-- 3. Ensure product_packagings table exists
CREATE TABLE IF NOT EXISTS `product_packagings` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `product_id` INT NOT NULL,
  `packaging_name` VARCHAR(100) NOT NULL,
  `units_per_package` INT NOT NULL DEFAULT 1,
  `price` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `is_available` TINYINT(1) NOT NULL DEFAULT 1,
  `is_default` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE,
  INDEX `idx_pkg_product` (`product_id`),
  INDEX `idx_pkg_available` (`is_available`)
) ENGINE=InnoDB;

-- 4. Add snapshot fields to order_items
ALTER TABLE `order_items`
  ADD COLUMN IF NOT EXISTS `packaging_id` INT NULL AFTER `product_id`,
  ADD COLUMN IF NOT EXISTS `packaging_name` VARCHAR(100) NULL AFTER `product_name`,
  ADD COLUMN IF NOT EXISTS `units_per_package` INT NOT NULL DEFAULT 1 AFTER `packaging_name`,
  ADD COLUMN IF NOT EXISTS `package_count` INT NOT NULL DEFAULT 1 AFTER `units_per_package`;

-- 5. Add feature toggles and payment settings to shop_settings
ALTER TABLE `shop_settings`
  ADD COLUMN IF NOT EXISTS `customer_name_enabled` TINYINT(1) NOT NULL DEFAULT 1 AFTER `address`,
  ADD COLUMN IF NOT EXISTS `customer_phone_enabled` TINYINT(1) NOT NULL DEFAULT 1 AFTER `customer_name_enabled`,
  ADD COLUMN IF NOT EXISTS `customer_email_enabled` TINYINT(1) NOT NULL DEFAULT 0 AFTER `customer_phone_enabled`,
  ADD COLUMN IF NOT EXISTS `cash_enabled` TINYINT(1) NOT NULL DEFAULT 1 AFTER `currency`,
  ADD COLUMN IF NOT EXISTS `khqr_enabled` TINYINT(1) NOT NULL DEFAULT 1 AFTER `cash_enabled`,
  ADD COLUMN IF NOT EXISTS `default_payment_method` ENUM('cash', 'bakong_khqr') NOT NULL DEFAULT 'cash' AFTER `khqr_enabled`,
  ADD COLUMN IF NOT EXISTS `khqr_tracking_enabled` TINYINT(1) NOT NULL DEFAULT 1 AFTER `default_payment_method`;

-- 6. Update seed data for clean demonstration
-- Mark drink categories
UPDATE `categories` SET `type` = 'drink' WHERE `name` LIKE '%Drink%' OR `name` LIKE '%Beverage%' OR `slug` = 'drinks-beverages';

-- Ensure we have specific food & drink categories
INSERT INTO `categories` (`name`, `slug`, `type`, `description`, `display_order`, `is_active`) VALUES
('Rice Dishes', 'rice-dishes', 'food', 'Fresh jasmine rice meals', 1, 1),
('Noodle Soups', 'noodle-soups', 'food', 'Hot noodle and broth bowls', 2, 1),
('Appetizers & Snacks', 'appetizers-snacks-food', 'food', 'Crispy finger foods & light bites', 3, 1),
('Beers & Ciders', 'beers-ciders', 'drink', 'Cold local and imported beers', 4, 1),
('Soft Drinks & Sodas', 'soft-drinks', 'drink', 'Cola, sodas and flavored beverages', 5, 1),
('Bottled Water & Juices', 'water-juices', 'drink', 'Mineral water and fresh squeezed juices', 6, 1)
ON DUPLICATE KEY UPDATE `type`=VALUES(`type`);

-- Set default product types
UPDATE `products` SET `product_type` = 'drink' WHERE `category_id` IN (SELECT id FROM `categories` WHERE `type` = 'drink') OR `name` LIKE '%Beer%' OR `name` LIKE '%Coffee%' OR `name` LIKE '%Soda%' OR `name` LIKE '%Juice%';
UPDATE `products` SET `product_type` = 'food' WHERE `product_type` != 'drink';
