/**
 * Generate a unique, customer-friendly order number
 * Format: ORD-YYYYMMDD-XXXX (e.g. ORD-20261118-8F2B)
 */
function generateOrderNumber() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const dateStr = `${year}${month}${day}`;

  // 4 random uppercase alphanumeric characters
  const randomChars = Math.random().toString(36).substring(2, 6).toUpperCase();

  return `ORD-${dateStr}-${randomChars}`;
}

module.exports = { generateOrderNumber };
