import { useState, useEffect, useCallback, createContext, useContext } from 'react';
import { LayoutDashboard, Package, TrendingUp, ShoppingCart, Users, Target, History, Zap, X, CheckCircle, AlertCircle, Info } from 'lucide-react';
import Dashboard from './views/Dashboard';
import Products from './views/Products';
import Rules from './views/Rules';
import Transactions from './views/Transactions';
import UsersView from './views/UsersView';
import Competitors from './views/Competitors';
import PriceHistory from './views/PriceHistory';
import Engine from './views/Engine';

export const API = 'http://localhost:5001/api';

// ── Toast Context ──────────────────────────────────────────────────────────
const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);

// ── Global Data Context ────────────────────────────────────────────────────
export const DataCtx = createContext(null);
export const useData = () => useContext(DataCtx);

const NAV = [
  { id: 'dashboard',    label: 'Dashboard',        icon: LayoutDashboard },
  { id: 'products',     label: 'Products',          icon: Package },
  { id: 'rules',        label: 'Pricing Rules',     icon: TrendingUp },
  { id: 'engine',       label: 'Run Pricing',       icon: Zap },
  null,
  { id: 'transactions', label: 'Transactions',      icon: ShoppingCart },
  { id: 'users',        label: 'Users',             icon: Users },
  { id: 'competitors',  label: 'Competitor Prices', icon: Target },
  { id: 'history',      label: 'Price History',     icon: History },
];

const PAGE_META = {
  dashboard:    { title: 'Dashboard',        sub: 'Overview of your pricing engine' },
  products:     { title: 'Products',         sub: 'Manage inventory & reprice products' },
  rules:        { title: 'Pricing Rules',    sub: 'Configure dynamic pricing weights' },
  engine:       { title: 'Run Pricing',      sub: 'Execute repricing across products' },
  transactions: { title: 'Transactions',     sub: 'Sales history and revenue' },
  users:        { title: 'Users',            sub: 'Manage system users' },
  competitors:  { title: 'Competitor Prices',sub: 'Track competitor pricing data' },
  history:      { title: 'Price History',    sub: 'Log of all dynamic price changes' },
};

export default function App() {
  const [tab, setTab]         = useState('dashboard');
  const [toasts, setToasts]   = useState([]);
  const [products, setProducts]     = useState([]);
  const [categories, setCategories] = useState([]);
  const [users, setUsers]           = useState([]);
  const [roles, setRoles]           = useState([]);
  const [rules, setRules]           = useState([]);
  const [txns, setTxns]             = useState([]);
  const [competitors, setCompetitors] = useState([]);
  const [priceHistory, setPriceHistory] = useState([]);
  const [dashboard, setDashboard]   = useState(null);
  const [loading, setLoading]       = useState(true);

  const addToast = useCallback((msg, type = 'info') => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [dash, prod, cat, usr, rl, tx, comp, hist] = await Promise.all([
        fetch(`${API}/dashboard/summary`).then(r => r.json()),
        fetch(`${API}/products`).then(r => r.json()),
        fetch(`${API}/categories`).then(r => r.json()),
        fetch(`${API}/users`).then(r => r.json()),
        fetch(`${API}/rules`).then(r => r.json()),
        fetch(`${API}/transactions`).then(r => r.json()),
        fetch(`${API}/competitor-prices`).then(r => r.json()),
        fetch(`${API}/price-history`).then(r => r.json()),
      ]);
      setDashboard(dash.data);
      setProducts(prod.data  || []);
      setCategories(cat.data || []);
      setUsers(usr.data      || []);
      setRules(rl.data       || []);
      setTxns(tx.data        || []);
      setCompetitors(comp.data || []);
      setPriceHistory(hist.data || []);
    } catch (e) {
      addToast('Backend connection failed — is Flask running?', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => { refresh(); }, [refresh]);

  const dataCtx = { products, categories, users, roles, rules, txns, competitors, priceHistory, dashboard, refresh };

  const meta = PAGE_META[tab];
  const ToastIcon = { success: CheckCircle, error: AlertCircle, info: Info };

  if (loading) return (
    <div className="loading-screen">
      <div className="spinner" />
      <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Connecting to DynamicPricer…</p>
    </div>
  );

  return (
    <ToastCtx.Provider value={addToast}>
      <DataCtx.Provider value={dataCtx}>
        <div className="layout">

          {/* Sidebar */}
          <aside className="sidebar">
            <div className="sidebar-logo">
              <div className="logo-icon">DP</div>
              <div className="logo-text">
                <h1>DynamicPricer</h1>
                <p>Pricing Engine v2.0</p>
              </div>
            </div>

            <nav className="sidebar-nav">
              {NAV.map((item, i) => {
                if (item === null) return <div key={i} className="divider" style={{ margin: '6px 0' }} />;
                const Icon = item.icon;
                return (
                  <button key={item.id} className={`nav-item ${tab === item.id ? 'active' : ''}`} onClick={() => setTab(item.id)}>
                    <Icon size={16} className="nav-icon" />
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="sidebar-footer">
              <div className="sidebar-user">
                <div className="user-avatar">PK</div>
                <div className="user-info">
                  <div className="user-name">Parth Kochar</div>
                  <div className="user-role">Administrator</div>
                </div>
              </div>
            </div>
          </aside>

          {/* Main */}
          <div className="main-wrapper">
            <header className="topbar">
              <div className="topbar-left">
                <span className="page-title">{meta.title}</span>
                <span className="page-sub">{meta.sub}</span>
              </div>
              <div className="topbar-right">
                <button className="btn btn-secondary btn-sm" onClick={refresh}>↻ Refresh</button>
              </div>
            </header>

            <main className="main-content fade-in">
              {tab === 'dashboard'    && <Dashboard />}
              {tab === 'products'     && <Products />}
              {tab === 'rules'        && <Rules />}
              {tab === 'engine'       && <Engine />}
              {tab === 'transactions' && <Transactions />}
              {tab === 'users'        && <UsersView />}
              {tab === 'competitors'  && <Competitors />}
              {tab === 'history'      && <PriceHistory />}
            </main>
          </div>
        </div>

        {/* Toasts */}
        <div className="toast-container">
          {toasts.map(t => {
            const Icon = ToastIcon[t.type] || Info;
            return (
              <div key={t.id} className={`toast ${t.type}`}>
                <div className="toast-dot" />
                <Icon size={14} style={{ flexShrink: 0 }} />
                <span>{t.msg}</span>
                <button className="btn btn-ghost btn-icon btn-sm" style={{ marginLeft: 'auto', padding: 2 }} onClick={() => setToasts(ts => ts.filter(x => x.id !== t.id))}>
                  <X size={12} />
                </button>
              </div>
            );
          })}
        </div>
      </DataCtx.Provider>
    </ToastCtx.Provider>
  );
}
