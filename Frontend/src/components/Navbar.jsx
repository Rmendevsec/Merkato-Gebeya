import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { useCart } from "../cart.jsx";

const LINKS = {
  CUSTOMER: [
    { to: "/shop", label: "Shop" },
    { to: "/feed", label: "🎬 Feed" },          // ← NEW
    { to: "/live", label: "🔴 Live" },
    { to: "/my-orders", label: "My Orders" },
  ],
  MERCHANT: [
    { to: "/merchant", label: "Dashboard" },
    { to: "/merchant/videos", label: "Videos" },
    { to: "/merchant/live", label: "Go Live" },
    { to: "/kyc", label: "KYC" },
  ],
  DRIVER: [
    { to: "/driver", label: "Dashboard" },
    { to: "/kyc", label: "KYC" },
  ],
  ADMIN: [
    { to: "/admin", label: "Dashboard" },
    { to: "/admin/kyc", label: "KYC Review" },
    { to: "/admin/users", label: "Users" },
  ],
};

// Guest links:

export default function Navbar() {
  const { user, signOut } = useAuth();
  const { count } = useCart();
  const nav = useNavigate();

const links = user
  ? LINKS[user.role] || []
  : [
      { to: "/shop", label: "Shop" },
      { to: "/feed", label: "🎬 Feed" },         // ← NEW
      { to: "/live", label: "🔴 Live" },
    ];
  return (
    <header className="top">
      <Link to="/" className="brand2">
        <span>M</span> Merkato
      </Link>
      <nav>
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} className={({ isActive }) => (isActive ? "active" : "")}>
            {l.label}
          </NavLink>
        ))}
      </nav>
      <div className="tools">
        {user?.role === "CUSTOMER" && (
          <Link to="/checkout" className="cartb" aria-label={`Cart, ${count} items`}>
            🛒
            {count > 0 && <b>{count}</b>}
          </Link>
        )}
        {user ? (
          <>
            <span className="muted small" style={{ display: "inline-flex", gap: 6 }}>
              <strong>{user.role}</strong> · {user.phone}
            </span>
            <button className="b line" onClick={signOut}>
              Logout
            </button>
          </>
        ) : (
          <Link to="/auth" className="b">
            Login
          </Link>
        )}
      </div>
    </header>
  );
}