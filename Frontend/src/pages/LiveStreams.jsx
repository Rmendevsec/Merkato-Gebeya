import { Link } from "react-router-dom";
import { api, uploadUrl } from "../api.js";
import { Card, useLoad } from "../ui.jsx";

export default function LiveStreams() {
  const { data, err } = useLoad(() => api("/videos/live", { skipAuth: true }), [], 8000);
  const streams = data?.streams || [];

  return (
    <main className="wrap">
      <header style={{ marginBottom: 24 }}>
        <h1 style={{ display: "flex", alignItems: "center", gap: 12, margin: 0 }}>
          <span className="live-dot" />
          Live Now
        </h1>
        <p className="muted" style={{ marginTop: 4 }}>
          Watch merchants sell live. Ask questions, see products, buy instantly.
        </p>
      </header>

      {err && <p className="msg bad">{err}</p>}
      {!data && <div className="page-loader"><div className="spinner" /></div>}

      {data && streams.length === 0 && (
        <Card>
          <p className="muted">
            No live streams happening right now. Check back soon.
          </p>
        </Card>
      )}

      <div className="live-grid-public">
        {streams.map((s) => (
          <LiveCard key={s.id} stream={s} />
        ))}
      </div>
    </main>
  );
}

function LiveCard({ stream }) {
  const thumb = stream.thumbnailUrl?.startsWith("http")
    ? stream.thumbnailUrl
    : uploadUrl(stream.thumbnailUrl || "");

  return (
    <Link to={`/live/${stream.id}`} className="live-card-public">
      <div className="live-card-thumb">
        {thumb ? (
          <img src={thumb} alt={stream.title} />
        ) : (
          <div className="live-card-ph">LIVE</div>
        )}
        <span className="live-card-badge">
          <i /> LIVE
        </span>
        <span className="live-card-viewers">
          {stream.viewerCount || 0} watching
        </span>
      </div>
      <div className="live-card-info">
        <h3>{stream.title}</h3>
        <p>{stream.merchantProfile?.storeName || "Merchant"}</p>
      </div>
    </Link>
  );
}