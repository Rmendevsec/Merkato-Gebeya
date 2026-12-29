import { Routes, Route, Navigate } from "react-router-dom";
import { RequireRole } from "./auth.jsx";

// Components
import Navbar from "./components/Navbar.jsx";

// Pages — public
import Home from "./pages/Homepage.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import Shop from "./pages/Shop.jsx";
import VideoFeed from "./pages/VideoFeed.jsx";
import LiveStreams from "./pages/LiveStreams.jsx";

// Pages — customer
import Checkout from "./pages/Checkout.jsx";
import MyOrders from "./pages/MyOrders.jsx";
import OrderDetail from "./pages/OrderDetail.jsx";

// Pages — merchant
import Merchant from "./pages/Merchant.jsx";
import MerchantVideos from "./pages/merchant/Videos.jsx";
import MerchantLive from "./pages/merchant/Live.jsx";

// Pages — driver
import Driver from "./pages/Driver.jsx";

// Pages — KYC
import KYCPage from "./pages/KYCPage.jsx";

// Pages — admin
import AdminDashboard from "./pages/admin/Dashboard.jsx";
import AdminKYC from "./pages/admin/KYCReview.jsx";
import AdminUsers from "./pages/admin/Users.jsx";

export default function App() {
  return (
    <>
      <Navbar />
      <Routes>
        {/* Landing */}
        <Route path="/" element={<Home />} />

        {/* Auth */}
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/login" element={<Navigate to="/auth" replace />} />
        <Route path="/register" element={<Navigate to="/auth?mode=register" replace />} />

        {/* Public shop & feed */}
        <Route path="/shop" element={<Shop />} />
        <Route path="/feed" element={<VideoFeed />} />
        <Route path="/videos" element={<VideoFeed />} />
        <Route path="/live" element={<LiveStreams />} />

        {/* Customer */}
        <Route path="/checkout" element={
          <RequireRole roles={["CUSTOMER"]}><Checkout /></RequireRole>
        } />
        <Route path="/my-orders" element={
          <RequireRole roles={["CUSTOMER"]}><MyOrders /></RequireRole>
        } />
        <Route path="/orders/:id" element={
          <RequireRole roles={["CUSTOMER", "ADMIN"]}><OrderDetail /></RequireRole>
        } />

        {/* Merchant */}
        <Route path="/merchant" element={
          <RequireRole roles={["MERCHANT"]}><Merchant /></RequireRole>
        } />
        <Route path="/merchant/videos" element={
          <RequireRole roles={["MERCHANT"]}><MerchantVideos /></RequireRole>
        } />
        <Route path="/merchant/live" element={
          <RequireRole roles={["MERCHANT"]}><MerchantLive /></RequireRole>
        } />

        {/* Driver */}
        <Route path="/driver" element={
          <RequireRole roles={["DRIVER"]}><Driver /></RequireRole>
        } />

        {/* KYC */}
        <Route path="/kyc" element={
          <RequireRole roles={["DRIVER", "MERCHANT"]}><KYCPage /></RequireRole>
        } />

        {/* Admin */}
        <Route path="/admin" element={
          <RequireRole roles={["ADMIN"]}><AdminDashboard /></RequireRole>
        } />
        <Route path="/admin/kyc" element={
          <RequireRole roles={["ADMIN"]}><AdminKYC /></RequireRole>
        } />
        <Route path="/admin/users" element={
          <RequireRole roles={["ADMIN"]}><AdminUsers /></RequireRole>
        } />

        {/* Catch-all — LAST */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}