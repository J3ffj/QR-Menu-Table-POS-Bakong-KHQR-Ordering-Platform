import React, { useState, useEffect } from 'react';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../context/LanguageContext';
import { Search, Plus, Minus, Check, Utensils, GlassWater, Sparkles, Layers } from 'lucide-react';
import api from '../../services/api';
import { getCategoryName, getProductName, getProductDescription, getPackagingName } from '../../i18n/translations';
import { getImageUrl } from '../../utils/imageUrl';
import { formatPrice } from '../../utils/currency';

export default function MenuPage() {
  const { addToCart, updateQuantity, items: cartItems } = useCart();
  const { t, language } = useLanguage();

  // Primary Section: 'food' or 'drink'
  const [activeSection, setActiveSection] = useState('food');
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Selected packaging per product ID for drinks (e.g. { productId: selectedPackagingObj })
  const [selectedPackagingMap, setSelectedPackagingMap] = useState({});
  const [addedItemMap, setAddedItemMap] = useState({});

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [catRes, prodRes] = await Promise.all([
          api.get('/categories'),
          api.get('/products'),
        ]);

        if (catRes.data.success) {
          setCategories(catRes.data.categories);
        }
        if (prodRes.data.success) {
          const prods = prodRes.data.products;
          setProducts(prods);

          // Initialize default packaging for drinks
          const initialMap = {};
          prods.forEach((p) => {
            if (p.has_packaging && p.packagings && p.packagings.length > 0) {
              const defaultPkg = p.packagings.find((k) => k.is_default) || p.packagings[0];
              initialMap[p.id] = defaultPkg;
            }
          });
          setSelectedPackagingMap(initialMap);
        }
      } catch (err) {
        console.error('Failed to load menu data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Filter categories by active section (food or drink)
  const filteredCategories = categories.filter((c) => {
    if (activeSection === 'food') {
      return !c.type || c.type === 'food';
    } else {
      return c.type === 'drink';
    }
  });

  // Switch section helper
  const handleSectionSwitch = (section) => {
    setActiveSection(section);
    setSelectedCategory('all');
    setSearchQuery('');
  };

  const handleSelectPackaging = (productId, pkg) => {
    setSelectedPackagingMap((prev) => ({
      ...prev,
      [productId]: pkg,
    }));
  };

  const handleAdd = (product) => {
    const isDrinkWithPkg = product.has_packaging && product.packagings && product.packagings.length > 0;
    const selectedPkg = isDrinkWithPkg ? (selectedPackagingMap[product.id] || product.packagings[0]) : null;

    addToCart(product, 1, selectedPkg);

    const feedbackKey = selectedPkg ? `${product.id}-${selectedPkg.id}` : String(product.id);
    setAddedItemMap((prev) => ({ ...prev, [feedbackKey]: true }));
    setTimeout(() => {
      setAddedItemMap((prev) => ({ ...prev, [feedbackKey]: false }));
    }, 1200);
  };

  const handleMinus = (product) => {
    const isDrinkWithPkg = product.has_packaging && product.packagings && product.packagings.length > 0;
    const selectedPkg = isDrinkWithPkg ? (selectedPackagingMap[product.id] || product.packagings[0]) : null;
    const itemKey = selectedPkg ? `${product.id}-${selectedPkg.id}` : String(product.id);
    updateQuantity(itemKey, -1);
  };

  // Filter products by section, category, and search query
  const filteredProducts = products.filter((product) => {
    // 1. Match section: food vs drink
    const isDrink = product.product_type === 'drink';
    const matchesSection = activeSection === 'drink' ? isDrink : !isDrink;
    if (!matchesSection) return false;

    // 2. Match category
    const matchesCategory =
      selectedCategory === 'all' ||
      String(product.category_id) === String(selectedCategory) ||
      product.category_slug === selectedCategory;

    // 3. Match search query
    const matchesSearch =
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (product.description && product.description.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesCategory && matchesSearch;
  });

  return (
    <div className="container" style={{ paddingBottom: 80 }}>
      {/* 1. Primary Section Switcher: FOOD vs DRINK */}
      <div style={{ padding: '24px 0 16px', display: 'flex', justifyContent: 'center' }}>
        <div
          style={{
            display: 'inline-flex',
            background: 'var(--bg-subtle)',
            padding: 5,
            borderRadius: 'var(--radius-full)',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-sm)',
            maxWidth: 420,
            width: '100%',
          }}
        >
          {/* FOOD TAB */}
          <button
            onClick={() => handleSectionSwitch('food')}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '12px 20px',
              borderRadius: 'var(--radius-full)',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 800,
              fontSize: 15,
              transition: 'all 0.2s ease',
              background: activeSection === 'food' ? 'var(--primary)' : 'transparent',
              color: activeSection === 'food' ? '#ffffff' : 'var(--text-muted)',
              boxShadow: activeSection === 'food' ? '0 4px 12px rgba(245, 158, 11, 0.35)' : 'none',
            }}
          >
            <Utensils size={18} />
            <span>{t('foodSection')}</span>
          </button>

          {/* DRINK TAB */}
          <button
            onClick={() => handleSectionSwitch('drink')}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '12px 20px',
              borderRadius: 'var(--radius-full)',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 800,
              fontSize: 15,
              transition: 'all 0.2s ease',
              background: activeSection === 'drink' ? 'var(--accent)' : 'transparent',
              color: activeSection === 'drink' ? '#ffffff' : 'var(--text-muted)',
              boxShadow: activeSection === 'drink' ? '0 4px 12px rgba(234, 88, 12, 0.35)' : 'none',
            }}
          >
            <GlassWater size={18} />
            <span>{t('drinkSection')}</span>
          </button>
        </div>
      </div>

      {/* 2. Search Bar */}
      <div style={{ padding: '0 0 16px' }}>
        <div style={{ position: 'relative', maxWidth: 500, margin: '0 auto' }}>
          <Search
            size={18}
            color="var(--text-muted)"
            style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="text"
            placeholder={activeSection === 'food' ? t('searchFoodPlaceholder') : t('searchDrinkPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="form-input"
            style={{ paddingLeft: 42, borderRadius: 'var(--radius-full)' }}
          />
        </div>
      </div>

      {/* 3. Category Pills Navigation for Active Section */}
      <div className="category-nav-wrapper">
        <div className="category-pills">
          <div
            className={`category-pill ${selectedCategory === 'all' ? 'active' : ''}`}
            onClick={() => setSelectedCategory('all')}
          >
            {activeSection === 'food' ? t('allFood') : t('allDrinks')}
          </div>
          {filteredCategories.map((cat) => (
            <div
              key={cat.id}
              className={`category-pill ${selectedCategory === String(cat.id) ? 'active' : ''}`}
              onClick={() => setSelectedCategory(String(cat.id))}
            >
              {getCategoryName(cat, language)}
            </div>
          ))}
        </div>
      </div>

      {/* 4. Products Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)' }}>
          <Utensils size={36} style={{ animation: 'spin 1.5s linear infinite', margin: '0 auto 12px' }} />
          <p>{t('loadingFood')}</p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)' }}>
          <p style={{ fontSize: 16, fontWeight: 600 }}>{t('noFoodFound')}</p>
          <button
            onClick={() => {
              setSelectedCategory('all');
              setSearchQuery('');
            }}
            className="btn btn-outline btn-sm"
            style={{ marginTop: 12 }}
          >
            {t('resetFilters')}
          </button>
        </div>
      ) : (
        <div className="product-grid">
          {filteredProducts.map((product) => {
            const hasPackagingOptions = Boolean(product.has_packaging && product.packagings && product.packagings.length > 0);
            const currentPkg = hasPackagingOptions ? (selectedPackagingMap[product.id] || product.packagings[0]) : null;
            const currentPrice = currentPkg ? parseFloat(currentPkg.price) : parseFloat(product.price);

            const feedbackKey = currentPkg ? `${product.id}-${currentPkg.id}` : String(product.id);
            const isAdded = addedItemMap[feedbackKey];

            // In cart check for this product (matches specific packaging or overall product quantity)
            const inCartItems = cartItems.filter((i) => String(i.productId || i.id) === String(product.id));
            const inCartQty = inCartItems.reduce((sum, i) => sum + i.quantity, 0);

            const imageUrl = product.image_url
              ? getImageUrl(product.image_url)
              : '/no-image.svg';

            return (
              <div key={product.id} className="product-card">
                <div className="product-img-wrap">
                  <img
                    src={imageUrl}
                    alt={product.name}
                    className={`product-img ${product.product_type === 'drink' ? 'contain-fit' : ''}`}
                    loading="lazy"
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = '/no-image.svg';
                    }}
                  />

                  {product.category_name && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 10,
                        left: 10,
                        background: 'rgba(15, 23, 42, 0.75)',
                        backdropFilter: 'blur(4px)',
                        color: '#fff',
                        fontSize: 11,
                        padding: '3px 8px',
                        borderRadius: 6,
                        fontWeight: 600,
                      }}
                    >
                      {getCategoryName({
                        name: product.category_name,
                        name_km: product.category_name_km,
                        name_zh: product.category_name_zh,
                        slug: product.category_slug,
                      }, language)}
                    </span>
                  )}

                  {inCartQty > 0 ? (
                    <span
                      style={{
                        position: 'absolute',
                        top: 10,
                        right: 10,
                        background: 'var(--primary)',
                        color: '#fff',
                        fontSize: 11,
                        padding: '3px 8px',
                        borderRadius: 6,
                        fontWeight: 700,
                        boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
                        zIndex: 2,
                      }}
                    >
                      {inCartQty} {t('inCart')}
                    </span>
                  ) : null}
                </div>

                <div className="product-details">
                  <h3 className="product-title">{getProductName(product, language)}</h3>
                  <p className="product-desc">{getProductDescription(product, language) || 'Freshly prepared item.'}</p>

                  {/* Packaging Options Selector */}
                  {hasPackagingOptions ? (
                    <div style={{ margin: '8px 0 12px' }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Layers size={13} color="var(--accent)" />
                        <span>{t('selectPackaging')}:</span>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {product.packagings.map((pkg) => {
                          const isSelected = currentPkg?.id === pkg.id;
                          return (
                            <button
                              key={pkg.id}
                              type="button"
                              onClick={() => handleSelectPackaging(product.id, pkg)}
                              style={{
                                padding: '4px 10px',
                                borderRadius: 6,
                                fontSize: 12,
                                fontWeight: 600,
                                cursor: 'pointer',
                                border: `1.5px solid ${isSelected ? 'var(--accent)' : 'var(--border)'}`,
                                background: isSelected ? 'rgba(234, 88, 12, 0.12)' : 'var(--bg-subtle)',
                                color: isSelected ? 'var(--accent)' : 'var(--text-main)',
                                transition: 'all 0.15s ease',
                              }}
                            >
                              <span>{getPackagingName(pkg.packaging_name, language)}</span>
                              <span style={{ marginLeft: 4, opacity: 0.85 }}>({formatPrice(pkg.price)})</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  <div className="product-price-bar">
                    <div>
                      <div className="product-price">
                        {inCartQty > 1 ? formatPrice(currentPrice * inCartQty) : formatPrice(currentPrice)}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {inCartQty > 1 ? (
                          <span style={{ fontWeight: 600, color: 'var(--accent)' }}>
                            {formatPrice(currentPrice)} &times; {inCartQty}
                          </span>
                        ) : currentPkg ? (
                          getPackagingName(currentPkg.packaging_name, language)
                        ) : (
                          t('khrPerDish') || t('usdPerDish')
                        )}
                      </div>
                    </div>

                    {inCartQty > 0 ? (
                      <div
                        className="cart-qty-ctrl"
                        style={{
                          height: 34,
                          background: 'var(--bg-subtle)',
                          borderRadius: 'var(--radius-md)',
                          border: '1.5px solid var(--primary)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '0 2px',
                        }}
                      >
                        <button
                          type="button"
                          className="cart-qty-btn"
                          onClick={() => handleMinus(product)}
                          title="Decrease quantity"
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 4,
                            border: 'none',
                            background: 'transparent',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--text-main)',
                          }}
                        >
                          <Minus size={13} />
                        </button>
                        <span style={{ padding: '0 8px', fontSize: 13, fontWeight: 800, color: 'var(--primary-dark)' }}>
                          {inCartQty}
                        </span>
                        <button
                          type="button"
                          className="cart-qty-btn"
                          onClick={() => handleAdd(product)}
                          title="Increase quantity"
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 4,
                            border: 'none',
                            background: 'var(--primary)',
                            color: '#fff',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleAdd(product)}
                        className={`btn btn-sm ${isAdded ? 'btn-success' : activeSection === 'drink' ? 'btn-accent' : 'btn-primary'}`}
                        style={{ minWidth: 90 }}
                      >
                        {isAdded ? (
                          <>
                            <Check size={14} /> {t('added')}
                          </>
                        ) : (
                          <>
                            <Plus size={14} /> {t('add')}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
