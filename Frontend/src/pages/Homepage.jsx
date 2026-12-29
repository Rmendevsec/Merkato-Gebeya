import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Logo from "../assets/image.png";

const U = (id, w = 700) => `https://images.unsplash.com/photo-${id}?w=${w}&auto=format&fit=crop`;
const CATS = [["Electronics", "1498049794561-7780e7231661"], ["Fashion", "1483985988355-763728e1935b"], ["Food", "1504674900247-0877df9cc836"], ["Shoes", "1542291026-7eec264c27ff"], ["Health & beauty", "1596462502278-27bfdc403348"], ["Sport", "1461896836934-ffe607ba8211"], ["Books & Education", "1495446815901-a7297e633e8d"]];
const PRODUCTS = [
  { id: 1, name: "Magnetic Wireless Charger", cat: "Electronics", price: 1850, rating: 4.6, tag: "New", img: U("1511707171634-5f897ff02aa9") },
  { id: 2, name: "Vitamin C Brightening Serum", cat: "Health & beauty", price: 1200, old: 1500, rating: 4.8, tag: "Trending", img: U("1620916566398-39f1143ab7be") },
  { id: 3, name: "Retro Court Sneakers", cat: "Shoes", price: 4200, old: 5200, rating: 4.7, tag: "Sale", img: U("1542291026-7eec264c27ff") },
  { id: 7, name: "Pro Digital Camera", cat: "Electronics", price: 18500, rating: 4.7, img: U("1516035069371-29a1b244cc32") },
  { id: 8, name: "Solar Panel 200W", cat: "Electronics", price: 9800, rating: 4.8, tag: "Hot", img: U("1509391366360-2e959784a276") },
  { id: 10, name: "Teff Flour 10kg", cat: "Food", price: 1450, rating: 4.9, tag: "Local", img: U("1509440159596-0249088772ff") },
  { id: 11, name: "Habesha Kemis", cat: "Fashion", price: 5200, rating: 4.9, tag: "Local", img: U("1595777457583-95e059d581b8") },
  { id: 13, name: "Fresh Fruit Basket", cat: "Food", price: 900, rating: 4.6, tag: "Fresh", img: U("1542838132-92c53300491e") },
];
const WORDS = ["Fashion", "Electronics", "Teff & Food", "Habesha wear", "Solar power"];
const STEPS = [["01", "Browse", "Search, scroll the feed or join a live sale."], ["02", "Add to cart", "Build a basket from any store."], ["03", "Pay securely", "Telebirr, CBE Birr or card."], ["04", "Delivered", "A driver brings it, tracked live."]];
const FREE_FROM = 5000, DELIVERY = 150;
const etb = (n) => n.toLocaleString("en-US") + " ETB";

/* ---------- small pieces ---------- */
function Particles() {
  const ref = useRef();
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = ref.current, x = c.getContext("2d"), m = { x: -999, y: -999 }, P = [];
    let w, h, raf; const size = () => { w = c.width = innerWidth; h = c.height = innerHeight; }; size();
    for (let i = 0; i < 70; i++) P.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * .4, vy: (Math.random() - .5) * .4 });
    const mv = (e) => { m.x = e.clientX; m.y = e.clientY; };
    const tick = () => {
      x.clearRect(0, 0, w, h);
      for (const p of P) {
        p.x += p.vx; p.y += p.vy; if (p.x < 0 || p.x > w) p.vx *= -1; if (p.y < 0 || p.y > h) p.vy *= -1;
        const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy); if (d < 120) { p.x += (dx / d) * 1.4; p.y += (dy / d) * 1.4; }
        x.fillStyle = "rgba(255,120,60,.85)"; x.beginPath(); x.arc(p.x, p.y, 1.6, 0, 6.3); x.fill();
      }
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
        const a = P[i], b = P[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 130) { x.strokeStyle = `rgba(255,120,60,${0.2 * (1 - d / 130)})`; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); }
      }
      raf = requestAnimationFrame(tick);
    };
    tick(); addEventListener("resize", size); addEventListener("pointermove", mv);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", size); removeEventListener("pointermove", mv); };
  }, []);
  return <canvas ref={ref} className="cv" aria-hidden="true" />;
}

