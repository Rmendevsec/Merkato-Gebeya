import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, money, uploadUrl } from "../api.js";

export default function MerchantStore() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    setLoading(true);
    api(`/products/merchant/${id}`, { skipAuth: true })
      .then(setData)
      .catch((e) => setErr(e.message || "Store not found"))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <main className="wrap"><div className="page-loader"><div className="spinner" /></div></main>;
  }

  if (err || !data) {
    return (
      <main className="wrap">
        <div className="card2">
          <h2 style={{ margin: 0 }}>Store unavailable</h2>
          <p className="muted">{err || "This merchant could not be found."}</p>
          <Link to="/shop" className="b">Back to shop</Link>
        </div>
      </main>
    );
  }

  const { merchant, products } = data;
  const initial = (merchant.storeName || "?").charAt(0).toUpperCase();

  return (
    <main className="wrap">
      <header className="card2" style={{
        padding: 24, marginBottom: 24,
        display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap",
      }}>
        <div style={{
          width: 72, height: 72, borderRadius: 18,
          background: "linear-gradient(135deg, #FC5207, #e44700)",
          color: "#fff", display: "grid", placeItems: "center",
          fontSize: 30, fontWeight: 800, flexShrink: 0,
        }}>
          {initial}
        </div>
        <div style={{ flex: 1, minWidth: 200 }}>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>{merchant.storeName}</h1>
          <div style={{ display: "flex", gap: 16, marginTop: 8, flexWrap: "wrap", color: "#667085", fontSize: 14 }}>
            {merchant.avgReviewRating && (
              <span>
                <b style={{ color: "#f59e0b" }}>★ {merchant.avgReviewRating.toFixed(1)}</b>
                {" "}({merchant.totalReviews} review{merchant.totalReviews !== 1 ? "s" : ""})
              </span>
            )}
            {merchant.rating && (
              <span>Rating: <b>{merchant.rating.toFixed(1)}</b></span>
            )}
            <span><b>{products.length}</b> product{products.length !== 1 ? "s" : ""}</span>
            <span>Joined {new Date(merchant.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}</span>
          </div>
        </div>
      </header>

      <h2 style={{ marginBottom: 16 }}>Products</h2>
      {products.length === 0 ? (
        <p className="muted">This merchant has not listed any products yet.</p>
      ) : (
        <div className="grid4">
          {products.map((p) => {
            const img = (p.images?.[0] || p.imageUrl)
              ? uploadUrl(p.images?.[0] || p.imageUrl)
              : null;
            return (
              <Link key={p.id} to={`/product/${p.id}`} className="pcard" style={{ textDecoration: "none", color: "inherit" }}>
                <div className="pimg">
                  {img ? <img src={img} alt={p.name} /> : <span>{p.name[0]}</span>}
                </div>
                <h4>{p.name}</h4>
                {p.category && <small className="muted">{p.category}</small>}
                <div className="prow" style={{ marginTop: 8 }}>
                  <b>{money(p.price)}</b>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}