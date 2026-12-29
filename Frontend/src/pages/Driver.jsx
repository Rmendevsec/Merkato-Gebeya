import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, money } from "../api.js";
import AccountMenu from "../components/AccountMenu.jsx";

const POLL = 10000;

export default function Driver() {
  const [data, setData] = useState(null);
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState("overview"); // overview | orders | history | vehicle
  const [online, setOnline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const [stats, available] = await Promise.all([
        api("/profile/stats"),
        api("/orders/available"),
      ]);
      setData(stats);
      setOrders(available.orders || []);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, POLL);
    return () => clearInterval(t);
  }, [load]);

  const accept = async (id) => {
    setBusyId(id);
    try {
      await api(`/orders/${id}/accept`, { method: "PATCH" });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const mark = async (id, status) => {
    setBusyId(id);
    try {
      await api(`/orders/${id}/status`, { method: "PATCH", body: { status } });
      await load();
    } finally {
      setBusyId(null);
    }
  };

  if (loading || !data) {
    return (
      <main className="wrap">
        <div className="page-loader"><div className="spinner" /></div>
      </main>
    );
  }

  const { stats, vehicle, profile } = data;

  return (
    <main className="wrap">
      <header style={{
        display: "flex", justifyContent: "space-between",
        alignItems: "center", marginBottom: 20, gap: 12, flexWrap: "wrap",
      }}>
        <div>
          <h1 style={{ margin: 0 }}>Driver Dashboard</h1>
          <p className="muted small" style={{ margin: "4px 0 0" }}>
            {profile?.user?.phone}
          </p>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
            <span className="muted small">Online</span>
            <span
              onClick={() => setOnline((o) => !o)}
              role="switch"
              aria-checked={online}
              tabIndex={0}
              onKeyDown={(e) => (e.key === " " || e.key === "Enter") && setOnline((o) => !o)}
              style={{
                position: "relative",
                display: "inline-block",
                width: 50, height: 28,
                background: online ? "#12b76a" : "#d0d5dd",
                borderRadius: 99, transition: "0.2s", cursor: "pointer",
              }}
            >
              <span style={{
                position: "absolute", top: 3, left: online ? 25 : 3,
                width: 22, height: 22, background: "#fff",
                borderRadius: "50%", transition: "0.2s",
              }} />
            </span>
          </label>
          <AccountMenu />
        </div>
      </header>

      {/* Stats cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 24 }}>
        <StatCard label="Today's earnings" value={money(stats.todayEarnings)} highlight />
        <StatCard label="Wallet balance" value={money(stats.walletBalance)} />
        <StatCard label="Rating" value={`${stats.rating.toFixed(1)} ★`} />
        <StatCard label="Deliveries" value={stats.totalDeliveries} />
        <StatCard label="Active now" value={stats.activeOrders} />
        <StatCard label="Level" value={stats.level} />
      </div>

      {/* Tabs */}
      <div className="chips2" style={{ marginBottom: 20 }}>
        {[
          ["overview", "Overview"],
          ["orders", `Available (${orders.length})`],
          ["history", "History"],
          ["vehicle", "Vehicle"],
        ].map(([k, label]) => (
          <button
            key={k}
            className={tab === k ? "on" : ""}
            onClick={() => setTab(k)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="stack">
          {stats.activeOrders > 0 && (
            <div className="card2">
              <h3 style={{ marginTop: 0 }}>You have {stats.activeOrders} active order{stats.activeOrders > 1 ? "s" : ""}</h3>
              <p className="muted">Check the History tab for details.</p>
            </div>
          )}
          <div className="card2">
            <h3 style={{ marginTop: 0 }}>Delivery tips</h3>
            <ul className="muted" style={{ margin: 0, paddingLeft: 20 }}>
              <li>Tap "Accept job" only when you're ready to head out</li>
              <li>Mark "Picked up" as soon as you have the parcel</li>
              <li>Mark "Delivered" when the customer confirms receipt</li>
              <li>Your wallet updates automatically — payout anytime</li>
            </ul>
          </div>
        </div>
      )}

      {tab === "orders" && (
        <div className="stack">
          {!online && (
            <div className="card2">
              <p className="muted">Toggle <strong>Online</strong> to see available jobs.</p>
            </div>
          )}
          {online && orders.length === 0 && (
            <div className="card2"><p className="muted">No pending orders. Check back soon.</p></div>
          )}
          {online && orders.map((o) => (
            <div key={o.id} className="card2">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <h3 style={{ margin: 0 }}>#{o.id.slice(0, 6).toUpperCase()}</h3>
                  <p className="muted small" style={{ margin: "4px 0" }}>
                    From: {o.merchantProfile?.storeName || "Merchant"}
                  </p>
                  <p className="muted small" style={{ margin: 0 }}>
                    To: {o.deliveryAddress}
                  </p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <b style={{ color: "#FC5207", fontSize: 18 }}>{money(o.deliveryFee || 50)}</b>
                  <p className="muted small" style={{ margin: "4px 0 0" }}>Est. pay</p>
                </div>
              </div>
              <button
                className="b"
                onClick={() => accept(o.id)}
                disabled={busyId === o.id}
                style={{ marginTop: 12 }}
              >
                {busyId === o.id ? "Accepting…" : "Accept job"}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "history" && (
        <div className="card2">
          <p className="muted">Delivery history will appear here once you complete more deliveries.</p>
        </div>
      )}

      {tab === "vehicle" && (
        <div className="card2">
          {vehicle ? (
            <>
              <h3 style={{ marginTop: 0 }}>Your vehicle</h3>
              <div className="line"><span>Type</span><b>{vehicle.type}</b></div>
              <div className="line"><span>Plate</span><b>{vehicle.plateNumber}</b></div>
              <div className="line"><span>Make</span><b>{vehicle.make}</b></div>
              <div className="line"><span>Model</span><b>{vehicle.model}</b></div>
              <div className="line"><span>Year</span><b>{vehicle.year}</b></div>
            </>
          ) : (
            <p className="muted">No vehicle registered. Add one from settings.</p>
          )}
        </div>
      )}
    </main>
  );
}

function StatCard({ label, value, highlight }) {
  return (
    <div className="card2" style={{
      padding: 16,
      ...(highlight ? { background: "linear-gradient(135deg, #fff4ee, #fff)", borderColor: "#FC5207" } : {}),
    }}>
      <small className="muted" style={{ display: "block", fontSize: 12, marginBottom: 6 }}>{label}</small>
      <b style={{ fontSize: 22, color: highlight ? "#FC5207" : "#101828" }}>{value}</b>
    </div>
  );
}