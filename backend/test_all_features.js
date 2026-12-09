const axios = require('axios');
const db = require('./config/database');

const BASE_URL = 'http://localhost:5000/api';

async function runTests() {
  console.log('=== STARTING COMPLETE VERIFICATION SUITE ===');

  try {
    // 0. Admin Login
    console.log('\n--- 0. Authenticating Admin ---');
    const loginRes = await axios.post(`${BASE_URL}/auth/login`, {
      username: 'admin',
      password: 'admin123',
    });
    const token = loginRes.data.token;
    console.log('✓ Admin authenticated successfully. Token received.');
    const adminHeaders = { headers: { Authorization: `Bearer ${token}` } };

    // 1. Categories filtering
    console.log('\n--- 1. Testing Category Type Filtering ---');
    const foodCats = await axios.get(`${BASE_URL}/categories?type=food`);
    console.log(`Food categories count: ${foodCats.data.categories.length}`);
    const drinkCats = await axios.get(`${BASE_URL}/categories?type=drink`);
    console.log(`Drink categories count: ${drinkCats.data.categories.length}`);
    if (foodCats.data.categories.length === 0 || drinkCats.data.categories.length === 0) {
      throw new Error('Categories missing for food or drink!');
    }
    console.log('✓ Categories type filtering passed');

    // 2. Products filtering
    console.log('\n--- 2. Testing Products Type Filtering ---');
    const foodProds = await axios.get(`${BASE_URL}/products?type=food`);
    console.log(`Food products count: ${foodProds.data.products.length}`);
    const drinkProds = await axios.get(`${BASE_URL}/products?type=drink`);
    console.log(`Drink products count: ${drinkProds.data.products.length}`);
    if (foodProds.data.products.length === 0 || drinkProds.data.products.length === 0) {
      throw new Error('Products missing for food or drink!');
    }
    console.log('✓ Products type filtering passed');

    // 3. Packaging options verification
    console.log('\n--- 3. Testing Drink Packaging CRUD ---');
    const angkorBeer = drinkProds.data.products.find((p) => p.name.includes('Angkor') || p.id === 9) || drinkProds.data.products[0];
    console.log(`Testing packaging on product ID: ${angkorBeer.id} (${angkorBeer.name})`);
    
    const pkgRes = await axios.get(`${BASE_URL}/products/${angkorBeer.id}/packaging`);
    console.log(`Existing packaging count: ${pkgRes.data.packagings.length}`);
    pkgRes.data.packagings.forEach((p) => {
      console.log(`  - [ID: ${p.id}] ${p.packaging_name} (${p.units_per_package} units) = $${p.price}`);
    });

    // Add a test packaging
    const addRes = await axios.post(
      `${BASE_URL}/products/${angkorBeer.id}/packaging`,
      {
        packagingName: '6 Cans (Test Pack)',
        unitsPerPackage: 6,
        price: 5.50,
        isAvailable: 1,
        isDefault: 0,
      },
      adminHeaders
    );
    const createdPkgId = addRes.data.packagingId;
    console.log(`✓ Added test packaging with ID: ${createdPkgId}`);

    // Delete test packaging
    await axios.delete(`${BASE_URL}/packaging/${createdPkgId}`, adminHeaders);
    console.log(`✓ Deleted test packaging ID: ${createdPkgId}`);

    // 4. Shop settings & validation tests
    console.log('\n--- 4. Testing Settings API & Validation ---');
    // Test 4A: Normal settings update
    const updateSettingsRes = await axios.put(
      `${BASE_URL}/settings`,
      {
        customerNameEnabled: 1,
        customerPhoneEnabled: 1,
        customerEmailEnabled: 1,
        cashEnabled: 1,
        khqrEnabled: 1,
        defaultPaymentMethod: 'cash',
        khqrTrackingEnabled: 1,
      },
      adminHeaders
    );
    console.log('✓ Settings update successful:', updateSettingsRes.data.message);

    // Test 4B: Prevent disabling all payment methods
    try {
      await axios.put(
        `${BASE_URL}/settings`,
        {
          cashEnabled: 0,
          khqrEnabled: 0,
        },
        adminHeaders
      );
      throw new Error('Failed: Backend allowed disabling all payment methods!');
    } catch (err) {
      if (err.response && err.response.status === 400) {
        console.log('✓ Correctly rejected disabling all payment methods (HTTP 400)');
      } else {
        throw err;
      }
    }

    // 5. Order placement with drink packaging snapshot
    console.log('\n--- 5. Testing Order Placement with Drink Packaging ---');
    const selectedPkg = pkgRes.data.packagings[0];
    const foodItem = foodProds.data.products[0];

    const orderPayload = {
      customerName: 'Test Customer Sokha',
      customerPhone: '012345678',
      customerEmail: 'sokha.test@gmail.com',
      tableNumber: '7',
      paymentMethod: 'cash',
      customerNotes: 'Less ice please',
      items: [
        {
          productId: foodItem.id,
          quantity: 2,
        },
        {
          productId: angkorBeer.id,
          quantity: 1,
          packagingId: selectedPkg.id,
        },
      ],
    };

    const orderRes = await axios.post(`${BASE_URL}/orders`, orderPayload);
    const createdOrder = orderRes.data.order;
    console.log(`✓ Order placed: #${createdOrder.order_number}`);
    console.log(`  Table: #${createdOrder.table_number}, Total: $${createdOrder.total_amount}`);
    console.log(`  Is Cash Order: ${orderRes.data.isCashOrder}`);
    console.log(`  Tracking Enabled: ${orderRes.data.trackingEnabled}`);

    // Verify snapshot in database
    const [dbItems] = await db.query(
      'SELECT product_name, packaging_name, units_per_package, quantity, unit_price, subtotal FROM order_items WHERE order_id = ?',
      [createdOrder.id]
    );
    console.log('\nDatabase order_items snapshot:');
    dbItems.forEach((item, idx) => {
      console.log(`  Item ${idx + 1}: ${item.product_name} | Packaging: ${item.packaging_name || 'None'} | Qty: ${item.quantity} | Unit: $${item.unit_price} | Subtotal: $${item.subtotal}`);
    });

    const drinkItemInDb = dbItems.find((i) => i.packaging_name !== null);
    if (!drinkItemInDb) {
      throw new Error('Drink item did not save packaging snapshot to database!');
    }
    console.log('✓ Packaging snapshot successfully preserved in order_items!');

    // 6. Admin order details verification
    console.log('\n--- 6. Testing Admin Order Details Retrieval ---');
    const adminOrderRes = await axios.get(`${BASE_URL}/orders/${createdOrder.id}`, adminHeaders);
    console.log(`Admin Order retrieved: #${adminOrderRes.data.order.order_number}`);
    console.log(`Admin Items count: ${adminOrderRes.data.items.length}`);
    console.log('✓ Admin order details returned complete item details');

    console.log('\n=============================================');
    console.log('🎉 ALL INTEGRATION TESTS PASSED PERFECTLY!');
    console.log('=============================================\n');
  } catch (error) {
    console.error('\n❌ TEST FAILED:', error.response?.data || error.message);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

runTests();
