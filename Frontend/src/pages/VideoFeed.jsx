import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, money, uploadUrl } from "../api.js";
import { useCart } from "../cart.jsx";
import { useAuth } from "../auth.jsx";

const Icon = ({ d, size = 22, fill = "none", stroke = "currentColor", strokeWidth = 1.8 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={stroke}
    strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const ICONS = {
  cart: "M3 4h2.5l2 10h10L19 7H6M9 19h.01M17 19h.01",
  share: "M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v13",
  volumeOn: "M11 5L6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 010 7M19 5a10 10 0 010 14",
  volumeOff: "M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6",
  play: "M8 5v14l11-7L8 5z",
  heartOutline: "M12 21s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 11c0 5.5-7 10-7 10z",
  heartFilled: "M12 21s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 11c0 5.5-7 10-7 10z",
  bookmark: "M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z",
  comment: "M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2v10z",
  x: "M6 6l12 12M18 6L6 18",
};

function classifyUrl(url) {
  if (!url) return { type: "unknown", src: url };
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (yt) return { type: "iframe", provider: "youtube", src: `https://www.youtube.com/embed/${yt[1]}?autoplay=1&mute=1&playsinline=1&loop=1&playlist=${yt[1]}&controls=0&modestbranding=1` };
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return { type: "iframe", provider: "vimeo", src: `https://player.vimeo.com/video/${vimeo[1]}?autoplay=1&muted=1&loop=1` };
  if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) return { type: "video", src: url };
  return { type: "iframe", provider: "generic", src: url };
}

function pauseIframe(iframe, provider) {
  if (!iframe?.contentWindow) return;
  try {
    if (provider === "youtube") iframe.contentWindow.postMessage(JSON.stringify({ event: "command", func: "pauseVideo", args: "" }), "*");
    else if (provider === "vimeo") iframe.contentWindow.postMessage(JSON.stringify({ method: "pause" }), "*");
  } catch {}
}

function playIframe(iframe, provider) {
  if (!iframe?.contentWindow) return;
  try {
    if (provider === "youtube") iframe.contentWindow.postMessage(JSON.stringify({ event: "command", func: "playVideo", args: "" }), "*");
    else if (provider === "vimeo") iframe.contentWindow.postMessage(JSON.stringify({ method: "play" }), "*");
  } catch {}
}

export default function VideoFeed() {
  const { data, err } = useFeedData();
  const [videos, setVideos] = useState([]);
  const [muted, setMuted] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [toast, setToast] = useState("");

  const { user } = useAuth();
  const cart = useCart();
  const nav = useNavigate();
  const feedRef = useRef(null);

  useEffect(() => { if (data?.videos) setVideos(data.videos); }, [data]);

  useEffect(() => {
    const root = feedRef.current;
    if (!root || videos.length === 0) return;

    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const idx = Number(entry.target.dataset.index);
        const el = entry.target;
        const video = el.querySelector("video");
        const iframe = el.querySelector("iframe");
        const provider = el.dataset.provider;

        if (entry.isIntersecting && entry.intersectionRatio > 0.6) {
          setActiveIndex(idx);
          if (video) video.play().catch(() => {});
          else if (iframe) playIframe(iframe, provider);
        } else {
          if (video) video.pause();
          if (iframe) pauseIframe(iframe, provider);
        }
      });
    }, { threshold: [0, 0.6, 1], root });

    root.querySelectorAll("[data-index]").forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [videos]);

  const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 2200); };

  const handleAddToCart = (video) => {
    const product = video.product;
    if (!product) return flash("No product attached");
    if (!user) { flash("Login to add to cart"); return nav("/auth"); }
    if (user.role !== "CUSTOMER") return flash("Only customers can shop");
    const error = cart.add(product);
    if (error) return flash(error);
    flash(`${product.name} added to cart`);
  };

  const handleShopNow = (video) => {
    const product = video.product;
    if (!product) return flash("No product attached");
    if (!user) { flash("Login to shop"); return nav("/auth"); }
    if (user.role !== "CUSTOMER") return flash("Only customers can shop");
    const error = cart.add(product);
    if (error) return flash(error);
    nav("/checkout");
  };

  const handleShare = async (video) => {
    const url = `${window.location.origin}/feed?v=${video.id}`;
    if (navigator.share) {
      try { await navigator.share({ title: video.title, url }); return; } catch {}
    }
    try { await navigator.clipboard.writeText(url); flash("Link copied"); }
    catch { flash("Could not share"); }
  };

  if (err) return <main className="wrap"><p className="msg bad">{err}</p></main>;
  if (!data) return <main className="wrap"><div className="page-loader"><div className="spinner" /></div></main>;
  if (videos.length === 0) {
    return (
      <main className="wrap">
        <h1>Video Feed</h1>
        <p className="muted pad">No videos yet. Merchants are still preparing content.</p>
      </main>
    );
  }

  return (
    <div className="feed-wrap">
      <div className="feed" ref={feedRef}>
        {videos.map((v, i) => (
          <VideoCard key={v.id} video={v} index={i} isActive={i === activeIndex}
            muted={muted} onToggleMute={() => setMuted((m) => !m)}
            onAddToCart={() => handleAddToCart(v)}
            onShop={() => handleShopNow(v)}
            onShare={() => handleShare(v)} />
        ))}
      </div>
      {toast && <div className="feed-toast">{toast}</div>}
    </div>
  );
}

