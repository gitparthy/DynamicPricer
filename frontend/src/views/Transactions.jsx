import { useState } from 'react';
import { useData, useToast, API } from '../App';
import { Plus, X } from 'lucide-react';

const fmt = n => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

function AddTxnModal({ products, users, onClose, onSaved }) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [selPid, setSelPid] = useState(products[0]?.product_id || '');

  const selProduct = products.find(p => p.product_id === parseInt(selPid));

  const submit = async e => {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData(e.target);
    try {
      const res = await fetch(`${API}/transactions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: parseInt(fd.get('user_id')),
          product_id: parseInt(fd.get('product_id')),
          price_charged: parseFloat(fd.get('price_charged')),
          quantity: parseInt(fd.get('quantity'))
        })
      }).then(r => r.json());
      if (res.status === 'success') { toast('Transaction recorded', 'success'); onSaved(); onClose(); }
      else toast(res.message, 'error');
    } catch { toast('Failed', 'error'); }
    setSaving(false);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">Record Transaction</span>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={16}/></button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Customer</label>
              <select name="user_id" className="form-select">
                {users.map(u => <option key={u.user_id} value={u.user_id}>{u.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Product</label>
              <select name="product_id" className="form-select" value={selPid} onChange={e => setSelPid(e.target.value)}>
                {products.map(p => <option key={p.product_id} value={p.product_id}>{p.name} (Stock: {p.inventory})</option>)}
              </select>
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Price Charged (₹)</label>
                <input name="price_charged" type="number" step="0.01" className="form-input" required
                  defaultValue={selProduct ? parseFloat(selProduct.current_price).toFixed(2) : ''}
                  key={selPid}/>
              </div>
              <div className="form-group">
                <label className="form-label">Quantity</label>
                <input name="quantity" type="number" min="1" max={selProduct?.inventory || 999} className="form-input" required defaultValue="1"/>
              </div>
            </div>
            {selProduct && (
              <div style={{ padding:'8px 12px', background:'var(--accent-dim)', borderRadius:'var(--radius-md)', fontSize:12, color:'var(--accent-light)' }}>
                Current price: ₹{fmt(selProduct.current_price)} · Available: {selProduct.inventory} units
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Record Sale'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Transactions() {
  const { txns, products, users, refresh } = useData();
  const [showAdd, setShowAdd] = useState(false);

  const total = txns.reduce((s, t) => s + parseFloat(t.price_charged) * parseInt(t.quantity), 0);

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left">
          <h2>Transactions</h2>
          <p>{txns.length} sales · Total revenue: ₹{fmt(total)}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}><Plus size={15}/> Record Sale</button>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Customer</th>
                <th>Product</th>
                <th>Price</th>
                <th>Qty</th>
                <th>Revenue</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {txns.map(t => (
                <tr key={t.txn_id}>
                  <td className="td-muted">#{t.txn_id}</td>
                  <td className="td-bold">{t.user_name}</td>
                  <td>{t.product_name}</td>
                  <td style={{ fontWeight:700 }}>₹{fmt(t.price_charged)}</td>
                  <td><span className="badge badge-muted">{t.quantity}</span></td>
                  <td style={{ color:'var(--green)', fontWeight:700 }}>₹{fmt(parseFloat(t.price_charged) * parseInt(t.quantity))}</td>
                  <td className="td-muted">{new Date(t.txn_time).toLocaleString('en-IN', { dateStyle:'short', timeStyle:'short' })}</td>
                </tr>
              ))}
              {txns.length === 0 && <tr><td colSpan={7}><div className="empty-state"><p>No transactions recorded yet.</p></div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && <AddTxnModal products={products} users={users} onClose={() => setShowAdd(false)} onSaved={refresh}/>}
    </div>
  );
}
