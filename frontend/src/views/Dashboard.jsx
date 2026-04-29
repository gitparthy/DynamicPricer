import { useData } from '../App';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { TrendingUp, ShoppingCart, Package, AlertTriangle, DollarSign, BarChart3 } from 'lucide-react';

const fmt = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

function KPI({ label, value, icon: Icon, iconClass, sub }) {
  return (
    <div className="kpi-card">
      <div>
        <div className="kpi-label">{label}</div>
        <div className="kpi-value">{value}</div>
        {sub && <div className="kpi-trend">{sub}</div>}
      </div>
      <div className={`kpi-icon ${iconClass}`}><Icon size={18} /></div>
    </div>
  );
}

export default function Dashboard() {
  const { dashboard } = useData();
  const kpis = dashboard?.kpis || {};

  const chartStyle = {
    background: 'transparent', border: '1px solid var(--border)',
    borderRadius: 8, padding: '8px 12px', color: 'var(--text-primary)', fontSize: 12
  };

  return (
    <div>
      <div className="kpi-grid">
        <KPI label="Total Revenue"   value={`₹${fmt(kpis.revenue)}`}       icon={DollarSign} iconClass="green"  />
        <KPI label="Avg Price"       value={`₹${fmt(kpis.avg_price)}`}      icon={BarChart3}  iconClass="indigo" />
        <KPI label="Total Sales"     value={fmt(kpis.sales_count)}           icon={ShoppingCart} iconClass="blue" />
        <KPI label="Products"        value={kpis.products_count || 0}        icon={Package}    iconClass="purple" />
      </div>

      {kpis.low_stock > 0 && (
        <div style={{ display:'flex', alignItems:'center', gap:8, padding:'10px 14px', background:'var(--amber-dim)', border:'1px solid var(--amber)', borderRadius:'var(--radius-md)', marginBottom:16, fontSize:13, color:'var(--amber)' }}>
          <AlertTriangle size={15} />
          <strong>{kpis.low_stock} product{kpis.low_stock > 1 ? 's' : ''}</strong>&nbsp;with low stock (&lt;10 units)
        </div>
      )}

      <div className="dash-grid" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-header"><span className="card-title">Revenue Over Time</span></div>
          <div className="card-body" style={{ height: 280 }}>
            {(dashboard?.revenue_chart || []).length === 0
              ? <div className="empty-state"><p>No transaction data yet</p></div>
              : <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dashboard.revenue_chart}>
                    <defs>
                      <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false}/>
                    <XAxis dataKey="day"     stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false}/>
                    <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={v=>`₹${(v/1000).toFixed(0)}k`}/>
                    <Tooltip contentStyle={chartStyle}/>
                    <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2} fill="url(#rev)"/>
                  </AreaChart>
                </ResponsiveContainer>
            }
          </div>
        </div>

        <div className="card">
          <div className="card-header"><span className="card-title">Recent Price Changes</span></div>
          <div className="card-body" style={{ padding: 0 }}>
            {(dashboard?.recent_logs || []).length === 0
              ? <div className="empty-state"><p>No pricing runs yet</p></div>
              : (dashboard.recent_logs).slice(0,8).map((l, i) => {
                  const diff = parseFloat(l.new_price) - parseFloat(l.old_price);
                  return (
                    <div key={i} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 16px', borderBottom:'1px solid var(--border)' }}>
                      <div>
                        <div style={{ fontSize:13, fontWeight:600, color:'var(--text-primary)' }}>{l.product_name}</div>
                        <div style={{ fontSize:11, color:'var(--text-muted)' }}>{new Date(l.created_at).toLocaleString('en-IN', { dateStyle:'short', timeStyle:'short' })}</div>
                      </div>
                      <div style={{ textAlign:'right' }}>
                        <div style={{ fontSize:13, fontWeight:700, color: diff > 0 ? 'var(--green)' : diff < 0 ? 'var(--red)' : 'var(--text-muted)' }}>
                          ₹{fmt(l.new_price)}
                        </div>
                        <div style={{ fontSize:11, color: diff > 0 ? 'var(--green)' : 'var(--red)' }}>
                          {diff > 0 ? '+' : ''}{fmt(diff)}
                        </div>
                      </div>
                    </div>
                  );
                })
            }
          </div>
        </div>
      </div>

      <div className="dash-grid-3">
        <div className="card">
          <div className="card-header"><span className="card-title">Top Products by Revenue</span></div>
          <div className="card-body" style={{ height: 220 }}>
            {(dashboard?.top_products || []).length === 0
              ? <div className="empty-state"><p>No data yet</p></div>
              : <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dashboard.top_products} layout="vertical">
                    <XAxis type="number" stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={v=>`₹${(v/1000).toFixed(0)}k`}/>
                    <YAxis type="category" dataKey="name" stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} width={100}/>
                    <Tooltip contentStyle={chartStyle}/>
                    <Bar dataKey="revenue" fill="#6366f1" radius={[0,4,4,0]}/>
                  </BarChart>
                </ResponsiveContainer>
            }
          </div>
        </div>

        <div className="card">
          <div className="card-header"><span className="card-title">Low Stock Alerts</span></div>
          <div className="card-body" style={{ padding: 0 }}>
            {(dashboard?.low_stock_items || []).length === 0
              ? <div className="empty-state"><p>All products well-stocked</p></div>
              : (dashboard.low_stock_items).map((p, i) => (
                  <div key={i} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 16px', borderBottom:'1px solid var(--border)' }}>
                    <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                      <span className={`stock-dot ${p.inventory <= 5 ? 'stock-crit' : 'stock-low'}`}/>
                      <span style={{ fontSize:13 }}>{p.name}</span>
                    </div>
                    <span style={{ fontSize:12, fontWeight:700, color: p.inventory <= 5 ? 'var(--red)' : 'var(--amber)' }}>{p.inventory} left</span>
                  </div>
                ))
            }
          </div>
        </div>

        <div className="card">
          <div className="card-header"><span className="card-title">Quick Stats</span></div>
          <div className="card-body" style={{ display:'flex', flexDirection:'column', gap:16 }}>
            {[
              { label:'Total Products',   val: kpis.products_count || 0 },
              { label:'Total Sales',      val: kpis.sales_count || 0 },
              { label:'Low Stock Items',  val: kpis.low_stock || 0 },
              { label:'Avg Current Price',val: `₹${fmt(kpis.avg_price)}` },
            ].map(({ label, val }) => (
              <div key={label} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 0', borderBottom:'1px solid var(--border)' }}>
                <span style={{ fontSize:13, color:'var(--text-muted)' }}>{label}</span>
                <span style={{ fontSize:15, fontWeight:800, color:'var(--text-primary)' }}>{val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