function useFeedData() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api("/videos/all", { skipAuth: true }).then(setData).catch((e) => setErr(e.message || "Failed to load videos"));
  }, []);
  return { data, err };
}

function VideoCard({ video, index, isActive, muted, onToggleMute, onAddToCart, onShop, onShare }) {
  const resolvedUrl = video.url?.startsWith("/uploads/") ? uploadUrl(video.url) : video.url;
  const media = classifyUrl(resolvedUrl);
  const product = video.product;

  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(video.likeCount || 0);
  const [saved, setSaved] = useState(false);
  const [progress, setProgress] = useState(0);
  const [heartPop, setHeartPop] = useState(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentCount, setCommentCount] = useState(0);
  const [commentInput, setCommentInput] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);

  const lastTap = useRef(0);
  const viewed = useRef(false);
  const interactionLoaded = useRef(false);
  const videoEl = useRef(null);
  const commentBoxRef = useRef(null);

  const { user } = useAuth();

  /* Load like/save state */
  useEffect(() => {
    if (interactionLoaded.current || !video.id) return;
    interactionLoaded.current = true;

    api(`/videos/${video.id}/likes`, { skipAuth: true })
      .then((r) => {
        setLiked(!!r.liked);
        setLikeCount(r.likeCount || 0);
      })
      .catch(() => {});

    api(`/videos/${video.id}/save`, { skipAuth: true })
      .then((r) => setSaved(!!r.saved))
      .catch(() => {});

    api(`/videos/${video.id}/comments`, { skipAuth: true })
      .then((r) => setCommentCount(r.count || 0))
      .catch(() => {});
  }, [video.id]);

  /* Load comments when panel opens */
  useEffect(() => {
    if (!commentsOpen) return;
    api(`/videos/${video.id}/comments`, { skipAuth: true })
      .then((r) => {
        setComments(r.comments || []);
        setCommentCount(r.count || 0);
      })
      .catch(() => {});
  }, [commentsOpen, video.id]);

  useEffect(() => {
    if (!isActive || viewed.current || !video.id) return;
    viewed.current = true;
    api(`/videos/${video.id}/view`, { method: "POST", skipAuth: true }).catch(() => {});
  }, [isActive, video.id]);

  useEffect(() => {
    if (videoEl.current) {
      videoEl.current.muted = muted;
      videoEl.current.defaultMuted = muted;
    }
  }, [muted]);

  useEffect(() => {
    if (commentBoxRef.current) {
      commentBoxRef.current.scrollTop = commentBoxRef.current.scrollHeight;
    }
  }, [comments]);

  const handleCanPlay = (e) => {
    if (isActive && muted) e.currentTarget.play().catch(() => {});
  };

  const onTimeUpdate = (e) => {
    const v = e.currentTarget;
    if (v.duration && isFinite(v.duration)) setProgress((v.currentTime / v.duration) * 100);
  };

  const toggleLike = async (e) => {
    e?.stopPropagation?.();
    try {
      const res = await api(`/videos/${video.id}/like`, { method: "POST" });
      setLiked(!!res.liked);
      setLikeCount(res.likeCount || 0);
    } catch {}
  };

  const toggleSave = async (e) => {
    e?.stopPropagation?.();
    try {
      const res = await api(`/videos/${video.id}/save`, { method: "POST" });
      setSaved(!!res.saved);
    } catch {}
  };

  const openComments = (e) => {
    e?.stopPropagation?.();
    setCommentsOpen(true);
  };

  const closeComments = () => setCommentsOpen(false);

  const postComment = async (e) => {
    e?.preventDefault?.();
    if (!commentInput.trim() || commentBusy) return;
    if (!user) {
      // Navigate to auth
      window.location.href = "/auth";
      return;
    }
    setCommentBusy(true);
    try {
      await api(`/videos/${video.id}/comments`, {
        method: "POST",
        body: { message: commentInput.trim() },
      });
      setCommentInput("");
      const r = await api(`/videos/${video.id}/comments`, { skipAuth: true });
      setComments(r.comments || []);
      setCommentCount(r.count || 0);
    } catch (e2) {
      // Optionally show error
    } finally {
      setCommentBusy(false);
    }
  };

  const handleMediaTap = (e) => {
    const now = Date.now();
    const isDoubleTap = now - lastTap.current < 300;
    lastTap.current = now;

    if (isDoubleTap) {
      if (!liked) toggleLike();
      setHeartPop({ x: e.clientX, y: e.clientY });
      setTimeout(() => setHeartPop(null), 700);
      return;
    }

    if (videoEl.current) {
      if (videoEl.current.paused) videoEl.current.play().catch(() => {});
      else videoEl.current.pause();
    }
  };

  const imgSrc = product?.imageUrl
    ? (product.imageUrl.startsWith("http") ? product.imageUrl : uploadUrl(product.imageUrl))
    : product?.images?.[0]
      ? uploadUrl(product.images[0])
      : null;

  return (
    <section className="feed-card" data-index={index} data-provider={media.provider}>
      <div className="feed-media">
        {media.type === "video" ? (
          <video
            ref={videoEl}
            src={media.src}
            className="feed-video"
            loop
            muted={muted}
            playsInline
            preload="auto"
            poster={video.thumbnailUrl || undefined}
            onCanPlay={handleCanPlay}
            onTimeUpdate={onTimeUpdate}
            onClick={handleMediaTap}
          />
        ) : (
          <iframe src={media.src} className="feed-video" title={video.title}
            frameBorder="0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen />
        )}

        {media.type === "video" && (
          <div className="feed-progress">
            <div className="feed-progress-bar" style={{ width: `${progress}%` }} />
          </div>
        )}

        {media.type === "video" && (
          <button className="feed-mute" onClick={(e) => { e.stopPropagation(); onToggleMute(); }}
            aria-label={muted ? "Unmute" : "Mute"}>
            <Icon d={muted ? ICONS.volumeOff : ICONS.volumeOn} size={18} stroke="#fff" strokeWidth={2} />
          </button>
        )}

        {heartPop && (
          <div className="feed-heart-pop" style={{ left: heartPop.x, top: heartPop.y }} aria-hidden="true">
            <Icon d={ICONS.heartFilled} size={88} fill="#fff" stroke="none" />
          </div>
        )}

        <div className="feed-overlay">
          <div className="feed-meta">
            <span className="feed-vendor">{video.merchantProfile?.storeName || "Merchant"}</span>
            <h3 className="feed-title">{video.title}</h3>
            {video.description && <p className="feed-desc">{video.description}</p>}
            <span className="feed-views">{video.views || 0} views</span>
          </div>

          <div className="feed-actions">
            <button className={`feed-action ${liked ? "liked" : ""}`} onClick={toggleLike} aria-label="Like">
              <Icon d={liked ? ICONS.heartFilled : ICONS.heartOutline} size={28}
                fill={liked ? "#FC5207" : "none"}
                stroke={liked ? "#FC5207" : "#fff"} strokeWidth={2} />
              <small>{likeCount}</small>
            </button>

            <button className="feed-action" onClick={openComments} aria-label="Comments">
              <Icon d={ICONS.comment} size={24} stroke="#fff" strokeWidth={2} />
              <small>{commentCount}</small>
            </button>

            <button className={`feed-action ${saved ? "saved" : ""}`} onClick={toggleSave} aria-label="Save">
              <Icon d={ICONS.bookmark} size={24}
                fill={saved ? "#FC5207" : "none"}
                stroke={saved ? "#FC5207" : "#fff"} strokeWidth={2} />
              <small>{saved ? "Saved" : "Save"}</small>
            </button>

            <button className="feed-action" onClick={(e) => { e.stopPropagation(); onShare(); }} aria-label="Share">
              <Icon d={ICONS.share} size={24} stroke="#fff" strokeWidth={2} />
              <small>Share</small>
            </button>

            {product && (
              <button className="feed-action feed-cart"
                onClick={(e) => { e.stopPropagation(); onAddToCart(); }}
                aria-label={`Add ${product.name} to cart`}>
                <span className="feed-action-icon-circle">
                  <Icon d={ICONS.cart} size={20} stroke="#fff" strokeWidth={2} />
                </span>
                <small>Add</small>
              </button>
            )}
          </div>

          {product && (
            <div className="feed-product" onClick={(e) => e.stopPropagation()}>
              {imgSrc && (
                <div className="feed-product-img">
                  <img src={imgSrc} alt={product.name} />
                </div>
              )}
              <div className="feed-product-info">
                <strong>{product.name}</strong>
                <span className="feed-price">{money(product.price)}</span>
              </div>
              <div className="feed-product-actions">
                <button className="feed-product-add" onClick={onAddToCart} disabled={product.stock <= 0}>
                  {product.stock <= 0 ? "Out" : "Add"}
                </button>
                <button className="feed-product-shop" onClick={onShop} disabled={product.stock <= 0}>
                  Shop
                </button>
              </div>
            </div>
          )}
        </div>

        {/* COMMENTS PANEL */}
        {commentsOpen && (
          <div className="feed-comments" onClick={(e) => e.stopPropagation()}>
            <header className="feed-comments-head">
              <h3>Comments ({commentCount})</h3>
              <button onClick={closeComments} aria-label="Close">
                <Icon d={ICONS.x} size={20} stroke="currentColor" strokeWidth={2} />
              </button>
            </header>

            <div className="feed-comments-list" ref={commentBoxRef}>
              {comments.length === 0 ? (
                <p className="feed-comments-empty">No comments yet. Be the first.</p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="feed-comment">
                    <div className="feed-comment-head">
                      <strong>{c.userName}</strong>
                      <span>
                        {new Date(c.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    <p>{c.message}</p>
                  </div>
                ))
              )}
            </div>

            <form className="feed-comments-form" onSubmit={postComment}>
              {!user && (
                <div className="feed-comments-login">
                  <a href="/auth">Login</a> to comment
                </div>
              )}
              <div className="feed-comments-input">
                <input
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder={user ? "Add a comment…" : "Login to comment"}
                  disabled={!user}
                  maxLength={500}
                />
                <button type="submit" disabled={!user || commentBusy || !commentInput.trim()}>
                  {commentBusy ? "…" : "Post"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}