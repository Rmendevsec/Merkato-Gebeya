import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, money, uploadUrl } from "../api.js";
import { useCart } from "../cart.jsx";
import { useAuth } from "../auth.jsx";


function classifyUrl(url) {
  if (!url) return { type: "unknown", src: url };

  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (yt) {
    return {
      type: "iframe",
      provider: "youtube",
      src: `https://www.youtube.com/embed/${yt[1]}?autoplay=1&mute=1&playsinline=1&loop=1&playlist=${yt[1]}&controls=0&modestbranding=1&rel=0`,
    };
  }

  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) {
    return {
      type: "iframe",
      provider: "vimeo",
      src: `https://player.vimeo.com/video/${vimeo[1]}?autoplay=1&muted=1&loop=1`,
    };
  }

  if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) {
    return { type: "video", src: url };
  }

  return { type: "iframe", provider: "generic", src: url };
}

/* ---------- Iframe control via postMessage ---------- */

function pauseIframe(iframe, provider) {
  if (!iframe?.contentWindow) return;
  try {
    if (provider === "youtube") {
      iframe.contentWindow.postMessage(
        JSON.stringify({ event: "command", func: "pauseVideo", args: "" }),
        "*"
      );
    } else if (provider === "vimeo") {
      iframe.contentWindow.postMessage(JSON.stringify({ method: "pause" }), "*");
    }
  } catch {}
}

function playIframe(iframe, provider) {
  if (!iframe?.contentWindow) return;
  try {
    if (provider === "youtube") {
      iframe.contentWindow.postMessage(
        JSON.stringify({ event: "command", func: "playVideo", args: "" }),
        "*"
      );
    } else if (provider === "vimeo") {
      iframe.contentWindow.postMessage(JSON.stringify({ method: "play" }), "*");
    }
  } catch {}
}

