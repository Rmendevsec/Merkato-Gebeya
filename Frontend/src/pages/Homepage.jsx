import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Logo from "../assets/image.png";
import { useAuth } from "../auth.jsx";
import { useCart } from "../cart.jsx";
import { api, uploadUrl, homeFor } from "../api.js";

const CATEGORIES = ["Electronics", "Sport", "Food", "Fashion", "Shoes", "Health & beauty", "Books & Education"];

const STEPS = [
  ["Browse Products", "Search or pick a category to find what you need.", "M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-4.5-4.5"],
  ["Add to Cart", "Save items to your cart and adjust quantities anytime.", "M3 4h2.5l2 10h10L19 7H6M9 19h.01M17 19h.01"],
  ["Secure Checkout", "Pay safely and confirm your delivery address.", "M5 11h14v9H5zM8 11V8a4 4 0 018 0v3"],
  ["Receive at Home", "Your order arrives at your door, carefully packed.", "M3 6h11v10H3zM14 9h4l3 3v4h-7M7 18h.01M17 18h.01"],
];

const FREE_FROM = 5000;
const DELIVERY = 150;

const Ic = ({ d, s = 22, w = 1.8, c = "currentColor" }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

const I = {
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-4.5-4.5",
  cart: "M3 4h2.5l2 10h10L19 7H6M9 19h.01M17 19h.01",
  x: "M6 6l12 12M18 6L6 18",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  check: "M5 12l5 5 9-10",
  truck: "M3 6h11v10H3zM14 9h4l3 3v4h-7",
  shield: "M12 3l8 3v6c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V6l8-3zM9 12l2 2 4-4",
  store: "M3 9l2-6h14l2 6M3 9v11a1 1 0 001 1h16a1 1 0 001-1V9",
  clock: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2",
};

const etb = (n) => (Number(n || 0)).toLocaleString("en-US") + " ETB";

const productImage = (p) => {
  const path = p.images?.[0] || p.imageUrl;
  if (!path) return null;
  return path.startsWith("http") ? path : uploadUrl(path);
};

const displayVendor = (p) => {
  const name = p.merchantProfile?.storeName || "";
  if (name.startsWith("Store-+") || !name) return "Merchant";
  return name;
};

/* ============ HELPERS ============ */

function Img({ src, name = "", className = "" }) {
  const [errored, setErrored] = useState(false);
  return (
    <div className={`img ${className}`}>
      {src && !errored ? (
        <img src={src} alt={name} loading="lazy" onError={() => setErrored(true)} />
      ) : (
        <span className="ph">{name.charAt(0) || "?"}</span>
      )}
    </div>
  );
}

function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.classList.add("in"); io.disconnect(); }
    }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

const Reveal = ({ as: T = "div", className = "", children, ...p }) => {
  const ref = useReveal();
  return <T ref={ref} className={`rv ${className}`} {...p}>{children}</T>;
};

/* ============ PAGE ============ */

