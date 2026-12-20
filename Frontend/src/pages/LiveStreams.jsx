import { api } from "../api.js";
import { Badge, Card, useLoad } from "../ui.jsx";

export default function LiveStreams() {
  const { data, err } = useLoad(() => api("/videos/live", { skipAuth: true }), [], 8000);
  const streams = data?.streams || [];

  return (
    <main className="wrap">
      <h1>🔴 Live Now</h1>
      {err && <p className="msg bad">{err}</p>}
      {!data && <div className="page-loader"><div className="spinner" /></div>}
      {data && streams.length === 0 && (
        <Card><p className="muted">No streams live right now. Check back soon!</p></Card>
      )}
      <div className="grid4">
        {streams.map((s) => (
          <article key={s.id} className="pcard">
            <div className="pimg" style={{ position: "relative" }}>
              {s.thumbnailUrl
                ? <img src={s.thumbnailUrl} alt={s.title} />
                : <span style={{ fontSize: 40 }}>📺</span>}
              <span
                style={{
                  position: "absolute",
                  top: 8,
                  left: 8,
                  background: "#ef4444",
                  color: "#fff",
                  padding: "4px 10px",
                  borderRadius: 99,
                  fontSize: 11,
                  fontWeight: 700,
                  animation: "pulse 1.5s infinite",
                }}
              >
                ● LIVE
              </span>
            </div>
            <h4>{s.title}</h4>
            <small className="muted">{s.merchantProfile?.storeName}</small>
            <div className="prow">
              <small className="muted">👁 {s.viewerCount || 0}</small>
              <a
                className="b"
                href={s.streamUrl}
                target="_blank"
                rel="noreferrer"
              >
                Watch
              </a>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}