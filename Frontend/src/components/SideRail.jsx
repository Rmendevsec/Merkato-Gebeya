import { NavLink } from "react-router-dom";
import { useCart } from "../cart.jsx";
import { useAuth } from "../auth.jsx";

const ITEMS = [
  {
    to: "/shop",
    label: "Shop",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l2-6h14l2 6" />
        <path d="M3 9v11a1 1 0 001 1h16a1 1 0 001-1V9" />
        <path d="M9 9v6h6V9" />
      </svg>
    ),
  },
  {
    to: "/feed",
    label: "Feed",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="4" width="20" height="16" rx="3" />
        <path d="M10 8l6 4-6 4V8z" fill="currentColor" stroke="none" />
      </svg>
    ),
    accent: "🎬",
  },
  {
    to: "/live",
    label: "Live",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3" fill="currentColor" />
        <path d="M6.343 6.343a8 8 0 000 11.314M17.657 6.343a8 8 0 010 11.314M3.515 3.515a12 12 0 000 16.97M20.485 3.515a12 12 0 010 16.97" />
      </svg>
    ),
    pulse: true,
  },
];

export default function SideRail() {
  const { count } = useCart();
  const { user } = useAuth();

  return (
    <>
      <style>{railCSS}</style>
      <aside className="srail" aria-label="Quick navigation">
        <div className="srail-glow" />
        <div className="srail-items">
          {ITEMS.map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              className={({ isActive }) => `srail-item ${isActive ? "active" : ""} ${it.pulse ? "pulse" : ""}`}
              aria-label={it.label}
            >
              <span className="srail-icon">
                {it.icon}
                {it.to === "/shop" && count > 0 && (
                  <b className="srail-badge">{count}</b>
                )}
              </span>
              <span className="srail-label">{it.label}</span>
            </NavLink>
          ))}
        </div>

        {user && (
          <div className="srail-avatar" title={`${user.role} · ${user.phone}`}>
            {user.phone?.slice(-2) || "U"}
          </div>
        )}
      </aside>
    </>
  );
}

const railCSS = `
.srail {
  position: fixed;
  right: 20px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 45;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 26px;
  box-shadow:
    0 20px 50px -12px rgba(252, 82, 7, 0.25),
    0 0 0 1px rgba(252, 82, 7, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
  transition: all 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
  animation: srailIn 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.srail-glow {
  position: absolute;
  inset: -6px;
  border-radius: 32px;
  background: conic-gradient(
    from 0deg,
    rgba(252, 82, 7, 0) 0deg,
    rgba(252, 82, 7, 0.35) 90deg,
    rgba(252, 82, 7, 0) 180deg,
    rgba(252, 82, 7, 0.35) 270deg,
    rgba(252, 82, 7, 0) 360deg
  );
  opacity: 0;
  z-index: -1;
  filter: blur(10px);
  animation: srailSpin 6s linear infinite;
  transition: opacity 0.4s;
  pointer-events: none;
}

.srail:hover .srail-glow {
  opacity: 1;
}

.srail-items {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.srail-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 66px;
  padding: 12px 6px 10px;
  border-radius: 18px;
  color: #667085;
  text-decoration: none;
  font-weight: 600;
  font-size: 11px;
  letter-spacing: 0.3px;
  transition: all 0.25s cubic-bezier(0.2, 0.8, 0.2, 1);
  overflow: hidden;
}

.srail-item::before {
  content: "";
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at center, rgba(252, 82, 7, 0.14), transparent 70%);
  opacity: 0;
  transition: opacity 0.3s;
  pointer-events: none;
}

.srail-item:hover {
  color: #FC5207;
  transform: translateX(-3px);
  background: rgba(252, 82, 7, 0.05);
}

.srail-item:hover::before {
  opacity: 1;
}

.srail-item:hover .srail-icon {
  transform: scale(1.12);
}

.srail-item.active {
  background: linear-gradient(135deg, #FC5207, #e44700);
  color: #fff;
  box-shadow:
    0 10px 24px -8px rgba(252, 82, 7, 0.7),
    0 0 0 1px rgba(252, 82, 7, 0.3);
}

.srail-item.active .srail-icon {
  color: #fff;
}

.srail-icon {
  position: relative;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  transition: transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.srail-label {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  line-height: 1;
}

.srail-badge {
  position: absolute;
  top: -4px;
  right: -8px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 99px;
  background: #FC5207;
  color: #fff;
  font-size: 10px;
  font-weight: 800;
  display: grid;
  place-items: center;
  box-shadow: 0 4px 10px -2px rgba(252, 82, 7, 0.8);
  animation: popBadge 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.srail-item.active .srail-badge {
  background: #fff;
  color: #FC5207;
}

/* Live pulse indicator */
.srail-item.pulse .srail-icon::after {
  content: "";
  position: absolute;
  inset: -4px;
  border-radius: 50%;
  border: 2px solid #ef4444;
  opacity: 0;
  animation: pulseRing 2s cubic-bezier(0.2, 0.8, 0.2, 1) infinite;
  pointer-events: none;
}

.srail-item.pulse.active .srail-icon::after {
  border-color: #fff;
}

.srail-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: linear-gradient(135deg, #101828, #344054);
  color: #fff;
  display: grid;
  place-items: center;
  font-weight: 800;
  font-size: 13px;
  letter-spacing: 0.5px;
  margin: 6px auto 0;
  box-shadow: 0 8px 20px -8px rgba(16, 24, 40, 0.5);
  cursor: default;
  transition: transform 0.2s;
}

.srail-avatar:hover {
  transform: scale(1.08);
}

/* Animations */
@keyframes srailIn {
  from { opacity: 0; transform: translate(30px, -50%); }
  to   { opacity: 1; transform: translate(0, -50%); }
}

@keyframes srailSpin {
  to { transform: rotate(360deg); }
}

@keyframes popBadge {
  0% { transform: scale(0.4); opacity: 0; }
  60% { transform: scale(1.15); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

@keyframes pulseRing {
  0%   { opacity: 0.9; transform: scale(0.9); }
  100% { opacity: 0;   transform: scale(1.6); }
}

/* Mobile — bottom dock style */
@media (max-width: 768px) {
  .srail {
    top: auto;
    bottom: 16px;
    left: 50%;
    right: auto;
    transform: translateX(-50%);
    flex-direction: row;
    padding: 8px;
    border-radius: 24px;
    animation: srailInMobile 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .srail-items {
    flex-direction: row;
    gap: 2px;
  }
  .srail-item {
    width: 56px;
    padding: 8px 4px;
  }
  .srail-label {
    font-size: 9px;
  }
  .srail-avatar {
    display: none;
  }
  .srail-item:hover {
    transform: none;
  }
}

@keyframes srailInMobile {
  from { opacity: 0; transform: translate(-50%, 30px); }
  to   { opacity: 1; transform: translate(-50%, 0); }
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  .srail, .srail-glow, .srail-icon, .srail-badge, .srail-item.pulse .srail-icon::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
`;