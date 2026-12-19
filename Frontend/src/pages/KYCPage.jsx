import { useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../auth.jsx";
import { Btn, Card, Field, Msg } from "../ui.jsx";

export default function KYCPage() {
  const { user } = useAuth();
  const [form, setForm] = useState({
    fullName: "",
    nationalIdNumber: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    emergencyContactAddress: "",
    tinNumber: "",
    storeAddress: "",
    storeNumber: "",
  });
  const [files, setFiles] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setF = (k, v) => setFiles((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    setBusy(true);
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => v && fd.append(k, v));
    Object.entries(files).forEach(([k, f]) => f && fd.append(k, f));

    try {
      await api("/kyc/submit", { method: "POST", form: fd });
      setMsg("KYC submitted. An admin will review it shortly.");
    } catch (e2) {
      setErr(e2.message || "Submission failed");
    } finally {
      setBusy(false);
    }
  };

  const isMerchant = user?.role === "MERCHANT";
  const isDriver = user?.role === "DRIVER";

  return (
    <main className="wrap">
      <h1>KYC Verification</h1>
      <p className="muted">
        Submit your documents to get verified as a <strong>{user?.role?.toLowerCase()}</strong>.
        Admin review is usually within 24 hours.
      </p>

      <Card>
        <form onSubmit={submit} className="stack">
          <div className="row">
            <Field
              label="Full name *"
              value={form.fullName}
              onChange={(e) => set("fullName", e.target.value)}
              required
            />
            <Field
              label="National ID number *"
              value={form.nationalIdNumber}
              onChange={(e) => set("nationalIdNumber", e.target.value)}
              required
            />
          </div>

          <div className="row">
            <Field
              label="Emergency contact name *"
              value={form.emergencyContactName}
              onChange={(e) => set("emergencyContactName", e.target.value)}
              required
            />
            <Field
              label="Emergency contact phone *"
              value={form.emergencyContactPhone}
              onChange={(e) => set("emergencyContactPhone", e.target.value)}
              required
            />
          </div>

          <Field
            label="Emergency contact address *"
            value={form.emergencyContactAddress}
            onChange={(e) => set("emergencyContactAddress", e.target.value)}
            required
          />

          {isMerchant && (
            <>
              <Field
                label="TIN number"
                value={form.tinNumber}
                onChange={(e) => set("tinNumber", e.target.value)}
              />
              <Field
                label="Store address"
                value={form.storeAddress}
                onChange={(e) => set("storeAddress", e.target.value)}
              />
              <Field
                label="Store number"
                value={form.storeNumber}
                onChange={(e) => set("storeNumber", e.target.value)}
              />
            </>
          )}

          <label className="f">
            <span>National ID image *</span>
            <input
              type="file"
              accept="image/*"
              required
              onChange={(e) => setF("nationalIdImage", e.target.files?.[0] || null)}
            />
          </label>

          {isDriver && (
            <label className="f">
              <span>Driving license image *</span>
              <input
                type="file"
                accept="image/*"
                required
                onChange={(e) => setF("drivingLicenseImage", e.target.files?.[0] || null)}
              />
            </label>
          )}

          {isMerchant && (
            <label className="f">
              <span>Trade license image *</span>
              <input
                type="file"
                accept="image/*"
                required
                onChange={(e) => setF("tradeLicenseImage", e.target.files?.[0] || null)}
              />
            </label>
          )}

          <Msg err={err} ok={msg} />

          <Btn busy={busy} onClick={submit}>
            Submit KYC
          </Btn>
        </form>
      </Card>
    </main>
  );
}