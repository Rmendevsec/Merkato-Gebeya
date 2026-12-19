import { useCallback, useEffect, useState } from "react";
import { api, money } from "../api.js";
import { Badge, Btn, Card, Msg } from "../ui.jsx";

const POLL_MS = 10000;

export default function Driver() {
  const [online, setOnline] = useState(false);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const d = await api("/orders/available");
      setOrders(d.orders || []);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    if (!online) return undefined;
    const t = setInterval(load, POLL_MS);
    return () => clearInterval(t);
  }, [online, load]);

  const accept = async (id) => {
    setBusyId(id);
    setErr("");
    setMsg("");
    try {
      await api(`/orders/${id}/accept`, { method: "PATCH" });
      setMsg("Order accepted — navigate to the merchant.");
      await load();
    } catch (e) {
      setErr(e.message || "Accept failed");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="wrap">
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0 }}>Driver Dashboard</h1>
          <p className="muted small">
            Status: <strong style={{ color: online ? "#12b76a" : "#98a2b3" }}>{online ? "Online" : "Offline"}</strong>
          </p>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
          <span className="muted small">Go online</span>
          <span
            onClick={() => setOnline((o) => !o)}
            role="switch"
            aria-checked={online}
            tabIndex={0}
            onKeyDown={(e) => (e.key === " " || e.key === "Enter") && setOnline((o) => !o)}
            className="toggle"
          >
            <span className="dot" />
          </span>
        </label>
      </header>

      <Msg err={err} ok={msg} />

      {!online && (
        <Card>
          <p className="muted">
            You are currently <strong>Offline</strong>. Toggle online to see pending delivery jobs.
          </p>
        </Card>
      )}

      {online && loading && (
        <div className="page-loader"><div className="spinner" /></div>
      )}

      {online && !loading && orders.length === 0 && (
        <p className="muted pad">No pending orders right now. Keep this tab open — it auto-refreshes.</p>
      )}

      {online && orders.map((o) => (
        <Card key={o.id} title={`Delivery #${o.id.slice(0, 6).toUpperCase()}`} right={<Badge s="PENDING" />}>
          <div className="line">
            <span>Pickup</span>
            <b>{o.merchantProfile?.storeName || "Merchant Store"}</b>
          </div>
          <div className="line">
            <span>Drop-off</span>
            <b>{o.deliveryAddress}</b>
          </div>
          <div className="line">
            <span>Items</span>
            <b>{o.items?.length || 0}</b>
          </div>
          <div className="line total">
            <span>Est. pay</span>
            <b>{money(o.deliveryFee || 50)}</b>
          </div>
          <Btn busy={busyId === o.id} onClick={() => accept(o.id)}>
            Accept Job
          </Btn>
        </Card>
      ))}
    </main>
  );
}