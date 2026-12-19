import { useState } from "react";

/* ---------- Validation rules ---------- */

const RULES = {
  name: (v) => (v.trim().length >= 2 ? "" : "Please enter your full name"),
  phone: (v) =>
    /^(\+?251|0)?9\d{8}$/.test(v.replace(/[\s-]/g, ""))
      ? ""
      : "Use a valid Ethiopian number (+251 9XX XXX XXX)",
  email: (v) => (!v ? "" : /^\S+@\S+\.\S+$/.test(v) ? "" : "Enter a valid email"),
  password: (v) => (v.length >= 8 ? "" : "Use at least 8 characters"),
  nationalId: (v) => (v.trim().length >= 5 ? "" : "Enter your National ID number"),
  emergencyName: (v) => (v.trim().length >= 2 ? "" : "Enter emergency contact name"),
  emergencyPhone: (v) =>
    /^(\+?251|0)?9\d{8}$/.test(v.replace(/[\s-]/g, "")) ? "" : "Enter a valid phone",
  emergencyAddress: (v) => (v.trim().length >= 3 ? "" : "Enter address"),
  plateNumber: (v) => (v.trim().length >= 3 ? "" : "Enter plate number"),
  make: (v) => (v.trim().length >= 2 ? "" : "Enter make"),
  model: (v) => (v.trim().length >= 1 ? "" : "Enter model"),
  year: (v) => (/^\d{4}$/.test(v) && Number(v) >= 1990 ? "" : "Enter a valid year"),
  tinNumber: (v) => (v.trim().length >= 5 ? "" : "Enter TIN number"),
  storeName: (v) => (v.trim().length >= 2 ? "" : "Enter store name"),
  storeAddress: (v) => (v.trim().length >= 3 ? "" : "Enter store address"),
};

const BLANK = {
  name: "", phone: "", email: "", password: "",
  nationalId: "", emergencyName: "", emergencyPhone: "", emergencyAddress: "",
  vehicleType: "MOTORCYCLE", plateNumber: "", make: "", model: "", year: "",
  storeName: "", tinNumber: "", storeAddress: "",
};

const BLANK_FILES = {
  nationalIdImage: null,
  drivingLicenseImage: null,
  tradeLicenseImage: null,
};

/* ---------- Main wizard ---------- */

