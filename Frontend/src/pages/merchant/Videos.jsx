import { useState } from "react";
import { api } from "../../api.js";
import { Btn, Card, Field, Msg, useLoad } from "../../ui.jsx";

export default function MerchantVideos() {
  const { data, err, reload } = useLoad(() => api("/videos/my-videos"), [], 0);
  const [showForm, setShowForm] = useState(false);
  const [msg, setMsg] = useState("");
  const [err2, setErr2] = useState("");

  const videos = data?.videos || [];

  const remove = async (id) => {
    if (!confirm("Delete this video?")) return;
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
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>My Videos</h1>
          <p className="muted small">Add product videos to boost engagement.</p>
        </div>
        <Btn onClick={() => setShowForm((s) => !s)}>
          {showForm ? "Close" : "+ Add Video"}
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
          onErr={setErr2}
        />
      )}

      {videos.length === 0 ? (
        <Card><p className="muted">No videos yet. Add your first one!</p></Card>
      ) : (
        <div className="grid4">
          {videos.map((v) => (
            <article key={v.id} className="pcard">
              <div className="pimg" style={{ position: "relative" }}>
                {v.thumbnailUrl ? (
                  <img src={v.thumbnailUrl} alt={v.title} />
                ) : (
                  <span style={{ fontSize: 40 }}>🎥</span>
                )}
                <span
                  style={{
                    position: "absolute",
                    bottom: 8,
                    left: 8,
                    background: "rgba(0,0,0,0.7)",
                    color: "#fff",
                    padding: "3px 8px",
                    borderRadius: 99,
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  ▶ Video
                </span>
              </div>
              <h4>{v.title}</h4>
              {v.product && <small className="muted">For: {v.product.name}</small>}
              <div className="prow">
                <small className="muted">{v.views} views</small>
                <Btn variant="danger" onClick={() => remove(v.id)}>Delete</Btn>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}

/* ---------- Form ---------- */

function VideoForm({ onDone, onErr }) {
  const { data } = useLoad(() => api("/products/my-products"), [], 0);
  const [form, setForm] = useState({
    title: "",
    description: "",
    url: "",
    thumbnailUrl: "",
    productId: "",
  });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    onErr("");
    if (!form.title.trim() || !form.url.trim()) {
      return onErr("Title and URL are required");
    }
    setBusy(true);
    try {
      await api("/videos", {
        method: "POST",
        body: {
          title: form.title.trim(),
          description: form.description.trim() || undefined,
          url: form.url.trim(),
          thumbnailUrl: form.thumbnailUrl.trim() || undefined,
          productId: form.productId || null,
        },
      });
      onDone("Video added!");
    } catch (e2) {
      onErr(e2.message || "Failed to add video");
    } finally {
      setBusy(false);
    }
  };

  const products = data?.products || [];

  return (
    <Card title="Add Video">
      <form onSubmit={submit} className="stack">
        <Field
          label="Title *"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          placeholder="Product demo"
        />
        <Field
          label="Video URL *"
          value={form.url}
          onChange={(e) => setForm({ ...form, url: e.target.value })}
          placeholder="https://youtube.com/watch?v=... or https://cdn.example.com/video.mp4"
        />
        <Field
          label="Thumbnail URL"
          value={form.thumbnailUrl}
          onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })}
          placeholder="https://..."
        />
        <Field
          label="Description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <label className="f">
          <span>Attach to product (optional)</span>
          <select
            value={form.productId}
            onChange={(e) => setForm({ ...form, productId: e.target.value })}
          >
            <option value="">— None —</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <Btn busy={busy} onClick={submit}>Save Video</Btn>
        </div>
      </form>
    </Card>
  );
}