/* ============================================================
   MAIN FEED
   ============================================================ */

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

  useEffect(() => {
    if (data?.videos) setVideos(data.videos);
  }, [data]);

  useEffect(() => {
    const root = feedRef.current;
    if (!root || videos.length === 0) return;

    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const idx = Number(entry.target.dataset.index);
          const el = entry.target;
          const video = el.querySelector("video");
          const iframe = el.querySelector("iframe");
          const provider = el.dataset.provider;

          if (entry.isIntersecting && entry.intersectionRatio > 0.6) {
            setActiveIndex(idx);
            if (video) video.play().catch(() => {});
            if (iframe) playIframe(iframe, provider);
          } else {
            if (video) video.pause();
            if (iframe) pauseIframe(iframe, provider);
          }
        });
      },
      { threshold: [0, 0.6, 1], root }
    );

    root.querySelectorAll("[data-index]").forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [videos]);

  const flash = (m) => {
    setToast(m);
    setTimeout(() => setToast(""), 2200);
  };

  const handleAddToCart = (video) => {
    const product = video.product;
    if (!product) return flash("No product attached");

    if (!user) {
      flash("Login to add to cart");
      return nav("/auth");
    }
    if (user.role !== "CUSTOMER") {
      return flash("Only customers can shop");
    }

    const error = cart.add(product);
    if (error) return flash(error);
    flash(`${product.name} added to cart`);
  };

  const handleShare = async (video) => {
    const url = `${window.location.origin}/feed?v=${video.id}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: video.title, url });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      flash("Link copied");
    } catch {
      flash("Could not share");
    }
  };

  if (err) {
    return (
      <main className="wrap">
        <p className="msg bad">{err}</p>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="wrap">
        <div className="page-loader"><div className="spinner" /></div>
      </main>
    );
  }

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
          <VideoCard
            key={v.id}
            video={v}
            index={i}
            isActive={i === activeIndex}
            muted={muted}
            onToggleMute={() => setMuted((m) => !m)}
            onAddToCart={() => handleAddToCart(v)}
            onShare={() => handleShare(v)}
          />
        ))}
      </div>

      {toast && <div className="feed-toast">{toast}</div>}
    </div>
  );
}

/* ============================================================
   DATA HOOK
   ============================================================ */

function useFeedData() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await api("/videos/all", { skipAuth: true });
        setData(res);
      } catch (e) {
        setErr(e.message || "Failed to load videos");
      }
    })();
  }, []);

  return { data, err };
}


function VideoCard({ video, index, isActive, muted, onToggleMute, onAddToCart, onShare }) {
  const media = classifyUrl(video.url);
  const product = video.product;

  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(() => {
    let h = 0;
    for (let i = 0; i < video.id.length; i++) {
      h = ((h << 5) - h) + video.id.charCodeAt(i);
    }
    return Math.abs(h) % 480 + 12;
  });
  const [progress, setProgress] = useState(0);
  const [heartPop, setHeartPop] = useState(null);

  const lastTap = useRef(0);
  const viewed = useRef(false);
  const videoEl = useRef(null);

  useEffect(() => {
    if (!isActive || viewed.current || !video.id) return;
    viewed.current = true;
    api(`/videos/${video.id}/view`, { method: "POST", skipAuth: true }).catch(() => {});
  }, [isActive, video.id]);

  const onTimeUpdate = (e) => {
    const v = e.currentTarget;
    if (v.duration && isFinite(v.duration)) {
      setProgress((v.currentTime / v.duration) * 100);
    }
  };

  const toggleLike = (e) => {
    e?.stopPropagation?.();
    if (liked) {
      setLiked(false);
      setLikeCount((c) => Math.max(0, c - 1));
    } else {
      setLiked(true);
      setLikeCount((c) => c + 1);
    }
  };

  const handleMediaTap = (e) => {
    const now = Date.now();
    const isDoubleTap = now - lastTap.current < 300;
    lastTap.current = now;

    if (isDoubleTap) {
      if (!liked) {
        setLiked(true);
        setLikeCount((c) => c + 1);
      }
      setHeartPop({ x: e.clientX, y: e.clientY });
      setTimeout(() => setHeartPop(null), 700);
    } else if (videoEl.current) {
      if (videoEl.current.paused) videoEl.current.play();
      else videoEl.current.pause();
    }
  };

  const imgSrc = product?.imageUrl ? uploadUrl(product.imageUrl) : null;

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
            preload="metadata"
            poster={video.thumbnailUrl || undefined}
            onTimeUpdate={onTimeUpdate}
            onClick={handleMediaTap}
          />
        ) : (
          <iframe
            src={media.src}
            className="feed-video"
            title={video.title}
            frameBorder="0"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        )}

        {/* Progress bar */}
        {media.type === "video" && (
          <div className="feed-progress">
            <div className="feed-progress-bar" style={{ width: `${progress}%` }} />
          </div>
        )}

        {/* Mute button */}
        {media.type === "video" && (
          <button
            className="feed-mute"
            onClick={(e) => { e.stopPropagation(); onToggleMute(); }}
            aria-label={muted ? "Unmute" : "Mute"}
          >
            {muted ? "🔇" : "🔊"}
          </button>
        )}

        {/* Double-tap heart */}
        {heartPop && (
          <div
            className="feed-heart-pop"
            style={{ left: heartPop.x, top: heartPop.y }}
            aria-hidden="true"
          >
            <svg width="88" height="88" viewBox="0 0 24 24" fill="#fff" stroke="none">
              <path d="M12 20s-7-4.4-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.6-7 10-7 10z" />
            </svg>
          </div>
        )}

        {/* Overlay */}
        <div className="feed-overlay">
          <div className="feed-meta">
            <span className="feed-vendor">
              {video.merchantProfile?.storeName || "Vendor"}
            </span>
            <h3 className="feed-title">{video.title}</h3>
            {video.description && (
              <p className="feed-desc">{video.description}</p>
            )}
            <span className="feed-views">{video.views || 0} views</span>
          </div>

          <div className="feed-actions">
            <button
              className={`feed-action ${liked ? "liked" : ""}`}
              onClick={toggleLike}
              aria-label="Like"
            >
              <span>{liked ? "❤️" : "🤍"}</span>
              <small>{likeCount}</small>
            </button>

            <button
              className="feed-action"
              onClick={(e) => { e.stopPropagation(); onShare(); }}
              aria-label="Share"
            >
              <span>↗</span>
              <small>Share</small>
            </button>

            {product && (
              <button
                className="feed-action feed-cart"
                onClick={(e) => { e.stopPropagation(); onAddToCart(); }}
                aria-label={`Add ${product.name} to cart`}
              >
                <span>🛒</span>
                <small>Buy</small>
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
              <button
                className="feed-product-add"
                onClick={onAddToCart}
                disabled={product.stock <= 0}
              >
                {product.stock <= 0 ? "Out" : "+ Cart"}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}