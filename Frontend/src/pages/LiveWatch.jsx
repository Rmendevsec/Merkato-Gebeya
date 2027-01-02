import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { io } from "socket.io-client";
import { api, money, uploadUrl, session } from "../api.js";
import { useAuth } from "../auth.jsx";
import { useCart } from "../cart.jsx";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";
const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

function classifyUrl(url) {
  if (!url) return { type: "unknown", src: url };
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (yt) return { type: "iframe", src: `https://www.youtube.com/embed/${yt[1]}?autoplay=1&playsinline=1` };
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return { type: "iframe", src: `https://player.vimeo.com/video/${vimeo[1]}?autoplay=1` };
  if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) return { type: "video", src: url };
  return { type: "iframe", src: url };
}

export default function LiveWatch() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const cart = useCart();

  const [stream, setStream] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [chat, setChat] = useState([]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState("");
  const [webrtcStatus, setWebrtcStatus] = useState("connecting");
  const [isWebRTC, setIsWebRTC] = useState(false);
  const [recommended, setRecommended] = useState([]);

  const remoteVideoRef = useRef(null);
  const peerRef = useRef(null);
  const socketRef = useRef(null);
  const chatBoxRef = useRef(null);

  const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 2000); };

  useEffect(() => {
    setLoading(true);
    api(`/videos/live/${id}`, { skipAuth: true })
      .then((s) => setStream(s))
      .catch((e) => setErr(e.message || "Stream not found"))
      .finally(() => setLoading(false));
  }, [id]);

  /* Load recommended live streams */
  useEffect(() => {
    api("/videos/live", { skipAuth: true })
      .then((r) => {
        const others = (r.streams || []).filter((s) => s.id !== id);
        setRecommended(others.slice(0, 6));
      })
      .catch(() => {});
  }, [id]);

  /* WebRTC setup */
  useEffect(() => {
    if (!stream?.id || stream.status !== "LIVE") return;

    const isCamera = stream.streamUrl === "webrtc://live";
    setIsWebRTC(isCamera);

    if (!isCamera) {
      setWebrtcStatus("idle");
      return;
    }

    const token = session.access;
    const socket = io(SOCKET_URL, { auth: { token } });
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("live_watch", { streamId: stream.id });
      api(`/videos/live/${id}/join`, { method: "POST", skipAuth: true }).catch(() => {});
    });

    let broadcasterId = null;

    socket.on("live_joined", ({ broadcasterId: bId }) => { broadcasterId = bId; });

    socket.on("webrtc_offer", async ({ offer, streamId }) => {
      try {
        const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
        peerRef.current = pc;

        pc.ontrack = (e) => {
          if (remoteVideoRef.current && e.streams[0]) {
            remoteVideoRef.current.srcObject = e.streams[0];
            remoteVideoRef.current.play().catch(() => {});
            setWebrtcStatus("connected");
          }
        };
        pc.onicecandidate = (e) => {
          if (e.candidate && broadcasterId) {
            socket.emit("webrtc_ice", { targetId: broadcasterId, streamId, candidate: e.candidate });
          }
        };
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === "failed") setWebrtcStatus("failed");
        };

        await pc.setRemoteDescription(offer);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit("webrtc_answer", { broadcasterId, streamId, answer });
      } catch (e) {
        console.error("WebRTC failed:", e);
        setWebrtcStatus("failed");
      }
    });

    socket.on("webrtc_ice", ({ candidate }) => {
      if (peerRef.current && candidate) peerRef.current.addIceCandidate(candidate).catch(() => {});
    });

    socket.on("live_ended", () => {
      flash("Stream ended");
      setStream((s) => (s ? { ...s, status: "ENDED" } : s));
    });

    socket.on("live_error", ({ message }) => {
      setWebrtcStatus("failed");
      flash(message || "Live not available");
    });

    return () => {
      api(`/videos/live/${id}/leave`, { method: "POST", skipAuth: true }).catch(() => {});
      socket.emit("live_leave", { streamId: stream.id });
      if (peerRef.current) { try { peerRef.current.close(); } catch {} peerRef.current = null; }
      socket.disconnect();
    };
  }, [stream?.id, stream?.status, id]);

  useEffect(() => {
    if (!stream || stream.status !== "LIVE") return;
    const t = setInterval(() => {
      api(`/videos/live/${id}`, { skipAuth: true }).then(setStream).catch(() => {});
    }, 5000);
    return () => clearInterval(t);
  }, [id, stream?.status]);

  useEffect(() => {
    if (!stream?.id) return;
    const load = () => {
      api(`/videos/live/${id}/chat`, { skipAuth: true })
        .then((r) => setChat(r.messages || []))
        .catch(() => {});
    };
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [id, stream?.id]);

  useEffect(() => {
    if (chatBoxRef.current) chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
  }, [chat]);

  const sendMessage = async (e) => {
    e?.preventDefault();
    if (!message.trim() || sending) return;
    if (!user) { flash("Login to chat"); return nav("/auth"); }
    setSending(true);
    try {
      await api(`/videos/live/${id}/chat`, { method: "POST", body: { message: message.trim() } });
      setMessage("");
      api(`/videos/live/${id}/chat`, { skipAuth: true }).then((r) => setChat(r.messages || [])).catch(() => {});
    } catch (e2) {
      flash(e2.message || "Failed to send");
    } finally { setSending(false); }
  };

  const addToCart = (product) => {
    if (!user) { flash("Login to add to cart"); return nav("/auth"); }
    if (user.role !== "CUSTOMER") return flash("Only customers can shop");
    const err = cart.add(product);
    if (err) return flash(err);
    flash(`${product.name} added to cart`);
  };

  if (loading) return <main className="wrap"><div className="page-loader"><div className="spinner" /></div></main>;
  if (err || !stream) {
    return (
      <main className="wrap">
        <p className="msg bad">{err || "Stream not found"}</p>
        <Link to="/live" className="b line">Back to live streams</Link>
      </main>
    );
  }

  const isLive = stream.status === "LIVE";
  const products = stream.merchantProfile?.products || [];
  const storeName = stream.merchantProfile?.storeName || "Merchant";
  const media = classifyUrl(stream.streamUrl);

  return (
    <div className="lv">
      <style>{lvCss}</style>

      <header className="lv-head">
        <Link to="/live" className="lv-back">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="M15 5l-7 7 7 7" />
          </svg>
          All streams
        </Link>

        <div className="lv-title-row">
          <div>
            <h1 className="lv-title">{stream.title}</h1>
            <div className="lv-meta">
              <span>{storeName}</span>
              {isLive ? (
                <span className="lv-badge lv-badge-live"><i /> LIVE</span>
              ) : (
                <span className="lv-badge lv-badge-ended">ENDED</span>
              )}
              <span className="lv-viewers">{stream.viewerCount || 0} watching</span>
            </div>
          </div>
        </div>
      </header>

      <div className="lv-grid">
        {/* MAIN */}
        <div className="lv-main">
          <div className="lv-player">
            {isLive ? (
              isWebRTC ? (
                <>
                  <video ref={remoteVideoRef} className="lv-video" autoPlay playsInline controls />
                  {webrtcStatus === "connecting" && (
                    <div className="lv-overlay">
                      <div className="spinner" />
                      <span>Connecting to stream…</span>
                    </div>
                  )}
                  {webrtcStatus === "failed" && (
                    <div className="lv-overlay">
                      <div style={{ textAlign: "center" }}>
                        <p style={{ margin: "0 0 12px" }}>Could not connect to the live stream.</p>
                        <button className="b line" onClick={() => window.location.reload()}>Retry</button>
                      </div>
                    </div>
                  )}
                </>
              ) : media.type === "video" ? (
                <video src={media.src} className="lv-video" autoPlay controls playsInline />
              ) : (
                <iframe src={media.src} className="lv-video" title={stream.title}
                  frameBorder="0" allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
              )
            ) : (
              <div className="lv-ended">
                <h3>Stream has ended</h3>
                <p>{stream.description || "This live has finished."}</p>
                <Link to="/live" className="b line">Watch other streams</Link>
              </div>
            )}
          </div>

          {stream.description && isLive && (
            <div className="lv-desc"><p>{stream.description}</p></div>
          )}

          {products.length > 0 && (
            <section className="lv-products">
              <h2>Products from {storeName}</h2>
              <div className="lv-products-grid">
                {products.map((p) => {
                  const imgSrc = p.imageUrl?.startsWith("http") ? p.imageUrl : uploadUrl(p.imageUrl || "");
                  return (
                    <article key={p.id} className="lv-product">
                      <Link to={`/product/${p.id}`} className="lv-product-img">
                        {imgSrc ? <img src={imgSrc} alt={p.name} /> : <span>{p.name[0]}</span>}
                      </Link>
                      <div className="lv-product-info">
                        <h4>{p.name}</h4>
                        <div className="lv-product-row">
                          <b>{money(p.price)}</b>
                          <button onClick={() => addToCart(p)} disabled={p.stock <= 0} className="b sm">
                            {p.stock <= 0 ? "Out" : "+ Cart"}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* RECOMMENDED LIVE */}
          {recommended.length > 0 && (
            <section className="lv-recommended">
              <h2>Other live channels</h2>
              <div className="lv-rec-grid">
                {recommended.map((r) => (
                  <Link key={r.id} to={`/live/${r.id}`} className="lv-rec-card">
                    <div className="lv-rec-thumb">
                      {r.thumbnailUrl ? (
                        <img src={r.thumbnailUrl} alt={r.title} />
                      ) : (
                        <div className="lv-rec-ph">
                          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="1.5">
                            <rect x="2" y="4" width="20" height="16" rx="2" />
                            <path d="M10 8l6 4-6 4V8z" fill="#ef4444" stroke="none" />
                          </svg>
                        </div>
                      )}
                      <span className="lv-rec-badge"><i /> LIVE</span>
                    </div>
                    <div className="lv-rec-info">
                      <h4>{r.title}</h4>
                      <small>{r.merchantProfile?.storeName || "Merchant"}</small>
                      <div className="lv-rec-viewers">{r.viewerCount || 0} watching</div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* CHAT */}
        <aside className="lv-chat">
          <div className="lv-chat-head">
            <h3>Live chat</h3>
            <span className="lv-chat-count">{chat.length}</span>
          </div>

          <div className="lv-chat-body" ref={chatBoxRef}>
            {chat.length === 0 ? (
              <p className="lv-chat-empty">No messages yet. Say hi.</p>
            ) : (
              chat.map((m) => {
                const mine = user && m.userId === user.id;
                return (
                  <div key={m.id} className={`lv-chat-msg ${mine ? "mine" : ""}`}>
                    <div className="lv-chat-msg-head">
                      <strong>{m.userName}</strong>
                      <span>
                        {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    <p>{m.message}</p>
                  </div>
                );
              })
            )}
          </div>

          {isLive && (
            <form className="lv-chat-form" onSubmit={sendMessage}>
              {!user && (
                <div className="lv-chat-login-note">
                  <Link to="/auth" className="lv-link">Login</Link> to chat
                </div>
              )}
              <div className="lv-chat-input">
                <input
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={user ? "Type a message…" : "Login to chat"}
                  disabled={!user}
                  maxLength={500}
                />
                <button type="submit" disabled={!user || sending || !message.trim()}>
                  {sending ? "…" : "Send"}
                </button>
              </div>
            </form>
          )}
        </aside>
      </div>

      {toast && <div className="lv-toast">{toast}</div>}
    </div>
  );
}

const lvCss = `
.lv{max-width:1400px;margin:0 auto;padding:24px clamp(16px,3vw,32px) 80px;font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#101828}
.lv *{box-sizing:border-box}

.lv-head{margin-bottom:20px}
.lv-back{display:inline-flex;align-items:center;gap:6px;color:#667085;font-size:13px;font-weight:600;text-decoration:none;margin-bottom:12px;transition:.15s}
.lv-back:hover{color:#FC5207}
.lv-title-row{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
.lv-title{font-size:clamp(22px,2.5vw,30px);font-weight:800;letter-spacing:-0.02em;margin:0 0 8px;line-height:1.2}
.lv-meta{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:13px;color:#667085;font-weight:500}
.lv-badge{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:99px;font-size:11px;font-weight:800;letter-spacing:0.5px}
.lv-badge-live{background:#ef4444;color:#fff}
.lv-badge-live i{width:6px;height:6px;border-radius:50%;background:#fff;animation:lvPulse 1.5s infinite}
.lv-badge-ended{background:#eef2f6;color:#667085}
@keyframes lvPulse{0%,100%{opacity:1}50%{opacity:0.4}}
.lv-viewers{color:#101828;font-weight:600}

.lv-grid{display:grid;grid-template-columns:1fr 360px;gap:24px;align-items:start}
.lv-main{min-width:0}

.lv-player{position:relative;aspect-ratio:16/9;background:#000;border-radius:20px;overflow:hidden;box-shadow:0 20px 50px -20px rgba(0,0,0,0.35)}
.lv-video{width:100%;height:100%;object-fit:cover;display:block}
.lv-overlay{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(0,0,0,0.75);color:#fff;font-size:14px;font-weight:600}
.lv-ended{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#fff;text-align:center;padding:32px;background:#111}
.lv-ended h3{margin:0;font-size:22px}
.lv-ended p{color:#98a2b3;margin:0;max-width:400px}

.lv-desc{padding:16px 4px 0;color:#667085;font-size:14px;line-height:1.6}

.lv-products,.lv-recommended{margin-top:40px;padding-top:24px;border-top:1px solid #e6e8ec}
.lv-products h2,.lv-recommended h2{font-size:18px;font-weight:800;margin:0 0 16px;color:#101828}

.lv-products-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:14px}
.lv-product{background:#fff;border:1px solid #e6e8ec;border-radius:16px;overflow:hidden;transition:.2s}
.lv-product:hover{border-color:rgba(252,82,7,.5);transform:translateY(-2px);box-shadow:0 12px 24px -12px rgba(16,24,40,0.15)}
.lv-product-img{display:block;aspect-ratio:1;background:linear-gradient(135deg,#ffe6d9,#ffd0b8);display:grid;place-items:center;font-size:32px;font-weight:800;color:#FC5207;overflow:hidden}
.lv-product-img img{width:100%;height:100%;object-fit:cover}
.lv-product-info{padding:12px}
.lv-product-info h4{font-size:13px;font-weight:700;margin:0 0 8px;line-height:1.3;min-height:2.6em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.lv-product-row{display:flex;justify-content:space-between;align-items:center;gap:8px}
.lv-product-row b{color:#FC5207;font-size:14px;font-weight:800}

.lv-rec-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}
.lv-rec-card{display:block;background:#fff;border:1px solid #e6e8ec;border-radius:16px;overflow:hidden;text-decoration:none;color:inherit;transition:.2s}
.lv-rec-card:hover{border-color:rgba(239,68,68,.5);transform:translateY(-2px);box-shadow:0 16px 32px -16px rgba(239,68,68,0.25)}
.lv-rec-thumb{position:relative;aspect-ratio:16/9;background:#111;overflow:hidden}
.lv-rec-thumb img{width:100%;height:100%;object-fit:cover}
.lv-rec-ph{width:100%;height:100%;display:grid;place-items:center;background:linear-gradient(135deg,#1a1a2e,#16213e)}
.lv-rec-badge{position:absolute;top:8px;left:8px;display:inline-flex;align-items:center;gap:5px;background:#ef4444;color:#fff;padding:2px 8px;border-radius:99px;font-size:10px;font-weight:800}
.lv-rec-badge i{width:5px;height:5px;border-radius:50%;background:#fff;animation:lvPulse 1.5s infinite}
.lv-rec-info{padding:10px 12px 12px}
.lv-rec-info h4{margin:0 0 4px;font-size:14px;font-weight:700;color:#101828;line-height:1.3;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.lv-rec-info small{display:block;font-size:12px;color:#667085;margin-bottom:6px}
.lv-rec-viewers{font-size:11px;color:#101828;font-weight:600}

.lv-chat{background:#fff;border:1px solid #e6e8ec;border-radius:20px;display:flex;flex-direction:column;height:calc(100vh - 200px);max-height:720px;min-height:480px;position:sticky;top:90px}
.lv-chat-head{display:flex;justify-content:space-between;align-items:center;padding:16px 18px;border-bottom:1px solid #e6e8ec}
.lv-chat-head h3{margin:0;font-size:15px;font-weight:800}
.lv-chat-count{background:#f0f1f3;color:#667085;padding:2px 10px;border-radius:99px;font-size:12px;font-weight:700}
.lv-chat-body{flex:1;overflow-y:auto;padding:14px 18px;display:flex;flex-direction:column;gap:10px}
.lv-chat-empty{color:#98a2b3;font-size:13px;text-align:center;margin:40px 0}
.lv-chat-msg{background:#f5f6f8;border-radius:12px;padding:8px 12px;max-width:88%;align-self:flex-start;animation:lvMsgIn 0.3s}
.lv-chat-msg.mine{background:#fff4ee;align-self:flex-end}
@keyframes lvMsgIn{from{opacity:0;transform:translateY(6px)}}
.lv-chat-msg-head{display:flex;justify-content:space-between;gap:12px;margin-bottom:3px;font-size:11px;color:#667085}
.lv-chat-msg-head strong{color:#101828;font-weight:700;font-size:12px}
.lv-chat-msg p{margin:0;font-size:13px;line-height:1.4;color:#101828;word-break:break-word}
.lv-chat-form{padding:12px 18px;border-top:1px solid #e6e8ec}
.lv-chat-login-note{font-size:12px;color:#667085;text-align:center;margin-bottom:8px}
.lv-link{color:#FC5207;font-weight:600;text-decoration:none}
.lv-link:hover{text-decoration:underline}
.lv-chat-input{display:flex;gap:8px}
.lv-chat-input input{flex:1;min-width:0;height:40px;padding:0 14px;border-radius:99px;border:1.5px solid #e6e8ec;background:#f5f6f8;font:inherit;font-size:13px;outline:none;transition:.15s}
.lv-chat-input input:focus{border-color:#FC5207;background:#fff;box-shadow:0 0 0 4px rgba(252,82,7,0.1)}
.lv-chat-input input:disabled{opacity:0.6;cursor:not-allowed}
.lv-chat-input button{padding:0 16px;height:40px;border-radius:99px;background:#FC5207;color:#fff;border:0;font-weight:700;font-size:13px;cursor:pointer;transition:.15s;flex-shrink:0}
.lv-chat-input button:hover:not(:disabled){background:#e44700}
.lv-chat-input button:disabled{opacity:0.4;cursor:not-allowed}

.lv-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#101828;color:#fff;padding:12px 24px;border-radius:99px;font-weight:600;font-size:14px;z-index:200;box-shadow:0 10px 30px rgba(0,0,0,0.3)}

@media (max-width:1000px){
  .lv-grid{grid-template-columns:1fr}
  .lv-chat{position:static;height:460px;max-height:60vh}
}
@media (max-width:520px){
  .lv-products-grid{grid-template-columns:repeat(2,1fr)}
  .lv-rec-grid{grid-template-columns:1fr}
}
`;
