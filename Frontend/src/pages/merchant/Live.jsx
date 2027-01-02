import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { api, session } from "../../api.js";
import { Btn, Card, Field, Msg } from "../../ui.jsx";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";
const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

export default function MerchantLive() {
  const [myLive, setMyLive] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | starting | live | ending
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [viewerCount, setViewerCount] = useState(0);
  const [showUrlForm, setShowUrlForm] = useState(false);

  const localVideoRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const socketRef = useRef(null);
  const peerConnectionsRef = useRef(new Map()); // viewerId → RTCPeerConnection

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

  /* Cleanup on unmount */
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, []);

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

  /* ---------- Go live with camera ---------- */

  const goLive = async () => {
    setErr("");
    setMsg("");
    setStatus("starting");

    try {
      // 1. Get camera + mic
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

      // 2. Create LiveStream record in DB (streamUrl is placeholder)
      const { stream: created } = await api("/videos/live/start", {
        method: "POST",
        body: {
          title: "Live from camera",
          description: "Streaming live from my camera",
          streamUrl: "webrtc://live", // placeholder — actual video comes via WebRTC
        },
      });

      setMyLive(created);

      // 3. Connect socket
      const token = session.access;
      const socket = io(SOCKET_URL, { auth: { token } });
      socketRef.current = socket;

      socket.on("connect", () => {
        socket.emit("live_start", { streamId: created.id });
      });

      /* Viewer wants to watch → create offer */
      socket.on("viewer_request", async ({ viewerId, streamId }) => {
        if (streamId !== created.id) return;
        try {
          const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

          // Add camera/mic tracks
          stream.getTracks().forEach((track) => pc.addTrack(track, stream));

          pc.onicecandidate = (e) => {
            if (e.candidate) {
              socket.emit("webrtc_ice", {
                targetId: viewerId,
                streamId,
                candidate: e.candidate,
              });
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
        if (pc && candidate) {
          pc.addIceCandidate(candidate).catch(() => {});
        }
      });

      setStatus("live");
      setMsg("You are live! Share the stream to invite viewers.");
    } catch (e) {
      console.error(e);
      cleanup();
      setStatus("idle");
      setErr(e.message || "Could not start streaming. Check camera permissions.");
    }
  };

  /* ---------- End live ---------- */

  const endLive = async () => {
    if (!confirm("End your live stream?")) return;
    setStatus("ending");
    try {
      if (myLive) {
        await api(`/videos/live/${myLive.id}/end`, { method: "PATCH" }).catch(() => {});
        if (socketRef.current) {
          socketRef.current.emit("live_end", { streamId: myLive.id });
        }
      }
      cleanup();
      setMyLive(null);
      setViewerCount(0);
      setStatus("idle");
      setMsg("Stream ended");
    } catch (e) {
      setErr(e.message || "Failed to end stream");
    }
  };

  /* ---------- External URL live (fallback) ---------- */

  const startUrlLive = async (form) => {
    setErr("");
    try {
      const { stream } = await api("/videos/live/start", { method: "POST", body: form });
      setMyLive(stream);
      setStatus("live");
      setMsg("You are live with external stream");
      setShowUrlForm(false);
    } catch (e) {
      setErr(e.message || "Failed to start");
    }
  };

  return (
    <main className="wrap">
      <header style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        gap: 12, flexWrap: "wrap", marginBottom: 20,
      }}>
        <div>
          <h1 style={{ margin: 0 }}>Go Live</h1>
          <p className="muted small" style={{ margin: "4px 0 0" }}>
            Stream live from your camera — customers watch inside the platform
          </p>
        </div>
      </header>

      <Msg ok={msg} err={err} />

      {/* Camera preview — always visible when live */}
      <div style={{
        position: "relative",
        aspectRatio: "16/9",
        background: "#000",
        borderRadius: 20,
        overflow: "hidden",
        marginBottom: 16,
        display: status === "live" || status === "starting" ? "block" : "none",
      }}>
        <video
          ref={localVideoRef}
          autoPlay
          playsInline
          muted
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
        {status === "live" && (
          <div style={{
            position: "absolute", top: 16, left: 16,
            display: "inline-flex", alignItems: "center", gap: 8,
            background: "#ef4444", color: "#fff",
            padding: "6px 14px", borderRadius: 99,
            fontSize: 12, fontWeight: 800, letterSpacing: 0.5,
          }}>
            <span style={{
              width: 8, height: 8, borderRadius: "50%", background: "#fff",
              animation: "pulse 1.5s infinite",
            }} />
            LIVE
          </div>
        )}
        {viewerCount > 0 && (
          <div style={{
            position: "absolute", top: 16, right: 16,
            background: "rgba(0,0,0,0.7)", color: "#fff",
            padding: "6px 14px", borderRadius: 99,
            fontSize: 12, fontWeight: 600,
          }}>
            {viewerCount} watching
          </div>
        )}
      </div>

      {/* Controls */}
      <Card>
        {status === "idle" && (
          <>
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

            {showUrlForm && (
              <UrlLiveForm onSubmit={startUrlLive} onErr={setErr} />
            )}
          </>
        )}

        {status === "starting" && (
          <p className="muted">Starting your camera stream…</p>
        )}

        {status === "live" && (
          <>
            <h3 style={{ marginTop: 0 }}>You are live</h3>
            <p className="muted">
              {myLive?.title || "Live stream"} · Started {myLive?.startedAt ? new Date(myLive.startedAt).toLocaleTimeString() : "just now"}
            </p>
            <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
              <Btn variant="danger" onClick={endLive}>End live</Btn>
            </div>
          </>
        )}

        {status === "ending" && (
          <p className="muted">Ending stream…</p>
        )}
      </Card>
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
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="stack" style={{ marginTop: 16 }}>
      <Field label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Flash sale" />
      <Field label="Stream URL (HLS / YouTube embed)" value={form.streamUrl} onChange={(e) => setForm({ ...form, streamUrl: e.target.value })} placeholder="https://..." />
      <Field label="Thumbnail URL" value={form.thumbnailUrl} onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })} />
      <Field label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <Btn busy={busy} onClick={submit}>Go live</Btn>
      </div>
    </form>
  );
}