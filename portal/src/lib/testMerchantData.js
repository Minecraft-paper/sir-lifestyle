import listings from '../instagram-products.json';
import { compressImage } from './helpers';

const storageKey = 'sir-lifestyle-merchant-preview-v1';
const result = (data = null) => ({ data, error: null });
const failure = (message, code) => ({ data: null, error: { message, code } });

export const testMerchant = Object.freeze({
  id: 'local-test-merchant',
  role: 'merchant',
  email: 'merchant@example.test',
});

function starterData() {
  const created_at = new Date().toISOString();
  const categories = ['Watches', 'Footwear', 'Perfumes'];
  const products = categories.map((category, index) => {
    const listing = listings.find((item) => item.category === category);
    return {
      id: index + 1,
      title: ['Sample watch', 'Sample sneakers', 'Sample perfume'][index],
      category,
      image: listing.image,
      description: listing.description,
      price: [4900, 3200, 2100][index],
      stock: [8, 3, 12][index],
      discount_price: 0,
      is_best_seller: false,
      created_at,
    };
  });
  const orders = products.slice(0, 2).map((product, index) => ({
    id: `TEST-00${index + 1}`,
    created_at,
    status: index === 0 ? 'Order Placed' : 'Delivered',
    payment_status: index === 0 ? 'Unpaid' : 'Paid',
    payment_method: 'Cash on Delivery',
    total: product.price,
    items: [{ title: product.title, qty: 1 }],
    shipping_address: { name: `Sample customer ${index + 1}`, city: 'Dhaka' },
  }));
  return { products, orders, categories: categories.map((name) => ({ name })), nextProductId: products.length + 1 };
}

export function createTestMerchantData(storage) {
  let state = starterData();
  try {
    const saved = JSON.parse(storage.getItem(storageKey));
    if (saved && Array.isArray(saved.products) && Array.isArray(saved.orders) && Array.isArray(saved.categories) && Number.isInteger(saved.nextProductId)) {
      state = saved;
    }
  } catch {
    // Private browsing can disable session storage. The preview still works in memory.
  }

  function save(changes) {
    state = { ...state, ...changes };
    try { storage.setItem(storageKey, JSON.stringify(state)); } catch { /* Keep the current changes in memory. */ }
    return result();
  }

  return {
    products: () => result([...state.products].reverse()),
    markCatalogueManaged: () => result(),
    orders: () => result([...state.orders]),
    // the test merchant can see the team (just themself here) but not change it
    team: () => result([{ ...testMerchant }]),
    categories: () => result([...state.categories].sort((a, b) => a.name.localeCompare(b.name))),
    insertCategories(rows) {
      const names = new Set(state.categories.map(({ name }) => name.toLowerCase()));
      for (const { name } of rows) {
        if (names.has(name.toLowerCase())) return failure('That category already exists.', '23505');
        names.add(name.toLowerCase());
      }
      return save({ categories: [...state.categories, ...rows] });
    },
    deleteCategory(name) {
      const matches = (category) => category?.toLowerCase() === name.toLowerCase();
      return save({
        categories: state.categories.filter((category) => !matches(category.name)),
        products: state.products.map((product) => matches(product.category) ? { ...product, category: null } : product),
      });
    },
    insertProducts(rows) {
      const created_at = new Date().toISOString();
      const products = rows.map((row, index) => ({ ...row, id: state.nextProductId + index, created_at }));
      return save({ products: [...state.products, ...products], nextProductId: state.nextProductId + rows.length });
    },
    updateProduct: (id, changes) => save({
      products: state.products.map((product) => product.id === id ? { ...product, ...changes } : product),
    }),
    deleteProduct: (id) => save({ products: state.products.filter((product) => product.id !== id) }),
    updateOrder: (id, changes) => save({
      orders: state.orders.map((order) => order.id === id ? { ...order, ...changes } : order),
    }),
    driveStatus: () => ({ configured: false }),
    async uploadProductImage(file) {
      if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.');
      const image = await compressImage(file, 400, 0.75);
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Could not read the product photo.'));
        reader.readAsDataURL(image);
      });
    },
    removeStoredImage: () => {},
  };
}
