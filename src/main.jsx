import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import {
  onAuthStateChanged,
  signOut
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocs,
  collection
} from 'firebase/firestore';
import { auth, db } from './firebase';

function App() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [activePage, setActivePage] = useState('dashboard');
  const [error, setError] = useState('');

  async function loadCustomers() {
    setError('');
    try {
      const snapshot = await getDocs(collection(db, 'users'));

      const customerList = snapshot.docs
        .map(item => ({
          id: item.id,
          ...item.data()
        }))
        .filter(item => item.role === 'customer');

      setCustomers(customerList);
    } catch (err) {
      setError('Customer စာရင်းဖတ်မရပါ။ ' + err.message);
    }
  }

  useEffect(() => {
    return onAuthStateChanged(auth, async currentUser => {
      setUser(currentUser);
      setRole(null);

      if (currentUser) {
        try {
          const result = await getDoc(
            doc(db, 'users', currentUser.uid)
          );

          const currentRole = result.exists()
            ? result.data().role
            : 'unknown';

          setRole(currentRole);

          if (currentRole === 'super_admin') {
            await loadCustomers();
          }
        } catch (err) {
          setError('Account information ဖတ်မရပါ။');
        }
      }

      setLoading(false);
    });
  }, []);

  async function handleLogout() {
    await signOut(auth);
  }

  if (loading) {
    return <div style={styles.center}>Loading VENDORA...</div>;
  }

  if (!user) {
    return <div style={styles.center}>
      Login ဝင်ရန် လိုအပ်ပါသည်။
    </div>;
  }

  if (role !== 'super_admin') {
    return (
      <div style={styles.center}>
        <h2>Access Denied</h2>
        <p>Admin ခွင့်ပြုချက် မရှိပါ။</p>
        <button onClick={handleLogout}>Logout</button>
      </div>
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
        <p>Super Admin Dashboard</p>
        <p>{user.email}</p>

        {activePage === 'dashboard' ? (
          <>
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
          </>
        ) : (
          <>
            <h2>👥 Customers Management</h2>
            <p>Total Customers: {customers.length}</p>

            <input
              style={styles.input}
              placeholder="Customer အမည် သို့မဟုတ် Email ရှာရန်"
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
    textAlign: 'center'
  },
  dashboard: {
    background: 'white',
    maxWidth: 700,
    margin: '20px auto',
    padding: 24,
    borderRadius: 16,
    textAlign: 'center'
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
    margin: '12px 0',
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
