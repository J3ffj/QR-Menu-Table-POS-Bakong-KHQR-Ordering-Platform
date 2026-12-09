const db = require('../config/database');

async function seedMenu() {
  console.log('--- Seeding Full 48-Dish Authentic Menu for ហាងបងប្អូនល្អ168 好兄弟168 ---');

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    // 1. Update Shop Settings
    await connection.query(
      `UPDATE shop_settings SET
        shop_name = 'ហាងបងប្អូនល្អ168 好兄弟168',
        shop_logo = '/uploads/settings/1795771008169-641729666.jpg',
        phone = '097 68 97 953',
        telegram = '096 42 44 474',
        telegram2 = '015 22 76 19',
        address = 'Phnom Penh, Cambodia',
        bakong_account_id = 'bongpoun@devb',
        bakong_merchant_name = 'BONG POUN LAOR 168',
        bakong_merchant_city = 'Phnom Penh',
        currency = 'KHR',
        exchange_rate_khr = 4100.00
       WHERE id = 1`
    );
    console.log('✓ Updated shop settings');

    // 2. Clear old data completely
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    await connection.query('TRUNCATE TABLE product_packagings');
    await connection.query('TRUNCATE TABLE products');
    await connection.query('TRUNCATE TABLE categories');
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');
    console.log('✓ Cleared old categories, products and packagings');

    // 3. Define 9 Clean Categories
    const categories = [
      { id: 1, name: 'Signatures & Specials', name_km: 'ម្ហូបពិសេសរបស់បងប្អូនល្អ', name_zh: '招牌特选美食', slug: 'signatures-specials', type: 'food', display_order: 1 },
      { id: 2, name: 'Seafood & Clams', name_km: 'គ្រឿងសមុទ្រ & ខ្យងលាស', name_zh: '精选海鲜与贝类', slug: 'seafood-clams', type: 'food', display_order: 2 },
      { id: 3, name: 'Stir-Fried & Spicy', name_km: 'ម្ហូបឆាហឹរឈ្ងុយឆ្ងាញ់', name_zh: '香辣爆炒与干锅', slug: 'stir-fried-spicy', type: 'food', display_order: 3 },
      { id: 4, name: 'Fish & Soups', name_km: 'ស៊ុប & ត្រីឆ្ងាញ់ពិសេស', name_zh: '特色鲜鱼与香浓热汤', slug: 'fish-soups', type: 'food', display_order: 4 },
      { id: 5, name: 'Rice & Noodles', name_km: 'បាយ & មី / គុយទាវ', name_zh: '精选饭面主食', slug: 'rice-noodles', type: 'food', display_order: 5 },
      { id: 6, name: 'Vegetables & Greens', name_km: 'បន្លែឆាស្រស់ៗ', name_zh: '清爽健康时蔬', slug: 'vegetables-greens', type: 'food', display_order: 6 },
      { id: 7, name: 'Snacks & Wontons', name_km: 'អាហារសម្រន់ & គាវ', name_zh: '精选小吃与云吞', slug: 'snacks-wontons', type: 'food', display_order: 7 },
      { id: 8, name: 'Lamb & Specialty Meats', name_km: 'សាច់ពពែ & សាច់ពិសេស', name_zh: '红烧与香脆羊肉', slug: 'lamb-special-meat', type: 'food', display_order: 8 },
      { id: 9, name: 'Beers & Drinks', name_km: 'ស្រាបៀរ & ភេសជ្ជៈ', name_zh: '精选啤酒冷饮', slug: 'beers-drinks', type: 'drink', display_order: 9 },
    ];

    for (const c of categories) {
      await connection.query(
        `INSERT INTO categories (id, name, name_km, name_zh, slug, type, display_order, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
        [c.id, c.name, c.name_km, c.name_zh, c.slug, c.type, c.display_order]
      );
    }
    console.log(`✓ Inserted ${categories.length} categories`);

    // 4. Products list directly mapped from C:\Users\ASUS\Pictures\menu
    const products = [
      // 1
      {
        id: 1, category_id: 3,
        name: 'Spicy Stir-Fried Pork Intestines', name_km: 'ពោះវៀនឆាហឹរ', name_zh: '香辣炒肠',
        product_type: 'food', price: 20000,
        description: 'Tender wok-fried pork intestines with red chilies, scallions, and savory Sichuan spices.',
        image_url: '/uploads/products/photo_1_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 20000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 30000, is_default: 0 }
        ]
      },
      // 2
      {
        id: 2, category_id: 4,
        name: 'Crispy "Kho" Braised Fish', name_km: 'ត្រីខ្វៃ', name_zh: '"Kho" 鱼',
        product_type: 'food', price: 40000,
        description: 'Whole crispy braised fish simmered in flavorful sweet and savory sauce.',
        image_url: '/uploads/products/photo_2_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 3
      {
        id: 3, category_id: 2,
        name: 'Spicy Stir-Fried Para Snails', name_km: 'ខ្យងប៉ារ៉ាឆាហឹរ', name_zh: '香辣炒 "Para" 螺',
        product_type: 'food', price: 40000,
        description: 'Fresh succulent sea snails stir-fried with fragrant chili paste and garlic.',
        image_url: '/uploads/products/photo_3_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Half Kilo (កន្លះគីឡូ / 半公斤)', price: 40000, is_default: 1 },
          { name: 'One Kilo (មួយគីឡូ / 一公斤)', price: 80000, is_default: 0 }
        ]
      },
      // 4
      {
        id: 4, category_id: 2,
        name: 'Seafood Glass Noodle Claypot', name_km: 'ឈុតគ្រឿងសមុទ្រអប់មីសួរ', name_zh: '海鲜粉丝煲',
        product_type: 'food', price: 40000,
        description: 'Fresh squid, shrimp, and clams steamed with silky glass noodles in hot claypot.',
        image_url: '/uploads/products/photo_4_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 5
      {
        id: 5, category_id: 5,
        name: 'Beef Fried Rice', name_km: 'បាយឆាសាច់គោ', name_zh: '牛肉炒饭',
        product_type: 'food', price: 8000,
        description: 'Fragrant jasmine rice wok-fried with tender beef slices and vegetables.',
        image_url: '/uploads/products/photo_5_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 8000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 12000, is_default: 0 }
        ]
      },
      // 6
      {
        id: 6, category_id: 5,
        name: 'Seafood Fried Noodles', name_km: 'មីឆាគ្រឿងសមុទ្រ', name_zh: '海鲜炒面',
        product_type: 'food', price: 8000,
        description: 'Stir-fried noodles with fresh prawns, squid rings, and crispy greens.',
        image_url: '/uploads/products/photo_6_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 8000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 12000, is_default: 0 }
        ]
      },
      // 7
      {
        id: 7, category_id: 5,
        name: 'Beef Fried Noodles', name_km: 'មីឆាសាច់គោ', name_zh: '牛肉炒面',
        product_type: 'food', price: 8000,
        description: 'Wok-tossed noodles with marinated beef and fresh vegetables.',
        image_url: '/uploads/products/photo_7_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 8000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 12000, is_default: 0 }
        ]
      },
      // 8
      {
        id: 8, category_id: 5,
        name: 'Seafood Fried Rice', name_km: 'បាយឆាគ្រឿងសមុទ្រ', name_zh: '海鲜炒饭',
        product_type: 'food', price: 8000,
        description: 'Golden fried jasmine rice loaded with prawns, squid, eggs, and sweet peas.',
        image_url: '/uploads/products/photo_8_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 8000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 12000, is_default: 0 }
        ]
      },
      // 9
      {
        id: 9, category_id: 7,
        name: 'Crispy French Fries', name_km: 'ដំឡូងបារាំងបំពង', name_zh: '炸薯条',
        product_type: 'food', price: 10000,
        description: 'Crispy golden potato fries served with ketchup dip.',
        image_url: '/uploads/products/photo_9_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 10000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 20000, is_default: 0 }
        ]
      },
      // 10
      {
        id: 10, category_id: 2,
        name: 'Steamed Squid with Chinese Chili', name_km: 'មឹកអប់ម្ទេសចិន', name_zh: '辣椒蒸鱿鱼',
        product_type: 'food', price: 25000,
        description: 'Fresh squid rings steamed in fiery Chinese chili broth with garlic.',
        image_url: '/uploads/products/photo_10_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 11
      {
        id: 11, category_id: 3,
        name: 'Stir-Fried Frog Stomach with Garlic', name_km: 'ក្រពះកង្កែបឆាខ្ទឹមស', name_zh: '蒜炒蛙肚',
        product_type: 'food', price: 20000,
        description: 'Crunchy frog stomach stir-fried with fragrant green garlic sprouts.',
        image_url: '/uploads/products/photo_11_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 20000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 30000, is_default: 0 }
        ]
      },
      // 12
      {
        id: 12, category_id: 4,
        name: 'Duck Blood & Beef Tripe Soup', name_km: 'ស៊ុបឈាមទាពោះគោបែបចិន', name_zh: '鸭血牛肚汤 (中式)',
        product_type: 'food', price: 30000,
        description: 'Traditional Sichuan-style spicy broth with tender duck blood curd and beef tripe.',
        image_url: '/uploads/products/photo_12_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 30000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 50000, is_default: 0 }
        ]
      },
      // 13
      {
        id: 13, category_id: 7,
        name: 'Crispy Deep-Fried Spare Ribs', name_km: 'ឆ្អឹងជំនីបំពង', name_zh: '炸排骨',
        product_type: 'food', price: 15000,
        description: 'Seasoned pork spare ribs deep-fried to golden crispy perfection.',
        image_url: '/uploads/products/photo_13_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 15000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 25000, is_default: 0 }
        ]
      },
      // 14
      {
        id: 14, category_id: 3,
        name: 'Sichuan Peppercorn Stir-Fried Chicken', name_km: 'មាន់រំលីងម្រេចចិន', name_zh: '花椒炒鸡肉',
        product_type: 'food', price: 20000,
        description: 'Tender chicken cubes tossed with numbing Sichuan peppercorns and green chilies.',
        image_url: '/uploads/products/photo_14_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 15
      {
        id: 15, category_id: 2,
        name: 'Chinese Steamed Shrimp with Glass Noodles', name_km: 'បង្គាអប់មីសួរបែបចិន', name_zh: '粉丝蒸虾 (中式)',
        product_type: 'food', price: 25000,
        description: 'Plump fresh prawns steamed on a bed of seasoned glass noodles.',
        image_url: '/uploads/products/photo_15_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 25000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 40000, is_default: 0 }
        ]
      },
      // 16
      {
        id: 16, category_id: 2,
        name: 'Stir-Fried Fresh Clams', name_km: 'លាហួរ', name_zh: '蛤蜊',
        product_type: 'food', price: 15000,
        description: 'Sweet fresh clams stir-fried with fragrant chili and basil oil.',
        image_url: '/uploads/products/photo_16_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 15000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 25000, is_default: 0 }
        ]
      },
      // 17
      {
        id: 17, category_id: 7,
        name: 'Spicy Braised Duck Blood', name_km: 'ឈាមទា', name_zh: '鸭血',
        product_type: 'food', price: 10000,
        description: 'Silky sliced duck blood curd simmered in spicy garlic chili oil.',
        image_url: '/uploads/products/photo_17_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 18
      {
        id: 18, category_id: 5,
        name: 'Tomato & Egg Noodle Soup', name_km: 'មីប៉េងប៉ោះពងមាន់', name_zh: '西红柿鸡蛋面',
        product_type: 'food', price: 8000,
        description: 'Comforting Chinese-style noodle bowl with scrambled eggs and ripe tomato broth.',
        image_url: '/uploads/products/photo_18_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 19
      {
        id: 19, category_id: 5,
        name: 'Braised Beef Noodle Soup', name_km: 'មី ខគោ', name_zh: '红烧牛肉面',
        product_type: 'food', price: 12000,
        description: 'Handmade noodles in rich five-spice beef broth with tender beef shank.',
        image_url: '/uploads/products/photo_19_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 20
      {
        id: 20, category_id: 3,
        name: 'Stir-Fried Pork with Green Chili', name_km: 'សាច់ជ្រូកឆាម្ទេស', name_zh: '辣椒炒肉',
        product_type: 'food', price: 20000,
        description: 'Classic Hunan-style wok stir-fried pork belly slices with crisp green chilies.',
        image_url: '/uploads/products/photo_20_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 21
      {
        id: 21, category_id: 1,
        name: 'Claypot Braised Beef Brisket', name_km: 'សាច់គោ ខ', name_zh: '红烧牛腩',
        product_type: 'food', price: 20000,
        description: 'Melt-in-mouth beef brisket simmered slowly in traditional claypot with aromatic spices.',
        image_url: '/uploads/products/photo_21_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 20000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 30000, is_default: 0 }
        ]
      },
      // 22
      {
        id: 22, category_id: 3,
        name: 'Fragrant Lemongrass Chicken', name_km: 'មាន់ជំនិញគល់ស្លឹកគ្រៃ', name_zh: '香茅鸡肉',
        product_type: 'food', price: 15000,
        description: 'Wok-charred chicken pieces infused with fresh lemongrass, kaffir lime, and chilies.',
        image_url: '/uploads/products/photo_22_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 15000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 25000, is_default: 0 }
        ]
      },
      // 23
      {
        id: 23, category_id: 6,
        name: 'Stir-Fried Baby Bok Choy with Garlic', name_km: 'ស្ពៃតឿឆាខ្ទឹមស', name_zh: '蒜蓉炒小白菜',
        product_type: 'food', price: 8000,
        description: 'Fresh crisp baby bok choy greens tossed with golden minced garlic.',
        image_url: '/uploads/products/photo_23_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 8000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 12000, is_default: 0 }
        ]
      },
      // 24
      {
        id: 24, category_id: 6,
        name: 'Stir-Fried Broccoli with Garlic', name_km: 'ផ្កាខាត់ណាខៀវឆាខ្ទឹមស', name_zh: '蒜蓉炒西兰花',
        product_type: 'food', price: 8000,
        description: 'Crunchy green broccoli florets stir-fried in light savory garlic sauce.',
        image_url: '/uploads/products/photo_24_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 8000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 12000, is_default: 0 }
        ]
      },
      // 25
      {
        id: 25, category_id: 1,
        name: 'Sichuan Cold Tossed Shredded Chicken', name_km: 'មាន់ត្រជាក់', name_zh: '凉拌鸡肉',
        product_type: 'food', price: 35000,
        description: 'Tender chicken tossed with roasted peanuts, sesame oil, and spicy Sichuan dressing.',
        image_url: '/uploads/products/photo_25_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 26
      {
        id: 26, category_id: 2,
        name: 'Steamed Prawns with Soy Sauce', name_km: 'បង្គាចំហុយទឹកស៊ីអ៊ីវ', name_zh: '酱油蒸虾',
        product_type: 'food', price: 20000,
        description: 'Fresh whole prawns steamed and drizzled with premium seasoned soy dressing.',
        image_url: '/uploads/products/photo_26_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 20000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 40000, is_default: 0 }
        ]
      },
      // 27
      {
        id: 27, category_id: 2,
        name: 'Crispy Wok-Fried Shrimp with Dry Chili', name_km: 'បង្គាឆាម្ទេសក្រៀម', name_zh: '干辣椒炒虾',
        product_type: 'food', price: 25000,
        description: 'Crisp whole shrimps tossed on high wok heat with toasted red chilies and Sichuan pepper.',
        image_url: '/uploads/products/photo_27_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 25000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 40000, is_default: 0 }
        ]
      },
      // 28
      {
        id: 28, category_id: 4,
        name: 'Pickled Mustard Green Fish Soup', name_km: 'ស៊ុបត្រីស្ពៃជូរ', name_zh: '酸菜汤',
        product_type: 'food', price: 25000,
        description: 'Classic Chinese hot and sour golden broth with tender fish fillets and pickled greens.',
        image_url: '/uploads/products/photo_28_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 25000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 40000, is_default: 0 }
        ]
      },
      // 29
      {
        id: 29, category_id: 4,
        name: 'Sichuan Mala Spicy Beef Soup', name_km: 'ស៊ុបសាច់គោស៊ីឈាន់', name_zh: '川式牛肉汤',
        product_type: 'food', price: 25000,
        description: 'Thinly sliced beef simmered in intensely flavorful Sichuan mala broth with herbs.',
        image_url: '/uploads/products/photo_29_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 25000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 40000, is_default: 0 }
        ]
      },
      // 30
      {
        id: 30, category_id: 4,
        name: 'Sichuan Beef Tripe Soup', name_km: 'ស៊ុបពោះគោស៊ីឈាន់', name_zh: '川式牛肚汤',
        product_type: 'food', price: 40000,
        description: 'Flavorful beef tripe, tofu, and wood ear mushrooms in authentic spicy Sichuan soup.',
        image_url: '/uploads/products/photo_30_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 31
      {
        id: 31, category_id: 3,
        name: 'Stir-Fried Chicken Gizzard with Bell Peppers', name_km: 'កោះមាន់ឆាតម្រេចប្លោកចិន', name_zh: '香菇炒鸡胗',
        product_type: 'food', price: 15000,
        description: 'Tender-crisp chicken gizzard wok-fried with colorful bell peppers and chili.',
        image_url: '/uploads/products/photo_31_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 15000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 25000, is_default: 0 }
        ]
      },
      // 32
      {
        id: 32, category_id: 2,
        name: 'Stir-Fried Clams with Green Peppercorn', name_km: 'លាសសឆាម្តេចខ្ចី', name_zh: '椰奶炒蛤蜊',
        product_type: 'food', price: 15000,
        description: 'Juicy clams stir-fried with fragrant green peppercorn clusters and basil.',
        image_url: '/uploads/products/photo_32_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 15000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 25000, is_default: 0 }
        ]
      },
      // 33
      {
        id: 33, category_id: 3,
        name: 'Stir-Fried Frog Stomach with Black Pepper', name_km: 'ក្រពះកង្កែបឆាម្រេច', name_zh: '胡椒炒蛙肚',
        product_type: 'food', price: 20000,
        description: 'Tender frog stomach stir-fried with cracked black pepper and green chives.',
        image_url: '/uploads/products/photo_33_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 20000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 30000, is_default: 0 }
        ]
      },
      // 34
      {
        id: 34, category_id: 4,
        name: 'Whole Steamed Fish with Premium Soy Sauce', name_km: 'ត្រីចំហុយទឹកស៊ីអ៊ីវ', name_zh: '豉油蒸鱼',
        product_type: 'food', price: 60000,
        description: 'Whole fresh sea fish steamed with scallions, ginger shreds, and hot sesame soy sauce.',
        image_url: '/uploads/products/photo_34_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 35
      {
        id: 35, category_id: 4,
        name: 'Sichuan Spicy Fish Fillet Soup', name_km: 'ស៊ុបត្រីហឹរ', name_zh: '香辣鱼汤',
        product_type: 'food', price: 25000,
        description: 'Tender white fish slices poached in spicy mala broth with bean sprouts and dried chilies.',
        image_url: '/uploads/products/photo_36_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 25000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 40000, is_default: 0 }
        ]
      },
      // 36
      {
        id: 36, category_id: 3,
        name: 'Chinese Sizzling Pepper Bullfrog', name_km: 'កង្កែបឆាម្រេចបែបចិន', name_zh: '中式椒炒田鸡',
        product_type: 'food', price: 25000,
        description: 'Tender meaty frog legs tossed with red hot chilies and green peppercorns.',
        image_url: '/uploads/products/photo_37_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 25000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 40000, is_default: 0 }
        ]
      },
      // 37
      {
        id: 37, category_id: 2,
        name: 'Crispy Golden Garlic Fried Prawns', name_km: 'បង្គាបំពងខ្ទឹមសបែបចិន', name_zh: '中式蒜香炸虾',
        product_type: 'food', price: 25000,
        description: 'Jumbo prawns fried crispy and showered with toasted garlic crunch and chili.',
        image_url: '/uploads/products/photo_38_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 25000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 40000, is_default: 0 }
        ]
      },
      // 38
      {
        id: 38, category_id: 3,
        name: 'Fiery Mala Stir-Fried Chicken Gizzard', name_km: 'កោះមាន់ឆាហឹរ', name_zh: '麻辣鸡胗',
        product_type: 'food', price: 15000,
        description: 'Slices of crunchy chicken gizzard stir-fried in hot mala oil with garlic and ginger.',
        image_url: '/uploads/products/photo_39_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 15000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 25000, is_default: 0 }
        ]
      },
      // 39
      {
        id: 39, category_id: 8,
        name: 'Crispy Chinese Spiced Lamb Chops', name_km: 'ឆ្អឹងជំនីពពែបំពងបែបចិន', name_zh: '中式炸羊排',
        product_type: 'food', price: 60000,
        description: 'Succulent lamb rib chops crusted with roasted cumin, chili, and toasted sesame.',
        image_url: '/uploads/products/photo_40_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 40
      {
        id: 40, category_id: 8,
        name: 'Braised Lamb Hotpot', name_km: 'ខសាច់ពពែ', name_zh: '红烧羊肉',
        product_type: 'food', price: 60000,
        description: 'Tender braised lamb chunks simmered with carrots, radish, and rich herbal gravy.',
        image_url: '/uploads/products/photo_41_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 41
      {
        id: 41, category_id: 7,
        name: 'Handmade Pork & Shrimp Wonton Soup', name_km: 'ស៊ុបគាវ', name_zh: '云吞汤',
        product_type: 'food', price: 10000,
        description: 'Delicate wontons stuffed with juicy minced pork and shrimp in clear bone broth.',
        image_url: '/uploads/products/photo_42_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 42
      {
        id: 42, category_id: 7,
        name: 'Crispy Pan-Fried Dumplings / Wontons', name_km: 'គាវចៀន', name_zh: '炸云吞',
        product_type: 'food', price: 10000,
        description: 'Golden pan-fried dumplings with savory pork filling served with dumpling dip.',
        image_url: '/uploads/products/photo_43_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 43
      {
        id: 43, category_id: 6,
        name: 'Stir-Fried Morning Glory with Garlic', name_km: 'ត្រកួនឆាខ្ទឹមស', name_zh: '蒜炒空心菜',
        product_type: 'food', price: 8000,
        description: 'Fresh water spinach wok-tossed with smashed garlic and soy sauce on high heat.',
        image_url: '/uploads/products/photo_44_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 8000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 12000, is_default: 0 }
        ]
      },
      // 44
      {
        id: 44, category_id: 7,
        name: 'Golden Crispy Fried Chicken Wings', name_km: 'ស្លាបមាន់បំពង', name_zh: '炸鸡翅',
        product_type: 'food', price: 15000,
        description: 'Crispy deep-fried seasoned chicken wings topped with toasted sesame.',
        image_url: '/uploads/products/photo_45_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 15000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 25000, is_default: 0 }
        ]
      },
      // 45
      {
        id: 45, category_id: 2,
        name: 'Crispy Spicy Deep-Fried Crab', name_km: 'ក្តាមឆាហឹរ', name_zh: '香辣炸蟹',
        product_type: 'food', price: 40000,
        description: 'Fresh ocean crabs chopped and deep-fried with hot chili flakes and scallions.',
        image_url: '/uploads/products/photo_46_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },
      // 46
      {
        id: 46, category_id: 1,
        name: 'Chongqing Spicy Dry Chili Chicken', name_km: 'មាន់ឆាម្ទេសក្រៀម', name_zh: '干辣椒鸡',
        product_type: 'food', price: 15000,
        description: 'Signature wok-fried crispy chicken bites hidden under mountain of toasted dried red chilies.',
        image_url: '/uploads/products/photo_47_2026-11-30_12-01-36.jpg',
        has_packaging: 1,
        sizes: [
          { name: 'Small (តូច / 小)', price: 15000, is_default: 1 },
          { name: 'Large (ធំ / 大)', price: 25000, is_default: 0 }
        ]
      },
      // 47
      {
        id: 47, category_id: 4,
        name: 'Crispy Deep-Fried Fish with Dry Chilies', name_km: 'ត្រីបំពងម្ទេសក្រៀម', name_zh: '辣椒炸鱼',
        product_type: 'food', price: 30000,
        description: 'Crispy fried fish smothered in aromatic Sichuan chili and peppercorn mix.',
        image_url: '/uploads/products/photo_48_2026-11-30_12-01-36.jpg',
        has_packaging: 0
      },

      // --- DRINKS ---
      // 48
      {
        id: 48, category_id: 9,
        name: 'Cambodia Lite Beer', name_km: 'ស្រាបៀរ កម្ពុជា ឡាយ (Cambodia Lite)', name_zh: '柬埔寨白啤 (Cambodia Lite)',
        product_type: 'drink', price: 5000,
        description: 'Ultra filtered technology with the finest European ingredients.',
        image_url: '/uploads/products/cambodia_lite.png',
        has_packaging: 1,
        sizes: [
          { name: '1 Can (330ml)', price: 5000, is_default: 1 },
          { name: '1 Bottle (640ml)', price: 6000, is_default: 0 },
          { name: '6-Can Pack', price: 28000, is_default: 0 },
          { name: 'Case (24 Cans)', price: 96000, is_default: 0 }
        ]
      },
      // 49
      {
        id: 49, category_id: 9,
        name: 'Hanuman Lite Beer', name_km: 'ស្រាបៀរ ហនុមាន ឡាយ (Hanuman Lite)', name_zh: '哈努曼清啤 (Hanuman Lite)',
        product_type: 'drink', price: 6000,
        description: 'Finest German Brew, greatness in every moment.',
        image_url: '/uploads/products/hanuman_lite.png',
        has_packaging: 1,
        sizes: [
          { name: '1 Can (330ml)', price: 6000, is_default: 1 },
          { name: '1 Bottle (640ml)', price: 7200, is_default: 0 },
          { name: '6-Can Pack', price: 34000, is_default: 0 },
          { name: 'Case (24 Cans)', price: 128000, is_default: 0 }
        ]
      },
      // 50
      {
        id: 50, category_id: 9,
        name: 'Cambodia Mineral Water 500ml', name_km: 'ទឹកបរិសុទ្ធ កម្ពុជា (Cambodia Water)', name_zh: '柬埔寨矿泉水 (Cambodia Water)',
        product_type: 'drink', price: 1000,
        description: 'Chilled, pure natural bottled drinking water.',
        image_url: '/uploads/products/cambodia_water.png',
        has_packaging: 0
      },
      // 51
      {
        id: 51, category_id: 9,
        name: 'Sting Energy Drink (Red)', name_km: 'ភេសជ្ជៈប៉ូវកម្លាំង ស្តីង ក្រហម (Sting Red)', name_zh: '红草莓能量饮料 (Sting Red)',
        product_type: 'drink', price: 2000,
        description: 'Refreshing cold strawberry energy drink.',
        image_url: '/uploads/products/sting_red.png',
        has_packaging: 0
      },
      // 52
      {
        id: 52, category_id: 9,
        name: 'Sting Energy Drink (Gold)', name_km: 'ភេសជ្ជៈប៉ូវកម្លាំង ស្តីង លឿង (Sting Gold)', name_zh: '黄人参能量饮料 (Sting Gold)',
        product_type: 'drink', price: 2000,
        description: 'Invigorating ginseng flavored energy drink.',
        image_url: '/uploads/products/sting_yellow.png',
        has_packaging: 0
      }
    ];

    for (const p of products) {
      await connection.query(
        `INSERT INTO products 
          (id, category_id, name, name_km, name_zh, product_type, description, price, currency, image_url, is_available, has_packaging)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'KHR', ?, 1, ?)`,
        [
          p.id, p.category_id, p.name, p.name_km, p.name_zh,
          p.product_type, p.description, p.price, p.image_url, p.has_packaging
        ]
      );

      if (p.sizes && p.sizes.length > 0) {
        for (const s of p.sizes) {
          await connection.query(
            `INSERT INTO product_packagings 
              (product_id, packaging_name, units_per_package, price, is_available, is_default)
             VALUES (?, ?, 1, ?, 1, ?)`,
            [p.id, s.name, s.price, s.is_default]
          );
        }
      }
    }
    console.log(`✓ Inserted ${products.length} authentic dishes & drinks with packagings`);

    await connection.commit();
    console.log('🎉 Successfully seeded all authentic dishes from C:\\Users\\ASUS\\Pictures\\menu!');
    return true;
  } catch (err) {
    await connection.rollback();
    console.error('❌ Error seeding menu:', err);
    throw err;
  } finally {
    connection.release();
  }
}

if (require.main === module) {
  seedMenu().then(() => process.exit(0)).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = seedMenu;
