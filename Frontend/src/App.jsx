import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { RequireRole } from "./auth.jsx";
import SideDock from "./components/SideRail.jsx";

// Pages
import Home from "./pages/Homepage.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import Shop from "./pages/Shop.jsx";
import ProductDetail from "./pages/ProductDetail.jsx";
import MerchantStore from "./pages/MerchantStore.jsx";
import VideoFeed from "./pages/VideoFeed.jsx";
import LiveStreams from "./pages/LiveStreams.jsx";
import LiveWatch from "./pages/LiveWatch.jsx";
import Checkout from "./pages/Checkout.jsx";
import MyOrders from "./pages/MyOrders.jsx";
import OrderDetail from "./pages/OrderDetail.jsx";
import Merchant from "./pages/Merchant.jsx";
import MerchantVideos from "./pages/merchant/Videos.jsx";
import MerchantLive from "./pages/merchant/Live.jsx";
import Driver from "./pages/Driver.jsx";
import KYCPage from "./pages/KYCPage.jsx";
import CustomerDashboard from "./pages/CustomerDashboard.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import NotificationsPage from "./pages/NotificationsPage.jsx";
import AdminDashboard from "./pages/admin/Dashboard.jsx";
import AdminKYC from "./pages/admin/KYCReview.jsx";
import AdminUsers from "./pages/admin/Users.jsx";
import AdminOrders from "./pages/admin/Orders.jsx";
import AdminPayouts from "./pages/admin/Payouts.jsx";

/* Pages where the floating side dock appears */
const SIDE_DOCK_PATHS = ["/shop", "/feed", "/videos", "/live", "/product", "/store"];

export default function App() {
  const { pathname } = useLocation();
  const showDock = SIDE_DOCK_PATHS.some(
    (p) => pathname === p || pathname.startsWith(p + "/")
  );

  return (
    <>
      {showDock && <SideDock />}

      <Routes>
        {/* ---------- Public ---------- */}
        <Route path="/" element={<Home />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/login" element={<Navigate to="/auth" replace />} />
        <Route path="/register" element={<Navigate to="/auth?mode=register" replace />} />

        <Route path="/shop" element={<Shop />} />
        <Route path="/product/:id" element={<ProductDetail />} />
        <Route path="/store/:id" element={<MerchantStore />} />

        <Route path="/feed" element={<VideoFeed />} />
        <Route path="/videos" element={<VideoFeed />} />
        <Route path="/live" element={<LiveStreams />} />
        <Route path="/live/:id" element={<LiveWatch />} />

        {/* ---------- Customer ---------- */}
        <Route path="/checkout" element={
          <RequireRole roles={["CUSTOMER"]}><Checkout /></RequireRole>
        } />
        <Route path="/my-orders" element={
          <RequireRole roles={["CUSTOMER"]}><MyOrders /></RequireRole>
        } />
        <Route path="/orders/:id" element={
          <RequireRole roles={["CUSTOMER", "ADMIN"]}><OrderDetail /></RequireRole>
        } />
        <Route path="/customer" element={
          <RequireRole roles={["CUSTOMER"]}><CustomerDashboard /></RequireRole>
        } />

        {/* ---------- Merchant ---------- */}
        <Route path="/merchant" element={
          <RequireRole roles={["MERCHANT"]}><Merchant /></RequireRole>
        } />
        <Route path="/merchant/videos" element={
          <RequireRole roles={["MERCHANT"]}><MerchantVideos /></RequireRole>
        } />
        <Route path="/merchant/live" element={
          <RequireRole roles={["MERCHANT"]}><MerchantLive /></RequireRole>
        } />

        {/* ---------- Driver ---------- */}
        <Route path="/driver" element={
          <RequireRole roles={["DRIVER"]}><Driver /></RequireRole>
        } />

        {/* ---------- KYC (driver + merchant) ---------- */}
        <Route path="/kyc" element={
          <RequireRole roles={["DRIVER", "MERCHANT"]}><KYCPage /></RequireRole>
        } />

        {/* ---------- Shared ---------- */}
        <Route path="/profile" element={
          <RequireRole roles={["CUSTOMER", "MERCHANT", "DRIVER", "ADMIN"]}>
            <ProfilePage />
          </RequireRole>
        } />
        <Route path="/notifications" element={
          <RequireRole roles={["CUSTOMER", "MERCHANT", "DRIVER", "ADMIN"]}>
            <NotificationsPage />
          </RequireRole>
        } />

        {/* ---------- Admin ---------- */}
        <Route path="/admin" element={
          <RequireRole roles={["ADMIN"]}><AdminDashboard /></RequireRole>
        } />
        <Route path="/admin/kyc" element={
          <RequireRole roles={["ADMIN"]}><AdminKYC /></RequireRole>
        } />
        <Route path="/admin/users" element={
          <RequireRole roles={["ADMIN"]}><AdminUsers /></RequireRole>
        } />
        <Route path="/admin/orders" element={
          <RequireRole roles={["ADMIN"]}><AdminOrders /></RequireRole>
        } />
        <Route path="/admin/payouts" element={
          <RequireRole roles={["ADMIN"]}><AdminPayouts /></RequireRole>
        } />

        {/* ---------- Catch-all ---------- */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}