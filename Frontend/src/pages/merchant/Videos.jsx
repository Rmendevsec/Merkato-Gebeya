import { useRef, useState } from "react";
import { api, money, uploadUrl } from "../../api.js";
import { Btn, Card, Field, Msg, useLoad } from "../../ui.jsx";

export default function MerchantVideos() {
  const { data, err, reload } = useLoad(() => api("/videos/my-videos"), [], 0);
  const [showForm, setShowForm] = useState(false);
  const [msg, setMsg] = useState("");
  const [err2, setErr2] = useState("");

  const videos = data?.videos || [];

  const remove = async (id) => {
    if (!confirm("Delete this video? The file will be removed too.")) return;
    try {
      await api(`/videos/${id}`, { method: "DELETE" });
      setMsg("Video deleted");
      reload();
    } catch (e) {
      setErr2(e.message);
    }
  };

  return (
    <main className="wrap">
      <header style={{
        display: "flex", justifyContent: "space-between",
        alignItems: "center", flexWrap: "wrap", gap: 12,
        marginBottom: 20,
      }}>
        <div>
          <h1 style={{ margin: 0 }}>My Videos</h1>
          <p className="muted small" style={{ margin: "4px 0 0" }}>
            Upload product demos to boost engagement. Appear in the feed.
          </p>
        </div>
        <Btn onClick={() => setShowForm((s) => !s)}>
          {showForm ? "Close" : "+ Upload video"}
        </Btn>
      </header>

      <Msg err={err || err2} ok={msg} />

      {showForm && (
        <VideoForm
          onDone={(m) => {
            setMsg(m);
            setShowForm(false);
            reload();
          }}
          onErr={(m) => setErr2(m)}
        />
      )}

      {videos.length === 0 && !showForm && (
        <Card>
          <div style={{ textAlign: "center", padding: "40px 20px" }}>
            <div style={{
              width: 64, height: 64, borderRadius: "50%",
              background: "#f0f1f3", display: "grid", placeItems: "center",
              margin: "0 auto 16px",
            }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none"
                stroke="#98a2b3" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 7l-7 5 7 5V7z" />
                <rect x="1" y="5" width="15" height="14" rx="2" />
              </svg>
            </div>
            <h3 style={{ margin: "0 0 8px" }}>No videos yet</h3>
            <p className="muted" style={{ margin: "0 0 20px" }}>
              Upload your first video — it appears in the feed for customers to discover.
            </p>
            <Btn onClick={() => setShowForm(true)}>Upload your first video</Btn>
          </div>
        </Card>
      )}

      <div className="grid4">
        {videos.map((v) => {
          const isLocal = v.url?.startsWith("/uploads/");
          const thumb = v.thumbnailUrl
            ? (v.thumbnailUrl.startsWith("http") ? v.thumbnailUrl : uploadUrl(v.thumbnailUrl))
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
                  cursor: "pointer",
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
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  />
                ) : (
                  <div style={{
                    width: "100%", height: "100%",
                    display: "grid", placeItems: "center",
                    color: "#fff", opacity: 0.5,
                    fontSize: 12, fontWeight: 600,
                    background: "linear-gradient(135deg, #1a1a2e, #16213e)",
                  }}>
                    Video
                  </div>
                )}
                <span style={{
                  position: "absolute", bottom: 8, left: 8,
                  background: "rgba(0,0,0,0.8)", color: "#fff",
                  padding: "3px 10px", borderRadius: 99,
                  fontSize: 11, fontWeight: 700,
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
                display: "flex", justifyContent: "space-between",
                alignItems: "center", marginTop: 8,
              }}>
                <small className="muted">{v.views || 0} views</small>
                <Btn variant="danger" onClick={() => remove(v.id)}>
                  Delete
                </Btn>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}

/* ============================================================
   FORM
   ============================================================ */

function VideoForm({ onDone, onErr }) {
  const { data } = useLoad(() => api("/products/my-products"), [], 0);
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

  const products = data?.products || [];

  const pickFile = (f) => {
    if (!f) return;
    setFile(f);
    setFilePreview(URL.createObjectURL(f));
    if (!form.title) {
      const name = f.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ");
      setForm((prev) => ({ ...prev, title: name }));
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
                  display: "flex", flexDirection: "column",
                  alignItems: "center", gap: 8,
                  padding: "28px 20px", borderRadius: 14,
                  border: "2px dashed #d4d4d0", background: "#f9f9f7",
                  cursor: "pointer", fontSize: 14, color: "#667085",
                  width: "100%",
                }}
              >
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="1.8">
                  <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
                </svg>
                <b style={{ color: "#101828" }}>Click to choose a video</b>
                <small>MP4, WebM, or MOV · max 100 MB</small>
              </button>
            ) : (
              <div style={{
                display: "flex", gap: 12,
                padding: 12, borderRadius: 12,
                border: "1.5px solid #e6e8ec", background: "#fff",
              }}>
                <video
                  src={filePreview}
                  muted
                  playsInline
                  style={{
                    width: 80, height: 120,
                    objectFit: "cover", borderRadius: 8,
                    background: "#111",
                  }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong style={{ display: "block", fontSize: 14 }}>{file.name}</strong>
                  <small className="muted">{(file.size / 1024 / 1024).toFixed(1)} MB</small>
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

        <Field
          label="Description (optional)"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Tell customers what they'll see"
        />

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
            padding: 12, borderRadius: 10,
            background: "#fff4ee", border: "1px solid #FC5207",
          }}>
            <div style={{
              display: "flex", justifyContent: "space-between",
              marginBottom: 6, fontSize: 13, fontWeight: 600,
            }}>
              <span>Uploading…</span>
              <span>{uploadProgress}%</span>
            </div>
            <div style={{
              height: 6, borderRadius: 99,
              background: "#ffe0d0", overflow: "hidden",
            }}>
              <div style={{
                height: "100%", width: `${uploadProgress}%`,
                background: "#FC5207", transition: "width 0.2s",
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