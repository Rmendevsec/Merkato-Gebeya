import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, money, uploadUrl } from "../api.js";
import { useCart } from "../cart.jsx";
import { useAuth } from "../auth.jsx";

const Icon = ({ d, size = 20, strokeWidth = 2, fill = "none" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor"
    strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const ICONS = {
  chevLeft: "M15 5l-7 7 7 7",
  chevRight: "M9 5l7 7-7 7",
  chevDown: "M6 9l6 6 6-6",
  cart: "M3 4h2.5l2 10h10L19 7H6M9 19h.01M17 19h.01",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  play: "M8 5v14l11-7L8 5z",
  store: "M3 9l2-6h14l2 6M3 9v11a1 1 0 001 1h16a1 1 0 001-1V9M9 9v6h6V9",
  truck: "M3 6h11v10H3zM14 9h4l3 3v4h-7",
  shield: "M12 3l8 3v6c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V6l8-3zM9 12l2 2 4-4",
};

export default function ProductDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const cart = useCart();
  const { user } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [imageIdx, setImageIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [toast, setToast] = useState("");

  useEffect(() => {
    setLoading(true);
    setImageIdx(0);
    api(`/products/${id}`, { skipAuth: true })
      .then((r) => { setData(r); setErr(""); })
      .catch((e) => setErr(e.message || "Product not found"))
      .finally(() => setLoading(false));

    // Track view (fire and forget)
    api(`/products/${id}/view`, { method: "POST", skipAuth: true }).catch(() => {});
  }, [id]);

  const product = data?.product;
  const related = data?.related || [];

  /* All images — prefer `images[]`, fall back to `imageUrl` */
  const images = useMemo(() => {
    if (!product) return [];
    if (product.images?.length) return product.images;
    if (product.imageUrl) return [product.imageUrl];
    return [];
  }, [product]);

  const flash = (m) => {
    setToast(m);
    setTimeout(() => setToast(""), 2200);
  };

  const addToCart = () => {
    if (user && user.role !== "CUSTOMER") return flash("Only customers can add to cart");
    const error = cart.add({ ...product, quantity: qty });
    if (error) return flash(error);
    flash(`${product.name} added to cart`);
  };

  const shopNow = () => {
    if (!user) return nav("/auth");
    if (user.role !== "CUSTOMER") return flash("Only customers can shop");
    const error = cart.add({ ...product, quantity: qty });
    if (error) return flash(error);
    nav("/checkout");
  };

  if (loading) {
    return (
      <main className="wrap">
        <div className="page-loader"><div className="spinner" /></div>
      </main>
    );
  }

  if (err || !product) {
    return (
      <main className="wrap">
        <div className="card2">
          <h2 style={{ margin: 0 }}>Product unavailable</h2>
          <p className="muted">{err || "This product could not be found."}</p>
          <Link to="/shop" className="b">Back to shop</Link>
        </div>
      </main>
    );
  }

  const isVideoUrl = (u) => /\.(mp4|webm|mov)(\?|$)/i.test(u);

  return (
    <main className="pd">
      <style>{pdCss}</style>

      <nav className="pd-crumb">
        <Link to="/">Home</Link>
        <span>/</span>
        <Link to="/shop">Shop</Link>
        {product.category && (
          <>
            <span>/</span>
            <Link to={`/shop?category=${encodeURIComponent(product.category)}`}>
              {product.category}
            </Link>
          </>
        )}
        <span>/</span>
        <b>{product.name}</b>
      </nav>

      <div className="pd-main">
        {/* GALLERY */}
        <section className="pd-gallery">
          <div className="pd-main-img">
            {images.length > 0 ? (
              isVideoUrl(images[imageIdx]) ? (
                <video
                  src={uploadUrl(images[imageIdx])}
                  controls
                  playsInline
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                <img src={uploadUrl(images[imageIdx])} alt={product.name} />
              )
            ) : (
              <div className="pd-no-image">
                <Icon d={ICONS.store} size={64} strokeWidth={1.2} />
                <span>No image yet</span>
              </div>
            )}

            {images.length > 1 && (
              <>
                <button
                  className="pd-nav pd-nav-left"
                  onClick={() => setImageIdx((i) => (i - 1 + images.length) % images.length)}
                  aria-label="Previous image"
                >
                  <Icon d={ICONS.chevLeft} size={22} />
                </button>
                <button
                  className="pd-nav pd-nav-right"
                  onClick={() => setImageIdx((i) => (i + 1) % images.length)}
                  aria-label="Next image"
                >
                  <Icon d={ICONS.chevRight} size={22} />
                </button>
                <span className="pd-img-count">
                  {imageIdx + 1} / {images.length}
                </span>
              </>
            )}
          </div>

          {images.length > 1 && (
            <div className="pd-thumbs">
              {images.map((src, i) => (
                <button
                  key={i}
                  className={`pd-thumb ${i === imageIdx ? "on" : ""}`}
                  onClick={() => setImageIdx(i)}
                  aria-label={`Image ${i + 1}`}
                >
                  {isVideoUrl(src) ? (
                    <div className="pd-thumb-video">
                      <Icon d={ICONS.play} size={20} />
                    </div>
                  ) : (
                    <img src={uploadUrl(src)} alt={`${product.name} ${i + 1}`} />
                  )}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* INFO */}
        <section className="pd-info">
          <h1>{product.name}</h1>

          {product.category && (
            <Link to={`/shop?category=${encodeURIComponent(product.category)}`} className="pd-cat">
              {product.category}
            </Link>
          )}

          <div className="pd-price-row">
            <span className="pd-price">{money(product.price)}</span>
            {product.oldPrice && (
              <span className="pd-old-price">{money(product.oldPrice)}</span>
            )}
            {product.oldPrice && product.oldPrice > product.price && (
              <span className="pd-discount">
                -{Math.round((1 - product.price / product.oldPrice) * 100)}%
              </span>
            )}
          </div>

          <div className="pd-stock">
            {product.stock > 0 ? (
              <>
                <span className="pd-stock-dot" />
                <span>In stock — {product.stock} available</span>
              </>
            ) : (
              <span className="pd-stock-out">Out of stock</span>
            )}
          </div>

          {product.description && (
            <div className="pd-desc">
              <h3>Description</h3>
              <p>{product.description}</p>
            </div>
          )}

          {/* Quantity + actions */}
          <div className="pd-actions">
            <div className="pd-qty">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease">−</button>
              <span>{qty}</span>
              <button
                onClick={() => setQty((q) => Math.min(product.stock || 99, q + 1))}
                aria-label="Increase"
              >
                +
              </button>
            </div>

            <button
              className="pd-btn pd-btn-add"
              onClick={addToCart}
              disabled={product.stock <= 0}
            >
              <Icon d={ICONS.cart} size={18} />
              Add to cart
            </button>

            <button
              className="pd-btn pd-btn-shop"
              onClick={shopNow}
              disabled={product.stock <= 0}
            >
              Buy now
            </button>
          </div>

          {/* Trust badges */}
          <div className="pd-badges">
            <div className="pd-badge">
              <Icon d={ICONS.truck} size={18} />
              <span>Delivered to your door</span>
            </div>
            <div className="pd-badge">
              <Icon d={ICONS.shield} size={18} />
              <span>Verified merchant</span>
            </div>
          </div>

          {/* Merchant */}
          {product.merchantProfile && (
            <div className="pd-merchant">
              <div className="pd-merchant-icon">
                <Icon d={ICONS.store} size={18} />
              </div>
              <div>
                <Link to={`/store/${product.merchantProfile.id}`} className="pd-merchant" style={{ textDecoration: "none", color: "inherit" }}>
  <div className="pd-merchant-icon">
    <Icon d={ICONS.store} size={18} />
  </div>
  <div style={{ flex: 1 }}>
    <small>Sold by</small>
    <strong style={{ color: "#FC5207" }}>{product.merchantProfile.storeName}</strong>
    <div style={{ fontSize: 11, color: "#667085", marginTop: 2 }}>Tap to see all their products →</div>
  </div>
  {product.merchantProfile.rating && (
    <div className="pd-merchant-rating">
      <Icon d={ICONS.star} size={14} fill="#f59e0b" stroke="#f59e0b" />
      {product.merchantProfile.rating.toFixed(1)}
    </div>
  )}
</Link>
                <strong>{product.merchantProfile.storeName}</strong>
              </div>
              {product.merchantProfile.rating && (
                <div className="pd-merchant-rating">
                  <Icon d={ICONS.star} size={14} fill="#f59e0b" stroke="#f59e0b" />
                  {product.merchantProfile.rating.toFixed(1)}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* VIDEOS */}
      {product.videos?.length > 0 && (
        <section className="pd-section">
          <h2>See it in action</h2>
          <div className="pd-videos">
            {product.videos.map((v) => (
              <Link key={v.id} to={`/feed?v=${v.id}`} className="pd-video-card">
                <div className="pd-video-thumb">
                  {v.thumbnailUrl ? (
                    <img src={v.thumbnailUrl} alt={v.title} />
                  ) : (
                    <div className="pd-video-ph"><Icon d={ICONS.play} size={32} /></div>
                  )}
                  <span className="pd-video-play">
                    <Icon d={ICONS.play} size={20} />
                  </span>
                </div>
                <div className="pd-video-info">
                  <h4>{v.title}</h4>
                  <small>{v.views || 0} views</small>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
<ReviewsSection productId={product.id} />

      {/* RELATED */}
      {related.length > 0 && (
        <section className="pd-section">
          <div className="pd-section-head">
            <h2>You might also like</h2>
            <Link to="/shop" className="pd-view-all">See all →</Link>
          </div>
          <div className="pd-related">
            {related.map((p) => (
              <Link key={p.id} to={`/product/${p.id}`} className="pd-related-card">
                <div className="pd-related-img">
                  {p.imageUrl ? (
                    <img src={uploadUrl(p.imageUrl)} alt={p.name} />
                  ) : (
                    <span>{p.name[0]}</span>
                  )}
                  {p.oldPrice && <span className="pd-related-badge">Sale</span>}
                </div>
                <h4>{p.name}</h4>
                <div className="pd-related-price">
                  <b>{money(p.price)}</b>
                  {p.oldPrice && <s>{money(p.oldPrice)}</s>}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {toast && <div className="pd-toast">{toast}</div>}
    </main>
  );
}

const pdCss = `
.pd{max-width:1280px;margin:0 auto;padding:24px clamp(16px,3vw,32px) 80px;font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#101828}
.pd *{box-sizing:border-box}

.pd-crumb{display:flex;gap:8px;align-items:center;font-size:13px;color:#667085;margin-bottom:24px;flex-wrap:wrap}
.pd-crumb a{color:#667085;text-decoration:none;transition:.15s}
.pd-crumb a:hover{color:#FC5207}
.pd-crumb b{color:#101828;font-weight:600}

.pd-main{display:grid;grid-template-columns:1.1fr 1fr;gap:40px;margin-bottom:60px;align-items:start}

.pd-gallery{position:sticky;top:90px}
.pd-main-img{position:relative;aspect-ratio:1;border-radius:24px;overflow:hidden;background:linear-gradient(135deg,#ffe6d9,#ffd0b8);display:grid;place-items:center}
.pd-main-img img{width:100%;height:100%;object-fit:cover}
.pd-no-image{display:flex;flex-direction:column;align-items:center;gap:12px;color:#FC5207;opacity:.6;font-weight:600}
.pd-nav{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.95);color:#101828;border:0;cursor:pointer;display:grid;place-items:center;box-shadow:0 6px 20px rgba(0,0,0,.2);transition:.15s}
.pd-nav:hover{background:#fff;transform:translateY(-50%) scale(1.05)}
.pd-nav-left{left:12px}
.pd-nav-right{right:12px}
.pd-img-count{position:absolute;bottom:12px;right:12px;background:rgba(0,0,0,.75);color:#fff;padding:4px 12px;border-radius:99px;font-size:12px;font-weight:600}

.pd-thumbs{display:flex;gap:10px;margin-top:12px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none}
.pd-thumbs::-webkit-scrollbar{display:none}
.pd-thumb{flex-shrink:0;width:76px;height:76px;border-radius:12px;overflow:hidden;border:2px solid transparent;padding:0;background:#f0f1f3;cursor:pointer;transition:.15s}
.pd-thumb.on{border-color:#FC5207}
.pd-thumb img{width:100%;height:100%;object-fit:cover}
.pd-thumb-video{width:100%;height:100%;display:grid;place-items:center;background:#101828;color:#fff}

.pd-info h1{font-size:clamp(24px,2.5vw,34px);font-weight:700;margin:0 0 8px;letter-spacing:-.02em;line-height:1.2}
.pd-cat{display:inline-block;font-size:12px;padding:4px 12px;background:#fff4ee;color:#FC5207;border-radius:99px;font-weight:600;text-decoration:none;margin-bottom:20px}

.pd-price-row{display:flex;align-items:baseline;gap:12px;margin-bottom:16px;flex-wrap:wrap}
.pd-price{font-size:32px;font-weight:800;color:#FC5207;letter-spacing:-.02em}
.pd-old-price{font-size:18px;color:#98a2b3;text-decoration:line-through}
.pd-discount{padding:3px 10px;background:#d92d20;color:#fff;border-radius:99px;font-size:12px;font-weight:700}

.pd-stock{display:flex;align-items:center;gap:8px;font-size:14px;margin-bottom:20px}
.pd-stock-dot{width:8px;height:8px;border-radius:50%;background:#12b76a;box-shadow:0 0 0 4px rgba(18,183,106,.2)}
.pd-stock-out{color:#d92d20;font-weight:600}

.pd-desc{padding:20px 0;border-top:1px solid #e6e8ec;border-bottom:1px solid #e6e8ec;margin-bottom:24px}
.pd-desc h3{font-size:14px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:#667085;margin:0 0 10px}
.pd-desc p{color:#475467;font-size:15px;line-height:1.6;margin:0;white-space:pre-wrap}

.pd-actions{display:flex;gap:10px;margin-bottom:20px;flex-wrap:wrap}
.pd-qty{display:inline-flex;align-items:center;border:1.5px solid #e6e8ec;border-radius:99px;padding:3px;flex-shrink:0}
.pd-qty button{width:36px;height:36px;border-radius:50%;border:0;background:transparent;font-size:18px;font-weight:600;cursor:pointer;transition:.15s;color:#101828}
.pd-qty button:hover{background:#f0f1f3}
.pd-qty span{min-width:32px;text-align:center;font-weight:700;font-size:15px}

.pd-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:0 24px;height:50px;border-radius:99px;font-weight:700;font-size:14px;cursor:pointer;border:0;transition:.2s;white-space:nowrap}
.pd-btn-add{background:#fff;color:#101828;border:1.5px solid #e6e8ec;flex:1;min-width:160px}
.pd-btn-add:hover:not(:disabled){border-color:#FC5207;color:#FC5207}
.pd-btn-shop{background:#FC5207;color:#fff;flex:1;min-width:120px;box-shadow:0 10px 24px -8px rgba(252,82,7,.6)}
.pd-btn-shop:hover:not(:disabled){background:#e44700;transform:translateY(-1px)}
.pd-btn:disabled{opacity:.5;cursor:not-allowed}

.pd-badges{display:flex;flex-direction:column;gap:10px;padding:16px;background:#f9fafb;border-radius:16px;margin-bottom:20px}
.pd-badge{display:flex;align-items:center;gap:10px;font-size:13px;color:#475467;font-weight:500}
.pd-badge svg{color:#12b76a;flex-shrink:0}

.pd-merchant{display:flex;align-items:center;gap:12px;padding:16px;background:#fff;border:1px solid #e6e8ec;border-radius:16px}
.pd-merchant-icon{width:40px;height:40px;border-radius:12px;background:#fff4ee;color:#FC5207;display:grid;place-items:center;flex-shrink:0}
.pd-merchant small{display:block;font-size:11px;color:#667085;text-transform:uppercase;letter-spacing:.5px;margin-bottom:2px}
.pd-merchant strong{font-size:14px;font-weight:700}
.pd-merchant-rating{margin-left:auto;display:flex;align-items:center;gap:4px;font-size:14px;font-weight:700}

.pd-section{margin-top:60px}
.pd-section h2{font-size:22px;font-weight:800;margin:0 0 20px;letter-spacing:-.02em}
.pd-section-head{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:20px;gap:12px;flex-wrap:wrap}
.pd-section-head h2{margin:0}
.pd-view-all{color:#FC5207;font-weight:600;font-size:14px;text-decoration:none}
.pd-view-all:hover{text-decoration:underline}

.pd-videos{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:16px}
.pd-video-card{display:block;background:#fff;border:1px solid #e6e8ec;border-radius:16px;overflow:hidden;text-decoration:none;transition:.2s}
.pd-video-card:hover{transform:translateY(-3px);border-color:rgba(252,82,7,.4);box-shadow:0 16px 32px -16px rgba(16,24,40,.2)}
.pd-video-thumb{aspect-ratio:9/16;background:#111;position:relative;overflow:hidden}
.pd-video-thumb img{width:100%;height:100%;object-fit:cover}
.pd-video-ph{width:100%;height:100%;display:grid;place-items:center;color:#fff;opacity:.7}
.pd-video-play{position:absolute;bottom:8px;right:8px;width:36px;height:36px;border-radius:50%;background:rgba(0,0,0,.7);color:#fff;display:grid;place-items:center}
.pd-video-info{padding:10px 12px 12px}
.pd-video-info h4{margin:0 0 4px;font-size:13px;font-weight:600;color:#101828;line-height:1.3;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.pd-video-info small{font-size:11px;color:#667085}

.pd-related{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:16px}
.pd-related-card{display:block;text-decoration:none;color:inherit;background:#fff;border:1px solid #e6e8ec;border-radius:16px;overflow:hidden;transition:.2s}
.pd-related-card:hover{transform:translateY(-3px);box-shadow:0 16px 32px -20px rgba(16,24,40,.2);border-color:rgba(252,82,7,.3)}
.pd-related-img{aspect-ratio:1;background:linear-gradient(135deg,#ffe6d9,#ffd0b8);display:grid;place-items:center;font-size:36px;font-weight:800;color:#FC5207;position:relative;overflow:hidden}
.pd-related-img img{width:100%;height:100%;object-fit:cover;transition:transform .4s}
.pd-related-card:hover .pd-related-img img{transform:scale(1.05)}
.pd-related-badge{position:absolute;top:8px;left:8px;background:#d92d20;color:#fff;padding:2px 8px;border-radius:99px;font-size:10px;font-weight:700}
.pd-related-card h4{padding:12px 14px 6px;margin:0;font-size:13px;font-weight:700;color:#101828;line-height:1.3;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;min-height:2.6em}
.pd-related-price{padding:0 14px 14px;display:flex;align-items:baseline;gap:8px}
.pd-related-price b{color:#FC5207;font-size:15px;font-weight:800}
.pd-related-price s{color:#98a2b3;font-size:11px}

.pd-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#101828;color:#fff;padding:12px 24px;border-radius:99px;font-weight:600;font-size:14px;z-index:200;box-shadow:0 10px 30px rgba(0,0,0,.3);animation:pdToast .3s}
@keyframes pdToast{from{opacity:0;transform:translate(-50%,16px)}to{opacity:1;transform:translate(-50%,0)}}

@media (max-width:860px){
  .pd-main{grid-template-columns:1fr;gap:24px}
  .pd-gallery{position:static}
  .pd-actions{flex-direction:column}
  .pd-btn{width:100%;flex:none}
}
`;

function ReviewsSection({ productId }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = () => {
    api(`/reviews/products/${productId}`, { skipAuth: true })
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [productId]);

  const submit = async (e) => {
    e.preventDefault();
    if (!user) return setErr("Login to review");
    if (user.role !== "CUSTOMER") return setErr("Only customers can review");
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      await api(`/reviews/products/${productId}`, {
        method: "POST",
        body: { rating, comment: comment.trim() || undefined },
      });
      setComment("");
      setRating(5);
      setMsg("Review posted");
      load();
    } catch (e2) {
      setErr(e2.message || "Failed to post review");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="pd-section">
      <h2>Reviews {data?.totalReviews > 0 && `(${data.totalReviews})`}</h2>

      {data?.avgRating > 0 && (
        <div style={{
          display: "flex", alignItems: "center", gap: 12, marginBottom: 20,
          padding: 16, background: "#f9fafb", borderRadius: 14,
        }}>
          <div style={{ fontSize: 32, fontWeight: 800, color: "#FC5207" }}>
            {data.avgRating.toFixed(1)}
          </div>
          <div>
            <div style={{ display: "flex", gap: 2 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <svg key={n} width="16" height="16" viewBox="0 0 24 24"
                  fill={n <= Math.round(data.avgRating) ? "#f59e0b" : "none"}
                  stroke="#f59e0b" strokeWidth="1.8" strokeLinejoin="round">
                  <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
                </svg>
              ))}
            </div>
            <small className="muted">{data.totalReviews} review{data.totalReviews !== 1 ? "s" : ""}</small>
          </div>
        </div>
      )}

      {user?.role === "CUSTOMER" && (
        <form onSubmit={submit} style={{
          padding: 20, border: "1px solid #e6e8ec", borderRadius: 16, marginBottom: 24,
        }}>
          <h3 style={{ marginTop: 0, fontSize: 16 }}>Write a review</h3>
          <p className="muted small" style={{ marginTop: 0 }}>
            You can review products you've purchased and received.
          </p>

          <div style={{ display: "flex", gap: 4, marginBottom: 12 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setRating(n)}
                style={{ background: "none", border: 0, cursor: "pointer", padding: 4 }}>
                <svg width="28" height="28" viewBox="0 0 24 24"
                  fill={n <= rating ? "#f59e0b" : "none"}
                  stroke="#f59e0b" strokeWidth="1.8" strokeLinejoin="round">
                  <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
                </svg>
              </button>
            ))}
          </div>

          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share your experience…"
            rows={3}
            maxLength={500}
            style={{
              width: "100%", padding: 12, borderRadius: 10,
              border: "1.5px solid #e6e8ec", fontFamily: "inherit", fontSize: 14,
              resize: "vertical",
            }}
          />

          {err && <p className="msg bad" style={{ marginTop: 8 }}>{err}</p>}
          {msg && <p className="msg good" style={{ marginTop: 8 }}>{msg}</p>}

          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
            <button type="submit" className="b" disabled={busy}>
              {busy ? "Posting…" : "Post review"}
            </button>
          </div>
        </form>
      )}

      {loading && <p className="muted">Loading reviews…</p>}

      {!loading && data && data.reviews?.length === 0 && (
        <p className="muted">No reviews yet. Be the first to review this product.</p>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {data?.reviews?.map((r) => (
          <div key={r.id} style={{
            padding: 16, border: "1px solid #e6e8ec", borderRadius: 12,
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <strong style={{ fontSize: 14 }}>{r.customer?.phone || "Customer"}</strong>
              <small className="muted">{new Date(r.createdAt).toLocaleDateString()}</small>
            </div>
            <div style={{ display: "flex", gap: 2, marginBottom: 8 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <svg key={n} width="14" height="14" viewBox="0 0 24 24"
                  fill={n <= r.rating ? "#f59e0b" : "none"}
                  stroke="#f59e0b" strokeWidth="1.8" strokeLinejoin="round">
                  <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
                </svg>
              ))}
            </div>
            {r.comment && (
              <p style={{ margin: 0, fontSize: 14, color: "#475467", lineHeight: 1.5 }}>
                {r.comment}
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}