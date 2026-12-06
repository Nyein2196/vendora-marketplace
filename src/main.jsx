import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom/client';
import {
  onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signOut
} from 'firebase/auth';
import {
  doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
  collection, query, where, serverTimestamp, runTransaction
} from 'firebase/firestore';
import { auth, db } from './firebase';

const money = n => `${Number(n || 0).toLocaleString('en-US')} MMK`;

const orderLabels = {
  pending: 'Seller လက်ခံရန်စောင့်နေသည်',
  accepted: 'Seller လက်ခံပြီး',
  rejected: 'Seller ပယ်ချပြီး',
  shipped: 'Seller မှ ပို့ဆောင်ရန် အသင့်ဖြစ်',
  delivered: 'Seller ဘက်မှ ပြီးဆုံး',
};
const deliveryLabels = {
  unassigned: 'ပို့ဆောင်သူ မသတ်မှတ်ရသေး',
  assigned: 'ပို့ဆောင်သူ သတ်မှတ်ပြီး',
  picked_up: 'ဆိုင်မှ ပစ္စည်းယူပြီး',
  delivering: 'ဝယ်သူထံ ပို့ဆောင်နေသည်',
  delivered: 'ဝယ်သူထံ ပို့ဆောင်ပြီး',
  failed: 'ပို့ဆောင်မှု မအောင်မြင်',
};

