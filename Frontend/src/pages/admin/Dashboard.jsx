import { Link } from "react-router-dom";
import { api } from "../../api.js";
import { Card, useLoad } from "../../ui.jsx";

export default function AdminDashboard() {
  const { data, err } = useLoad(() => api("/admin/kyc/pending"), [], 15000);
  const { data: userData } = useLoad(() => api("/admin/users"), [], 0);
  const pending = data?.count ?? 0;
  const totalUsers = userData?.count ?? 0;

  return (
    <main className="wrap">
      <h1>Admin Dashboard</h1>
      <div className="stats">
        <Card><small className="muted">Total Users</small><h2 style={{ margin: "4px 0 0" }}>{totalUsers}</h2></Card>
        <Card>
          <small className="muted">Pending KYC</small>
          <h2 style={{ margin: "4px 0 0", color: pending > 0 ? "var(--o)" : "inherit" }}>{pending}</h2>
        </Card>
        <Card><small className="muted">Platform</small><h2 style={{ margin: "4px 0 0", color: "var(--ok)" }}>Healthy</h2></Card>
      </div>

      {err && <p className="msg bad">{err}</p>}

      <div className="stack">
        <Link to="/admin/users" className="card2 orow">
          <div>
            <h3 style={{ margin: 0 }}>All Users</h3>
            <p className="muted small" style={{ margin: "4px 0 0" }}>
              Browse customer, merchant, and driver accounts.
            </p>
          </div>
          <span className="b line">{totalUsers} users →</span>
        </Link>

        <Link to="/admin/kyc" className="card2 orow">
          <div>
            <h3 style={{ margin: 0 }}>KYC Review Queue</h3>
            <p className="muted small" style={{ margin: "4px 0 0" }}>
              Approve or reject pending verifications.
            </p>
          </div>
          <span className="b line">{pending} pending →</span>
        </Link>
      </div>
    </main>
  );
}