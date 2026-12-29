import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, money, uploadUrl } from "../api.js";
import AccountMenu from "../components/AccountMenu.jsx";

export default function CustomerDashboard() {
  const [stats, setStats] = useState(null);
  const [tab, setTab] = useState("overview");

  useEffect(() => {
    api("/profile/stats").then(setStats).catch(() => {});
  }, []);

  return (
    <main className="wrap">
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h1 style={{ margin: 0 }}>My Account</h1>
        <AccountMenu />
      </header>

      {stats && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 14, marginBottom: 24 }}>
          <Stat label="Orders placed" value={stats.stats.orders} />
          <Stat label="Total spent" value={money(stats.stats.totalSpent)} />
          <Stat label="Wishlist" value={stats.stats.wishlist} />
          <Stat label="My videos" value={stats.stats.videos} />
          <Stat label="Addresses" value={stats.stats.addresses} />
        </div>
      )}

      <div className="chips2">
        {[
          ["overview", "Overview"],
          ["orders", "My Orders"],
          ["videos", "My Videos"],
          ["wishlist", "Wishlist"],
          ["addresses", "Addresses"],
        ].map(([k, label]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "overview" && <Overview />}
      {tab === "videos" && <MyVideos />}
      {tab === "wishlist" && <Wishlist />}
      {tab === "addresses" && <Addresses />}
      {tab === "orders" && (
        <div className="card2">
          <p className="muted">
            <Link to="/my-orders" className="link">Go to orders page →</Link>
          </p>
        </div>
      )}
    </main>
  );
}

function Stat({ label, value }) {
  return (
    <div className="card2" style={{ padding: 16 }}>
      <small className="muted" style={{ display: "block", fontSize: 12, marginBottom: 6 }}>{label}</small>
      <b style={{ fontSize: 22 }}>{value}</b>
    </div>
  );
}

function Overview() {
  return (
    <div className="card2">
      <h3 style={{ marginTop: 0 }}>Quick actions</h3>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Link to="/shop" className="b">Browse products</Link>
        <Link to="/feed" className="b line">Watch feed</Link>
        <Link to="/live" className="b line">Live streams</Link>
      </div>
    </div>
  );
}

