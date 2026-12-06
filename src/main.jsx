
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
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(auth, setUser);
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

        setMessage('အကောင့်ဖွင့်ခြင်း အောင်မြင်ပါသည်။');
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        setMessage('Login အောင်မြင်ပါသည်။');
      }
    } catch (error) {
      const errors = {
        'auth/email-already-in-use': 'ဒီ Email ကို အသုံးပြုပြီးသားပါ။',
        'auth/invalid-email': 'Email မှားယွင်းနေပါတယ်။',
        'auth/weak-password': 'Password အနည်းဆုံး ၆ လုံး ထည့်ပါ။',
        'auth/invalid-credential': 'Email သို့မဟုတ် Password မှားနေပါတယ်။',
        'permission-denied': 'Database ခွင့်ပြုချက် စစ်ဆေးရန် လိုအပ်ပါသည်။'
      };

      setMessage(errors[error.code] || error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await signOut(auth);
    setMessage('Logout လုပ်ပြီးပါပြီ။');
  }

  if (user) {
    return (
      <main style={styles.container}>
        <section style={styles.card}>
          <h1>VENDORA</h1>
          <h2>မင်္ဂလာပါ 👋</h2>
          <p>{user.email}</p>
          <p>Customer Account</p>
          <button style={styles.button} onClick={handleLogout}>
            Logout
          </button>
          <p>{message}</p>
        </section>
      </main>
    );
  }

  return (
    <main style={styles.container}>
      <section style={styles.card}>
        <h1>VENDORA</h1>
        <p>Myanmar Online Marketplace</p>
        <h2>{mode === 'login' ? 'Login ဝင်ရန်' : 'အကောင့်ဖွင့်ရန်'}</h2>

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
  card: {
    background: 'white',
    width: '100%',
    maxWidth: 400,
    padding: 28,
    borderRadius: 16,
    textAlign: 'center',
    boxSizing: 'border-box',
    boxShadow: '0 5px 25px #0001'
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
    fontSize: 16,
    cursor: 'pointer'
  },
  switch: {
    marginTop: 18,
    border: 0,
    background: 'transparent',
    color: '#2563eb',
    cursor: 'pointer'
  }
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
