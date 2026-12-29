import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, money, uploadUrl } from "../api.js";
import { useAuth } from "../auth.jsx";
import { useCart } from "../cart.jsx";

/* ---------- URL classifier (shared logic) ---------- */

function classifyUrl(url) {
  if (!url) return { type: "unknown", src: url };

  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (yt) {
    return {
      type: "iframe",
      src: `https://www.youtube.com/embed/${yt[1]}?autoplay=1&playsinline=1`,
    };
  }

  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) {
    return { type: "iframe", src: `https://player.vimeo.com/video/${vimeo[1]}?autoplay=1` };
  }

  if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) {
    return { type: "video", src: url };
  }

  return { type: "iframe", src: url };
}

/* ============================================================
   LIVE WATCH PAGE
   ============================================================ */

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

  const chatBoxRef = useRef(null);
  const joinedRef = useRef(false);

  const flash = (m) => {
    setToast(m);
    setTimeout(() => setToast(""), 2000);
  };

  /* ---------- Load stream ---------- */
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api(`/videos/live/${id}`, { skipAuth: true })
      .then((s) => { if (!cancelled) setStream(s); })
      .catch((e) => { if (!cancelled) setErr(e.message || "Stream not found"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  /* ---------- Poll stream (viewer count + status) ---------- */
  useEffect(() => {
    if (!stream || stream.status !== "LIVE") return;
    const t = setInterval(() => {
      api(`/videos/live/${id}`, { skipAuth: true })
        .then((s) => setStream(s))
        .catch(() => {});
    }, 5000);
    return () => clearInterval(t);
  }, [id, stream?.status]);

  /* ---------- Join / leave viewer count ---------- */
  useEffect(() => {
    if (!stream?.id || stream.status !== "LIVE") return;
    if (joinedRef.current) return;
    joinedRef.current = true;

    api(`/videos/live/${id}/join`, { method: "POST", skipAuth: true }).catch(() => {});

    return () => {
      api(`/videos/live/${id}/leave`, { method: "POST", skipAuth: true }).catch(() => {});
    };
  }, [id, stream?.id, stream?.status]);

  /* ---------- Poll chat ---------- */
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

  /* ---------- Auto-scroll chat to bottom ---------- */
  useEffect(() => {
    if (chatBoxRef.current) {
      chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
    }
  }, [chat]);

  /* ---------- Send chat message ---------- */
  const sendMessage = async (e) => {
    e?.preventDefault();
    if (!message.trim() || sending) return;
    if (!user) {
      flash("Login to chat");
      return nav("/auth");
    }
    setSending(true);
    try {
      await api(`/videos/live/${id}/chat`, {
        method: "POST",
        body: { message: message.trim() },
      });
      setMessage("");
      // Immediately refresh chat
      api(`/videos/live/${id}/chat`, { skipAuth: true })
        .then((r) => setChat(r.messages || []))
        .catch(() => {});
    } catch (e) {
      flash(e.message || "Failed to send");
    } finally {
      setSending(false);
    }
  };

  /* ---------- Add product to cart ---------- */
  const addToCart = (product) => {
    if (!user) {
      flash("Login to add to cart");
      return nav("/auth");
    }
    if (user.role !== "CUSTOMER") {
      return flash("Only customers can shop");
    }
    const err = cart.add(product);
    if (err) return flash(err);
    flash(`${product.name} added to cart`);
  };

  /* ---------- Loading / error states ---------- */

  if (loading) {
    return (
      <main className="wrap">
        <div className="page-loader"><div className="spinner" /></div>
      </main>
    );
  }

  if (err || !stream) {
    return (
      <main className="wrap">
        <p className="msg bad">{err || "Stream not found"}</p>
        <Link to="/live" className="b line">Back to live streams</Link>
      </main>
    );
  }

  const media = classifyUrl(stream.streamUrl);
  const isLive = stream.status === "LIVE";
  const products = stream.merchantProfile?.products || [];
  const storeName = stream.merchantProfile?.storeName || "Merchant";

  return (
    <div className="live-watch">
      {/* HEADER */}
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
            <span className="live-viewers">
              {stream.viewerCount || 0} watching
            </span>
          </div>
        </div>
      </header>

      {/* LAYOUT */}
      <div className="live-watch-grid">
        {/* LEFT — player + products */}
        <div className="live-main">
          <div className="live-player">
            {isLive ? (
              media.type === "video" ? (
                <video
                  src={media.src}
                  className="live-video"
                  autoPlay
                  controls
                  playsInline
                />
              ) : (
                <iframe
                  src={media.src}
                  className="live-video"
                  title={stream.title}
                  frameBorder="0"
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              )
            ) : (
              <div className="live-ended">
                <div className="live-ended-icon">■</div>
                <h3>Stream has ended</h3>
                <p>{stream.description || "This live has finished. Check out the merchant's shop."}</p>
                {stream.merchantProfile?.id && (
                  <Link to="/shop" className="b line">Browse shop</Link>
                )}
              </div>
            )}
          </div>

          {stream.description && isLive && (
            <div className="live-desc">
              <p>{stream.description}</p>
            </div>
          )}

          {/* PRODUCTS SHOWCASE */}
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
                        <button
                          onClick={() => addToCart(p)}
                          disabled={p.stock <= 0}
                          className="b sm"
                        >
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

        {/* RIGHT — chat */}
        <aside className="live-chat">
          <div className="live-chat-head">
            <h3>Live chat</h3>
            <span className="live-chat-count">{chat.length}</span>
          </div>

          <div className="live-chat-body" ref={chatBoxRef}>
            {chat.length === 0 ? (
              <p className="live-chat-empty">No messages yet. Be the first to say hi.</p>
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
                  aria-label="Chat message"
                />
                <button
                  type="submit"
                  disabled={!user || sending || !message.trim()}
                  aria-label="Send"
                >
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