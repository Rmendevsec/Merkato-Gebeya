import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { api, session } from "../../api.js";
import { Btn, Card, Field, Msg } from "../../ui.jsx";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";
const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

export default function MerchantLive() {
  const [myLive, setMyLive] = useState(null);
  const [status, setStatus] = useState("idle");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [viewerCount, setViewerCount] = useState(0);
  const [chat, setChat] = useState([]);
  const [showUrlForm, setShowUrlForm] = useState(false);

  const localVideoRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const socketRef = useRef(null);
  const peerConnectionsRef = useRef(new Map());
  const chatBoxRef = useRef(null);

  useEffect(() => {
    api("/videos/live")
      .then((r) => {
        const streams = r.streams || [];
        if (streams.length > 0) {
          setMyLive(streams[0]);
          setStatus("live");
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => { return () => cleanup(); }, []);

  /* ---------- Chat polling ---------- */
  useEffect(() => {
    if (!myLive?.id) return;
    const load = () => {
      api(`/videos/live/${myLive.id}/chat`, { skipAuth: true })
        .then((r) => setChat(r.messages || []))
        .catch(() => {});
    };
    load();
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [myLive?.id]);

  /* ---------- Viewer count polling ---------- */
  useEffect(() => {
    if (!myLive?.id || status !== "live") return;
    const t = setInterval(() => {
      api(`/videos/live/${myLive.id}`, { skipAuth: true })
        .then((s) => setViewerCount(s.viewerCount || 0))
        .catch(() => {});
    }, 4000);
    return () => clearInterval(t);
  }, [myLive?.id, status]);

  useEffect(() => {
    if (chatBoxRef.current) chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
  }, [chat]);

  const cleanup = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    peerConnectionsRef.current.forEach((pc) => {
      try { pc.close(); } catch {}
    });
    peerConnectionsRef.current.clear();
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
  };

  const goLive = async () => {
    setErr(""); setMsg(""); setStatus("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
      mediaStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.muted = true;
        await localVideoRef.current.play().catch(() => {});
      }

      const { stream: created } = await api("/videos/live/start", {
        method: "POST",
        body: { title: "Live from camera", description: "Streaming live", streamUrl: "webrtc://live" },
      });
      setMyLive(created);

      const token = session.access;
      const socket = io(SOCKET_URL, { auth: { token } });
      socketRef.current = socket;

      socket.on("connect", () => socket.emit("live_start", { streamId: created.id }));

      socket.on("viewer_request", async ({ viewerId, streamId }) => {
        if (streamId !== created.id) return;
        try {
          const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
          stream.getTracks().forEach((track) => pc.addTrack(track, stream));
          pc.onicecandidate = (e) => {
            if (e.candidate) socket.emit("webrtc_ice", { targetId: viewerId, streamId, candidate: e.candidate });
          };
          peerConnectionsRef.current.set(viewerId, pc);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit("webrtc_offer", { viewerId, streamId, offer });
        } catch (e) { console.error(e); }
      });

      socket.on("webrtc_answer", async ({ viewerId, answer }) => {
        const pc = peerConnectionsRef.current.get(viewerId);
        if (pc) try { await pc.setRemoteDescription(answer); } catch (e) { console.error(e); }
      });

      socket.on("webrtc_ice", ({ fromId, candidate }) => {
        const pc = peerConnectionsRef.current.get(fromId);
        if (pc && candidate) pc.addIceCandidate(candidate).catch(() => {});
      });

      setStatus("live");
      setMsg("You are live! Customers watching will appear here.");
    } catch (e) {
      console.error(e);
      cleanup();
      setStatus("idle");
      setErr(e.message || "Could not start streaming. Check camera permissions.");
    }
  };

  const endLive = async () => {
    if (!confirm("End your live stream?")) return;
    setStatus("ending");
    try {
      if (myLive) {
        await api(`/videos/live/${myLive.id}/end`, { method: "PATCH" }).catch(() => {});
        if (socketRef.current) socketRef.current.emit("live_end", { streamId: myLive.id });
      }
      cleanup();
      setMyLive(null);
      setViewerCount(0);
      setChat([]);
      setStatus("idle");
      setMsg("Stream ended");
    } catch (e) { setErr(e.message || "Failed to end stream"); }
  };

  const startUrlLive = async (form) => {
    setErr("");
    try {
      const { stream } = await api("/videos/live/start", { method: "POST", body: form });
      setMyLive(stream);
      setStatus("live");
      setMsg("You are live with external stream");
      setShowUrlForm(false);
    } catch (e) { setErr(e.message || "Failed to start"); }
  };

  const isLive = status === "live";

  return (
    <main className="wrap">
      <style>{liveCss}</style>

      <header className="mrl-head">
        <div>
          <h1 className="mrl-title">Go Live</h1>
          <p className="muted small">Stream live from your camera — customers watch inside the platform</p>
        </div>
      </header>

      <Msg ok={msg} err={err} />

      {!isLive && status !== "starting" ? (
        <Card>
          <h3 style={{ marginTop: 0 }}>Start streaming</h3>
          <p className="muted">
            Your camera and microphone will be used. Customers watch live inside the platform — no external links needed.
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 16 }}>
            <Btn onClick={goLive}>Start camera live</Btn>
            <Btn variant="line" onClick={() => setShowUrlForm((s) => !s)}>
              {showUrlForm ? "Cancel" : "Use external URL instead"}
            </Btn>
          </div>
          {showUrlForm && <UrlLiveForm onSubmit={startUrlLive} onErr={setErr} />}
        </Card>
      ) : (
        <div className="mrl-grid">
          {/* LEFT — Camera + Controls */}
          <div className="mrl-main">
            <div className="mrl-player">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="mrl-video"
              />
              {isLive && (
                <div className="mrl-live-badge">
                  <span className="mrl-live-dot" />
                  LIVE
                </div>
              )}
              {viewerCount > 0 && (
                <div className="mrl-viewers">{viewerCount} watching</div>
              )}
              {status === "starting" && (
                <div className="mrl-connecting">
                  <div className="spinner" />
                  <span>Starting camera…</span>
                </div>
              )}
            </div>

            {isLive && (
              <div className="mrl-controls">
                <div>
                  <strong>{myLive?.title || "Live stream"}</strong>
                  <div className="muted small">
                    Started {myLive?.startedAt ? new Date(myLive.startedAt).toLocaleTimeString() : "just now"}
                  </div>
                </div>
                <Btn variant="danger" onClick={endLive}>End live</Btn>
              </div>
            )}
          </div>

          {/* RIGHT — Live chat */}
          {isLive && (
            <aside className="mrl-chat">
              <div className="mrl-chat-head">
                <h3>Live chat</h3>
                <span className="mrl-chat-count">{chat.length}</span>
              </div>
              <div className="mrl-chat-body" ref={chatBoxRef}>
                {chat.length === 0 ? (
                  <p className="mrl-chat-empty">
                    No messages yet. Customers will appear here when they comment.
                  </p>
                ) : (
                  chat.map((m) => (
                    <div key={m.id} className="mrl-chat-msg">
                      <div className="mrl-chat-msg-head">
                        <strong>{m.userName}</strong>
                        <span>
                          {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                      <p>{m.message}</p>
                    </div>
                  ))
                )}
              </div>
              <div className="mrl-chat-foot">
                Viewers can comment on their watch page
              </div>
            </aside>
          )}
        </div>
      )}
    </main>
  );
}

function UrlLiveForm({ onSubmit, onErr }) {
  const [form, setForm] = useState({ title: "", description: "", streamUrl: "", thumbnailUrl: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.streamUrl.trim()) return onErr("Title and stream URL required");
    setBusy(true);
    onErr("");
    try {
      await onSubmit({
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        streamUrl: form.streamUrl.trim(),
        thumbnailUrl: form.thumbnailUrl.trim() || undefined,
      });
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="stack" style={{ marginTop: 16 }}>
      <Field label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Flash sale" />
      <Field label="Stream URL" value={form.streamUrl} onChange={(e) => setForm({ ...form, streamUrl: e.target.value })} placeholder="https://..." />
      <Field label="Thumbnail URL" value={form.thumbnailUrl} onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })} />
      <Field label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <Btn busy={busy} onClick={submit}>Go live</Btn>
      </div>
    </form>
  );
}

