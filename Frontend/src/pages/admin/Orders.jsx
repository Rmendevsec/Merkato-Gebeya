import { useMemo, useState } from "react";
import { api, money } from "../../api.js";
import { Badge, Card, Msg, useLoad } from "../../ui.jsx";
import AccountMenu from "../../components/AccountMenu.jsx";

const STATUSES = ["ALL", "PENDING", "ACCEPTED", "PICKED_UP", "DELIVERED", "CANCELLED"];

export default function AdminOrders() {
  const { data, err, reload } = useLoad(() => api("/admin/orders"), [], 15000);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("ALL");

  const orders = data?.orders || [];

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus = filter === "ALL" || o.status === filter;
      const matchText =
        !term ||
        o.id.toLowerCase().includes(term) ||
        (o.customer?.phone || "").includes(term) ||
        (o.merchantProfile?.storeName || "").toLowerCase().includes(term);
      return matchStatus && matchText;
    });
  }, [orders, q, filter]);

  const stats = useMemo(() => {
    const by = { PENDING: 0, ACCEPTED: 0, PICKED_UP: 0, DELIVERED: 0, CANCELLED: 0 };
    let revenue = 0;
    orders.forEach((o) => {
      if (by[o.status] !== undefined) by[o.status]++;
      if (o.status === "DELIVERED") revenue += o.totalAmount;
    });
    return { ...by, revenue };
  }, [orders]);

  return (
    <main className="wrap">
      <header style={{
        display: "flex", justifyContent: "space-between",
        alignItems: "center", marginBottom: 24, gap: 12, flexWrap: "wrap",
      }}>
        <div>
          <h1 style={{ margin: 0 }}>Orders</h1>
          <p className="muted small" style={{ margin: "4px 0 0" }}>
            All platform orders — live view
          </p>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <button className="b line" onClick={reload}>↻ Refresh</button>
          <AccountMenu />
        </div>
      </header>

      {/* STATS */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
        gap: 12, marginBottom: 20,
      }}>
        <SmallStat label="Total" value={orders.length} />
        <SmallStat label="Pending" value={stats.PENDING} accent="#c2410c" />
        <SmallStat label="Delivered" value={stats.DELIVERED} accent="#067647" />
        <SmallStat label="Cancelled" value={stats.CANCELLED} accent="#b42318" />
        <SmallStat label="Revenue" value={money(stats.revenue)} accent="#12b76a" />
      </div>

      <Msg err={err} />

      {/* SEARCH + FILTERS */}
      <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
        <input
          className="search2"
          placeholder="Search by order ID, phone, or store…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ margin: 0, flex: 1, minWidth: 240 }}
        />
        <div className="chips2" style={{ margin: 0 }}>
          {STATUSES.map((s) => (
            <button
              key={s}
              className={filter === s ? "on" : ""}
              onClick={() => setFilter(s)}
            >
              {s === "ALL" ? "All" : s.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>

      {!data && <div className="page-loader"><div className="spinner" /></div>}

      {data && filtered.length === 0 && (
        <Card><p className="muted">No orders match your filters.</p></Card>
      )}

      {/* ORDER LIST */}
      <div className="stack">
        {filtered.map((o) => (
          <div key={o.id} className="card2">
            <div style={{
              display: "flex", justifyContent: "space-between",
              alignItems: "flex-start", gap: 12, marginBottom: 12,
            }}>
              <div>
                <b style={{ fontSize: 15 }}>#{o.id.slice(0, 8).toUpperCase()}</b>
                <div className="muted small" style={{ marginTop: 4 }}>
                  {new Date(o.createdAt).toLocaleString()}
                </div>
              </div>
              <Badge s={o.status} />
            </div>

            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 12, marginBottom: 12,
            }}>
              <KV label="Customer" value={o.customer?.phone || "—"} />
              <KV label="Merchant" value={o.merchantProfile?.storeName || "—"} />
              <KV label="Driver" value={o.driver?.phone || "Not assigned"} />
              <KV label="Delivery address" value={o.deliveryAddress} />
            </div>

            <details>
              <summary style={{
                cursor: "pointer", fontSize: 13, fontWeight: 600,
                color: "#667085", padding: "6px 0",
              }}>
                Items ({o.items?.length || 0})
              </summary>
              <div style={{ paddingTop: 8 }}>
                {o.items?.map((it) => (
                  <div key={it.id} style={{
                    display: "flex", justifyContent: "space-between",
                    padding: "6px 0", fontSize: 13,
                    borderBottom: "1px solid var(--ln)",
                  }}>
                    <span>{it.quantity} × {it.product?.name || "Product"}</span>
                    <b>{money(it.price * it.quantity)}</b>
                  </div>
                ))}
              </div>
            </details>

            <div style={{
              display: "flex", justifyContent: "space-between",
              alignItems: "center", paddingTop: 12,
              borderTop: "1px solid var(--ln)", marginTop: 12,
            }}>
              <span className="muted small">
                Delivery: <b>{money(o.deliveryFee || 0)}</b>
              </span>
              <span style={{ fontSize: 18, fontWeight: 800, color: "#FC5207" }}>
                {money(o.totalAmount)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}

function SmallStat({ label, value, accent }) {
  return (
    <div className="card2" style={{ padding: 14 }}>
      <small className="muted" style={{ display: "block", fontSize: 11, marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.4 }}>
        {label}
      </small>
      <b style={{ fontSize: 18, color: accent || "#101828", fontWeight: 800 }}>{value}</b>
    </div>
  );
}

function KV({ label, value }) {
  return (
    <div>
      <small className="muted" style={{ display: "block", fontSize: 11, marginBottom: 2 }}>{label}</small>
      <div style={{ fontSize: 13, fontWeight: 600 }}>{value}</div>
    </div>
  );
}