function Tilt({ className = "", children, ...p }) {
  const r = useRef();
  const mv = (e) => { const b = r.current.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5, s = r.current.style; s.setProperty("--rx", -y * 12 + "deg"); s.setProperty("--ry", x * 14 + "deg"); s.setProperty("--gx", (x + .5) * 100 + "%"); s.setProperty("--gy", (y + .5) * 100 + "%"); };
  const lv = () => { r.current.style.setProperty("--rx", "0deg"); r.current.style.setProperty("--ry", "0deg"); };
  return <div ref={r} className={`tilt ${className}`} onMouseMove={mv} onMouseLeave={lv} {...p}>{children}</div>;
}

function Count({ to, suffix = "" }) {
  const ref = useRef(), [v, setV] = useState(0);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect(); const t0 = performance.now();
      const f = (t) => { const k = Math.min(1, (t - t0) / 1500); setV(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(f); };
      requestAnimationFrame(f);
    }); io.observe(ref.current); return () => io.disconnect();
  }, [to]);
  return <b ref={ref}>{v.toLocaleString()}{suffix}</b>;
}

function Reveal({ children, className = "", delay = 0 }) {
  const ref = useRef();
  useEffect(() => { const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { ref.current.classList.add("in"); io.disconnect(); } }, { threshold: .15 }); io.observe(ref.current); return () => io.disconnect(); }, []);
  return <div ref={ref} className={`rv ${className}`} style={{ transitionDelay: delay + "ms" }}>{children}</div>;
}

