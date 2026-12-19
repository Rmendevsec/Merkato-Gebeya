import { Link } from "react-router-dom";
import { api, money } from "../api.js";
import { Badge, Msg, useLoad } from "../ui.jsx";

export default function MyOrders() {
  const { data, err } = useLoad(() => api("/orders/my-orders"), [], 10000);

  return (
    <main className="wrap">
      <h1>My Orders</h1>
      <Msg err={err} />
      {data && !data.orders.length && (
        <p className="muted pad">
          No orders yet. <Link to="/shop" className="link">Start shopping →</Link>
        </p>
      )}
      <div className="stack">
        {data?.orders?.map((o) => (
          <Link key={o.id} to={`/orders/${o.id}`} className="card2 orow">
            <div>
              <b>Order #{o.id.slice(0, 8).toUpperCase()}</b>
              <small className="muted">
                {" "}· {new Date(o.createdAt).toLocaleString()}
              </small>
            </div>
            <div>
              <b>{money(o.totalAmount)}</b> <Badge s={o.status} />
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}