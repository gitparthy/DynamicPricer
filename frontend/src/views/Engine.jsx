import { useState } from 'react';
import { useData, useToast, API } from '../App';
import { Zap, RefreshCw } from 'lucide-react';

const fmt = n => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export default function Engine() {
  const { products, rules, refresh } = useData();
  const toast = useToast();
  const [running, setRunning]       = useState(false);
  const [results, setResults]       = useState([]);
  const [repricing, setRepricing]   = useState({});

  const activeRule = rules.find(r => r.is_active);

  const runAll = async () => {
    setRunning(true); setResults([]);
    try {
      const res = await fetch(`${API}/pricing/run-all`, { method: 'POST' }).then(r => r.json());
      if (res.status === 'success') {
        setResults(res.data.results || []);
        toast(`Repriced ${res.data.products_updated} products`, 'success');
        refresh();
      } else toast(res.message, 'error');
    } catch { toast('Run failed — is Flask running?', 'error'); }
    setRunning(false);
  };

  const runOne = async (pid, name) => {
    setRepricing(r => ({ ...r, [pid]: true }));
    try {
      const res = await fetch(`${API}/pricing/run/${pid}`, { method: 'POST' }).then(r => r.json());
      if (res.status === 'success') {
        const d = res.data;
        toast(`${name}: ₹${fmt(d.old_price)} → ₹${fmt(d.new_price)}`, 'success');
        refresh();
      } else toast(res.message, 'error');
    } catch { toast('Failed', 'error'); }
    setRepricing(r => ({ ...r, [pid]: false }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Active Rule Info */}
      <div className="card">
        <div className="card-header"><span className="card-title">Active Pricing Rule</span></div>
        <div className="card-body">
          {activeRule ? (
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
              <div>
                <div style={{ fontSize:16, fontWeight:700 }}>{activeRule.rule_name}</div>
                <div style={{ fontSize:12, color:'var(--text-muted)', marginTop:4 }}>
                  Demand {activeRule.demand_weight}x · Supply {activeRule.supply_weight}x · Competitor {activeRule.competitor_weight}x · Inventory {activeRule.inventory_weight}x
                </div>
              </div>
              <span className="badge badge-green">Active</span>
            </div>
          ) : (
            <div style={{ color:'var(--red)', fontSize:13 }}>
              ⚠ No active pricing rule. Go to Pricing Rules and activate one first.
            </div>
          )}
        </div>
      </div>

      {/* Run All */}
      <div className="card">
        <div className="card-header"><span className="card-title">Reprice All Products</span></div>
        <div className="card-body" style={{ display:'flex', flexDirection:'column', gap:16 }}>
          <p style={{ fontSize:13, color:'var(--text-muted)', lineHeight:1.6 }}>
            Runs the pricing algorithm across all {products.length} active products using demand scores, supply scores, competitor data, and inventory levels. Results are logged to Price History.
          </p>
          <button className="btn btn-primary" style={{ alignSelf:'flex-start', gap:8, padding:'10px 24px', fontSize:14 }}
            onClick={runAll} disabled={running || !activeRule}>
            {running ? <><RefreshCw size={16} className="spin-icon"/> Running…</> : <><Zap size={16}/> Run Repricing Now</>}
          </button>

          {results.length > 0 && (
            <div style={{ marginTop:8 }}>
              <div style={{ fontSize:12, fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:10 }}>
                Results — {results.length} products updated
              </div>
              <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                {results.map(r => {
                  const diff = r.new_price - r.old_price;
                  return (
                    <div key={r.product_id} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'8px 12px', background:'var(--bg-base)', borderRadius:'var(--radius-md)', border:'1px solid var(--border)' }}>
                      <span style={{ fontSize:13, fontWeight:600 }}>{r.product_name}</span>
                      <div style={{ display:'flex', alignItems:'center', gap:16, fontSize:13 }}>
                        <span className="td-muted">₹{fmt(r.old_price)}</span>
                        <span style={{ color:'var(--text-muted)' }}>→</span>
                        <span style={{ fontWeight:700 }}>₹{fmt(r.new_price)}</span>
                        <span className={diff > 0 ? 'price-up' : diff < 0 ? 'price-down' : 'price-flat'} style={{ minWidth:70, textAlign:'right' }}>
                          {diff >= 0 ? '+' : ''}{fmt(diff)} ({r.change_pct >= 0 ? '+' : ''}{r.change_pct}%)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Per-product */}
      <div className="card">
        <div className="card-header"><span className="card-title">Reprice Individual Product</span></div>
        <div className="table-wrapper">
          <table>
            <thead><tr><th>Product</th><th>Category</th><th>Current Price</th><th>Stock</th><th>Demand</th><th>Supply</th><th></th></tr></thead>
            <tbody>
              {products.map(p => (
                <tr key={p.product_id}>
                  <td className="td-bold">{p.name}</td>
                  <td><span className="badge badge-indigo">{p.category_name}</span></td>
                  <td style={{ fontWeight:700 }}>₹{fmt(p.current_price)}</td>
                  <td>
                    <span className={`stock-dot ${p.inventory <= 5 ? 'stock-crit' : p.inventory <= 15 ? 'stock-low' : 'stock-ok'}`} style={{ marginRight:6 }}/>
                    {p.inventory}
                  </td>
                  <td><span className="badge badge-amber">{Math.round(parseFloat(p.demand_score || 50))}</span></td>
                  <td><span className="badge badge-blue">{Math.round(parseFloat(p.supply_score || 50))}</span></td>
                  <td>
                    <button className="btn btn-primary btn-sm" onClick={() => runOne(p.product_id, p.name)} disabled={repricing[p.product_id] || !activeRule}>
                      <Zap size={12}/> {repricing[p.product_id] ? '…' : 'Reprice'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <style>{`.spin-icon { animation: spin 1s linear infinite; }`}</style>
    </div>
  );
}