/* ---------- page ---------- */
export default function Homepage() {
  const nav = useNavigate();
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.getItem("mk-cart")) || {}; } catch { return {}; } });
  const [open, setOpen] = useState(false), [toast, setToast] = useState(""), [scrolled, setScrolled] = useState(false), [progress, setProgress] = useState(0);
  const [cat, setCat] = useState("All"), [q, setQ] = useState(""), [word, setWord] = useState(0), [email, setEmail] = useState(""), [emailMsg, setEmailMsg] = useState("");
  const searchRef = useRef(), root = useRef();

  useEffect(() => { try { localStorage.setItem("mk-cart", JSON.stringify(cart)); } catch {} }, [cart]);
  useEffect(() => { const t = setInterval(() => setWord((w) => (w + 1) % WORDS.length), 2400); return () => clearInterval(t); }, []);
  useEffect(() => {
    const on = () => { const h = document.documentElement; setScrolled(scrollY > 20); setProgress((scrollY / Math.max(1, h.scrollHeight - h.clientHeight)) * 100); };
    const glow = (e) => { root.current?.style.setProperty("--mx", e.clientX + "px"); root.current?.style.setProperty("--my", e.clientY + "px"); };
    const key = (e) => { if (e.key === "/" && document.activeElement.tagName !== "INPUT") { e.preventDefault(); searchRef.current?.focus(); } if (e.key === "Escape") setOpen(false); };
    on(); addEventListener("scroll", on, { passive: true }); addEventListener("pointermove", glow); addEventListener("keydown", key);
    return () => { removeEventListener("scroll", on); removeEventListener("pointermove", glow); removeEventListener("keydown", key); };
  }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 2000); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [open]);

  const add = (p) => { setCart((c) => ({ ...c, [p.id]: (c[p.id] || 0) + 1 })); setToast(`${p.name} added`); };
  const setQty = (id, d) => setCart((c) => { const n = (c[id] || 0) + d, x = { ...c }; n <= 0 ? delete x[id] : (x[id] = n); return x; });
  const lines = useMemo(() => Object.entries(cart).map(([id, qty]) => ({ p: PRODUCTS.find((x) => x.id === +id), qty })).filter((l) => l.p), [cart]);
  const count = lines.reduce((a, l) => a + l.qty, 0), sub = lines.reduce((a, l) => a + l.qty * l.p.price, 0), ship = sub === 0 || sub >= FREE_FROM ? 0 : DELIVERY;
  const shown = PRODUCTS.filter((p) => (cat === "All" || p.cat === cat) && (p.name + p.cat).toLowerCase().includes(q.trim().toLowerCase()));
  const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  const subscribe = (e) => { e.preventDefault(); if (/^\S+@\S+\.\S+$/.test(email)) { setEmailMsg("You're in. Welcome to Merkato!"); setEmail(""); } else setEmailMsg("Enter a valid email."); };

  return (
    <div className="hp" ref={root}>
      <style>{css}</style>
      <Particles /><div className="glow" aria-hidden="true" /><div className="grain" aria-hidden="true" />
      <div className="bar" style={{ width: progress + "%" }} />

      <header className={`hn ${scrolled ? "sc" : ""}`}>
        <a href="#top" className="brand" onClick={(e) => { e.preventDefault(); go("top"); }}><img src={Logo} alt="Merkato" /></a>
        <nav>{[["Explore", "explore"], ["Trending", "products"], ["How it works", "how"]].map(([l, id]) => <a key={id} href={"#" + id} onClick={(e) => { e.preventDefault(); go(id); }}>{l}</a>)}</nav>
        <div className="acts">
          <button className="ib" onClick={() => setOpen(true)} aria-label={`Cart, ${count} items`}>🛒{count > 0 && <i key={count}>{count}</i>}</button>
          <Link to="/auth" className="ghost">Login</Link><Link to="/auth?mode=register" className="solid">Register</Link>
        </div>
      </header>

      {/* HERO */}
      <section id="top" className="hero">
        <div className="hl">
          <span className="chip"><i className="dot" /> Ethiopia's shopping universe</span>
          <h1>Shop <span className="rot" key={word}>{WORDS[word]}</span><br />from Merkato, <em>at your door.</em></h1>
          <p>Browse stores, watch short videos, join live sales and get everything delivered, all in one place.</p>
          <div className="cta"><Link to="/shop" className="solid big">Start shopping →</Link><Link to="/feed" className="ghost big">▶ Watch the feed</Link></div>
          <div className="stats">
            <div><Count to={12000} suffix="+" /><small>products</small></div><div><Count to={850} suffix="+" /><small>merchants</small></div><div><Count to={4} suffix=".8★" /><small>avg rating</small></div>
          </div>
        </div>
        <div className="hr">
          <Tilt className="hc c1"><img src={PRODUCTS[6].img} alt="" /><span><b>{PRODUCTS[6].name}</b>{etb(PRODUCTS[6].price)}</span></Tilt>
          <Tilt className="hc c2"><img src={PRODUCTS[4].img} alt="" /><span><b>{PRODUCTS[4].name}</b>{etb(PRODUCTS[4].price)}</span></Tilt>
          <Tilt className="hc c3"><img src={PRODUCTS[2].img} alt="" /><span><b>{PRODUCTS[2].name}</b>{etb(PRODUCTS[2].price)}</span></Tilt>
          <div className="orb" aria-hidden="true" />
        </div>
      </section>

      <div className="marq" aria-hidden="true"><div>{[...CATS, ...CATS, ...CATS].map(([n], i) => <span key={i}>✦ {n}</span>)}</div></div>

      {/* EXPLORE: shop / feed / live */}
      <section id="explore" className="sec">
        <Reveal><h2>Three ways to <em>discover</em></h2></Reveal>
        <div className="bento">
          <Reveal className="b1"><Tilt className="tile"><Link to="/shop"><small>🛍️ Shop</small><h3>Every store, one cart</h3><p>Thousands of products from verified merchants.</p><div className="mini">{PRODUCTS.slice(0, 4).map((p) => <img key={p.id} src={p.img} alt="" />)}</div></Link></Tilt></Reveal>
          <Reveal className="b2" delay={100}><Tilt className="tile"><Link to="/feed"><small>🎬 Feed</small><h3>Shop by scrolling</h3><p>Short videos from sellers you'll love.</p><div className="reels"><i /><i /><i /></div></Link></Tilt></Reveal>
          <Reveal className="b3" delay={200}><Tilt className="tile live"><Link to="/live"><small><span className="rec" /> Live</small><h3>Buy while it happens</h3><p>Join live sales and ask sellers anything.</p><div className="eq"><i /><i /><i /><i /><i /></div></Link></Tilt></Reveal>
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="sec">
        <Reveal><h2>Browse by <em>category</em></h2></Reveal>
        <div className="cats">{CATS.map(([n, id], i) => (
          <Reveal key={n} delay={i * 60}><button className={`cat ${cat === n ? "on" : ""}`} onClick={() => { setCat(n); go("products"); }}><img src={U(id, 300)} alt="" loading="lazy" /><span>{n}</span></button></Reveal>))}</div>
      </section>

      {/* PRODUCTS */}
      <section id="products" className="sec">
        <Reveal className="head"><h2>Trending <em>now</em></h2>
          <div className="srch"><span>⌕</span><input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" aria-label="Search products" /><kbd>/</kbd></div></Reveal>
        <div className="chips">{["All", ...CATS.map((c) => c[0])].map((c) => <button key={c} className={cat === c ? "on" : ""} onClick={() => setCat(c)}>{c}</button>)}</div>
        <div className="grid">
          {shown.map((p, i) => (
            <Tilt key={p.id} className="pc" style={{ animationDelay: i * 60 + "ms" }}>
              <div className="pi"><img src={p.img} alt={p.name} loading="lazy" />{p.tag && <span className="tg">{p.tag}</span>}</div>
              <small>{p.cat}</small><h3>{p.name}</h3>
              <div className="pb"><div><b>{etb(p.price)}</b>{p.old && <s>{etb(p.old)}</s>}</div><button onClick={() => add(p)} aria-label={`Add ${p.name}`}>+</button></div>
            </Tilt>))}
          {!shown.length && <p className="none">Nothing found. Try another category.</p>}
        </div>
        <div className="more"><Link to="/shop" className="ghost big">See the full shop →</Link></div>
      </section>

      {/* HOW */}
      <section id="how" className="sec">
        <Reveal><h2>From tap to <em>doorstep</em></h2></Reveal>
        <div className="steps">{STEPS.map(([n, t, d], i) => (
          <Reveal key={n} delay={i * 120}><div className="st"><span>{n}</span><h3>{t}</h3><p>{d}</p></div></Reveal>))}</div>
      </section>

      {/* CTA */}
      <section className="sec"><Reveal><div className="join">
        <h2>Sell on Merkato. <em>Reach all of Ethiopia.</em></h2><p>Open a store, post videos, go live. We handle delivery.</p>
        <Link to="/auth?mode=register" className="solid big">Become a merchant →</Link></div></Reveal></section>

      <footer className="ft">
        <form onSubmit={subscribe} noValidate><b>Get new arrivals first</b>
          <div><input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setEmailMsg(""); }} placeholder="you@example.com" aria-label="Email" /><button className="solid">Join</button></div>
          <small role="status">{emailMsg}</small></form>
        <div className="fl"><span>© {new Date().getFullYear()} Merkato · Addis Ababa, Ethiopia</span><span>Telebirr · CBE Birr · Visa · Mastercard</span></div>
      </footer>

      {/* CART */}
      <div className={`scrim ${open ? "on" : ""}`} onClick={() => setOpen(false)} />
      <aside className={`drawer ${open ? "on" : ""}`} aria-hidden={!open} aria-label="Cart">
        <div className="dh"><h3>Your cart ({count})</h3><button className="ib" onClick={() => setOpen(false)} aria-label="Close">✕</button></div>
        {lines.length ? (<>
          <div className="free"><span>{sub >= FREE_FROM ? "Free delivery unlocked 🎉" : `Add ${etb(FREE_FROM - sub)} for free delivery`}</span><i><b style={{ width: Math.min(100, (sub / FREE_FROM) * 100) + "%" }} /></i></div>
          <ul className="items">{lines.map(({ p, qty }) => (
            <li key={p.id}><img src={p.img} alt="" /><div><h4>{p.name}</h4><span>{etb(p.price)}</span>
              <div className="qty"><button onClick={() => setQty(p.id, -1)} aria-label="Less">−</button><b>{qty}</b><button onClick={() => setQty(p.id, 1)} aria-label="More">+</button></div></div></li>))}</ul>
          <div className="sum"><p><span>Subtotal</span><b>{etb(sub)}</b></p><p><span>Delivery</span><b>{ship ? etb(ship) : "Free"}</b></p><p className="tot"><span>Total</span><b>{etb(sub + ship)}</b></p>
            <button className="solid big full" onClick={() => nav("/checkout")}>Checkout</button></div></>)
          : <div className="state"><span>🛒</span><h4>Your cart is empty</h4><p>Add something you like and it shows up here.</p></div>}
      </aside>
      <div className={`toast ${toast ? "on" : ""}`} role="status">✓ {toast}</div>
    </div>
  );
}

