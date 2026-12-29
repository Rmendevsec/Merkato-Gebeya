import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { api } from "../api.js";

export default function AccountMenu() {
  const { user, signOut } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifCount, setNotifCount] = useState(0);
  const ref = useRef(null);

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    if (!user) return;
    const load = () =>
      api("/notifications")
        .then((r) => setNotifCount(r.unread || 0))
        .catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [user]);

  if (!user) return null;

  const initial = (user.phone || "U").slice(-2).toUpperCase();

  const dashboardLink = {
    CUSTOMER: "/customer",
    MERCHANT: "/merchant",
    DRIVER: "/driver",
    ADMIN: "/admin",
  }[user.role] || "/";

  return (
    <div className="acct-wrap" ref={ref}>
      <style>{css}</style>

      <button
        className="acct-bell"
        onClick={() => nav("/notifications")}
        aria-label="Notifications"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" />
        </svg>
        {notifCount > 0 && <b>{notifCount}</b>}
      </button>

      <button
        className="acct-btn"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="acct-avatar">{initial}</span>
        <span className="acct-info">
          <strong>{user.phone}</strong>
          <small>{user.role.toLowerCase()}</small>
        </span>
        <svg className={`acct-caret ${open ? "open" : ""}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="acct-menu" role="menu">
          <div className="acct-menu-head">
            <strong>{user.phone}</strong>
            {user.email && <small>{user.email}</small>}
            <span className="acct-badge">{user.role}</span>
          </div>

          <Link to={dashboardLink} className="acct-item" onClick={() => setOpen(false)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg>
            Dashboard
          </Link>

          <Link to="/profile" className="acct-item" onClick={() => setOpen(false)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z"/></svg>
            Profile
          </Link>

          <Link to="/settings" className="acct-item" onClick={() => setOpen(false)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 008 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.65 1.65 0 004.6 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 4.6a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09A1.65 1.65 0 0015 4.6a1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>
            Settings
          </Link>

          <Link to="/notifications" className="acct-item" onClick={() => setOpen(false)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0"/></svg>
            Notifications
            {notifCount > 0 && <b className="acct-item-badge">{notifCount}</b>}
          </Link>

          <hr className="acct-divider" />

          <button
            className="acct-item acct-logout"
            onClick={() => { setOpen(false); signOut(); }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/></svg>
            Logout
          </button>
        </div>
      )}
    </div>
  );
}

const css = `
.acct-wrap{position:relative;display:flex;align-items:center;gap:8px}
.acct-bell{position:relative;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:#667085;transition:.2s;background:transparent;border:0;cursor:pointer}
.acct-bell:hover{background:#f0f1f3;color:#101828}
.acct-bell b{position:absolute;top:4px;right:4px;min-width:16px;height:16px;padding:0 4px;border-radius:99px;background:#ef4444;color:#fff;font-size:10px;font-weight:700;display:grid;place-items:center}

.acct-btn{display:flex;align-items:center;gap:10px;padding:4px 12px 4px 4px;border-radius:99px;background:#f0f1f3;border:0;cursor:pointer;transition:.2s}
.acct-btn:hover{background:#e5e7eb}
.acct-avatar{width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,#FC5207,#e44700);color:#fff;display:grid;place-items:center;font-weight:800;font-size:13px;flex-shrink:0}
.acct-info{display:flex;flex-direction:column;line-height:1.1;text-align:left}
.acct-info strong{font-size:12px;color:#101828}
.acct-info small{font-size:10px;color:#667085;text-transform:uppercase;letter-spacing:0.5px}
.acct-caret{color:#667085;transition:transform .2s}
.acct-caret.open{transform:rotate(180deg)}

.acct-menu{position:absolute;top:calc(100% + 8px);right:0;width:260px;background:#fff;border:1px solid #e6e8ec;border-radius:16px;box-shadow:0 20px 50px -12px rgba(16,24,40,0.25);padding:8px;z-index:100;animation:acctIn .15s ease-out}
@keyframes acctIn{from{opacity:0;transform:translateY(-6px)}}

.acct-menu-head{padding:12px 12px 14px;border-bottom:1px solid #e6e8ec;margin-bottom:6px}
.acct-menu-head strong{display:block;font-size:14px;font-weight:700;color:#101828}
.acct-menu-head small{display:block;font-size:12px;color:#667085;margin-top:2px}
.acct-badge{display:inline-block;margin-top:8px;padding:2px 8px;border-radius:99px;background:#fff4ee;color:#FC5207;font-size:10px;font-weight:700;letter-spacing:0.5px}

.acct-item{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border-radius:10px;color:#101828;font-size:14px;font-weight:500;text-decoration:none;background:transparent;border:0;cursor:pointer;transition:.15s;text-align:left}
.acct-item:hover{background:#f5f6f8}
.acct-item svg{flex-shrink:0;color:#667085}

.acct-divider{border:0;border-top:1px solid #e6e8ec;margin:6px 0}

.acct-logout{color:#d92d20}
.acct-logout:hover{background:#fff0ef}
.acct-logout svg{color:#d92d20}

.acct-item-badge{margin-left:auto;min-width:18px;height:18px;padding:0 5px;border-radius:99px;background:#ef4444;color:#fff;font-size:10px;font-weight:700;display:grid;place-items:center}

@media (max-width: 640px) {
  .acct-info { display: none; }
  .acct-caret { display: none; }
  .acct-btn { padding: 4px; }
}
`;