import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem('foodshop_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [tableNumber, setTableNumber] = useState(() => {
    return localStorage.getItem('foodshop_table') || '1';
  });

  const [activeTableType, setActiveTableType] = useState('dine_in');

  useEffect(() => {
    let isMounted = true;
    const fetchTableInfo = async () => {
      try {
        const res = await api.get('/tables?status=active');
        if (res.data?.success && isMounted) {
          const found = res.data.tables.find(
            (t) => String(t.table_number).trim().toUpperCase() === String(tableNumber).trim().toUpperCase()
          );
          if (found) {
            setActiveTableType(found.table_type || 'dine_in');
          } else if (String(tableNumber).trim().toUpperCase() === 'O' || String(tableNumber).trim().toLowerCase() === 'online') {
            setActiveTableType('online');
          } else {
            setActiveTableType('dine_in');
          }
        }
      } catch (err) {
        if (String(tableNumber).trim().toUpperCase() === 'O' || String(tableNumber).trim().toLowerCase() === 'online') {
          setActiveTableType('online');
        }
      }
    };
    fetchTableInfo();
    return () => {
      isMounted = false;
    };
  }, [tableNumber]);

  const isOnlineTable =
    activeTableType === 'online' ||
    String(tableNumber).trim().toUpperCase() === 'O' ||
    String(tableNumber).trim().toLowerCase() === 'online';

  const [customerInfo, setCustomerInfo] = useState(() => {
    try {
      const saved = localStorage.getItem('foodshop_customer');
      return saved ? JSON.parse(saved) : { name: '', phone: '', email: '', notes: '', deliveryAddress: '' };
    } catch {
      return { name: '', phone: '', email: '', notes: '', deliveryAddress: '' };
    }
  });

  useEffect(() => {
    localStorage.setItem('foodshop_cart', JSON.stringify(items));
  }, [items]);

  useEffect(() => {
    localStorage.setItem('foodshop_table', tableNumber);
  }, [tableNumber]);

  useEffect(() => {
    localStorage.setItem('foodshop_customer', JSON.stringify(customerInfo));
  }, [customerInfo]);

  /**
   * Add to Cart with optional packaging
   */
  const addToCart = (product, quantity = 1, selectedPackaging = null) => {
    const qty = parseInt(quantity, 10) || 1;
    const packagingId = selectedPackaging ? selectedPackaging.id : null;
    const cartItemId = packagingId ? `${product.id}-${packagingId}` : String(product.id);
    const unitPrice = selectedPackaging ? parseFloat(selectedPackaging.price) : parseFloat(product.price);
    const packagingName = selectedPackaging ? selectedPackaging.packaging_name : null;
    const unitsPerPackage = selectedPackaging ? parseInt(selectedPackaging.units_per_package, 10) || 1 : 1;

    setItems((prev) => {
      const existingIndex = prev.findIndex((i) => i.cartItemId === cartItemId);
      if (existingIndex > -1) {
        return prev.map((item, idx) => {
          if (idx === existingIndex) {
            const currentQty = parseInt(item.quantity, 10) || 1;
            return {
              ...item,
              quantity: currentQty + qty,
              price: unitPrice,
            };
          }
          return item;
        });
      } else {
        return [
          ...prev,
          {
            cartItemId,
            id: product.id,
            productId: product.id,
            name: product.name,
            name_km: product.name_km || null,
            name_zh: product.name_zh || null,
            product_type: product.product_type || 'food',
            packaging_id: packagingId,
            packagingId: packagingId,
            packaging_name: packagingName,
            packagingName: packagingName,
            units_per_package: unitsPerPackage,
            all_packagings: product.packagings || [],
            price: unitPrice,
            currency: product.currency || 'KHR',
            image_url: product.image_url,
            quantity: qty,
          },
        ];
      }
    });
  };

  /**
   * Update item quantity in cart
   */
  const updateQuantity = (cartItemId, delta) => {
    const deltaNum = parseInt(delta, 10) || 0;
    setItems((prev) => {
      return prev
        .map((item) => {
          if (item.cartItemId === cartItemId || String(item.id) === String(cartItemId)) {
            const currentQty = parseInt(item.quantity, 10) || 1;
            const newQty = currentQty + deltaNum;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean);
    });
  };

  /**
   * Change packaging option for an item directly in the cart
   */
  const changeItemPackaging = (cartItemId, newPackaging) => {
    setItems((prev) => {
      const item = prev.find((i) => i.cartItemId === cartItemId);
      if (!item || !newPackaging) return prev;

      const newCartItemId = `${item.productId}-${newPackaging.id}`;
      const newPrice = parseFloat(newPackaging.price);

      // Check if new packaging variant is already in cart
      const existingNewIndex = prev.findIndex((i) => i.cartItemId === newCartItemId);
      if (existingNewIndex > -1 && existingNewIndex !== prev.indexOf(item)) {
        // Merge quantities into existing variant and remove the old item
        return prev
          .filter((i) => i.cartItemId !== cartItemId)
          .map((i) => {
            if (i.cartItemId === newCartItemId) {
              const q1 = parseInt(i.quantity, 10) || 1;
              const q2 = parseInt(item.quantity, 10) || 1;
              return { ...i, quantity: q1 + q2, price: newPrice };
            }
            return i;
          });
      }

      // Update current item to new packaging
      return prev.map((i) => {
        if (i.cartItemId === cartItemId) {
          return {
            ...i,
            cartItemId: newCartItemId,
            packaging_id: newPackaging.id,
            packagingId: newPackaging.id,
            packaging_name: newPackaging.packaging_name,
            packagingName: newPackaging.packaging_name,
            units_per_package: newPackaging.units_per_package,
            price: newPrice,
          };
        }
        return i;
      });
    });
  };

  /**
   * Remove item from cart
   */
  const removeFromCart = (cartItemId) => {
    setItems((prev) => prev.filter((i) => i.cartItemId !== cartItemId && String(i.id) !== String(cartItemId)));
  };

  const clearCart = () => {
    setItems([]);
  };

  const cartCount = items.reduce((sum, item) => sum + (parseInt(item.quantity, 10) || 0), 0);
  const cartSubtotal = items.reduce(
    (sum, item) => sum + (parseFloat(item.price) || 0) * (parseInt(item.quantity, 10) || 1),
    0
  );

  return (
    <CartContext.Provider
      value={{
        items,
        tableNumber,
        setTableNumber,
        customerInfo,
        setCustomerInfo,
        addToCart,
        updateQuantity,
        changeItemPackaging,
        removeFromCart,
        clearCart,
        cartCount,
        cartSubtotal,
        isOnlineTable,
        activeTableType,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