function MyVideos() {
  const [videos, setVideos] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api("/videos/my-videos")
      .then((r) => setVideos(r.videos || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const remove = async (id) => {
    if (!confirm("Delete this video?")) return;
    await api(`/videos/${id}`, { method: "DELETE" });
    load();
  };

  if (loading) return <p className="muted">Loading…</p>;

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
        <h3 style={{ margin: 0 }}>My videos ({videos.length})</h3>
        <button className="b" onClick={() => setShowForm((s) => !s)}>
          {showForm ? "Close" : "+ Upload video"}
        </button>
      </div>

      {showForm && (
        <VideoForm
          onDone={() => { setShowForm(false); load(); }}
        />
      )}

      {videos.length === 0 && !showForm && (
        <div className="card2">
          <p className="muted">You haven't uploaded any videos yet. Share your product reviews and unboxings!</p>
        </div>
      )}

      <div className="grid4">
        {videos.map((v) => (
          <div key={v.id} className="pcard">
            <div className="pimg" style={{ position: "relative", aspectRatio: "1" }}>
              {v.thumbnailUrl ? (
                <img src={v.thumbnailUrl} alt={v.title} />
              ) : (
                <span style={{ fontSize: 40 }}>▶</span>
              )}
              <span style={{
                position: "absolute", top: 8, left: 8,
                background: "rgba(0,0,0,0.7)", color: "#fff",
                padding: "2px 8px", borderRadius: 99, fontSize: 10, fontWeight: 700,
              }}>CUSTOMER</span>
            </div>
            <h4>{v.title}</h4>
            {v.product && <small className="muted">For: {v.product.name}</small>}
            <div className="prow">
              <small className="muted">{v.views} views</small>
              <button className="b danger sm" onClick={() => remove(v.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function VideoForm({ onDone }) {
  const [form, setForm] = useState({ title: "", description: "", url: "", thumbnailUrl: "", productId: "" });
  const [products, setProducts] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("/products", { skipAuth: true }).then((r) => setProducts(r.products || [])).catch(() => {});
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/videos", {
        method: "POST",
        body: {
          title: form.title.trim(),
          description: form.description.trim() || undefined,
          url: form.url.trim(),
          thumbnailUrl: form.thumbnailUrl.trim() || undefined,
          productId: form.productId || null,
        },
      });
      onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card2" style={{ marginBottom: 16 }}>
      <h4 style={{ marginTop: 0 }}>Upload video</h4>
      <form onSubmit={submit} className="stack">
        <label className="f">
          <span>Title *</span>
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Habesha Kemis review" />
        </label>
        <label className="f">
          <span>Video URL *</span>
          <input required value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="YouTube, Vimeo, or MP4 URL" />
        </label>
        <label className="f">
          <span>Thumbnail URL</span>
          <input value={form.thumbnailUrl} onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })} placeholder="https://…" />
        </label>
        <label className="f">
          <span>Description</span>
          <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <label className="f">
          <span>Link to a product (optional)</span>
          <select value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>
            <option value="">— None —</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <button type="button" className="b line" onClick={onDone}>Cancel</button>
          <button type="submit" className="b" disabled={busy}>
            {busy ? "Uploading…" : "Upload"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Wishlist() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api("/customer/wishlist").then((r) => setItems(r.items || [])).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const remove = async (productId) => {
    await api(`/customer/wishlist/${productId}`, { method: "POST" });
    load();
  };

  if (loading) return <p className="muted">Loading…</p>;
  if (!items.length) return <div className="card2"><p className="muted">Your wishlist is empty. Add products you love!</p></div>;

  return (
    <div className="grid4">
      {items.map((w) => (
        <div key={w.id} className="pcard">
          <div className="pimg">
            {w.product.imageUrl ? <img src={uploadUrl(w.product.imageUrl)} alt={w.product.name} /> : <span>{w.product.name[0]}</span>}
          </div>
          <h4>{w.product.name}</h4>
          <b style={{ color: "#FC5207" }}>{money(w.product.price)}</b>
          <button className="b danger sm" onClick={() => remove(w.product.id)}>Remove</button>
        </div>
      ))}
    </div>
  );
}

function Addresses() {
  const [items, setItems] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ label: "Home", fullAddress: "", landmark: "", phone: "" });

  const load = () => api("/customer/addresses").then((r) => setItems(r.addresses || []));
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    await api("/customer/addresses", { method: "POST", body: form });
    setForm({ label: "Home", fullAddress: "", landmark: "", phone: "" });
    setShowForm(false);
    load();
  };

  const remove = async (id) => {
    if (!confirm("Delete this address?")) return;
    await api(`/customer/addresses/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
        <h3 style={{ margin: 0 }}>Addresses</h3>
        <button className="b" onClick={() => setShowForm((s) => !s)}>
          {showForm ? "Close" : "+ Add address"}
        </button>
      </div>

      {showForm && (
        <div className="card2" style={{ marginBottom: 16 }}>
          <form onSubmit={submit} className="stack">
            <label className="f"><span>Label</span>
              <select value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })}>
                <option>Home</option><option>Work</option><option>Other</option>
              </select>
            </label>
            <label className="f"><span>Full address *</span>
              <input required value={form.fullAddress} onChange={(e) => setForm({ ...form, fullAddress: e.target.value })} placeholder="Bole, near Edna Mall" />
            </label>
            <label className="f"><span>Landmark</span>
              <input value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} placeholder="Blue gate" />
            </label>
            <label className="f"><span>Phone</span>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+251…" />
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button type="button" className="b line" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" className="b">Save</button>
            </div>
          </form>
        </div>
      )}

      {items.length === 0 && !showForm && (
        <div className="card2"><p className="muted">No addresses yet. Add one to speed up checkout.</p></div>
      )}

      <div className="stack">
        {items.map((a) => (
          <div key={a.id} className="card2">
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <div>
                <h4 style={{ margin: 0 }}>{a.label} {a.isDefault && <span className="badge">Default</span>}</h4>
                <p style={{ margin: "6px 0 0" }}>{a.fullAddress}</p>
                {a.landmark && <p className="muted small" style={{ margin: "2px 0 0" }}>Landmark: {a.landmark}</p>}
                {a.phone && <p className="muted small" style={{ margin: "2px 0 0" }}>Phone: {a.phone}</p>}
              </div>
              <button className="b danger sm" onClick={() => remove(a.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}