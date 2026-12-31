import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { homeFor } from "../api.js";

const Icon = ({ d, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const ITEMS = [
  ["/", "Home", "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"],
  ["/shop", "Shop", "M3 9l2-6h14l2 6M3 9v11a1 1 0 001 1h16a1 1 0 001-1V9M9 9v6h6V9"],
  ["/feed", "Feed", "M8 5v14l11-7L8 5z"],
  ["/live", "Live", "M12 12a2 2 0 100 0M12 8a4 4 0 010 8M8.5 5.5a7 7 0 010 13M15.5 5.5a7 7 0 000 13"],
];

const HIDE = ["/auth", "/merchant", "/driver", "/admin", "/kyc"];

export default function SideDock({ side = "left" }) {
  const { user } = useAuth();
  const { pathname } = useLocation();

  if (HIDE.some((p) => pathname.startsWith(p))) return null;

  // Customers → their dashboard; others → their home route
  const accountTo = user
    ? (user.role === "CUSTOMER" ? "/customer" : homeFor(user.role))
    : "/auth";

  const accountLabel = user ? "Account" : "Login";

  return (
    <nav className={`dock ${side}`} aria-label="Quick navigation">
      <style>{css}</style>

      {ITEMS.map(([to, label, icon]) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/"}
          className={({ isActive }) =>
            `dk ${isActive ? "on" : ""} ${label === "Live" ? "live" : ""}`
          }
        >
          <span className="ic"><Icon d={icon} size={19} /></span>
          <span className="lb">{label}</span>
        </NavLink>
      ))}

      <NavLink to={accountTo} className="dk">
        <span className="ic">
          {user ? (
            <span style={{
              width: 22,
              height: 22,
              borderRadius: "50%",
              background: "linear-gradient(135deg, #FC5207, #e44700)",
              color: "#fff",
              display: "grid",
              placeItems: "center",
              fontWeight: 800,
              fontSize: 10,
              letterSpacing: 0.3,
            }}>
              {(user.phone || "U").slice(-2).toUpperCase()}
            </span>
          ) : (
            <Icon
              d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z"
              size={19}
            />
          )}
        </span>
        <span className="lb">{accountLabel}</span>
      </NavLink>
    </nav>
  );
}

const css = `
.dock{position:fixed;top:50%;z-index:200;transform:translateY(-50%);display:flex;flex-direction:column;gap:6px;padding:8px;border-radius:99px;background:rgba(14,14,20,.72);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.1);box-shadow:0 20px 50px -16px rgba(0,0,0,.6);font-family:'Space Grotesk',system-ui,sans-serif}
.dock.left{left:14px}
.dock.right{right:14px;align-items:flex-end}
.dk{position:relative;display:flex;align-items:center;gap:10px;height:48px;min-width:48px;border-radius:99px;padding:0 13px;color:#cfd3df;text-decoration:none;font-weight:600;font-size:14px;overflow:hidden;transition:background .25s,color .25s,padding .3s}
.dk .ic{display:grid;place-items:center;flex:none}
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
  .dk .lb{max-width:none;opacity:1;font-size:11px}
  .dk:hover{padding-right:8px}
  .dk.live::after{top:6px;right:16px}
}
@media(prefers-reduced-motion:reduce){.dk.live::after{animation:none}}
`;