const liveCss = `
.mrl-head{margin-bottom:20px}
.mrl-title{margin:0;font-size:26px;font-weight:800}
.mrl-grid{display:grid;grid-template-columns:1fr 340px;gap:20px;align-items:start}
.mrl-main{min-width:0}
.mrl-player{position:relative;aspect-ratio:16/9;background:#000;border-radius:20px;overflow:hidden;box-shadow:0 20px 50px -20px rgba(0,0,0,0.4)}
.mrl-video{width:100%;height:100%;object-fit:cover;display:block}
.mrl-live-badge{position:absolute;top:16px;left:16px;display:inline-flex;align-items:center;gap:8px;background:#ef4444;color:#fff;padding:6px 14px;border-radius:99px;font-size:12px;font-weight:800;letter-spacing:0.5px}
.mrl-live-dot{width:8px;height:8px;border-radius:50%;background:#fff;animation:mrlPulse 1.5s infinite}
@keyframes mrlPulse{0%,100%{opacity:1}50%{opacity:0.4}}
.mrl-viewers{position:absolute;top:16px;right:16px;background:rgba(0,0,0,0.75);color:#fff;padding:6px 14px;border-radius:99px;font-size:12px;font-weight:600;backdrop-filter:blur(6px)}
.mrl-connecting{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(0,0,0,0.7);color:#fff;font-size:14px;font-weight:600}
.mrl-controls{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 0}
.mrl-chat{background:#fff;border:1px solid #e6e8ec;border-radius:20px;display:flex;flex-direction:column;height:calc(100vh - 200px);max-height:620px;min-height:420px;position:sticky;top:90px}
.mrl-chat-head{display:flex;justify-content:space-between;align-items:center;padding:16px 18px;border-bottom:1px solid #e6e8ec}
.mrl-chat-head h3{margin:0;font-size:15px;font-weight:800}
.mrl-chat-count{background:#f0f1f3;color:#667085;padding:2px 10px;border-radius:99px;font-size:12px;font-weight:700}
.mrl-chat-body{flex:1;overflow-y:auto;padding:14px 18px;display:flex;flex-direction:column;gap:10px}
.mrl-chat-empty{color:#98a2b3;font-size:13px;text-align:center;margin:40px 0}
.mrl-chat-msg{background:#f5f6f8;border-radius:12px;padding:8px 12px;max-width:90%;align-self:flex-start;animation:mrlMsgIn 0.3s}
@keyframes mrlMsgIn{from{opacity:0;transform:translateY(6px)}}
.mrl-chat-msg-head{display:flex;justify-content:space-between;gap:12px;margin-bottom:3px;font-size:11px;color:#667085}
.mrl-chat-msg-head strong{color:#101828;font-weight:700;font-size:12px}
.mrl-chat-msg p{margin:0;font-size:13px;line-height:1.4;color:#101828;word-break:break-word}
.mrl-chat-foot{padding:12px 18px;border-top:1px solid #e6e8ec;font-size:12px;color:#98a2b3;text-align:center}
@media (max-width:900px){
  .mrl-grid{grid-template-columns:1fr}
  .mrl-chat{position:static;height:400px;max-height:50vh}
}
`;
