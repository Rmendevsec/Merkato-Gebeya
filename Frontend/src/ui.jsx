import { useCallback, useEffect, useState } from "react";

export function useLoad(fn, deps = [], poll = 0) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const run = useCallback(async () => {
    try {
      setData(await fn());
      setErr("");
    } catch (e) {
      setErr(e.message);
    }
  }, deps);
  useEffect(() => {
    run();
    if (!poll) return undefined;
    const t = setInterval(run, poll);
    return () => clearInterval(t);
  }, [run, poll]);
  return { data, err, reload: run };
}

export const Btn = ({ variant = "solid", busy, children, ...p }) => (
  <button
    type="button"
    {...p}
    className={`b ${variant} ${p.className || ""}`}
    disabled={busy || p.disabled}
  >
    {busy ? "…" : children}
  </button>
);

export const Field = ({ label, error, children, ...p }) => (
  <label className="f">
    <span>{label}</span>
    {children || <input {...p} />}
    {error && <em>{error}</em>}
  </label>
);

export const Badge = ({ s }) => (
  <span className={`badge s-${String(s).toLowerCase()}`}>
    {String(s).replaceAll("_", " ")}
  </span>
);

export const Card = ({ title, right, children, className = "" }) => (
  <section className={`card2 ${className}`}>
    {(title || right) && (
      <header>
        <h3>{title}</h3>
        {right}
      </header>
    )}
    {children}
  </section>
);

export const Msg = ({ err, ok }) =>
  err ? (
    <p className="msg bad" role="alert">
      {err}
    </p>
  ) : ok ? (
    <p className="msg good">{ok}</p>
  ) : null;

export const Stars = ({ value, onChange }) => (
  <span className="stars">
    {[1, 2, 3, 4, 5].map((n) => (
      <button
        key={n}
        type="button"
        aria-label={`${n} stars`}
        className={n <= value ? "on" : ""}
        onClick={() => onChange(n)}
      >
        ★
      </button>
    ))}
  </span>
);

export function getPosition() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation)
      return rej(new Error("Location is not available on this device"));
    navigator.geolocation.getCurrentPosition(
      (p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => rej(new Error("Location permission denied")),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}

export const ADDIS = { lat: 9.0108, lng: 38.7613 };