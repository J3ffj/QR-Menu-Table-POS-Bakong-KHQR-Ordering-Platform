const axios = require('axios');
const db = require('./config/database');

const BASE_URL = 'http://localhost:5000/api';

async function runTableTests() {
  console.log('=== STARTING TABLE MANAGEMENT TEST SUITE ===');

  try {
    // 0. Admin Login
    console.log('\n--- 0. Admin Authentication ---');
    const loginRes = await axios.post(`${BASE_URL}/auth/login`, {
      username: 'admin',
      password: 'admin123',
    });
    const token = loginRes.data.token;
    const adminHeaders = { headers: { Authorization: `Bearer ${token}` } };
    console.log('✓ Admin authenticated. Token received.');

    // 1. Initial State: Tables 1 to 10
    console.log('\n--- 1. Testing Initial Tables 1 to 10 ---');
    const initRes = await axios.get(`${BASE_URL}/tables`);
    console.log(`Total tables found: ${initRes.data.tables.length}`);
    const tableNums = initRes.data.tables.map((t) => t.table_number);
    console.log('Table numbers list:', tableNums.join(', '));
    for (let i = 1; i <= 10; i++) {
      if (!tableNums.includes(String(i))) {
        throw new Error(`Initial table number ${i} is missing!`);
      }
    }
    console.log('✓ Tables 1 through 10 are all present in MySQL.');

    // 2. Add New Table Numbers (11 and 12)
    console.log('\n--- 2. Testing Adding New Table Numbers ---');
    // Clean up if already exists from prior test
    await db.query('DELETE FROM `tables` WHERE table_number IN ("11", "12", "12-VIP")');

    const add11Res = await axios.post(
      `${BASE_URL}/tables`,
      {
        tableNumber: '11',
        tableName: 'Window Booth 11',
        status: 'active',
      },
      adminHeaders
    );
    const table11 = add11Res.data.table;
    console.log(`✓ Added Table [ ${table11.table_number} ] with ID: ${table11.id}`);

    const add12Res = await axios.post(
      `${BASE_URL}/tables`,
      {
        tableNumber: '12',
        tableName: 'Balcony 12',
        status: 'active',
      },
      adminHeaders
    );
    const table12 = add12Res.data.table;
    console.log(`✓ Added Table [ ${table12.table_number} ] with ID: ${table12.id}`);

    // 3. Prevent Duplicate Table Numbers
    console.log('\n--- 3. Testing Duplicate Number Prevention ---');
    try {
      await axios.post(
        `${BASE_URL}/tables`,
        {
          tableNumber: '11',
          tableName: 'Duplicate Test',
        },
        adminHeaders
      );
      throw new Error('Failed: Backend allowed adding duplicate table number 11!');
    } catch (err) {
      if (err.response && err.response.status === 400) {
        console.log('✓ Correctly rejected duplicate table number (HTTP 400):', err.response.data.message);
      } else {
        throw err;
      }
    }

    // 4. Edit Existing Table Number
    console.log('\n--- 4. Testing Editing Table Number ---');
    const updateRes = await axios.put(
      `${BASE_URL}/tables/${table12.id}`,
      {
        tableNumber: '12-VIP',
        tableName: 'VIP Terrace Lounge',
        status: 'active',
      },
      adminHeaders
    );
    console.log(`✓ Edited table ${table12.id} -> Number: [ ${updateRes.data.table.table_number} ], Name: ${updateRes.data.table.table_name}`);

    // 5. Disable and Enable a Table Number
    console.log('\n--- 5. Testing Disable/Enable Status ---');
    // Disable table 11
    const disableRes = await axios.put(
      `${BASE_URL}/tables/${table11.id}`,
      { status: 'inactive' },
      adminHeaders
    );
    console.log(`✓ Disabled Table [ ${disableRes.data.table.table_number} ] -> Status: ${disableRes.data.table.status}`);

    // Customer active query must NOT show table 11
    const activeCustTables = await axios.get(`${BASE_URL}/tables?status=active`);
    const activeNums = activeCustTables.data.tables.map((t) => t.table_number);
    console.log('Active customer numbers:', activeNums.join(', '));
    if (activeNums.includes('11')) {
      throw new Error('Disabled table 11 was found in customer active list!');
    }
    console.log('✓ Disabled table 11 is successfully hidden from customer ordering view.');

    // 6. Prevent Order Using Disabled or Inactive Number
    console.log('\n--- 6. Testing Order Prevention with Inactive Table Number ---');
    try {
      await axios.post(`${BASE_URL}/orders`, {
        tableNumber: '11',
        paymentMethod: 'cash',
        items: [{ productId: 1, quantity: 1 }],
      });
      throw new Error('Failed: Backend allowed ordering on disabled table 11!');
    } catch (err) {
      if (err.response && err.response.status === 400) {
        console.log('✓ Correctly blocked order on inactive table (HTTP 400):', err.response.data.message);
      } else {
        throw err;
      }
    }

    // Also test non-existent table 99
    try {
      await axios.post(`${BASE_URL}/orders`, {
        tableNumber: '99',
        paymentMethod: 'cash',
        items: [{ productId: 1, quantity: 1 }],
      });
      throw new Error('Failed: Backend allowed ordering on non-existent table 99!');
    } catch (err) {
      if (err.response && err.response.status === 400) {
        console.log('✓ Correctly blocked order on non-existent table (HTTP 400):', err.response.data.message);
      } else {
        throw err;
      }
    }

    // 7. Place Order with Active Table Number (Table 3)
    console.log('\n--- 7. Testing Order Placement with Active Table 3 ---');
    const orderRes = await axios.post(`${BASE_URL}/orders`, {
      tableNumber: '3',
      customerName: 'Dara Testing',
      paymentMethod: 'cash',
      items: [{ productId: 1, quantity: 2 }],
    });
    const order = orderRes.data.order;
    console.log(`✓ Order placed: #${order.order_number} for Table [ ${order.table_number} ]`);

    // Verify in database
    const [dbOrder] = await db.query('SELECT table_number, customer_name, total_amount FROM orders WHERE id = ?', [order.id]);
    console.log(`✓ Database verification: order #${order.id} table_number is "${dbOrder[0].table_number}"`);
    if (dbOrder[0].table_number !== '3') {
      throw new Error(`Expected table_number '3', but got '${dbOrder[0].table_number}'`);
    }

    // 8. Admin Filter Orders by Table Number
    console.log('\n--- 8. Testing Admin Orders Filter by Table ---');
    const filterRes = await axios.get(`${BASE_URL}/orders?tableNumber=3`, adminHeaders);
    console.log(`Orders found for Table 3: ${filterRes.data.orders.length}`);
    const nonTable3 = filterRes.data.orders.filter((o) => String(o.table_number) !== '3');
    if (nonTable3.length > 0) {
      throw new Error('Order filter returned orders not belonging to Table 3!');
    }
    console.log('✓ Admin orders filter by table number working perfectly.');

    // 9. Delete Table Number
    console.log('\n--- 9. Testing Deleting Table Number ---');
    const delRes = await axios.delete(`${BASE_URL}/tables/${table12.id}`, adminHeaders);
    console.log(`✓ Deleted table 12-VIP:`, delRes.data.message);

    // Re-enable table 11 for clean state
    await axios.put(`${BASE_URL}/tables/${table11.id}`, { status: 'active' }, adminHeaders);
    console.log('✓ Re-enabled table 11.');

    console.log('\n=============================================');
    console.log('🎉 ALL TABLE MANAGEMENT TESTS PASSED 100%!');
    console.log('=============================================\n');
  } catch (error) {
    console.error('\n❌ TEST FAILED:', error.response?.data || error.message);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

runTableTests();
