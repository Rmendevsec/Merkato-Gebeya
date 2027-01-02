import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, money, uploadUrl } from "../api.js";
import { useCart } from "../cart.jsx";
import { useAuth } from "../auth.jsx";

const SORTS = [
  ["newest", "Newest first"],
  ["price_asc", "Price: low → high"],
  ["price_desc", "Price: high → low"],
  ["popular", "Most viewed"],
  ["name_asc", "Name A–Z"],
];

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const cart = useCart();

  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [localQ, setLocalQ] = useState(params.get("q") || "");
  const [toast, setToast] = useState("");

  const resultsRef = useRef(null);

  /* -------- URL params -------- */
  const q = params.get("q") || "";
  const category = params.get("category") || "";
  const minPrice = params.get("minPrice") || "";
  const maxPrice = params.get("maxPrice") || "";
  const brands = params.get("brand") ? params.get("brand").split(",") : [];
  const conditions = params.get("condition") ? params.get("condition").split(",") : [];
  const hasDiscount = params.get("hasDiscount") === "true";
  const inStock = params.get("inStock") === "true";
  const sort = params.get("sort") || "newest";
  const page = parseInt(params.get("page") || "1", 10);

  useEffect(() => {
    setLocalQ(q);
  }, [q]);

  /* -------- Build API query -------- */
  const queryString = useMemo(() => {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    if (category) qs.set("category", category);
    if (minPrice) qs.set("minPrice", minPrice);
    if (maxPrice) qs.set("maxPrice", maxPrice);
    if (brands.length) qs.set("brand", brands.join(","));
    if (conditions.length) qs.set("condition", conditions.join(","));
    if (hasDiscount) qs.set("hasDiscount", "true");
    if (inStock) qs.set("inStock", "true");
    if (sort && sort !== "newest") qs.set("sort", sort);
    if (page > 1) qs.set("page", String(page));
    return qs.toString();
  }, [q, category, minPrice, maxPrice, brands.join(","), conditions.join(","), hasDiscount, inStock, sort, page]);

  /* -------- Load products -------- */
  useEffect(() => {
    setLoading(true);
    api(`/products/search?${queryString}`, { skipAuth: true })
      .then((r) => {
        setProducts(r.products || []);
        setTotal(r.total || 0);
        setPages(r.pages || 1);
      })
      .catch(() => {
        setProducts([]);
        setTotal(0);
      })
      .finally(() => setLoading(false));
  }, [queryString]);

  /* -------- Load filter options -------- */
  useEffect(() => {
    const qs = category ? `?category=${encodeURIComponent(category)}` : "";
    api(`/products/filters${qs}`, { skipAuth: true })
      .then(setFilters)
      .catch(() => setFilters(null));
  }, [category]);

  /* -------- Helpers -------- */
  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value === "" || value === null || value === undefined) next.delete(key);
    else next.set(key, value);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: true });
  };

  const toggleInArray = (key, current, value) => {
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    update(key, next.join(","));
  };

  const submitSearch = (e) => {
    e?.preventDefault();
    update("q", localQ.trim());
  };

  const clearFilters = () => {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    setParams(next, { replace: true });
  };

  const setPriceRange = (min, max) => {
    const next = new URLSearchParams(params);
    if (min) next.set("minPrice", String(min));
    else next.delete("minPrice");
    if (max) next.set("maxPrice", String(max));
    else next.delete("maxPrice");
    next.delete("page");
    setParams(next, { replace: true });
  };

  const addToCart = (p) => {
    if (user && user.role !== "CUSTOMER") {
      setToast("Only customers can add to cart");
      setTimeout(() => setToast(""), 2000);
      return;
    }
    const err = cart.add(p);
    setToast(err || `${p.name} added to cart`);
    setTimeout(() => setToast(""), 2000);
  };

  /* -------- Active filter chips -------- */
  const activeChips = [];
  if (category) activeChips.push({ label: category, onRemove: () => update("category", "") });
  if (minPrice || maxPrice) {
    activeChips.push({
      label: `${minPrice || "0"} – ${maxPrice || "∞"} ETB`,
      onRemove: () => setPriceRange(null, null),
    });
  }
  brands.forEach((b) =>
    activeChips.push({ label: b, onRemove: () => toggleInArray("brand", brands, b) })
  );
  conditions.forEach((c) =>
    activeChips.push({ label: c, onRemove: () => toggleInArray("condition", conditions, c) })
  );
  if (hasDiscount) activeChips.push({ label: "On sale", onRemove: () => update("hasDiscount", "") });
  if (inStock) activeChips.push({ label: "In stock", onRemove: () => update("inStock", "") });

  /* -------- Render -------- */
  return (
    <main className="sp">
      <style>{spCss}</style>

      {/* TOP BAR */}
      <div className="sp-top">
        <form onSubmit={submitSearch} className="sp-search-form">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-4.5-4.5" />
          </svg>
          <input
            type="text"
            placeholder="Search products, brands, categories…"
            value={localQ}
            onChange={(e) => setLocalQ(e.target.value)}
          />
          {localQ && (
            <button type="button" onClick={() => { setLocalQ(""); update("q", ""); }} aria-label="Clear">✕</button>
          )}
        </form>

        <div className="sp-top-right">
          <button className="sp-filter-toggle" onClick={() => setDrawerOpen(true)}>
            Filters
            {activeChips.length > 0 && <span>{activeChips.length}</span>}
          </button>
          <select value={sort} onChange={(e) => update("sort", e.target.value)} className="sp-sort">
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>

      {/* LAYOUT */}
      <div className="sp-layout">
        {/* FILTERS SIDEBAR */}
        <aside className={`sp-filters ${drawerOpen ? "open" : ""}`}>
          <div className="sp-filters-head">
            <h3>Filters</h3>
            <button onClick={() => setDrawerOpen(false)} aria-label="Close">✕</button>
          </div>

          {filters ? (
            <>
              {/* Category */}
              {filters.categories.length > 0 && (
                <FilterSection title="Category">
                  <button className={`sp-opt ${!category ? "on" : ""}`} onClick={() => update("category", "")}>
                    All <span>{filters.totalCount}</span>
                  </button>
                  {filters.categories.map((c) => (
                    <button
                      key={c.value}
                      className={`sp-opt ${category === c.value ? "on" : ""}`}
                      onClick={() => update("category", category === c.value ? "" : c.value)}
                    >
                      {c.value} <span>{c.count}</span>
                    </button>
                  ))}
                </FilterSection>
              )}

              {/* Price */}
              <FilterSection title="Price (ETB)">
                <div className="sp-price-inputs">
                  <input type="number" placeholder="Min" value={minPrice} min="0"
                    onChange={(e) => update("minPrice", e.target.value)} />
                  <span>to</span>
                  <input type="number" placeholder="Max" value={maxPrice} min="0"
                    onChange={(e) => update("maxPrice", e.target.value)} />
                </div>
                {filters.priceRanges.map((r) => (
                  <button
                    key={r.label}
                    className={`sp-opt ${minPrice === String(r.min) && ((r.max && maxPrice === String(r.max)) || (!r.max && !maxPrice)) ? "on" : ""}`}
                    onClick={() => setPriceRange(r.min, r.max)}
                  >
                    {r.label} <span>{r.count}</span>
                  </button>
                ))}
              </FilterSection>

              {/* Brand */}
              {filters.brands.length > 0 && (
                <FilterSection title="Brand">
                  {(showAllBrands ? filters.brands : filters.brands.slice(0, 8)).map((b) => (
                    <label key={b.value} className="sp-check">
                      <input type="checkbox" checked={brands.includes(b.value)}
                        onChange={() => toggleInArray("brand", brands, b.value)} />
                      <span>{b.value}</span>
                      <em>{b.count}</em>
                    </label>
                  ))}
                  {filters.brands.length > 8 && (
                    <button className="sp-more" onClick={() => setShowAllBrands((s) => !s)}>
                      {showAllBrands ? "Show less" : `Show all ${filters.brands.length}`}
                    </button>
                  )}
                </FilterSection>
              )}

              {/* Condition */}
              {filters.conditions.length > 0 && (
                <FilterSection title="Condition">
                  {filters.conditions.map((c) => (
                    <label key={c.value} className="sp-check">
                      <input type="checkbox" checked={conditions.includes(c.value)}
                        onChange={() => toggleInArray("condition", conditions, c.value)} />
                      <span>{c.value}</span>
                      <em>{c.count}</em>
                    </label>
                  ))}
                </FilterSection>
              )}

              {/* Availability */}
              <FilterSection title="Availability">
                <label className="sp-check">
                  <input type="checkbox" checked={inStock}
                    onChange={(e) => update("inStock", e.target.checked ? "true" : "")} />
                  <span>In stock only</span>
                </label>
                <label className="sp-check">
                  <input type="checkbox" checked={hasDiscount}
                    onChange={(e) => update("hasDiscount", e.target.checked ? "true" : "")} />
                  <span>On sale</span>
                </label>
              </FilterSection>

              {activeChips.length > 0 && (
                <div className="sp-filters-actions">
                  <button className="sp-clear-btn" onClick={clearFilters}>Clear all filters</button>
                </div>
              )}
            </>
          ) : (
            <p className="sp-filters-loading">Loading filters…</p>
          )}
        </aside>

        {/* Mobile scrim */}
        <div className={`sp-scrim ${drawerOpen ? "on" : ""}`} onClick={() => setDrawerOpen(false)} />

        {/* RESULTS */}
        <div className="sp-main" ref={resultsRef}>
          <div className="sp-head">
            <h1>
              {q ? `"${q}"` : category || "All products"}
              <span>{total.toLocaleString()} results</span>
            </h1>
            {activeChips.length > 0 && (
              <button className="sp-clear-link" onClick={clearFilters}>Clear all</button>
            )}
          </div>

          {activeChips.length > 0 && (
            <div className="sp-active">
              {activeChips.map((chip, i) => (
                <button key={i} className="sp-chip" onClick={chip.onRemove}>
                  {chip.label} <span>✕</span>
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="sp-loading"><div className="sp-spinner" /></div>
          ) : products.length === 0 ? (
            <div className="sp-empty">
              <div className="sp-empty-icon">
                <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
                  <path d="M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-4.5-4.5" />
                </svg>
              </div>
              <h3>No products found</h3>
              <p>Try adjusting your filters or searching for something else.</p>
              {activeChips.length > 0 && (
                <button className="sp-btn-primary" onClick={clearFilters}>Clear all filters</button>
              )}
            </div>
          ) : (
            <>
              <div className="sp-grid">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} onAdd={() => addToCart(p)} />
                ))}
              </div>

              {pages > 1 && (
                <div className="sp-pagination">
                  <button disabled={page <= 1} onClick={() => update("page", String(page - 1))} className="sp-page-btn">
                    ← Previous
                  </button>
                  <div className="sp-page-nums">
                    {Array.from({ length: pages }, (_, i) => i + 1)
                      .filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1)
                      .map((n, i, arr) => {
                        const ellipsis = i > 0 && arr[i - 1] !== n - 1;
                        return (
                          <span key={n} style={{ display: "inline-flex", alignItems: "center" }}>
                            {ellipsis && <span className="sp-ellipsis">…</span>}
                            <button className={`sp-page-num ${n === page ? "on" : ""}`}
                              onClick={() => update("page", String(n))}>
                              {n}
                            </button>
                          </span>
                        );
                      })}
                  </div>
                  <button disabled={page >= pages} onClick={() => update("page", String(page + 1))} className="sp-page-btn">
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {toast && <div className="sp-toast">{toast}</div>}
    </main>
  );
}

/* ---------- Helper components ---------- */

function FilterSection({ title, children }) {
  return (
    <div className="sp-section">
      <h4>{title}</h4>
      {children}
    </div>
  );
}


/* ---------- Styles ---------- */
function ProductCard({ product, onAdd }) {
  const { user } = useAuth();
  const [wishlisted, setWishlisted] = useState(false);
  const [loading, setLoading] = useState(false);

  /* Check wishlist status on mount — only for customers */
  useEffect(() => {
    if (!user || user.role !== "CUSTOMER") return;
    api("/customer/wishlist")
      .then((r) => {
        const items = r.items || [];
        setWishlisted(items.some((w) => w.productId === product.id));
      })
      .catch(() => {});
  }, [product.id, user]);

  const toggleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user || user.role !== "CUSTOMER") return;
    setLoading(true);
    try {
      const res = await api(`/customer/wishlist/${product.id}`, { method: "POST" });
      setWishlisted(!!res.added);
    } catch {}
    finally { setLoading(false); }
  };

  const img = (product.images?.[0] || product.imageUrl)
    ? uploadUrl(product.images?.[0] || product.imageUrl)
    : null;

  return (
    <article className="sp-product" style={{ position: "relative" }}>
      <Link to={`/product/${product.id}`} className="sp-product-img">
        {img ? <img src={img} alt={product.name} loading="lazy" /> : <span>{product.name[0]}</span>}
        {product.oldPrice && <span className="sp-badge">Sale</span>}
      </Link>

      {user?.role === "CUSTOMER" && (
        <button
          onClick={toggleWishlist}
          disabled={loading}
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          style={{
            position: "absolute",
            top: 10,
            right: 10,
            width: 38,
            height: 38,
            borderRadius: "50%",
            background: "#fff",
            border: 0,
            cursor: "pointer",
            display: "grid",
            placeItems: "center",
            boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
            zIndex: 2,
            padding: 0,
          }}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill={wishlisted ? "#FC5207" : "none"}
            stroke={wishlisted ? "#FC5207" : "#101828"}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 21s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 11c0 5.5-7 10-7 10z" />
          </svg>
        </button>
      )}

      <div className="sp-product-info">
        <small>{product.merchantProfile?.storeName || "Vendor"}</small>
        <h4>{product.name}</h4>
        <div className="sp-product-price">
          <b>{money(product.price)}</b>
          {product.oldPrice && <s>{money(product.oldPrice)}</s>}
        </div>
        <button className="sp-add-btn" onClick={onAdd} disabled={product.stock <= 0}>
          {product.stock <= 0 ? "Out of stock" : "Add to cart"}
        </button>
      </div>
    </article>
  );
}
const spCss = `
.sp{max-width:1400px;margin:0 auto;padding:20px clamp(16px,3vw,32px) 60px;font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#101828}
.sp *{box-sizing:border-box}

.sp-top{display:flex;gap:14px;margin-bottom:24px;align-items:center;flex-wrap:wrap}
.sp-search-form{flex:1;min-width:240px;position:relative;display:flex;align-items:center}
.sp-search-form svg{position:absolute;left:16px;color:#667085}
.sp-search-form input{width:100%;height:48px;padding:0 44px;border-radius:99px;border:1.5px solid #e6e8ec;background:#fff;font:inherit;font-size:15px;outline:none;transition:.15s}
.sp-search-form input:focus{border-color:#FC5207;box-shadow:0 0 0 4px rgba(252,82,7,.1)}
.sp-search-form button{position:absolute;right:10px;width:30px;height:30px;border-radius:50%;background:#f0f1f3;border:0;cursor:pointer;display:grid;place-items:center;color:#667085}

.sp-top-right{display:flex;gap:10px;align-items:center}
.sp-filter-toggle{display:none;align-items:center;gap:6px;height:48px;padding:0 16px;border-radius:12px;border:1.5px solid #e6e8ec;background:#fff;font:inherit;font-weight:600;font-size:14px;cursor:pointer}
.sp-filter-toggle span{background:#FC5207;color:#fff;min-width:20px;height:20px;border-radius:99px;font-size:11px;display:grid;place-items:center;padding:0 5px}
.sp-sort{height:48px;padding:0 16px;border-radius:12px;border:1.5px solid #e6e8ec;background:#fff;font:inherit;font-size:14px;cursor:pointer;min-width:180px}

.sp-layout{display:grid;grid-template-columns:280px 1fr;gap:24px;align-items:start}

.sp-filters{background:#fff;border:1px solid #e6e8ec;border-radius:20px;padding:16px;position:sticky;top:90px;max-height:calc(100vh - 100px);overflow-y:auto}
.sp-filters-head{display:none;justify-content:space-between;align-items:center;padding-bottom:14px;border-bottom:1px solid #e6e8ec;margin-bottom:12px}
.sp-filters-head h3{margin:0;font-size:18px}
.sp-filters-head button{width:32px;height:32px;border-radius:50%;border:0;background:#f0f1f3;cursor:pointer}

.sp-section{padding:14px 0;border-bottom:1px solid #e6e8ec}
.sp-section:last-of-type{border-bottom:0}
.sp-section h4{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.6px;color:#667085;margin:0 0 10px}

.sp-opt{display:flex;justify-content:space-between;align-items:center;width:100%;padding:8px 10px;border-radius:8px;background:transparent;border:0;text-align:left;font:inherit;font-size:14px;color:#101828;cursor:pointer;transition:.15s}
.sp-opt:hover{background:#f5f6f8}
.sp-opt.on{background:#fff4ee;color:#FC5207;font-weight:600}
.sp-opt span{color:#667085;font-size:12px;font-weight:400}
.sp-opt.on span{color:#FC5207}

.sp-check{display:flex;align-items:center;gap:8px;padding:6px 4px;font-size:14px;cursor:pointer;border-radius:6px;transition:.15s}
.sp-check:hover{background:#f5f6f8}
.sp-check input{width:16px;height:16px;accent-color:#FC5207;cursor:pointer;flex-shrink:0}
.sp-check span{flex:1}
.sp-check em{color:#667085;font-size:12px;font-style:normal}

.sp-more{font-size:13px;color:#FC5207;font-weight:600;padding:8px 4px;border:0;background:none;cursor:pointer}

.sp-price-inputs{display:flex;gap:8px;align-items:center;margin-bottom:10px}
.sp-price-inputs input{flex:1;min-width:0;height:40px;padding:0 12px;border-radius:10px;border:1.5px solid #e6e8ec;background:#fff;font:inherit;font-size:13px;outline:none}
.sp-price-inputs input:focus{border-color:#FC5207}
.sp-price-inputs span{color:#667085;font-size:12px}

.sp-filters-actions{padding-top:12px}
.sp-clear-btn{width:100%;height:40px;border-radius:10px;border:1.5px solid #e6e8ec;background:#fff;cursor:pointer;font:inherit;font-weight:600;font-size:13px;transition:.15s}
.sp-clear-btn:hover{border-color:#FC5207;color:#FC5207}

.sp-head{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px;flex-wrap:wrap;gap:12px}
.sp-head h1{font-size:20px;font-weight:700;margin:0;display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}
.sp-head h1 span{font-size:14px;font-weight:400;color:#667085}
.sp-clear-link{background:none;border:0;color:#FC5207;font-weight:600;font-size:13px;cursor:pointer}

.sp-active{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px}
.sp-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:99px;background:#fff4ee;color:#FC5207;font-size:13px;font-weight:600;cursor:pointer;border:0;transition:.15s;font-family:inherit}
.sp-chip span{font-size:11px}
.sp-chip:hover{background:#FC5207;color:#fff}

.sp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:20px}
.sp-product{background:#fff;border:1px solid #e6e8ec;border-radius:20px;overflow:hidden;transition:.25s;display:flex;flex-direction:column}
.sp-product:hover{transform:translateY(-4px);box-shadow:0 20px 40px -20px rgba(16,24,40,.15);border-color:rgba(252,82,7,.3)}
.sp-product-img{aspect-ratio:1;background:linear-gradient(135deg,#ffe6d9,#ffd0b8);display:grid;place-items:center;font-size:40px;font-weight:800;color:#FC5207;position:relative;overflow:hidden;text-decoration:none}
.sp-product-img img{width:100%;height:100%;object-fit:cover;transition:transform .4s}
.sp-product:hover .sp-product-img img{transform:scale(1.05)}
.sp-badge{position:absolute;top:10px;left:10px;background:#d92d20;color:#fff;padding:3px 10px;border-radius:99px;font-size:11px;font-weight:700}
.sp-product-info{padding:14px 16px 16px;display:flex;flex-direction:column;gap:6px}
.sp-product-info small{color:#667085;font-size:11px;text-transform:uppercase;letter-spacing:.5px}
.sp-product-info h4{font-size:15px;font-weight:700;margin:0;color:#101828;line-height:1.3;min-height:2.6em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.sp-product-price{display:flex;align-items:baseline;gap:8px;margin-bottom:8px}
.sp-product-price b{color:#FC5207;font-size:16px}
.sp-product-price s{color:#667085;font-size:12px}
.sp-add-btn{width:100%;height:40px;border-radius:99px;background:#FC5207;color:#fff;font:inherit;font-weight:600;font-size:13px;cursor:pointer;border:0;transition:.2s;margin-top:auto}
.sp-add-btn:hover:not(:disabled){background:#e44700}
.sp-add-btn:disabled{opacity:.5;cursor:not-allowed}

.sp-loading{display:grid;place-items:center;min-height:400px}
.sp-spinner{width:40px;height:40px;border:3px solid #eee;border-top-color:#FC5207;border-radius:50%;animation:spSpin .8s linear infinite}
@keyframes spSpin{to{transform:rotate(360deg)}}

.sp-empty{text-align:center;padding:80px 20px}
.sp-empty-icon{display:grid;place-items:center;margin-bottom:16px;color:#d0d5dd}
.sp-empty h3{font-size:20px;margin:0 0 8px}
.sp-empty p{color:#667085;margin:0 0 20px}
.sp-btn-primary{padding:12px 24px;border-radius:99px;background:#FC5207;color:#fff;font:inherit;font-weight:600;font-size:14px;cursor:pointer;border:0}

.sp-pagination{display:flex;justify-content:center;align-items:center;gap:8px;margin-top:40px;flex-wrap:wrap}
.sp-page-btn{padding:10px 18px;border-radius:99px;border:1.5px solid #e6e8ec;background:#fff;cursor:pointer;font:inherit;font-weight:600;font-size:13px;transition:.15s}
.sp-page-btn:hover:not(:disabled){border-color:#FC5207;color:#FC5207}
.sp-page-btn:disabled{opacity:.4;cursor:not-allowed}
.sp-page-nums{display:flex;gap:4px;align-items:center}
.sp-page-num{min-width:40px;height:40px;padding:0 12px;border-radius:99px;border:1.5px solid transparent;background:transparent;cursor:pointer;font:inherit;font-weight:600;font-size:14px;transition:.15s}
.sp-page-num:hover{background:#f5f6f8}
.sp-page-num.on{background:#FC5207;color:#fff}
.sp-ellipsis{color:#667085;padding:0 6px}

.sp-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);background:#101828;color:#fff;padding:12px 22px;border-radius:99px;font-weight:600;font-size:14px;z-index:200;box-shadow:0 10px 30px rgba(0,0,0,.3);animation:spToast .3s}
@keyframes spToast{from{opacity:0;transform:translate(-50%,20px)}to{opacity:1;transform:translate(-50%,0)}}

.sp-scrim{display:none}

@media (max-width:900px){
  .sp-layout{grid-template-columns:1fr}
  .sp-filter-toggle{display:inline-flex}
  .sp-filters{display:none;position:fixed;top:0;right:0;bottom:0;width:min(340px,90vw);z-index:100;border-radius:20px 0 0 20px;max-height:none;top:0;box-shadow:-10px 0 40px rgba(0,0,0,.2)}
  .sp-filters.open{display:block}
  .sp-filters-head{display:flex}
  .sp-scrim{display:block;position:fixed;inset:0;background:rgba(0,0,0,.4);opacity:0;pointer-events:none;transition:.3s;z-index:90}
  .sp-scrim.on{opacity:1;pointer-events:auto}
  .sp-sort{min-width:0;flex:1}
}
@media (max-width:520px){
  .sp-grid{grid-template-columns:repeat(2,1fr);gap:12px}
  .sp-product-info{padding:10px 12px 12px}
  .sp-product-info h4{font-size:13px}
  .sp-add-btn{height:36px;font-size:12px}
}
.sp-product{position:relative; /* ... rest stays the same */ }
.sp-product{position:relative;background:#fff;border:1px solid #e6e8ec;border-radius:20px;overflow:hidden;transition:.25s;display:flex;flex-direction:column}
`;
