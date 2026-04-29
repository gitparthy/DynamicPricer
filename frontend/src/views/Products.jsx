import { useState } from 'react';
import { useData, useToast, API } from '../App';
import { Plus, X, TrendingUp, TrendingDown, Zap } from 'lucide-react';

const fmt = n => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

function AddProductModal({ categories, onClose, onSaved }) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const submit = async e => {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData(e.target);
    const body = Object.fromEntries(fd);
    try {
      const res = await fetch(`${API}/products`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({
        name: body.name, category_id: parseInt(body.category_id),
        base_price: parseFloat(body.base_price), min_price: parseFloat(body.min_price),
        max_price: parseFloat(body.max_price), inventory: parseInt(body.inventory)
      })}).then(r=>r.json());
      if (res.status === 'success') { toast('Product added', 'success'); onSaved(); onClose(); }
      else toast(res.message, 'error');
    } catch { toast('Failed to add product', 'error'); }
    setSaving(false);
  };
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">Add Product</span>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={16}/></button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            <div className="form-group"><label className="form-label">Product Name</label><input name="name" className="form-input" required placeholder="e.g. iPhone 15 Pro"/></div>
            <div className="form-group"><label className="form-label">Category</label>
              <select name="category_id" className="form-select" required>
                {categories.map(c => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
              </select>
            </div>
            <div className="form-grid-2">
              <div className="form-group"><label className="form-label">Base Price (₹)</label><input name="base_price" type="number" step="0.01" className="form-input" required placeholder="999"/></div>
              <div className="form-group"><label className="form-label">Stock (units)</label><input name="inventory" type="number" className="form-input" required placeholder="50"/></div>
            </div>
            <div className="form-grid-2">
              <div className="form-group"><label className="form-label">Min Price (₹)</label><input name="min_price" type="number" step="0.01" className="form-input" required placeholder="799"/></div>
              <div className="form-group"><label className="form-label">Max Price (₹)</label><input name="max_price" type="number" step="0.01" className="form-input" required placeholder="1299"/></div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Add Product'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Products() {
  const { products, categories, refresh } = useData();
  const toast = useToast();
  const [showAdd, setShowAdd]     = useState(false);
  const [repricing, setRepricing] = useState({});
  const [localScores, setLocalScores] = useState({});

  const getScore = (pid, type) => localScores[`${pid}_${type}`] ?? null;

  const handleSlider = async (pid, type, val) => {
    setLocalScores(s => ({ ...s, [`${pid}_${type}`]: val }));
    const endpoint = type === 'demand' ? 'demand' : 'supply';
    await fetch(`${API}/metrics/${endpoint}/${pid}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [`${endpoint}_score`]: parseFloat(val) })
    });
  };

  const handleReprice = async (pid, name) => {
    setRepricing(r => ({ ...r, [pid]: true }));
    try {
      const res = await fetch(`${API}/pricing/run/${pid}`, { method: 'POST' }).then(r => r.json());
      if (res.status === 'success') {
        const d = res.data;
        const diff = d.new_price - d.old_price;
        toast(`${name}: ₹${fmt(d.old_price)} → ₹${fmt(d.new_price)} (${diff >= 0 ? '+' : ''}${fmt(diff)})`, 'success');
        refresh();
      } else toast(res.message, 'error');
    } catch { toast('Reprice failed', 'error'); }
    setRepricing(r => ({ ...r, [pid]: false }));
  };

  const handleDelete = async (pid, name) => {
    if (!confirm(`Archive "${name}"?`)) return;
    await fetch(`${API}/products/${pid}`, { method: 'DELETE' });
    toast(`${name} archived`, 'info');
    refresh();
  };

  const handleSell = async (p) => {
    const res = await fetch(`${API}/transactions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: 1, product_id: p.product_id, price_charged: p.current_price, quantity: 1 })
    }).then(r => r.json());
    if (res.status === 'success') { toast(`Sold 1x ${p.name} @ ₹${fmt(p.current_price)}`, 'success'); refresh(); }
    else toast(res.message, 'error');
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left"><h2>Products</h2><p>{products.length} active products</p></div>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}><Plus size={15}/> Add Product</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
        {products.map(p => {
          const dScore = getScore(p.product_id, 'demand') ?? parseFloat(p.demand_score || 50);
          const sScore = getScore(p.product_id, 'supply') ?? parseFloat(p.supply_score || 50);
          const stockClass = p.inventory <= 5 ? 'stock-crit' : p.inventory <= 15 ? 'stock-low' : 'stock-ok';
          const priceDiff  = parseFloat(p.current_price) - parseFloat(p.base_price);

          return (
            <div key={p.product_id} className="card product-card">
              <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
                <div>
                  <div style={{ fontSize:15, fontWeight:700 }}>{p.name}</div>
                  <span className="badge badge-indigo" style={{ marginTop:4 }}>{p.category_name}</span>
                </div>
                <div style={{ textAlign:'right' }}>
                  <div style={{ fontSize:20, fontWeight:800 }}>₹{fmt(p.current_price)}</div>
                  <div style={{ fontSize:11, color: priceDiff > 0 ? 'var(--green)' : priceDiff < 0 ? 'var(--red)' : 'var(--text-muted)', fontWeight:600, marginTop:2 }}>
                    {priceDiff > 0 ? <TrendingUp size={11} style={{display:'inline',marginRight:2}}/> : priceDiff < 0 ? <TrendingDown size={11} style={{display:'inline',marginRight:2}}/> : null}
                    Base ₹{fmt(p.base_price)}
                  </div>
                </div>
              </div>

              <div style={{ padding: '14px 20px', display:'flex', flexDirection:'column', gap:12, background:'rgba(0,0,0,0.15)' }}>
                <div className="metric-row">
                  <div className="metric-row-header">
                    <span className="metric-label">Demand Score</span>
                    <span className="metric-value" style={{ color:'var(--accent-light)' }}>{Math.round(dScore)}/100</span>
                  </div>
                  <input type="range" min="0" max="100" value={Math.round(dScore)}
                    style={{ accentColor:'var(--accent)' }}
                    onChange={e => handleSlider(p.product_id, 'demand', e.target.value)} />
                </div>
                <div className="metric-row">
                  <div className="metric-row-header">
                    <span className="metric-label">Supply Score</span>
                    <span className="metric-value" style={{ color:'var(--purple)' }}>{Math.round(sScore)}/100</span>
                  </div>
                  <input type="range" min="0" max="100" value={Math.round(sScore)}
                    style={{ accentColor:'var(--purple)' }}
                    onChange={e => handleSlider(p.product_id, 'supply', e.target.value)} />
                </div>
              </div>

              <div style={{ padding:'12px 20px', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <span className={`stock-dot ${stockClass}`}/>
                  <span style={{ fontSize:12, color:'var(--text-muted)' }}>{p.inventory} units · ₹{fmt(p.min_price)}–₹{fmt(p.max_price)}</span>
                </div>
                <div style={{ display:'flex', gap:6 }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => handleSell(p)} disabled={p.inventory < 1}>Sell 1</button>
                  <button className="btn btn-primary btn-sm" onClick={() => handleReprice(p.product_id, p.name)} disabled={repricing[p.product_id]}>
                    <Zap size={12}/>{repricing[p.product_id] ? '…' : 'Reprice'}
                  </button>
                  <button className="btn btn-danger btn-sm" onClick={() => handleDelete(p.product_id, p.name)}>✕</button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {products.length === 0 && <div className="card"><div className="empty-state"><p>No products found. Add one to get started.</p></div></div>}

      {showAdd && <AddProductModal categories={categories} onClose={() => setShowAdd(false)} onSaved={refresh}/>}
    </div>
  );
}
