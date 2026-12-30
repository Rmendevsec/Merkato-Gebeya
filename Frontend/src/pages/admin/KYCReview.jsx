import AccountMenu from "../../components/AccountMenu.jsx";
import { useState } from "react";
import { api, uploadUrl } from "../../api.js";
import { Badge, Btn, Card, Msg, useLoad } from "../../ui.jsx";

export default function AdminKYC() {
  const { data, err, reload } = useLoad(() => api("/admin/kyc/pending"), [], 0);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState("");
  const [err2, setErr2] = useState("");

  const profiles = data?.profiles || [];

  const review = async (kycId, status, rejectionReason) => {
    setBusy(kycId);
    setMsg("");
    setErr2("");
    try {
      await api(`/admin/kyc/${kycId}/review`, {
        method: "PATCH",
        body: { status, rejectionReason },
      });
      setMsg(`KYC ${status.toLowerCase()}`);
      setRejectTarget(null);
      setReason("");
      reload();
    } catch (e) {
      setErr2(e.message || "Review failed");
    } finally {
      setBusy(null);
    }
  };

  return (
    <main className="wrap">
      <header style={{
  display: "flex", justifyContent: "space-between",
  alignItems: "center", marginBottom: 24, gap: 12, flexWrap: "wrap",
}}>
  <div>
    <h1 style={{ margin: 0 }}>KYC Review Queue</h1>
    <p className="muted small" style={{ margin: "4px 0 0" }}>
      Approve or reject pending verifications
    </p>
  </div>
  <AccountMenu />
</header>
      <Msg err={err || err2} ok={msg} />

      {!data && !err && (
        <div className="page-loader"><div className="spinner" /></div>
      )}

      {data && profiles.length === 0 && (
        <Card>
          <p className="muted">✨ All caught up — no pending KYC submissions.</p>
        </Card>
      )}

      <div className="stack">
        {profiles.map((p) => (
          <Card
            key={p.id}
            title={p.fullName}
            right={<Badge s="PENDING" />}
          >
            <div className="line">
              <span>Phone</span>
              <b>{p.user?.phone || "—"}</b>
            </div>
            <div className="line">
              <span>Role</span>
              <b>{p.user?.role}</b>
            </div>
            <div className="line">
              <span>National ID</span>
              <b>{p.nationalIdNumber}</b>
            </div>
            <div className="line">
              <span>Emergency contact</span>
              <b>
                {p.emergencyContactName} ({p.emergencyContactPhone})
              </b>
            </div>
            {p.tinNumber && (
              <div className="line">
                <span>TIN</span>
                <b>{p.tinNumber}</b>
              </div>
            )}
            {p.storeAddress && (
              <div className="line">
                <span>Store</span>
                <b>
                  {p.storeAddress}
                  {p.storeNumber ? ` · ${p.storeNumber}` : ""}
                </b>
              </div>
            )}

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              {p.nationalIdImageUrl && (
                <a
                  href={uploadUrl(p.nationalIdImageUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="b line"
                >
                  📎 National ID
                </a>
              )}
              {p.drivingLicenseUrl && (
                <a
                  href={uploadUrl(p.drivingLicenseUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="b line"
                >
                  📎 License
                </a>
              )}
              {p.tradeLicenseUrl && (
                <a
                  href={uploadUrl(p.tradeLicenseUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="b line"
                >
                  📎 Trade License
                </a>
              )}
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <Btn busy={busy === p.id} onClick={() => review(p.id, "APPROVED")}>
                ✓ Approve
              </Btn>
              <Btn variant="danger" onClick={() => setRejectTarget(p)} disabled={busy === p.id}>
                ✕ Reject
              </Btn>
            </div>
          </Card>
        ))}
      </div>

      {/* Rejection modal */}
      {rejectTarget && (
        <div
          className="scrim2 on"
          onClick={() => {
            setRejectTarget(null);
            setReason("");
          }}
        >
          <div
            className="card2"
            style={{
              position: "fixed",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: "min(440px, 90vw)",
              background: "#fff",
              zIndex: 100,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Reject {rejectTarget.fullName}?</h3>
            <p className="muted small">
              Provide a reason — it will be visible to the applicant.
            </p>
            <label className="f">
              <span>Rejection reason *</span>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. ID photo unclear, license expired…"
              />
            </label>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <Btn
                variant="line"
                onClick={() => {
                  setRejectTarget(null);
                  setReason("");
                }}
              >
                Cancel
              </Btn>
              <Btn
                variant="danger"
                busy={busy === rejectTarget.id}
                disabled={!reason.trim()}
                onClick={() => review(rejectTarget.id, "REJECTED", reason)}
              >
                Confirm Rejection
              </Btn>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}