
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
  collection,
  serverTimestamp
} from 'firebase/firestore';

import { auth, db } from './firebase';

function App() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('login');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [activePage, setActivePage] = useState('dashboard');
  const [error, setError] = useState('');

  const requestRef = useRef(0);

  useEffect(() => {
    return onAuthStateChanged(auth, async currentUser => {
      const requestId = ++requestRef.current;

      setUser(currentUser);
      setRole(null);

      if (!currentUser) {
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const result = await getDoc(
          doc(db, 'users', currentUser.uid)
        );

        if (requestId !== requestRef.current) return;

        const currentRole = result.exists()
          ? result.data().role
          : 'unknown';

        setRole(currentRole);

        if (currentRole === 'super_admin') {
          await loadCustomers();
        }
      } catch (err) {
        if (requestId === requestRef.current) {
          setError('Account ဖတ်မရပါ။ ' + err.message);
          setRole('error');
        }
      }

      if (requestId === requestRef.current) {
        setLoading(false);
      }
    });
  }, []);

  async function loadCustomers() {
    try {
      setError('');

      const snapshot = await getDocs(
        collection(db, 'users')
      );

      const list = snapshot.docs
        .map(item => ({
          id: item.id,
          ...item.data()
        }))
        .filter(item => item.role === 'customer');

      setCustomers(list);
    } catch (err) {
      setError('Customer စာရင်းဖတ်မရပါ။ ' + err.message);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (mode === 'register') {
        const result = await createUserWithEmailAndPassword(
          auth,
          email,
          password
        );

        await setDoc(
          doc(db, 'users', result.user.uid),
          {
            name,
            email,
            role: 'customer',
            createdAt: serverTimestamp()
          }
        );

        ++requestRef.current;
        setUser(result.user);
        setRole('customer');
        setError('');
      } else {
        await signInWithEmailAndPassword(
          auth,
          email,
          password
        );
      }
    } catch (err) {
      const messages = {
        'auth/email-already-in-use': 'ဒီ Email ကို အသုံးပြုပြီးသားပါ။',
        'auth/invalid-email': 'Email မှားနေပါတယ်။',
        'auth/weak-password': 'Password အနည်းဆုံး ၆ လုံး ထည့်ပါ။',
        'auth/invalid-credential': 'Email သို့မဟုတ် Password မှားနေပါတယ်။',
        'permission-denied': 'Firebase ခွင့်ပြုချက် ပြဿနာရှိနေပါတယ်။'
      };

      setError(messages[err.code] || err.message);
    }

    setLoading(false);
  }

  async function handleLogout() {
    await signOut(auth);
    setActivePage('dashboard');
    setMode('login');
    setError('');
  }

  if (loading) {
    return (
      <div style={styles.center}>
        <h2>VENDORA</h2>
        <p>Loading...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <main style={styles.container}>
        <section style={styles.card}>
          <h1>VENDORA</h1>
          <p>Myanmar Online Marketplace</p>

          <h2>
            {mode === 'login' ? 'Login ဝင်ရန်' : 'အကောင့်ဖွင့်ရန်'}
          </h2>

          <form onSubmit={handleSubmit}>
            {mode === 'register' && (
              <input
                style={styles.input}
                placeholder="အမည်"
                value={name}
                onChange={e => setName(e.target.value)}
                required
              />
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
              placeholder="Password"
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

  if (role !== 'super_admin') {
    return (
      <main style={styles.container}>
        <section style={styles.card}>
          <h1>VENDORA</h1>
          <h2>Customer Account</h2>
          <p>{user.email}</p>
          <p>Welcome to VENDORA!</p>
          <button style={styles.logout} onClick={handleLogout}>
            Logout
          </button>
        </section>
      </main>
    );
  }

  const filteredCustomers = customers.filter(customer =>
    (customer.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (customer.email || '').toLowerCase().includes(search.toLowerCase())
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
              👥
              <h3>Customers</h3>
              <p>{customers.length} Customers</p>
            </button>

            <div style={styles.box}>🏪<h3>Sellers</h3></div>
            <div style={styles.box}>📦<h3>Products</h3></div>
            <div style={styles.box}>🛒<h3>Orders</h3></div>
            <div style={styles.box}>📊<h3>Reports</h3></div>
            <div style={styles.box}>⚙️<h3>Settings</h3></div>
          </div>
        ) : (
          <>
            <h2>👥 Customers Management</h2>
            <p>Total Customers: {customers.length}</p>

            <input
              style={styles.input}
              placeholder="အမည် သို့မဟုတ် Email ရှာရန်"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

            <button
              style={styles.button}
              onClick={loadCustomers}
            >
              Refresh Customer List
            </button>

            {error && <p style={styles.error}>{error}</p>}

            {filteredCustomers.length === 0 ? (
              <p>Customer မရှိသေးပါ။</p>
            ) : (
              filteredCustomers.map(customer => (
                <div key={customer.id} style={styles.customer}>
                  <strong>{customer.name || 'အမည်မရှိ'}</strong>
                  <p>{customer.email || 'Email မရှိ'}</p>
                  <small>Role: {customer.role}</small>
                </div>
              ))
            )}

            <button
              style={styles.button}
              onClick={() => setActivePage('dashboard')}
            >
              ← Back to Dashboard
            </button>
          </>
        )}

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
    maxWidth: 400,
    margin: '30px auto',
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
  customer: {
    background: '#f1f5f9',
    padding: 16,
    margin: '12px 0',
    borderRadius: 10,
    textAlign: 'left',
    overflowWrap: 'anywhere'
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
