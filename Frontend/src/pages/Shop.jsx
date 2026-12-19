import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, money, uploadUrl } from "../api.js";
import { useCart } from "../cart.jsx";
import { useAuth } from "../auth.jsx";

export default function Shop() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [drawer, setDrawer] = useState(false);
  const [toast, setToast] = useState("");

  const cart = useCart();
  const { user } = useAuth();
  const nav = useNavigate();

  useEffect(() => {
    (async () => {
      try {
        const d = await api("/products", { skipAuth: true });
        setProducts(d.products || []);
      } catch (e) {
        setErr(e.message || "Failed to load products");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const categories = useMemo(
    () => ["All", ...new Set(products.map((p) => p.category).filter(Boolean))],
    [products]
  );

  const filtered = useMemo(
    () =>
      products.filter(
        (p) =>
          (cat === "All" || p.category === cat) &&
          p.name.toLowerCase().includes(q.trim().toLowerCase())
      ),
    [products, cat, q]
  );

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2200);
  };

  const handleAdd = (p) => {
    if (user && user.role !== "CUSTOMER") {
      return showToast("Only customer accounts can shop.");
    }
    const err = cart.add(p);
    if (err) return showToast(err);
    showToast(`${p.name} added to cart`);
  };

  const goCheckout = () => {
    if (!user) return nav("/auth");
    if (user.role !== "CUSTOMER")
      return showToast("Please create a customer account to checkout.");
    if (!cart.items.length) return;
    setDrawer(false);
    nav("/checkout");
  };

  return (
    <main className="wrap">
      <h1>Shop Merkato</h1>

      <input
        className="search2"
        placeholder="Search products…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      <div className="chips2">
        {categories.map((c) => (
          <button
            key={c}
            className={cat === c ? "on" : ""}
            onClick={() => setCat(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {loading && (
        <div className="page-loader">
          <div className="spinner" />
        </div>
      )}

      {err && <p className="msg bad">{err}</p>}

      {!loading && !err && filtered.length === 0 && (
        <p className="muted pad">No products match your search.</p>
      )}

      <div className="grid4">
        {filtered.map((p) => (
          <article key={p.id} className="pcard">
            <div className="pimg">
              {p.imageUrl ? (
                <img src={uploadUrl(p.imageUrl)} alt={p.name} />
              ) : (
                <span>{p.name.charAt(0)}</span>
              )}
            </div>
            <small>{p.merchantProfile?.storeName || "Vendor"}</small>
            <h4>{p.name}</h4>
            {p.category && <small className="muted">{p.category}</small>}
            <div className="prow">
              <b>{money(p.price)}</b>
              <button
                className="b"
                onClick={() => handleAdd(p)}
                disabled={p.stock <= 0}
                aria-label={`Add ${p.name} to cart`}
              >
                {p.stock <= 0 ? "Out" : "+"}
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Cart button (visible for customers) */}
      {user?.role === "CUSTOMER" && (
        <button
          className="cart-fab"
          onClick={() => setDrawer(true)}
          aria-label={`Open cart, ${cart.count} items`}
        >
          🛒 {cart.count > 0 && <b>{cart.count}</b>}
        </button>
      )}

      {/* Toast */}
      {toast && <div className="toast-top">{toast}</div>}

      {/* Drawer */}
      <div
        className={`scrim2 ${drawer ? "on" : ""}`}
        onClick={() => setDrawer(false)}
      />
      <aside className={`drawer2 ${drawer ? "on" : ""}`} aria-hidden={!drawer}>
        <header>
          <h3>Cart ({cart.count})</h3>
          <button onClick={() => setDrawer(false)} aria-label="Close cart">
            ✕
          </button>
        </header>
        <div className="dbody">
          {cart.items.length === 0 && (
            <p className="muted pad">Your cart is empty.</p>
          )}
          {cart.items.map((i) => (
            <div key={i.productId} className="line">
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>{i.name}</b>
                <div className="muted small">{money(i.price)} each</div>
                <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 6 }}>
                  <button
                    className="b line"
                    style={{ padding: "4px 10px" }}
                    onClick={() => cart.setQty(i.productId, -1)}
                  >
                    −
                  </button>
                  <b>{i.qty}</b>
                  <button
                    className="b line"
                    style={{ padding: "4px 10px" }}
                    onClick={() => cart.setQty(i.productId, +1)}
                  >
                    +
                  </button>
                  <button
                    className="b danger"
                    style={{ padding: "4px 10px", marginLeft: "auto" }}
                    onClick={() => cart.remove(i.productId)}
                  >
                    Remove
                  </button>
                </div>
              </div>
              <b>{money(i.qty * i.price)}</b>
            </div>
          ))}
        </div>
        {cart.items.length > 0 && (
          <footer>
            <div className="line total">
              <span>Total</span>
              <b>{money(cart.subtotal)}</b>
            </div>
            <button className="b" onClick={goCheckout}>
              Proceed to Checkout
            </button>
          </footer>
        )}
      </aside>
    </main>
  );
}