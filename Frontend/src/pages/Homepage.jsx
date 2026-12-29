import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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
  ["Browse", "Search or pick a category", "🔍"],
  ["Add to Cart", "Save items and adjust quantities", "🛒"],
  ["Checkout", "Pay safely, confirm delivery", "🔒"],
  ["Delivered", "Your order arrives at home", "📦"],
];

/* ============ HELPERS ============ */

function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.classList.add("in");
          io.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

const Reveal = ({ as: T = "div", className = "", children, ...p }) => {
  const ref = useReveal();
  return <T ref={ref} className={`fz-rv ${className}`} {...p}>{children}</T>;
};

/* ============ MAIN ============ */

export default function Homepage() {
  const nav = useNavigate();
  const cart = useCart();
  const { user } = useAuth();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [liveCount, setLiveCount] = useState(0);
  const [toast, setToast] = useState("");
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const heroRef = useRef(null);
  const productsRef = useRef(null);
  const howRef = useRef(null);
  const catsRef = useRef(null);
  const spotlightRef = useRef(null);

  /* Fetch products + live count from backend */
  useEffect(() => {
    (async () => {
      try {
        const res = await api("/products", { skipAuth: true });
        setProducts(res.products || []);
      } catch (e) {
        setErr(e.message || "Failed to load products");
      } finally {
        setLoading(false);
      }
    })();
    api("/videos/live", { skipAuth: true })
      .then((r) => setLiveCount(r.count || 0))
      .catch(() => {});
  }, []);

  /* Navbar scroll effect */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* Cursor spotlight — follows mouse over hero */
  useEffect(() => {
    const el = heroRef.current;
    const spot = spotlightRef.current;
    if (!el || !spot) return;
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      spot.style.setProperty("--x", `${e.clientX - r.left}px`);
      spot.style.setProperty("--y", `${e.clientY - r.top}px`);
    };
    const onLeave = () => {
      spot.style.setProperty("--x", "-1000px");
      spot.style.setProperty("--y", "-1000px");
    };
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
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

  const filtered = useMemo(
    () =>
      products.filter(
        (p) =>
          (cat === "All" || p.category === cat) &&
          p.name.toLowerCase().includes(q.trim().toLowerCase())
      ),
    [products, cat, q]
  );

  const featured = products.slice(0, 5);
  const newArrivals = [...products].reverse().slice(0, 8);

  return (
    <div className="fz">
      <style>{css}</style>

      {/* Animated background layer */}
      <div className="fz-bg" aria-hidden="true">
        <div className="fz-mesh" />
        <div className="fz-grid" />
        <div className="fz-orb fz-orb-1" />
        <div className="fz-orb fz-orb-2" />
        <div className="fz-orb fz-orb-3" />
      </div>

      {/* Scroll progress bar */}
      <ScrollProgress />

      {/* NAVBAR */}
      <header className={`fz-nav ${scrolled ? "sc" : ""}`}>
        <Link to="/" className="fz-brand">
          <span className="fz-brand-mark">M</span>
          <span className="fz-brand-text">Merkato<span>Gebeya</span></span>
        </Link>

        <nav className={`fz-links ${menuOpen ? "show" : ""}`}>
          {[
            ["Home", "top"],
            ["Categories", "cats"],
            ["Products", "products"],
            ["How it works", "how"],
            ["New", "new"],
          ].map(([label, id]) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={(e) => {
                e.preventDefault();
                setMenuOpen(false);
                document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="fz-actions">
          {user ? (
            <Link to="/dashboard" className="fz-btn fz-btn-solid fz-btn-sm">
              Dashboard
            </Link>
          ) : (
            <>
              <Link to="/auth" className="fz-btn fz-btn-ghost fz-btn-sm hide-m">
                Login
              </Link>
              <Link to="/auth?mode=register" className="fz-btn fz-btn-solid fz-btn-sm">
                Register
              </Link>
            </>
          )}
          <button
            className="fz-burger"
            onClick={() => setMenuOpen((m) => !m)}
            aria-label="Menu"
          >
            {menuOpen ? "✕" : "☰"}
          </button>
        </div>
      </header>

      {/* HERO */}
      <section id="top" ref={heroRef} className="fz-hero">
        <div className="fz-spotlight" ref={spotlightRef} aria-hidden="true" />

        <div className="fz-hero-badge">
          <span className="fz-hero-badge-dot" />
          Ethiopia's digital marketplace
          <span className="fz-hero-badge-new">NEW</span>
        </div>

        <h1 className="fz-hero-title">
          Shop anything from
          <br />
          <span className="fz-pill">Merkato</span> at your home
        </h1>

        <p className="fz-hero-sub">
          Everything you need, one place. Order easily — delivered safely to your door.
        </p>

        <div className="fz-hero-cta">
          <button className="fz-btn fz-btn-solid fz-btn-lg" onClick={() => go(productsRef)}>
            Shop Now
            <span className="fz-btn-arrow">→</span>
          </button>
          <button className="fz-btn fz-btn-ghost fz-btn-lg" onClick={() => go(howRef)}>
            How it works
          </button>
        </div>

        <div className="fz-hero-stats">
          <div className="fz-stat">
            <strong>{products.length}+</strong>
            <span>Products</span>
          </div>
          <div className="fz-stat-sep" />
          <div className="fz-stat">
            <strong>10k+</strong>
            <span>Vendors</span>
          </div>
          <div className="fz-stat-sep" />
          <div className="fz-stat">
            <strong>4.9★</strong>
            <span>Rating</span>
          </div>
        </div>

        {liveCount > 0 && (
          <Link to="/live" className="fz-live-pulse">
            <span className="fz-live-dot" />
            <strong>{liveCount}</strong> live {liveCount === 1 ? "stream" : "streams"} happening now
            <span className="fz-live-arrow">→</span>
          </Link>
        )}
      </section>

      {/* HERO COLLAGE — real products */}
      {featured.length >= 5 && (
        <div className="fz-collage">
          {featured.map((p, i) => (
            <div
              key={p.id}
              className={`fz-collage-card fz-collage-${i}`}
              style={{ animationDelay: `${i * 0.9}s` }}
            >
              <div className="fz-collage-img">
                {p.imageUrl ? (
                  <img src={uploadUrl(p.imageUrl)} alt={p.name} />
                ) : (
                  <span>{p.name.charAt(0)}</span>
                )}
              </div>
              <div className="fz-collage-info">
                <strong>{p.name}</strong>
                <span>{money(p.price)}</span>
              </div>
              <button
                className="fz-collage-add"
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
      <section id="cats" ref={catsRef} className="fz-sec">
        <Reveal className="fz-sec-head">
          <div>
            <div className="fz-eyebrow">01 · Categories</div>
            <h2>Explore by category</h2>
          </div>
          <Link to="/shop" className="fz-view-all">
            View All <span>→</span>
          </Link>
        </Reveal>

        <Reveal className="fz-cat-row">
          {CATEGORIES.map(([name, emoji], i) => (
            <Link
              key={name}
              to="/shop"
              className="fz-cat-card"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <span className="fz-cat-emoji">{emoji}</span>
              <span className="fz-cat-name">{name}</span>
              <span className="fz-cat-arrow">→</span>
            </Link>
          ))}
        </Reveal>
      </section>

      {/* TRENDING */}
      <section id="products" ref={productsRef} className="fz-sec">
        <Reveal className="fz-sec-head">
          <div>
            <div className="fz-eyebrow">02 · Trending</div>
            <h2>Trending Products</h2>
            <p className="fz-sec-sub">
              Top picks loved by customers, ready for delivery.
            </p>
          </div>
        </Reveal>

        <div className="fz-search-wrap">
          <span className="fz-search-icon">🔎</span>
          <input
            className="fz-search"
            placeholder="Search products…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        <div className="fz-chips">
          {["All", ...CATEGORIES.map((c) => c[0])].map((c) => (
            <button
              key={c}
              className={`fz-chip ${cat === c ? "on" : ""}`}
              onClick={() => setCat(c)}
            >
              {c}
            </button>
          ))}
        </div>

        {loading && (
          <div className="fz-loader">
            <div className="fz-spinner" />
          </div>
        )}

        {err && <p className="fz-msg fz-msg-bad">{err}</p>}

        {!loading && !err && filtered.length === 0 && (
          <div className="fz-empty">
            <div className="fz-empty-icon">🔍</div>
            <h3>No products found</h3>
            <p>Try another category or clear your search.</p>
          </div>
        )}

        <div className="fz-grid">
          {filtered.slice(0, 8).map((p, i) => (
            <article
              key={p.id}
              className="fz-product"
              style={{ animationDelay: `${i * 40}ms` }}
            >
              <div className="fz-product-img">
                {p.imageUrl ? (
                  <img src={uploadUrl(p.imageUrl)} alt={p.name} />
                ) : (
                  <span>{p.name.charAt(0)}</span>
                )}
                {p.stock <= 0 && <span className="fz-tag fz-tag-out">Out of stock</span>}
                {p.stock > 0 && p.stock < 5 && (
                  <span className="fz-tag fz-tag-low">Only {p.stock} left</span>
                )}
                <div className="fz-product-shine" />
              </div>
              <div className="fz-product-info">
                <small>{p.merchantProfile?.storeName || "Vendor"}</small>
                <h3>{p.name}</h3>
                {p.category && <span className="fz-cat-tag">{p.category}</span>}
                <div className="fz-product-row">
                  <b>{money(p.price)}</b>
                  <button
                    className="fz-product-add"
                    onClick={() => add(p)}
                    disabled={p.stock <= 0}
                    aria-label={`Add ${p.name}`}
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
      <section id="how" ref={howRef} className="fz-sec">
        <Reveal className="fz-sec-head">
          <div>
            <div className="fz-eyebrow">03 · How it works</div>
            <h2>Shop in 4 simple steps</h2>
            <p className="fz-sec-sub">
              From browsing to delivery, effortless.
            </p>
          </div>
        </Reveal>

        <div className="fz-steps">
          {STEPS.map(([title, desc, icon], i) => (
            <Reveal key={title} className="fz-step" style={{ "--i": i }}>
              <div className="fz-step-num">0{i + 1}</div>
              <div className="fz-step-icon">{icon}</div>
              <h3>{title}</h3>
              <p>{desc}</p>
              <div className="fz-step-line" />
            </Reveal>
          ))}
        </div>
      </section>

      {/* NEW ARRIVALS */}
      <section id="new" className="fz-sec">
        <Reveal className="fz-sec-head">
          <div>
            <div className="fz-eyebrow">04 · Fresh</div>
            <h2>New arrivals</h2>
          </div>
          <Link to="/shop" className="fz-view-all">
            View All <span>→</span>
          </Link>
        </Reveal>

        <div className="fz-rail">
          {newArrivals.map((p, i) => (
            <article key={p.id} className="fz-rail-card" style={{ animationDelay: `${i * 60}ms` }}>
              <div className="fz-rail-img">
                {p.imageUrl ? (
                  <img src={uploadUrl(p.imageUrl)} alt={p.name} />
                ) : (
                  <span>{p.name.charAt(0)}</span>
                )}
                <span className="fz-rail-new">NEW</span>
              </div>
              <div className="fz-rail-info">
                <h3>{p.name}</h3>
                <div>
                  <b>{money(p.price)}</b>
                  <button
                    className="fz-rail-add"
                    onClick={() => add(p)}
                    disabled={p.stock <= 0}
                    aria-label={`Add ${p.name}`}
                  >
                    +
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* LIVE + FEED PROMO */}
      <section className="fz-sec">
        <Reveal className="fz-sec-head">
          <div>
            <div className="fz-eyebrow">05 · Watch & Shop</div>
            <h2>Video & live shopping</h2>
          </div>
        </Reveal>

        <div className="fz-promo-grid">
          <Reveal className="fz-promo fz-promo-feed">
            <div className="fz-promo-bg" />
            <div className="fz-promo-icon">🎬</div>
            <div className="fz-promo-content">
              <h3>Swipe the Feed</h3>
              <p>Short videos from merchants — tap to add to cart instantly.</p>
              <span className="fz-promo-cta">
                Open Feed <span>→</span>
              </span>
            </div>
            <Link to="/feed" className="fz-promo-link" aria-label="Open feed" />
          </Reveal>

          <Reveal className="fz-promo fz-promo-live">
            <div className="fz-promo-bg" />
            <div className="fz-promo-icon">🔴</div>
            <div className="fz-promo-content">
              <h3>Live Shopping</h3>
              <p>Watch merchants go live with flash sales and new arrivals.</p>
              <span className="fz-promo-cta">
                Watch Live <span>→</span>
              </span>
            </div>
            <Link to="/live" className="fz-promo-link" aria-label="Watch live" />
          </Reveal>
        </div>
      </section>

      {/* CTA */}
      <section className="fz-sec fz-cta-sec">
        <Reveal>
          <div className="fz-cta-box">
            <div className="fz-cta-glow" />
            <div className="fz-eyebrow">06 · Join us</div>
            <h2>Ready to start selling?</h2>
            <p>Join thousands of Ethiopian merchants on Merkato Gebeya.</p>
            <div className="fz-cta-buttons">
              <Link to="/auth?mode=register&role=merchant" className="fz-btn fz-btn-solid fz-btn-lg">
                Become a Merchant
              </Link>
              <Link to="/auth?mode=register&role=driver" className="fz-btn fz-btn-ghost fz-btn-lg">
                Become a Driver
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      {/* FOOTER */}
      <footer className="fz-foot">
        <div className="fz-foot-top">
          <div className="fz-foot-brand">
            <span className="fz-brand-mark">M</span>
            <div>
              <strong>Merkato Gebeya</strong>
              <small>Ethiopia's digital marketplace</small>
            </div>
          </div>
          <div className="fz-foot-links">
            <Link to="/shop">Shop</Link>
            <Link to="/feed">Feed</Link>
            <Link to="/live">Live</Link>
            <Link to="/auth?mode=register&role=merchant">Sell</Link>
            <Link to="/auth?mode=register&role=driver">Deliver</Link>
          </div>
        </div>
        <div className="fz-foot-bottom">
          <span>© {new Date().getFullYear()} Merkato Gebeya. All rights reserved.</span>
          <div className="fz-pay">
            {["Telebirr", "CBE Birr", "Visa", "Mastercard"].map((m) => (
              <span key={m}>{m}</span>
            ))}
          </div>
        </div>
      </footer>

      {toast && <div className="fz-toast">{toast}</div>}
    </div>
  );
}

/* ============ SCROLL PROGRESS ============ */
function ScrollProgress() {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement;
      setProgress(
        (window.scrollY / Math.max(1, h.scrollHeight - h.clientHeight)) * 100
      );
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <div className="fz-progress">
      <div className="fz-progress-bar" style={{ width: `${progress}%` }} />
    </div>
  );
}

/* ============ STYLES ============ */
const css = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

.fz {
  --o: #FC5207;
  --o2: #e44700;
  --ink: #0b1220;
  --mut: #667085;
  --bg: #f5f6f8;
  --ln: #e6e8ec;
  font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
  color: var(--ink);
  background: #fff;
  overflow-x: clip;
  -webkit-font-smoothing: antialiased;
  line-height: 1.5;
  position: relative;
}
.fz * { box-sizing: border-box; margin: 0; }
.fz button { font: inherit; color: inherit; border: 0; background: none; cursor: pointer; }
.fz a { color: inherit; text-decoration: none; }
.fz ul { list-style: none; padding: 0; }
.fz :focus-visible { outline: 2px solid var(--o); outline-offset: 3px; }

/* ============ BACKGROUND ============ */
.fz-bg {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
  background: radial-gradient(ellipse at top, #fff7f2 0%, #fff 55%);
}
.fz-mesh {
  position: absolute;
  inset: -50%;
  background:
    radial-gradient(circle at 20% 30%, rgba(252, 82, 7, 0.10) 0%, transparent 40%),
    radial-gradient(circle at 80% 20%, rgba(255, 82, 8, 0.08) 0%, transparent 40%),
    radial-gradient(circle at 40% 80%, rgba(252, 82, 7, 0.06) 0%, transparent 40%),
    radial-gradient(circle at 90% 90%, rgba(255, 100, 50, 0.08) 0%, transparent 40%);
  animation: meshDrift 22s ease-in-out infinite alternate;
  filter: blur(40px);
}
.fz-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(252, 82, 7, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(252, 82, 7, 0.06) 1px, transparent 1px);
  background-size: 60px 60px;
  mask-image: radial-gradient(ellipse at center, black 30%, transparent 75%);
  -webkit-mask-image: radial-gradient(ellipse at center, black 30%, transparent 75%);
  animation: gridShift 30s linear infinite;
}
.fz-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(60px);
  opacity: 0.55;
  animation: orbFloat 16s ease-in-out infinite;
}
.fz-orb-1 { width: 420px; height: 420px; background: #FF7A3D; top: -140px; left: -140px; animation-delay: 0s; }
.fz-orb-2 { width: 520px; height: 520px; background: #FFB088; bottom: -200px; right: -180px; animation-delay: 2s; }
.fz-orb-3 { width: 340px; height: 340px; background: #FFD5C0; top: 42%; left: 45%; animation-delay: 4s; }

@keyframes meshDrift {
  from { transform: translate(0, 0) scale(1); }
  to   { transform: translate(4%, 4%) scale(1.05); }
}
@keyframes gridShift {
  to { background-position: 60px 60px; }
}
@keyframes orbFloat {
  0%, 100% { transform: translate(0, 0) scale(1); }
  50%      { transform: translate(20px, -20px) scale(1.08); }
}

/* ============ PROGRESS BAR ============ */
.fz-progress {
  position: fixed; top: 0; left: 0; right: 0;
  height: 3px; background: transparent; z-index: 100;
}
.fz-progress-bar {
  height: 100%; background: linear-gradient(90deg, #FC5207, #ff8a4c);
  transition: width 0.1s linear;
  box-shadow: 0 0 12px rgba(252, 82, 7, 0.6);
}

/* ============ NAVBAR ============ */
.fz-nav {
  position: sticky; top: 0; z-index: 90;
  display: flex; align-items: center; justify-content: space-between;
  gap: 20px;
  padding: 14px clamp(16px, 4vw, 56px);
  background: rgba(255, 255, 255, 0);
  transition: all 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.fz-nav.sc {
  background: rgba(255, 255, 255, 0.82);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: 0 1px 0 var(--ln), 0 10px 40px -20px rgba(16, 24, 40, 0.2);
}
.fz-brand { display: flex; align-items: center; gap: 12px; font-weight: 800; font-size: 19px; }
.fz-brand-mark {
  width: 38px; height: 38px; border-radius: 11px;
  background: linear-gradient(135deg, #FC5207, #e44700);
  color: #fff; font-weight: 900; font-size: 18px;
  display: grid; place-items: center;
  box-shadow: 0 8px 20px -8px rgba(252, 82, 7, 0.6);
  transition: transform 0.3s;
}
.fz-brand:hover .fz-brand-mark { transform: rotate(-8deg) scale(1.05); }
.fz-brand-text span { color: var(--o); }

.fz-links { display: flex; gap: clamp(18px, 3vw, 40px); font-weight: 500; font-size: 15px; }
.fz-links a {
  position: relative; padding: 4px 0; color: #344054;
  transition: color 0.2s;
}
.fz-links a::after {
  content: ""; position: absolute; left: 0; bottom: -2px;
  height: 2px; width: 100%; background: var(--o);
  transform: scaleX(0); transform-origin: left;
  transition: transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.fz-links a:hover { color: var(--o); }
.fz-links a:hover::after { transform: scaleX(1); }

.fz-actions { display: flex; align-items: center; gap: 10px; }

.fz-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  padding: 12px 26px; border-radius: 99px;
  font-weight: 600; font-size: 14px;
  transition: all 0.25s cubic-bezier(0.2, 0.8, 0.2, 1);
  white-space: nowrap;
}
.fz-btn-sm { padding: 9px 20px; font-size: 13px; }
.fz-btn-lg { padding: 16px 36px; font-size: 15px; }
.fz-btn-solid {
  background: linear-gradient(135deg, #FC5207, #e44700);
  color: #fff;
  box-shadow: 0 10px 24px -10px rgba(252, 82, 7, 0.7);
}
.fz-btn-solid:hover {
  transform: translateY(-2px);
  box-shadow: 0 16px 32px -10px rgba(252, 82, 7, 0.85);
}
.fz-btn-ghost {
  background: #fff; color: #101828;
  border: 1.5px solid var(--ln);
}
.fz-btn-ghost:hover {
  border-color: var(--o); color: var(--o);
  transform: translateY(-2px);
}
.fz-btn-arrow {
  display: inline-block;
  transition: transform 0.25s;
}
.fz-btn:hover .fz-btn-arrow { transform: translateX(4px); }

.fz-burger {
  display: none;
  width: 44px; height: 44px; border-radius: 50%;
  background: #fff; border: 1px solid var(--ln);
  font-size: 18px;
}

/* ============ HERO ============ */
.fz-hero {
  position: relative;
  text-align: center;
  padding: clamp(60px, 9vw, 120px) 20px clamp(40px, 6vw, 60px);
  max-width: 1200px;
  margin: 0 auto;
  z-index: 1;
}
.fz-spotlight {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(
    400px circle at var(--x, -1000px) var(--y, -1000px),
    rgba(252, 82, 7, 0.18),
    transparent 65%
  );
  transition: background 0.1s;
  border-radius: 40px;
}
.fz-hero-badge {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 8px 8px 8px 14px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(252, 82, 7, 0.2);
  color: var(--o); font-weight: 600; font-size: 13px;
  margin-bottom: 28px;
  box-shadow: 0 10px 30px -12px rgba(252, 82, 7, 0.3);
  animation: up 0.6s both;
}
.fz-hero-badge-dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: #12b76a;
  box-shadow: 0 0 0 4px rgba(18, 183, 106, 0.2);
  animation: pulse 2s ease-in-out infinite;
}
.fz-hero-badge-new {
  background: var(--o); color: #fff;
  padding: 3px 10px; border-radius: 99px;
  font-size: 10px; font-weight: 800; letter-spacing: 0.5px;
}
.fz-hero-title {
  font-weight: 500;
  font-size: clamp(34px, 5.5vw, 76px);
  line-height: 1.15;
  letter-spacing: -0.03em;
  animation: up 0.7s 0.15s both;
}
.fz-pill {
  display: inline-block;
  background: linear-gradient(135deg, #FC5207 0%, #ff7a3d 50%, #FC5207 100%);
  background-size: 200% 200%;
  color: #fff;
  border-radius: 99px;
  padding: 0 0.4em;
  line-height: 1.3;
  box-shadow: 0 16px 40px -12px rgba(252, 82, 7, 0.6);
  animation: shimmer 4s ease-in-out infinite;
}
.fz-hero-sub {
  max-width: 640px;
  margin: 26px auto 0;
  color: var(--mut);
  font-size: clamp(15px, 1.4vw, 20px);
  line-height: 1.55;
  animation: up 0.7s 0.25s both;
}
.fz-hero-cta {
  display: flex; gap: 14px;
  justify-content: center;
  margin-top: 40px;
  flex-wrap: wrap;
  animation: up 0.7s 0.35s both;
}
.fz-hero-stats {
  display: flex; justify-content: center;
  align-items: center;
  gap: clamp(20px, 4vw, 48px);
  margin-top: 56px;
  animation: up 0.7s 0.45s both;
}
.fz-stat { text-align: center; }
.fz-stat strong {
  display: block;
  font-size: clamp(24px, 2.6vw, 34px);
  font-weight: 800;
  background: linear-gradient(135deg, #FC5207, #ff8a4c);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  line-height: 1;
}
.fz-stat span {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: var(--mut);
  letter-spacing: 0.5px;
  text-transform: uppercase;
  font-weight: 600;
}
.fz-stat-sep {
  width: 1px; height: 32px;
  background: linear-gradient(to bottom, transparent, var(--ln), transparent);
}

.fz-live-pulse {
  display: inline-flex; align-items: center; gap: 10px;
  margin-top: 28px;
  padding: 12px 24px 12px 16px;
  border-radius: 99px;
  background: #fff;
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #101828;
  font-weight: 500;
  font-size: 14px;
  box-shadow: 0 12px 32px -12px rgba(239, 68, 68, 0.35);
  transition: all 0.25s;
  animation: up 0.7s 0.55s both;
}
.fz-live-pulse:hover {
  transform: translateY(-2px);
  box-shadow: 0 16px 40px -12px rgba(239, 68, 68, 0.5);
}
.fz-live-pulse strong { color: #ef4444; }
.fz-live-dot {
  width: 10px; height: 10px; border-radius: 50%;
  background: #ef4444;
  box-shadow: 0 0 0 6px rgba(239, 68, 68, 0.25);
  animation: pulseRed 1.5s ease-in-out infinite;
}
.fz-live-arrow { transition: transform 0.25s; }
.fz-live-pulse:hover .fz-live-arrow { transform: translateX(4px); }

@keyframes pulse { 50% { opacity: 0.5; } }
@keyframes pulseRed {
  0%, 100% { box-shadow: 0 0 0 6px rgba(239, 68, 68, 0.25); }
  50%      { box-shadow: 0 0 0 12px rgba(239, 68, 68, 0.05); }
}
@keyframes shimmer {
  0%, 100% { background-position: 0% 50%; }
  50%      { background-position: 100% 50%; }
}
@keyframes up {
  from { opacity: 0; transform: translateY(20px); }
  to   { opacity: 1; transform: none; }
}

/* ============ COLLAGE ============ */
.fz-collage {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 16px;
  max-width: 1280px;
  margin: clamp(40px, 6vw, 80px) auto 0;
  padding: 0 24px;
  align-items: end;
  position: relative;
  z-index: 1;
}
.fz-collage-card {
  background: #fff;
  border-radius: 22px;
  padding: 12px;
  border: 1px solid var(--ln);
  box-shadow: 0 24px 60px -28px rgba(16, 24, 40, 0.3);
  transition: all 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
  position: relative;
  animation: bob 6s ease-in-out infinite;
}
.fz-collage-card:hover {
  transform: translateY(-10px) scale(1.03);
  box-shadow: 0 32px 80px -28px rgba(252, 82, 7, 0.5);
  border-color: var(--o);
}
.fz-collage-1, .fz-collage-3 { transform: translateY(-24px); }
.fz-collage-img {
  aspect-ratio: 1;
  border-radius: 14px;
  background: linear-gradient(135deg, #ffe6d9, #ffd0b8);
  display: grid; place-items: center;
  font-size: 42px; font-weight: 800; color: var(--o);
  overflow: hidden;
  margin-bottom: 10px;
}
.fz-collage-img img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.5s; }
.fz-collage-card:hover .fz-collage-img img { transform: scale(1.1); }
.fz-collage-info {
  display: flex; flex-direction: column; gap: 3px;
  text-align: left; padding: 0 4px;
}
.fz-collage-info strong {
  font-size: 12px; color: #101828; font-weight: 700;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.fz-collage-info span {
  font-size: 12px; font-weight: 800; color: var(--o);
}
.fz-collage-add {
  position: absolute; top: 20px; right: 20px;
  width: 36px; height: 36px; border-radius: 50%;
  background: linear-gradient(135deg, #FC5207, #e44700);
  color: #fff; font-size: 22px; font-weight: 700;
  display: grid; place-items: center;
  opacity: 0; transform: scale(0.6) rotate(-45deg);
  transition: all 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
  box-shadow: 0 8px 20px -4px rgba(252, 82, 7, 0.7);
  z-index: 2;
}
.fz-collage-card:hover .fz-collage-add {
  opacity: 1; transform: scale(1) rotate(0deg);
}
.fz-collage-add:hover {
  transform: scale(1.15) rotate(90deg) !important;
}

@keyframes bob {
  50% { transform: translateY(-8px); }
}

/* ============ SECTIONS ============ */
.fz-sec {
  max-width: 1280px;
  margin: 0 auto;
  padding: clamp(60px, 8vw, 110px) clamp(16px, 4vw, 32px) 0;
  position: relative;
  z-index: 1;
}
.fz-sec-head {
  display: flex; justify-content: space-between;
  align-items: flex-end; gap: 24px;
  margin-bottom: 32px;
  flex-wrap: wrap;
}
.fz-eyebrow {
  display: inline-block;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 2px;
  color: var(--o);
  margin-bottom: 12px;
  padding: 4px 12px;
  background: rgba(252, 82, 7, 0.08);
  border-radius: 99px;
}
.fz-sec h2 {
  font-size: clamp(28px, 3.4vw, 46px);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.1;
  margin: 0;
}
.fz-sec-sub {
  color: var(--mut);
  font-size: clamp(14px, 1.2vw, 17px);
  max-width: 560px;
  margin-top: 12px;
}
.fz-view-all {
  display: inline-flex; align-items: center; gap: 8px;
  color: var(--o); font-weight: 700; font-size: 14px;
  padding: 10px 18px; border-radius: 99px;
  background: rgba(252, 82, 7, 0.08);
  transition: all 0.25s;
}
.fz-view-all:hover {
  background: var(--o); color: #fff;
  transform: translateX(4px);
}
.fz-view-all span { transition: transform 0.25s; }
.fz-view-all:hover span { transform: translateX(4px); }

/* Reveal */
.fz-rv {
  opacity: 0;
  transform: translateY(30px);
  transition: opacity 0.8s cubic-bezier(0.2, 0.8, 0.2, 1),
              transform 0.8s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.fz-rv.in {
  opacity: 1;
  transform: none;
}

/* ============ CATEGORIES ============ */
.fz-cat-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 14px;
}
.fz-cat-card {
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 10px;
  padding: 24px 12px;
  background: #fff;
  border: 1px solid var(--ln);
  border-radius: 22px;
  transition: all 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
  position: relative;
  overflow: hidden;
}
.fz-cat-card::before {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(252, 82, 7, 0.05), rgba(252, 82, 7, 0));
  opacity: 0;
  transition: opacity 0.3s;
}
.fz-cat-card:hover {
  transform: translateY(-6px);
  border-color: var(--o);
  box-shadow: 0 20px 40px -16px rgba(252, 82, 7, 0.35);
}
.fz-cat-card:hover::before { opacity: 1; }
.fz-cat-emoji {
  font-size: 36px;
  line-height: 1;
  transition: transform 0.3s;
}
.fz-cat-card:hover .fz-cat-emoji { transform: scale(1.15) rotate(-8deg); }
.fz-cat-name {
  font-size: 13px;
  font-weight: 700;
  color: #101828;
  text-align: center;
  position: relative; z-index: 1;
}
.fz-cat-arrow {
  position: absolute;
  top: 12px; right: 12px;
  width: 22px; height: 22px;
  border-radius: 50%;
  background: var(--o); color: #fff;
  display: grid; place-items: center;
  font-size: 12px;
  opacity: 0; transform: translate(-6px, 6px);
  transition: all 0.3s;
}
.fz-cat-card:hover .fz-cat-arrow {
  opacity: 1; transform: translate(0, 0);
}

/* ============ SEARCH + CHIPS ============ */
.fz-search-wrap {
  position: relative;
  max-width: 520px;
  margin-bottom: 20px;
}
.fz-search-icon {
  position: absolute; left: 20px; top: 50%;
  transform: translateY(-50%);
  font-size: 16px;
}
.fz-search {
  width: 100%; height: 52px;
  padding: 0 22px 0 48px;
  border-radius: 99px;
  border: 1.5px solid var(--ln);
  background: #fff;
  font: 500 15px 'Plus Jakarta Sans', sans-serif;
  color: var(--ink);
  outline: none;
  transition: all 0.2s;
  box-shadow: 0 4px 16px -8px rgba(16, 24, 40, 0.1);
}
.fz-search:focus {
  border-color: var(--o);
  box-shadow: 0 0 0 4px rgba(252, 82, 7, 0.12), 0 12px 30px -12px rgba(252, 82, 7, 0.35);
}

.fz-chips {
  display: flex; gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 32px;
}
.fz-chip {
  padding: 10px 20px;
  border-radius: 99px;
  border: 1.5px solid var(--ln);
  background: #fff;
  font-size: 13px; font-weight: 600;
  color: var(--mut);
  transition: all 0.2s;
}
.fz-chip:hover {
  border-color: var(--o); color: var(--o);
}
.fz-chip.on {
  background: linear-gradient(135deg, #101828, #344054);
  border-color: #101828;
  color: #fff;
  box-shadow: 0 8px 20px -8px rgba(16, 24, 40, 0.5);
}

/* ============ PRODUCT GRID ============ */
.fz-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 22px;
}
.fz-product {
  background: #fff;
  border-radius: 24px;
  overflow: hidden;
  border: 1px solid var(--ln);
  transition: all 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
  position: relative;
  animation: up 0.5s both;
}
.fz-product:hover {
  transform: translateY(-8px);
  box-shadow: 0 32px 60px -30px rgba(252, 82, 7, 0.4);
  border-color: rgba(252, 82, 7, 0.3);
}
.fz-product-img {
  aspect-ratio: 1;
  background: linear-gradient(135deg, #ffe6d9, #ffd0b8);
  position: relative;
  display: grid; place-items: center;
  font-size: 60px; font-weight: 800; color: var(--o);
  overflow: hidden;
}
.fz-product-img img {
  width: 100%; height: 100%; object-fit: cover;
  transition: transform 0.6s;
}
.fz-product:hover .fz-product-img img { transform: scale(1.08); }

.fz-product-shine {
  position: absolute; inset: 0;
  background: linear-gradient(
    115deg,
    transparent 30%,
    rgba(255, 255, 255, 0.5) 50%,
    transparent 70%
  );
  transform: translateX(-100%);
  transition: transform 0.8s;
  pointer-events: none;
}
.fz-product:hover .fz-product-shine {
  transform: translateX(100%);
}

.fz-tag {
  position: absolute; top: 12px; right: 12px;
  padding: 5px 12px; border-radius: 99px;
  font-size: 11px; font-weight: 800;
  letter-spacing: 0.3px;
  box-shadow: 0 6px 16px -4px rgba(0, 0, 0, 0.25);
}
.fz-tag-out { background: #ef4444; color: #fff; }
.fz-tag-low { background: #f59e0b; color: #fff; }

.fz-product-info { padding: 18px 18px 20px; }
.fz-product-info small {
  color: var(--mut); font-size: 11px;
  text-transform: uppercase; letter-spacing: 0.6px;
  font-weight: 600;
}
.fz-product-info h3 {
  font-size: 15px; font-weight: 700;
  margin: 4px 0 8px;
  line-height: 1.3;
  color: #101828;
}
.fz-cat-tag {
  display: inline-block;
  font-size: 11px; padding: 3px 10px;
  background: #f0f1f3; border-radius: 6px;
  color: var(--mut); font-weight: 600;
  margin-bottom: 12px;
}
.fz-product-row {
  display: flex; justify-content: space-between;
  align-items: center; margin-top: 10px;
}
.fz-product-row b {
  font-size: 18px; font-weight: 800; color: var(--o);
}
.fz-product-add {
  width: 44px; height: 44px;
  border-radius: 50%;
  background: linear-gradient(135deg, #101828, #344054);
  color: #fff;
  font-size: 24px; font-weight: 700;
  display: grid; place-items: center;
  transition: all 0.25s cubic-bezier(0.2, 0.8, 0.2, 1);
  box-shadow: 0 8px 20px -8px rgba(16, 24, 40, 0.5);
}
.fz-product-add:hover:not(:disabled) {
  background: linear-gradient(135deg, #FC5207, #e44700);
  transform: scale(1.1) rotate(90deg);
  box-shadow: 0 12px 28px -8px rgba(252, 82, 7, 0.7);
}
.fz-product-add:disabled { opacity: 0.4; cursor: not-allowed; }

/* ============ STEPS ============ */
.fz-steps {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 20px;
  margin-top: 16px;
}
.fz-step {
  position: relative;
  padding: 36px 28px 32px;
  border-radius: 24px;
  background: #fff;
  border: 1px solid var(--ln);
  transition: all 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
  overflow: hidden;
  animation-delay: calc(var(--i, 0) * 100ms);
}
.fz-step::before {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, #FC5207, #ff7a3d);
  opacity: 0;
  transition: opacity 0.4s;
  z-index: 0;
}
.fz-step:hover {
  transform: translateY(-8px);
  border-color: transparent;
  box-shadow: 0 32px 60px -24px rgba(252, 82, 7, 0.4);
}
.fz-step:hover::before { opacity: 1; }
.fz-step > * { position: relative; z-index: 1; transition: color 0.3s; }
.fz-step:hover * { color: #fff; }
.fz-step-num {
  position: absolute;
  top: 20px; right: 24px;
  font-size: 42px; font-weight: 900;
  color: rgba(252, 82, 7, 0.15);
  line-height: 1;
  transition: color 0.3s;
}
.fz-step:hover .fz-step-num { color: rgba(255, 255, 255, 0.25); }
.fz-step-icon {
  font-size: 44px;
  margin-bottom: 20px;
  line-height: 1;
  display: inline-block;
  transition: transform 0.3s;
}
.fz-step:hover .fz-step-icon { transform: scale(1.15) rotate(-8deg); }
.fz-step h3 {
  font-size: 18px; font-weight: 800;
  margin: 0 0 10px;
  color: #101828;
}
.fz-step p {
  font-size: 13.5px; color: var(--mut);
  line-height: 1.55; margin: 0;
}
.fz-step-line {
  position: absolute; left: 28px; right: 28px; bottom: 20px;
  height: 3px; border-radius: 99px;
  background: var(--ln);
  transition: background 0.3s;
}
.fz-step:hover .fz-step-line { background: rgba(255, 255, 255, 0.5); }

/* ============ RAIL (new arrivals) ============ */
.fz-rail {
  display: flex; gap: 20px;
  overflow-x: auto;
  padding-bottom: 16px;
  scrollbar-width: none;
  scroll-snap-type: x mandatory;
}
.fz-rail::-webkit-scrollbar { display: none; }
.fz-rail-card {
  flex: 0 0 clamp(240px, 24vw, 300px);
  border-radius: 24px;
  overflow: hidden;
  background: #fff;
  border: 1px solid var(--ln);
  transition: all 0.3s;
  scroll-snap-align: start;
  animation: up 0.5s both;
}
.fz-rail-card:hover {
  transform: translateY(-6px);
  box-shadow: 0 24px 50px -24px rgba(252, 82, 7, 0.4);
  border-color: rgba(252, 82, 7, 0.3);
}
.fz-rail-img {
  aspect-ratio: 4/5;
  background: linear-gradient(135deg, #ffe6d9, #ffd0b8);
  display: grid; place-items: center;
  font-size: 60px; font-weight: 800; color: var(--o);
  position: relative;
  overflow: hidden;
}
.fz-rail-img img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.5s; }
.fz-rail-card:hover .fz-rail-img img { transform: scale(1.08); }
.fz-rail-new {
  position: absolute;
  top: 14px; left: 14px;
  background: #101828; color: #fff;
  padding: 5px 12px; border-radius: 99px;
  font-size: 10px; font-weight: 800;
  letter-spacing: 0.8px;
}
.fz-rail-info { padding: 16px 18px 18px; }
.fz-rail-info h3 {
  font-size: 15px; font-weight: 700;
  margin: 0 0 10px;
  color: #101828;
  line-height: 1.3;
}
.fz-rail-info > div {
  display: flex; justify-content: space-between;
  align-items: center;
}
.fz-rail-info b {
  font-size: 17px; font-weight: 800; color: var(--o);
}
.fz-rail-add {
  width: 36px; height: 36px; border-radius: 50%;
  background: linear-gradient(135deg, #FC5207, #e44700);
  color: #fff; font-size: 20px; font-weight: 700;
  display: grid; place-items: center;
  transition: all 0.25s;
}
.fz-rail-add:hover:not(:disabled) {
  transform: scale(1.1) rotate(90deg);
}
.fz-rail-add:disabled { opacity: 0.4; cursor: not-allowed; }

/* ============ PROMO CARDS ============ */
.fz-promo-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 24px;
}
.fz-promo {
  position: relative;
  padding: 40px 36px;
  border-radius: 28px;
  background: linear-gradient(135deg, #fff 0%, #fff 100%);
  border: 1px solid var(--ln);
  overflow: hidden;
  transition: all 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
  min-height: 260px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.fz-promo-bg {
  position: absolute;
  inset: -50%;
  background: radial-gradient(circle at 70% 20%, rgba(252, 82, 7, 0.15), transparent 60%);
  opacity: 0;
  transition: opacity 0.5s;
  filter: blur(30px);
}
.fz-promo:hover {
  transform: translateY(-8px);
  border-color: rgba(252, 82, 7, 0.4);
  box-shadow: 0 40px 80px -30px rgba(252, 82, 7, 0.4);
}
.fz-promo:hover .fz-promo-bg { opacity: 1; }
.fz-promo-feed { background: linear-gradient(135deg, #fff 0%, #fff4ee 100%); }
.fz-promo-live { background: linear-gradient(135deg, #fff 0%, #ffe8e8 100%); }
.fz-promo-live .fz-promo-bg {
  background: radial-gradient(circle at 70% 20%, rgba(239, 68, 68, 0.18), transparent 60%);
}
.fz-promo-icon {
  font-size: 56px;
  margin-bottom: 24px;
  position: relative; z-index: 1;
  display: inline-block;
  transition: transform 0.4s;
}
.fz-promo:hover .fz-promo-icon {
  transform: scale(1.1) rotate(-8deg);
}
.fz-promo-content { position: relative; z-index: 1; }
.fz-promo-content h3 {
  font-size: 22px; font-weight: 800;
  margin: 0 0 10px;
  color: #101828;
  letter-spacing: -0.02em;
}
.fz-promo-content p {
  color: var(--mut);
  font-size: 14px;
  line-height: 1.55;
  margin: 0 0 20px;
}
.fz-promo-cta {
  display: inline-flex; align-items: center; gap: 6px;
  color: var(--o);
  font-weight: 700;
  font-size: 14px;
  transition: gap 0.25s;
}
.fz-promo:hover .fz-promo-cta { gap: 10px; }
.fz-promo-link {
  position: absolute;
  inset: 0;
  z-index: 2;
  border-radius: 28px;
}

/* ============ CTA SECTION ============ */
.fz-cta-sec { padding-bottom: 80px; }
.fz-cta-box {
  position: relative;
  text-align: center;
  padding: 60px 32px;
  border-radius: 32px;
  background: linear-gradient(135deg, #FC5207 0%, #e44700 50%, #FC5207 100%);
  color: #fff;
  overflow: hidden;
  box-shadow: 0 40px 80px -30px rgba(252, 82, 7, 0.6);
}
.fz-cta-glow {
  position: absolute;
  inset: -50%;
  background: radial-gradient(circle at center, rgba(255, 255, 255, 0.2), transparent 60%);
  animation: glowPulse 4s ease-in-out infinite;
  pointer-events: none;
}
@keyframes glowPulse {
  0%, 100% { transform: scale(1); opacity: 0.5; }
  50%      { transform: scale(1.2); opacity: 0.9; }
}
.fz-cta-box .fz-eyebrow {
  color: #fff;
  background: rgba(255, 255, 255, 0.15);
  position: relative;
  z-index: 1;
}
.fz-cta-box h2 {
  font-size: clamp(28px, 3.4vw, 48px);
  font-weight: 800;
  letter-spacing: -0.03em;
  margin: 12px 0;
  position: relative;
  z-index: 1;
}
.fz-cta-box p {
  font-size: clamp(14px, 1.3vw, 18px);
  opacity: 0.9;
  margin: 0 0 32px;
  position: relative;
  z-index: 1;
}
.fz-cta-buttons {
  display: flex; gap: 14px;
  justify-content: center;
  flex-wrap: wrap;
  position: relative;
  z-index: 1;
}
.fz-cta-box .fz-btn-solid {
  background: #fff;
  color: #FC5207;
  box-shadow: 0 12px 30px -10px rgba(0, 0, 0, 0.3);
}
.fz-cta-box .fz-btn-solid:hover {
  background: #fff;
  box-shadow: 0 16px 40px -10px rgba(0, 0, 0, 0.4);
}
.fz-cta-box .fz-btn-ghost {
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
  border-color: rgba(255, 255, 255, 0.5);
  backdrop-filter: blur(8px);
}
.fz-cta-box .fz-btn-ghost:hover {
  background: #fff;
  color: #FC5207;
  border-color: #fff;
}

/* ============ FOOTER ============ */
.fz-foot {
  position: relative;
  z-index: 1;
  background: #101828;
  color: #d0d5dd;
  padding: 56px clamp(16px, 4vw, 56px) 32px;
  margin-top: 60px;
}
.fz-foot-top {
  max-width: 1280px;
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 32px;
  flex-wrap: wrap;
  padding-bottom: 32px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}
.fz-foot-brand {
  display: flex; align-items: center; gap: 12px;
}
.fz-foot-brand strong {
  display: block;
  font-size: 16px; color: #fff;
  font-weight: 800;
}
.fz-foot-brand small {
  display: block;
  font-size: 12px; color: #98a2b3;
  margin-top: 2px;
}
.fz-foot-links {
  display: flex; gap: 28px;
  font-size: 14px; font-weight: 600;
}
.fz-foot-links a {
  color: #d0d5dd;
  transition: color 0.2s;
}
.fz-foot-links a:hover { color: #FC5207; }
.fz-foot-bottom {
  max-width: 1280px;
  margin: 32px auto 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 12px;
  color: #667085;
}
.fz-pay { display: flex; gap: 8px; flex-wrap: wrap; }
.fz-pay span {
  padding: 4px 10px;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  font-weight: 600;
  font-size: 11px;
  color: #d0d5dd;
}

/* ============ MISC ============ */
.fz-loader {
  display: grid; place-items: center;
  min-height: 200px;
}
.fz-spinner {
  width: 40px; height: 40px;
  border: 3px solid #eee;
  border-top-color: var(--o);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.fz-msg { padding: 14px 18px; border-radius: 12px; font-size: 14px; }
.fz-msg-bad { background: #fff0ef; color: #d92d20; }

.fz-empty {
  text-align: center;
  padding: 60px 20px;
  color: var(--mut);
}
.fz-empty-icon { font-size: 48px; margin-bottom: 12px; }
.fz-empty h3 { color: #101828; font-size: 18px; margin: 0 0 6px; }
.fz-empty p { font-size: 14px; margin: 0; }

.fz-toast {
  position: fixed;
  left: 50%; bottom: 28px;
  transform: translateX(-50%);
  background: #101828;
  color: #fff;
  padding: 14px 24px;
  border-radius: 99px;
  font-weight: 600;
  font-size: 14px;
  z-index: 95;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.4);
  animation: toastIn 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
}
@keyframes toastIn {
  from { opacity: 0; transform: translate(-50%, 20px); }
  to   { opacity: 1; transform: translate(-50%, 0); }
}

/* ============ RESPONSIVE ============ */
@media (max-width: 900px) {
  .fz-collage { grid-template-columns: repeat(3, 1fr); }
  .fz-collage-4 { display: none; }
}
@media (max-width: 768px) {
  .fz-burger { display: grid; place-items: center; }
  .hide-m { display: none; }
  .fz-links {
    position: absolute;
    top: 100%; left: 12px; right: 12px;
    flex-direction: column;
    gap: 4px;
    background: #fff;
    padding: 12px;
    border-radius: 20px;
    box-shadow: 0 24px 50px -12px rgba(16, 24, 40, 0.3);
    opacity: 0;
    pointer-events: none;
    transform: translateY(-8px);
    transition: all 0.25s;
  }
  .fz-links.show {
    opacity: 1; pointer-events: auto; transform: none;
  }
  .fz-links a { padding: 12px 14px; }
}
@media (max-width: 600px) {
  .fz-collage { grid-template-columns: repeat(2, 1fr); }
  .fz-collage-3, .fz-collage-4 { display: none; }
  .fz-collage-1 { transform: none; }
  .fz-hero-stats { gap: 20px; }
  .fz-stat-sep { display: none; }
  .fz-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
  .fz *, .fz *::before, .fz *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
  .fz-rv { opacity: 1; transform: none; }
}
`;