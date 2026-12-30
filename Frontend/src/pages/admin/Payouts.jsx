import { useMemo, useState } from "react";
import { api, money } from "../../api.js";
import { Badge, Card, Msg, useLoad } from "../../ui.jsx";
import AccountMenu from "../../components/AccountMenu.jsx";

const FILTERS = ["ALL", "PENDING", "APPROVED", "REJECTED"];

export default function AdminPayouts() {
  const { data, err, reload } = useLoad(() => api("/admin/payouts"), [], 15000);
  const [filter, setFilter] = useState("PENDING");
  const [rejectTarget, setRejectTarget] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState("");
  const [err2, setErr2] = useState("");

  const payouts = data?.payouts || [];

  const filtered = useMemo(
    () => payouts.filter((p) => filter === "ALL" || p.status === filter),
    [payouts, filter]
  );

  const stats = useMemo(() => {
    const by = { PENDING: 0, APPROVED: 0, REJECTED: 0 };
    let pendingAmount = 0;
    let paidAmount = 0;
    payouts.forEach((p) => {
      if (by[p.status] !== undefined) by[p.status]++;
      if (p.status === "PENDING") pendingAmount += p.amount;
      if (p.status === "APPROVED") paidAmount += p.amount;
    });
    return { ...by, pendingAmount, paidAmount };
  }, [payouts]);

  const process = async (id, status, rejectionReason) => {
    setBusy(id);
    setMsg("");
    setErr2("");
    try {
      await api(`/admin/payouts/${id}`, {
        method: "PATCH",
        body: { status, rejectionReason },
      });
      setMsg(`Payout ${status.toLowerCase()}`);
      setRejectTarget(null);
      setReason("");
      reload();
    } catch (e) {
      setErr2(e.message || "Processing failed");
    } finally {
      setBusy(null);
    }
  };

  return (
    <main className="wrap">
      <header style={{
        display: "flex", justifyContent: "space-between",
        alignItems: "center", marginBottom: 24, gap: 12, flexWrap: "wrap",
      }}>
        <div>
          <h1 style={{ margin: 0 }}>Payouts</h1>
          <p className="muted small" style={{ margin: "4px 0 0" }}>
            Process merchant & driver withdrawal requests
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
        gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
        gap: 12, marginBottom: 20,
      }}>
        <StatCard
          label="Pending requests"
          value={stats.PENDING}
          sub={`${money(stats.pendingAmount)} requested`}
          accent={stats.PENDING > 0 ? "#FC5207" : undefined}
        />
        <StatCard
          label="Approved"
          value={stats.APPROVED}
          sub={`${money(stats.paidAmount)} paid out`}
          accent="#12b76a"
        />
        <StatCard label="Rejected" value={stats.REJECTED} accent="#d92d20" />
      </div>

      <Msg err={err || err2} ok={msg} />

      {/* FILTERS */}
      <div className="chips2" style={{ marginBottom: 20 }}>
        {FILTERS.map((f) => (
          <button
            key={f}
            className={filter === f ? "on" : ""}
            onClick={() => setFilter(f)}
          >
            {f === "ALL" ? "All" : f.charAt(0) + f.slice(1).toLowerCase()}
            {f === "PENDING" && stats.PENDING > 0 && ` (${stats.PENDING})`}
          </button>
        ))}
      </div>

      {!data && <div className="page-loader"><div className="spinner" /></div>}

      {data && filtered.length === 0 && (
        <Card>
          <p className="muted">
            {filter === "PENDING"
              ? "No pending payout requests. All caught up."
              : `No ${filter.toLowerCase()} payouts.`}
          </p>
        </Card>
      )}

      {/* PAYOUT LIST */}
      <div className="stack">
        {filtered.map((p) => (
          <div key={p.id} className="card2">
            <div style={{
              display: "flex", justifyContent: "space-between",
              alignItems: "flex-start", gap: 12, marginBottom: 14,
            }}>
              <div>
                <b style={{ fontSize: 15 }}>{p.user?.phone || "Unknown"}</b>
                <div className="muted small" style={{ marginTop: 2 }}>
                  {p.user?.role} · {new Date(p.createdAt).toLocaleString()}
                </div>
              </div>
              <Badge s={p.status} />
            </div>

            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: 12, marginBottom: 14,
            }}>
              <KV label="Amount" value={money(p.amount)} highlight />
              <KV label="Method" value={p.method} />
              <KV label="Account" value={p.accountNumber} />
              {p.accountName && <KV label="Account name" value={p.accountName} />}
            </div>

            {p.status === "REJECTED" && p.rejectionReason && (
              <div style={{
                padding: 10, borderRadius: 10,
                background: "#fff0ef", color: "#b42318",
                fontSize: 13, marginBottom: 12,
              }}>
                <strong>Rejection reason:</strong> {p.rejectionReason}
              </div>
            )}

            {p.status === "PENDING" && (
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className="b"
                  disabled={busy === p.id}
                  onClick={() => process(p.id, "APPROVED")}
                >
                  {busy === p.id ? "Processing…" : "✓ Approve"}
                </button>
                <button
                  className="b danger"
                  disabled={busy === p.id}
                  onClick={() => setRejectTarget(p)}
                >
                  ✕ Reject
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* REJECT MODAL */}
      {rejectTarget && (
        <div
          className="scrim2 on"
          onClick={() => { setRejectTarget(null); setReason(""); }}
        >
          <div
            className="card2"
            style={{
              position: "fixed",
              top: "50%", left: "50%",
              transform: "translate(-50%, -50%)",
              width: "min(460px, 90vw)",
              background: "#fff",
              zIndex: 100,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginTop: 0 }}>
              Reject payout from {rejectTarget.user?.phone}?
            </h3>
            <p className="muted small">
              Amount: <b>{money(rejectTarget.amount)}</b> — the user will see your reason.
            </p>
            <label className="f" style={{ marginTop: 12 }}>
              <span>Rejection reason *</span>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Incorrect account number, suspicious activity…"
              />
            </label>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 16 }}>
              <button
                className="b line"
                onClick={() => { setRejectTarget(null); setReason(""); }}
              >
                Cancel
              </button>
              <button
                className="b danger"
                disabled={!reason.trim() || busy === rejectTarget.id}
                onClick={() => process(rejectTarget.id, "REJECTED", reason)}
              >
                {busy === rejectTarget.id ? "Processing…" : "Confirm rejection"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function StatCard({ label, value, sub, accent }) {
  return (
    <div className="card2" style={{ padding: 16 }}>
      <small className="muted" style={{ display: "block", fontSize: 11, marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.4 }}>
        {label}
      </small>
      <b style={{ display: "block", fontSize: 24, fontWeight: 800, color: accent || "#101828", lineHeight: 1.1 }}>
        {value}
      </b>
      {sub && <small className="muted" style={{ display: "block", marginTop: 4, fontSize: 12 }}>{sub}</small>}
    </div>
  );
}

function KV({ label, value, highlight }) {
  return (
    <div>
      <small className="muted" style={{ display: "block", fontSize: 11, marginBottom: 2 }}>{label}</small>
      <div style={{ fontSize: 14, fontWeight: highlight ? 800 : 600, color: highlight ? "#FC5207" : "#101828" }}>
        {value}
      </div>
    </div>
  );
}