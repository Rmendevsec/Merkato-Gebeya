import "./styles.css"
import React, { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { api, money, uploadUrl } from "../api.js";
import { useCart } from "../cart.jsx";
import { useAuth } from "../auth.jsx";

const CATEGORIES = [
  ["Electronics", "📱"],
  ["Sport", "🏃"],
  ["Food", "🍲"],
  ["Fashion", "👗"],
  ["Shoes", "👟"],
  ["Health & beauty", "💄"],
  ["Books & Education", "📚"],
];

const STEPS = [
  ["Browse Products", "Search or pick a category to find what you need.", "🔍"],
  ["Add to Cart", "Save items to your cart and adjust quantities anytime.", "🛒"],
  ["Secure Checkout", "Pay safely and confirm your delivery address.", "🔒"],
  ["Receive at Home", "Your order arrives at your door, carefully packed.", "📦"],
];

export default function Homepage() {
  const { user } = useAuth();
  const cart = useCart();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [toast, setToast] = useState("");
  const [liveCount, setLiveCount] = useState(0);

  const productsRef = useRef(null);
  const howRef = useRef(null);
  const catsRef = useRef(null);

  /* Fetch real products from backend */
  useEffect(() => {
    (async () => {
      try {
        const res = await api("/products", { skipAuth: true });
        setProducts(res.products || []);
        setErr("");
      } catch (e) {
        setErr(e.message || "Failed to load products");
      } finally {
        setLoading(false);
      }
    })();

    /* Fetch live streams count */
    api("/videos/live", { skipAuth: true })
      .then((r) => setLiveCount(r.count || 0))
      .catch(() => {});
  }, []);

  const flash = (m) => {
    setToast(m);
    setTimeout(() => setToast(""), 2200);
  };

  const add = (p) => {
    if (user && user.role !== "CUSTOMER") return flash("Only customers can add to cart");
    const e = cart.add(p);
    flash(e || `${p.name} added to cart`);
  };

  const go = (ref) => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const filtered = products.filter(
    (p) =>
      (cat === "All" || p.category === cat) &&
      p.name.toLowerCase().includes(q.trim().toLowerCase())
  );

  const featured = products.slice(0, 5);
  const newArrivals = [...products].reverse().slice(0, 8);

  return (
    <div className="mk-home">
      {/* HERO */}
      <section className="mk-hero">
        <div className="mk-badge">🇪🇹 Ethiopia's digital marketplace</div>
        <h1>
          Shop anything from<br />
          <span className="mk-pill">Merkato</span> at your home
        </h1>
        <p>
          Find everything you need from Merkato in one place. Order easily and
          get your items delivered safely to your home.
        </p>
        <div className="mk-cta-row">
          <Link to="/shop" className="mk-btn mk-btn-solid mk-btn-lg">Shop Now</Link>
          <button className="mk-btn mk-btn-line mk-btn-lg" onClick={() => go(howRef)}>Get Started</button>
        </div>
        {liveCount > 0 && (
          <Link to="/live" className="mk-live-pill">
            🔴 <b>{liveCount}</b> live stream{liveCount > 1 ? "s" : ""} happening now →
          </Link>
        )}
      </section>

      {/* Hero collage with real products */}
      {featured.length >= 5 && (
        <div className="mk-collage">
          {featured.map((p, i) => (
            <div key={p.id} className={`mk-collage-card mk-collage-${i}`}>
              <div className="mk-collage-img">
                {p.imageUrl ? (
                  <img src={uploadUrl(p.imageUrl)} alt={p.name} />
                ) : (
                  <span>{p.name[0]}</span>
                )}
              </div>
              <div className="mk-collage-info">
                <strong>{p.name}</strong>
                <span>{money(p.price)}</span>
              </div>
              <button
                className="mk-collage-add"
                onClick={() => add(p)}
                aria-label={`Add ${p.name}`}
              >
                +
              </button>
            </div>
          ))}
        </div>
      )}

      {/* CATEGORIES */}
      <section className="mk-section" ref={catsRef}>
        <div className="mk-section-head">
          <h2>Explore categories</h2>
          <Link to="/shop" className="mk-view-all">View All →</Link>
        </div>
        <div className="mk-cat-row">
          {CATEGORIES.map(([name, emoji]) => (
            <Link
              key={name}
              to="/shop"
              className="mk-cat-card"
              onClick={(e) => {
                // Optional: pre-set category filter via URL
                // e.preventDefault(); ...
              }}
            >
              <span className="mk-cat-emoji">{emoji}</span>
              <span className="mk-cat-name">{name}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* TRENDING PRODUCTS */}
      <section className="mk-section" ref={productsRef}>
        <div className="mk-section-head">
          <h2>Trending Products</h2>
          <Link to="/shop" className="mk-view-all">View All →</Link>
        </div>
        <p className="mk-section-sub">
          Check out what's trending on Merkato right now. Top picks loved by
          customers, ready for delivery.
        </p>

        <input
          className="mk-search"
          placeholder="Search products…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />

        <div className="mk-chips">
          {["All", ...CATEGORIES.map((c) => c[0])].map((c) => (
            <button
              key={c}
              className={`mk-chip ${cat === c ? "on" : ""}`}
              onClick={() => setCat(c)}
            >
              {c}
            </button>
          ))}
        </div>

        {loading && <div className="mk-loader"><div className="mk-spinner" /></div>}
        {err && <p className="mk-msg mk-msg-bad">{err}</p>}
        {!loading && !err && filtered.length === 0 && (
          <p className="mk-empty">No products match your search. Try another category.</p>
        )}

        <div className="mk-grid">
          {filtered.slice(0, 8).map((p) => (
            <article key={p.id} className="mk-product">
              <div className="mk-product-img">
                {p.imageUrl ? (
                  <img src={uploadUrl(p.imageUrl)} alt={p.name} />
                ) : (
                  <span>{p.name[0]}</span>
                )}
                {p.stock <= 0 && <span className="mk-tag mk-tag-out">Out of stock</span>}
                {p.stock > 0 && p.stock < 5 && (
                  <span className="mk-tag mk-tag-low">Only {p.stock} left</span>
                )}
              </div>
              <div className="mk-product-info">
                <small>{p.merchantProfile?.storeName || "Vendor"}</small>
                <h3>{p.name}</h3>
                {p.category && <span className="mk-cat-tag">{p.category}</span>}
                <div className="mk-product-row">
                  <b>{money(p.price)}</b>
                  <button
                    className="mk-product-add"
                    onClick={() => add(p)}
                    disabled={p.stock <= 0}
                    aria-label={`Add ${p.name} to cart`}
                  >
                    {p.stock <= 0 ? "Out" : "+"}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mk-section" ref={howRef}>
        <h2>Shop in 4 Simple Steps</h2>
        <p className="mk-section-sub">
          From browsing to delivery, shopping on Merkato is effortless.
        </p>
        <div className="mk-steps">
          {STEPS.map(([title, desc, icon], i) => (
            <div key={title} className="mk-step">
              <div className="mk-step-num">{i + 1}</div>
              <div className="mk-step-icon">{icon}</div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* LIVE + FEED PROMO */}
      <section className="mk-section">
        <h2>Watch & Shop</h2>
        <p className="mk-section-sub">
          Discover products through short videos and live streams from local vendors.
        </p>
        <div className="mk-promo-grid">
          <Link to="/feed" className="mk-promo-card">
            <div className="mk-promo-icon">🎬</div>
            <h3>Swipe the Feed</h3>
            <p>Short videos from merchants — tap to add to cart instantly.</p>
            <span className="mk-promo-cta">Open Feed →</span>
          </Link>
          <Link to="/live" className="mk-promo-card mk-promo-live">
            <div className="mk-promo-icon">🔴</div>
            <h3>Live Shopping</h3>
            <p>Watch merchants go live with flash sales and new arrivals.</p>
            <span className="mk-promo-cta">Watch Live →</span>
          </Link>
        </div>
      </section>

      {/* CTA */}
      <section className="mk-section mk-cta-section">
        <h2>Ready to start selling?</h2>
        <p>Join thousands of Ethiopian merchants on Merkato Gebeya.</p>
        <div className="mk-cta-row">
          <Link to="/auth?mode=register&role=merchant" className="mk-btn mk-btn-solid mk-btn-lg">
            Become a Merchant
          </Link>
          <Link to="/auth?mode=register&role=driver" className="mk-btn mk-btn-line mk-btn-lg">
            Become a Driver
          </Link>
        </div>
      </section>

      {toast && <div className="mk-toast">{toast}</div>}
    </div>
  );
}