export default function MerkatoLandingPro() {
  const nav = useNavigate();
  const { user, signOut } = useAuth();
  const cart = useCart();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState("");
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [email, setEmail] = useState("");
  const [emailMsg, setEmailMsg] = useState("");

  const searchRef = useRef(null);
  const rail = useRef(null);

  /* Fetch products from backend */
  useEffect(() => {
    api("/products", { skipAuth: true })
      .then((r) => setProducts(r.products || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  /* Scroll progress */
  useEffect(() => {
    const on = () => {
      const h = document.documentElement;
      setScrolled(window.scrollY > 12);
      setProgress((window.scrollY / Math.max(1, h.scrollHeight - h.clientHeight)) * 100);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    const key = (e) => {
      if (e.key === "/" && document.activeElement.tagName !== "INPUT") {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "Escape") { setOpen(false); setMenu(false); }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("keydown", key);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  /* Add to cart — uses real CartContext */
  const add = (p) => {
    if (user && user.role !== "CUSTOMER") {
      setToast("Only customers can add to cart");
      return;
    }
    const err = cart.add(p);
    setToast(err || `${p.name} added to cart`);
  };

  const setQty = (productId, delta) => cart.setQty(productId, delta);
  const removeItem = (productId) => cart.remove(productId);

  /* Products shown + filtered */
  const results = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return products.filter(
      (p) =>
        (cat === "All" || p.category === cat) &&
        (ql === "" || (p.name + " " + (p.category || "") + " " + (p.brand || "")).toLowerCase().includes(ql))
    );
  }, [products, cat, q]);

  const suggest = useMemo(() => {
    if (!q.trim()) return [];
    const ql = q.trim().toLowerCase();
    return products
      .filter((p) => (p.name + " " + (p.category || "")).toLowerCase().includes(ql))
      .slice(0, 5);
  }, [products, q]);

  const featured = useMemo(() => products.slice(0, 5), [products]);
  const newArrivals = useMemo(() => [...products].reverse().slice(0, 8), [products]);

  const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const pickCat = (c) => { setCat(c); setQ(""); go("products"); };

  const subscribe = (e) => {
    e.preventDefault();
    if (/^\S+@\S+\.\S+$/.test(email)) {
      setEmailMsg("You're subscribed. Welcome to Merkato!");
      setEmail("");
    } else {
      setEmailMsg("Enter a valid email address.");
    }
  };

  const checkout = () => {
    if (!cart.items.length) return;
    setOpen(false);
    nav("/checkout");
  };

  const scrollRail = (d) => rail.current?.scrollBy({ left: d * 320, behavior: "smooth" });

  /* Cart totals from context */
  const count = cart.count;
  const sub = cart.subtotal;
  const ship = sub === 0 || sub >= FREE_FROM ? 0 : DELIVERY;

  return (
    <div className="mk">
      <style>{css}</style>
      <div className="bar" style={{ width: progress + "%" }} />

      {/* ============ NAV ============ */}
      <header className={`nav ${scrolled ? "sc" : ""}`}>
        <a href="#top" className="brand" onClick={(e) => { e.preventDefault(); go("top"); }}>
          <img src={Logo} alt="Merkato" className="logo-img" />
        </a>
        <nav className={`links ${menu ? "show" : ""}`}>
          {[
            ["Home", "top"],
            ["Categories", "cats"],
            ["Products", "products"],
            ["How it works", "how"],
            ["New", "new"],
          ].map(([l, id]) => (
            <a key={id} href={"#" + id} onClick={(e) => { e.preventDefault(); setMenu(false); go(id); }}>{l}</a>
          ))}
        </nav>
        <div className="acts">
          <button className="ib" onClick={() => setOpen(true)} aria-label={`Cart, ${count} items`}>
            <Ic d={I.cart} s={18} />
            {count > 0 && <i key={count}>{count}</i>}
          </button>
          {user ? (
            <>
              <Link to={homeFor(user.role)} className="ghost">Dashboard</Link>
              <button className="solid" onClick={signOut}>Logout</button>
            </>
          ) : (
            <>
              <Link to="/auth" className="ghost">Login</Link>
              <Link to="/auth?mode=register" className="solid">Register</Link>
            </>
          )}
        </div>
      </header>

      {/* ============ SEARCH ============ */}
      <div className="search">
        <Ic d={I.search} s={20} />
        <input
          ref={searchRef}
          value={q}
          placeholder="Search products, brands, categories…"
          onChange={(e) => { setQ(e.target.value); setFocus(true); }}
          onFocus={() => setFocus(true)}
          onBlur={() => setTimeout(() => setFocus(false), 150)}
          onKeyDown={(e) => { if (e.key === "Enter") { setFocus(false); go("products"); } }}
        />
        <kbd>/</kbd>
        {focus && q.trim() && (
          <ul className="drop">
            {suggest.length ? suggest.map((p) => (
              <li key={p.id}>
                <Link to={`/product/${p.id}`} onMouseDown={() => setFocus(false)}>
                  <Img src={productImage(p)} name={p.name} className="mini" />
                  <span>{p.name}<small>{p.category}</small></span>
                  <em>{etb(p.price)}</em>
                </Link>
              </li>
            )) : <li className="none">No products match "{q}".</li>}
          </ul>
        )}
      </div>

      {/* ============ HERO ============ */}
      <section id="top" className="hero">
        <h1>Shop anything from<br /><span className="pill">Merkato</span> at your home</h1>
        <p>Find everything you need from Merkato in one place. Order easily and get your items delivered safely to your home.</p>
        <div className="ct">
          <button className="btn solid" onClick={() => go("products")}>Shop Now</button>
          <Link to={user ? homeFor(user.role) : "/auth"} className="btn line">
            {user ? "Go to Dashboard" : "Get Started"}
          </Link>
        </div>
      </section>

      {/* ============ HERO COLLAGE ============ */}
      {featured.length > 0 && (
        <div className="collage">
          {featured.map((p, i) => {
            const positions = [
              { l: 0, t: 0, w: 19.3, n: "tr" },
              { l: 20.3, t: 29.5, w: 19.1, n: "tr" },
              { l: 42, t: 44.4, w: 16, n: "" },
              { l: 60.4, t: 29.5, w: 19.1, n: "tl" },
              { l: 80.5, t: 0, w: 19.5, n: "tl" },
            ][i] || { l: 0, t: 0, w: 19, n: "" };
            return (
              <div
                key={p.id}
                className={`ci ${positions.n ? "notch-" + positions.n : ""}`}
                style={{ left: positions.l + "%", top: positions.t + "%", width: positions.w + "%", height: "54%", animationDelay: i * 90 + "ms" }}
              >
                <Link to={`/product/${p.id}`} style={{ display: "block", width: "100%", height: "100%" }}>
                  <Img src={productImage(p)} name={p.name} />
                </Link>
                <div className="hc">
                  <span><em>{p.name}</em><b>{etb(p.price)}</b></span>
                  <button onClick={(e) => { e.preventDefault(); add(p); }} aria-label={`Add ${p.name}`}>
                    <Ic d={I.plus} s={14} w={2.6} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ============ CATEGORIES ============ */}
      <section id="cats" className="sec">
        <Reveal className="head">
          <h2>Explore categories</h2>
          <button className="va" onClick={() => pickCat("All")}>View All <Ic d={I.right} s={14} w={2.6} /></button>
        </Reveal>
        <Reveal className="cats">
          {CATEGORIES.map((n) => (
            <button key={n} className={`cat ${cat === n ? "on" : ""}`} onClick={() => pickCat(n)}>
              <div className="round cat-emoji">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9l2-6h14l2 6M3 9v11a1 1 0 001 1h16a1 1 0 001-1V9M9 9v6h6V9" />
                </svg>
              </div>
              <span>{n}</span>
            </button>
          ))}
        </Reveal>
      </section>

      {/* ============ TRENDING ============ */}
      <section id="products" className="sec">
        <Reveal className="head">
          <h2>Trending Products</h2>
          <button className="va" onClick={() => { setCat("All"); setQ(""); }}>View All <Ic d={I.right} s={14} w={2.6} /></button>
        </Reveal>
        <p className="sub">Top picks loved by customers and ready to be delivered to your home.</p>

        <div className="chips" role="tablist">
          {["All", ...CATEGORIES].map((c) => (
            <button key={c} role="tab" aria-selected={cat === c} className={cat === c ? "on" : ""} onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>

        {q && (
          <p className="found">
            {results.length} result{results.length !== 1 && "s"} for "{q}"
            <button onClick={() => setQ("")}>Clear</button>
          </p>
        )}

        {loading && <div className="mk-loader"><div className="spinner" /></div>}

        {!loading && results.length === 0 && (
          <div className="empty">
            <h3 style={{ margin: "0 0 8px" }}>No products found</h3>
            <p>Try another category or clear your search.</p>
          </div>
        )}

        <div className="grid">
          {results.slice(0, 8).map((p, i) => {
            const isNew = new Date(p.createdAt) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
            return (
              <article key={p.id} className="card" style={{ animationDelay: i * 50 + "ms" }}>
                <Link to={`/product/${p.id}`} className="media">
                  <Img src={productImage(p)} name={p.name} />
                  {isNew && <span className="tag new">New</span>}
                </Link>
                <div className="info">
                  <span>{displayVendor(p)}</span>
                  <h3>
                    <Link to={`/product/${p.id}`}>{p.name}</Link>
                  </h3>
                  {p.category && <div className="cat-tag">{p.category}</div>}
                  <div className="buy">
                    <div>
                      <b>{etb(p.price)}</b>
                      {p.oldPrice && <s>{etb(p.oldPrice)}</s>}
                    </div>
                    <button className="addb" onClick={() => add(p)} aria-label={`Add ${p.name} to cart`} disabled={p.stock <= 0}>
                      <Ic d={I.cart} s={20} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* ============ STEPS ============ */}
      <section id="how" className="sec">
        <Reveal>
          <h2>Shop in 4 Simple Steps</h2>
          <p className="sub">From browsing to delivery, shopping on Merkato is effortless.</p>
        </Reveal>
        <div className="steps">
          {STEPS.map(([t, d, p]) => (
            <div key={t} className="step">
              <div className="step-ic"><Ic d={p} s={32} w={1.5} /></div>
              <strong>{t}</strong>
              <span>{d}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ============ NEW ARRIVALS ============ */}
      {newArrivals.length > 0 && (
        <section id="new" className="sec">
          <Reveal className="head">
            <h2>New arrivals</h2>
            <div className="arrows">
              <button onClick={() => scrollRail(-1)} aria-label="Previous"><Ic d={I.left} s={18} /></button>
              <button onClick={() => scrollRail(1)} aria-label="Next"><Ic d={I.right} s={18} /></button>
            </div>
          </Reveal>
          <div className="rail" ref={rail}>
            {newArrivals.map((p) => (
              <article key={p.id} className="rc">
                <Link to={`/product/${p.id}`} style={{ display: "block", width: "100%", height: "100%" }}>
                  <Img src={productImage(p)} name={p.name} />
                </Link>
                <span className="new">New</span>
                <div>
                  <h3>{p.name}</h3>
                  <b>{etb(p.price)}</b>
                </div>
                <button onClick={() => add(p)} aria-label={`Add ${p.name}`} disabled={p.stock <= 0}>
                  <Ic d={I.plus} s={18} w={2.4} />
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ============ WHY MERKATO ============ */}
      <section className="sec">
        <Reveal>
          <h2>Why shop on Merkato</h2>
          <p className="sub">Trusted by thousands of customers across Ethiopia.</p>
        </Reveal>
        <div className="perks-grid">
          {[
            [I.shield, "Verified merchants", "Every seller completes KYC before listing products."],
            [I.truck, "Live delivery tracking", "Watch your driver approach in real time on the map."],
            [I.check, "Buyer protection", "Full refund if your order does not match the description."],
            [I.clock, "Same-day delivery", "Order before 3 PM in Addis and receive today."],
          ].map(([icon, title, desc], i) => (
            <Reveal key={title} delay={i * 80}>
              <div className="perk-card">
                <div className="perk-ic"><Ic d={icon} s={22} /></div>
                <h3>{title}</h3>
                <p>{desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ============ FOOTER ============ */}
      <footer className="foot">
        <div id="newsletter" className="news">
          <div>
            <h2>Get new arrivals first</h2>
            <p>Join Merkato and hear about new products and offers.</p>
          </div>
          <form onSubmit={subscribe} noValidate>
            <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setEmailMsg(""); }} placeholder="you@example.com" aria-label="Email address" />
            <button className="btn solid">Register</button>
            <small role="status">{emailMsg}</small>
          </form>
        </div>
        <div className="cols2">
          <div className="fb">
            <div className="brand">
              <img src={Logo} alt="Merkato" className="logo-img" />
            </div>
            <p>Your one-stop marketplace for Ethiopian and international products, delivered safely to your home.</p>
            <p className="loc"><Ic d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z" s={16} />Addis Ababa, Ethiopia</p>
          </div>
          {[
            ["Shop", [["All products", "/shop"], ["Video feed", "/feed"], ["Live sales", "/live"]]],
            ["Sell", [["Become a merchant", "/auth?mode=register&role=merchant"], ["Drive with us", "/auth?mode=register&role=driver"]]],
            ["Support", [["Help center", "#help"], ["Delivery info", "#delivery"], ["Returns", "#returns"]]],
          ].map(([h, links]) => (
            <ul key={h}>
              <li className="h">{h}</li>
              {links.map(([l, to]) => (
                <li key={l}><Link to={to}>{l}</Link></li>
              ))}
            </ul>
          ))}
        </div>
        <div className="legal2">
          <span>© {new Date().getFullYear()} Merkato. All rights reserved.</span>
          <div className="pay">
            {["Telebirr", "CBE Birr", "Visa", "Mastercard"].map((m) => <span key={m}>{m}</span>)}
          </div>
          <button className="totop" onClick={() => go("top")}>Back to top <Ic d="M12 19V5M5 12l7-7 7 7" s={14} w={2.4} /></button>
        </div>
      </footer>

      {/* ============ CART DRAWER ============ */}
      <div className={`scrim ${open ? "on" : ""}`} onClick={() => setOpen(false)} />
      <aside className={`drawer ${open ? "on" : ""}`} aria-hidden={!open} aria-label="Cart">
        <div className="dh">
          <h3>Your cart <span>({count})</span></h3>
          <button onClick={() => setOpen(false)} aria-label="Close cart"><Ic d={I.x} /></button>
        </div>

        {!cart.items.length ? (
          <div className="state">
            <Ic d={I.cart} s={40} w={1.4} />
            <h4>Your cart is empty</h4>
            <p>Add a product and it will show up here.</p>
            <button className="btn solid" onClick={() => { setOpen(false); go("products"); }}>
              Browse Products
            </button>
          </div>
        ) : (
          <>
            <div className="ship">
              <span>
                {sub >= FREE_FROM ? "You get free delivery" : `Add ${etb(FREE_FROM - sub)} for free delivery`}
              </span>
              <i><b style={{ width: Math.min(100, (sub / FREE_FROM) * 100) + "%" }} /></i>
            </div>

            <ul className="items">
              {cart.items.map((i) => (
                <li key={i.productId}>
                  <Img src={i.image ? (i.image.startsWith("http") ? i.image : uploadUrl(i.image)) : null} name={i.name} className="mini lg" />
                  <div>
                    <h4>{i.name}</h4>
                    <span>{etb(i.price)}</span>
                    <div className="qty">
                      <button onClick={() => setQty(i.productId, -1)} aria-label="Decrease"><Ic d={I.minus} s={14} w={2.4} /></button>
                      <b>{i.qty}</b>
                      <button onClick={() => setQty(i.productId, 1)} aria-label="Increase"><Ic d={I.plus} s={14} w={2.4} /></button>
                    </div>
                  </div>
                  <button className="rm" onClick={() => removeItem(i.productId)} aria-label="Remove"><Ic d={I.x} s={16} /></button>
                </li>
              ))}
            </ul>

            <div className="sum">
              <p><span>Subtotal</span><b>{etb(sub)}</b></p>
              <p><span>Delivery</span><b>{ship ? etb(ship) : "Free"}</b></p>
              <p className="tot"><span>Total</span><b>{etb(sub + ship)}</b></p>
              <button className="btn solid full" onClick={checkout}>Secure Checkout</button>
            </div>
          </>
        )}
      </aside>

      <div className={`toast ${toast ? "on" : ""}`} role="status">
        <Ic d={I.check} s={16} w={2.6} />{toast}
      </div>
    </div>
  );
}

/* ============ STYLES ============ */

const css = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
.mk{--o:#FC5207;--o2:#e44700;--ink:#101828;--mut:#667085;--bg:#f5f6f8;--ln:#e6e8ec;font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:var(--ink);background:#fff;overflow-x:clip;-webkit-font-smoothing:antialiased;line-height:1.5}
.mk *{box-sizing:border-box;margin:0}
.mk button{font:inherit;color:inherit;border:0;background:none;cursor:pointer}
.mk a{color:inherit;text-decoration:none}
.mk ul{list-style:none;padding:0}
.mk :focus-visible{outline:2px solid var(--o);outline-offset:3px}
.bar{position:fixed;top:0;left:0;height:3px;background:var(--o);z-index:90;transition:width .1s}

/* NAV */
.nav{position:sticky;top:0;z-index:60;display:flex;align-items:center;justify-content:space-between;gap:20px;padding:14px clamp(16px,4vw,56px);transition:.3s}
.nav.sc{background:rgba(255,255,255,.82);backdrop-filter:blur(14px);box-shadow:0 1px 0 var(--ln)}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:20px;letter-spacing:-.02em}
.logo-img{width:80px;border-radius:11px;object-fit:contain}
.links{display:flex;gap:clamp(18px,3vw,44px);font-weight:500;font-size:15px}
.links a{position:relative;padding:4px 0;color:#344054}
.links a::after{content:"";position:absolute;left:0;bottom:-2px;height:2px;width:100%;background:var(--o);transform:scaleX(0);transform-origin:left;transition:transform .25s}
.links a:hover::after{transform:scaleX(1)}

.acts{display:flex;align-items:center;gap:10px}
.ib{position:relative;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;cursor:pointer;transition:.2s;border:0;background:transparent;color:var(--ink)}
.ib:hover{background:var(--bg)}
.ib i{position:absolute;top:2px;right:0;min-width:19px;height:19px;border-radius:99px;background:var(--o);color:#fff;font-size:11px;font-style:normal;font-weight:700;display:grid;place-items:center;padding:0 5px;animation:pop .35s}
.ghost{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1.5px solid var(--ln);border-radius:99px;padding:9px 20px;font-weight:600;font-size:13px;background:#fff;color:var(--ink);transition:.2s;white-space:nowrap}
.ghost:hover{border-color:var(--o);color:var(--o)}
.solid{display:inline-flex;align-items:center;justify-content:center;gap:6px;border-radius:99px;padding:9px 20px;font-weight:600;font-size:13px;background:var(--o);color:#fff;transition:.2s;border:0;cursor:pointer;white-space:nowrap}
.solid:hover{background:var(--o2)}

/* Buttons */
.btn{display:inline-flex;justify-content:center;align-items:center;border-radius:99px;font-weight:600;font-size:15px;padding:15px 38px;transition:transform .2s,background .2s,box-shadow .2s;text-decoration:none}
.btn:hover{transform:translateY(-2px)}
.btn.solid{background:var(--o);color:#fff;box-shadow:0 10px 24px -10px rgba(252,82,7,.7);padding:15px 38px}
.btn.solid:hover{background:var(--o2)}
.btn.line{border:1.5px solid var(--o);color:var(--o);background:#fff;padding:15px 38px}
.btn.line:hover{background:#fff4ee}
.btn.dark{background:var(--ink);color:#fff}
.btn.sm{padding:11px 24px;font-size:14px}
.btn.full{width:100%}

/* SEARCH */
.search{position:relative;display:flex;align-items:center;gap:12px;width:min(92%,800px);margin:18px auto 0;background:#e3e4e6;border:1.5px solid transparent;border-radius:99px;padding:16px 28px;transition:.2s;color:var(--mut)}
.search:focus-within{background:#fff;border-color:var(--o);box-shadow:0 0 0 5px rgba(252,82,7,.12)}
.search input{flex:1;min-width:0;border:0;outline:0;background:none;font:500 15px 'Plus Jakarta Sans',sans-serif;color:var(--ink)}
.search input::placeholder{color:#777}
.search kbd{font:600 12px inherit;border:1px solid #cfd2d6;border-radius:6px;padding:1px 7px;background:#fff}
.drop{position:absolute;left:0;right:0;top:calc(100% + 8px);background:#fff;border-radius:20px;box-shadow:0 24px 60px -12px rgba(16,24,40,.28);padding:8px;z-index:20;animation:up .2s;text-align:left}
.drop a, .drop button{display:flex;align-items:center;gap:12px;width:100%;padding:8px;border-radius:14px;text-align:left;text-decoration:none}
.drop a:hover, .drop button:hover{background:var(--bg)}
.drop span{flex:1;font-weight:600;font-size:14px;color:var(--ink)}
.drop small{display:block;color:var(--mut);font-weight:500}
.drop em{font-style:normal;font-weight:700;font-size:13px;color:var(--o)}
.none{padding:14px;color:var(--mut);font-size:14px}

/* HERO */
.hero{text-align:center;padding:clamp(36px,5.5vw,84px) 20px 0}
.hero h1{font-weight:500;font-size:clamp(30px,4.4vw,64px);line-height:1.25;letter-spacing:-.02em}
.pill{display:inline-block;background:var(--o);color:#fff;border-radius:99px;padding:0 .35em;line-height:1.3}
.hero p{max-width:760px;margin:22px auto 0;color:var(--mut);font-size:clamp(14px,1.45vw,20px);line-height:1.55}
.ct{display:flex;gap:clamp(14px,2vw,30px);justify-content:center;margin-top:36px;flex-wrap:wrap}

/* COLLAGE */
.collage{position:relative;width:min(96.4%,1390px);margin:clamp(40px,6vw,90px) auto 0;aspect-ratio:502/207}
.ci{position:absolute;border-radius:clamp(10px,1.6vw,24px);overflow:hidden;background:#eee;animation:in .9s cubic-bezier(.2,.8,.2,1) both;transition:transform .35s,box-shadow .35s}
.ci:hover{transform:translateY(-6px);box-shadow:0 26px 50px -22px rgba(16,24,40,.45)}
.ci:hover img{transform:scale(1.05)}
.ci .img{width:100%;height:100%}
.ci.notch-tr::after,.ci.notch-tl::after{content:"";position:absolute;top:0;width:32%;height:17%;background:#fff}
.ci.notch-tr::after{right:0;border-bottom-left-radius:clamp(10px,1.6vw,24px)}
.ci.notch-tl::after{left:0;border-bottom-right-radius:clamp(10px,1.6vw,24px)}
.hc{position:absolute;z-index:3;left:8px;right:8px;bottom:8px;display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.9);backdrop-filter:blur(8px);border-radius:14px;padding:6px 6px 6px 10px}
.hc span{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.25;text-align:left}
.hc em{font-style:normal;font-weight:700;font-size:clamp(9px,.95vw,13px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hc b{color:var(--o);font-size:clamp(9px,.9vw,12px)}
.hc button{flex:none;width:clamp(22px,2.2vw,32px);height:clamp(22px,2.2vw,32px);border-radius:50%;background:var(--o);color:#fff;display:grid;place-items:center;transition:.25s}
.hc button:hover{transform:rotate(90deg) scale(1.1)}

/* IMG */
.img{position:relative;overflow:hidden;background:linear-gradient(135deg,#ffe6d9,#ffd0b8)}
.img img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .6s}
.ph{position:absolute;inset:0;display:grid;place-items:center;font-weight:800;font-size:34px;color:var(--o);opacity:.6}

/* SECTIONS */
.sec{max-width:1440px;margin:0 auto;padding:clamp(48px,7vw,100px) clamp(16px,4vw,56px) 0}
.head{display:flex;justify-content:space-between;align-items:center;gap:16px}
h2{font-weight:800;font-size:clamp(28px,3.4vw,46px);letter-spacing:-.03em;line-height:1.1}
.va{display:inline-flex;align-items:center;gap:6px;color:var(--mut);font-weight:600;font-size:15px;transition:.2s}
.va:hover{color:var(--o);gap:10px}
.sub{color:var(--mut);font-size:clamp(15px,1.3vw,18px);max-width:620px;margin-top:14px}
.rv{opacity:0;transform:translateY(22px);transition:opacity .7s,transform .7s cubic-bezier(.2,.8,.2,1)}
.rv.in{opacity:1;transform:none}

/* CATEGORIES */
.cats{display:flex;justify-content:space-between;gap:14px;margin-top:36px;overflow-x:auto;padding:6px 4px 14px;scrollbar-width:none}
.cat{flex:1 0 108px;display:flex;flex-direction:column;align-items:center;gap:12px;font-weight:600;font-size:14px;color:var(--mut);white-space:nowrap;transition:.25s}
.round{width:clamp(88px,10.5vw,148px);aspect-ratio:1;border-radius:50%;box-shadow:0 0 0 0 var(--o);transition:.3s}
.cat-emoji{background:linear-gradient(135deg,#fff4ee,#ffe6d9);display:grid;place-items:center;color:var(--o)}
.cat:hover .round,.cat.on .round{box-shadow:0 0 0 4px #fff,0 0 0 7px var(--o);transform:translateY(-4px)}
.cat:hover,.cat.on{color:var(--ink)}

/* CHIPS */
.chips{display:flex;gap:10px;margin-top:28px;overflow-x:auto;scrollbar-width:none;padding-bottom:4px}
.chips button{flex:none;padding:10px 20px;border-radius:99px;border:1.5px solid var(--ln);font-weight:600;font-size:14px;color:#344054;transition:.2s}
.chips button:hover{border-color:var(--o)}
.chips button.on{background:var(--ink);border-color:var(--ink);color:#fff}
.found{margin-top:18px;color:var(--mut);font-size:14px}
.found button{color:var(--o);font-weight:700;margin-left:8px}

/* PRODUCT GRID */
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:clamp(12px,1.6vw,24px);margin-top:28px;min-height:300px}
.empty{grid-column:1/-1;text-align:center;color:var(--mut);padding:60px 0}
.card{background:#fff;border:1px solid var(--ln);border-radius:26px;padding:12px 12px 16px;transition:transform .3s,box-shadow .3s,border-color .3s;animation:up .5s both}
.card:hover{transform:translateY(-6px);box-shadow:0 28px 50px -26px rgba(16,24,40,.35);border-color:transparent}
.media{aspect-ratio:1/1.05;border-radius:18px;position:relative;overflow:hidden;background:var(--bg);display:block;text-decoration:none}
.media .img{width:100%;height:100%}
.card:hover .media img{transform:scale(1.06)}
.tag{position:absolute;top:12px;left:12px;z-index:2;padding:4px 11px;border-radius:99px;font-size:11px;font-weight:800;background:var(--ink);color:#fff}
.tag.new{background:#079455}
.info{padding:14px 6px 0}
.info span{font-size:12px;color:var(--mut);font-weight:600;display:block}
.info h3{font-size:16px;font-weight:700;margin:2px 0 6px;letter-spacing:-.01em}
.info h3 a{color:inherit;text-decoration:none}
.info h3 a:hover{color:var(--o)}
.cat-tag{display:inline-block;font-size:11px;padding:3px 10px;background:#f0f1f3;border-radius:6px;color:var(--mut);font-weight:600;margin-bottom:10px}
.buy{display:flex;justify-content:space-between;align-items:center;gap:8px}
.buy b{display:block;font-size:17px;color:var(--o)}
.buy s{font-size:12px;color:var(--mut)}
.addb{width:44px;height:44px;flex:none;border-radius:50%;background:var(--ink);color:#fff;display:grid;place-items:center;transition:.25s;border:0;cursor:pointer}
.addb:hover:not(:disabled){background:var(--o);transform:scale(1.08) rotate(-8deg)}
.addb:disabled{opacity:.4;cursor:not-allowed}

/* STEPS */
.steps{display:grid;grid-template-columns:repeat(4,1fr);gap:clamp(12px,1.6vw,24px);margin-top:44px}
.step{background:var(--o);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:clamp(24px,3vw,40px);border-radius:24px;text-align:center;transition:transform .3s,box-shadow .3s}
.step:hover{transform:translateY(-6px);box-shadow:0 20px 40px -10px rgba(252,82,7,.4)}
.step-ic{width:64px;height:64px;border-radius:50%;background:rgba(255,255,255,.2);display:grid;place-items:center;color:#fff}
.step strong{font-size:18px;font-weight:700}
.step span{font-size:14px;opacity:.9;line-height:1.4}

/* NEW ARRIVALS */
.arrows{display:flex;gap:10px}
.arrows button{width:46px;height:46px;border-radius:50%;border:1.5px solid var(--ln);display:grid;place-items:center;transition:.2s}
.arrows button:hover{background:var(--ink);color:#fff;border-color:var(--ink)}
.rail{display:flex;gap:20px;overflow-x:auto;scroll-snap-type:x mandatory;margin-top:32px;padding-bottom:12px;scrollbar-width:none}
.rc{position:relative;flex:0 0 clamp(240px,24vw,320px);scroll-snap-align:start;border-radius:28px;overflow:hidden;aspect-ratio:4/5;background:var(--bg)}
.rc .img{position:absolute;inset:0}
.rc:hover img{transform:scale(1.06)}
.rc>div{position:absolute;left:0;right:0;bottom:0;padding:60px 20px 20px;color:#fff;background:linear-gradient(transparent,rgba(16,24,40,.85));pointer-events:none}
.rc h3{font-size:17px;font-weight:700}
.rc b{font-size:14px;opacity:.9}
.rc>button{position:absolute;right:16px;bottom:16px;width:44px;height:44px;border-radius:50%;background:var(--o);color:#fff;display:grid;place-items:center;transition:.2s;z-index:3;border:0;cursor:pointer}
.rc>button:hover:not(:disabled){transform:rotate(90deg) scale(1.08)}
.rc>button:disabled{opacity:.5;cursor:not-allowed}
.new{position:absolute;top:16px;left:16px;background:#fff;border-radius:99px;padding:4px 12px;font-size:12px;font-weight:800;color:var(--o);z-index:3}

/* PERKS GRID */
.perks-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:20px;margin-top:36px}
.perk-card{padding:28px 24px;background:#fff;border:1px solid var(--ln);border-radius:20px;transition:.25s}
.perk-card:hover{transform:translateY(-4px);border-color:rgba(252,82,7,.4);box-shadow:0 16px 32px -16px rgba(16,24,40,.15)}
.perk-ic{width:48px;height:48px;border-radius:14px;background:rgba(252,82,7,.12);color:var(--o);display:grid;place-items:center;margin-bottom:16px}
.perk-card h3{font-size:16px;font-weight:700;margin:0 0 8px}
.perk-card p{color:var(--mut);font-size:14px;line-height:1.5;margin:0}

/* FOOTER */
.foot{background:#f9fafb;color:var(--ink);padding:clamp(40px,5vw,72px) clamp(16px,4vw,56px) 28px;border-top:1px solid var(--ln);margin-top:clamp(60px,8vw,120px)}
.news{max-width:1328px;margin:0 auto;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:24px;padding-bottom:48px;border-bottom:1px solid var(--ln)}
.news h2{font-size:clamp(24px,2.5vw,32px);color:var(--ink)}
.news p{color:var(--mut);margin-top:8px}
.news form{display:flex;flex-wrap:wrap;gap:10px;flex:1 1 380px;max-width:520px;position:relative}
.news input{flex:1;min-width:0;padding:15px 22px;border-radius:99px;border:1.5px solid var(--ln);background:#fff;color:var(--ink);font:500 15px 'Plus Jakarta Sans',sans-serif;outline:0}
.news input:focus{border-color:var(--o);box-shadow:0 0 0 4px rgba(252,82,7,.1)}
.news small{width:100%;min-height:18px;color:#d92d20;font-size:13px;position:absolute;bottom:-22px;left:10px}

.cols2{max-width:1328px;margin:0 auto;display:grid;grid-template-columns:1.6fr repeat(3,1fr);gap:40px;padding:56px 0 40px}
.fb p{color:var(--mut);margin:16px 0;max-width:340px;font-size:14px}
.fb .loc{display:flex;align-items:center;gap:8px;color:var(--ink);font-weight:500}
.cols2 ul{display:flex;flex-direction:column;gap:12px;font-size:14px;color:var(--mut)}
.cols2 .h{color:var(--ink);font-weight:700;margin-bottom:4px}
.cols2 ul a{display:inline-block;transition:.2s}
.cols2 ul a:hover{color:var(--o);transform:translateX(4px)}

.legal2{max-width:1328px;margin:0 auto;padding-top:24px;border-top:1px solid var(--ln);display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:16px;color:var(--mut);font-size:13px}
.pay{display:flex;gap:8px;flex-wrap:wrap}
.pay span{border:1px solid var(--ln);border-radius:8px;padding:4px 10px;color:var(--ink);font-weight:600;font-size:12px;background:#fff}
.totop{display:flex;align-items:center;gap:8px;color:var(--ink);font-weight:600;font-size:13px;border:1.5px solid var(--ln);border-radius:99px;padding:9px 18px;transition:.2s;background:#fff}
.totop:hover{background:var(--o);color:#fff;border-color:var(--o)}

/* CART DRAWER */
.scrim{position:fixed;inset:0;background:rgba(16,24,40,.5);backdrop-filter:blur(3px);opacity:0;pointer-events:none;transition:.3s;z-index:70}
.scrim.on{opacity:1;pointer-events:auto}
.drawer{position:fixed;top:0;right:0;bottom:0;width:min(440px,100%);background:#fff;z-index:80;display:flex;flex-direction:column;transform:translateX(105%);transition:transform .45s cubic-bezier(.2,.8,.2,1);box-shadow:-30px 0 60px -30px rgba(16,24,40,.3)}
.drawer.on{transform:none}
.dh{display:flex;justify-content:space-between;align-items:center;padding:22px 24px;border-bottom:1px solid var(--ln)}
.dh h3{font-size:20px;font-weight:800}
.dh span{color:var(--mut);font-weight:500}
.dh button{width:40px;height:40px;border-radius:50%;display:grid;place-items:center}
.dh button:hover{background:var(--bg)}
.ship{padding:16px 24px;font-size:13px;font-weight:600;background:#fff7f2}
.ship i{display:block;height:6px;border-radius:9px;background:#ffe0d0;margin-top:8px;overflow:hidden}
.ship b{display:block;height:100%;background:var(--o);border-radius:9px;transition:width .5s}
.items{flex:1;overflow-y:auto;padding:8px 24px}
.items li{display:flex;gap:14px;padding:16px 0;border-bottom:1px solid var(--ln);animation:up .3s}
.items li>div{flex:1}
.items h4{font-size:15px;font-weight:700}
.items span{color:var(--o);font-weight:700;font-size:14px}
.mini{width:44px;height:44px;border-radius:12px;flex:none}
.mini.lg{width:76px;height:76px;border-radius:16px}
.qty{display:inline-flex;align-items:center;gap:12px;margin-top:10px;border:1.5px solid var(--ln);border-radius:99px;padding:3px}
.qty button{width:28px;height:28px;border-radius:50%;display:grid;place-items:center}
.qty button:hover{background:var(--bg)}
.qty b{min-width:18px;text-align:center;font-size:14px}
.rm{align-self:flex-start;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;color:var(--mut)}
.rm:hover{background:var(--bg);color:#d92d20}
.sum{padding:20px 24px 24px;border-top:1px solid var(--ln);display:flex;flex-direction:column;gap:10px}
.sum p{display:flex;justify-content:space-between;color:var(--mut);font-size:14px}
.sum p b{color:var(--ink)}
.sum .tot{font-size:18px;font-weight:800;color:var(--ink);margin:6px 0}
.state{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;padding:32px;color:var(--mut)}
.state h4{color:var(--ink);font-size:22px;font-weight:800}
.state .btn{margin-top:10px}
.toast{position:fixed;left:50%;bottom:28px;z-index:95;display:flex;align-items:center;gap:10px;background:var(--ink);color:#fff;padding:13px 22px;border-radius:99px;font-weight:600;font-size:14px;transform:translate(-50%,30px);opacity:0;pointer-events:none;transition:.35s cubic-bezier(.2,.8,.2,1)}
.toast.on{transform:translate(-50%,0);opacity:1}
.toast svg{color:#12b76a}

.mk-loader{display:grid;place-items:center;min-height:200px}
.spinner{width:40px;height:40px;border:3px solid #eee;border-top-color:var(--o);border-radius:50%;animation:spin .8s linear infinite}

@keyframes bob{50%{transform:translateY(-9px)}}
@keyframes up{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
@keyframes in{from{opacity:0;transform:translateY(30px) scale(.94)}}
@keyframes pop{0%{transform:scale(.6)}60%{transform:scale(1.12)}100%{transform:scale(1)}}
@keyframes spin{to{transform:rotate(360deg)}}

@media (max-width:1024px){
  .grid{grid-template-columns:repeat(3,1fr)}
  .steps{grid-template-columns:repeat(2,1fr)}
  .perks-grid{grid-template-columns:repeat(2,1fr)}
  .cols2{grid-template-columns:repeat(2,1fr)}
  .fb{grid-column:1/-1}
}
@media (max-width:900px){.hc{display:none}}
@media (max-width:760px){
  .links{position:absolute;left:12px;right:12px;top:100%;flex-direction:column;gap:4px;background:#fff;border-radius:20px;padding:12px;box-shadow:0 24px 50px -12px rgba(16,24,40,.3);opacity:0;pointer-events:none;transform:translateY(-8px);transition:.25s}
  .links.show{opacity:1;pointer-events:auto;transform:none}
  .links a{padding:12px 14px}
  .grid{grid-template-columns:repeat(2,1fr)}
  .steps{grid-template-columns:1fr}
  .perks-grid{grid-template-columns:1fr}
  .search kbd{display:none}
  .legal2{justify-content:center;text-align:center}
  .acts .ghost{display:none}
}
@media (prefers-reduced-motion:reduce){
  .mk *,.mk *::before,.mk *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
  .rv{opacity:1;transform:none}
}
`;