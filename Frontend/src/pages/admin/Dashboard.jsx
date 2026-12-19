import { Link } from "react-router-dom";
import { api } from "../../api.js";
import { Card, useLoad } from "../../ui.jsx";

export default function AdminDashboard() {
  const { data, err } = useLoad(() => api("/admin/kyc/pending"), [], 15000);
  const pending = data?.count ?? 0;

  return (
    <main className="wrap">
      <h1>Admin Dashboard</h1>

      <div className="stats">
        <Card>
          <small className="muted">Pending KYC</small>
          <h2 style={{ margin: "4px 0 0", color: pending > 0 ? "var(--o)" : "inherit" }}>
            {pending}
          </h2>
        </Card>
        <Card>
          <small className="muted">Platform status</small>
          <h2 style={{ margin: "4px 0 0", color: "#12b76a" }}>Healthy</h2>
        </Card>
      </div>

      {err && <p className="msg bad">{err}</p>}

      <div className="stack">
        <Link to="/admin/kyc" className="card2 orow">
          <div>
            <h3 style={{ margin: 0 }}>KYC Review Queue</h3>
            <p className="muted small" style={{ margin: "4px 0 0" }}>
              Approve or reject pending driver & merchant verifications.
            </p>
          </div>
          <span className="b line">{pending} pending →</span>
        </Link>
      </div>
    </main>
  );
}