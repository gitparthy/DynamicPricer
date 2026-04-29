import { useState } from 'react';
import { useData, useToast, API } from '../App';
import { Plus, X, Trash2 } from 'lucide-react';

const fmt = n => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

function AddCompModal({ products, onClose, onSaved }) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const submit = async e => {
    e.preventDefault(); setSaving(true);
    const fd = new FormData(e.target);
    try {
      const res = await fetch(`${API}/competitor-prices`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product_id: parseInt(fd.get('product_id')), competitor_name: fd.get('competitor_name'), competitor_price: parseFloat(fd.get('competitor_price')) })
      }).then(r => r.json());
      if (res.status === 'success') { toast('Competitor price added', 'success'); onSaved(); onClose(); }
      else toast(res.message, 'error');
    } catch { toast('Failed', 'error'); }
    setSaving(false);
  };
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">Add Competitor Price</span>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={16}/></button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Product</label>
              <select name="product_id" className="form-select" required>
                {products.map(p => <option key={p.product_id} value={p.product_id}>{p.name} (our price: ₹{fmt(p.current_price)})</option>)}
              </select>
            </div>
            <div className="form-grid-2">
              <div className="form-group"><label className="form-label">Competitor</label><input name="competitor_name" className="form-input" required placeholder="Amazon"/></div>
              <div className="form-group"><label className="form-label">Price (₹)</label><input name="competitor_price" type="number" step="0.01" className="form-input" required placeholder="1049"/></div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Add'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Competitors() {
  const { competitors, products, refresh } = useData();
  const toast = useToast();
  const [showAdd, setShowAdd] = useState(false);

  const del = async (cid) => {
    await fetch(`${API}/competitor-prices/${cid}`, { method: 'DELETE' });
    toast('Entry removed', 'info'); refresh();
  };

  const ourPrice = pid => { const p = products.find(x => x.product_id === pid); return p ? parseFloat(p.current_price) : 0; };

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left"><h2>Competitor Prices</h2><p>Used by the engine to align prices with the market</p></div>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}><Plus size={15}/> Add Entry</button>
      </div>
      <div className="card">
        <div className="table-wrapper">
          <table>
            <thead><tr><th>Product</th><th>Competitor</th><th>Their Price</th><th>Our Price</th><th>Difference</th><th>Date</th><th></th></tr></thead>
            <tbody>
              {competitors.map(c => {
                const ours = ourPrice(c.product_id);
                const diff = parseFloat(c.competitor_price) - ours;
                const pct  = ours ? ((diff / ours) * 100).toFixed(1) : 0;
                return (
                  <tr key={c.comp_id}>
                    <td className="td-bold">{c.product_name}</td>
                    <td><span className="badge badge-blue">{c.competitor_name}</span></td>
                    <td style={{ fontWeight:700 }}>₹{fmt(c.competitor_price)}</td>
                    <td className="td-muted">₹{fmt(ours)}</td>
                    <td><span className={diff > 0 ? 'price-up' : diff < 0 ? 'price-down' : 'price-flat'}>{diff >= 0 ? '+' : ''}{fmt(diff)} ({diff >= 0 ? '+' : ''}{pct}%)</span></td>
                    <td className="td-muted">{new Date(c.recorded_at).toLocaleDateString('en-IN')}</td>
                    <td><button className="btn btn-ghost btn-icon btn-sm" onClick={() => del(c.comp_id)}><Trash2 size={13} style={{ color:'var(--red)' }}/></button></td>
                  </tr>
                );
              })}
              {competitors.length === 0 && <tr><td colSpan={7}><div className="empty-state"><p>No competitor prices added yet.</p></div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      {showAdd && <AddCompModal products={products} onClose={() => setShowAdd(false)} onSaved={refresh}/>}
    </div>
  );
}
