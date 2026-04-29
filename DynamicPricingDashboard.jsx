import { useState, useEffect, useCallback } from "react";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";

const API_BASE = "http://localhost:5001/api";

const api = {
  async getDashboard() {
    const res = await fetch(`${API_BASE}/dashboard/summary`);
    const json = await res.json();
    return json.data;
  },
  async getProducts() {
    const res = await fetch(`${API_BASE}/products`);
    const json = await res.json();
    return json.data;
  },
  async runPricing(pid) {
    const res = await fetch(`${API_BASE}/pricing/run/${pid}`);
    const json = await res.json();
    return json.data;
  },
  async runAllPricing() {
    const res = await fetch(`${API_BASE}/pricing/run-all`, { method: "POST" });
    const json = await res.json();
    return json.data;
  },
  async getHistory(pid) {
    const res = await fetch(`${API_BASE}/pricing/history/${pid}`);
    const json = await res.json();
    return json.data;
  },
};

/* ── Helpers ─────────────────────────────────────────────────────────────── */
const fmt = (n) => `₹${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
const badge = (v) => v >= 70 ? "#22c55e" : v >= 40 ? "#f59e0b" : "#ef4444";
const stockColor = (s) => s <= 5 ? "#ef4444" : s <= 20 ? "#f59e0b" : "#22c55e";

/* ── Components ─────────────────────────────────────────────────────────────*/
const KPICard = ({ label, value, sub, accent }) => (
  <div style={{
    background: "#111827", border: `1px solid ${accent}33`,
    borderRadius: 12, padding: "20px 24px",
    borderLeft: `3px solid ${accent}`,
  }}>
    <div style={{ color: "#6b7280", fontSize: 11, fontFamily: "monospace", letterSpacing: 2, marginBottom: 6 }}>{label.toUpperCase()}</div>
    <div style={{ color: "#f9fafb", fontSize: 26, fontWeight: 700, fontFamily: "'DM Mono', monospace" }}>{value}</div>
    {sub && <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 4 }}>{sub}</div>}
  </div>
);

const Tag = ({ text, color }) => (
  <span style={{
    background: color + "22", color, border: `1px solid ${color}55`,
    borderRadius: 6, padding: "2px 8px", fontSize: 11, fontFamily: "monospace",
  }}>{text}</span>
);

/* ── Main Dashboard ──────────────────────────────────────────────────────── */
export default function DynamicPricingDashboard() {
  const [tab, setTab] = useState("dashboard");
  const [kpis, setKpis] = useState(null);
  const [products, setProducts] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedPid, setSelectedPid] = useState(null);
  const [loading, setLoading] = useState(false);
  const [runningId, setRunningId] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    api.getDashboard().then(setKpis);
    api.getProducts().then(p => { setProducts(p); setSelectedPid(p[0]?.product_id); });
  }, []);

  useEffect(() => {
    if (selectedPid) api.getHistory(selectedPid).then(setHistory);
  }, [selectedPid]);

  const handleRunPricing = async (pid) => {
    setRunningId(pid);
    const result = await api.runPricing(pid);
    setRunningId(null);
    if (result) {
      setProducts(prev => prev.map(p =>
        p.product_id === pid ? { ...p, base_price: result.new_price } : p
      ));
      showToast(`${result.product_name}: ₹${result.old_price.toLocaleString()} → ₹${result.new_price.toLocaleString()} (${result.change_pct >= 0 ? "+" : ""}${result.change_pct}%)`);
    }
  };

  const handleRunAll = async () => {
    setLoading(true);
    await api.runAllPricing();
    for (const p of products) {
      const res = await api.runPricing(p.product_id);
      if(res) {
          setProducts(prev => prev.map(p => p.product_id === res.product_id ? { ...p, base_price: res.new_price } : p));
      }
    }
    setLoading(false);
    showToast("All products repriced successfully.");
  };

  const historyChartData = history.map((h, i) => ({
    point: `T${i + 1}`,
    price: h.new_price,
    label: h.rule_applied,
  }));

  const barData = products.map(p => ({
    name: p.name.split(" ").slice(0, 2).join(" "),
    price: p.base_price,
    cost:  p.cost_price,
    margin: Math.round((p.base_price - p.cost_price) / p.base_price * 100),
  }));

  const S = {
    root: {
      minHeight: "100vh", background: "#030712",
      color: "#f1f5f9", fontFamily: "'Space Mono', 'DM Mono', monospace",
    },
    header: {
      background: "#0d1117", borderBottom: "1px solid #1f2937",
      padding: "16px 32px", display: "flex", alignItems: "center",
      justifyContent: "space-between",
    },
    logo: {
      display: "flex", alignItems: "center", gap: 10,
    },
    logoIcon: {
      width: 32, height: 32, background: "linear-gradient(135deg,#3b82f6,#8b5cf6)",
      borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: 16,
    },
    logoText: { fontSize: 18, fontWeight: 700, color: "#f1f5f9", letterSpacing: -0.5 },
    logoBadge: {
      background: "#1e3a5f", color: "#60a5fa", border: "1px solid #2563eb44",
      borderRadius: 6, padding: "2px 8px", fontSize: 10, letterSpacing: 1,
    },
    nav: { display: "flex", gap: 4 },
    navBtn: (active) => ({
      background: active ? "#1e3a5f" : "transparent",
      color: active ? "#60a5fa" : "#6b7280",
      border: active ? "1px solid #2563eb55" : "1px solid transparent",
      borderRadius: 8, padding: "6px 16px", fontSize: 12,
      cursor: "pointer", letterSpacing: 0.5, transition: "all .2s",
    }),
    runAllBtn: {
      background: loading ? "#1f2937" : "linear-gradient(135deg,#3b82f6,#8b5cf6)",
      color: loading ? "#6b7280" : "#fff",
      border: "none", borderRadius: 8, padding: "8px 20px",
      fontSize: 12, cursor: loading ? "not-allowed" : "pointer",
      fontFamily: "monospace", letterSpacing: 0.5,
      display: "flex", alignItems: "center", gap: 8,
    },
    main: { padding: "28px 32px" },
    grid2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 },
    grid4: { display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16, marginBottom: 28 },
    card: {
      background: "#0d1117", border: "1px solid #1f2937",
      borderRadius: 12, padding: 20, marginBottom: 20,
    },
    cardTitle: { color: "#9ca3af", fontSize: 11, letterSpacing: 2, marginBottom: 16, fontWeight: 600 },
    table: { width: "100%", borderCollapse: "collapse" },
    th: {
      color: "#6b7280", fontSize: 10, letterSpacing: 1.5, padding: "8px 12px",
      textAlign: "left", borderBottom: "1px solid #1f2937",
    },
    td: {
      padding: "12px 12px", borderBottom: "1px solid #111827",
      fontSize: 13, color: "#d1d5db",
    },
    priceBtn: (running) => ({
      background: running ? "#1f2937" : "#0f2d4a",
      color: running ? "#6b7280" : "#3b82f6",
      border: `1px solid ${running ? "#374151" : "#2563eb44"}`,
      borderRadius: 6, padding: "5px 14px", fontSize: 11,
      cursor: running ? "not-allowed" : "pointer", fontFamily: "monospace",
    }),
  };

  return (
    <div style={S.root}>
      {/* Toast */}
      {toast && (
        <div style={{
          position: "fixed", top: 20, right: 20, zIndex: 9999,
          background: toast.type === "success" ? "#052e16" : "#1c0a0a",
          color: toast.type === "success" ? "#4ade80" : "#f87171",
          border: `1px solid ${toast.type === "success" ? "#166534" : "#991b1b"}`,
          borderRadius: 10, padding: "12px 20px", fontSize: 12, maxWidth: 400,
          fontFamily: "monospace",
        }}>
          {toast.type === "success" ? "✔ " : "✘ "}{toast.msg}
        </div>
      )}

      {/* Header */}
      <header style={S.header}>
        <div style={S.logo}>
          <div style={S.logoIcon}>⚡</div>
          <span style={S.logoText}>DynamicPricer</span>
          <span style={S.logoBadge}>ENGINE v2.0</span>
        </div>
        <nav style={S.nav}>
          {["dashboard","products","history","rules"].map(t => (
            <button key={t} style={S.navBtn(tab === t)} onClick={() => setTab(t)}>
              {t.toUpperCase()}
            </button>
          ))}
        </nav>
        <button style={S.runAllBtn} onClick={handleRunAll} disabled={loading}>
          {loading ? "⟳  RUNNING..." : "▶  RUN ALL PRICES"}
        </button>
      </header>

      <main style={S.main}>
        {/* ── DASHBOARD TAB ────────────────────────────────────────────── */}
        {tab === "dashboard" && (
          <>
            <div style={S.grid4}>
              <KPICard label="Active Products"  value={kpis?.total_products ?? "—"}          sub="in catalog"           accent="#3b82f6" />
              <KPICard label="Avg Price"         value={kpis ? fmt(kpis.avg_price) : "—"}    sub="across all products"  accent="#8b5cf6" />
              <KPICard label="Low Stock Alerts"  value={kpis?.low_stock_count ?? "—"}         sub="need restocking"      accent="#f59e0b" />
              <KPICard label="Price Changes"     value={kpis?.price_changes_today ?? "—"}     sub="today"                accent="#22c55e" />
            </div>

            <div style={S.grid2}>
              {/* Bar chart */}
              <div style={S.card}>
                <div style={S.cardTitle}>PRICE vs COST — ALL PRODUCTS</div>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={barData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                    <XAxis dataKey="name" tick={{ fill: "#6b7280", fontSize: 10 }} />
                    <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
                    <Tooltip
                      contentStyle={{ background: "#111827", border: "1px solid #374151", borderRadius: 8 }}
                      labelStyle={{ color: "#d1d5db" }}
                      formatter={(v) => [`₹${v.toLocaleString("en-IN")}`, ""]}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="price" name="Selling Price" fill="#3b82f6" radius={[4,4,0,0]} />
                    <Bar dataKey="cost"  name="Cost Price"    fill="#374151" radius={[4,4,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Demand scores */}
              <div style={S.card}>
                <div style={S.cardTitle}>DEMAND SCORE BY PRODUCT</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 8 }}>
                  {products.map(p => (
                    <div key={p.product_id}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                        <span style={{ fontSize: 12, color: "#9ca3af" }}>{p.name}</span>
                        <span style={{ fontSize: 12, color: badge(p.demand_score), fontWeight: 700 }}>{p.demand_score}</span>
                      </div>
                      <div style={{ background: "#1f2937", borderRadius: 4, height: 6 }}>
                        <div style={{
                          background: badge(p.demand_score), height: 6,
                          borderRadius: 4, width: `${p.demand_score}%`,
                          transition: "width .5s ease",
                        }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Recent activity */}
            <div style={S.card}>
              <div style={S.cardTitle}>RECENT PRICING ACTIVITY</div>
              <table style={S.table}>
                <thead>
                  <tr>{["Product","Old Price","New Price","Change","Rule Applied","Time"].map(h => (
                    <th key={h} style={S.th}>{h}</th>
                  ))}</tr>
                </thead>
                <tbody>
                  {(kpis?.recent_activity || []).map((a, i) => {
                    const chg = a.new_price - a.old_price;
                    return (
                      <tr key={i} style={{ background: i % 2 ? "#0d1117" : "transparent" }}>
                        <td style={S.td}>{a.name}</td>
                        <td style={S.td}>{fmt(a.old_price)}</td>
                        <td style={{ ...S.td, fontWeight: 700 }}>{fmt(a.new_price)}</td>
                        <td style={{ ...S.td, color: chg >= 0 ? "#4ade80" : "#f87171" }}>
                          {chg >= 0 ? "+" : ""}{fmt(chg)}
                        </td>
                        <td style={S.td}><Tag text={a.rule_applied || "—"} color="#8b5cf6" /></td>
                        <td style={{ ...S.td, color: "#6b7280", fontSize: 11 }}>
                          {new Date(a.changed_at).toLocaleTimeString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ── PRODUCTS TAB ─────────────────────────────────────────────── */}
        {tab === "products" && (
          <div style={S.card}>
            <div style={S.cardTitle}>ALL PRODUCTS — LIVE PRICING CONTROL</div>
            <table style={S.table}>
              <thead>
                <tr>{["ID","Product","Category","Current Price","Cost","Margin","Stock","Demand","Competitor Avg","Action"].map(h => (
                  <th key={h} style={S.th}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {products.map((p, i) => {
                  const margin = Math.round((p.base_price - p.cost_price) / p.base_price * 100);
                  const running = runningId === p.product_id;
                  return (
                    <tr key={p.product_id} style={{ background: i % 2 ? "#060a12" : "transparent" }}>
                      <td style={{ ...S.td, color: "#6b7280" }}>#{p.product_id}</td>
                      <td style={{ ...S.td, fontWeight: 600, color: "#f1f5f9" }}>{p.name}</td>
                      <td style={S.td}><Tag text={p.category} color="#6366f1" /></td>
                      <td style={{ ...S.td, fontWeight: 700, color: "#60a5fa" }}>{fmt(p.base_price)}</td>
                      <td style={S.td}>{fmt(p.cost_price)}</td>
                      <td style={{ ...S.td, color: margin >= 30 ? "#4ade80" : margin >= 15 ? "#f59e0b" : "#f87171" }}>
                        {margin}%
                      </td>
                      <td style={{ ...S.td, color: stockColor(p.stock) }}>{p.stock}</td>
                      <td style={S.td}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <div style={{
                            width: 40, height: 6, background: "#1f2937", borderRadius: 4, overflow: "hidden",
                          }}>
                            <div style={{ width: `${p.demand_score}%`, height: "100%", background: badge(p.demand_score), borderRadius: 4 }} />
                          </div>
                          <span style={{ color: badge(p.demand_score), fontSize: 11 }}>{p.demand_score}</span>
                        </div>
                      </td>
                      <td style={S.td}>{p.avg_competitor_price ? fmt(p.avg_competitor_price) : "—"}</td>
                      <td style={S.td}>
                        <button
                          style={S.priceBtn(running)}
                          onClick={() => handleRunPricing(p.product_id)}
                          disabled={running}
                        >
                          {running ? "⟳ RUNNING" : "▶ REPRICE"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ── HISTORY TAB ──────────────────────────────────────────────── */}
        {tab === "history" && (
          <>
            <div style={{ marginBottom: 20, display: "flex", gap: 10, flexWrap: "wrap" }}>
              {products.map(p => (
                <button
                  key={p.product_id}
                  style={{
                    background: selectedPid === p.product_id ? "#1e3a5f" : "#111827",
                    color: selectedPid === p.product_id ? "#60a5fa" : "#6b7280",
                    border: `1px solid ${selectedPid === p.product_id ? "#2563eb55" : "#1f2937"}`,
                    borderRadius: 8, padding: "6px 14px", fontSize: 11,
                    cursor: "pointer", fontFamily: "monospace",
                  }}
                  onClick={() => setSelectedPid(p.product_id)}
                >
                  {p.name}
                </button>
              ))}
            </div>

            <div style={S.card}>
              <div style={S.cardTitle}>PRICE HISTORY — {products.find(p => p.product_id === selectedPid)?.name}</div>
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={historyChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="point" tick={{ fill: "#6b7280", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} tickFormatter={v => `₹${v.toLocaleString("en-IN")}`} />
                  <Tooltip
                    contentStyle={{ background: "#111827", border: "1px solid #374151", borderRadius: 8, fontSize: 12 }}
                    formatter={(v) => [`₹${v.toLocaleString("en-IN")}`, "Price"]}
                  />
                  <Line type="monotone" dataKey="price" stroke="#3b82f6" strokeWidth={2} dot={{ fill: "#3b82f6", r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div style={S.card}>
              <div style={S.cardTitle}>CHANGE LOG</div>
              <table style={S.table}>
                <thead>
                  <tr>{["Time","Old Price","New Price","Δ Change","Rules Applied"].map(h => (
                    <th key={h} style={S.th}>{h}</th>
                  ))}</tr>
                </thead>
                <tbody>
                  {history.map((h, i) => {
                    const delta = h.new_price - h.old_price;
                    return (
                      <tr key={i} style={{ background: i % 2 ? "#060a12" : "transparent" }}>
                        <td style={{ ...S.td, color: "#6b7280", fontSize: 11 }}>{h.changed_at}</td>
                        <td style={S.td}>{fmt(h.old_price)}</td>
                        <td style={{ ...S.td, fontWeight: 700 }}>{fmt(h.new_price)}</td>
                        <td style={{ ...S.td, color: delta >= 0 ? "#4ade80" : "#f87171" }}>
                          {delta >= 0 ? "▲ +" : "▼ "}{fmt(Math.abs(delta))}
                        </td>
                        <td style={S.td}><Tag text={h.rule_applied} color="#8b5cf6" /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ── RULES TAB ────────────────────────────────────────────────── */}
        {tab === "rules" && (
          <div style={S.card}>
            <div style={S.cardTitle}>ACTIVE PRICING RULES ENGINE</div>
            {[
              { name: "Demand-Based Rule", color: "#3b82f6", icon: "📈",
                desc: "Adjusts price ±7–15% based on real-time demand score (views, cart adds, purchases). High demand (>80) → +15%. Low demand (<20) → −10%." },
              { name: "Time-of-Day Rule", color: "#8b5cf6", icon: "🕐",
                desc: "Applies +8% peak-hour surcharge between 18:00–22:00 when shopping activity is highest. Reverts at off-peak hours." },
              { name: "Competitor Rule", color: "#f59e0b", icon: "🔍",
                desc: "Monitors average competitor prices scraped in last 24h. If our price is >5% above average → −5%. If >5% below → +3%." },
              { name: "Inventory Rule", color: "#ef4444", icon: "📦",
                desc: "Stock ≤5 → +12% scarcity premium. Stock ≤20 → +5% low-stock surcharge. Stock ≥200 → −5% clearance discount." },
            ].map(r => (
              <div key={r.name} style={{
                background: "#060a12", border: `1px solid ${r.color}33`,
                borderRadius: 10, padding: 18, marginBottom: 14,
                borderLeft: `3px solid ${r.color}`,
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                  <span style={{ fontSize: 20 }}>{r.icon}</span>
                  <span style={{ color: r.color, fontWeight: 700, fontSize: 14 }}>{r.name}</span>
                  <Tag text="ACTIVE" color="#22c55e" />
                </div>
                <p style={{ color: "#9ca3af", fontSize: 13, margin: 0, lineHeight: 1.6 }}>{r.desc}</p>
              </div>
            ))}

            <div style={{
              background: "#0a1628", border: "1px solid #1e3a5f",
              borderRadius: 10, padding: 16, marginTop: 20,
            }}>
              <div style={{ color: "#60a5fa", fontSize: 12, marginBottom: 8, fontWeight: 600 }}>
                ⚙ RULE PRIORITY ORDER
              </div>
              <div style={{ color: "#9ca3af", fontSize: 12, lineHeight: 2, fontFamily: "monospace" }}>
                1. Inventory Rule (highest urgency)<br/>
                2. Demand-Based Rule<br/>
                3. Time-of-Day Rule<br/>
                4. Competitor Rule<br/>
                <span style={{ color: "#6b7280" }}>All adjustments are additive. Final price is clamped between min_price and max_price from pricing_rules table.</span>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
