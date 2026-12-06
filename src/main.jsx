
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
  collection,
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
  const [activePage, setActivePage] = useState('dashboard');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const registering = useRef(false);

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

        setRole(
          result.exists() ? result.data().role : 'unknown'
        );
      } catch (err) {
        setRole('error');
        setError(err.message);
      }

      setLoading(false);
    });
  }, []);

  async function loadUsers() {
    try {
      setError('');

      const snapshot = await getDocs(collection(db, 'users'));

      setUsers(
        snapshot.docs.map(item => ({
          id: item.id,
          ...item.data()
        }))
      );
    } catch (err) {
      setError('စာရင်းဖတ်မရပါ။ ' + err.message);
    }
  }

  async function changeSellerStatus(sellerId, newRole) {
    try {
      setError('');

      await updateDoc(doc(db, 'users', sellerId), {
        role: newRole,
        approvedAt: serverTimestamp()
      });

      await loadUsers();
    } catch (err) {
      setError('အခြေအနေပြောင်းမရပါ။ ' + err.message);
    }
  }

  useEffect(() => {
    if (role === 'super_admin') {
      loadUsers();
    }
  }, [role]);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (mode === 'register') {
        registering.current = true;

        const result = await createUserWithEmailAndPassword(
          auth, email, password
        );

        const newRole = accountType === 'seller'
          ? 'seller_pending'
          : 'customer';

        await setDoc(doc(db, 'users', result.user.uid), {
          name,
          email,
          phone: accountType === 'seller' ? phone : '',
          storeName: accountType === 'seller' ? storeName : '',
          role: newRole,
          createdAt: serverTimestamp()
        });

        setUser(result.user);
        setRole(newRole);
        registering.current = false;
      } else {
        await signInWithEmailAndPassword(
          auth, email, password
        );
      }
    } catch (err) {
      registering.current = false;

      const messages = {
        'auth/email-already-in-use': 'ဒီ Email ကို အသုံးပြုပြီးသားပါ။',
        'auth/invalid-email': 'Email မှားနေပါတယ်။',
        'auth/weak-password': 'Password အနည်းဆုံး ၆ လုံး ထည့်ပါ။',
        'auth/invalid-credential': 'Email သို့မဟုတ် Password မှားနေပါတယ်။',
        'permission-denied': 'Firebase Rules ကို စစ်ဆေးပါ။'
      };

      setError(messages[err.code] || err.message);
    }

    setLoading(false);
  }

  async function handleLogout() {
    await signOut(auth);
    setRole(null);
    setActivePage('dashboard');
  }

  if (loading) {
    return <div style={styles.center}>VENDORA Loading...</div>;
  }

  if (!user) {
    return (
      <main style={styles.container}>
        <section style={styles.card}>
          <h1>VENDORA</h1>
          <p>Myanmar Online Marketplace</p>

          <h2>
            {mode === 'login' ? 'Login ဝင်ရန်' : 'Register လုပ်ရန်'}
          </h2>

          <form onSubmit={handleSubmit}>
            {mode === 'register' && (
              <>
                <select
                  style={styles.input}
                  value={accountType}
                  onChange={e => setAccountType(e.target.value)}
                >
                  <option value="customer">Customer Account</option>
                  <option value="seller">Seller Account</option>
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

            <button style={styles.button} disabled={loading}>
              {loading ? 'ခဏစောင့်ပါ...' :
                mode === 'login' ? 'Login' : 'Register'}
            </button>
          </form>

          {error && <p style={styles.error}>{error}</p>}

          <button
            style={styles.switch}
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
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

  if (role === 'error' || role === 'unknown') {
    return (
      <div style={styles.center}>
        <h2>Account ပြဿနာရှိနေပါတယ်</h2>
        <p>{error || 'Account Role မတွေ့ပါ။'}</p>
        <button style={styles.button} onClick={handleLogout}>
          Logout
        </button>
      </div>
    );
  }

  if (role === 'seller_pending') {
    return (
      <main style={styles.container}>
        <section style={styles.card}>
          <h1>VENDORA</h1>
          <h2>Seller Registration</h2>
          <h3 style={{ color: '#d97706' }}>
            ⏳ အတည်ပြုချက် စောင့်ဆိုင်းနေပါသည်
          </h3>
          <p>ဆိုင်အမည်: {storeName || 'Register လုပ်ထားသော ဆိုင်'}</p>
          <p>{user.email}</p>
          <p>Admin မှ အတည်ပြုပြီးမှ ပစ္စည်းရောင်းချနိုင်ပါမည်။</p>
          <button style={styles.logout} onClick={handleLogout}>
            Logout
          </button>
        </section>
      </main>
    );
  }

  if (role === 'seller') {
    return (
      <main style={styles.container}>
        <section style={styles.card}>
          <h1>VENDORA</h1>
          <h2>Seller Dashboard</h2>
          <p>အတည်ပြုပြီးသော Seller ဖြစ်ပါသည်။</p>
          <p>{user.email}</p>
          <button style={styles.logout} onClick={handleLogout}>
            Logout
          </button>
        </section>
      </main>
    );
  }

  if (role === 'seller_rejected') {
    return (
      <main style={styles.container}>
        <section style={styles.card}>
          <h1>VENDORA</h1>
          <h2>Seller Application</h2>
          <p style={styles.error}>Seller လျှောက်ထားမှုကို အတည်မပြုနိုင်သေးပါ။</p>
          <button style={styles.logout} onClick={handleLogout}>
            Logout
          </button>
        </section>
      </main>
    );
  }

  if (role !== 'super_admin') {
    return (
      <main style={styles.container}>
        <section style={styles.card}>
          <h1>VENDORA</h1>
          <h2>Customer Account</h2>
          <p>{user.email}</p>
          <button style={styles.logout} onClick={handleLogout}>
            Logout
          </button>
        </section>
      </main>
    );
  }

  const customers = users.filter(item => item.role === 'customer');
  const sellers = users.filter(item =>
    ['seller_pending', 'seller', 'seller_rejected'].includes(item.role)
  );
  const pending = users.filter(item => item.role === 'seller_pending');

  const filtered = customers.filter(item =>
    (item.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (item.email || '').toLowerCase().includes(search.toLowerCase())
  );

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
              👥<h3>Customers</h3>
              <p>{customers.length}</p>
            </button>

            <button
              style={styles.box}
              onClick={() => setActivePage('sellers')}
            >
              🏪<h3>Sellers</h3>
              <p>{sellers.length}</p>
            </button>

            <div style={styles.box}>📦<h3>Products</h3></div>
            <div style={styles.box}>🛒<h3>Orders</h3></div>
            <div style={styles.box}>📊<h3>Reports</h3></div>
            <div style={styles.box}>⚙️<h3>Settings</h3></div>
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
              <div key={item.id} style={styles.customer}>
                <strong>{item.name || 'အမည်မရှိ'}</strong>
                <p>{item.email}</p>
                <small>Role: {item.role}</small>
              </div>
            ))}

            <button style={styles.button} onClick={loadUsers}>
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

            {sellers.length === 0 && <p>Seller မရှိသေးပါ။</p>}

            {sellers.map(item => (
              <div key={item.id} style={styles.customer}>
                <strong>{item.storeName || item.name || 'ဆိုင်အမည်မရှိ'}</strong>
                <p>{item.name}</p>
                <p>{item.email}</p>
                <p>Phone: {item.phone || 'မရှိပါ'}</p>
                <p>Status: {item.role}</p>

                {item.role === 'seller_pending' && (
                  <div style={styles.actions}>
                    <button
                      style={styles.approve}
                      onClick={() => changeSellerStatus(item.id, 'seller')}
                    >
                      Approve
                    </button>
                    <button
                      style={styles.reject}
                      onClick={() => changeSellerStatus(item.id, 'seller_rejected')}
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}

            <button style={styles.button} onClick={loadUsers}>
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

        {error && <p style={styles.error}>{error}</p>}

        <button style={styles.logout} onClick={handleLogout}>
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

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
