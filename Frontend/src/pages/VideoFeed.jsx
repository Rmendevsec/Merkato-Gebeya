import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, money, uploadUrl } from "../api.js";
import { useCart } from "../cart.jsx";
import { useAuth } from "../auth.jsx";

/* ---------- URL classifier ---------- */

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

    flash(`${product.name} added to cart`);
  };

  const handleViewProduct = (video) => {
    if (video.product?.id) {
      nav(`/shop?product=${video.product.id}`);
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
            onViewProduct={() => handleViewProduct(v)}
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

/* ============================================================
   VIDEO CARD
   ============================================================ */

function VideoCard({ video, index, isActive, muted, onToggleMute, onAddToCart, onViewProduct }) {
  const media = classifyUrl(video.url);
  const product = video.product;
  const [liked, setLiked] = useState(false);
  const videoRef = useRef(null);
  const iframeRef = useRef(null);
  const viewedRef = useRef(false);

  /* Increment view count once per session per video */
  useEffect(() => {
    if (!isActive || viewedRef.current || !video.id) return;
    viewedRef.current = true;
    api(`/videos/${video.id}/view`, { method: "POST", skipAuth: true }).catch(() => {});
  }, [isActive, video.id]);

  const imgSrc = product?.imageUrl
    ? product.imageUrl.startsWith("http")
      ? product.imageUrl
      : uploadUrl(product.imageUrl)
    : null;

  return (
    <section className="feed-card" data-index={index} data-provider={media.provider}>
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
            ref={iframeRef}
            src={media.src}
            className="feed-video"
            title={video.title}
            frameBorder="0"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        )}

        {/* Mute button — only for native <video> */}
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
            <span className="feed-views">{video.views || 0} views</span>
          </div>

          {/* Side actions */}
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

          {/* Product card at bottom */}
          {product && (
            <button
              className="feed-product"
              onClick={onViewProduct}
              aria-label={`View ${product.name}`}
            >
              {imgSrc && (
                <div className="feed-product-img">
                  <img src={imgSrc} alt={product.name} />
                </div>
              )}
              <div className="feed-product-info">
                <strong>{product.name}</strong>
                <span className="feed-price">{money(product.price)}</span>
              </div>
              <span
                className="feed-product-add"
                role="button"
                tabIndex={0}
                onClick={(e) => { e.stopPropagation(); onAddToCart(); }}
                onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); onAddToCart(); } }}
              >
                {product.stock <= 0 ? "Out" : "+ Cart"}
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}