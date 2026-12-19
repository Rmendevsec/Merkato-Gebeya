import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, money, uploadUrl } from "../api.js";
import { useAuth } from "../auth.jsx";
import { Badge, Btn, Card, Field, Msg } from "../ui.jsx";

export default function Merchant() {
  const { user } = useAuth();
  const [tab, setTab] = useState("products");
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [showForm, setShowForm] = useState(false);

  const load = async () => {
    try {
      const d = await api("/products/my-products");
      setProducts(d.products || []);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const stats = useMemo(() => {
    const total = products.length;
    const out = products.filter((p) => p.stock === 0).length;
    const value = products.reduce((n, p) => n + p.stock * p.price, 0);
    return { total, out, value };
  }, [products]);

  const remove = async (id) => {
    if (!confirm("Delete this product permanently?")) return;
    try {
      await api(`/products/${id}`, { method: "DELETE" });
      setMsg("Product deleted");
      load();
    } catch (e) {
      setErr(e.message);
    }
  };

  if (loading) {
    return (
      <main className="wrap">
        <div className="page-loader"><div className="spinner" /></div>
      </main>
    );
  }

  return (
    <main className="wrap">
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0 }}>Merchant Dashboard</h1>
          <p className="muted small">Logged in as {user.phone}</p>
        </div>
        <Link to="/kyc" className="b line">
          KYC status →
        </Link>
      </header>

      <div className="stats">
        <Card>
          <small className="muted">Products</small>
          <h2 style={{ margin: "4px 0 0" }}>{stats.total}</h2>
        </Card>
        <Card>
          <small className="muted">Out of stock</small>
          <h2 style={{ margin: "4px 0 0" }}>{stats.out}</h2>
        </Card>
        <Card>
          <small className="muted">Inventory value</small>
          <h2 style={{ margin: "4px 0 0" }}>{money(stats.value)}</h2>
        </Card>
      </div>

      <Msg ok={msg} err={err} />

      <div className="chips2">
        <button className={tab === "products" ? "on" : ""} onClick={() => setTab("products")}>
          Products
        </button>
        <button className={tab === "orders" ? "on" : ""} onClick={() => setTab("orders")}>
          Orders
        </button>
      </div>

      {tab === "products" && (
        <>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
            <Btn onClick={() => setShowForm((s) => !s)}>
              {showForm ? "Close" : "+ New Product"}
            </Btn>
          </div>
          {showForm && (
            <NewProductForm
              onDone={(m) => {
                setMsg(m);
                setShowForm(false);
                load();
              }}
              onErr={setErr}
            />
          )}

          {products.length === 0 ? (
            <p className="muted pad">You have no products yet. Add your first one!</p>
          ) : (
            <div className="grid4">
              {products.map((p) => (
                <article key={p.id} className="pcard">
                  <div className="pimg">
                    {p.imageUrl ? (
                      <img src={uploadUrl(p.imageUrl)} alt={p.name} />
                    ) : (
                      <span>{p.name.charAt(0)}</span>
                    )}
                  </div>
                  <h4>{p.name}</h4>
                  <small className="muted">{p.category || "General"}</small>
                  <div className="prow">
                    <b>{money(p.price)}</b>
                    <Badge s={p.stock === 0 ? "OUT_OF_STOCK" : p.stock < 5 ? "LOW_STOCK" : "IN_STOCK"} />
                  </div>
                  <div className="prow">
                    <small className="muted">Stock: {p.stock}</small>
                    <Btn variant="danger" onClick={() => remove(p.id)}>
                      Delete
                    </Btn>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "orders" && (
        <Card>
          <p className="muted">
            Order inbox coming soon. For now, orders appear in the admin panel or via
            notifications. Ask your backend admin to expose{" "}
            <code>GET /orders/merchant-orders</code>.
          </p>
        </Card>
      )}
    </main>
  );
}

/* ---------- New product form ---------- */

function NewProductForm({ onDone, onErr }) {
  const [form, setForm] = useState({
    name: "",
    description: "",
    price: "",
    stock: "",
    category: "",
  });
  const [image, setImage] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.price || !form.stock) {
      onErr("Name, price and stock are required.");
      return;
    }
    setBusy(true);
    onErr("");
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (v !== "") fd.append(k, v);
    });
    if (image) fd.append("image", image);

    try {
      await api("/products", { method: "POST", form: fd });
      onDone("Product created!");
    } catch (e2) {
      onErr(e2.message || "Failed to create product");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="New Product">
      <form onSubmit={submit} className="stack">
        <Field
          label="Name *"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="e.g. Handwoven Habesha Kemis"
        />
        <Field
          label="Description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Short description"
        />
        <div className="row">
          <div className="f">
            <span>Price (ETB) *</span>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
          </div>
          <div className="f">
            <span>Stock *</span>
            <input
              type="number"
              min="0"
              required
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
            />
          </div>
          <div className="f">
            <span>Category</span>
            <input
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              placeholder="Electronics"
            />
          </div>
        </div>
        <label className="f">
          <span>Product image</span>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setImage(e.target.files?.[0] || null)}
          />
        </label>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <Btn busy={busy} onClick={submit}>
            Create Product
          </Btn>
        </div>
      </form>
    </Card>
  );
}