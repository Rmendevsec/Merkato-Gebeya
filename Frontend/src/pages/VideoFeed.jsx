import { useEffect, useRef, useState } from "react";
import { api, money } from "../api.js";
import { useCart } from "../cart.jsx";
import { useAuth } from "../auth.jsx";
import { useNavigate } from "react-router-dom";

/* ---------- Helpers ---------- */

/**
 * Detect if a URL is YouTube/Vimeo (iframe embed) or a direct MP4 (native <video>).
 * If it needs an iframe, extract an embeddable URL.
 */
function classifyUrl(url) {
  if (!url) return { type: "unknown", src: url };

  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (yt) {
    return {
      type: "iframe",
      src: `https://www.youtube.com/embed/${yt[1]}?autoplay=1&mute=1&playsinline=1&loop=1&playlist=${yt[1]}`,
    };
  }

  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) {
    return {
      type: "iframe",
      src: `https://player.vimeo.com/video/${vimeo[1]}?autoplay=1&muted=1&loop=1`,
    };
  }

  if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) {
    return { type: "video", src: url };
  }

  return { type: "iframe", src: url };
}

/* ============================================================
   MAIN VIDEO FEED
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
  const videoRefs = useRef([]);

  useEffect(() => {
    if (data?.videos) setVideos(data.videos);
  }, [data]);

  /* IntersectionObserver — detect which card is visible */
  useEffect(() => {
    const root = feedRef.current;
    if (!root) return;

    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const idx = Number(entry.target.dataset.index);
          const el = entry.target;
          const media = el.querySelector("video, iframe");

          if (entry.isIntersecting && entry.intersectionRatio > 0.6) {
            setActiveIndex(idx);
            if (media?.tagName === "VIDEO") {
              media.play().catch(() => {});
            }
          } else if (media?.tagName === "VIDEO") {
            media.pause();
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
    if (!product) return flash("No product attached to this video");

    if (!user) {
      flash("Login to add to cart");
      return nav("/auth");
    }
    if (user.role !== "CUSTOMER") {
      return flash("Only customers can shop");
    }

    const error = cart.add(product);
    if (error) return flash(error);

    flash(`✓ ${product.name} added to cart`);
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
        <h1>Videos</h1>
        <p className="muted pad">No videos yet. Merchants are still preparing content!</p>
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
            videoRef={(el) => (videoRefs.current[i] = el)}
          />
        ))}
      </div>

      {toast && <div className="feed-toast">{toast}</div>}
    </div>
  );
}

/* ============================================================
   DATA HOOK — fetches feed, exposes loading + error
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

/* ============================================================
   SINGLE VIDEO CARD
   ============================================================ */
function VideoCard({ video, index, isActive, muted, onToggleMute, onAddToCart, videoRef }) {
  const media = classifyUrl(video.url);
  const product = video.product;
  const [liked, setLiked] = useState(false);

  return (
    <section className="feed-card" data-index={index}>
      <div className="feed-media">
        {media.type === "video" ? (
          <video
            ref={videoRef}
            src={media.src}
            className="feed-video"
            loop
            muted={muted}
            playsInline
            preload="metadata"
            poster={video.thumbnailUrl || undefined}
            onClick={(e) => {
              const el = e.currentTarget;
              if (el.paused) el.play(); else el.pause();
            }}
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

        {/* Mute / unmute button — only for native <video> */}
        {media.type === "video" && (
          <button
            className="feed-mute"
            onClick={onToggleMute}
            aria-label={muted ? "Unmute" : "Mute"}
          >
            {muted ? "🔇" : "🔊"}
          </button>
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
          </div>

          {/* Side action rail */}
          <div className="feed-actions">
            <button
              className={`feed-action ${liked ? "liked" : ""}`}
              onClick={() => setLiked((l) => !l)}
              aria-label="Like"
            >
              <span>{liked ? "❤️" : "🤍"}</span>
              <small>{liked ? "Liked" : "Like"}</small>
            </button>

            {product && (
              <button
                className="feed-action feed-cart"
                onClick={onAddToCart}
                aria-label={`Add ${product.name} to cart`}
              >
                <span>🛒</span>
                <small>Add</small>
              </button>
            )}
          </div>

          {/* Product card (bottom) */}
          {product && (
            <div className="feed-product">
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