import MerchantStore from "./pages/MerchantStore.jsx";
import ProductDetail from "./pages/ProductDetail.jsx";
import AdminOrders from "./pages/admin/Orders.jsx";
import AdminPayouts from "./pages/admin/Payouts.jsx";
import LiveWatch from "./pages/LiveWatch.jsx";
import { Routes, Route, Navigate } from "react-router-dom";
import { RequireRole } from "./auth.jsx";

// Components (Navbar removed: the landing page has its own header, every other page uses the side dock)
import SideDock from "./components/SideRail.jsx";

import ProfilePage from "./pages/ProfilePage.jsx";
import NotificationsPage from "./pages/NotificationsPage.jsx";
import CustomerDashboard from "./pages/CustomerDashboard.jsx";

import Home from "./pages/Homepage.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import Shop from "./pages/Shop.jsx";
import VideoFeed from "./pages/VideoFeed.jsx";
import LiveStreams from "./pages/LiveStreams.jsx";
import Checkout from "./pages/Checkout.jsx";
import MyOrders from "./pages/MyOrders.jsx";
import OrderDetail from "./pages/OrderDetail.jsx";
import Merchant from "./pages/Merchant.jsx";
import MerchantVideos from "./pages/merchant/Videos.jsx";
import MerchantLive from "./pages/merchant/Live.jsx";
import Driver from "./pages/Driver.jsx";
import KYCPage from "./pages/KYCPage.jsx";
import AdminDashboard from "./pages/admin/Dashboard.jsx";
import AdminKYC from "./pages/admin/KYCReview.jsx";
import AdminUsers from "./pages/admin/Users.jsx";

const guard = (roles, el) => <RequireRole roles={roles}>{el}</RequireRole>;

export default function App() {
  return (
    <>
      <SideDock side="left" />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/login" element={<Navigate to="/auth" replace />} />
        <Route path="/register" element={<Navigate to="/auth?mode=register" replace />} />

        <Route path="/shop" element={<Shop />} />
        <Route path="/feed" element={<VideoFeed />} />
        <Route path="/videos" element={<VideoFeed />} />
        <Route path="/live" element={<LiveStreams />} />

        <Route path="/checkout" element={guard(["CUSTOMER"], <Checkout />)} />
        <Route path="/my-orders" element={guard(["CUSTOMER"], <MyOrders />)} />
        <Route path="/orders/:id" element={guard(["CUSTOMER", "ADMIN"], <OrderDetail />)} />
<Route path="/product/:id" element={<ProductDetail />} />
        <Route path="/merchant" element={guard(["MERCHANT"], <Merchant />)} />
        <Route path="/merchant/videos" element={guard(["MERCHANT"], <MerchantVideos />)} />
        <Route path="/merchant/live" element={guard(["MERCHANT"], <MerchantLive />)} />
        <Route path="/driver" element={guard(["DRIVER"], <Driver />)} />
        <Route path="/admin/orders" element={
  <RequireRole roles={["ADMIN"]}><AdminOrders /></RequireRole>
} />
<Route path="/admin/payouts" element={
  <RequireRole roles={["ADMIN"]}><AdminPayouts /></RequireRole>
} />
        <Route path="/kyc" element={guard(["DRIVER", "MERCHANT"], <KYCPage />)} />
<Route path="/live" element={<LiveStreams />} />
<Route path="/live/:id" element={<LiveWatch />} />
        <Route path="/admin" element={guard(["ADMIN"], <AdminDashboard />)} />
        <Route path="/admin/kyc" element={guard(["ADMIN"], <AdminKYC />)} />
        <Route path="/admin/users" element={guard(["ADMIN"], <AdminUsers />)} />
<Route path="/profile" element={
  <RequireRole roles={["CUSTOMER", "MERCHANT", "DRIVER", "ADMIN"]}>
    <Route path="/store/:id" element={<MerchantStore />} />
    <ProfilePage />
  </RequireRole>
} />
<Route path="/notifications" element={
  <RequireRole roles={["CUSTOMER", "MERCHANT", "DRIVER", "ADMIN"]}>
    <NotificationsPage />
  </RequireRole>
} />
<Route path="/customer" element={
  <RequireRole roles={["CUSTOMER"]}>
    <CustomerDashboard />
  </RequireRole>
} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
