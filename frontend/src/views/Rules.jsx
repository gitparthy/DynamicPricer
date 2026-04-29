import { useState } from 'react';
import { useData, useToast, API } from '../App';
import { Plus, X, CheckCircle } from 'lucide-react';

function AddRuleModal({ onClose, onSaved }) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [weights, setWeights] = useState({ demand_weight: 0.50, supply_weight: 0.20, competitor_weight: 0.30, inventory_weight: 0.10 });

  const submit = async e => {
    e.preventDefault();
    setSaving(true);
    const fd = new FormData(e.target);
    try {
      const res = await fetch(`${API}/rules`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rule_name: fd.get('rule_name'), ...weights })
      }).then(r => r.json());
      if (res.status === 'success') { toast('Rule created & activated', 'success'); onSaved(); onClose(); }
      else toast(res.message, 'error');
    } catch { toast('Failed', 'error'); }
    setSaving(false);
  };

  const W = ({ name, label, color }) => (
    <div className="form-group">
      <div style={{ display:'flex', justifyContent:'space-between' }}>
        <label className="form-label">{label}</label>
        <span style={{ fontSize:12, fontWeight:700, color }}>{weights[name].toFixed(2)}</span>
      </div>
      <input type="range" min="0" max="1" step="0.05" value={weights[name]}
        style={{ accentColor: color }}
        onChange={e => setWeights(w => ({ ...w, [name]: parseFloat(e.target.value) }))}/>
    </div>
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">New Pricing Rule</span>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={16}/></button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Rule Name</label>
              <input name="rule_name" className="form-input" required placeholder="e.g. Aggressive Growth"/>
            </div>
            <div style={{ padding:'12px 0', fontSize:12, color:'var(--text-muted)' }}>
              Adjust weights below. Higher weight = stronger influence on final price.
            </div>
            <W name="demand_weight"     label="Demand Weight"     color="var(--accent)"/>
            <W name="supply_weight"     label="Supply Weight"     color="var(--purple)"/>
            <W name="competitor_weight" label="Competitor Weight" color="var(--green)"/>
            <W name="inventory_weight"  label="Inventory Weight"  color="var(--amber)"/>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Create & Activate'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function WeightBar({ label, value, color }) {
  return (
    <div className="weight-bar-row">
      <span className="weight-bar-label">{label}</span>
      <div className="weight-bar-track">
        <div className="weight-bar-fill" style={{ width: `${value * 100}%`, background: color }}/>
      </div>
      <span className="weight-bar-val">{parseFloat(value).toFixed(2)}</span>
    </div>
  );
}

export default function Rules() {
  const { rules, refresh } = useData();
  const toast = useToast();
  const [showAdd, setShowAdd] = useState(false);

  const activate = async (rid) => {
    const res = await fetch(`${API}/rules/${rid}/activate`, { method: 'POST' }).then(r => r.json());
    if (res.status === 'success') { toast('Rule activated', 'success'); refresh(); }
  };

  const del = async (rid) => {
    if (!confirm('Delete this rule?')) return;
    await fetch(`${API}/rules/${rid}`, { method: 'DELETE' });
    toast('Rule deleted', 'info');
    refresh();
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-header-left"><h2>Pricing Rules</h2><p>Only one rule is active at a time</p></div>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}><Plus size={15}/> New Rule</button>
      </div>

      <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
        {rules.map(r => (
          <div key={r.rule_id} className="card" style={{ borderColor: r.is_active ? 'var(--accent)' : 'var(--border)' }}>
            <div style={{ padding:'16px 20px', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
              <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                {r.is_active
                  ? <span className="badge badge-green"><CheckCircle size={10} style={{marginRight:4}}/> Active</span>
                  : <span className="badge badge-muted">Inactive</span>}
                <span style={{ fontSize:15, fontWeight:700 }}>{r.rule_name}</span>
                <span style={{ fontSize:11, color:'var(--text-muted)' }}>#{r.rule_id} · {new Date(r.created_at).toLocaleDateString()}</span>
              </div>
              <div style={{ display:'flex', gap:8 }}>
                {!r.is_active && <button className="btn btn-success btn-sm" onClick={() => activate(r.rule_id)}>Activate</button>}
                <button className="btn btn-danger btn-sm" onClick={() => del(r.rule_id)}>Delete</button>
              </div>
            </div>
            <div style={{ padding:'0 20px 16px', display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
              <div className="weight-bar-wrapper">
                <WeightBar label="Demand"     value={r.demand_weight}     color="var(--accent)"/>
                <WeightBar label="Supply"     value={r.supply_weight}     color="var(--purple)"/>
                <WeightBar label="Competitor" value={r.competitor_weight} color="var(--green)"/>
                <WeightBar label="Inventory"  value={r.inventory_weight}  color="var(--amber)"/>
              </div>
              <div style={{ padding:'12px 16px', background:'var(--bg-base)', borderRadius:'var(--radius-md)', fontSize:12, color:'var(--text-muted)', lineHeight:1.7 }}>
                <strong style={{ color:'var(--text-primary)', display:'block', marginBottom:6 }}>How it works</strong>
                Demand &gt; 50 → price up · Demand &lt; 50 → price down<br/>
                Supply &gt; 50 → price down · Supply &lt; 50 → price up<br/>
                Competitor avg → nudge price toward market<br/>
                Stock &lt; 10 → urgency surcharge
              </div>
            </div>
          </div>
        ))}
        {rules.length === 0 && <div className="card"><div className="empty-state"><p>No rules defined. Create one to start dynamic pricing.</p></div></div>}
      </div>

      {showAdd && <AddRuleModal onClose={() => setShowAdd(false)} onSaved={refresh}/>}
    </div>
  );
}
