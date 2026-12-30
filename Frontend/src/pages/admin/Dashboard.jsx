import { Link } from "react-router-dom";
import { api, money } from "../../api.js";
import { Card, useLoad } from "../../ui.jsx";
import AccountMenu from "../../components/AccountMenu.jsx";

export default function AdminDashboard() {
  const { data, err, reload } = useLoad(() => api("/admin/stats"), [], 20000);

  return (
    <main className="wrap">
      {/* HEADER */}
      <header style={{
        display: "flex", justifyContent: "space-between",
        alignItems: "center", marginBottom: 24, gap: 12, flexWrap: "wrap",
      }}>
        <div>
          <h1 style={{ margin: 0 }}>Admin Dashboard</h1>
          <p className="muted small" style={{ margin: "4px 0 0" }}>
            Platform overview — real-time data
          </p>
        </div>
        <AccountMenu />
      </header>

      {err && <p className="msg bad">{err}</p>}

      {!data && (
        <div className="page-loader"><div className="spinner" /></div>
      )}

      {data && (
        <>
          {/* ALERTS */}
          {(data.pendingKYC > 0 || data.pendingPayouts > 0) && (
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: 12, marginBottom: 20,
            }}>
              {data.pendingKYC > 0 && (
                <AlertCard
                  type="warn"
                  title={`${data.pendingKYC} KYC submission${data.pendingKYC > 1 ? "s" : ""} pending`}
                  message="Review and approve to unlock new merchants & drivers."
                  cta="Review KYC"
                  to="/admin/kyc"
                />
              )}
              {data.pendingPayouts > 0 && (
                <AlertCard
                  type="warn"
                  title={`${data.pendingPayouts} payout request${data.pendingPayouts > 1 ? "s" : ""} waiting`}
                  message="Merchants and drivers are waiting for their funds."
                  cta="Process payouts"
                  to="/admin/payouts"
                />
              )}
            </div>
          )}

          {/* PRIMARY STATS */}
          <div className="stats" style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 14, marginBottom: 16,
          }}>
            <StatBig
              label="Total Revenue"
              value={money(data.revenue.total)}
              sub={`${money(data.revenue.today)} today`}
              accent="#12b76a"
            />
            <StatBig
              label="Total Users"
              value={data.users.total.toLocaleString()}
              sub={`${data.users.byRole.CUSTOMER || 0} customers · ${data.users.byRole.MERCHANT || 0} merchants · ${data.users.byRole.DRIVER || 0} drivers`}
            />
            <StatBig
              label="Orders"
              value={data.orders.total.toLocaleString()}
              sub={`${data.orders.today} today · ${data.orders.week} this week`}
            />
            <StatBig
              label="Products"
              value={data.products.toLocaleString()}
              sub="Active listings"
            />
          </div>

          {/* QUICK ACTIONS */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 14, marginBottom: 24,
          }}>
            <ActionCard
              to="/admin/users"
              title="Users"
              desc="Manage customer, merchant & driver accounts"
              count={data.users.total}
              icon="users"
            />
            <ActionCard
              to="/admin/kyc"
              title="KYC Review"
              desc="Approve or reject pending verifications"
              count={data.pendingKYC}
              icon="shield"
              highlight={data.pendingKYC > 0}
            />
            <ActionCard
              to="/admin/orders"
              title="Orders"
              desc="View all platform orders"
              count={data.orders.total}
              icon="bag"
            />
            <ActionCard
              to="/admin/payouts"
              title="Payouts"
              desc="Process merchant & driver withdrawals"
              count={data.pendingPayouts}
              icon="wallet"
              highlight={data.pendingPayouts > 0}
            />
          </div>

          {/* RECENT ORDERS */}
          <div className="card2">
            <header style={{
              display: "flex", justifyContent: "space-between",
              alignItems: "center", marginBottom: 14,
            }}>
              <h3 style={{ margin: 0 }}>Recent orders</h3>
              <Link to="/admin/orders" className="link">View all →</Link>
            </header>

            {data.recentOrders.length === 0 ? (
              <p className="muted">No orders yet.</p>
            ) : (
              <div className="stack">
                {data.recentOrders.map((o) => (
                  <div key={o.id} style={{
                    display: "flex", justifyContent: "space-between",
                    alignItems: "center", padding: "10px 0",
                    borderBottom: "1px solid var(--ln)", gap: 12, flexWrap: "wrap",
                  }}>
                    <div style={{ minWidth: 200 }}>
                      <b>#{o.id.slice(0, 8).toUpperCase()}</b>
                      <div className="muted small">
                        {o.customer?.phone || "—"} → {o.merchantProfile?.storeName || "Merchant"}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <b>{money(o.totalAmount)}</b>
                      <div>
                        <span className={`badge s-${o.status.toLowerCase()}`}>
                          {o.status.replace("_", " ")}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* REFRESH */}
          <div style={{ marginTop: 16, textAlign: "center" }}>
            <button className="b line sm" onClick={reload}>↻ Refresh data</button>
          </div>
        </>
      )}
    </main>
  );
}

