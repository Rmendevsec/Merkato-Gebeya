import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { api, session } from "../../api.js";
import { Btn, Field, Msg } from "../../ui.jsx";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";
const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

export default function MerchantLive() {
  const [myLive, setMyLive] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | setup | starting | live
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [viewerCount, setViewerCount] = useState(0);
  const [chat, setChat] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);

  // Setup form fields
  const [setup, setSetup] = useState({
    title: "",
    description: "",
    thumbnailUrl: "",
  });

  const localVideoRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const socketRef = useRef(null);
  const peerConnectionsRef = useRef(new Map());
  const chatBoxRef = useRef(null);

  /* On mount — check if already live */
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

  /* Chat polling */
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

  /* Viewer count polling */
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
    if (chatBoxRef.current) {
      chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
    }
  }, [chat]);

  const cleanup = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    peerConnectionsRef.current.forEach((pc) => { try { pc.close(); } catch {} });
    peerConnectionsRef.current.clear();
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
  };

  /* Open setup form */
  const openSetup = () => {
    setSetup({ title: "", description: "", thumbnailUrl: "" });
    setErr("");
    setMsg("");
    setStatus("setup");
  };

  /* Submit setup → start camera + live */
  const startLive = async (e) => {
    e?.preventDefault();
    setErr("");

    if (!setup.title.trim() || setup.title.trim().length < 2) {
      return setErr("Title is required");
    }

    setStatus("starting");
    setMsg("Requesting camera access…");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });

      mediaStreamRef.current = stream;

      const { stream: created } = await api("/videos/live/start", {
        method: "POST",
        body: {
          title: setup.title.trim(),
          description: setup.description.trim() || undefined,
          thumbnailUrl: setup.thumbnailUrl.trim() || undefined,
          streamUrl: "webrtc://live",
        },
      });

      setMyLive(created);

      // Attach camera to preview
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.muted = true;
        await localVideoRef.current.play().catch(() => {});
      }

      // Socket for WebRTC signaling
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
            if (e.candidate) {
              socket.emit("webrtc_ice", { targetId: viewerId, streamId, candidate: e.candidate });
            }
          };
          peerConnectionsRef.current.set(viewerId, pc);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit("webrtc_offer", { viewerId, streamId, offer });
        } catch (e) {
          console.error("Failed to create offer:", e);
        }
      });

      socket.on("webrtc_answer", async ({ viewerId, answer }) => {
        const pc = peerConnectionsRef.current.get(viewerId);
        if (pc) {
          try { await pc.setRemoteDescription(answer); } catch (e) { console.error(e); }
        }
      });

      socket.on("webrtc_ice", ({ fromId, candidate }) => {
        const pc = peerConnectionsRef.current.get(fromId);
        if (pc && candidate) pc.addIceCandidate(candidate).catch(() => {});
      });

      setStatus("live");
      setMsg("You are live. Customers will join from the live page.");
    } catch (e) {
      console.error(e);
      cleanup();
      setStatus("setup");
      setErr(e.message || "Could not start streaming. Check camera permissions.");
    }
  };

  const endLive = async () => {
    if (!confirm("End your live stream?")) return;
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
    } catch (e) {
      setErr(e.message || "Failed to end stream");
    }
  };

  /* Merchant reply to chat */
  const sendChat = async (e) => {
    e?.preventDefault();
    if (!chatInput.trim() || chatSending || !myLive) return;
    setChatSending(true);
    try {
      await api(`/videos/live/${myLive.id}/chat`, {
        method: "POST",
        body: { message: chatInput.trim() },
      });
      setChatInput("");
      api(`/videos/live/${myLive.id}/chat`, { skipAuth: true })
        .then((r) => setChat(r.messages || []))
        .catch(() => {});
    } catch (e2) {
      setErr(e2.message || "Failed to send message");
    } finally {
      setChatSending(false);
    }
  };

  const isLive = status === "live";

  return (
    <main className="wrap">
      <style>{liveCss}</style>

      <header className="mrl-head">
        <div>
          <h1 className="mrl-title">Go Live</h1>
          <p className="muted small">Stream live from your camera. Customers watch inside the platform.</p>
        </div>
      </header>

      <Msg ok={msg} err={err} />

      {/* IDLE — Start button */}
      {status === "idle" && !myLive && (
        <div className="mrl-setup">
          <div className="mrl-setup-content">
            <div className="mrl-setup-icon">
              <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#FC5207" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" fill="#FC5207" />
                <path d="M6.343 6.343a8 8 0 000 11.314M17.657 6.343a8 8 0 010 11.314M3.515 3.515a12 12 0 000 16.97M20.485 3.515a12 12 0 010 16.97" />
              </svg>
            </div>
            <h2>Start a live stream</h2>
            <p className="muted">
              Your camera and microphone will be used. Add a title, description, and thumbnail to attract viewers. Customers watch live inside the platform — no external links needed.
            </p>
            <Btn onClick={openSetup}>Configure & Go Live</Btn>
          </div>
        </div>
      )}

      {/* SETUP FORM */}
      {status === "setup" && (
        <div className="mrl-form-wrap">
          <form className="mrl-form" onSubmit={startLive}>
            <h2>Set up your live stream</h2>

            <Field
              label="Title *"
              value={setup.title}
              onChange={(e) => setSetup({ ...setup, title: e.target.value })}
              placeholder="e.g. Flash sale — 30 minutes only"
            />

            <Field
              label="Description"
              value={setup.description}
              onChange={(e) => setSetup({ ...setup, description: e.target.value })}
              placeholder="What are you selling or showing?"
            />

            <Field
              label="Thumbnail URL (optional)"
              value={setup.thumbnailUrl}
              onChange={(e) => setSetup({ ...setup, thumbnailUrl: e.target.value })}
              placeholder="https://..."
            />

            <div className="mrl-form-actions">
              <button type="button" className="b line" onClick={() => setStatus("idle")}>
                Cancel
              </button>
              <button type="submit" className="b">
                Start Live Stream
              </button>
            </div>
          </form>
        </div>
      )}

      {/* STARTING */}
      {status === "starting" && (
        <div className="mrl-setup">
          <div className="mrl-setup-content">
            <div className="spinner" style={{ margin: "0 auto 16px" }} />
            <h3 style={{ margin: 0 }}>Starting your stream…</h3>
            <p className="muted">Allow camera access when prompted.</p>
          </div>
        </div>
      )}

      {/* LIVE */}
      {isLive && (
        <div className="mrl-grid">
          <div className="mrl-main">
            <div className="mrl-player">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="mrl-video"
              />
              <div className="mrl-live-badge">
                <span className="mrl-live-dot" />
                LIVE
              </div>
              {viewerCount > 0 && (
                <div className="mrl-viewers">{viewerCount} watching</div>
              )}
            </div>

            <div className="mrl-controls">
              <div>
                <strong>{myLive?.title || "Live stream"}</strong>
                <div className="muted small">
                  Started {myLive?.startedAt ? new Date(myLive.startedAt).toLocaleTimeString() : "just now"}
                </div>
              </div>
              <button className="b danger" onClick={endLive}>End live</button>
            </div>
          </div>

          <aside className="mrl-chat">
            <div className="mrl-chat-head">
              <h3>Live chat</h3>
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

            <form className="mrl-chat-form" onSubmit={sendChat}>
              <div className="mrl-chat-input">
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Reply to a comment…"
                  maxLength={500}
                />
                <button type="submit" disabled={chatSending || !chatInput.trim()}>
                  {chatSending ? "…" : "Send"}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}
    </main>
  );
}

