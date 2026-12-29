import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { api } from "../api.js";
import AccountMenu from "../components/AccountMenu.jsx";

export default function ProfilePage() {
  const { user, reload } = useAuth();
  const [form, setForm] = useState({
    phone: user?.phone || "",
    email: user?.email || "",
    currentPassword: "",
    newPassword: "",
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    setBusy(true);
    try {
      const body = {};
      if (form.phone !== user.phone) body.phone = form.phone;
      if (form.email !== (user.email || "")) body.email = form.email;
      if (form.newPassword) {
        body.currentPassword = form.currentPassword;
        body.newPassword = form.newPassword;
      }
      if (!Object.keys(body).length) {
        setMsg("Nothing to update.");
        return;
      }
      await api("/profile", { method: "PATCH", body });
      await reload();
      setForm((f) => ({ ...f, currentPassword: "", newPassword: "" }));
      setMsg("Profile updated successfully.");
    } catch (e2) {
      setErr(e2.message || "Update failed");
    } finally {
      setBusy(false);
    }
  };

  if (!user) return null;

  return (
    <main className="wrap">
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h1 style={{ margin: 0 }}>Profile</h1>
        <AccountMenu />
      </header>

      <div className="card2" style={{ maxWidth: 560 }}>
        <h2 style={{ marginTop: 0, fontSize: 20 }}>Account details</h2>
        <p className="muted small" style={{ marginTop: 0 }}>
          Signed in as <strong>{user.role}</strong>
        </p>

        <form onSubmit={submit} className="stack">
          <label className="f">
            <span>Phone number</span>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </label>
          <label className="f">
            <span>Email (optional)</span>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>

          <hr style={{ border: "none", borderTop: "1px solid #e6e8ec", margin: "16px 0 8px" }} />
          <p className="muted small" style={{ margin: 0 }}>
            Fill these in only if you want to change your password.
            <br />
            Required if you also change your phone number.
          </p>
          <label className="f">
            <span>Current password</span>
            <input
              type="password"
              value={form.currentPassword}
              onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
              placeholder="Required to change phone or password"
              autoComplete="current-password"
            />
          </label>
          <label className="f">
            <span>New password</span>
            <input
              type="password"
              value={form.newPassword}
              onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
              placeholder="Min 8 characters"
              autoComplete="new-password"
            />
          </label>

          {err && <p className="msg bad">{err}</p>}
          {msg && <p className="msg good">{msg}</p>}

          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 12 }}>
            <Link to="/" className="b line">Cancel</Link>
            <button type="submit" className="b" disabled={busy}>
              {busy ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}