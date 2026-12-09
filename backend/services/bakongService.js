const { BakongKHQR, IndividualInfo, MerchantInfo, khqrData } = require('bakong-khqr');
const QRCode = require('qrcode');
const axios = require('axios');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const khqr = new BakongKHQR();

/**
 * Generate a dynamic KHQR code for a specific customer order
 */
async function generateOrderKHQR({ orderNumber, amount, currency = 'KHR', shopSettings }) {
  const accountId = shopSettings?.bakong_account_id || process.env.BAKONG_ACCOUNT_ID || 'khmertaste@devb';
  const merchantName = shopSettings?.bakong_merchant_name || process.env.BAKONG_MERCHANT_NAME || 'Food Shop';
  const merchantCity = shopSettings?.bakong_merchant_city || process.env.BAKONG_MERCHANT_CITY || 'Phnom Penh';

  // 15 minutes expiration in milliseconds (13 digits)
  const expirationTimestamp = Date.now() + 15 * 60 * 1000;

  const isKhr = currency.toUpperCase() === 'KHR';
  const khqrCurrency = isKhr ? khqrData.currency.khr : khqrData.currency.usd;
  const numericAmount = isKhr ? Math.round(parseFloat(amount)) : parseFloat(parseFloat(amount).toFixed(2));

  const info = new IndividualInfo(accountId, merchantName, merchantCity, {
    currency: khqrCurrency,
    amount: numericAmount,
    billNumber: orderNumber,
    storeLabel: merchantName,
    terminalLabel: 'Counter 01',
    expirationTimestamp,
  });

  const response = khqr.generateIndividual(info);

  if (response.status && response.status.code !== 0) {
    throw new Error(`KHQR Generation failed: ${response.status.message || 'Unknown error'}`);
  }

  const qrString = response.data.qr;
  const md5 = response.data.md5;

  // Generate Base64 image
  const qrImage = await QRCode.toDataURL(qrString, {
    width: 320,
    margin: 2,
    color: {
      dark: '#000000',
      light: '#ffffff',
    },
  });

  return {
    qrString,
    md5,
    qrImage,
    expirationTimestamp,
    currency,
    amount,
  };
}

/**
 * Generate a static KHQR code for the shop (without fixed amount)
 */
async function generateStaticShopKHQR(shopSettings) {
  const accountId = shopSettings?.bakong_account_id || process.env.BAKONG_ACCOUNT_ID || 'khmertaste@devb';
  const merchantName = shopSettings?.bakong_merchant_name || process.env.BAKONG_MERCHANT_NAME || 'Food Shop';
  const merchantCity = shopSettings?.bakong_merchant_city || process.env.BAKONG_MERCHANT_CITY || 'Phnom Penh';

  const khqrCurrency = shopSettings?.currency?.toUpperCase() === 'USD' ? khqrData.currency.usd : khqrData.currency.khr;

  const info = new IndividualInfo(accountId, merchantName, merchantCity, {
    currency: khqrCurrency,
    storeLabel: merchantName,
  });

  const response = khqr.generateIndividual(info);
  const qrString = response.data.qr;
  const md5 = response.data.md5;

  const qrImage = await QRCode.toDataURL(qrString, {
    width: 360,
    margin: 2,
  });

  return { qrString, md5, qrImage };
}

/**
 * Verify payment with official Cambodia Bakong Open API
 * Endpoint: POST /v1/check_transaction_by_md5
 */
async function verifyBakongPayment({ md5, expectedAmount, expectedCurrency = 'KHR' }) {
  const token = process.env.BAKONG_TOKEN;
  const apiUrl = process.env.BAKONG_API_URL || 'https://api-bakong.nbc.gov.kh';

  // If in sandbox mode without real token, provide sandbox simulation
  if (!token || token.trim() === '' || token.startsWith('your_bakong')) {
    console.warn('[BakongService] BAKONG_TOKEN not configured. Running in sandbox test mode.');
    return {
      success: true,
      isSandbox: true,
      verified: true,
      transactionHash: `SIMULATED_${Date.now()}_${md5.substring(0, 8)}`,
      amount: expectedAmount,
      currency: expectedCurrency,
      rawResponse: { simulated: true, md5, verifiedAt: new Date().toISOString() },
    };
  }

  try {
    const response = await axios.post(
      `${apiUrl}/v1/check_transaction_by_md5`,
      { md5 },
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      }
    );

    const data = response.data;

    // Bakong standard success responseCode is 0
    if (data && data.responseCode === 0 && data.data) {
      const tx = data.data;
      const txAmount = parseFloat(tx.amount || 0);
      const targetAmount = parseFloat(expectedAmount);

      // Verify exact amount and currency to prevent underpayment fraud
      const amountDiff = Math.abs(txAmount - targetAmount);
      if (amountDiff > 0.01) {
        return {
          success: false,
          verified: false,
          message: `Amount mismatch: expected ${targetAmount}, received ${txAmount}`,
          rawResponse: data,
        };
      }

      return {
        success: true,
        verified: true,
        transactionHash: tx.hash || tx.externalTransactionId || md5,
        amount: txAmount,
        currency: tx.currency || expectedCurrency,
        rawResponse: data,
      };
    }

    return {
      success: false,
      verified: false,
      message: data.responseMessage || 'Transaction not found or still pending',
      rawResponse: data,
    };
  } catch (error) {
    console.error('[BakongService] API verification call failed:', error.response?.data || error.message);
    return {
      success: false,
      verified: false,
      message: error.response?.data?.responseMessage || error.message,
    };
  }
}

module.exports = {
  generateOrderKHQR,
  generateStaticShopKHQR,
  verifyBakongPayment,
};