function StatBig({ label, value, sub, accent }) {
  return (
    <div className="card2" style={{ padding: 18 }}>
      <small className="muted" style={{
        display: "block", fontSize: 12, marginBottom: 8,
        textTransform: "uppercase", letterSpacing: 0.5, fontWeight: 600,
      }}>
        {label}
      </small>
      <b style={{
        display: "block", fontSize: 28, fontWeight: 800,
        color: accent || "#101828", letterSpacing: "-0.02em",
        lineHeight: 1.1,
      }}>
        {value}
      </b>
      {sub && (
        <small className="muted" style={{ display: "block", marginTop: 6, fontSize: 12 }}>
          {sub}
        </small>
      )}
    </div>
  );
}

function ActionCard({ to, title, desc, count, icon, highlight }) {
  const icons = {
    users: "M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75",
    shield: "M12 3l8 3v6c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V6l8-3zM9 12l2 2 4-4",
    bag: "M3 9l2-6h14l2 6M3 9v11a1 1 0 001 1h16a1 1 0 001-1V9",
    wallet: "M3 7a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7zM3 9h18",
  };
  return (
    <Link to={to} className="card2" style={{
      display: "block", textDecoration: "none", color: "inherit",
      padding: 18, transition: "0.2s",
      borderColor: highlight ? "#FC5207" : undefined,
      background: highlight ? "linear-gradient(135deg, #fff4ee, #fff)" : undefined,
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
        <div style={{
          width: 40, height: 40, borderRadius: 12,
          background: highlight ? "#FC5207" : "#f0f1f3",
          color: highlight ? "#fff" : "#667085",
          display: "grid", placeItems: "center",
        }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d={icons[icon] || ""} />
          </svg>
        </div>
        <b style={{
          fontSize: 22, fontWeight: 800,
          color: highlight ? "#FC5207" : "#101828",
        }}>{count}</b>
      </div>
      <h3 style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 700 }}>{title}</h3>
      <p className="muted small" style={{ margin: 0 }}>{desc}</p>
    </Link>
  );
}

function AlertCard({ type, title, message, cta, to }) {
  const colors = {
    warn: { bg: "#fff4ee", border: "#FC5207", text: "#c2410c" },
    danger: { bg: "#fff0ef", border: "#d92d20", text: "#b42318" },
  };
  const c = colors[type] || colors.warn;
  return (
    <div style={{
      display: "flex", alignItems: "center",
      justifyContent: "space-between", gap: 12,
      padding: 16, borderRadius: 14,
      background: c.bg, border: `1px solid ${c.border}`,
    }}>
      <div>
        <b style={{ color: c.text, fontSize: 14 }}>{title}</b>
        <p className="muted small" style={{ margin: "4px 0 0" }}>{message}</p>
      </div>
      <Link to={to} className="b sm">{cta}</Link>
    </div>
  );
}