function App() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState('login');
  const [accountType, setAccountType] = useState('customer');

  const [name, setName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [users, setUsers] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState([]);

  const [productName, setProductName] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [productStock, setProductStock] = useState('');
  const [productCategory, setProductCategory] = useState('အထွေထွေ');
  const [productImage, setProductImage] = useState('');
  const [editingProduct, setEditingProduct] = useState(null);

  const [page, setPage] = useState('dashboard');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('အားလုံး');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [deliveryName, setDeliveryName] = useState('');
  const [deliveryPhone, setDeliveryPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');

  const registering = useRef(false);

  useEffect(() => onAuthStateChanged(auth, async current => {
    setUser(current);
    setRole(null);
    if (!current) { setLoading(false); return; }
    if (registering.current) return;
    setLoading(true);
    try {
      const snap = await getDoc(doc(db, 'users', current.uid));
      if (snap.exists()) {
        const data = snap.data();
        setRole(data.role);
        setName(data.name || '');
        setStoreName(data.storeName || '');
        setPhone(data.phone || '');
        setDeliveryName(data.name || '');
        setDeliveryPhone(data.phone || '');
      } else setRole('unknown');
    } catch (e) {
      setRole('error');
      setError(e.message);
    }
    setLoading(false);
  }), []);

  async function loadUsers() {
    try {
      const snap = await getDocs(collection(db, 'users'));
      setUsers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) { setError('User စာရင်းဖတ်မရပါ။ ' + e.message); }
  }

  async function loadProducts(sellerOnly = false) {
    try {
      const ref = collection(db, 'products');
      const snap = sellerOnly && user
        ? await getDocs(query(ref, where('sellerId', '==', user.uid)))
        : await getDocs(ref);
      setProducts(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) { setError('ပစ္စည်းစာရင်းဖတ်မရပါ။ ' + e.message); }
  }

  async function loadOrders(type) {
    try {
      const ref = collection(db, 'orders');
      let q;
      if (type === 'seller') q = query(ref, where('sellerId', '==', user.uid));
      else if (type === 'customer') q = query(ref, where('customerId', '==', user.uid));
      else if (type === 'delivery') q = query(ref, where('assignedDeliveryId', '==', user.uid));
      const snap = await getDocs(q || ref);
      setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) { setError('Order များဖတ်မရပါ။ ' + e.message); }
  }

  useEffect(() => {
    if (!user || !role) return;
    if (role === 'super_admin') { loadUsers(); loadOrders('admin'); }
    if (role === 'seller') { loadProducts(true); loadOrders('seller'); }
    if (role === 'customer') { loadProducts(false); loadOrders('customer'); }
    if (role === 'delivery_staff' || role === 'delivery_partner') loadOrders('delivery');
  }, [role, user]);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      if (mode === 'register') {
        registering.current = true;
        const result = await createUserWithEmailAndPassword(auth, email, password);
        const roles = {
          customer: 'customer',
          seller: 'seller_pending',
          delivery_staff: 'delivery_pending',
          delivery_partner: 'partner_pending'
        };
        const newRole = roles[accountType] || 'customer';
        await setDoc(doc(db, 'users', result.user.uid), {
          name, email, phone,
          storeName: accountType === 'seller' ? storeName : '',
          role: newRole,
          createdAt: serverTimestamp()
        });
        setUser(result.user);
        setRole(newRole);
        registering.current = false;
      } else await signInWithEmailAndPassword(auth, email, password);
    } catch (e) {
      registering.current = false;
      const messages = {
        'auth/email-already-in-use': 'ဒီ Email ကို အသုံးပြုပြီးသားပါ။',
        'auth/invalid-email': 'Email မှားနေပါတယ်။',
        'auth/weak-password': 'Password အနည်းဆုံး ၆ လုံး ထည့်ပါ။',
        'auth/invalid-credential': 'Email သို့မဟုတ် Password မှားနေပါတယ်။',
        'permission-denied': 'Firebase Rules ကို စစ်ဆေးပါ။'
      };
      setError(messages[e.code] || e.message);
    }
    setLoading(false);
  }

  async function logout() {
    await signOut(auth);
    setRole(null); setProducts([]); setOrders([]); setUsers([]); setCart([]);
    setPage('dashboard');
  }

  function clearProductForm() {
    setProductName(''); setProductPrice(''); setProductStock('');
    setProductCategory('အထွေထွေ'); setProductImage(''); setEditingProduct(null);
  }

  async function saveProduct(e) {
    e.preventDefault();
    const price = Number(productPrice), stock = Number(productStock);
    if (!productName.trim()) return setError('ပစ္စည်းအမည်ထည့်ပါ။');
    if (!Number.isFinite(price) || price <= 0) return setError('ဈေးနှုန်းမှန်ကန်စွာထည့်ပါ။');
    if (!Number.isInteger(stock) || stock < 0) return setError('Stock အရေအတွက်မှန်ကန်စွာထည့်ပါ။');
    setBusy(true);
    try {
      const data = {
        name: productName.trim(), price, stock, category: productCategory,
        imageUrl: productImage.trim(), sellerId: user.uid,
        sellerName: storeName || name, updatedAt: serverTimestamp()
      };
      if (editingProduct) {
        const old = products.find(p => p.id === editingProduct);
        if (!old || old.sellerId !== user.uid) throw new Error('ပြင်ဆင်ခွင့်မရှိပါ။');
        await updateDoc(doc(db, 'products', editingProduct), data);
      } else {
        await setDoc(doc(collection(db, 'products')), { ...data, createdAt: serverTimestamp() });
      }
      clearProductForm(); await loadProducts(true); setSuccess('ပစ္စည်းသိမ်းပြီးပါပြီ။');
    } catch (e) { setError('ပစ္စည်းသိမ်းမရပါ။ ' + e.message); }
    setBusy(false);
  }

  function editProduct(p) {
    setEditingProduct(p.id); setProductName(p.name || '');
    setProductPrice(String(p.price || '')); setProductStock(String(p.stock ?? ''));
    setProductCategory(p.category || 'အထွေထွေ'); setProductImage(p.imageUrl || '');
    window.scrollTo(0, 0);
  }

  async function deleteProduct(id) {
    const p = products.find(x => x.id === id);
    if (!p || p.sellerId !== user.uid) return setError('ဖျက်ခွင့်မရှိပါ။');
    if (!window.confirm('ဒီပစ္စည်းကို ဖျက်မှာ သေချာပါသလား။')) return;
    try { await deleteDoc(doc(db, 'products', id)); await loadProducts(true); }
    catch (e) { setError(e.message); }
  }

  async function changeUserRole(id, newRole) {
    try {
      await updateDoc(doc(db, 'users', id), { role: newRole, approvedAt: serverTimestamp() });
      await loadUsers();
      setSuccess('အကောင့်အခြေအနေ ပြောင်းပြီးပါပြီ။');
    } catch (e) { setError('အတည်ပြုမရပါ။ ' + e.message); }
  }

  function addToCart(p) {
    if (Number(p.stock) < 1) return setError('Stock ကုန်နေပါပြီ။');
    setCart(old => {
      const found = old.find(x => x.id === p.id);
      if (found) {
        if (found.quantity >= Number(p.stock)) { setError('Stock ထက်ပိုမှာယူလို့မရပါ။'); return old; }
        return old.map(x => x.id === p.id ? { ...x, quantity: x.quantity + 1 } : x);
      }
      return [...old, { ...p, quantity: 1 }];
    });
    setSuccess('Cart ထဲထည့်ပြီးပါပြီ။'); setError('');
  }

  function changeQuantity(id, amount) {
    setCart(old => old.map(x => x.id === id
      ? { ...x, quantity: Math.min(Number(x.stock), x.quantity + amount) } : x
    ).filter(x => x.quantity > 0));
  }

  const cartCount = cart.reduce((s, x) => s + x.quantity, 0);
  const cartTotal = cart.reduce((s, x) => s + x.price * x.quantity, 0);

  async function placeOrder(e) {
    e.preventDefault();
    if (!cart.length) return setError('Cart ထဲမှာ ပစ္စည်းမရှိသေးပါ။');
    if (!deliveryName.trim() || !deliveryPhone.trim() || !deliveryAddress.trim())
      return setError('အမည်၊ ဖုန်းနှင့် လိပ်စာဖြည့်ပါ။');
    const groups = {};
    cart.forEach(p => { if (!groups[p.sellerId]) groups[p.sellerId] = []; groups[p.sellerId].push(p); });
    setBusy(true); setError('');
    try {
      for (const sellerId of Object.keys(groups)) {
        const items = groups[sellerId];
        const total = items.reduce((s, p) => s + p.price * p.quantity, 0);
        await setDoc(doc(collection(db, 'orders')), {
          customerId: user.uid, customerName: deliveryName.trim(),
          customerEmail: user.email || '', customerPhone: deliveryPhone.trim(),
          deliveryAddress: deliveryAddress.trim(), sellerId,
          sellerName: items[0].sellerName || '',
          items: items.map(p => ({
            productId: p.id, name: p.name, price: Number(p.price),
            quantity: p.quantity, imageUrl: p.imageUrl || ''
          })),
          total, deliveryFee: 0, totalPayable: total,
          deliveryStatus: 'unassigned', assignedDeliveryId: '',
          assignedDeliveryName: '', assignedDeliveryPhone: '',
          deliveryType: '', paymentMethod: 'COD', status: 'pending',
          createdAt: serverTimestamp()
        });
      }
      setCart([]); setPage('orders'); await loadOrders('customer');
      setSuccess('Order တင်ပြီးပါပြီ။ Seller ထံ တိုက်ရိုက်ပို့ပြီးပါပြီ။ Delivery Fee ကို Admin က သတ်မှတ်ပေးပါမယ်။');
    } catch (e) { setError('Order တင်မရပါ။ ' + e.message); }
    setBusy(false);
  }

  async function updateOrder(order, nextStatus) {
    setBusy(true); setError('');
    try {
      if (nextStatus === 'accepted' && order.status === 'pending') {
        await runTransaction(db, async tx => {
          const orderRef = doc(db, 'orders', order.id);
          const orderSnap = await tx.get(orderRef);
          if (!orderSnap.exists()) throw new Error('Order မတွေ့ပါ။');
          const data = orderSnap.data();
          if (data.sellerId !== user.uid || data.status !== 'pending') throw new Error('ဒီ Order ကို လက်ခံခွင့်မရှိပါ။');
          const refs = data.items.map(item => doc(db, 'products', item.productId));
          const snaps = [];
          for (const ref of refs) snaps.push(await tx.get(ref));
          snaps.forEach((snap, i) => {
            const item = data.items[i];
            if (!snap.exists()) throw new Error(item.name + ' မရှိတော့ပါ။');
            if (snap.data().sellerId !== user.uid) throw new Error('ပစ္စည်းပိုင်ရှင် မကိုက်ညီပါ။');
            if (Number(snap.data().stock) < item.quantity) throw new Error(item.name + ' Stock မလုံလောက်ပါ။');
          });
          snaps.forEach((snap, i) => tx.update(refs[i], {
            stock: Number(snap.data().stock) - Number(data.items[i].quantity),
            updatedAt: serverTimestamp()
          }));
          tx.update(orderRef, { status: 'accepted', updatedAt: serverTimestamp() });
        });
      } else {
        await updateDoc(doc(db, 'orders', order.id), { status: nextStatus, updatedAt: serverTimestamp() });
      }
      if (role === 'seller') { await loadOrders('seller'); await loadProducts(true); }
      else if (role === 'super_admin') await loadOrders('admin');
      else await loadOrders('customer');
      setSuccess('Order အခြေအနေ ပြောင်းပြီးပါပြီ။');
    } catch (e) { setError('Order ပြောင်းမရပါ။ ' + e.message); }
    setBusy(false);
  }

  async function assignDelivery(order, deliveryUserId, feeText) {
    const person = users.find(x => x.id === deliveryUserId);
    const fee = Number(feeText);
    if (!person || !['delivery_staff', 'delivery_partner'].includes(person.role))
      return setError('အတည်ပြုပြီးသော Delivery အကောင့်ကို ရွေးပါ။');
    if (!Number.isFinite(fee) || fee < 0) return setError('Delivery Fee မှန်ကန်စွာထည့်ပါ။');
    if (!['accepted', 'shipped'].includes(order.status))
      return setError('Seller က Order ကို လက်ခံပြီးမှ Delivery သတ်မှတ်နိုင်ပါသည်။');
    setBusy(true); setError('');
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        assignedDeliveryId: person.id,
        assignedDeliveryName: person.name || '',
        assignedDeliveryPhone: person.phone || '',
        deliveryType: person.role === 'delivery_partner' ? 'partner' : 'own_team',
        deliveryFee: fee,
        totalPayable: Number(order.total || 0) + fee,
        deliveryStatus: 'assigned',
        deliveryAssignedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await loadOrders('admin');
      setSuccess('Delivery သတ်မှတ်ပြီးပါပြီ။ Customer ထံ ပို့ဆောင်သူနှင့် ပို့ခ ပြသပါမည်။');
    } catch (e) { setError('Delivery သတ်မှတ်မရပါ။ ' + e.message); }
    setBusy(false);
  }

  async function updateDeliveryStatus(order, nextStatus) {
    setBusy(true); setError('');
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        deliveryStatus: nextStatus,
        deliveryUpdatedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await loadOrders('delivery');
      setSuccess('ပို့ဆောင်မှုအခြေအနေ ပြောင်းပြီးပါပြီ။');
    } catch (e) { setError('အခြေအနေပြောင်းမရပါ။ ' + e.message); }
    setBusy(false);
  }

  if (loading) return <div style={s.center}>VENDORA Loading...</div>;

  if (!user) return (
    <main style={s.container}><section style={s.card}>
      <h1 style={s.brand}>VENDORA</h1><p>Myanmar Online Marketplace</p>
      <h2>{mode === 'login' ? 'Login ဝင်ရန်' : 'Register လုပ်ရန်'}</h2>
      <form onSubmit={handleSubmit}>
        {mode === 'register' && <>
          <select style={s.input} value={accountType} onChange={e => setAccountType(e.target.value)}>
            <option value="customer">Customer Account</option>
            <option value="seller">Seller Account</option>
            <option value="delivery_staff">VENDORA Delivery Team</option>
            <option value="delivery_partner">Delivery Partner</option>
          </select>
          <input style={s.input} placeholder="အမည်" value={name} onChange={e => setName(e.target.value)} required />
          <input style={s.input} placeholder="ဖုန်းနံပါတ်" value={phone} onChange={e => setPhone(e.target.value)} required />
          {accountType === 'seller' && <input style={s.input} placeholder="ဆိုင်အမည်" value={storeName} onChange={e => setStoreName(e.target.value)} required />}
        </>}
        <input style={s.input} type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
        <input style={s.input} type="password" placeholder="Password (အနည်းဆုံး ၆ လုံး)" value={password} onChange={e => setPassword(e.target.value)} minLength={6} required />
        <button style={s.button}>{mode === 'login' ? 'Login' : 'Register'}</button>
      </form>
      {error && <p style={s.error}>{error}</p>}
      <button style={s.link} onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
        {mode === 'login' ? 'အကောင့်မရှိသေးဘူးလား? Register' : 'အကောင့်ရှိပြီးသားလား? Login'}
      </button>
    </section></main>
  );

  if (role === 'error' || role === 'unknown') return <div style={s.center}>
    <h2>Account ပြဿနာရှိနေပါတယ်</h2><p>{error || 'Account Role မတွေ့ပါ။'}</p>
    <button style={s.button} onClick={logout}>Logout</button>
  </div>;

  const pendingRoles = ['seller_pending', 'delivery_pending', 'partner_pending'];
  const rejectedRoles = ['seller_rejected', 'delivery_rejected', 'partner_rejected'];
  if (pendingRoles.includes(role) || rejectedRoles.includes(role)) {
    const label = role.includes('seller') ? 'Seller' : role.includes('partner') ? 'Delivery Partner' : 'VENDORA Delivery Team';
    return <main style={s.container}><section style={s.card}>
      <h1 style={s.brand}>VENDORA</h1><h2>{label} Registration</h2>
      <h3>{pendingRoles.includes(role) ? '⏳ Admin အတည်ပြုချက် စောင့်ဆိုင်းနေပါသည်' : 'လျှောက်ထားမှု ပယ်ချခံထားရပါသည်'}</h3>
      <p>{storeName}</p><p>{user.email}</p><button style={s.logout} onClick={logout}>Logout</button>
    </section></main>;
  }

  if (role === 'seller') return <main style={s.container}><section style={s.dashboard}>
    <h1 style={s.brand}>VENDORA</h1><h2>🏪 Seller Dashboard</h2><p>{storeName || user.email}</p>
    <nav style={s.nav}>
      <button style={s.navButton} onClick={() => setPage('products')}>ပစ္စည်းများ</button>
      <button style={s.navButton} onClick={() => { setPage('orders'); loadOrders('seller'); }}>Order များ ({orders.length})</button>
    </nav>
    {page === 'orders' ? <>
      <h3>ကျွန်ုပ်ထံရောက်လာသော Order များ</h3><button style={s.secondary} onClick={() => loadOrders('seller')}>Refresh</button>
      {orders.length === 0 && <p>Order မရှိသေးပါ။</p>}
      {orders.map(o => <OrderCard key={o.id} order={o} role="seller" update={updateOrder} busy={busy} />)}
    </> : <>
      <h3>📦 ပစ္စည်းအသစ်တင်ရန်</h3><form onSubmit={saveProduct}>
        <input style={s.input} placeholder="ပစ္စည်းအမည်" value={productName} onChange={e => setProductName(e.target.value)} required />
        <input style={s.input} type="number" min="0.01" step="any" placeholder="ဈေးနှုန်း (MMK)" value={productPrice} onChange={e => setProductPrice(e.target.value)} required />
        <input style={s.input} type="number" min="0" step="1" placeholder="Stock အရေအတွက်" value={productStock} onChange={e => setProductStock(e.target.value)} required />
        <select style={s.input} value={productCategory} onChange={e => setProductCategory(e.target.value)}>
          <option>အထွေထွေ</option><option>အဝတ်အထည်</option><option>အလှကုန်</option><option>အစားအသောက်</option><option>လျှပ်စစ်ပစ္စည်း</option><option>ကွန်ပျူတာပစ္စည်း</option><option>အခြား</option>
        </select>
        <input style={s.input} type="url" placeholder="ဓာတ်ပုံ URL (မဖြစ်မနေမလို)" value={productImage} onChange={e => setProductImage(e.target.value)} />
        <button style={s.button} disabled={busy}>{editingProduct ? 'ပြင်ဆင်သိမ်းရန်' : 'ပစ္စည်းတင်ရန်'}</button>
        {editingProduct && <button type="button" style={s.secondary} onClick={clearProductForm}>မပြင်တော့ပါ</button>}
      </form>
      <h3>ကျွန်ုပ်၏ ပစ္စည်းများ ({products.length})</h3>
      {products.map(p => <div style={s.item} key={p.id}>
        {p.imageUrl && <img src={p.imageUrl} alt={p.name} style={s.image} />}
        <strong>{p.name}</strong><p>{money(p.price)}</p><p>Stock: {p.stock}</p>
        <button style={s.approve} onClick={() => editProduct(p)}>ပြင်ရန်</button>
        <button style={s.reject} onClick={() => deleteProduct(p.id)}>ဖျက်ရန်</button>
      </div>)}
    </>}
    {error && <p style={s.error}>{error}</p>}{success && <p style={s.success}>{success}</p>}
    <button style={s.logout} onClick={logout}>Logout</button>
  </section></main>;

  if (role === 'delivery_staff' || role === 'delivery_partner') return <main style={s.container}>
    <section style={s.dashboard}><h1 style={s.brand}>VENDORA</h1>
      <h2>{role === 'delivery_partner' ? '🚚 Delivery Partner' : '🚚 VENDORA Delivery Team'}</h2>
      <p>{name} · {phone}</p>
      <h3>ကျွန်ုပ်ထံ တာဝန်ပေးထားသော Order များ ({orders.length})</h3>
      <button style={s.secondary} onClick={() => loadOrders('delivery')}>Refresh</button>
      {orders.map(o => <DeliveryOrderCard key={o.id} order={o} update={updateDeliveryStatus} busy={busy} />)}
      {orders.length === 0 && <p>တာဝန်ပေးထားသော Order မရှိသေးပါ။</p>}
      {error && <p style={s.error}>{error}</p>}{success && <p style={s.success}>{success}</p>}
      <button style={s.logout} onClick={logout}>Logout</button>
    </section></main>;

  if (role === 'customer') {
    const categories = ['အားလုံး', ...new Set(products.map(p => p.category).filter(Boolean))];
    const visible = products.filter(p =>
      (p.name || '').toLowerCase().includes(search.toLowerCase()) &&
      (category === 'အားလုံး' || p.category === category)
    );
    return <main style={s.container}><section style={s.dashboard}>
      <h1 style={s.brand}>VENDORA</h1><p>မင်္ဂလာပါ {name || user.email}</p>
      <nav style={s.nav}>
        <button style={s.navButton} onClick={() => setPage('market')}>ဈေးဝယ်ရန်</button>
        <button style={s.navButton} onClick={() => setPage('cart')}>Cart ({cartCount})</button>
        <button style={s.navButton} onClick={() => { setPage('orders'); loadOrders('customer'); }}>Order မှတ်တမ်း</button>
      </nav>
      {page === 'cart' ? <>
        <h2>🛒 Shopping Cart</h2>
        {cart.map(p => <div style={s.item} key={p.id}>
          <strong>{p.name}</strong><p>{money(p.price)} × {p.quantity}</p>
          <button style={s.approve} onClick={() => changeQuantity(p.id, -1)}>−</button>
          <button style={s.approve} onClick={() => changeQuantity(p.id, 1)}>+</button>
          <button style={s.reject} onClick={() => setCart(old => old.filter(x => x.id !== p.id))}>ဖယ်ရန်</button>
        </div>)}
        <h3>ပစ္စည်းဖိုး: {money(cartTotal)}</h3>
        {cart.length > 0 && <form onSubmit={placeOrder}>
          <h3>ပို့ဆောင်ရန် အချက်အလက်</h3>
          <input style={s.input} placeholder="လက်ခံမည့်သူ အမည်" value={deliveryName} onChange={e => setDeliveryName(e.target.value)} required />
          <input style={s.input} placeholder="ဖုန်းနံပါတ်" value={deliveryPhone} onChange={e => setDeliveryPhone(e.target.value)} required />
          <textarea style={s.input} rows="3" placeholder="ပို့ဆောင်ရမည့် လိပ်စာ" value={deliveryAddress} onChange={e => setDeliveryAddress(e.target.value)} required />
          <p>ငွေပေးချေမှု: ပစ္စည်းရောက်မှ ငွေချေ (COD)</p>
          <p>Delivery Fee: Admin က သတ်မှတ်ပြီးနောက် ပြသပါမည်။</p>
          <button style={s.button} disabled={busy}>Order တင်မည်</button>
        </form>}
      </> : page === 'orders' ? <>
        <h2>📋 ကျွန်ုပ်၏ Order များ</h2><button style={s.secondary} onClick={() => loadOrders('customer')}>Refresh</button>
        {orders.map(o => <OrderCard key={o.id} order={o} role="customer" />)}
        {orders.length === 0 && <p>Order မရှိသေးပါ။</p>}
      </> : <>
        <h2>🛍️ ပစ္စည်းများ ဝယ်ယူရန်</h2>
        <input style={s.input} placeholder="ပစ္စည်းအမည် ရှာရန်..." value={search} onChange={e => setSearch(e.target.value)} />
        <select style={s.input} value={category} onChange={e => setCategory(e.target.value)}>{categories.map(c => <option key={c}>{c}</option>)}</select>
        <button style={s.secondary} onClick={() => loadProducts(false)}>Refresh Products</button>
        <div style={s.gridProducts}>{visible.map(p => <div style={s.product} key={p.id}>
          {p.imageUrl ? <img src={p.imageUrl} alt={p.name} style={s.marketImage} /> : <div style={s.noImage}>ဓာတ်ပုံမရှိပါ</div>}
          <strong>{p.name}</strong><p style={s.price}>{money(p.price)}</p>
          <small>ဆိုင်: {p.sellerName || 'Seller'}</small><p>Stock: {p.stock}</p>
          <button style={s.button} disabled={Number(p.stock) <= 0} onClick={() => addToCart(p)}>Cart ထဲထည့်ရန်</button>
        </div>)}</div>
        {visible.length === 0 && <p>ပစ္စည်းမတွေ့ပါ။</p>}
      </>}
      {error && <p style={s.error}>{error}</p>}{success && <p style={s.success}>{success}</p>}
      <button style={s.logout} onClick={logout}>Logout</button>
    </section></main>;
  }

  if (role !== 'super_admin') return <div style={s.center}>Account Role မမှန်ပါ။</div>;

  const customers = users.filter(x => x.role === 'customer');
  const sellers = users.filter(x => ['seller_pending', 'seller', 'seller_rejected'].includes(x.role));
  const deliveryAccounts = users.filter(x => ['delivery_pending', 'partner_pending', 'delivery_staff', 'delivery_partner', 'delivery_rejected', 'partner_rejected'].includes(x.role));
  const approvedDelivery = users.filter(x => ['delivery_staff', 'delivery_partner'].includes(x.role));
  const pendingSellers = sellers.filter(x => x.role === 'seller_pending');
  const pendingDelivery = deliveryAccounts.filter(x => ['delivery_pending', 'partner_pending'].includes(x.role));
  const filtered = customers.filter(x =>
    (x.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (x.email || '').toLowerCase().includes(search.toLowerCase())
  );

  return <main style={s.container}><section style={s.dashboard}>
    <h1 style={s.brand}>VENDORA</h1><h2>Super Admin Dashboard</h2><p>{user.email}</p>
    {page === 'dashboard' ? <div style={s.grid}>
      <button style={s.box} onClick={() => setPage('customers')}>👥<h3>Customers</h3><p>{customers.length}</p></button>
      <button style={s.box} onClick={() => setPage('sellers')}>🏪<h3>Sellers</h3><p>{sellers.length}</p></button>
      <button style={s.box} onClick={() => { setPage('products'); loadProducts(false); }}>📦<h3>Products</h3><p>{products.length}</p></button>
      <button style={s.box} onClick={() => { setPage('orders'); loadOrders('admin'); }}>🛒<h3>Orders</h3><p>{orders.length}</p></button>
      <button style={s.box} onClick={() => { setPage('delivery'); loadUsers(); loadOrders('admin'); }}>🚚<h3>Delivery Management</h3><p>{deliveryAccounts.length}</p></button>
    </div> : page === 'customers' ? <>
      <h2>Customers Management</h2><input style={s.input} placeholder="အမည် သို့မဟုတ် Email ရှာရန်" value={search} onChange={e => setSearch(e.target.value)} />
      {filtered.map(x => <div style={s.item} key={x.id}><strong>{x.name}</strong><p>{x.email}</p><p>{x.phone}</p></div>)}
    </> : page === 'sellers' ? <>
      <h2>Sellers Management</h2><p>Pending Approval: {pendingSellers.length}</p>
      {sellers.map(x => <div style={s.item} key={x.id}>
        <strong>{x.storeName || x.name}</strong><p>{x.name}</p><p>{x.email}</p><p>{x.phone}</p><p>Status: {x.role}</p>
        {x.role === 'seller_pending' && <>
          <button style={s.approve} onClick={() => changeUserRole(x.id, 'seller')}>Approve</button>
          <button style={s.reject} onClick={() => changeUserRole(x.id, 'seller_rejected')}>Reject</button>
        </>}
      </div>)}
    </> : page === 'delivery' ? <>
      <h2>🚚 Delivery Management</h2><p>အတည်ပြုရန် စောင့်နေသူ: {pendingDelivery.length}</p>
      <button style={s.secondary} onClick={() => { loadUsers(); loadOrders('admin'); }}>Refresh</button>
      {deliveryAccounts.map(x => <div style={s.item} key={x.id}>
        <strong>{x.name}</strong><p>{x.email}</p><p>ဖုန်း: {x.phone}</p><p>အခြေအနေ: {x.role}</p>
        {x.role === 'delivery_pending' && <>
          <button style={s.approve} onClick={() => changeUserRole(x.id, 'delivery_staff')}>ကိုယ်ပိုင်အဖွဲ့အဖြစ် Approve</button>
          <button style={s.reject} onClick={() => changeUserRole(x.id, 'delivery_rejected')}>Reject</button>
        </>}
        {x.role === 'partner_pending' && <>
          <button style={s.approve} onClick={() => changeUserRole(x.id, 'delivery_partner')}>Partner အဖြစ် Approve</button>
          <button style={s.reject} onClick={() => changeUserRole(x.id, 'partner_rejected')}>Reject</button>
        </>}
      </div>)}
      <h3>Order များကို Delivery သတ်မှတ်ရန်</h3>
      {orders.map(o => <AdminDeliveryCard key={o.id} order={o} people={approvedDelivery} assign={assignDelivery} busy={busy} />)}
      {orders.length === 0 && <p>Order မရှိသေးပါ။</p>}
    </> : page === 'orders' ? <>
      <h2>Order Management</h2><button style={s.secondary} onClick={() => loadOrders('admin')}>Refresh Orders</button>
      {orders.map(o => <OrderCard key={o.id} order={o} role="admin" />)}
      {orders.length === 0 && <p>Order မရှိသေးပါ။</p>}
    </> : page === 'products' ? <>
      <h2>Marketplace Products ({products.length})</h2>
      {products.map(p => <div style={s.item} key={p.id}><strong>{p.name}</strong><p>{money(p.price)}</p><p>Stock: {p.stock}</p><p>Seller: {p.sellerName}</p></div>)}
    </> : null}
    {page !== 'dashboard' && <button style={s.secondary} onClick={() => setPage('dashboard')}>← Back to Dashboard</button>}
    {error && <p style={s.error}>{error}</p>}{success && <p style={s.success}>{success}</p>}
    <button style={s.logout} onClick={logout}>Logout</button>
  </section></main>;
}

