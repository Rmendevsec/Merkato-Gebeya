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
  const [webrtcStatus, setWebrtcStatus] = useState("connecting"); // connecting | connected | failed | idle
  const [isWebRTC, setIsWebRTC] = useState(false);

  const remoteVideoRef = useRef(null);
  const peerRef = useRef(null);
  const socketRef = useRef(null);
  const chatBoxRef = useRef(null);

  const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 2000); };

  /* ---------- Load stream ---------- */
  useEffect(() => {
    setLoading(true);
    api(`/videos/live/${id}`, { skipAuth: true })
      .then((s) => { setStream(s); })
      .catch((e) => setErr(e.message || "Stream not found"))
      .finally(() => setLoading(false));
  }, [id]);

  /* ---------- WebRTC join ---------- */
  useEffect(() => {
    if (!stream?.id) return;
    if (stream.status !== "LIVE") return;

    // Detect if this is a WebRTC stream
    const isCamera = stream.streamUrl === "webrtc://live";
    setIsWebRTC(isCamera);

    if (!isCamera) {
      setWebrtcStatus("idle");
      return; // external URL — no WebRTC needed
    }

    // Connect socket for WebRTC signaling
    const token = session.access;
    const socket = io(SOCKET_URL, { auth: { token } });
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("live_watch", { streamId: stream.id });
      // Increment viewer count
      api(`/videos/live/${id}/join`, { method: "POST", skipAuth: true }).catch(() => {});
    });

    let broadcasterId = null;

    socket.on("live_joined", ({ broadcasterId: bId }) => {
      broadcasterId = bId;
    });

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
            socket.emit("webrtc_ice", {
              targetId: broadcasterId,
              streamId,
              candidate: e.candidate,
            });
          }
        };

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === "failed") setWebrtcStatus("failed");
        };

        await pc.setRemoteDescription(offer);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit("webrtc_answer", {
          broadcasterId,
          streamId,
          answer,
        });
      } catch (e) {
        console.error("WebRTC offer handling failed:", e);
        setWebrtcStatus("failed");
      }
    });

    socket.on("webrtc_ice", ({ candidate }) => {
      if (peerRef.current && candidate) {
        peerRef.current.addIceCandidate(candidate).catch(() => {});
      }
    });

    socket.on("live_ended", () => {
      flash("Stream ended");
      setStream((s) => s ? { ...s, status: "ENDED" } : s);
    });

    socket.on("live_error", ({ message }) => {
      setWebrtcStatus("failed");
      flash(message || "Live not available");
    });

    return () => {
      // Cleanup — leave viewer count + close socket
      api(`/videos/live/${id}/leave`, { method: "POST", skipAuth: true }).catch(() => {});
      socket.emit("live_leave", { streamId: stream.id });
      if (peerRef.current) {
        try { peerRef.current.close(); } catch {}
        peerRef.current = null;
      }
      socket.disconnect();
    };
  }, [stream?.id, stream?.status, id]);

  /* ---------- Poll stream status ---------- */
  useEffect(() => {
    if (!stream || stream.status !== "LIVE") return;
    const t = setInterval(() => {
      api(`/videos/live/${id}`, { skipAuth: true })
        .then((s) => setStream(s))
        .catch(() => {});
    }, 5000);
    return () => clearInterval(t);
  }, [id, stream?.status]);

  /* ---------- Chat polling ---------- */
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
    } finally {
      setSending(false);
    }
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
    <div className="live-watch">
      <header className="live-watch-head">
        <Link to="/live" className="live-back">← All streams</Link>
        <div className="live-watch-title">
          <h1>{stream.title}</h1>
          <div className="live-watch-meta">
            <span>{storeName}</span>
            <span className="live-meta-sep">·</span>
            {isLive ? (
              <span className="live-status live">
                <i /> LIVE
              </span>
            ) : (
              <span className="live-status ended">ENDED</span>
            )}
            <span className="live-meta-sep">·</span>
            <span className="live-viewers">{stream.viewerCount || 0} watching</span>
          </div>
        </div>
      </header>

      <div className="live-watch-grid">
        <div className="live-main">
          <div className="live-player">
            {isLive ? (
              isWebRTC ? (
                <>
                  <video
                    ref={remoteVideoRef}
                    className="live-video"
                    autoPlay
                    playsInline
                    controls
                  />
                  {webrtcStatus === "connecting" && (
                    <div style={{
                      position: "absolute", inset: 0,
                      display: "grid", placeItems: "center",
                      background: "rgba(0,0,0,0.7)", color: "#fff",
                      fontSize: 14, fontWeight: 600,
                    }}>
                      <div style={{ textAlign: "center" }}>
                        <div className="spinner" style={{ margin: "0 auto 12px" }} />
                        Connecting to stream…
                      </div>
                    </div>
                  )}
                  {webrtcStatus === "failed" && (
                    <div style={{
                      position: "absolute", inset: 0,
                      display: "grid", placeItems: "center",
                      background: "rgba(0,0,0,0.75)", color: "#fff",
                      fontSize: 14, fontWeight: 600, textAlign: "center", padding: 20,
                    }}>
                      <div>
                        <p style={{ margin: "0 0 12px" }}>Could not connect to the live stream.</p>
                        <button className="b line" onClick={() => window.location.reload()}>
                          Retry
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : media.type === "video" ? (
                <video src={media.src} className="live-video" autoPlay controls playsInline />
              ) : (
                <iframe src={media.src} className="live-video" title={stream.title}
                  frameBorder="0" allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
              )
            ) : (
              <div className="live-ended">
                <div className="live-ended-icon">■</div>
                <h3>Stream has ended</h3>
                <p>{stream.description || "This live has finished."}</p>
                <Link to="/shop" className="b line">Browse shop</Link>
              </div>
            )}
          </div>

          {stream.description && isLive && (
            <div className="live-desc"><p>{stream.description}</p></div>
          )}

          {products.length > 0 && (
            <section className="live-products">
              <h2>Products from {storeName}</h2>
              <div className="live-products-grid">
                {products.map((p) => {
                  const imgSrc = p.imageUrl?.startsWith("http")
                    ? p.imageUrl
                    : uploadUrl(p.imageUrl || "");
                  return (
                    <article key={p.id} className="live-product">
                      <div className="live-product-img">
                        {imgSrc ? <img src={imgSrc} alt={p.name} /> : <span>{p.name[0]}</span>}
                      </div>
                      <h4>{p.name}</h4>
                      <div className="live-product-row">
                        <b>{money(p.price)}</b>
                        <button onClick={() => addToCart(p)} disabled={p.stock <= 0} className="b sm">
                          {p.stock <= 0 ? "Out" : "+ Cart"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        <aside className="live-chat">
          <div className="live-chat-head">
            <h3>Live chat</h3>
            <span className="live-chat-count">{chat.length}</span>
          </div>

          <div className="live-chat-body" ref={chatBoxRef}>
            {chat.length === 0 ? (
              <p className="live-chat-empty">No messages yet. Say hi.</p>
            ) : (
              chat.map((m) => {
                const mine = user && m.userId === user.id;
                return (
                  <div key={m.id} className={`chat-msg ${mine ? "mine" : ""}`}>
                    <div className="chat-msg-head">
                      <strong>{m.userName}</strong>
                      <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                    <p>{m.message}</p>
                  </div>
                );
              })
            )}
          </div>

          {isLive && (
            <form className="live-chat-form" onSubmit={sendMessage}>
              {!user && (
                <div className="chat-login-note">
                  <Link to="/auth" className="link">Login</Link> to join the conversation
                </div>
              )}
              <div className="live-chat-input">
                <input
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={user ? "Type a message…" : "Login to chat"}
                  disabled={!user}
                  maxLength={500}
                />
                <button type="submit" disabled={!user || sending || !message.trim()}>
                  {sending ? "…" : "→"}
                </button>
              </div>
            </form>
          )}
        </aside>
      </div>

      {toast && <div className="feed-toast">{toast}</div>}
    </div>
  );
}