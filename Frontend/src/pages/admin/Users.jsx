import AccountMenu from "../../components/AccountMenu.jsx";
import { useMemo, useState } from "react";
import { api } from "../../api.js";
import { Badge, Btn, Card, Field, Msg, useLoad } from "../../ui.jsx";

const ROLES = ["CUSTOMER", "MERCHANT", "DRIVER", "ADMIN"];

export default function AdminUsers() {
  const { data, err, reload } = useLoad(() => api("/admin/users"), [], 0);
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState("");
  const [err2, setErr2] = useState("");

  const users = data?.users || [];

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return users.filter((u) => {
      const matchRole = roleFilter === "ALL" || u.role === roleFilter;
      const matchText =
        !term ||
        (u.phone || "").toLowerCase().includes(term) ||
        (u.email || "").toLowerCase().includes(term) ||
        u.id.toLowerCase().includes(term);
      return matchRole && matchText;
    });
  }, [users, q, roleFilter]);

  const stats = useMemo(() => {
    const by = { CUSTOMER: 0, MERCHANT: 0, DRIVER: 0, ADMIN: 0 };
    users.forEach((u) => { if (by[u.role] !== undefined) by[u.role]++; });
    return by;
  }, [users]);

  const flash = (m, type = "ok") => {
    type === "ok" ? setMsg(m) : setErr2(m);
    setTimeout(() => { setMsg(""); setErr2(""); }, 3000);
  };

  const deleteUser = async (u) => {
    if (!confirm(`Delete user ${u.phone}? This cannot be undone.`)) return;
    try {
      await api(`/admin/users/${u.id}`, { method: "DELETE" });
      flash(`Deleted ${u.phone}`);
      reload();
    } catch (e) {
      flash(e.message || "Delete failed", "err");
    }
  };

  const openCreate = () => { setEditing(null); setShowForm(true); };
  const openEdit = (u) => { setEditing(u); setShowForm(true); };
  const closeForm = () => { setShowForm(false); setEditing(null); };

  return (
    <main className="wrap">
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0 }}>Users</h1>
          <p className="muted small">Manage all accounts — admin only.</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="b line" onClick={reload}>↻ Refresh</button>
          <button className="b" onClick={openCreate}>+ New User</button>
          <AccountMenu />
        </div>
      </header>

      <div className="stats">
        <Card><small className="muted">Total</small><h2 style={{ margin: "4px 0 0" }}>{users.length}</h2></Card>
        <Card><small className="muted">Customers</small><h2 style={{ margin: "4px 0 0" }}>{stats.CUSTOMER}</h2></Card>
        <Card><small className="muted">Merchants</small><h2 style={{ margin: "4px 0 0" }}>{stats.MERCHANT}</h2></Card>
        <Card><small className="muted">Drivers</small><h2 style={{ margin: "4px 0 0" }}>{stats.DRIVER}</h2></Card>
      </div>

      <Msg err={err || err2} ok={msg} />

      <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
        <input
          className="search2"
          placeholder="Search by phone, email, or ID…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ margin: 0 }}
        />
        <div className="chips2" style={{ margin: 0 }}>
          {["ALL", ...ROLES].map((r) => (
            <button key={r} className={roleFilter === r ? "on" : ""} onClick={() => setRoleFilter(r)}>
              {r === "ALL" ? "All" : r.charAt(0) + r.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {!data && !err && (
        <div className="page-loader"><div className="spinner" /></div>
      )}

      {data && filtered.length === 0 && (
        <Card><p className="muted">No users match your filters.</p></Card>
      )}

      {filtered.length > 0 && (
        <div className="card2" style={{ padding: 0, overflow: "hidden" }}>
          <table className="table">
            <thead>
              <tr>
                <th>Phone</th>
                <th>Email</th>
                <th>Role</th>
                <th>Verified</th>
                <th>Joined</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id}>
                  <td><b>{u.phone || "—"}</b></td>
                  <td className="muted">{u.email || "—"}</td>
                  <td><Badge s={u.role} /></td>
                  <td>
                    {u.isVerified
                      ? <span className="badge s-approved">Verified</span>
                      : <span className="badge">Unverified</span>}
                  </td>
                  <td className="muted small">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    <button className="b line" style={{ padding: "6px 12px", marginRight: 6 }} onClick={() => openEdit(u)}>
                      Edit
                    </button>
                    <button className="b danger" style={{ padding: "6px 12px" }} onClick={() => deleteUser(u)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <UserFormModal
          editing={editing}
          onClose={closeForm}
          onDone={(m) => { flash(m); closeForm(); reload(); }}
          onErr={(m) => flash(m, "err")}
        />
      )}
    </main>
  );
}

/* =================== User Form Modal =================== */

function UserFormModal({ editing, onClose, onDone, onErr }) {
  const isEdit = !!editing;
  const [form, setForm] = useState({
    phone: editing?.phone || "",
    email: editing?.email || "",
    role: editing?.role || "CUSTOMER",
    isVerified: editing?.isVerified || false,
    password: "",
    newPassword: "",
  });
  const [busy, setBusy] = useState(false);
  const [localErr, setLocalErr] = useState("");

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setLocalErr("");

    if (!form.phone.trim() || form.phone.replace(/\D/g, "").length < 10) {
      return setLocalErr("Enter a valid phone number (10+ digits)");
    }
    if (!isEdit && form.password.length < 8) {
      return setLocalErr("Password must be at least 8 characters");
    }
    if (isEdit && form.newPassword && form.newPassword.length < 8) {
      return setLocalErr("New password must be at least 8 characters");
    }

    setBusy(true);
    try {
      if (isEdit) {
        const body = {
          phone: form.phone.trim(),
          email: form.email.trim(),
          role: form.role,
          isVerified: form.isVerified,
        };
        if (form.newPassword) body.newPassword = form.newPassword;
        await api(`/admin/users/${editing.id}`, { method: "PATCH", body });
        onDone("User updated");
      } else {
        const body = {
          phone: form.phone.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          isVerified: form.isVerified,
        };
        await api("/admin/users", { method: "POST", body });
        onDone("User created");
      }
    } catch (err) {
      const msg = err?.details?.[0]?.message || err.message || "Save failed";
      setLocalErr(msg);
      onErr(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="scrim2 on" onClick={onClose}>
      <div
        className="card2"
        style={{
          position: "fixed",
          top: "50%", left: "50%",
          transform: "translate(-50%, -50%)",
          width: "min(480px, 92vw)",
          maxHeight: "92vh",
          overflow: "auto",
          background: "#fff",
          zIndex: 100,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3>{isEdit ? "Edit User" : "New User"}</h3>
          <button onClick={onClose} aria-label="Close">✕</button>
        </header>

        <form onSubmit={submit} className="stack">
          <Field
            label="Phone *"
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
            placeholder="+251912345678"
            required
          />
          <Field
            label="Email"
            type="email"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            placeholder="user@example.com"
          />

          <label className="f">
            <span>Role *</span>
            <select value={form.role} onChange={(e) => set("role", e.target.value)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={form.isVerified}
              onChange={(e) => set("isVerified", e.target.checked)}
            />
            <span>Mark as verified</span>
          </label>

          {!isEdit && (
            <Field
              label="Password *"
              type="password"
              value={form.password}
              onChange={(e) => set("password", e.target.value)}
              placeholder="Min 8 characters"
              required
            />
          )}

          {isEdit && (
            <Field
              label="New password (leave blank to keep current)"
              type="password"
              value={form.newPassword}
              onChange={(e) => set("newPassword", e.target.value)}
              placeholder="Leave blank to keep current"
            />
          )}

          {localErr && <p className="err">{localErr}</p>}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="b line" onClick={onClose}>Cancel</button>
            <button type="submit" className="b" disabled={busy}>
              {busy ? "…" : isEdit ? "Save Changes" : "Create User"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}