function OrderCard({ order, role, update, busy }) {
  const deliveryFee = Number(order.deliveryFee || 0);
  const totalPayable = Number(order.totalPayable ?? (Number(order.total || 0) + deliveryFee));
  return <div style={s.item}>
    <strong>Order ID: {order.id.slice(0, 8)}</strong>
    <p>Seller အခြေအနေ: {orderLabels[order.status] || order.status}</p>
    <p>Delivery အခြေအနေ: {deliveryLabels[order.deliveryStatus || 'unassigned']}</p>
    <p>ဝယ်သူ: {order.customerName}</p><p>ဖုန်း: {order.customerPhone}</p><p>လိပ်စာ: {order.deliveryAddress}</p>
    <p>ဆိုင်: {order.sellerName}</p>
    {(order.items || []).map((x, i) => <p key={i}>{x.name} × {x.quantity} — {money(x.price * x.quantity)}</p>)}
    <p>ပစ္စည်းဖိုး: {money(order.total)}</p>
    <p>Delivery Fee: {order.deliveryStatus && order.deliveryStatus !== 'unassigned' ? money(deliveryFee) : 'Admin သတ်မှတ်ရန် စောင့်နေသည်'}</p>
    <strong>COD စုစုပေါင်း: {money(totalPayable)}</strong>
    {order.assignedDeliveryName && <p>ပို့ဆောင်သူ: {order.assignedDeliveryName} ({order.assignedDeliveryPhone})</p>}
    <p>ငွေပေးချေမှု: COD</p>
    {role === 'seller' && update && <div>
      {order.status === 'pending' && <>
        <button style={s.approve} disabled={busy} onClick={() => update(order, 'accepted')}>လက်ခံမည်</button>
        <button style={s.reject} disabled={busy} onClick={() => update(order, 'rejected')}>ပယ်ဖျက်မည်</button>
      </>}
      {order.status === 'accepted' && <button style={s.approve} disabled={busy} onClick={() => update(order, 'shipped')}>ပစ္စည်းအသင့်ဖြစ် / Seller ပို့ရန်</button>}
    </div>}
  </div>;
}

