import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from 'firebase/auth';
import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp
} from 'firebase/firestore';
import { auth, db } from './firebase';

function App() {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    return onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);

      if (currentUser) {
        try {
          const userDoc = await getDoc(
            doc(db, 'users', currentUser.uid)
          );

          setRole(
            userDoc.exists() ? userDoc.data().role : 'unknown'
          );
        } catch (error) {
          setRole('error');
          setMessage('Account information ဖတ်မရပါ။');
        }
      } else {
        setRole(null);
      }

      setLoading(false);
    });
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      if (mode === 'register') {
        const result = await createUserWithEmailAndPassword(
          auth, email, password
        );

        await setDoc(doc(db, 'users', result.user.uid), {
          name,
          email,
          role: 'customer',
          createdAt: serverTimestamp()
        });

        setMessage('Register အောင်မြင်ပါသည်။');
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await signOut(auth);
    setMessage('');
  }

  if (loading) {
    return <div style={styles.center}>Loading VENDORA...</div>;
  }

  if (user && role === 'super_admin') {
    return (
      <main style={styles.container}>
        <section style={styles.dashboard}>
          <h1>VENDORA</h1>
          <h2>Super Admin Dashboard</h2>
          <p>Welcome, Super Admin!</p>
          <p>{user.email}</p>

          <div style={styles.grid}>
            <div style={styles.box}>👥<h3>Customers</h3></div>
            <div style={styles.box}>🏪<h3>Sellers</h3></div>
            <div style={styles.box}>📦<h3>Products</h3></div>
            <div style={styles.box}>🛒<h3>Orders</h3></div>
            <div style={styles.box}>📊<h3>Reports</h3></div>
            <div style={styles.box}>⚙️<h3>Settings</h3></div>
          </div>

          <button style={styles.button} onClick={handleLogout}>
            Logout
          </button>
        </section>
      </main>
    );
  }

  if (user) {
    return (
      <main style={styles.container}>
        <section style={styles.card}>
          <h1>VENDORA</h1>
          <h2>Customer Account</h2>
          <p>{user.email}</p>
          <p>
            {role === 'error'
              ? 'Account information ဖတ်မရပါ။'
              : 'Welcome to VENDORA!'}
          </p>
          <button style={styles.button} onClick={handleLogout}>
            Logout
          </button>
        </section>
      </main>
    );
  }

  return (
    <main style={styles.container}>
      <section style={styles.card}>
        <h1>VENDORA</h1>
        <p>Myanmar Online Marketplace</p>
        <h2>{mode === 'login' ? 'Login' : 'Register'}</h2>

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

          <button style={styles.button} disabled={loading}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Login' : 'Register'}
          </button>
        </form>

        <p>{message}</p>

        <button
          style={styles.switch}
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setMessage('');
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

const styles = {
  container: {
    minHeight: '100vh',
    background: '#f1f5f9',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    fontFamily: 'Arial, sans-serif'
  },
  center: {
    minHeight: '100vh',
    display: 'grid',
    placeItems: 'center',
    fontSize: 20
  },
  card: {
    background: 'white',
    width: '100%',
    maxWidth: 400,
    padding: 28,
    borderRadius: 16,
    textAlign: 'center',
    boxSizing: 'border-box'
  },
  dashboard: {
    background: 'white',
    width: '100%',
    maxWidth: 700,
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
    padding: 20,
    borderRadius: 12,
    fontSize: 22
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
    marginTop: 12,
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
    color: '#2563eb'
  }
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
