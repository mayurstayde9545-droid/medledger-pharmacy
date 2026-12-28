import { useEffect, useMemo, useState } from 'react';
import { auth, api, image } from '@appdeploy/client';
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpRight,
  BarChart3,
  Barcode,
  Bell,
  Boxes,
  Building2,
  CalendarClock,
  Check,
  ChevronDown,
  CircleDollarSign,
  ClipboardList,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  Search,
  ScanLine,
  RefreshCw,
  TrendingUp,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Stethoscope,
  Truck,
  Users,
  X,
} from 'lucide-react';

type User = { userId: string; name?: string; email?: string; role?: string };
type Item = {
  id: string;
  name: string;
  generic?: string;
  category?: string;
  company?: string;
  batch?: string;
  expiry?: string;
  qty: number;
  tabletsPerStrip?: number;
  mrp: number;
  price: number;
  gst: number;
  barcode?: string;
  reorderLevel?: number;
  targetStock?: number;
};
type RecordRow = Record<string, any> & { id: string };
const money = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(n || 0);
const today = (() => {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
})();
const daysUntilExpiry = (expiry?: string) => {
  if (!expiry) return null;
  const value = expiry.slice(0, 10);
  const parsed = new Date(value + 'T00:00:00');
  if (Number.isNaN(parsed.getTime())) return null;
  const current = new Date(today + 'T00:00:00');
  return Math.round((parsed.getTime() - current.getTime()) / 86400000);
};
const expiryAlert = (expiry?: string) => {
  const days = daysUntilExpiry(expiry);
  if (days === null) return null;
  if (days < 0) return { label: 'Expired', kind: 'danger' };
  if (days <= 7) return { label: days === 0 ? 'Expires today' : 'Expires in ' + days + ' day' + (days === 1 ? '' : 's'), kind: 'danger' };
  if (days <= 15) return { label: 'Expires in ' + days + ' days', kind: 'warning' };
  if (days <= 30) return { label: 'Expires in ' + days + ' days', kind: 'warning' };
  return null;
};
const nav = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'billing', label: 'Point of sale', icon: ShoppingCart },
  { id: 'medicines', label: 'Medicine inventory', icon: Package },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'suppliers', label: 'Suppliers', icon: Truck },
  { id: 'purchases', label: 'Purchase entries', icon: ArrowDownToLine },
  { id: 'reports', label: 'Reports & analytics', icon: BarChart3 },
  { id: 'profit', label: 'Profit & loss', icon: TrendingUp },
  { id: 'reorder', label: 'Automatic reorder', icon: RefreshCw },
  { id: 'barcode', label: 'Barcode scanner', icon: Barcode },
  { id: 'team', label: 'Team & access', icon: ShieldCheck },
];
function App() {
  const [user, setUser] = useState<User | null>(null),
    [role, setRole] = useState(''),
    [loading, setLoading] = useState(true),
    [page, setPage] = useState('overview'),
    [mobile, setMobile] = useState(false),
    [query, setQuery] = useState(''),
    [items, setItems] = useState<Item[]>([]),
    [customers, setCustomers] = useState<RecordRow[]>([]),
    [suppliers, setSuppliers] = useState<RecordRow[]>([]),
    [sales, setSales] = useState<RecordRow[]>([]),
    [purchases, setPurchases] = useState<RecordRow[]>([]),
    [team, setTeam] = useState<any[]>([]),
    [modal, setModal] = useState(''),
    [toast, setToast] = useState(''),
    [saving, setSaving] = useState(false),
    [scanning, setScanning] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [expenses, setExpenses] = useState<RecordRow[]>([]);
  const [barcodeValue, setBarcodeValue] = useState('');
  const [selectedAccess, setSelectedAccess] = useState<'owner' | 'staff'>('owner');
  const [cart, setCart] = useState<{ item: Item; qty: number; tabletsPerStrip: number }[]>([]),
    [customerName, setCustomerName] = useState('Walk-in customer'),
    [discount, setDiscount] = useState('0'),
    [payment, setPayment] = useState('Cash');
  const admin = role === 'owner' || role === 'admin';
  const notify = (s: string) => {
    setToast(s);
    setTimeout(() => setToast(''), 3200);
  };
  const load = async () => {
    try {
      const [m, c, s, sl, p, t, r, ex] = await Promise.all([
        api.get('/api/medicines'),
        api.get('/api/customers'),
        api.get('/api/suppliers'),
        api.get('/api/sales'),
        api.get('/api/purchases'),
        api.get('/api/team'),
        api.get('/api/me'),
        api.get('/api/expenses'),
      ]);
      setItems(m.data);
      setCustomers(c.data);
      setSuppliers(s.data);
      setSales(sl.data);
      setPurchases(p.data);
      setTeam(t.data.members || []);
      setExpenses(ex.data || []);
      setRole(r.data.role || 'staff');
    } catch (e: any) {
      notify(
        e?.response?.data?.error || e.message || 'Could not load shop data'
      );
    }
  };
  useEffect(() => {
    (async () => {
      try {
        const u = await auth.getUser();
        setUser(u as User | null);
        if (u) {
          await load();
        }
      } catch (e: any) {
        notify(e.message || 'Sign-in could not be restored');
      } finally {
        setLoading(false);
      }
    })();
  }, []);
  const totalSales = sales.reduce((a, s) => a + Number(s.total || 0), 0),
    stockValue = items.reduce((a, i) => a + i.qty * i.price, 0),
    low = items.filter(i => i.qty <= Number(i.reorderLevel ?? 10)),
    reorderItems = items.filter(i => i.qty <= Number(i.reorderLevel ?? 10)),
    salesNet = sales.reduce((a, s) => a + Math.max(0, Number(s.total || 0) - Number(s.tax || 0)), 0),
    costOfGoods = sales.reduce((sum, sale) => sum + (Array.isArray(sale.items) ? sale.items.reduce((lineSum: number, line: any) => {
      const medicine = items.find(item => item.id === line.medicineId);
      const stripSize = Math.max(1, Number(line.tabletsPerStrip) || Number(medicine?.tabletsPerStrip) || 10);
      return lineSum + (medicine ? Number(medicine.price || 0) / stripSize * Number(line.qty || 0) : 0);
    }, 0) : 0), 0),
    operatingExpenses = expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0),
    grossProfit = salesNet - costOfGoods,
    netProfit = grossProfit - operatingExpenses,
    expired = items.filter(i => daysUntilExpiry(i.expiry) !== null && (daysUntilExpiry(i.expiry) as number) < 0),
    expiryDue = items.filter(i => {
      const days = daysUntilExpiry(i.expiry);
      return days !== null && days >= 0 && days <= 30;
    }),
    expiryAlerts = items
      .map(i => ({ ...i, alert: expiryAlert(i.expiry), days: daysUntilExpiry(i.expiry) }))
      .filter(i => i.alert)
      .sort((a, b) => (a.days ?? 99999) - (b.days ?? 99999));
  const filtered = items.filter(i =>
    (
      i.name +
      ' ' +
      (i.generic || '') +
      ' ' +
      (i.company || '') +
      ' ' +
      (i.batch || '')
    )
      .toLowerCase()
      .includes(query.toLowerCase())
  );
  const stripSize = (item: Item) => Math.max(1, Number(item.tabletsPerStrip) || 10);
  const tabletPrice = (item: Item, tabletsPerStrip = stripSize(item)) => item.mrp / Math.max(1, tabletsPerStrip);
  const subtotal = cart.reduce((a, c) => a + tabletPrice(c.item, c.tabletsPerStrip) * c.qty, 0),
    tax = cart.reduce((a, c) => a + (tabletPrice(c.item, c.tabletsPerStrip) * c.qty * c.item.gst) / 100, 0),
    grand = Math.max(0, subtotal + tax - Number(discount || 0));
  const addCart = (item: Item) =>
    setCart(old => {
      const found = old.find(x => x.item.id === item.id);
      return found
        ? old.map(x =>
            x.item.id === item.id
              ? { ...x, qty: Math.min(item.qty * x.tabletsPerStrip, x.qty + 1) }
              : x
          )
        : [...old, { item, qty: 0, tabletsPerStrip: stripSize(item) }];
    });
  const save = async () => {
    setSaving(true);
    try {
      const kind = modal;
      const route =
        kind === 'medicine'
          ? '/api/medicines'
          : kind === 'customer'
            ? '/api/customers'
            : kind === 'supplier'                ? '/api/suppliers'
              : kind === 'purchase'
                ? '/api/purchases'
                : kind === 'expense'
                  ? '/api/expenses'
                  : '';
      if (!route) return;
      const payload =
        kind === 'medicine'
          ? {
              ...form,
              qty: Number(form.qty || 0),
              mrp: Number(form.mrp || 0),
              price: Number(form.price || 0),
              gst: Number(form.gst || 0),
              reorderLevel: Number(form.reorderLevel || 10),
              targetStock: Number(form.targetStock || 30),
            }
          : kind === 'expense'
            ? { ...form, amount: Number(form.amount || 0), date: form.date || today }
            : kind === 'purchase'
            ? {
                ...form,
                qty: Number(form.qty || 0),
                cost: Number(form.cost || 0),
              }
            : form;
      await api.post(route, payload);
      setModal('');
      setForm({});
      await load();
      notify('Saved successfully');
    } catch (e: any) {
      notify(e?.response?.data?.error || 'Save failed');
    } finally {
      setSaving(false);
    }
  };
  const checkout = async () => {
    const billableItems = cart.filter(c => c.qty > 0);
    if (!billableItems.length) return;
    setSaving(true);
    try {
      await api.post('/api/sales', {
        customer: customerName,
        items: billableItems.map(c => ({
          medicineId: c.item.id,
          name: c.item.name,
          batch: c.item.batch,
          qty: c.qty,
          unitPrice: tabletPrice(c.item, c.tabletsPerStrip),
          tabletsPerStrip: c.tabletsPerStrip,
          gst: c.item.gst,
        })),
        subtotal,
        tax,
        discount: Number(discount || 0),
        total: grand,
        payment,
        date: today,
      });
      setCart([]);
      setDiscount('0');
      await load();
      notify('Bill saved successfully');
    } catch (e: any) {
      notify(e?.response?.data?.error || 'Billing failed');
    } finally {
      setSaving(false);
    }
  };
  const signIn = async () => {
    try {
      await auth.signInWithRedirect();
    } catch (e: any) {
      notify(e.message || 'Sign-in failed. Please retry.');
    }
  };
  const logout = async () => {
    await auth.signOut();
    setUser(null);
    setRole('');
  };
  const invite = async () => {
    try {
      await api.post('/api/team/invite', {
        email: form.email,
        role: form.role || 'staff',
      });
      setModal('');
      setForm({});
      await load();
      notify('Invitation sent');
    } catch (e: any) {
      notify(e?.response?.data?.error || 'Invitation failed');
    }
  };
  if (loading)
    return (
      <div className="loading">
        <div className="brand-mark">
          <Stethoscope />
        </div>
        <b>MedLedger</b>
        <span>Preparing your pharmacy workspace…</span>
      </div>
    );
  if (!user)
    return (
      <div className="login-shell">
        <div className="login-art">
          <div className="art-grid"></div>
          <div className="art-copy">
            <div className="brand-mark">
              <Stethoscope size={26} />
            </div>
            <span className="eyebrow">PHARMACY OPERATIONS, SIMPLIFIED</span>
            <h1>
              Every medicine.
              <br />
              Every batch.
              <br />
              <em>In control.</em>
            </h1>
            <p>
              One calm, reliable workspace for billing, inventory and daily
              pharmacy operations.
            </p>
            <div className="art-stats">
              <span>
                <b>01</b> Stock clarity
              </span>
              <span>
                <b>02</b> Faster billing
              </span>
              <span>
                <b>03</b> Safer expiry tracking
              </span>
            </div>
          </div>
        </div>
        <div className="login-panel">
          <div className="login-card">
            <span className="eyebrow">WELCOME TO MEDLEDGER</span>
            <h2>Your shop, in sync.</h2>
            <p>
              Choose the workspace you want to access, then continue with secure sign-in.
            </p>
            <div className="access-choice" role="group" aria-label="Choose access type">
              <button type="button" className={'access-option ' + (selectedAccess === 'owner' ? 'selected' : '')} onClick={() => setSelectedAccess('owner')} aria-pressed={selectedAccess === 'owner'}>
                <ShieldCheck size={19} />
                <span><b>Owner / Admin</b><small>Manage settings, team and stock</small></span>
                <i>{selectedAccess === 'owner' ? 'Selected' : 'Choose'}</i>
              </button>
              <button type="button" className={'access-option ' + (selectedAccess === 'staff' ? 'selected' : '')} onClick={() => setSelectedAccess('staff')} aria-pressed={selectedAccess === 'staff'}>
                <Users size={19} />
                <span><b>Staff</b><small>Access day-to-day pharmacy tasks</small></span>
                <i>{selectedAccess === 'staff' ? 'Selected' : 'Choose'}</i>
              </button>
            </div>
            <button className="primary wide" onClick={signIn}>
              Continue as {selectedAccess === 'owner' ? 'Owner / Admin' : 'Staff'} <ArrowUpRight size={17} />
            </button>
            <p className="access-hint">Your account's assigned role is checked by the server after sign-in. Selecting Owner / Admin does not grant administrator access.</p>
            <div className="secure-note">
              <ShieldCheck size={16} /> Secure sign-in · Role-based access
            </div>
            <small>
              For licensed pharmacy operations. Prescription-only medicines must
              be dispensed only after appropriate professional and legal checks.
            </small>
          </div>
        </div>
      </div>
    );
  const field = (
    label: string,
    key: string,
    placeholder = '',
    type = 'text'
  ) => (
    <label className="field">
      <span>{label}</span>
      <input
        type={type}
        placeholder={placeholder}
        value={form[key] || ''}
        onChange={e => setForm({ ...form, [key]: e.target.value })}
      />
    </label>
  );
  const openModal = (name: string) => {
    setForm({});
    setModal(name);
  };
  const lookupBarcode = (rawCode = barcodeValue) => {
    const code = rawCode.trim();
    if (!code) {
      notify('Scan or enter a barcode first.');
      return;
    }
    const match = items.find(item => String(item.barcode || '').trim() === code);
    if (!match) {
      notify('No medicine matches barcode ' + code + '. Add this barcode in Medicine inventory first.');
      return;
    }
    if (match.qty <= 0 || (match.expiry && match.expiry < today)) {
      notify('This medicine is out of stock or expired and cannot be added to billing.');
      return;
    }
    addCart(match);
    setPage('billing');
    setBarcodeValue('');
    notify(match.name + ' added to the current bill.');
  };
  const scanBarcodePhoto = async (file?: File) => {
    if (!file) return;
    const Detector = (window as unknown as { BarcodeDetector?: new (options?: { formats: string[] }) => { detect: (source: ImageBitmap) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
    if (!Detector) {
      notify('Camera barcode detection is not supported by this browser. Use a USB/Bluetooth barcode scanner or type the code.');
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const detector = new Detector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf'] });
      const results = await detector.detect(bitmap);
      bitmap.close();
      if (!results.length) {
        notify('No barcode found. Keep the barcode clear and try again.');
        return;
      }
      setBarcodeValue(results[0].rawValue);
      lookupBarcode(results[0].rawValue);
    } catch {
      notify('Could not read this barcode photo. Try again or use a handheld scanner.');
    }
  };
  const scanMedicinePhoto = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please choose a medicine label photo.');
      return;
    }
    setScanning(true);
    try {
      const prepared = await image.resizeIfNeeded(file, {
        maxDimension: 1600,
        maxPixels: 2000000,
        quality: 0.82,
        mimeType: 'image/jpeg',
      });
      const result = await api.post('/api/medicine-scan', {
        image: prepared.data,
        mimeType: prepared.mimeType,
      });
      const extracted = result.data?.medicine || {};
      setForm(previous => ({
        ...previous,
        name: extracted.name || previous.name || '',
        generic: extracted.generic || previous.generic || '',
        company: extracted.company || previous.company || '',
        category: extracted.category || previous.category || '',
        batch: extracted.batch || previous.batch || '',
        expiry: extracted.expiry || previous.expiry || '',
        mrp: extracted.mrp != null ? String(extracted.mrp) : previous.mrp || '',
      }));
      notify('Medicine details read. Please verify every field before saving.');
    } catch (e: any) {
      notify(e?.response?.data?.error || e.message || 'Could not read this medicine photo. Try a clearer image.');
    } finally {
      setScanning(false);
    }
  };
  const table = (headers: string[], rows: any[][]) => (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {headers.map(h => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((r, i) => (
              <tr key={i}>
                {r.map((v, j) => (
                  <td key={j}>{v}</td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={headers.length} className="empty">
                No records yet. Add your first entry to get started.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
  const status = (label: string, kind = 'good') => (
    <span className={'status ' + kind}>
      <i />
      {label}
    </span>
  );
  const content = () => {
    if (page === 'overview')
      return (
        <>
          <div className="welcome-row">
            <div>
              <span className="eyebrow">MONDAY · SHOP SNAPSHOT</span>
              <h1>Good day{user.name ? ' ' + user.name.split(' ')[0] : ''}.</h1>
              <p>Here’s what’s happening at your pharmacy today.</p>
            </div>
            <button className="primary" onClick={() => setPage('billing')}>
              <Plus size={17} /> New bill
            </button>
          </div>
          <div className="metric-grid">
            <Metric
              label="Total sales recorded"
              value={money(totalSales)}
              sub={sales.length + ' bills in records'}
              icon={<CircleDollarSign />}
            />
            <Metric
              label="Medicines in catalogue"
              value={String(items.length)}
              sub={items.reduce((a, i) => a + i.qty, 0) + ' units in stock'}
              icon={<Boxes />}
            />
            <Metric
              label="Inventory value"
              value={money(stockValue)}
              sub="At purchase price"
              icon={<Package />}
            />
            <Metric
              label="Needs attention"
              value={String(low.length + expired.length)}
              sub={expired.length + ' expired · ' + expiryDue.length + ' expiring within 30 days · ' + low.length + ' low stock'}
              icon={<AlertTriangle />}
              warn
            />
          </div>
          <div className="dashboard-grid">
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h3>Stock watch</h3>
                  <p>Items that need a closer look</p>
                </div>
                <button
                  className="text-btn"
                  onClick={() => setPage('medicines')}
                >
                  View inventory <ArrowUpRight size={14} />
                </button>
              </div>
              {[
                ...expiryAlerts.map(i => ({
                  ...i,
                  reason: i.alert?.label || 'Expiry check',
                  kind: i.alert?.kind || 'warning',
                  sortDays: i.days ?? 99999,
                })),
                ...low
                  .filter(i => !expiryAlerts.some(alertItem => alertItem.id === i.id))
                  .map(i => ({
                    ...i,
                    reason: 'Low stock',
                    kind: 'warning',
                    sortDays: 99999,
                  })),
              ]
                .sort((a, b) => a.sortDays - b.sortDays)
                .slice(0, 8)
                .map(i => (
                  <div className="watch-row" key={i.id}>
                    <div className="pill-icon">
                      <Package size={17} />
                    </div>
                    <div className="watch-info">
                      <b>{i.name}</b>
                      <span>
                        Batch {i.batch || '—'} · {i.qty} strips · {i.expiry ? 'Expiry ' + i.expiry : 'No expiry date'}
                      </span>
                    </div>
                    {status(i.reason, i.kind)}
                  </div>
                ))}
              {!low.length && !expiryAlerts.length && (
                <div className="empty-block">
                  <Check /> No low-stock or upcoming-expiry alerts.
                </div>
              )}
            </section>
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h3>Quick actions</h3>
                  <p>Common tasks, one click away</p>
                </div>
              </div>
              <div className="quick-grid">
                <Quick
                  icon={<ShoppingCart />}
                  title="Create bill"
                  sub="Point of sale"
                  onClick={() => setPage('billing')}
                />
                <Quick
                  icon={<Package />}
                  title="Add medicine"
                  sub="Update catalogue"
                  onClick={() => openModal('medicine')}
                />
                <Quick
                  icon={<Truck />}
                  title="New purchase"
                  sub="Receive stock"
                  onClick={() => openModal('purchase')}
                />
                <Quick
                  icon={<Users />}
                  title="Add customer"
                  sub="Customer records"
                  onClick={() => openModal('customer')}
                />
              </div>
            </section>
          </div>
          <section className="panel">
            <div className="panel-head">
              <div>
                <h3>Recent bills</h3>
                <p>Latest recorded transactions</p>
              </div>
              <button className="text-btn" onClick={() => setPage('reports')}>
                All reports <ArrowUpRight size={14} />
              </button>
            </div>
            {table(
              ['Bill', 'Customer', 'Date', 'Payment', 'Total'],
              sales
                .slice(-6)
                .reverse()
                .map(s => [
                  s.billNo || s.id,
                  s.customer,
                  s.date,
                  s.payment,
                  money(s.total),
                ])
            )}
          </section>
        </>
      );
    if (page === 'billing')
      return (
        <>
          <PageHead
            title="Point of sale"
            sub="Build a bill, check totals and record payment."
          />
          <div className="pos-layout">
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h3>Medicine catalogue</h3>
                  <p>Search by medicine, generic name or batch</p>
                </div>
              </div>
              <div className="searchbox">
                <Search size={17} />
                <input
                  placeholder="Search medicines…"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                />
              </div>
              <div className="product-list">
                {filtered.map(i => (
                  <button
                    className="product-row"
                    key={i.id}
                    disabled={i.qty <= 0 || !!(i.expiry && i.expiry < today)}
                    onClick={() => addCart(i)}
                  >
                    <div className="pill-icon">
                      <Package size={17} />
                    </div>
                    <div className="product-info">
                      <b>{i.name}</b>
                      <span>
                        {i.generic || i.company || 'Medicine'} · Batch{' '}
                        {i.batch || '—'} · {i.qty} strips in stock
                      </span>
                    </div>
                    <strong>{money(i.mrp)} / strip</strong>
                    <Plus size={17} />
                  </button>
                ))}
              </div>
            </section>
            <section className="panel cart-panel">
              <div className="panel-head">
                <div>
                  <h3>Current bill</h3>
                  <p>{cart.length} line items · set strip size and enter the exact tablets the customer wants</p>
                </div>
                <button className="icon-btn" onClick={() => setCart([])}>
                  <X size={16} />
                </button>
              </div>
              <label className="field">
                <span>Customer</span>
                <input
                  value={customerName}
                  onChange={e => setCustomerName(e.target.value)}
                />
              </label>
              {cart.map(c => (
                <div className="cart-line" key={c.item.id}>
                  <div className="cart-medicine-info">
                    <b>{c.item.name}</b>
                    <span>{money(tabletPrice(c.item, c.tabletsPerStrip))} per tablet · {c.item.qty} strips in stock · {c.tabletsPerStrip} tablets per strip · {c.item.qty * c.tabletsPerStrip} tablets available</span>
                  </div>
                  <label className="field billing-strip-size">
                    <span>Tablets in one strip</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={c.tabletsPerStrip}
                      onChange={e => {
                        const value = Math.max(1, Math.floor(Number(e.target.value) || 1));
                        setCart(old => old.map(x => x.item.id === c.item.id
                          ? { ...x, tabletsPerStrip: value, qty: Math.min(x.qty, x.item.qty * value) }
                          : x));
                      }}
                    />
                  </label>
                  <div className="qty-control">
                    <button
                      onClick={() =>
                        setCart(old =>
                          old.map(x =>
                            x.item.id === c.item.id
                              ? { ...x, qty: Math.max(0, x.qty - 1) }
                              : x
                          )
                        )
                      }
                    >
                      −
                    </button>
                    <input
                      aria-label={'Quantity of ' + c.item.name + ' in tablets or units'}
                      type="number"
                      min="0"
                      max={c.item.qty * c.tabletsPerStrip}
                      step="1"
                      value={c.qty}
                      onChange={e => {
                        const raw = e.target.value;
                        if (raw === '') return;
                        const requested = Math.floor(Number(raw));
                        if (!Number.isFinite(requested)) return;
                        setCart(old => old.map(x => x.item.id === c.item.id                            ? { ...x, qty: Math.max(0, Math.min(x.item.qty * x.tabletsPerStrip, requested)) }
                          : x));
                      }}
                    />
                    <button
                      disabled={c.qty >= c.item.qty * c.tabletsPerStrip}
                      aria-label={'Increase quantity of ' + c.item.name}
                      onClick={() => setCart(old => old.map(x => x.item.id === c.item.id
                        ? { ...x, qty: Math.min(x.item.qty * x.tabletsPerStrip, x.qty + 1) }
                        : x))}
                    >
                      +
                    </button>
                  </div>
                  <strong>{money(tabletPrice(c.item, c.tabletsPerStrip) * c.qty)}</strong>
                </div>
              ))}
              {!cart.length && (
                <div className="empty-block">
                  <ShoppingCart /> Select a medicine to add it to the bill.
                </div>
              )}
              <div className="bill-totals">
                <div>
                  <span>Subtotal</span>
                  <b>{money(subtotal)}</b>
                </div>
                <div>
                  <span>GST (included in line calculation)</span>
                  <b>{money(tax)}</b>
                </div>
                <label className="field inline-field">
                  <span>Discount (₹)</span>
                  <input
                    type="number"
                    min="0"
                    value={discount}
                    onChange={e => setDiscount(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Payment method</span>
                  <select
                    value={payment}
                    onChange={e => setPayment(e.target.value)}
                  >
                    <option>Cash</option>
                    <option>UPI</option>
                    <option>Card</option>
                    <option>Credit</option>
                  </select>
                </label>
                <div className="grand-total">
                  <span>Total payable</span>
                  <b>{money(grand)}</b>
                </div>
                <button
                  className="primary wide"
                  disabled={!cart.some(c => c.qty > 0) || saving}
                  onClick={checkout}
                >
                  {saving ? 'Saving…' : 'Complete sale & save bill'}{' '}
                  <ArrowUpRight size={16} />
                </button>
                <small>
                  Enter stock using the existing strip quantity in inventory. Set tablets per strip only here in billing, then enter how many tablets the customer takes. The bill calculates the per-tablet price and deducts the equivalent fraction of a strip after sale. Review
                  the printed tax invoice for applicable GST treatment.
                </small>
              </div>
            </section>
          </div>
        </>
      );
    if (page === 'barcode')
      return (
        <>
          <PageHead title="Barcode scanning" sub="Scan a medicine barcode to find the exact inventory item and add it to the current bill." />
          <div className="panel">
            <div className="panel-head">
              <div><h3>Scan or enter barcode</h3><p>USB and Bluetooth handheld scanners that type the code and press Enter are supported.</p></div>
              <div className="pill-icon"><ScanLine size={20} /></div>
            </div>
            <label className="field">
              <span>Barcode number</span>
              <input autoFocus value={barcodeValue} placeholder="Scan barcode here or type number" onChange={e => setBarcodeValue(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') lookupBarcode(); }} />
            </label>
            <div className="modal-actions">
              <button className="primary" onClick={() => lookupBarcode()}>Find medicine & add to bill</button>
              <label className="secondary" style={{display:'inline-flex',alignItems:'center',gap:8,cursor:'pointer'}}>
                <ScanLine size={16} /> Scan with camera
                <input type="file" accept="image/*" capture="environment" style={{display:'none'}} onChange={e => { void scanBarcodePhoto(e.target.files?.[0]); e.currentTarget.value = ''; }} />
              </label>
            </div>
            <div className="notice"><Barcode size={18} /><span>Camera barcode reading depends on browser support. A standard USB/Bluetooth barcode scanner works as keyboard input. Each medicine must have its barcode saved in its inventory record before lookup.</span></div>
          </div>
          <div className="panel">
            <div className="panel-head"><div><h3>Medicines with saved barcodes</h3><p>Use Add medicine or edit the barcode field when registering products.</p></div></div>
            {table(['Medicine','Barcode','Stock','Batch'], items.filter(i => i.barcode).map(i => [i.name, i.barcode, i.qty + ' strips', i.batch || '—']))}
          </div>
        </>
      );
    if (page === 'reorder')
      return (
        <>
          <PageHead title="Automatic reorder" sub="Live reorder suggestions based on each medicine’s reorder level and target stock." />
          <div className="metric-grid">
            <Metric label="Need reorder" value={String(reorderItems.length)} sub="At or below reorder level" icon={<AlertTriangle />} warn />
            <Metric label="Suggested units" value={String(reorderItems.reduce((sum, item) => sum + Math.max(0, Number(item.targetStock ?? 30) - item.qty), 0))} sub="Total strips to replenish" icon={<Boxes />} />
          </div>
          <div className="panel">
            <div className="panel-head"><div><h3>Reorder recommendations</h3><p>Suggestions use a default reorder level of 10 strips and target stock of 30 unless changed on a medicine record.</p></div></div>
            {table(['Medicine','Current stock','Reorder at','Target stock','Suggested quantity','Supplier / company','Action'], reorderItems.map(item => [
              item.name, item.qty + ' strips', Number(item.reorderLevel ?? 10) + ' strips', Number(item.targetStock ?? 30) + ' strips', Math.max(0, Number(item.targetStock ?? 30) - item.qty) + ' strips', item.company || 'Not assigned',
              <button className="primary small" onClick={() => { setForm({ medicine:item.name, supplier:item.company || '', qty:String(Math.max(1, Number(item.targetStock ?? 30) - item.qty)), cost:String(item.price || 0), batch:'', date:today }); setModal('purchase'); }}>Prepare purchase</button>
            ]))}
            {!reorderItems.length && <div className="empty-block"><Check /> All medicines are above their reorder levels.</div>}
          </div>
          <div className="notice"><RefreshCw size={18} /><span>This module prepares a suggested purchase entry. It does not send an order to a supplier or change stock automatically; stock is updated only when the existing purchase receiving form is completed with the actual batch details.</span></div>
        </>
      );
    if (page === 'profit')
      return admin ? (
        <>
          <PageHead title="Profit & loss" sub="Sales less estimated cost of goods sold and recorded operating expenses." />
          <div className="metric-grid">
            <Metric label="Sales excluding recorded GST" value={money(salesNet)} sub={sales.length + ' recorded bills'} icon={<CircleDollarSign />} />
            <Metric label="Estimated cost of goods sold" value={money(costOfGoods)} sub="Uses current medicine purchase price per strip" icon={<Package />} />
            <Metric label="Gross profit estimate" value={money(grossProfit)} sub="Sales less estimated medicine cost" icon={<TrendingUp />} warn={grossProfit < 0} />
            <Metric label="Net profit estimate" value={money(netProfit)} sub={money(operatingExpenses) + ' recorded operating expenses'} icon={<BarChart3 />} warn={netProfit < 0} />
          </div>
          <div className="panel">
            <div className="panel-head"><div><h3>Record operating expense</h3><p>Rent, electricity, salaries, delivery or other shop expenses.</p></div></div>
            <div className="form-grid">
              <label className="field"><span>Expense description</span><input value={form.title || ''} placeholder="e.g. Electricity bill" onChange={e => setForm({...form,title:e.target.value})} /></label>
              <label className="field"><span>Amount (₹)</span><input type="number" min="0.01" value={form.amount || ''} placeholder="0.00" onChange={e => setForm({...form,amount:e.target.value})} /></label>
              <label className="field"><span>Date</span><input type="date" value={form.date || today} onChange={e => setForm({...form,date:e.target.value})} /></label>
            </div>
            <div className="modal-actions"><button className="primary" disabled={saving || !form.title?.trim() || !(Number(form.amount) > 0)} onClick={save}>{saving ? 'Saving…' : 'Save expense'}</button></div>
          </div>
          <div className="panel"><div className="panel-head"><div><h3>Operating expense ledger</h3><p>Recorded shop expenses used in the net profit estimate.</p></div></div>{table(['Date','Description','Amount'], expenses.map(e => [e.date, e.title, money(Number(e.amount || 0))]))}</div>
          <div className="notice"><AlertTriangle size={18} /><span>Profit is an estimate, not audited accounts. Cost of goods sold uses the current medicine purchase price, so historical batch-cost changes may affect accuracy. GST and tax treatment should be checked with your accountant.</span></div>
        </>
      ) : null;
    if (page === 'medicines')
      return (
        <>
          <PageHead
            title="Medicine inventory"
            sub="Track batches, stock levels, pricing and expiry dates."
            action={
              <button className="primary" onClick={() => openModal('medicine')}>
                <Plus size={16} /> Add medicine
              </button>
            }
          />
          <div className="panel">
            <div className="toolbar">
              <div className="searchbox">
                <Search size={16} />
                <input
                  placeholder="Search medicines…"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                />
              </div>
              <span className="muted">{filtered.length} medicines</span>
            </div>
            {table(
              [
                'Medicine',
                'Batch',
                'Company',
                'Expiry',
                'Stock (strips)',
                'Purchase',
                'MRP',
                'Status',
              ],
              filtered.map(i => [
                <b>{i.name}</b>,
                i.batch || '—',
                i.company || '—',
                i.expiry || '—',
                `${i.qty} strips`,
                money(i.price),
                money(i.mrp),
                expiryAlert(i.expiry)
                  ? status(expiryAlert(i.expiry)!.label, expiryAlert(i.expiry)!.kind)
                  : i.qty <= 10
                    ? status('Low stock', 'warning')
                    : status('In stock'),
              ])
            )}
          </div>
        </>
      );
    if (page === 'customers')
      return (
        <>
          <PageHead
            title="Customers"
            sub="Customer directory and purchase relationships."
            action={
              <button className="primary" onClick={() => openModal('customer')}>
                <Plus size={16} /> Add customer
              </button>
            }
          />
          <div className="panel">
            {table(
              ['Name', 'Phone', 'Email', 'Address'],
              customers.map(c => [
                c.name,
                c.phone || '—',
                c.email || '—',
                c.address || '—',
              ])
            )}
          </div>
        </>
      );
    if (page === 'suppliers')
      return (
        <>
          <PageHead
            title="Suppliers"
            sub="Manage distributors and supplier contacts."
            action={
              <button className="primary" onClick={() => openModal('supplier')}>
                <Plus size={16} /> Add supplier
              </button>
            }
          />
          <div className="panel">
            {table(
              ['Supplier', 'Contact', 'Email', 'GSTIN', 'Address'],
              suppliers.map(s => [
                s.name,
                s.phone || '—',
                s.email || '—',
                s.gstin || '—',
                s.address || '—',
              ])
            )}
          </div>
        </>
      );
    if (page === 'purchases')
      return (
        <>
          <PageHead
            title="Purchase entries"
            sub="Record incoming stock against supplier invoices."
            action={
              <button className="primary" onClick={() => openModal('purchase')}>
                <Plus size={16} /> Record purchase
              </button>
            }
          />
          <div className="panel">
            {table(
              [
                'Invoice',
                'Supplier',
                'Medicine',
                'Batch',
                'Quantity',
                'Cost',
                'Date',
              ],
              purchases.map(p => [
                p.invoiceNo,
                p.supplier,
                p.medicine,
                p.batch,
                p.qty,
                money(p.cost),
                p.date,
              ])
            )}
          </div>
        </>
      );
    if (page === 'reports')
      return (
        <>
          <PageHead
            title="Reports & analytics"
            sub="A clear view of sales and inventory performance."
          />
          <div className="metric-grid">
            <Metric
              label="Recorded sales"
              value={money(totalSales)}
              sub={sales.length + ' transactions'}
              icon={<CircleDollarSign />}
            />
            <Metric
              label="Purchase entries"
              value={String(purchases.length)}
              sub="Supplier invoices logged"
              icon={<Truck />}
            />
            <Metric
              label="Stock valuation"
              value={money(stockValue)}
              sub="Purchase-price estimate"
              icon={<Boxes />}
            />
            <Metric
              label="Expired batches"
              value={String(expired.length)}
              sub="Must be isolated from sale"
              icon={<CalendarClock />}
              warn
            />
          </div>
          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>Sales ledger</h3>
                <p>Recorded transactions</p>
              </div>
            </div>
            {table(
              [
                'Bill',
                'Customer',
                'Date',
                'Payment',
                'Subtotal',
                'Tax',
                'Discount',
                'Total',
              ],
              sales.map(s => [
                s.billNo || s.id,
                s.customer,
                s.date,
                s.payment,
                money(s.subtotal),
                money(s.tax),
                money(s.discount),
                money(s.total),
              ])
            )}
          </div>
        </>
      );
    if (page === 'team')
      return (
        <>
          <PageHead
            title="Team & access"
            sub="Invite staff and review pharmacy workspace roles."
            action={
              admin ? (
                <button className="primary" onClick={() => openModal('invite')}>
                  <Plus size={16} /> Invite staff
                </button>
              ) : null
            }
          />
          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>Team members</h3>
                <p>Owner and staff access is managed securely.</p>
              </div>
            </div>
            {table(
              ['Member', 'Email', 'Role'],
              team.map(t => [
                t.name || '—',
                t.email || '—',
                <span className="role-tag">{t.role}</span>,
              ])
            )}
            <div className="notice">
              <ShieldCheck size={18} />
              <span>
                The app owner is assigned automatically. Admins can invite
                staff; staff permissions are enforced by the server.
              </span>
            </div>
          </div>
        </>
      );
    return null;
  };
  return (
    <div className="app-shell">
      <aside className={'sidebar ' + (mobile ? 'open' : '')}>
        <div className="side-brand">
          <div className="brand-mark">
            <Stethoscope size={20} />
          </div>
          <div>
            <b>MedLedger</b>
            <span>PHARMACY WORKSPACE</span>
          </div>
          <button className="close-nav" onClick={() => setMobile(false)}>
            <X />
          </button>
        </div>
        <div className="shop-label">WORKSPACE</div>
        <nav>
          {nav.filter(n => admin || (n.id !== 'profit' && n.id !== 'reorder')).map(n => (
            <button
              key={n.id}
              className={page === n.id ? 'active' : ''}
              onClick={() => {
                setPage(n.id);
                setMobile(false);
                setQuery('');
              }}
            >
              <n.icon size={18} />
              {n.label}
              {n.id === 'medicines' && low.length > 0 && (
                <i className="nav-count">{low.length}</i>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">
              <ShieldCheck size={17} />
            </div>
            <b>Safe dispensing matters</b>
            <p>Keep batches traceable and check expiry before every sale.</p>
          </div>
          <div className="profile-row">
            <div className="avatar">
              {(user.name || user.email || 'P')[0].toUpperCase()}
            </div>
            <div className="profile-info">
              <b>{user.name || 'Pharmacy user'}</b>
              <span>{role || 'Staff'}</span>
            </div>
            <button className="icon-btn" onClick={logout} title="Sign out">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setMobile(true)}>
            <Menu />
          </button>
          <div className="crumb">
            Workspace <span>/</span>{' '}
            <b>{nav.find(n => n.id === page)?.label}</b>
          </div>
          <div className="top-actions">
            <span className="live-dot">● Workspace active</span>
            <div className="top-avatar">
              {(user.name || user.email || 'P')[0].toUpperCase()}
            </div>
          </div>
        </header>
        <div className="page-content">{content()}</div>
        <footer>
          MedLedger Pharmacy <span>·</span> Keep care, stock and records
          connected.
        </footer>
      </main>
      {toast && (
        <div className="toast">
          <Check size={17} />
          {toast}
        </div>
      )}
      {modal && (
        <div className="modal-backdrop" onClick={() => setModal('')}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <span className="eyebrow">WORKSPACE ENTRY</span>
                <h2>
                  {modal === 'medicine'
                    ? 'Add medicine'
                    : modal === 'customer'
                      ? 'Add customer'
                      : modal === 'supplier'
                        ? 'Add supplier'
                        : modal === 'purchase'
                          ? 'Record purchase'
                          : 'Invite team member'}
                </h2>
              </div>
              <button className="icon-btn" onClick={() => setModal('')}>
                <X />
              </button>
            </div>
            {modal === 'medicine' ? (
              <>
                <div className="camera-scan">
                  <input
                    id="medicine-camera-input"
                    className="camera-input"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      void scanMedicinePhoto(file);
                      e.currentTarget.value = '';
                    }}
                  />
                  <label className="camera-button" htmlFor="medicine-camera-input">
                    <span className="camera-symbol"><Activity size={19} /></span>
                    <span>
                      <b>{scanning ? 'Reading medicine label…' : 'Scan medicine with camera'}</b>
                      <small>{scanning ? 'AI is extracting visible label details' : 'Take a photo of the medicine strip, bottle or box'}</small>
                    </span>
                    <span className="camera-cta">{scanning ? 'Please wait' : 'Open camera'}</span>
                  </label>
                  <p>Medicine name, generic name, manufacturer, category, batch, expiry and printed MRP can be suggested from the photo. Check the details before saving; stock quantity and purchase price must be entered manually.</p>
                </div>
                <div className="form-grid">
                {field('Medicine name', 'name', 'e.g. Paracetamol 500 mg')}
                {field('Generic name', 'generic', 'Generic / molecule')}
                {field('Company', 'company', 'Manufacturer')}
                {field('Category', 'category', 'Tablet, syrup…')}
                {field('Batch number', 'batch', 'Batch ID')}
                {field('Expiry date', 'expiry', '', 'date')}
                {field('Stock quantity (strips)', 'qty', '0', 'number')}
                {field('Purchase price per strip (₹)', 'price', '0', 'number')}
                {field('MRP per strip (₹)', 'mrp', '0', 'number')}
                {field('GST %', 'gst', '0', 'number')}
                {field('Barcode', 'barcode', 'Optional barcode')}
                {field('Reorder level (strips)', 'reorderLevel', '10', 'number')}
                {field('Target stock (strips)', 'targetStock', '30', 'number')}
                </div>
              </>
            ) : modal === 'customer' ? (
              <div className="form-grid">
                {field('Customer name', 'name', 'Full name')}
                {field('Phone', 'phone', 'Mobile number')}
                {field('Email', 'email', 'Email', 'email')}
                {field('Address', 'address', 'Address')}
              </div>
            ) : modal === 'supplier' ? (
              <div className="form-grid">
                {field('Supplier name', 'name', 'Distributor')}
                {field('Phone', 'phone', 'Contact number')}
                {field('Email', 'email', 'Email', 'email')}
                {field('GSTIN', 'gstin', 'GST identification number')}
                {field('Address', 'address', 'Address')}
              </div>
            ) : modal === 'purchase' ? (
              <div className="form-grid">
                {field('Invoice number', 'invoiceNo', 'Supplier invoice')}
                {field('Supplier', 'supplier', 'Supplier name')}
                {field('Medicine name', 'medicine', 'Medicine name')}
                {field('Batch number', 'batch', 'Batch')}
                {field('Expiry date', 'expiry', '', 'date')}
                {field('Quantity received', 'qty', '0', 'number')}
                {field('Cost per unit (₹)', 'cost', '0', 'number')}
                {field('Purchase date', 'date', today, 'date')}
              </div>
            ) : (
              <div className="form-grid">
                {field('Staff email', 'email', 'staff@example.com', 'email')}
                <label className="field">
                  <span>Access role</span>
                  <select
                    value={form.role || 'staff'}
                    onChange={e => setForm({ ...form, role: e.target.value })}
                  >
                    <option value="staff">Staff</option>
                    <option value="admin">Admin</option>
                  </select>
                </label>
              </div>
            )}
            <div className="modal-actions">
              <button className="secondary" onClick={() => setModal('')}>
                Cancel
              </button>
              <button
                className="primary"
                disabled={saving || scanning}
                onClick={modal === 'invite' ? invite : save}
              >
                {saving
                  ? 'Saving…'
                  : modal === 'invite'
                    ? 'Send invitation'
                    : 'Save record'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
function Metric({
  label,
  value,
  sub,
  icon,
  warn = false,
}: {
  label: string;
  value: string;
  sub: string;
  icon: any;
  warn?: boolean;
}) {
  return (
    <div className="metric-card">
      <div className={'metric-icon ' + (warn ? 'warn' : '')}>{icon}</div>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{sub}</small>
    </div>
  );
}
function PageHead({
  title,
  sub,
  action,
}: {
  title: string;
  sub: string;
  action?: any;
}) {
  return (
    <div className="page-head">
      <div>
        <span className="eyebrow">PHARMACY OPERATIONS</span>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {action}
    </div>
  );
}
function Quick({
  icon,
  title,
  sub,
  onClick,
}: {
  icon: any;
  title: string;
  sub: string;
  onClick: () => void;
}) {
  return (
    <button className="quick-action" onClick={onClick}>
      <div>{icon}</div>
      <b>{title}</b>
      <span>{sub}</span>
    </button>
  );
}
export default App;