function AdminDeliveryCard({ order, people, assign, busy }) {
  const [personId, setPersonId] = useState(order.assignedDeliveryId || '');
  const [fee, setFee] = useState(String(order.deliveryFee || '0'));
  const canAssign = ['accepted', 'shipped'].includes(order.status);
  return <div style={s.item}>
    <strong>Order: {order.id.slice(0, 8)}</strong>
    <p>ဝယ်သူ: {order.customerName} · {order.customerPhone}</p>
    <p>လိပ်စာ: {order.deliveryAddress}</p>
    <p>Seller: {order.sellerName} · {orderLabels[order.status] || order.status}</p>
    <p>ပစ္စည်းဖိုး: {money(order.total)} · လက်ရှိပို့ခ: {money(order.deliveryFee || 0)}</p>
    <p>Delivery Status: {deliveryLabels[order.deliveryStatus || 'unassigned']}</p>
    {order.assignedDeliveryName && <p>လက်ရှိတာဝန်ခံ: {order.assignedDeliveryName}</p>}
    {!canAssign && <p style={s.muted}>Seller က Order ကို လက်ခံပြီးမှ Delivery တာဝန်ပေးနိုင်ပါမည်။</p>}
    {canAssign && <>
      <select style={s.input} value={personId} onChange={e => setPersonId(e.target.value)}>
        <option value="">ပို့ဆောင်သူ ရွေးချယ်ပါ</option>
        {people.map(p => <option key={p.id} value={p.id}>{p.name} — {p.role === 'delivery_partner' ? 'Partner' : 'VENDORA Team'}</option>)}
      </select>
      <input style={s.input} type="number" min="0" step="1" placeholder="Delivery Fee (MMK)" value={fee} onChange={e => setFee(e.target.value)} />
      <button style={s.approve} disabled={busy || !personId} onClick={() => assign(order, personId, fee)}>
        {order.assignedDeliveryId ? 'Delivery ပြန်သတ်မှတ် / ပို့ခပြင်ရန်' : 'Delivery တာဝန်ပေးမည်'}
      </button>
    </>}
  </div>;
}