const liveCss = `
.mrl-head{margin-bottom:20px}
.mrl-title{margin:0;font-size:26px;font-weight:800}

.mrl-setup{max-width:520px;margin:40px auto}
.mrl-setup-content{background:#fff;border:1px solid #e6e8ec;border-radius:20px;padding:40px 32px;text-align:center}
.mrl-setup-icon{margin-bottom:20px;display:flex;justify-content:center}
.mrl-setup-content h2{margin:0 0 12px;font-size:22px;font-weight:800}
.mrl-setup-content p{color:#667085;font-size:14px;line-height:1.6;margin:0 0 24px}

.mrl-form-wrap{max-width:560px;margin:20px auto}
.mrl-form{background:#fff;border:1px solid #e6e8ec;border-radius:20px;padding:28px;display:flex;flex-direction:column;gap:16px}
.mrl-form h2{margin:0;font-size:20px;font-weight:800}
.mrl-form-actions{display:flex;gap:10px;justify-content:flex-end;margin-top:8px}

.mrl-grid{display:grid;grid-template-columns:1fr 340px;gap:20px;align-items:start}
.mrl-main{min-width:0}
.mrl-player{position:relative;aspect-ratio:16/9;background:#000;border-radius:20px;overflow:hidden;box-shadow:0 20px 50px -20px rgba(0,0,0,0.4)}
.mrl-video{width:100%;height:100%;object-fit:cover;display:block}
.mrl-live-badge{position:absolute;top:16px;left:16px;display:inline-flex;align-items:center;gap:8px;background:#ef4444;color:#fff;padding:6px 14px;border-radius:99px;font-size:12px;font-weight:800;letter-spacing:0.5px}
.mrl-live-dot{width:8px;height:8px;border-radius:50%;background:#fff;animation:mrlPulse 1.5s infinite}
@keyframes mrlPulse{0%,100%{opacity:1}50%{opacity:0.4}}
.mrl-viewers{position:absolute;top:16px;right:16px;background:rgba(0,0,0,0.75);color:#fff;padding:6px 14px;border-radius:99px;font-size:12px;font-weight:600;backdrop-filter:blur(6px)}
.mrl-controls{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 0}

.mrl-chat{background:#fff;border:1px solid #e6e8ec;border-radius:20px;display:flex;flex-direction:column;height:calc(100vh - 200px);max-height:640px;min-height:460px;position:sticky;top:90px}
.mrl-chat-head{display:flex;justify-content:space-between;align-items:center;padding:16px 18px;border-bottom:1px solid #e6e8ec}
.mrl-chat-head h3{margin:0;font-size:15px;font-weight:800}
.mrl-chat-body{flex:1;overflow-y:auto;padding:14px 18px;display:flex;flex-direction:column;gap:10px}
.mrl-chat-empty{color:#98a2b3;font-size:13px;text-align:center;margin:40px 0}
.mrl-chat-msg{background:#f5f6f8;border-radius:12px;padding:8px 12px;max-width:90%;align-self:flex-start;animation:mrlMsgIn 0.3s}
@keyframes mrlMsgIn{from{opacity:0;transform:translateY(6px)}}
.mrl-chat-msg-head{display:flex;justify-content:space-between;gap:12px;margin-bottom:3px;font-size:11px;color:#667085}
.mrl-chat-msg-head strong{color:#101828;font-weight:700;font-size:12px}
.mrl-chat-msg p{margin:0;font-size:13px;line-height:1.4;color:#101828;word-break:break-word}
.mrl-chat-form{padding:12px 18px;border-top:1px solid #e6e8ec}
.mrl-chat-input{display:flex;gap:8px}
.mrl-chat-input input{flex:1;min-width:0;height:40px;padding:0 14px;border-radius:99px;border:1.5px solid #e6e8ec;background:#f5f6f8;font:inherit;font-size:13px;outline:none;transition:.15s}
.mrl-chat-input input:focus{border-color:#FC5207;background:#fff;box-shadow:0 0 0 4px rgba(252,82,7,0.1)}
.mrl-chat-input button{padding:0 16px;height:40px;border-radius:99px;background:#FC5207;color:#fff;border:0;font-weight:700;font-size:13px;cursor:pointer;transition:.15s;flex-shrink:0}
.mrl-chat-input button:hover:not(:disabled){background:#e44700}
.mrl-chat-input button:disabled{opacity:0.4;cursor:not-allowed}

@media (max-width:900px){
  .mrl-grid{grid-template-columns:1fr}
  .mrl-chat{position:static;height:420px;max-height:50vh}
}
`;