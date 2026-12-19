import AdminUsers from "./pages/admin/Users.jsx";
import { Routes, Route, Navigate } from "react-router-dom";
import { RequireRole, useAuth } from "./auth.jsx";
import { homeFor } from "./api.js";
import Navbar from "./components/Navbar.jsx";

import AuthPage from "./pages/AuthPage.jsx";
import Shop from "./pages/Shop.jsx";
import Checkout from "./pages/Checkout.jsx";
import MyOrders from "./pages/MyOrders.jsx";
import OrderDetail from "./pages/OrderDetail.jsx";
import Merchant from "./pages/Merchant.jsx";
import Driver from "./pages/Driver.jsx";
import KYCPage from "./pages/KYCPage.jsx";
import AdminDashboard from "./pages/admin/Dashboard.jsx";
import AdminKYC from "./pages/admin/KYCReview.jsx";

function Home() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="page-loader"><div className="spinner" /></div>;
  return <Navigate to={user ? homeFor(user.role) : "/shop"} replace />;
}

export default function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/login" element={<Navigate to="/auth" replace />} />
        <Route path="/register" element={<Navigate to="/auth?mode=register" replace />} />

        {/* Public store */}
        <Route path="/shop" element={<Shop />} />

        {/* Customer */}
        <Route
          path="/checkout"
          element={
            <RequireRole roles={["CUSTOMER"]}>
              <Checkout />
            </RequireRole>
          }
        />
        <Route
          path="/my-orders"
          element={
            <RequireRole roles={["CUSTOMER"]}>
              <MyOrders />
            </RequireRole>
          }
        />
        <Route
          path="/orders/:id"
          element={
            <RequireRole roles={["CUSTOMER", "ADMIN"]}>
              <OrderDetail />
            </RequireRole>
          }
        />

        {/* Merchant */}
        <Route
          path="/merchant"
          element={
            <RequireRole roles={["MERCHANT"]}>
              <Merchant />
            </RequireRole>
          }
        />

        {/* Driver */}
        <Route
          path="/driver"
          element={
            <RequireRole roles={["DRIVER"]}>
              <Driver />
            </RequireRole>
          }
        />

        {/* KYC (driver + merchant) */}
        <Route
          path="/kyc"
          element={
            <RequireRole roles={["DRIVER", "MERCHANT"]}>
              <KYCPage />
            </RequireRole>
          }
        />

        {/* Admin */}
        <Route
          path="/admin"
          element={
            <RequireRole roles={["ADMIN"]}>
              <AdminDashboard />
            </RequireRole>
          }
        />
        <Route
          path="/admin/kyc"
          element={
            <RequireRole roles={["ADMIN"]}>
              <AdminKYC />
            </RequireRole>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
        <Route
  path="/admin/users"
  element={
    <RequireRole roles={["ADMIN"]}>
      <AdminUsers />
    </RequireRole>
  }
/>
      </Routes>
    </>
  );
}