function DeliveryOrderCard({ order, update, busy }) {
  const status = order.deliveryStatus || 'unassigned';
  return <div style={s.item}>
    <strong>Order: {order.id.slice(0, 8)}</strong>
    <p>လက်ခံသူ: {order.customerName}</p><p>ဖုန်း: {order.customerPhone}</p>
    <p>လိပ်စာ: {order.deliveryAddress}</p><p>ဆိုင်: {order.sellerName}</p>
    {(order.items || []).map((x, i) => <p key={i}>{x.name} × {x.quantity}</p>)}
    <p>ပစ္စည်းဖိုး: {money(order.total)}</p><p>ပို့ခ: {money(order.deliveryFee)}</p>
    <strong>ကောက်ခံရမည့် COD: {money(order.totalPayable ?? (Number(order.total || 0) + Number(order.deliveryFee || 0)))}</strong>
    <p>အခြေအနေ: {deliveryLabels[status] || status}</p>
    {status === 'assigned' && <button style={s.approve} disabled={busy} onClick={() => update(order, 'picked_up')}>ဆိုင်မှ ပစ္စည်းယူပြီး</button>}
    {status === 'picked_up' && <button style={s.approve} disabled={busy} onClick={() => update(order, 'delivering')}>ဝယ်သူထံ ပို့ဆောင်နေပြီ</button>}
    {status === 'delivering' && <button style={s.approve} disabled={busy} onClick={() => update(order, 'delivered')}>ဝယ်သူထံ ပို့ပြီးပါပြီ</button>}
    {['assigned', 'picked_up', 'delivering'].includes(status) && <button style={s.reject} disabled={busy} onClick={() => update(order, 'failed')}>ပို့ဆောင်မှု မအောင်မြင်</button>}
  </div>;
}