const css = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap');
.hp{--o:#ff5a1f;--o2:#ff8a3d;--c:#22d3ee;--bg:#07070b;--card:rgba(255,255,255,.05);--ln:rgba(255,255,255,.1);--mut:#8b90a0;font-family:'Space Grotesk',system-ui,sans-serif;background:var(--bg);color:#eef0f6;min-height:100vh;overflow-x:clip;position:relative;line-height:1.5;-webkit-font-smoothing:antialiased}
.hp *{box-sizing:border-box;margin:0}.hp a{color:inherit;text-decoration:none}.hp button{font:inherit;color:inherit;border:0;background:none;cursor:pointer}.hp ul{list-style:none;padding:0}
.hp :focus-visible{outline:2px solid var(--c);outline-offset:3px}
.cv{position:fixed;inset:0;z-index:0;pointer-events:none}
.glow{position:fixed;left:0;top:0;width:560px;height:560px;margin:-280px 0 0 -280px;transform:translate(var(--mx,50vw),var(--my,30vh));background:radial-gradient(circle,rgba(255,90,31,.18),transparent 65%);pointer-events:none;z-index:0;transition:transform .12s linear}
.grain{position:fixed;inset:0;z-index:1;pointer-events:none;opacity:.05;background-image:repeating-linear-gradient(0deg,#fff 0 1px,transparent 1px 3px)}
.hp>*:not(.cv):not(.glow):not(.grain){position:relative;z-index:2}
.bar{position:fixed!important;top:0;left:0;height:3px;background:linear-gradient(90deg,var(--o),var(--c));z-index:300!important}
.solid{display:inline-flex;align-items:center;justify-content:center;background:linear-gradient(135deg,var(--o),var(--o2));color:#fff!important;border-radius:99px;padding:11px 24px;font-weight:600;font-size:14px;box-shadow:0 10px 30px -10px rgba(255,90,31,.8);transition:.25s}
.solid:hover{transform:translateY(-2px);box-shadow:0 16px 36px -10px rgba(255,90,31,.95)}
.ghost{display:inline-flex;align-items:center;justify-content:center;border:1.5px solid var(--ln);border-radius:99px;padding:11px 24px;font-weight:600;font-size:14px;background:var(--card);transition:.25s}.ghost:hover{border-color:var(--c);color:var(--c)}
.big{padding:15px 32px;font-size:16px}.full{width:100%}
.hn{position:sticky;top:0;z-index:100!important;display:flex;align-items:center;justify-content:space-between;gap:20px;padding:14px clamp(16px,4vw,56px) 14px clamp(16px,6vw,96px);transition:.3s}
.hn.sc{background:rgba(7,7,11,.75);backdrop-filter:blur(16px);border-bottom:1px solid var(--ln)}
.brand img{height:42px;display:block}.hn nav{display:flex;gap:32px;font-weight:500;font-size:15px;color:#cfd3df}.hn nav a{position:relative;padding:4px 0}
.hn nav a::after{content:"";position:absolute;left:0;bottom:-2px;height:2px;width:100%;background:var(--o);transform:scaleX(0);transform-origin:left;transition:.25s}.hn nav a:hover::after{transform:scaleX(1)}
.acts{display:flex;align-items:center;gap:10px}.ib{position:relative;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;font-size:18px;transition:.2s}.ib:hover{background:var(--card)}
.ib i{position:absolute;top:0;right:0;min-width:18px;height:18px;border-radius:99px;background:var(--o);font-size:11px;font-style:normal;display:grid;place-items:center;animation:pop .35s}
.hero{display:grid;grid-template-columns:1.05fr .95fr;gap:40px;align-items:center;padding:clamp(40px,7vw,100px) clamp(16px,4vw,56px) 20px clamp(16px,6vw,96px);max-width:1500px;margin:0 auto}
.chip{display:inline-flex;align-items:center;gap:10px;border:1px solid var(--ln);background:var(--card);border-radius:99px;padding:7px 16px;font-size:13px;color:#cfd3df}
.dot{width:8px;height:8px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 0 rgba(34,197,94,.7);animation:ping 1.8s infinite}
.hero h1{font-size:clamp(36px,5.2vw,76px);line-height:1.05;letter-spacing:-.035em;font-weight:700;margin:22px 0 20px}
.hero h1 em,.hp h2 em{font-style:normal;background:linear-gradient(90deg,var(--o2),var(--c));-webkit-background-clip:text;background-clip:text;color:transparent}
.rot{display:inline-block;color:var(--o);animation:word .6s cubic-bezier(.2,.8,.2,1) both}
.hero p{max-width:520px;color:var(--mut);font-size:clamp(15px,1.4vw,19px)}.cta{display:flex;gap:14px;flex-wrap:wrap;margin:32px 0}
.stats{display:flex;gap:clamp(20px,4vw,48px)}.stats b{display:block;font-size:clamp(24px,2.6vw,36px);letter-spacing:-.02em}.stats small{color:var(--mut)}
.hr{position:relative;aspect-ratio:1;max-width:560px;margin-left:auto;width:100%}
.orb{position:absolute;inset:8%;border-radius:50%;background:conic-gradient(from 0deg,var(--o),var(--c),var(--o));filter:blur(70px);opacity:.35;animation:spin 14s linear infinite;z-index:-1}
.tilt{--rx:0deg;--ry:0deg;transform:perspective(900px) rotateX(var(--rx)) rotateY(var(--ry));transition:transform .2s ease-out;transform-style:preserve-3d;position:relative}
.tilt::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),rgba(255,255,255,.14),transparent 55%);opacity:0;transition:.25s}.tilt:hover::after{opacity:1}
.hc{position:absolute;width:52%;border-radius:24px;overflow:hidden;background:#111118;border:1px solid var(--ln);box-shadow:0 40px 80px -30px rgba(0,0,0,.8)}
.hc img{width:100%;aspect-ratio:1;object-fit:cover;display:block}.hc span{display:block;padding:12px 16px;font-size:13px;color:var(--o2)}.hc b{display:block;color:#fff;font-size:14px}
.c1{left:0;top:2%;animation:float 6s ease-in-out infinite}.c2{right:0;top:22%;animation:float 7s ease-in-out -2s infinite}.c3{left:14%;bottom:0;animation:float 8s ease-in-out -4s infinite}
.marq{overflow:hidden;border-block:1px solid var(--ln);margin:50px 0 0;padding:16px 0;background:rgba(255,255,255,.02)}.marq div{display:flex;gap:48px;white-space:nowrap;width:max-content;animation:marq 30s linear infinite;color:var(--mut);font-size:18px;font-weight:600}
.sec{max-width:1400px;margin:0 auto;padding:clamp(60px,8vw,110px) clamp(16px,4vw,56px) 0 clamp(16px,6vw,96px)}
.hp h2{font-size:clamp(28px,3.6vw,50px);letter-spacing:-.03em;line-height:1.1;font-weight:700}
.head{display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap}
.rv{opacity:0;transform:translateY(26px);transition:opacity .7s,transform .7s cubic-bezier(.2,.8,.2,1)}.rv.in{opacity:1;transform:none}
.bento{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:18px;margin-top:36px}
.tile{height:100%;border-radius:28px;background:var(--card);border:1px solid var(--ln);overflow:hidden}.tile a{display:flex;flex-direction:column;gap:8px;padding:28px;height:100%;min-height:320px}
.tile small{color:var(--o2);font-weight:600;font-size:14px;display:flex;align-items:center;gap:8px}.tile h3{font-size:24px;letter-spacing:-.02em}.tile p{color:var(--mut);font-size:14px}
.tile:hover{border-color:rgba(255,90,31,.5)}.mini{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:auto}.mini img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:14px;transition:.3s}.tile:hover .mini img{transform:translateY(-6px)}
.reels{display:flex;gap:10px;margin-top:auto;height:130px}.reels i{flex:1;border-radius:14px;background:linear-gradient(180deg,#2a2a38,#15151e);position:relative;overflow:hidden}.reels i::after{content:"";position:absolute;left:0;right:0;height:40%;background:linear-gradient(transparent,rgba(255,90,31,.45),transparent);animation:scan 2.4s linear infinite}.reels i:nth-child(2)::after{animation-delay:-.8s}.reels i:nth-child(3)::after{animation-delay:-1.6s}
.rec{width:9px;height:9px;border-radius:50%;background:#ff3b30;animation:ping2 1.5s infinite}.tile.live{background:linear-gradient(160deg,rgba(255,59,48,.12),var(--card))}
.eq{display:flex;align-items:flex-end;gap:6px;height:90px;margin-top:auto}.eq i{flex:1;border-radius:6px;background:linear-gradient(var(--o2),#ff3b30);animation:eq 1s ease-in-out infinite}.eq i:nth-child(2){animation-delay:-.3s}.eq i:nth-child(3){animation-delay:-.6s}.eq i:nth-child(4){animation-delay:-.15s}.eq i:nth-child(5){animation-delay:-.45s}
.cats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:16px;margin-top:32px}
.cat{width:100%;position:relative;aspect-ratio:3/4;border-radius:22px;overflow:hidden;border:1px solid var(--ln);transition:.3s}.cat img{width:100%;height:100%;object-fit:cover;transition:transform .6s;filter:brightness(.7)}
.cat span{position:absolute;left:12px;right:12px;bottom:12px;font-weight:600;font-size:14px;text-align:left}.cat:hover,.cat.on{border-color:var(--o);transform:translateY(-6px)}.cat:hover img{transform:scale(1.1);filter:brightness(.9)}
.srch{display:flex;align-items:center;gap:10px;background:var(--card);border:1.5px solid var(--ln);border-radius:99px;padding:11px 18px;min-width:min(100%,320px);transition:.2s}.srch:focus-within{border-color:var(--o);box-shadow:0 0 0 4px rgba(255,90,31,.15)}
.srch input{flex:1;min-width:0;background:none;border:0;outline:0;color:#fff;font:inherit}.srch input::placeholder{color:var(--mut)}.srch kbd{font-size:11px;border:1px solid var(--ln);border-radius:6px;padding:0 6px;color:var(--mut)}
.chips{display:flex;gap:10px;overflow-x:auto;margin:26px 0 8px;padding-bottom:6px;scrollbar-width:none}.chips button{flex:none;padding:9px 18px;border-radius:99px;border:1.5px solid var(--ln);font-weight:500;font-size:14px;color:#cfd3df;transition:.2s}.chips button:hover{border-color:var(--o)}.chips .on{background:var(--o);border-color:var(--o);color:#fff}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:20px;margin-top:20px;min-height:260px}.none{grid-column:1/-1;text-align:center;color:var(--mut);padding:60px 0}
.pc{background:var(--card);border:1px solid var(--ln);border-radius:24px;padding:12px 12px 16px;animation:up .5s both}.pc:hover{border-color:rgba(255,90,31,.5)}
.pi{position:relative;aspect-ratio:1;border-radius:16px;overflow:hidden}.pi img{width:100%;height:100%;object-fit:cover;transition:transform .6s}.pc:hover .pi img{transform:scale(1.08)}
.tg{position:absolute;top:10px;left:10px;background:var(--o);font-size:11px;font-weight:700;border-radius:99px;padding:3px 10px}
.pc small{display:block;color:var(--mut);font-size:12px;margin:12px 4px 0}.pc h3{font-size:15px;margin:2px 4px 12px;font-weight:600}.pb{display:flex;align-items:center;justify-content:space-between;padding:0 4px}
.pb b{font-size:16px}.pb s{color:var(--mut);font-size:12px;margin-left:8px}.pb button{width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,var(--o),var(--o2));font-size:22px;line-height:1;transition:.25s}.pb button:hover{transform:rotate(90deg) scale(1.1)}
.more{display:flex;justify-content:center;margin-top:36px}
.steps{display:grid;grid-template-columns:repeat(4,1fr);gap:18px;margin-top:36px;position:relative}.steps::before{content:"";position:absolute;left:0;right:0;top:30px;height:1px;background:linear-gradient(90deg,var(--o),var(--c),transparent)}
.st{position:relative;padding-top:12px}.st span{display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:var(--bg);border:1.5px solid var(--o);color:var(--o);font-weight:700;margin-bottom:18px}
.st h3{font-size:20px}.st p{color:var(--mut);font-size:14px;margin-top:6px}
.join{border-radius:32px;padding:clamp(32px,5vw,70px);text-align:center;background:radial-gradient(circle at 50% 0%,rgba(255,90,31,.3),transparent 60%),var(--card);border:1px solid var(--ln)}.join p{color:var(--mut);margin:14px 0 28px}
.ft{max-width:1400px;margin:clamp(60px,8vw,110px) auto 0;padding:40px clamp(16px,4vw,56px) 40px clamp(16px,6vw,96px);border-top:1px solid var(--ln)}
.ft form{display:flex;flex-direction:column;gap:12px;max-width:460px}.ft form div{display:flex;gap:10px}.ft input{flex:1;min-width:0;background:var(--card);border:1.5px solid var(--ln);border-radius:99px;padding:12px 20px;color:#fff;font:inherit;outline:0}.ft input:focus{border-color:var(--o)}.ft small{color:var(--c);min-height:18px}
.fl{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-top:34px;color:var(--mut);font-size:13px}
.scrim{position:fixed!important;inset:0;background:rgba(0,0,0,.6);backdrop-filter:blur(4px);opacity:0;pointer-events:none;transition:.3s;z-index:400!important}.scrim.on{opacity:1;pointer-events:auto}
.drawer{position:fixed!important;top:0;right:0;bottom:0;width:min(420px,100%);background:#0e0e15;border-left:1px solid var(--ln);z-index:410!important;display:flex;flex-direction:column;transform:translateX(105%);transition:transform .45s cubic-bezier(.2,.8,.2,1)}.drawer.on{transform:none}
.dh{display:flex;justify-content:space-between;align-items:center;padding:20px 22px;border-bottom:1px solid var(--ln)}
.free{padding:14px 22px;font-size:13px;background:rgba(255,90,31,.08)}.free i{display:block;height:5px;background:rgba(255,255,255,.1);border-radius:9px;margin-top:8px;overflow:hidden}.free b{display:block;height:100%;background:linear-gradient(90deg,var(--o),var(--c));transition:width .5s}
.items{flex:1;overflow:auto;padding:8px 22px}.items li{display:flex;gap:14px;padding:14px 0;border-bottom:1px solid var(--ln)}.items img{width:70px;height:70px;border-radius:14px;object-fit:cover}.items h4{font-size:14px}.items span{color:var(--o2);font-weight:600;font-size:14px}
.qty{display:inline-flex;align-items:center;gap:10px;margin-top:8px;border:1.5px solid var(--ln);border-radius:99px;padding:2px}.qty button{width:28px;height:28px;border-radius:50%}.qty button:hover{background:var(--card)}
.sum{padding:18px 22px 24px;border-top:1px solid var(--ln);display:flex;flex-direction:column;gap:10px}.sum p{display:flex;justify-content:space-between;color:var(--mut);font-size:14px}.sum p b{color:#fff}.sum .tot{font-size:18px;color:#fff}
.state{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:30px;color:var(--mut)}.state span{font-size:44px}.state h4{color:#fff;font-size:20px}
.toast{position:fixed!important;left:50%;bottom:28px;z-index:500!important;background:#fff;color:#111;padding:12px 22px;border-radius:99px;font-weight:600;font-size:14px;transform:translate(-50%,30px);opacity:0;pointer-events:none;transition:.35s cubic-bezier(.2,.8,.2,1)}.toast.on{transform:translate(-50%,0);opacity:1}
@keyframes float{50%{transform:translateY(-14px)}}@keyframes spin{to{transform:rotate(360deg)}}@keyframes marq{to{transform:translateX(-33.33%)}}
@keyframes word{from{opacity:0;transform:translateY(.4em);filter:blur(6px)}}@keyframes up{from{opacity:0;transform:translateY(16px)}}@keyframes pop{0%{transform:scale(.5)}60%{transform:scale(1.2)}}
@keyframes ping{70%{box-shadow:0 0 0 10px rgba(34,197,94,0)}100%{box-shadow:0 0 0 0 rgba(34,197,94,0)}}@keyframes ping2{0%{box-shadow:0 0 0 0 rgba(255,59,48,.7)}100%{box-shadow:0 0 0 10px rgba(255,59,48,0)}}
@keyframes scan{from{top:-40%}to{top:100%}}@keyframes eq{0%,100%{height:20%}50%{height:100%}}
@media(max-width:1000px){.hero{grid-template-columns:1fr}.hr{max-width:420px;margin:20px auto 0}.bento{grid-template-columns:1fr 1fr}.b1{grid-column:1/-1}.grid{grid-template-columns:repeat(2,1fr)}.steps{grid-template-columns:repeat(2,1fr)}.steps::before{display:none}}
@media(max-width:700px){.hn nav,.hn .ghost{display:none}.hp .hero,.hp .sec,.hp .ft,.hn{padding-left:16px}.bento{grid-template-columns:1fr}.stats{flex-wrap:wrap}}
@media(prefers-reduced-motion:reduce){.hp *{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}.rv{opacity:1;transform:none}}
`;