import { useState } from 'react';
import { useData, API } from '../App';

const fmt = n => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export default function PriceHistory() {
  const { priceHistory, products } = useData();
  const [filterPid, setFilterPid] = useState('');

  const filtered = filterPid
    ? priceHistory.filter(h => h.product_id === parseInt(filterPid))
    : priceHistory;

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left"><h2>Price History</h2><p>{filtered.length} pricing events logged</p></div>
        <select className="form-select" style={{ width: 220 }} value={filterPid} onChange={e => setFilterPid(e.target.value)}>
          <option value="">All Products</option>
          {products.map(p => <option key={p.product_id} value={p.product_id}>{p.name}</option>)}
        </select>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Old Price</th>
                <th>New Price</th>
                <th>Change</th>
                <th>Demand Score</th>
                <th>Supply Score</th>
                <th>Comp Avg</th>
                <th>Factors (D/S/C/I)</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(h => {
                const diff = parseFloat(h.new_price) - parseFloat(h.old_price);
                const pct  = parseFloat(h.old_price) ? (diff / parseFloat(h.old_price) * 100).toFixed(2) : 0;
                return (
                  <tr key={h.log_id}>
                    <td className="td-bold">{h.product_name}</td>
                    <td className="td-muted">₹{fmt(h.old_price)}</td>
                    <td style={{ fontWeight:700 }}>₹{fmt(h.new_price)}</td>
                    <td>
                      <span className={diff > 0 ? 'price-up' : diff < 0 ? 'price-down' : 'price-flat'}>
                        {diff >= 0 ? '+' : ''}{fmt(diff)} ({diff >= 0 ? '+' : ''}{pct}%)
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${parseFloat(h.demand_score) >= 70 ? 'badge-red' : parseFloat(h.demand_score) >= 50 ? 'badge-amber' : 'badge-green'}`}>
                        {h.demand_score ?? '—'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${parseFloat(h.supply_score) <= 30 ? 'badge-red' : parseFloat(h.supply_score) <= 50 ? 'badge-amber' : 'badge-green'}`}>
                        {h.supply_score ?? '—'}
                      </span>
                    </td>
                    <td className="td-muted">{h.competitor_avg ? `₹${fmt(h.competitor_avg)}` : '—'}</td>
                    <td className="td-mono" style={{ fontSize:11 }}>
                      {[h.demand_factor, h.supply_factor, h.competitor_factor, h.inventory_factor]
                        .map(f => (f >= 0 ? '+' : '') + parseFloat(f || 0).toFixed(3))
                        .join(' / ')}
                    </td>
                    <td className="td-muted">{new Date(h.created_at).toLocaleString('en-IN', { dateStyle:'short', timeStyle:'short' })}</td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={9}><div className="empty-state"><p>No pricing runs recorded yet. Go to "Run Pricing" to start.</p></div></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
