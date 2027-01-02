import { useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AuthUI from "../auth-ui.jsx";
import { api, homeFor, session } from "../api.js";
import { useAuth } from "../auth.jsx";

const ROLES = [
  ["customer", "Shop"],
  ["merchant", "Sell"],
  ["driver", "Deliver"],
];

export default function AuthPage({ initial = "login" }) {
  const nav = useNavigate();
  const { signIn } = useAuth();
  const [sp] = useSearchParams();

  const [role, setRole] = useState(
    ROLES.some((r) => r[0] === sp.get("role")) ? sp.get("role") : "customer"
  );
  const [mode, setMode] = useState(
    sp.get("mode") === "register" ? "register" : initial
  );

  const roleRef = useRef(role);
  roleRef.current = role;

  const loggedIn = useRef(null);

  /* ---------- Adapter: maps wizard callbacks → backend endpoints ---------- */

  const adapter = useMemo(
    () => ({
      /* Login */
      async login({ id, password }) {
        const data = await api("/auth/login", {
          method: "POST",
          body: { phone: id, password },
          skipAuth: true,
        });
        const user = await signIn(data);
        loggedIn.current = user;
        return user;
      },

      /* Register (customer/driver/merchant) + auto-KYC + vehicle */
      async register(v) {
        const r = roleRef.current;
        const endpoint =
          r === "driver"
            ? "/auth/register/driver"
            : r === "merchant"
            ? "/auth/register/merchant"
            : "/auth/register";

        // 1. Create user account → get tokens
    const data = await api(endpoint, {
  method: "POST",
  body: {
    phone: v.phone,
    email: v.email || undefined,
    password: v.password,
    name: v.name || undefined,
    ...(r === "merchant" && v.storeName ? { storeName: v.storeName } : {}),
  },
  skipAuth: true,
});

        // Store tokens immediately so KYC/vehicle calls are authenticated
        session.set(data);
        const user = await signIn(data);
        loggedIn.current = user;

        // 2. KYC upload (only for driver/merchant, silently ignore failure)
        if (r !== "customer" && v.nationalId) {
          const fd = new FormData();
          fd.append("fullName", v.name);
          fd.append("nationalIdNumber", v.nationalId);
          fd.append("emergencyContactName", v.emergencyName || "N/A");
          fd.append("emergencyContactPhone", v.emergencyPhone || "+251900000000");
          fd.append("emergencyContactAddress", v.emergencyAddress || "Addis Ababa");
          if (v.nationalIdImage) fd.append("nationalIdImage", v.nationalIdImage);
          if (v.drivingLicenseImage) fd.append("drivingLicenseImage", v.drivingLicenseImage);
          if (v.tradeLicenseImage) fd.append("tradeLicenseImage", v.tradeLicenseImage);
          if (v.tinNumber) fd.append("tinNumber", v.tinNumber);
          if (v.storeAddress) fd.append("storeAddress", v.storeAddress);
          if (v.storeName) fd.append("storeNumber", v.storeName);

          try {
            await api("/kyc/submit", { method: "POST", form: fd });
          } catch (e) {
            console.warn("KYC upload failed — user can retry from dashboard:", e.message);
          }
        }

        // 3. Driver vehicle (silently ignore failure)
        if (r === "driver" && v.plateNumber) {
          try {
            await api("/vehicles/add", {
              method: "POST",
              body: {
                type: v.vehicleType || "MOTORCYCLE",
                plateNumber: v.plateNumber,
                make: v.make || "Unknown",
                model: v.model || "Unknown",
                year: parseInt(v.year || "2020", 10),
              },
            });
          } catch (e) {
            console.warn("Vehicle registration failed — can be added later:", e.message);
          }
        }

        return user;
      },

// Inside the adapter useMemo, replace the placeholder methods:

async sendCode(contact) {
  const data = await api("/password-reset/request", {
    method: "POST",
    body: { contact },
    skipAuth: true,
  });
  // In dev, backend returns devCode — show it so you can test
  if (data.devCode) {
    console.log("DEV RESET CODE:", data.devCode);
  }
  return data;
},

async verify({ contact, code }) {
  const data = await api("/password-reset/verify", {
    method: "POST",
    body: { contact, code },
    skipAuth: true,
  });
  return data;
},

async resetPassword({ contact, code, newPassword }) {
  const data = await api("/password-reset/reset", {
    method: "POST",
    body: { contact, code, newPassword },
    skipAuth: true,
  });
  return data;
},

async resend(contact) {
  return this.sendCode(contact);
},
    }),
    [signIn]
  );

  /* ---------- On successful login/register → redirect by role ---------- */

  const onSuccess = () => {
    if (loggedIn.current) {
      nav(homeFor(loggedIn.current.role), { replace: true });
    }
  };

  /* ---------- Role picker (only shown in register mode) ---------- */

  const rolePicker =
    mode === "register" ? (
      <div className="role-pick">
        <small>Join as</small>
        {ROLES.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={role === key ? "on" : ""}
            onClick={() => setRole(key)}
          >
            {label}
          </button>
        ))}
      </div>
    ) : null;

  return (
    <AuthUI
      api={adapter}
      initial={mode}
      onSuccess={onSuccess}
      onModeChange={setMode}
      role={role}
      rolePicker={rolePicker}
    />
  );
}