const s = {
  container: { minHeight: '100vh', background: '#f1f5f9', padding: 16, fontFamily: 'Arial,sans-serif' },
  center: { minHeight: '100vh', display: 'grid', placeContent: 'center', textAlign: 'center' },
  card: { background: 'white', maxWidth: 430, margin: '25px auto', padding: 25, borderRadius: 16, textAlign: 'center', boxSizing: 'border-box' },
  dashboard: { background: 'white', maxWidth: 850, margin: '20px auto', padding: 20, borderRadius: 16, textAlign: 'center', boxSizing: 'border-box' },
  brand: { color: '#2563eb', letterSpacing: 2 },
  input: { width: '100%', padding: 14, margin: '8px 0', border: '1px solid #ddd', borderRadius: 8, boxSizing: 'border-box', fontSize: 16 },
  button: { width: '100%', padding: 13, margin: '8px 0', background: '#2563eb', color: 'white', border: 0, borderRadius: 8, fontSize: 15 },
  secondary: { width: '100%', padding: 12, margin: '8px 0', background: '#e2e8f0', border: 0, borderRadius: 8 },
  link: { marginTop: 15, border: 0, background: 'transparent', color: '#2563eb' },
  nav: { display: 'flex', gap: 8, margin: '15px 0', flexWrap: 'wrap' },
  navButton: { flex: '1 1 100px', padding: 12, background: '#dbeafe', border: 0, borderRadius: 8 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12, margin: '20px 0' },
  box: { background: '#eff6ff', border: 0, padding: 18, borderRadius: 12, fontSize: 20 },
  item: { background: '#f1f5f9', padding: 15, margin: '12px 0', borderRadius: 10, textAlign: 'left', overflowWrap: 'anywhere' },
  image: { width: '100%', maxWidth: 180, height: 140, objectFit: 'cover', borderRadius: 8 },
  gridProducts: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(145px,1fr))', gap: 12, marginTop: 15, textAlign: 'left' },
  product: { background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: 10, overflowWrap: 'anywhere' },
  marketImage: { width: '100%', height: 135, objectFit: 'cover', borderRadius: 8 },
  noImage: { height: 135, display: 'grid', placeItems: 'center', background: '#e2e8f0', borderRadius: 8 },
  price: { color: '#1d4ed8', fontWeight: 'bold' },
  approve: { padding: 11, margin: 4, background: '#16a34a', color: 'white', border: 0, borderRadius: 8 },
  reject: { padding: 11, margin: 4, background: '#dc2626', color: 'white', border: 0, borderRadius: 8 },
  logout: { width: '100%', padding: 14, marginTop: 20, background: '#dc2626', color: 'white', border: 0, borderRadius: 8 },
  error: { color: '#dc2626', overflowWrap: 'anywhere' },
  success: { color: '#15803d', overflowWrap: 'anywhere' },
  muted: { color: '#64748b', fontSize: 13 }
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode><App /></React.StrictMode>
);
