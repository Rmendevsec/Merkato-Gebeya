import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, money, uploadUrl } from "../api.js";
import { useAuth } from "../auth.jsx";
import { Badge, Btn, Card, Field, Msg } from "../ui.jsx";
import AccountMenu from "../components/AccountMenu.jsx";

export default function Merchant() {
  const { user } = useAuth();
  const [tab, setTab] = useState("products");
  const [products, setProducts] = useState([]);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [showProductForm, setShowProductForm] = useState(false);
  const [showVideoForm, setShowVideoForm] = useState(false);

  const load = async () => {
    try {
      const [p, v] = await Promise.all([
        api("/products/my-products").catch(() => ({ products: [] })),
        api("/videos/my-videos").catch(() => ({ videos: [] })),
      ]);
      setProducts(p.products || []);
      setVideos(v.videos || []);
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
    const videoCount = videos.length;
    const videoViews = videos.reduce((n, v) => n + (v.views || 0), 0);
    return { total, out, value, videoCount, videoViews };
  }, [products, videos]);

  const removeProduct = async (id) => {
    if (!confirm("Delete this product permanently?")) return;
    try {
      await api(`/products/${id}`, { method: "DELETE" });
      setMsg("Product deleted");
      load();
    } catch (e) {
      setErr(e.message);
    }
  };

  const removeVideo = async (id) => {
    if (!confirm("Delete this video? The file will be removed too.")) return;
    try {
      await api(`/videos/${id}`, { method: "DELETE" });
      setMsg("Video deleted");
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
      {/* HEADER */}
      <header style={{
        display: "flex", justifyContent: "space-between",
        alignItems: "center", gap: 12, flexWrap: "wrap",
        marginBottom: 24,
      }}>
        <div>
          <h1 style={{ margin: 0 }}>Merchant Dashboard</h1>
          <p className="muted small" style={{ margin: "4px 0 0" }}>
            Logged in as {user.phone}
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <Link to="/" className="b line">Home</Link>
          <Link to="/merchant/live" className="b line">Go Live</Link>
          <Link to="/kyc" className="b line">KYC</Link>
          <AccountMenu />
        </div>
      </header>

      {/* STATS */}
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
        <Card>
          <small className="muted">Videos</small>
          <h2 style={{ margin: "4px 0 0" }}>{stats.videoCount}</h2>
          <small className="muted">{stats.videoViews} total views</small>
        </Card>
      </div>

      <Msg ok={msg} err={err} />

      {/* TABS */}
      <div className="chips2">
        <button className={tab === "products" ? "on" : ""} onClick={() => setTab("products")}>
          Products
        </button>
        <button className={tab === "videos" ? "on" : ""} onClick={() => setTab("videos")}>
          Videos ({videos.length})
        </button>
        <button className={tab === "orders" ? "on" : ""} onClick={() => setTab("orders")}>
          Orders
        </button>
      </div>

      {/* ============================================================
          PRODUCTS TAB
          ============================================================ */}
      {tab === "products" && (
        <>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
            <Btn onClick={() => setShowProductForm((s) => !s)}>
              {showProductForm ? "Close" : "+ New Product"}
            </Btn>
          </div>

          {showProductForm && (
            <NewProductForm
              onDone={(m) => {
                setMsg(m);
                setShowProductForm(false);
                load();
              }}
              onErr={setErr}
            />
          )}

          {products.length === 0 ? (
            <p className="muted pad">
              You have no products yet. Add your first one!
            </p>
          ) : (
            <div className="grid4">
              {products.map((p) => (
                <article key={p.id} className="pcard">
                  {/* Clickable image + title → product detail */}
                  <Link
                    to={`/product/${p.id}`}
                    style={{ display: "block", textDecoration: "none", color: "inherit" }}
                  >
                    <div className="pimg">
                      {p.images?.[0] ? (
                        <img src={uploadUrl(p.images[0])} alt={p.name} />
                      ) : p.imageUrl ? (
                        <img src={uploadUrl(p.imageUrl)} alt={p.name} />
                      ) : (
                        <span>{p.name.charAt(0)}</span>
                      )}
                    </div>
                    <h4>{p.name}</h4>
                    <small className="muted">{p.category || "General"}</small>
                  </Link>

                  {/* Price + status — still inside map callback, `p` in scope */}
                  <div className="prow" style={{ marginTop: 8 }}>
                    <b>{money(p.price)}</b>
                    <Badge
                      s={
                        p.stock === 0
                          ? "OUT_OF_STOCK"
                          : p.stock < 5
                          ? "LOW_STOCK"
                          : "IN_STOCK"
                      }
                    />
                  </div>

                  <div className="prow">
                    <small className="muted">Stock: {p.stock}</small>
                    <Btn variant="danger" onClick={() => removeProduct(p.id)}>
                      Delete
                    </Btn>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* ============================================================
          VIDEOS TAB
          ============================================================ */}
      {tab === "videos" && (
        <>
          <div style={{
            display: "flex", justifyContent: "space-between",
            alignItems: "center", gap: 12, flexWrap: "wrap",
            marginBottom: 16,
          }}>
            <p className="muted small" style={{ margin: 0 }}>
              Short videos appear in the public feed. Attach a product so customers can buy directly.
            </p>
            <div style={{ display: "flex", gap: 8 }}>
              <Link to="/merchant/videos" className="b line sm">Full page</Link>
              <Btn onClick={() => setShowVideoForm((s) => !s)}>
                {showVideoForm ? "Close" : "+ Upload video"}
              </Btn>
            </div>
          </div>

          {showVideoForm && (
            <VideoForm
              products={products}
              onDone={(m) => {
                setMsg(m);
                setShowVideoForm(false);
                load();
              }}
              onErr={setErr}
            />
          )}

          {videos.length === 0 && !showVideoForm ? (
            <Card>
              <div style={{ textAlign: "center", padding: "40px 20px" }}>
                <svg
                  width="48" height="48" viewBox="0 0 24 24"
                  fill="none" stroke="#98a2b3" strokeWidth="1.5"
                  style={{ marginBottom: 12 }}
                >
                  <path d="M23 7l-7 5 7 5V7z" />
                  <rect x="1" y="5" width="15" height="14" rx="2" />
                </svg>
                <h3 style={{ margin: "0 0 8px" }}>No videos yet</h3>
                <p className="muted" style={{ margin: "0 0 20px" }}>
                  Upload your first video — customers will see it in the feed.
                </p>
                <Btn onClick={() => setShowVideoForm(true)}>
                  Upload your first video
                </Btn>
              </div>
            </Card>
          ) : (
            <div className="grid4">
              {videos.map((v) => {
                const isLocal = v.url?.startsWith("/uploads/");
                const thumb = v.thumbnailUrl
                  ? (v.thumbnailUrl.startsWith("http")
                      ? v.thumbnailUrl
                      : uploadUrl(v.thumbnailUrl))
                  : null;
                return (
                  <article key={v.id} className="pcard">
                    <div
                      className="pimg"
                      style={{
                        position: "relative",
                        aspectRatio: "9 / 16",
                        background: "#111",
                        overflow: "hidden",
                        padding: 0,
                      }}
                    >
                      {isLocal ? (
                        <video
                          src={uploadUrl(v.url)}
                          muted
                          loop
                          autoPlay
                          playsInline
                          preload="metadata"
                          controls
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                            display: "block",
                          }}
                        />
                      ) : thumb ? (
                        <img
                          src={thumb}
                          alt={v.title}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                            display: "block",
                          }}
                        />
                      ) : (
                        <div style={{
                          width: "100%",
                          height: "100%",
                          display: "grid",
                          placeItems: "center",
                          color: "#fff",
                          opacity: 0.5,
                          fontSize: 12,
                          fontWeight: 600,
                          background: "linear-gradient(135deg, #1a1a2e, #16213e)",
                        }}>
                          Video
                        </div>
                      )}
                      <span style={{
                        position: "absolute",
                        bottom: 8,
                        left: 8,
                        background: "rgba(0,0,0,0.8)",
                        color: "#fff",
                        padding: "3px 10px",
                        borderRadius: 99,
                        fontSize: 11,
                        fontWeight: 700,
                        pointerEvents: "none",
                      }}>
                        {isLocal ? "Uploaded file" : "External URL"}
                      </span>
                    </div>
                    <h4 style={{ margin: "10px 0 4px" }}>{v.title}</h4>
                    {v.product && (
                      <small className="muted">Product: {v.product.name}</small>
                    )}
                    <div style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginTop: 8,
                    }}>
                      <small className="muted">{v.views || 0} views</small>
                      <Btn variant="danger" onClick={() => removeVideo(v.id)}>
                        Delete
                      </Btn>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ============================================================
          ORDERS TAB
          ============================================================ */}
      {tab === "orders" && (
        <Card>
          <p className="muted">
            Order inbox coming soon. When customers place orders, they will appear here.
          </p>
        </Card>
      )}
    </main>
  );
}

/* ============================================================
   NEW PRODUCT FORM — multi-image upload
   ============================================================ */

function NewProductForm({ onDone, onErr }) {
  const [form, setForm] = useState({
    name: "",
    description: "",
    price: "",
    stock: "",
    category: "",
  });
  const [images, setImages] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const pickFiles = (files) => {
    const list = Array.from(files).slice(0, 5 - images.length);
    if (!list.length) return;
    setImages((prev) => [...prev, ...list]);
    setPreviews((prev) => [...prev, ...list.map((f) => URL.createObjectURL(f))]);
  };

  const removeImage = (i) => {
    setImages((prev) => prev.filter((_, idx) => idx !== i));
    setPreviews((prev) => {
      URL.revokeObjectURL(prev[i]);
      return prev.filter((_, idx) => idx !== i);
    });
  };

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
    images.forEach((f) => fd.append("images", f));

    try {
      await api("/products", { method: "POST", form: fd });
      previews.forEach((u) => URL.revokeObjectURL(u));
      onDone("Product created with " + images.length + " image(s)!");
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
              type="number" min="0" step="0.01" required
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
          </div>
          <div className="f">
            <span>Stock *</span>
            <input
              type="number" min="0" required
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
            />
          </div>
    <div className="f">
  <span>Category</span>
  <select
    value={form.category}
    onChange={(e) => setForm({ ...form, category: e.target.value })}
  >
    <option value="">Select category</option>
    <option value="Electronics">Electronics</option>
    <option value="Fashion">Fashion</option>
    <option value="Shoes">Shoes</option>
    <option value="Food">Food</option>
    <option value="Sport">Sport</option>
    <option value="Health & beauty">Health &amp; beauty</option>
    <option value="Books & Education">Books &amp; Education</option>
    <option value="Vehicle">Vehicle</option>
    <option value="Home">Home</option>
    <option value="Other">Other</option>
  </select>
</div>
        </div>

        <div className="f">
          <span>Product images ({images.length} / 5)</span>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => pickFiles(e.target.files)}
            style={{ display: "none" }}
          />

          {previews.length > 0 && (
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(90px, 1fr))",
              gap: 8,
              marginBottom: 10,
            }}>
              {previews.map((src, i) => (
                <div
                  key={i}
                  style={{
                    position: "relative",
                    aspectRatio: "1",
                    borderRadius: 10,
                    overflow: "hidden",
                    border: i === 0 ? "2px solid #FC5207" : "1px solid #e6e8ec",
                  }}
                >
                  <img
                    src={src}
                    alt=""
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                  {i === 0 && (
                    <span style={{
                      position: "absolute", top: 4, left: 4,
                      background: "#FC5207", color: "#fff",
                      padding: "2px 6px", borderRadius: 4,
                      fontSize: 9, fontWeight: 700,
                    }}>
                      COVER
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    style={{
                      position: "absolute", top: 4, right: 4,
                      width: 22, height: 22, borderRadius: "50%",
                      background: "rgba(0,0,0,.7)", color: "#fff",
                      border: 0, cursor: "pointer",
                      display: "grid", placeItems: "center",
                      fontSize: 12, lineHeight: 1,
                    }}
                    aria-label="Remove image"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          {images.length < 5 && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              style={{
                padding: "14px 20px",
                borderRadius: 10,
                border: "2px dashed #d4d4d0",
                background: "#f9f9f7",
                cursor: "pointer",
                fontSize: 13,
                color: "#667085",
                width: "100%",
              }}
            >
              + Add images ({5 - images.length} remaining)
            </button>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <Btn busy={busy} onClick={submit}>
            {busy ? "Creating…" : "Create Product"}
          </Btn>
        </div>
      </form>
    </Card>
  );
}

/* ============================================================
   VIDEO FORM
   ============================================================ */

function VideoForm({ products, onDone, onErr }) {
  const fileRef = useRef(null);

  const [mode, setMode] = useState("file");
  const [form, setForm] = useState({
    title: "",
    description: "",
    url: "",
    thumbnailUrl: "",
    productId: "",
  });
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [busy, setBusy] = useState(false);

  const pickFile = (f) => {
    if (!f) return;
    setFile(f);
    setFilePreview(URL.createObjectURL(f));
    if (!form.title) {
      const name = f.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ");
      setForm((p) => ({ ...p, title: name }));
    }
  };

  const submit = async (e) => {
    e?.preventDefault();
    onErr("");

    if (!form.title.trim() || form.title.trim().length < 2) {
      return onErr("Title is required");
    }
    if (mode === "file" && !file) return onErr("Please select a video file");
    if (mode === "url" && !form.url.trim()) return onErr("Please enter a video URL");

    setBusy(true);
    setUploadProgress(0);

    try {
      const fd = new FormData();
      fd.append("title", form.title.trim());
      if (form.description.trim()) fd.append("description", form.description.trim());
      if (form.thumbnailUrl.trim()) fd.append("thumbnailUrl", form.thumbnailUrl.trim());
      if (form.productId) fd.append("productId", form.productId);

      if (mode === "file") fd.append("video", file);
      else fd.append("url", form.url.trim());

      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `${import.meta.env.VITE_API_URL}/videos`);

        const token = localStorage.getItem("mk_access");
        if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);

        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(JSON.parse(xhr.responseText));
          } else {
            try {
              reject(new Error(JSON.parse(xhr.responseText).message || "Upload failed"));
            } catch {
              reject(new Error(`Upload failed (${xhr.status})`));
            }
          }
        };

        xhr.onerror = () => reject(new Error("Network error"));
        xhr.send(fd);
      });

      if (filePreview) URL.revokeObjectURL(filePreview);
      onDone("Video uploaded");
    } catch (e2) {
      onErr(e2.message || "Upload failed");
    } finally {
      setBusy(false);
      setUploadProgress(0);
    }
  };

  return (
    <Card title="Upload Video">
      <div className="chips2" style={{ marginBottom: 16 }}>
        <button className={mode === "file" ? "on" : ""} onClick={() => setMode("file")}>
          Upload a file
        </button>
        <button className={mode === "url" ? "on" : ""} onClick={() => setMode("url")}>
          Paste a URL
        </button>
      </div>

      <form onSubmit={submit} className="stack">
        {mode === "file" ? (
          <div className="f">
            <span>Video file *</span>
            <input
              ref={fileRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/x-matroska"
              onChange={(e) => pickFile(e.target.files?.[0])}
              style={{ display: "none" }}
            />
            {!file ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 8,
                  padding: "28px 20px",
                  borderRadius: 14,
                  border: "2px dashed #d4d4d0",
                  background: "#f9f9f7",
                  cursor: "pointer",
                  fontSize: 14,
                  color: "#667085",
                  width: "100%",
                }}
              >
                <svg width="32" height="32" viewBox="0 0 24 24"
                  fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
                </svg>
                <b style={{ color: "#101828" }}>Click to choose a video</b>
                <small>MP4, WebM, or MOV · max 100 MB</small>
              </button>
            ) : (
              <div style={{
                display: "flex",
                gap: 12,
                padding: 12,
                borderRadius: 12,
                border: "1.5px solid #e6e8ec",
                background: "#fff",
              }}>
                <video
                  src={filePreview}
                  muted
                  playsInline
                  style={{
                    width: 80,
                    height: 120,
                    objectFit: "cover",
                    borderRadius: 8,
                    background: "#111",
                  }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong style={{ display: "block", fontSize: 14 }}>{file.name}</strong>
                  <small className="muted">
                    {(file.size / 1024 / 1024).toFixed(1)} MB
                  </small>
                  <div style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className="b line sm"
                      onClick={() => {
                        setFile(null);
                        setFilePreview("");
                        if (fileRef.current) fileRef.current.value = "";
                      }}
                    >
                      Change file
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <Field
            label="Video URL *"
            value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
            placeholder="https://youtube.com/watch?v=..."
          />
        )}

        <Field
          label="Title *"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          placeholder="e.g. Habesha Kemis fabric tour"
        />

     <label className="f">
  <span>Description (supports line breaks)</span>
  <textarea
    value={form.description}
    onChange={(e) => setForm({ ...form, description: e.target.value })}
    placeholder="Detailed description of your product…"
    rows={5}
    style={{
      padding: "12px 14px",
      borderRadius: 10,
      border: "1.5px solid #e6e8ec",
      background: "#f8f9fa",
      font: "inherit",
      fontSize: 14,
      fontFamily: "inherit",
      resize: "vertical",
      outline: "none",
      width: "100%",
      minHeight: 100,
    }}
  />
</label>

        {mode === "url" && (
          <Field
            label="Thumbnail URL (optional)"
            value={form.thumbnailUrl}
            onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })}
            placeholder="https://..."
          />
        )}

        {products.length > 0 && (
          <label className="f">
            <span>Attach to a product (optional)</span>
            <select
              value={form.productId}
              onChange={(e) => setForm({ ...form, productId: e.target.value })}
            >
              <option value="">None</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {money(p.price)}
                </option>
              ))}
            </select>
          </label>
        )}

        {busy && uploadProgress > 0 && (
          <div style={{
            padding: 12,
            borderRadius: 10,
            background: "#fff4ee",
            border: "1px solid #FC5207",
          }}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: 6,
              fontSize: 13,
              fontWeight: 600,
            }}>
              <span>Uploading…</span>
              <span>{uploadProgress}%</span>
            </div>
            <div style={{
              height: 6,
              borderRadius: 99,
              background: "#ffe0d0",
              overflow: "hidden",
            }}>
              <div style={{
                height: "100%",
                width: `${uploadProgress}%`,
                background: "#FC5207",
                transition: "width 0.2s",
              }} />
            </div>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <Btn busy={busy} onClick={submit}>
            {busy ? `Uploading… ${uploadProgress}%` : "Upload Video"}
          </Btn>
        </div>
      </form>
    </Card>
  );
}