export default function RegisterFlow({ api, role = "customer", go, onSuccess }) {
  const isCustomer = role === "customer";
  const totalSteps = isCustomer ? 1 : 3; // customer = 1 step; others = 3 steps

  const [step, setStep] = useState(1);
  const [state, setState] = useState("idle");
  const [shake, setShake] = useState(false);
  const [apiErr, setApiErr] = useState("");

  const [vals, setVals] = useState(BLANK);
  const [files, setFiles] = useState(BLANK_FILES);
  const [errs, setErrs] = useState({});

  const setV = (k, v) => setVals((s) => ({ ...s, [k]: v }));
  const setF = (k, v) => setFiles((s) => ({ ...s, [k]: v }));

  const shakeForm = () => {
    setShake(true);
    setTimeout(() => setShake(false), 500);
  };

  /* ---------- Step 1: account basics ---------- */

  const submitStep1 = async (e) => {
    e.preventDefault();
    setApiErr("");
    const e1 = {
      name: RULES.name(vals.name),
      phone: RULES.phone(vals.phone),
      email: RULES.email(vals.email),
      password: RULES.password(vals.password),
    };
    setErrs(e1);
    if (Object.values(e1).some(Boolean)) {
      shakeForm();
      return;
    }
    if (isCustomer) {
      // customers only need one step
      await submitAll();
    } else {
      setStep(2);
    }
  };

  /* ---------- Step 2: KYC ---------- */

  const submitStep2 = (e) => {
    e.preventDefault();
    setApiErr("");
    const e2 = {
      nationalId: RULES.nationalId(vals.nationalId),
      emergencyName: RULES.emergencyName(vals.emergencyName),
      emergencyPhone: RULES.emergencyPhone(vals.emergencyPhone),
      emergencyAddress: RULES.emergencyAddress(vals.emergencyAddress),
      nationalIdImage: !files.nationalIdImage ? "Upload your National ID" : "",
    };
    if (role === "driver") {
      e2.drivingLicenseImage = !files.drivingLicenseImage ? "Upload driving license" : "";
    }
    if (role === "merchant") {
      e2.tradeLicenseImage = !files.tradeLicenseImage ? "Upload trade license" : "";
    }
    setErrs(e2);
    if (Object.values(e2).some(Boolean)) {
      shakeForm();
      return;
    }
    setStep(3);
  };

  /* ---------- Step 3: role-specific ---------- */

  const submitStep3 = async (e) => {
    e.preventDefault();
    setApiErr("");
    const e3 = {};
    if (role === "driver") {
      e3.plateNumber = RULES.plateNumber(vals.plateNumber);
      e3.make = RULES.make(vals.make);
      e3.model = RULES.model(vals.model);
      e3.year = RULES.year(vals.year);
    }
    if (role === "merchant") {
      e3.storeName = RULES.storeName(vals.storeName);
      e3.tinNumber = RULES.tinNumber(vals.tinNumber);
      e3.storeAddress = RULES.storeAddress(vals.storeAddress);
    }
    setErrs(e3);
    if (Object.values(e3).some(Boolean)) {
      shakeForm();
      return;
    }
    await submitAll();
  };

  /* ---------- Final submit ---------- */

  const submitAll = async () => {
    setState("loading");
    setApiErr("");
    try {
      await api.register({ ...vals, ...files, role });
      setState("done");
      setTimeout(() => onSuccess?.(), 1000);
    } catch (err) {
      setState("idle");
      setApiErr(err.message || "Registration failed. Please try again.");
      shakeForm();
    }
  };

  /* ---------- Render ---------- */

  return (
    <div className={shake ? "shake" : ""}>
      {totalSteps > 1 && (
        <div className="wizard-dots rise" style={{ "--i": 0 }}>
          {Array.from({ length: totalSteps }, (_, i) => i + 1).map((n) => (
            <span
              key={n}
              className={step === n ? "on" : step > n ? "done" : ""}
            />
          ))}
        </div>
      )}

      {step === 1 && (
        <form onSubmit={submitStep1} noValidate>
          <TextField
            label="Full name"
            value={vals.name}
            onChange={(v) => setV("name", v)}
            onBlur={() => setErrs({ ...errs, name: RULES.name(vals.name) })}
            error={errs.name}
            placeholder="Enter your full name"
            i={2}
            autoComplete="name"
          />
          <TextField
            label="Phone number"
            value={vals.phone}
            onChange={(v) => setV("phone", v)}
            onBlur={() => setErrs({ ...errs, phone: RULES.phone(vals.phone) })}
            error={errs.phone}
            placeholder="+251 9XX XXX XXX"
            i={3}
            autoComplete="tel"
          />
          <div className="grid2 rise" style={{ "--i": 4 }}>
            <TextField
              label="Password"
              type="password"
              value={vals.password}
              onChange={(v) => setV("password", v)}
              onBlur={() => setErrs({ ...errs, password: RULES.password(vals.password) })}
              error={errs.password}
              placeholder="Min 8 characters"
              autoComplete="new-password"
            />
            <TextField
              label="Email (optional)"
              type="email"
              value={vals.email}
              onChange={(v) => setV("email", v)}
              onBlur={() => setErrs({ ...errs, email: RULES.email(vals.email) })}
              error={errs.email}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>

          {apiErr && <p className="err form-err">{apiErr}</p>}

          <div className="rise" style={{ "--i": 6, marginTop: 34 }}>
            <button
              type="submit"
              className={`cta ${state}`}
              disabled={state !== "idle"}
            >
              {state === "loading" ? (
                <i className="spin" />
              ) : state === "done" ? (
                "✓ Done!"
              ) : isCustomer ? (
                "Create Account"
              ) : (
                "Next →"
              )}
            </button>
          </div>

          <p className="switch rise" style={{ "--i": 10 }}>
            Already have an account?{" "}
            <button type="button" onClick={() => go("login")}>
              Login
            </button>
          </p>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={submitStep2} noValidate>
          <TextField
            label="National ID number"
            value={vals.nationalId}
            onChange={(v) => setV("nationalId", v)}
            onBlur={() => setErrs({ ...errs, nationalId: RULES.nationalId(vals.nationalId) })}
            error={errs.nationalId}
            placeholder="Enter your ID number"
            i={1}
          />

          <FileUpload
            label="National ID image"
            file={files.nationalIdImage}
            onChange={(f) => {
              setF("nationalIdImage", f);
              setErrs({ ...errs, nationalIdImage: "" });
            }}
            error={errs.nationalIdImage}
            i={2}
          />

          {role === "driver" && (
            <FileUpload
              label="Driving license"
              file={files.drivingLicenseImage}
              onChange={(f) => {
                setF("drivingLicenseImage", f);
                setErrs({ ...errs, drivingLicenseImage: "" });
              }}
              error={errs.drivingLicenseImage}
              i={3}
            />
          )}

          {role === "merchant" && (
            <FileUpload
              label="Trade license"
              file={files.tradeLicenseImage}
              onChange={(f) => {
                setF("tradeLicenseImage", f);
                setErrs({ ...errs, tradeLicenseImage: "" });
              }}
              error={errs.tradeLicenseImage}
              i={3}
            />
          )}

          <div className="grid2 rise" style={{ "--i": 4, marginTop: 8 }}>
            <TextField
              label="Emergency contact name"
              value={vals.emergencyName}
              onChange={(v) => setV("emergencyName", v)}
              onBlur={() => setErrs({ ...errs, emergencyName: RULES.emergencyName(vals.emergencyName) })}
              error={errs.emergencyName}
              placeholder="Contact name"
            />
            <TextField
              label="Emergency phone"
              value={vals.emergencyPhone}
              onChange={(v) => setV("emergencyPhone", v)}
              onBlur={() => setErrs({ ...errs, emergencyPhone: RULES.emergencyPhone(vals.emergencyPhone) })}
              error={errs.emergencyPhone}
              placeholder="+251..."
            />
          </div>

          <TextField
            label="Emergency address"
            value={vals.emergencyAddress}
            onChange={(v) => setV("emergencyAddress", v)}
            onBlur={() => setErrs({ ...errs, emergencyAddress: RULES.emergencyAddress(vals.emergencyAddress) })}
            error={errs.emergencyAddress}
            placeholder="Address"
            i={5}
          />

          {apiErr && <p className="err form-err">{apiErr}</p>}

          <div
            className="rise"
            style={{ "--i": 6, marginTop: 34, display: "flex", gap: 12 }}
          >
            <button
              type="button"
              className="cta"
              style={{
                flex: 1,
                background: "#fff",
                color: "var(--o)",
                border: "1.5px solid var(--o)",
                boxShadow: "none",
              }}
              onClick={() => setStep(1)}
            >
              ← Back
            </button>
            <button type="submit" className="cta" style={{ flex: 2 }}>
              Next →
            </button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={submitStep3} noValidate>
          {role === "driver" && (
            <>
              <div className="field rise" style={{ "--i": 1 }}>
                <label>Vehicle type</label>
                <div className="inp">
                  <select
                    value={vals.vehicleType}
                    onChange={(e) => setV("vehicleType", e.target.value)}
                    style={{
                      width: "100%",
                      height: 48,
                      borderRadius: 10,
                      border: "none",
                      background: "#f4f4f2",
                      padding: "0 16px",
                      fontSize: 14,
                      outline: "none",
                    }}
                  >
                    <option value="BICYCLE">Bicycle</option>
                    <option value="MOTORCYCLE">Motorcycle</option>
                    <option value="CAR">Car</option>
                    <option value="TRUCK">Truck</option>
                  </select>
                </div>
              </div>
              <div className="grid2 rise" style={{ "--i": 2 }}>
                <TextField
                  label="Plate number"
                  value={vals.plateNumber}
                  onChange={(v) => setV("plateNumber", v)}
                  onBlur={() => setErrs({ ...errs, plateNumber: RULES.plateNumber(vals.plateNumber) })}
                  error={errs.plateNumber}
                  placeholder="AA-12345"
                />
                <TextField
                  label="Make"
                  value={vals.make}
                  onChange={(v) => setV("make", v)}
                  onBlur={() => setErrs({ ...errs, make: RULES.make(vals.make) })}
                  error={errs.make}
                  placeholder="Toyota"
                />
                <TextField
                  label="Model"
                  value={vals.model}
                  onChange={(v) => setV("model", v)}
                  onBlur={() => setErrs({ ...errs, model: RULES.model(vals.model) })}
                  error={errs.model}
                  placeholder="Corolla"
                />
                <TextField
                  label="Year"
                  value={vals.year}
                  onChange={(v) => setV("year", v)}
                  onBlur={() => setErrs({ ...errs, year: RULES.year(vals.year) })}
                  error={errs.year}
                  placeholder="2020"
                />
              </div>
            </>
          )}

          {role === "merchant" && (
            <>
              <TextField
                label="Store name"
                value={vals.storeName}
                onChange={(v) => setV("storeName", v)}
                onBlur={() => setErrs({ ...errs, storeName: RULES.storeName(vals.storeName) })}
                error={errs.storeName}
                placeholder="My Store"
                i={1}
              />
              <TextField
                label="TIN number"
                value={vals.tinNumber}
                onChange={(v) => setV("tinNumber", v)}
                onBlur={() => setErrs({ ...errs, tinNumber: RULES.tinNumber(vals.tinNumber) })}
                error={errs.tinNumber}
                placeholder="1234567890"
                i={2}
              />
              <TextField
                label="Store address"
                value={vals.storeAddress}
                onChange={(v) => setV("storeAddress", v)}
                onBlur={() => setErrs({ ...errs, storeAddress: RULES.storeAddress(vals.storeAddress) })}
                error={errs.storeAddress}
                placeholder="Bole, Addis Ababa"
                i={3}
              />
            </>
          )}

          {apiErr && <p className="err form-err">{apiErr}</p>}

          <div
            className="rise"
            style={{ "--i": 7, marginTop: 34, display: "flex", gap: 12 }}
          >
            <button
              type="button"
              className="cta"
              style={{
                flex: 1,
                background: "#fff",
                color: "var(--o)",
                border: "1.5px solid var(--o)",
                boxShadow: "none",
              }}
              onClick={() => setStep(2)}
            >
              ← Back
            </button>
            <button
              type="submit"
              className={`cta ${state}`}
              disabled={state !== "idle"}
              style={{ flex: 2 }}
            >
              {state === "loading" ? (
                <i className="spin" />
              ) : state === "done" ? (
                "✓ Done!"
              ) : (
                "Finish"
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

/* ---------- Small helpers ---------- */

function TextField({ label, type = "text", value, onChange, onBlur, error, placeholder, i = 0, autoComplete }) {
  const [show, setShow] = useState(false);
  const isPw = type === "password";
  return (
    <div className="field rise" style={{ "--i": i }}>
      <label>{label}</label>
      <div className={`inp ${error ? "bad" : ""}`}>
        <input
          type={isPw && show ? "text" : type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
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
      {error && <p className="err">{error}</p>}
    </div>
  );
}

function FileUpload({ label, file, onChange, error, i = 0 }) {
  return (
    <div className="field rise" style={{ "--i": i }}>
      <label>{label}</label>
      <label className={`file-drop ${error ? "bad" : ""} ${file ? "has-file" : ""}`}>
        <input
          type="file"
          accept="image/*"
          onChange={(e) => onChange(e.target.files?.[0] || null)}
          hidden
        />
        {file ? (
          <div className="file-preview">
            <div className="file-icon">📎</div>
            <div className="file-meta">
              <b>{file.name}</b>
              <small>Click to change</small>
            </div>
            <span className="file-check">✓</span>
          </div>
        ) : (
          <div className="file-empty">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
            </svg>
            <span>Click to upload an image</span>
            <small>JPG, PNG · max 5MB</small>
          </div>
        )}
      </label>
      {error && <p className="err">{error}</p>}
    </div>
  );
}