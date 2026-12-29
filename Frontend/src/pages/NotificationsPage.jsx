import { useEffect, useState } from "react";
import { api } from "../api.js";
import AccountMenu from "../components/AccountMenu.jsx";

export default function NotificationsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api("/notifications")
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id) => {
    await api(`/notifications/${id}/read`, { method: "POST" });
    load();
  };

  const markAll = async () => {
    await api("/notifications/read-all", { method: "POST" });
    load();
  };

  return (
    <main className="wrap">
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h1 style={{ margin: 0 }}>Notifications</h1>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          {data?.unread > 0 && (
            <button className="b line" onClick={markAll}>Mark all read</button>
          )}
          <AccountMenu />
        </div>
      </header>

      {loading && <p className="muted">Loading…</p>}

      {data && data.notifications.length === 0 && (
        <div className="card2">
          <p className="muted">
            No notifications yet. We'll let you know when something happens.
          </p>
        </div>
      )}

      <div className="stack">
        {data?.notifications?.map((n) => (
          <div
            key={n.id}
            className="card2"
            style={{
              opacity: n.isRead ? 0.6 : 1,
              borderLeft: n.isRead ? undefined : "3px solid #FC5207",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div>
                <h4 style={{ margin: 0 }}>{n.title}</h4>
                <p className="muted small" style={{ margin: "4px 0 0" }}>{n.message}</p>
                <small className="muted">
                  {new Date(n.createdAt).toLocaleString()}
                </small>
              </div>
              {!n.isRead && (
                <button className="b line sm" onClick={() => markRead(n.id)}>
                  Mark read
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}