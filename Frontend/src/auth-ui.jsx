import { useState } from "react";
import { LoginForm, ForgotForm, VerifyForm } from "./login-flow.jsx";
import RegisterFlow from "./register-flow.jsx";

const COPY = {
  login: {
    title: "Welcome back",
    sub: "Login to continue your shopping journey",
    h: ["Back to your account", "and make your life", "simple again"],
  },
  register: {
    title: "Create your account",
    sub: "Create an account to start using Merkato",
    h: ["Simplify your", "shopping experience", "with us"],
  },
  forgot: {
    title: "Forgot your password?",
    sub: "Enter the phone number linked to your account.",
    h: ["Don't worry if you", "forgot your password"],
  },
  verify: {
    title: "Verify your account",
    sub: "Enter the 6-digit code we sent to your phone",
    h: ["Verify your identity", "to secure your account"],
  },
};

const TAGLINE =
  "Shop simply and get ready for the future — make your life easy.";

const Arcs = ({ cls }) => (
  <svg className={`arcs ${cls}`} viewBox="0 0 300 300" aria-hidden="true">
    <defs>
      <filter id={"s" + cls}>
        <feGaussianBlur stdDeviation="1.8" />
      </filter>
    </defs>
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <circle
        key={i}
        cx="150"
        cy="150"
        r={64 + i * 13}
        fill="none"
        stroke="#fff"
        strokeOpacity={0.55 - i * 0.08}
        strokeWidth="9"
        filter={`url(#s${cls})`}
      />
    ))}
  </svg>
);

/**
 * Unified auth shell.
 * @param {object} api - adapter object with login/register/etc methods
 * @param {string} initial - starting mode: "login" | "register" | "forgot" | "verify"
 * @param {function} onSuccess - called after successful login/register
 * @param {function} onModeChange - called whenever internal mode changes
 * @param {string} role - current signup role (customer/merchant/driver)
 * @param {JSX.Element} rolePicker - optional role selector to render above form
 */
export default function AuthUI({
  api,
  initial = "login",
  onSuccess,
  onModeChange,
  role = "customer",
  rolePicker = null,
}) {
  const [mode, setMode] = useState(initial);
  const [contactInfo, setContactInfo] = useState("");

  const go = (m) => {
    setMode(m);
    onModeChange?.(m);
  };

  const c = COPY[mode] || COPY.login;

  const renderForm = () => {
    switch (mode) {
      case "login":
        return (
          <LoginForm api={api} go={go} onSuccess={onSuccess} />
        );
      case "register":
        return (
          <RegisterFlow
            api={api}
            role={role}
            go={go}
            onSuccess={onSuccess}
          />
        );
      case "forgot":
        return (
          <ForgotForm
            api={api}
            go={go}
            onSuccess={(contact) => {
              setContactInfo(contact);
              go("verify");
            }}
          />
        );
      case "verify":
        return (
          <VerifyForm
            api={api}
            go={go}
            contactInfo={contactInfo}
            onSuccess={onSuccess}
          />
        );
      default:
        return null;
    }
  };

  return (
    <main className="au">
      <section className="pane">
        {rolePicker}
        <div
          className={`card ${mode === "register" ? "register" : "login"}`}
          key={mode}
        >
          <BrandLogo />

          <h1 className="rise" style={{ "--i": 0 }}>
            {c.title}
          </h1>
          <p className="sub rise" style={{ "--i": 1 }}>
            {c.sub}
          </p>
          {renderForm()}
        </div>
      </section>
      <aside className="side">
        <Arcs cls="a1" />
        <Arcs cls="a2" />
        <div className="copy" key={mode}>
          <h2>
            {c.h.map((line, i) => (
              <span className="line" key={line}>
                <span style={{ "--i": i }}>{line}</span>
              </span>
            ))}
          </h2>
          <p>{TAGLINE}</p>
        </div>
        <a
          className="terms"
          href="#terms"
          onClick={(e) => e.preventDefault()}
        >
          Terms and privacy
        </a>
      </aside>
    </main>
  );
}

/* Inline brand SVG — replaces the external .png */
function BrandLogo() {
  return (
    <svg
      className="logo"
      width="104"
      height="112"
      viewBox="0 0 104 112"
      role="img"
      aria-label="Merkato Gebeya"
    >
      <g
        fill="none"
        stroke="#FF5208"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="52" cy="17" r="10" strokeWidth="6" />
        <path d="M52 29L47 60M52 36L74 40L84 37M52 36L32 47L27 52M47 60L35 82M47 60L62 70L71 81" />
      </g>
      <g fill="#fff" stroke="#222" strokeWidth="1.4">
        <rect x="22" y="52" width="11" height="9" rx="2" />
        <rect x="82" y="38" width="11" height="9" rx="2" />
      </g>
      <text
        x="52"
        y="103"
        textAnchor="middle"
        fontSize="14"
        fontWeight="700"
        fontFamily="'Plus Jakarta Sans', sans-serif"
      >
        <tspan fill="#FF5208">Merkato</tspan>
        <tspan fill="#111"> Gebeya</tspan>
      </text>
    </svg>
  );
}