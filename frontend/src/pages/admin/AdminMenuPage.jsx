import React, { useState, useEffect } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Search,
  Check,
  X,
  Upload,
  FolderPlus,
  ToggleLeft,
  ToggleRight,
  Package,
  Utensils,
  GlassWater,
  Layers,
} from 'lucide-react';
import api from '../../services/api';
import { getImageUrl } from '../../utils/imageUrl';
import { formatPrice, getCurrencySymbol } from '../../utils/currency';
import { useLanguage } from '../../context/LanguageContext';
import { getCategoryName } from '../../i18n/translations';

export default function AdminMenuPage() {
  const { t, language } = useLanguage();
  const currSymbol = getCurrencySymbol();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all', 'food', 'drink'
  const [selectedCat, setSelectedCat] = useState('all');

  // Modal states
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isPackagingModalOpen, setIsPackagingModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [managingPackagingProduct, setManagingPackagingProduct] = useState(null);
  const [packagingList, setPackagingList] = useState([]);
  const [loadingPackaging, setLoadingPackaging] = useState(false);

  // New packaging form state
  const [newPackaging, setNewPackaging] = useState({
    packagingName: '',
    unitsPerPackage: 1,
    price: '',
    isAvailable: 1,
    isDefault: 0,
  });

  // Product form state
  const [productForm, setProductForm] = useState({
    name: '',
    name_km: '',
    categoryId: '',
    price: '',
    currency: 'KHR',
    description: '',
    imageUrl: '',
    isAvailable: 1,
    productType: 'food',
    hasPackaging: 0,
  });
  const [selectedFile, setSelectedFile] = useState(null);

  // Category form state
  const [categoryForm, setCategoryForm] = useState({
    name: '',
    description: '',
    displayOrder: 0,
    type: 'food',
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        api.get(`/products?admin=true`),
        api.get('/categories?admin=true'),
      ]);
      if (prodRes.data.success) setProducts(prodRes.data.products);
      if (catRes.data.success) setCategories(catRes.data.categories);
    } catch (err) {
      console.error('Failed to load menu items:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenAddProduct = () => {
    setEditingProduct(null);
    setProductForm({
      name: '',
      name_km: '',
      categoryId: categories[0]?.id || '',
      price: '',
      currency: 'KHR',
      description: '',
      imageUrl: '',
      isAvailable: 1,
      productType: typeFilter === 'drink' ? 'drink' : 'food',
      hasPackaging: 0,
    });
    setSelectedFile(null);
    setIsProductModalOpen(true);
  };

  const handleOpenEditProduct = (prod) => {
    setEditingProduct(prod);
    // If the product has an uploaded local image (starts with /uploads/), keep the imageUrl input empty!
    // Only populate imageUrl input if it is an external URL (http/https).
    const isLocalUpload = prod.image_url && prod.image_url.startsWith('/uploads/');
    const externalUrl = !isLocalUpload && prod.image_url ? prod.image_url : '';

    setProductForm({
      name: prod.name || '',
      name_km: prod.name_km || (prod.product_type === 'food' ? prod.name : ''),
      categoryId: prod.category_id,
      price: prod.price,
      currency: prod.currency || 'KHR',
      description: prod.description || '',
      imageUrl: externalUrl,
      isAvailable: prod.is_available,
      productType: prod.product_type || 'food',
      hasPackaging: prod.has_packaging ? 1 : 0,
    });
    setSelectedFile(null);
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    // For food, if name_km is entered, save name_km and keep name in English or fallback
    formData.append('name', productForm.name);
    if (productForm.name_km) {
      formData.append('name_km', productForm.name_km);
    }
    formData.append('categoryId', productForm.categoryId);
    formData.append('price', productForm.price);
    formData.append('currency', productForm.currency);
    formData.append('description', productForm.description);
    formData.append('isAvailable', productForm.isAvailable);
    formData.append('productType', productForm.productType);
    formData.append('hasPackaging', productForm.hasPackaging ? 1 : 0);

    // Image logic:
    // 1. If file uploaded, send 'image'
    // 2. Else if external URL entered in input, send 'imageUrl'
    // 3. Otherwise send nothing (backend preserves existing image)
    if (selectedFile) {
      formData.append('image', selectedFile);
    } else if (productForm.imageUrl && productForm.imageUrl.trim() !== '') {
      formData.append('imageUrl', productForm.imageUrl.trim());
    }

    try {
      if (editingProduct) {
        await api.put(`/products/${editingProduct.id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        const createRes = await api.post('/products', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        // If created a drink with packaging, automatically prompt packaging modal
        if (productForm.productType === 'drink' && productForm.hasPackaging && createRes.data?.product?.id) {
          setIsProductModalOpen(false);
          await fetchData();
          handleOpenPackagingModal(createRes.data.product);
          return;
        }
      }
      setIsProductModalOpen(false);
      fetchData();
    } catch (err) {
      alert('Error saving product: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Are you sure you want to delete this menu item?')) return;
    try {
      await api.delete(`/products/${id}`);
      fetchData();
    } catch (err) {
      alert('Error deleting product: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleToggleAvailability = async (id) => {
    try {
      await api.patch(`/products/${id}/toggle-availability`);
      fetchData();
    } catch (err) {
      alert('Error toggling availability: ' + err.message);
    }
  };

  // Packaging Options Management
  const handleOpenPackagingModal = async (prod) => {
    setManagingPackagingProduct(prod);
    setLoadingPackaging(true);
    setIsPackagingModalOpen(true);
    setNewPackaging({
      packagingName: '',
      unitsPerPackage: 1,
      price: '',
      isAvailable: 1,
      isDefault: 0,
    });

    try {
      const res = await api.get(`/products/${prod.id}/packaging`);
      if (res.data.success) {
        setPackagingList(res.data.packagings);
      }
    } catch (err) {
      console.error('Failed to load packaging:', err);
    } finally {
      setLoadingPackaging(false);
    }
  };

  const handleAddPackaging = async (e) => {
    e.preventDefault();
    if (!newPackaging.packagingName.trim() || !newPackaging.price) {
      alert('Please enter packaging name and price');
      return;
    }

    try {
      await api.post(`/products/${managingPackagingProduct.id}/packaging`, newPackaging);
      setNewPackaging({
        packagingName: '',
        unitsPerPackage: 1,
        price: '',
        isAvailable: 1,
        isDefault: 0,
      });
      // Refresh list
      const res = await api.get(`/products/${managingPackagingProduct.id}/packaging`);
      if (res.data.success) setPackagingList(res.data.packagings);
      fetchData();
    } catch (err) {
      alert('Error adding packaging: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleDeletePackaging = async (packagingId) => {
    if (!window.confirm('Delete this packaging option?')) return;
    try {
      await api.delete(`/packaging/${packagingId}`);
      const res = await api.get(`/products/${managingPackagingProduct.id}/packaging`);
      if (res.data.success) setPackagingList(res.data.packagings);
      fetchData();
    } catch (err) {
      alert('Error deleting packaging: ' + (err.response?.data?.message || err.message));
    }
  };

  // Category management
  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!categoryForm.name.trim()) return;
    try {
      await api.post('/categories', categoryForm);
      setCategoryForm({ name: '', description: '', displayOrder: 0, type: 'food' });
      setIsCategoryModalOpen(false);
      fetchData();
    } catch (err) {
      alert('Error saving category: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleDeleteCategory = async (id) => {
    if (!window.confirm('Delete this category? Linked products will also be deleted.')) return;
    try {
      await api.delete(`/categories/${id}`);
      fetchData();
    } catch (err) {
      alert('Error deleting category: ' + (err.response?.data?.message || err.message));
    }
  };

  // Filter products by type, category, and search query
  const filteredProducts = products.filter((p) => {
    const matchesType = typeFilter === 'all' || p.product_type === typeFilter;
    const matchesCat = selectedCat === 'all' || String(p.category_id) === String(selectedCat);
    const displayName = (p.product_type === 'food' && p.name_km) ? p.name_km : (p.display_name || p.name);
    const matchesSearch =
      displayName.toLowerCase().includes(search.toLowerCase()) ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.name_km && p.name_km.toLowerCase().includes(search.toLowerCase())) ||
      (p.description && p.description.toLowerCase().includes(search.toLowerCase()));
    return matchesType && matchesCat && matchesSearch;
  });

  return (
    <div>
      {/* Title & Action Buttons */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800 }}>Menu Management</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Manage Food and Drink menus, categories, drink packaging sizes, and product availability
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button onClick={() => setIsCategoryModalOpen(true)} className="btn btn-outline btn-sm">
            <FolderPlus size={16} /> Manage Categories
          </button>
          <button onClick={handleOpenAddProduct} className="btn btn-primary btn-sm">
            <Plus size={16} /> Add Product
          </button>
        </div>
      </div>

      {/* Type Tabs: All, Food, Drinks */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <button
          onClick={() => {
            setTypeFilter('all');
            setSelectedCat('all');
          }}
          className={`btn btn-sm ${typeFilter === 'all' ? 'btn-primary' : 'btn-outline'}`}
        >
          <Layers size={15} /> All Items ({products.length})
        </button>
        <button
          onClick={() => {
            setTypeFilter('food');
            setSelectedCat('all');
          }}
          className={`btn btn-sm ${typeFilter === 'food' ? 'btn-primary' : 'btn-outline'}`}
        >
          <Utensils size={15} /> Food Only ({products.filter((p) => p.product_type === 'food').length})
        </button>
        <button
          onClick={() => {
            setTypeFilter('drink');
            setSelectedCat('all');
          }}
          className={`btn btn-sm ${typeFilter === 'drink' ? 'btn-primary' : 'btn-outline'}`}
        >
          <GlassWater size={15} /> Drinks Only ({products.filter((p) => p.product_type === 'drink').length})
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="table-card" style={{ padding: 16, marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 220, position: 'relative' }}>
            <Search
              size={16}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              placeholder="Search product by name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="form-input"
              style={{ paddingLeft: 38 }}
            />
          </div>

          <div style={{ width: 220 }}>
            <select
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value)}
              className="form-select"
            >
              <option value="all">All Categories</option>
              {categories
                .filter((c) => typeFilter === 'all' || c.type === typeFilter || !c.type)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {getCategoryName(c, language)} ({c.type ? c.type.toUpperCase() : 'FOOD'})
                  </option>
                ))}
            </select>
          </div>
        </div>
      </div>

      {/* Product Table */}
      <div className="table-card">
        <div className="table-responsive" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Image</th>
                <th>Name & Type</th>
                <th>Category</th>
                <th>Base Price (៛)</th>
                <th>Packaging Options</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: 30 }}>
                    Loading products...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>
                    No products found in this section. Click "Add Product" to create one.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const img = p.image_url
                    ? getImageUrl(p.image_url)
                    : '/no-image.svg';

                  const isDrink = p.product_type === 'drink';
                  const hasPkg = p.has_packaging && p.packagings && p.packagings.length > 0;
                  // In Admin Dashboard > Menu Management: display food product names in Khmer
                  const adminFoodName = (p.product_type === 'food' && p.name_km) ? p.name_km : (p.display_name || p.name);

                  return (
                    <tr key={p.id}>
                      <td style={{ width: 60 }}>
                        <img
                          src={img}
                          alt={adminFoodName}
                          style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover' }}
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = '/no-image.svg';
                          }}
                        />
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontWeight: 700 }}>{adminFoodName}</span>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              padding: '2px 6px',
                              borderRadius: 4,
                              textTransform: 'uppercase',
                              background: isDrink ? 'rgba(234, 88, 12, 0.12)' : 'rgba(37, 99, 235, 0.12)',
                              color: isDrink ? 'var(--accent)' : '#2563eb',
                            }}
                          >
                            {isDrink ? '🥤 DRINK' : '🍽️ FOOD'}
                          </span>
                        </div>
                        {p.product_type === 'food' && p.name_km && p.name && p.name !== p.name_km && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
                            {p.name}
                          </div>
                        )}
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 280, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>
                          {p.description || 'No description'}
                        </div>
                      </td>
                      <td>
                        <span className="badge" style={{ background: '#f1f5f9', color: '#1e293b' }}>
                          {p.category_name || 'Uncategorized'}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontWeight: 800, color: 'var(--accent)' }}>
                          {formatPrice(p.price)}
                        </span>
                      </td>
                      <td>
                        {isDrink ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <button
                              onClick={() => handleOpenPackagingModal(p)}
                              className="btn btn-outline btn-sm"
                              style={{ padding: '4px 8px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                            >
                              <Package size={13} color="var(--accent)" />
                              {hasPkg ? `${p.packagings.length} Sizes Configured` : '+ Add Packaging Sizes'}
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Standard Dish</span>
                        )}
                      </td>
                      <td>
                        <button
                          onClick={() => handleToggleAvailability(p.id)}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            fontSize: 12,
                            fontWeight: 600,
                            color: p.is_available ? '#059669' : '#dc2626',
                          }}
                        >
                          {p.is_available ? <ToggleRight size={22} /> : <ToggleLeft size={22} />}
                          <span>{p.is_available ? 'Available' : 'Sold Out'}</span>
                        </button>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          onClick={() => handleOpenEditProduct(p)}
                          className="btn btn-outline btn-sm"
                          style={{ marginRight: 6 }}
                          title="Edit product"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(p.id)}
                          className="btn btn-outline btn-sm"
                          style={{ color: '#dc2626' }}
                          title="Delete product"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {isProductModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 560 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 18, fontWeight: 700 }}>
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button onClick={() => setIsProductModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} color="var(--text-muted)" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct}>
              {/* Product Type Selector: Food vs Drink */}
              <div className="form-group">
                <label className="form-label">Product Type *</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div
                    onClick={() => setProductForm({ ...productForm, productType: 'food', hasPackaging: 0 })}
                    style={{
                      border: `2px solid ${productForm.productType === 'food' ? 'var(--primary)' : 'var(--border)'}`,
                      background: productForm.productType === 'food' ? 'var(--primary-light)' : 'var(--bg-card)',
                      padding: 10,
                      borderRadius: 8,
                      cursor: 'pointer',
                      textAlign: 'center',
                    }}
                  >
                    <Utensils size={18} color="var(--primary-dark)" style={{ margin: '0 auto 4px' }} />
                    <div style={{ fontSize: 13, fontWeight: 700 }}>🍽️ Food Dish</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Rice, noodles, snacks, etc.</div>
                  </div>

                  <div
                    onClick={() => setProductForm({ ...productForm, productType: 'drink', hasPackaging: 1 })}
                    style={{
                      border: `2px solid ${productForm.productType === 'drink' ? 'var(--accent)' : 'var(--border)'}`,
                      background: productForm.productType === 'drink' ? 'rgba(234, 88, 12, 0.08)' : 'var(--bg-card)',
                      padding: 10,
                      borderRadius: 8,
                      cursor: 'pointer',
                      textAlign: 'center',
                    }}
                  >
                    <GlassWater size={18} color="var(--accent)" style={{ margin: '0 auto 4px' }} />
                    <div style={{ fontSize: 13, fontWeight: 700 }}>🥤 Drink Item</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Beer, soft drinks, packaging sizes</div>
                  </div>
                </div>
              </div>

              {/* Product Name & Khmer Name */}
              <div className="form-group">
                <label className="form-label">
                  {productForm.productType === 'food' ? 'Food Name in Khmer (ឈ្មោះម្ហូបជាភាសាខ្មែរ) *' : 'Product Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={productForm.productType === 'food' ? (productForm.name_km || productForm.name) : productForm.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (productForm.productType === 'food') {
                      setProductForm({ ...productForm, name_km: val, name: productForm.name || val });
                    } else {
                      setProductForm({ ...productForm, name: val });
                    }
                  }}
                  placeholder={productForm.productType === 'food' ? 'ឧ. ឡុកឡាក់សាច់គោ' : 'e.g. Angkor Beer Premium'}
                  className="form-input"
                  style={{ fontFamily: 'inherit' }}
                />
              </div>

              {productForm.productType === 'food' && (
                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>English Name (for international menu & receipts)</span>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Optional</span>
                  </label>
                  <input
                    type="text"
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    placeholder="e.g. Beef Lok Lak"
                    className="form-input"
                  />
                </div>
              )}

              <div className="form-row-2col">
                <div className="form-group">
                  <label className="form-label">Category *</label>
                  <select
                    value={productForm.categoryId}
                    onChange={(e) => setProductForm({ ...productForm, categoryId: e.target.value })}
                    className="form-select"
                    required
                  >
                    <option value="">Select Category</option>
                    {categories
                      .filter((c) => !c.type || c.type === productForm.productType)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {getCategoryName(c, language)}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Base Price ({currSymbol}) *</label>
                  <input
                    type="number"
                    step="100"
                    required
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    placeholder="e.g. 10000"
                    className="form-input"
                  />
                </div>
              </div>

              {/* Multiple Packaging Checkbox for Drinks */}
              {productForm.productType === 'drink' && (
                <div style={{ background: 'rgba(234, 88, 12, 0.08)', padding: 12, borderRadius: 8, marginBottom: 16 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(productForm.hasPackaging)}
                      onChange={(e) => setProductForm({ ...productForm, hasPackaging: e.target.checked ? 1 : 0 })}
                    />
                    <span>Enable Multiple Packaging Options (e.g. 1 Can, 12 Cans Pack, 24 Cans Carton)</span>
                  </label>
                  <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, marginLeft: 24 }}>
                    Packaging sizes and prices can be managed directly in the packaging manager.
                  </p>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  rows="2"
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  placeholder="Taste, details, serving size..."
                  className="form-textarea"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Upload Image File</label>
                {editingProduct && editingProduct.image_url && editingProduct.image_url.startsWith('/uploads/') && !selectedFile && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, padding: '6px 10px', background: 'var(--bg-main, #f8fafc)', borderRadius: 6, border: '1px solid var(--border)' }}>
                    <img
                      src={getImageUrl(editingProduct.image_url)}
                      alt="Current"
                      style={{ width: 36, height: 36, objectFit: 'cover', borderRadius: 6 }}
                    />
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Current uploaded image will be preserved. Choose a new file only if replacing.
                    </span>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    setSelectedFile(e.target.files[0] || null);
                    if (e.target.files[0]) {
                      setProductForm({ ...productForm, imageUrl: '' });
                    }
                  }}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Or Image URL</label>
                <input
                  type="text"
                  value={productForm.imageUrl || ''}
                  onChange={(e) => {
                    setProductForm({ ...productForm, imageUrl: e.target.value });
                    if (e.target.value) {
                      setSelectedFile(null);
                    }
                  }}
                  placeholder="https://images.unsplash.com/..."
                  className="form-input"
                />
                <span style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                  Leave empty if using an uploaded file. Enter an external URL (e.g. https://...) to use an online image.
                </span>
              </div>

              <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="btn btn-outline"
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Packaging Options Management Modal */}
      {isPackagingModalOpen && managingPackagingProduct && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 640 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 700 }}>
                  Packaging Options: {managingPackagingProduct.name}
                </h3>
                <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Configure sizes, can quantities, and individual prices (e.g., 1 Can ៛4,000, 12 Cans ៛45,000, 24 Cans ៛85,000)
                </p>
              </div>
              <button onClick={() => setIsPackagingModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} color="var(--text-muted)" />
              </button>
            </div>

            {/* List of existing packaging options */}
            <div style={{ marginBottom: 20 }}>
              <table className="data-table" style={{ fontSize: 13 }}>
                <thead>
                  <tr>
                    <th>Packaging Name</th>
                    <th>Units / Cans</th>
                    <th>Price ({currSymbol})</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingPackaging ? (
                    <tr>
                      <td colSpan="5" style={{ textAlign: 'center', padding: 20 }}>Loading packaging...</td>
                    </tr>
                  ) : packagingList.length === 0 ? (
                    <tr>
                      <td colSpan="5" style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)' }}>
                        No packaging options configured yet. Add your first size below.
                      </td>
                    </tr>
                  ) : (
                    packagingList.map((pkg) => (
                      <tr key={pkg.id}>
                        <td style={{ fontWeight: 600 }}>{pkg.packaging_name}</td>
                        <td>{pkg.units_per_package} Cans</td>
                        <td style={{ fontWeight: 700, color: 'var(--accent)' }}>
                          {formatPrice(pkg.price)}
                        </td>
                        <td>
                          <span
                            className="badge"
                            style={{
                              background: pkg.is_available ? '#d1fae5' : '#fee2e2',
                              color: pkg.is_available ? '#065f46' : '#991b1b',
                            }}
                          >
                            {pkg.is_available ? 'Available' : 'Unavailable'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            onClick={() => handleDeletePackaging(pkg.id)}
                            className="btn btn-outline btn-sm"
                            style={{ color: '#dc2626', padding: '2px 6px' }}
                            title="Delete option"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Add New Packaging Option Form */}
            <form
              onSubmit={handleAddPackaging}
              style={{
                background: 'var(--bg-subtle)',
                padding: 16,
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border)',
              }}
            >
              <h4 style={{ fontSize: 13, fontWeight: 700, marginBottom: 12 }}>+ Add New Packaging Size</h4>

              <div className="packaging-form-grid">
                <div>
                  <label style={{ fontSize: 11, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                    Packaging Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 12 Cans (Pack)"
                    value={newPackaging.packagingName}
                    onChange={(e) => setNewPackaging({ ...newPackaging, packagingName: e.target.value })}
                    className="form-input"
                    style={{ fontSize: 12, padding: '6px 10px' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: 11, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                    Units / Cans
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newPackaging.unitsPerPackage}
                    onChange={(e) => setNewPackaging({ ...newPackaging, unitsPerPackage: parseInt(e.target.value, 10) || 1 })}
                    className="form-input"
                    style={{ fontSize: 12, padding: '6px 10px' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: 11, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                    Price ({currSymbol}) *
                  </label>
                  <input
                    type="number"
                    step="100"
                    required
                    placeholder="10000"
                    value={newPackaging.price}
                    onChange={(e) => setNewPackaging({ ...newPackaging, price: e.target.value })}
                    className="form-input"
                    style={{ fontSize: 12, padding: '6px 10px' }}
                  />
                </div>

                <button type="submit" className="btn btn-primary btn-sm" style={{ height: 35 }}>
                  <Plus size={14} /> Add Size
                </button>
              </div>
            </form>

            <div style={{ marginTop: 20, textAlign: 'right' }}>
              <button onClick={() => setIsPackagingModalOpen(false)} className="btn btn-outline btn-sm">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Category Management Modal */}
      {isCategoryModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 540 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 18, fontWeight: 700 }}>Menu Categories</h3>
              <button onClick={() => setIsCategoryModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} color="var(--text-muted)" />
              </button>
            </div>

            {/* Create Category Inline */}
            <form onSubmit={handleSaveCategory} style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  placeholder="New Category Name (e.g. Beer, Noodles)"
                  value={categoryForm.name}
                  onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                  required
                  className="form-input"
                />
                <select
                  value={categoryForm.type}
                  onChange={(e) => setCategoryForm({ ...categoryForm, type: e.target.value })}
                  className="form-select"
                  style={{ width: 120 }}
                >
                  <option value="food">🍽️ Food</option>
                  <option value="drink">🥤 Drink</option>
                </select>
                <button type="submit" className="btn btn-primary btn-sm" style={{ whiteSpace: 'nowrap' }}>
                  <Plus size={16} /> Add
                </button>
              </div>
            </form>

            {/* Existing Categories List */}
            <div style={{ maxHeight: 300, overflowY: 'auto' }}>
              {categories.map((c) => (
                <div
                  key={c.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <span style={{ fontWeight: 600 }}>{getCategoryName(c, language)}</span>
                    <span
                      style={{
                        marginLeft: 8,
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '2px 6px',
                        borderRadius: 4,
                        textTransform: 'uppercase',
                        background: c.type === 'drink' ? 'rgba(234, 88, 12, 0.12)' : 'rgba(37, 99, 235, 0.12)',
                        color: c.type === 'drink' ? 'var(--accent)' : '#2563eb',
                      }}
                    >
                      {c.type === 'drink' ? '🥤 DRINK' : '🍽️ FOOD'}
                    </span>
                  </div>
                  <button
                    onClick={() => handleDeleteCategory(c.id)}
                    style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer' }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
