import { useMemo, useState } from "react";
import { api } from "../../api.js";
import { Badge, Btn, Card, Field, Msg, useLoad } from "../../ui.jsx";

export default function MerchantLive() {
  const { data, err, reload } = useLoad(() => api("/videos/live"), [], 5000);
  const [showForm, setShowForm] = useState(false);
  const [msg, setMsg] = useState("");
  const [err2, setErr2] = useState("");

  const streams = data?.streams || [];

  // Find my live stream — we don't have userId in profile, so match by "own" flag
  // Backend could add an isMine field; for now show any that we started
  const myLive = useMemo(() => streams[0] || null, [streams]);

  const end = async (id) => {
    if (!confirm("End your live stream?")) return;
    try {
      await api(`/videos/live/${id}/end`, { method: "PATCH" });
      setMsg("Live ended");
      reload();
    } catch (e) {
      setErr2(e.message);
    }
  };

  return (
    <main className="wrap">
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>Go Live</h1>
          <p className="muted small">Stream live to customers.</p>
        </div>
        {!myLive && (
          <Btn onClick={() => setShowForm((s) => !s)}>
            {showForm ? "Close" : "🔴 Start Live"}
          </Btn>
        )}
      </header>

      <Msg err={err || err2} ok={msg} />

      {myLive && (
        <Card title={myLive.title} right={<Badge s="pending" />}>
          <p className="muted small">
            Started {new Date(myLive.startedAt).toLocaleTimeString()} · {myLive.viewerCount || 0} viewers
          </p>
          <div style={{ aspectRatio: "16/9", background: "#000", borderRadius: 12, overflow: "hidden" }}>
            <iframe
              title="Live stream"
              src={myLive.streamUrl}
              width="100%"
              height="100%"
              frameBorder="0"
              allow="autoplay; fullscreen"
              allowFullScreen
            />
          </div>
          <Btn variant="danger" onClick={() => end(myLive.id)}>⏹ End Live</Btn>
        </Card>
      )}

      {showForm && !myLive && (
        <LiveForm
          onDone={(m) => {
            setMsg(m);
            setShowForm(false);
            reload();
          }}
          onErr={setErr2}
        />
      )}

      {!myLive && !showForm && (
        <Card>
          <p className="muted">You are not live. Start a stream to reach your customers.</p>
        </Card>
      )}
    </main>
  );
}

function LiveForm({ onDone, onErr }) {
  const [form, setForm] = useState({ title: "", description: "", streamUrl: "", thumbnailUrl: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    onErr("");
    if (!form.title.trim() || !form.streamUrl.trim()) {
      return onErr("Title and stream URL required");
    }
    setBusy(true);
    try {
      await api("/videos/live/start", {
        method: "POST",
        body: {
          title: form.title.trim(),
          description: form.description.trim() || undefined,
          streamUrl: form.streamUrl.trim(),
          thumbnailUrl: form.thumbnailUrl.trim() || undefined,
        },
      });
      onDone("You are live!");
    } catch (e2) {
      onErr(e2.message || "Failed to start live");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Start Live Stream">
      <form onSubmit={submit} className="stack">
        <Field label="Stream title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Flash sale — 30 min only!" />
        <Field label="Stream URL *" value={form.streamUrl} onChange={(e) => setForm({ ...form, streamUrl: e.target.value })} placeholder="https://stream.mux.com/... or YouTube live embed URL" />
        <Field label="Thumbnail URL" value={form.thumbnailUrl} onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })} />
        <Field label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <Btn busy={busy} onClick={submit}>Go Live 🔴</Btn>
        </div>
      </form>
    </Card>
  );
}