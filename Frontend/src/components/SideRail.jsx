import React from "react";
import { NavLink, useLocation } from "react-router-dom";

const ITEMS = [
  ["/", "Home", "⌂"],
  ["/shop", "Shop", "🛍️"],
  ["/feed", "Feed", "🎬"],
  ["/live", "Live", "🔴"],
];
// Dashboards have their own layouts, so the dock stays out of them.
const HIDE = ["/auth", "/merchant", "/driver", "/admin", "/kyc"];

export default function SideDock({ side = "left" }) {   // side="right" moves it to the right edge
  const { pathname } = useLocation();
  if (HIDE.some((p) => pathname.startsWith(p))) return null;
  return (
    <nav className={`dock ${side}`} aria-label="Quick navigation">
      <style>{css}</style>
      {ITEMS.map(([to, label, icon]) => (
        <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `dk ${isActive ? "on" : ""} ${label === "Live" ? "live" : ""}`}>
          <span className="ic" aria-hidden="true">{icon}</span><span className="lb">{label}</span>
        </NavLink>
      ))}
      <NavLink to="/auth" className="dk"><span className="ic" aria-hidden="true">👤</span><span className="lb">Account</span></NavLink>
    </nav>
  );
}

const css = `
.dock{position:fixed;top:50%;z-index:200;transform:translateY(-50%);display:flex;flex-direction:column;gap:6px;padding:8px;border-radius:99px;background:rgba(14,14,20,.72);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.1);box-shadow:0 20px 50px -16px rgba(0,0,0,.6);font-family:'Space Grotesk',system-ui,sans-serif}
.dock.left{left:14px}.dock.right{right:14px;align-items:flex-end}
.dk{position:relative;display:flex;align-items:center;gap:10px;height:48px;min-width:48px;border-radius:99px;padding:0 13px;color:#cfd3df;text-decoration:none;font-weight:600;font-size:14px;overflow:hidden;transition:background .25s,color .25s,padding .3s}
.dk .ic{font-size:19px;line-height:1;flex:none}
.dk .lb{max-width:0;opacity:0;white-space:nowrap;transition:max-width .35s cubic-bezier(.2,.8,.2,1),opacity .25s}
.dk:hover,.dk:focus-visible{background:rgba(255,255,255,.1);color:#fff;padding-right:18px}
.dk:hover .lb,.dk:focus-visible .lb{max-width:90px;opacity:1}
.dk.on{background:linear-gradient(135deg,#ff5a1f,#ff8a3d);color:#fff;box-shadow:0 8px 22px -8px rgba(255,90,31,.8)}
.dk.live::after{content:"";position:absolute;top:9px;right:9px;width:7px;height:7px;border-radius:50%;background:#ff3b30;animation:dkp 1.6s infinite}
@keyframes dkp{0%{box-shadow:0 0 0 0 rgba(255,59,48,.7)}100%{box-shadow:0 0 0 9px rgba(255,59,48,0)}}
@media(max-width:700px){
  body{padding-bottom:84px}
  .dock,.dock.right{top:auto;bottom:12px;left:50%;right:auto;transform:translateX(-50%);flex-direction:row;align-items:center;border-radius:22px;gap:2px;padding:6px}
  .dk{flex-direction:column;gap:2px;height:56px;min-width:60px;border-radius:16px;padding:6px 8px;justify-content:center}
  .dk .lb{max-width:none;opacity:1;font-size:11px}.dk:hover{padding-right:8px}.dk.live::after{top:6px;right:16px}
}
@media(prefers-reduced-motion:reduce){.dk.live::after{animation:none}}
`;