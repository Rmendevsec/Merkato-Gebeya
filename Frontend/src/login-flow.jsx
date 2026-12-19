import { useRef, useState } from "react";

/* ---------- Shared field helpers ---------- */

const PHONE_RE = /^(\+?251|0)?9\d{8}$/;
const MAIL_RE = /^\S+@\S+\.\S+$/;
const clean = (v) => String(v || "").replace(/[\s-]/g, "");

function Field({ label, id, type = "text", value, onChange, error, placeholder, i = 0, autoComplete }) {
  const [show, setShow] = useState(false);
  const isPw = type === "password";
  return (
    <div className="field rise" style={{ "--i": i }}>
      <label htmlFor={id}>{label}</label>
      <div className={`inp ${error ? "bad" : ""}`}>
        <input
          id={id}
          name={id}
          type={isPw && show ? "text" : type}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
        />
        {isPw && (
          <button
            type="button"
            className="eye"
            aria-label={show ? "Hide password" : "Show password"}
            onClick={() => setShow((s) => !s)}
          >
            {show ? "🙈" : "👁"}
          </button>
        )}
      </div>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/* ---------- LoginForm ---------- */

export function LoginForm({ api, go, onSuccess }) {
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [errs, setErrs] = useState({});
  const [state, setState] = useState("idle");
  const [apiErr, setApiErr] = useState("");

  const validate = () => {
    const e = {};
    const v = id.trim();
    if (!MAIL_RE.test(v) && !PHONE_RE.test(clean(v))) {
      e.id = "Enter a valid phone number or email";
    }
    if (!password) e.password = "Enter your password";
    setErrs(e);
    return !Object.keys(e).length;
  };

  const submit = async (e) => {
    e.preventDefault();
    setApiErr("");
    if (!validate()) return;
    setState("loading");
    try {
      await api.login({ id: id.trim(), password });
      setState("done");
      onSuccess?.();
    } catch (err) {
      setState("idle");
      setApiErr(err.message || "Login failed. Please try again.");
    }
  };

  return (
    <>
      <form onSubmit={submit} noValidate>
        <Field
          label="Phone number or email"
          id="login-id"
          type="text"
          value={id}
          onChange={setId}
          error={errs.id}
          placeholder="+251 9XX XXX XXX or email"
          i={2}
          autoComplete="username"
        />
        <Field
          label="Password"
          id="login-password"
          type="password"
          value={password}
          onChange={setPassword}
          error={errs.password}
          placeholder="Enter your password"
          i={3}
          autoComplete="current-password"
        />
        <div className="row rise" style={{ "--i": 4, display: "flex", justifyContent: "space-between", alignItems: "center", margin: "2px 0 24px" }}>
          <label className="chk" style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
            <input type="checkbox" /> Remember me
          </label>
          <button type="button" className="link" onClick={() => go("forgot")}>
            Forgot Password?
          </button>
        </div>
        {apiErr && <p className="err form-err">{apiErr}</p>}
        <div className="rise" style={{ "--i": 5 }}>
          <button
            type="submit"
            className={`cta ${state}`}
            disabled={state !== "idle"}
          >
            {state === "loading" ? <i className="spin" /> : state === "done" ? "✓ Welcome back!" : "Login"}
          </button>
        </div>
      </form>
      <p className="switch rise" style={{ "--i": 10 }}>
        New to Merkato Gebeya?{" "}
        <button type="button" onClick={() => go("register")}>
          Create Account
        </button>
      </p>
    </>
  );
}

/* ---------- ForgotForm ---------- */

export function ForgotForm({ api, go, onSuccess }) {
  const [contact, setContact] = useState("");
  const [err, setErr] = useState("");
  const [state, setState] = useState("idle");

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    const v = contact.trim();
    if (!MAIL_RE.test(v) && !PHONE_RE.test(clean(v))) {
      setErr("Enter a valid phone or email");
      return;
    }
    setState("loading");
    try {
      if (api.sendCode) {
        await api.sendCode(v);
      }
      setState("done");
      setTimeout(() => {
        onSuccess?.(v);
      }, 800);
    } catch (e2) {
      setState("idle");
      setErr(e2.message || "Could not send code. Please try again.");
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <Field
        label="Phone number or email"
        id="forgot-contact"
        type="text"
        value={contact}
        onChange={setContact}
        error={err}
        placeholder="Enter your registered contact"
        i={2}
        autoComplete="username"
      />
      <div className="row rise" style={{ "--i": 4, justifyContent: "center", margin: "2px 0 24px" }}>
        <button
          type="button"
          className="link"
          style={{ color: "#555" }}
          onClick={() => go("login")}
        >
          Back to Login
        </button>
      </div>
      <div className="rise" style={{ "--i": 5 }}>
        <button
          type="submit"
          className={`cta ${state}`}
          disabled={state !== "idle"}
        >
          {state === "loading" ? <i className="spin" /> : state === "done" ? "✓ Code Sent!" : "Send Verification Code"}
        </button>
      </div>
    </form>
  );
}

/* ---------- VerifyForm ---------- */

export function VerifyForm({ api, go, contactInfo, onSuccess }) {
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [err, setErr] = useState("");
  const [state, setState] = useState("idle");
  const refs = useRef([]);

  const setDigit = (i, v) => {
    if (isNaN(v)) return;
    const next = [...otp];
    next[i] = v.slice(-1);
    setOtp(next);
    if (v && i < 5) refs.current[i + 1]?.focus();
  };

  const onKey = (i, e) => {
    if (e.key === "Backspace" && !otp[i] && i > 0) {
      refs.current[i - 1]?.focus();
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    const code = otp.join("");
    if (code.length !== 6) {
      setErr("Enter the full 6-digit code");
      return;
    }
    setState("loading");
    try {
      if (api.verify) {
        await api.verify({ contact: contactInfo, code });
      }
      setState("done");
      setTimeout(() => onSuccess?.(), 800);
    } catch (e2) {
      setState("idle");
      setErr(e2.message || "Invalid code. Please try again.");
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <div
        className="rise"
        style={{ textAlign: "center", marginBottom: 24, fontSize: 14, color: "#666" }}
      >
        Enter code sent to <strong>{contactInfo || "your phone"}</strong>
      </div>
      <div className="otp rise">
        {otp.map((d, i) => (
          <input
            key={i}
            ref={(el) => (refs.current[i] = el)}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={d}
            aria-label={`Digit ${i + 1}`}
            className={d ? "fill" : ""}
            onChange={(e) => setDigit(i, e.target.value)}
            onKeyDown={(e) => onKey(i, e)}
          />
        ))}
      </div>
      {err && <p className="err otp-err">{err}</p>}
      <div className="rise" style={{ marginTop: 24 }}>
        <button
          type="submit"
          className={`cta ${state}`}
          disabled={state !== "idle"}
        >
          {state === "loading" ? <i className="spin" /> : state === "done" ? "✓ Verified!" : "Verify Code"}
        </button>
      </div>
      <div className="resend rise">
        Didn't get the code?{" "}
        <button type="button" onClick={() => api.resend?.(contactInfo)}>
          Resend
        </button>
      </div>
      <div className="back rise">
        <button type="button" onClick={() => go("forgot")}>
          ← Edit details
        </button>
      </div>
    </form>
  );
}