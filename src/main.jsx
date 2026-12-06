
import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom/client';

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from 'firebase/auth';

import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  serverTimestamp
} from 'firebase/firestore';

import { auth, db } from './firebase';

function App() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);

  const [mode, setMode] = useState('login');
  const [accountType, setAccountType] = useState('customer');

  const [name, setName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [users, setUsers] = useState([]);
  const [products, setProducts] = useState([]);

  const [productName, setProductName] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [productStock, setProductStock] = useState('');
  const [productCategory, setProductCategory] = useState('အထွေထွေ');
  const [productImage, setProductImage] = useState('');
  const [editingProduct, setEditingProduct] = useState(null);

  const [activePage, setActivePage] = useState('dashboard');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const registering = useRef(false);

  // Authentication
  useEffect(() => {
    return onAuthStateChanged(auth, async currentUser => {
      setUser(currentUser);
      setRole(null);

      if (!currentUser) {
        setLoading(false);
        return;
      }

      if (registering.current) return;

      setLoading(true);

      try {
        const result = await getDoc(
          doc(db, 'users', currentUser.uid)
        );

        if (result.exists()) {
          const data = result.data();
          setRole(data.role);
          setStoreName(data.storeName || '');
          setName(data.name || '');
        } else {
          setRole('unknown');
        }
      } catch (err) {
        setRole('error');
        setError(err.message);
      }

      setLoading(false);
    });
  }, []);

  // Load all users - Super Admin
  async function loadUsers() {
    try {
      setError('');

      const snapshot = await getDocs(
        collection(db, 'users')
      );

      setUsers(
        snapshot.docs.map(item => ({
          id: item.id,
          ...item.data()
        }))
      );
    } catch (err) {
      setError('User စာရင်းဖတ်မရပါ။ ' + err.message);
    }
  }

  // Load products belonging to current seller
  async function loadProducts() {
    if (!user) return;

    try {
      setError('');

      const q = query(
        collection(db, 'products'),
        where('sellerId', '==', user.uid)
      );

      const snapshot = await getDocs(q);

      setProducts(
        snapshot.docs.map(item => ({
          id: item.id,
          ...item.data()
        }))
      );
    } catch (err) {
      setError('ပစ္စည်းစာရင်းဖတ်မရပါ။ ' + err.message);
    }
  }

  // Save new product or update existing product
  async function saveProduct(e) {
    e.preventDefault();

    if (!productName.trim()) {
      setError('ပစ္စည်းအမည်ထည့်ပါ။');
      return;
    }

    const price = Number(productPrice);
    const stock = Number(productStock);

    if (!Number.isFinite(price) || price <= 0) {
      setError('ဈေးနှုန်းကို မှန်ကန်စွာထည့်ပါ။');
      return;
    }

    if (!Number.isInteger(stock) || stock < 0) {
      setError('Stock ကို သုည သို့မဟုတ် အပေါင်းကိန်း ထည့်ပါ။');
      return;
    }

    try {
      setError('');

      const productData = {
        name: productName.trim(),
        price,
        stock,
        category: productCategory,
        imageUrl: productImage.trim(),
        sellerId: user.uid,
        sellerName: storeName || name || '',
        updatedAt: serverTimestamp()
      };

      if (editingProduct) {
        const existing = products.find(
          item => item.id === editingProduct
        );

        if (!existing || existing.sellerId !== user.uid) {
          throw new Error('ဤပစ္စည်းကို ပြင်ဆင်ခွင့်မရှိပါ။');
        }

        await updateDoc(
          doc(db, 'products', editingProduct),
          productData
        );
      } else {
        const newProductRef = doc(
          collection(db, 'products')
        );

        await setDoc(newProductRef, {
          ...productData,
          createdAt: serverTimestamp()
        });
      }

      clearProductForm();
      await loadProducts();

    } catch (err) {
      setError('ပစ္စည်းသိမ်းမရပါ။ ' + err.message);
    }
  }

  // Clear product form
  function clearProductForm() {
    setProductName('');
    setProductPrice('');
    setProductStock('');
    setProductCategory('အထွေထွေ');
    setProductImage('');
    setEditingProduct(null);
  }

  // Edit product
  function startEditProduct(item) {
    if (item.sellerId !== user.uid) {
      setError('ဤပစ္စည်းကို ပြင်ဆင်ခွင့်မရှိပါ။');
      return;
    }

    setEditingProduct(item.id);
    setProductName(item.name || '');
    setProductPrice(String(item.price ?? ''));
    setProductStock(String(item.stock ?? ''));
    setProductCategory(item.category || 'အထွေထွေ');
    setProductImage(item.imageUrl || '');

    window.scrollTo(0, 0);
  }

  // Delete product
  async function deleteProduct(productId) {
    const item = products.find(
      product => product.id === productId
    );

    if (!item || item.sellerId !== user.uid) {
      setError('ဤပစ္စည်းကို ဖျက်ခွင့်မရှိပါ။');
      return;
    }

    if (!window.confirm('ဒီပစ္စည်းကို ဖျက်မှာ သေချာပါသလား။')) {
      return;
    }

    try {
      setError('');

      await deleteDoc(
        doc(db, 'products', productId)
      );

      await loadProducts();
    } catch (err) {
      setError('ပစ္စည်းဖျက်မရပါ။ ' + err.message);
    }
  }

  // Approve or reject seller
  async function changeSellerStatus(sellerId, newRole) {
    if (!['seller', 'seller_rejected'].includes(newRole)) {
      return;
    }

    try {
      setError('');

      await updateDoc(
        doc(db, 'users', sellerId),
        {
          role: newRole,
          approvedAt: serverTimestamp()
        }
      );

      await loadUsers();
    } catch (err) {
      setError('အခြေအနေပြောင်းမရပါ။ ' + err.message);
    }
  }

  // Load admin users
  useEffect(() => {
    if (role === 'super_admin') {
      loadUsers();
    }
  }, [role]);

  // Load seller products
  useEffect(() => {
    if (role === 'seller' && user) {
      loadProducts();
    }
  }, [role, user]);

  // Login and Register
  async function handleSubmit(e) {
    e.preventDefault();

    setLoading(true);
    setError('');

    try {
      if (mode === 'register') {
        registering.current = true;

        const result = await createUserWithEmailAndPassword(
          auth,
          email,
          password
        );

        const newRole =
          accountType === 'seller'
            ? 'seller_pending'
            : 'customer';

        await setDoc(
          doc(db, 'users', result.user.uid),
          {
            name,
            email,
            phone: accountType === 'seller' ? phone : '',
            storeName: accountType === 'seller' ? storeName : '',
            role: newRole,
            createdAt: serverTimestamp()
          }
        );

        setUser(result.user);
        setRole(newRole);
        registering.current = false;

      } else {
        await signInWithEmailAndPassword(
          auth,
          email,
          password
        );
      }

    } catch (err) {
      registering.current = false;

      const messages = {
        'auth/email-already-in-use':
          'ဒီ Email ကို အသုံးပြုပြီးသားပါ။',

        'auth/invalid-email':
          'Email မှားနေပါတယ်။',

        'auth/weak-password':
          'Password အနည်းဆုံး ၆ လုံး ထည့်ပါ။',

        'auth/invalid-credential':
          'Email သို့မဟုတ် Password မှားနေပါတယ်။',

        'permission-denied':
          'Firebase Rules ကို စစ်ဆေးပါ။'
      };

      setError(messages[err.code] || err.message);
    }

    setLoading(false);
  }

  // Logout
  async function handleLogout() {
    await signOut(auth);

    setRole(null);
    setActivePage('dashboard');
    setProducts([]);
    setUsers([]);
  }

  if (loading) {
    return (
      <div style={styles.center}>
        <h2>VENDORA Loading...</h2>
      </div>
    );
  }

  // Login and Register page
  if (!user) {
    return (
      <main style={styles.container}>
        <section style={styles.card}>
          <h1>VENDORA</h1>
          <p>Myanmar Online Marketplace</p>

          <h2>
            {mode === 'login'
              ? 'Login ဝင်ရန်'
              : 'Register လုပ်ရန်'}
          </h2>

          <form onSubmit={handleSubmit}>
            {mode === 'register' && (
              <>
                <select
                  style={styles.input}
                  value={accountType}
                  onChange={e => setAccountType(e.target.value)}
                >
                  <option value="customer">
                    Customer Account
                  </option>

                  <option value="seller">
                    Seller Account
                  </option>
                </select>

                <input
                  style={styles.input}
                  placeholder="အမည်"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  required
                />

                {accountType === 'seller' && (
                  <>
                    <input
                      style={styles.input}
                      placeholder="ဆိုင်အမည်"
                      value={storeName}
                      onChange={e => setStoreName(e.target.value)}
                      required
                    />

                    <input
                      style={styles.input}
                      placeholder="ဖုန်းနံပါတ်"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      required
                    />
                  </>
                )}
              </>
            )}

            <input
              style={styles.input}
              type="email"
              placeholder="Email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />

            <input
              style={styles.input}
              type="password"
              placeholder="Password (အနည်းဆုံး ၆ လုံး)"
              value={password}
              onChange={e => setPassword(e.target.value)}
              minLength={6}
              required
            />

            <button
              style={styles.button}
              disabled={loading}
            >
              {loading
                ? 'ခဏစောင့်ပါ...'
                : mode === 'login'
                  ? 'Login'
                  : 'Register'}
            </button>
          </form>

          {error && (
            <p style={styles.error}>{error}</p>
          )}

          <button
            style={styles.switch}
            onClick={() => {
              setMode(
                mode === 'login' ? 'register' : 'login'
              );
              setError('');
            }}
          >
            {mode === 'login'
              ? 'အကောင့်မရှိသေးဘူးလား? Register'
              : 'အကောင့်ရှိပြီးသားလား? Login'}
          </button>
        </section>
      </main>
    );
  }

  // Account error
  if (role === 'error' || role === 'unknown') {
    return (
      <div style={styles.center}>
        <h2>Account ပြဿနာရှိနေပါတယ်</h2>
        <p>{error || 'Account Role မတွေ့ပါ။'}</p>

        <button
          style={styles.button}
          onClick={handleLogout}
        >
          Logout
        </button>
      </div>
    );
  }

  // Pending seller
  if (role === 'seller_pending') {
    return (
      <main style={styles.container}>
        <section style={styles.card}>
          <h1>VENDORA</h1>
          <h2>Seller Registration</h2>

          <h3 style={{ color: '#d97706' }}>
            ⏳ အတည်ပြုချက် စောင့်ဆိုင်းနေပါသည်
          </h3>

          <p>ဆိုင်အမည်: {storeName}</p>
          <p>{user.email}</p>

          <p>
            Admin မှ အတည်ပြုပြီးမှ ပစ္စည်းရောင်းချနိုင်ပါမည်။
          </p>

          <button
            style={styles.logout}
            onClick={handleLogout}
          >
            Logout
          </button>
        </section>
      </main>
    );
  }

  // Approved seller dashboard
  if (role === 'seller') {
    return (
      <main style={styles.container}>
        <section style={styles.dashboard}>
          <h1>VENDORA</h1>
          <h2>🏪 Seller Dashboard</h2>

          <p>{storeName || user.email}</p>

          <h3>📦 ပစ္စည်းအသစ်တင်ရန်</h3>

          <form onSubmit={saveProduct}>
            <input
              style={styles.input}
              placeholder="ပစ္စည်းအမည်"
              value={productName}
              onChange={e => setProductName(e.target.value)}
              required
            />

            <input
              style={styles.input}
              type="number"
              min="0.01"
              step="any"
              placeholder="ဈေးနှုန်း (MMK)"
              value={productPrice}
              onChange={e => setProductPrice(e.target.value)}
              required
            />

            <input
              style={styles.input}
              type="number"
              min="0"
              step="1"
              placeholder="Stock အရေအတွက်"
              value={productStock}
              onChange={e => setProductStock(e.target.value)}
              required
            />

            <select
              style={styles.input}
              value={productCategory}
              onChange={e => setProductCategory(e.target.value)}
            >
              <option>အထွေထွေ</option>
              <option>အဝတ်အထည်</option>
              <option>အလှကုန်</option>
              <option>အစားအသောက်</option>
              <option>လျှပ်စစ်ပစ္စည်း</option>
              <option>ကွန်ပျူတာပစ္စည်း</option>
              <option>အခြား</option>
            </select>

            <input
              style={styles.input}
              type="url"
              placeholder="ဓာတ်ပုံ URL (မဖြစ်မနေမလို)"
              value={productImage}
              onChange={e => setProductImage(e.target.value)}
            />

            <button
              style={styles.button}
              type="submit"
            >
              {editingProduct
                ? 'ပစ္စည်းပြင်ဆင်သိမ်းရန်'
                : 'ပစ္စည်းတင်ရန်'}
            </button>

            {editingProduct && (
              <button
                type="button"
                style={styles.logout}
                onClick={clearProductForm}
              >
                မပြင်တော့ပါ
              </button>
            )}
          </form>

          <h3>
            📦 ကျွန်ုပ်၏ ပစ္စည်းများ ({products.length})
          </h3>

          <button
            style={styles.button}
            onClick={loadProducts}
          >
            Refresh Products
          </button>

          {products.length === 0 && (
            <p>ပစ္စည်းမရှိသေးပါ။</p>
          )}

          {products.map(item => (
            <div
              key={item.id}
              style={styles.customer}
            >
              {item.imageUrl && (
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  style={styles.productImage}
                />
              )}

              <strong>{item.name}</strong>

              <p>
                ဈေးနှုန်း:{' '}
                {Number(item.price).toLocaleString()} MMK
              </p>

              <p>Stock: {item.stock}</p>
              <p>အမျိုးအစား: {item.category}</p>

              <div style={styles.actions}>
                <button
                  style={styles.approve}
                  onClick={() => startEditProduct(item)}
                >
                  ပြင်ဆင်ရန်
                </button>

                <button
                  style={styles.reject}
                  onClick={() => deleteProduct(item.id)}
                >
                  ဖျက်ရန်
                </button>
              </div>
            </div>
          ))}

          {error && (
            <p style={styles.error}>{error}</p>
          )}

          <button
            style={styles.logout}
            onClick={handleLogout}
          >
            Logout
          </button>
        </section>
      </main>
    );
  }

  // Rejected seller
  if (role === 'seller_rejected') {
    return (
      <main style={styles.container}>
        <section style={styles.card}>
          <h1>VENDORA</h1>
          <h2>Seller Application</h2>

          <p style={styles.error}>
            Seller လျှောက်ထားမှုကို အတည်မပြုနိုင်သေးပါ။
          </p>

          <button
            style={styles.logout}
            onClick={handleLogout}
          >
            Logout
          </button>
        </section>
      </main>
    );
  }

  // Customer dashboard
  if (role === 'customer') {
    return (
      <main style={styles.container}>
        <section style={styles.card}>
          <h1>VENDORA</h1>
          <h2>Customer Account</h2>
          <p>{user.email}</p>

          <button
            style={styles.logout}
            onClick={handleLogout}
          >
            Logout
          </button>
        </section>
      </main>
    );
  }

  // Unknown role protection
  if (role !== 'super_admin') {
    return (
      <div style={styles.center}>
        <h2>Account Role မမှန်ပါ။</h2>

        <button
          style={styles.button}
          onClick={handleLogout}
        >
          Logout
        </button>
      </div>
    );
  }

  // Super Admin data
  const customers = users.filter(
    item => item.role === 'customer'
  );

  const sellers = users.filter(item =>
    [
      'seller_pending',
      'seller',
      'seller_rejected'
    ].includes(item.role)
  );

  const pending = users.filter(
    item => item.role === 'seller_pending'
  );

  const filtered = customers.filter(item =>
    (item.name || '')
      .toLowerCase()
      .includes(search.toLowerCase()) ||
    (item.email || '')
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  // Super Admin dashboard
  return (
    <main style={styles.container}>
      <section style={styles.dashboard}>
        <h1>VENDORA</h1>
        <h2>Super Admin Dashboard</h2>
        <p>{user.email}</p>

        {activePage === 'dashboard' ? (
          <div style={styles.grid}>
            <button
              style={styles.box}
              onClick={() => setActivePage('customers')}
            >
              👥
              <h3>Customers</h3>
              <p>{customers.length}</p>
            </button>

            <button
              style={styles.box}
              onClick={() => setActivePage('sellers')}
            >
              🏪
              <h3>Sellers</h3>
              <p>{sellers.length}</p>
            </button>

            <div style={styles.box}>
              📦
              <h3>Products</h3>
            </div>

            <div style={styles.box}>
              🛒
              <h3>Orders</h3>
            </div>

            <div style={styles.box}>
              📊
              <h3>Reports</h3>
            </div>

            <div style={styles.box}>
              ⚙️
              <h3>Settings</h3>
            </div>
          </div>
        ) : activePage === 'customers' ? (
          <>
            <h2>👥 Customers Management</h2>
            <p>Total Customers: {customers.length}</p>

            <input
              style={styles.input}
              placeholder="အမည် သို့မဟုတ် Email ရှာရန်"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

            {filtered.map(item => (
              <div
                key={item.id}
                style={styles.customer}
              >
                <strong>{item.name || 'အမည်မရှိ'}</strong>
                <p>{item.email}</p>
                <small>Role: {item.role}</small>
              </div>
            ))}

            <button
              style={styles.button}
              onClick={loadUsers}
            >
              Refresh
            </button>

            <button
              style={styles.button}
              onClick={() => setActivePage('dashboard')}
            >
              ← Back
            </button>
          </>
        ) : (
          <>
            <h2>🏪 Sellers Management</h2>
            <p>Total Sellers: {sellers.length}</p>
            <p>Pending Approval: {pending.length}</p>

            {sellers.length === 0 && (
              <p>Seller မရှိသေးပါ။</p>
            )}

            {sellers.map(item => (
              <div
                key={item.id}
                style={styles.customer}
              >
                <strong>
                  {item.storeName || item.name || 'ဆိုင်အမည်မရှိ'}
                </strong>

                <p>{item.name}</p>
                <p>{item.email}</p>
                <p>Phone: {item.phone || 'မရှိပါ'}</p>
                <p>Status: {item.role}</p>

                {item.role === 'seller_pending' && (
                  <div style={styles.actions}>
                    <button
                      style={styles.approve}
                      onClick={() =>
                        changeSellerStatus(item.id, 'seller')
                      }
                    >
                      Approve
                    </button>

                    <button
                      style={styles.reject}
                      onClick={() =>
                        changeSellerStatus(
                          item.id,
                          'seller_rejected'
                        )
                      }
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}

            <button
              style={styles.button}
              onClick={loadUsers}
            >
              Refresh Sellers
            </button>

            <button
              style={styles.button}
              onClick={() => setActivePage('dashboard')}
            >
              ← Back to Dashboard
            </button>
          </>
        )}

        {error && (
          <p style={styles.error}>{error}</p>
        )}

        <button
          style={styles.logout}
          onClick={handleLogout}
        >
          Logout
        </button>
      </section>
    </main>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    background: '#f1f5f9',
    padding: 16,
    fontFamily: 'Arial, sans-serif'
  },

  center: {
    minHeight: '100vh',
    display: 'grid',
    placeContent: 'center',
    textAlign: 'center',
    padding: 20
  },

  card: {
    background: 'white',
    width: '100%',
    maxWidth: 430,
    margin: '25px auto',
    padding: 28,
    borderRadius: 16,
    textAlign: 'center',
    boxSizing: 'border-box'
  },

  dashboard: {
    background: 'white',
    maxWidth: 700,
    margin: '20px auto',
    padding: 24,
    borderRadius: 16,
    textAlign: 'center',
    boxSizing: 'border-box'
  },

  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: 12,
    margin: '25px 0'
  },

  box: {
    background: '#eff6ff',
    border: 0,
    padding: 20,
    borderRadius: 12,
    fontSize: 22,
    cursor: 'pointer'
  },

  input: {
    width: '100%',
    padding: 14,
    margin: '8px 0',
    border: '1px solid #ddd',
    borderRadius: 8,
    boxSizing: 'border-box',
    fontSize: 16
  },

  button: {
    width: '100%',
    padding: 14,
    margin: '10px 0',
    background: '#2563eb',
    color: 'white',
    border: 0,
    borderRadius: 8,
    fontSize: 16
  },

  switch: {
    marginTop: 18,
    border: 0,
    background: 'transparent',
    color: '#2563eb',
    fontSize: 15
  },

  customer: {
    background: '#f1f5f9',
    padding: 16,
    margin: '12px 0',
    borderRadius: 10,
    textAlign: 'left',
    overflowWrap: 'anywhere'
  },

  productImage: {
    width: '100%',
    maxWidth: 180,
    height: 140,
    objectFit: 'cover',
    borderRadius: 8,
    display: 'block',
    marginBottom: 12
  },

  actions: {
    display: 'flex',
    gap: 10,
    marginTop: 12
  },

  approve: {
    flex: 1,
    padding: 12,
    background: '#16a34a',
    color: 'white',
    border: 0,
    borderRadius: 8
  },

  reject: {
    flex: 1,
    padding: 12,
    background: '#dc2626',
    color: 'white',
    border: 0,
    borderRadius: 8
  },

  logout: {
    width: '100%',
    padding: 14,
    marginTop: 20,
    background: '#dc2626',
    color: 'white',
    border: 0,
    borderRadius: 8
  },

  error: {
    color: 'red',
    overflowWrap: 'anywhere'
  }
};

ReactDOM.createRoot(
  document.getElementById('root')
).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
