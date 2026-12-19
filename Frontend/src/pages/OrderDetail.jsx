import { Link, useParams } from "react-router-dom";
import { api, money } from "../api.js";
import { Badge, Btn, Card, Msg, useLoad } from "../ui.jsx";

export default function OrderDetail() {
  const { id } = useParams();
  const { data: o, err, reload } = useLoad(() => api(`/orders/${id}`), [id], 8000);

  // Order not found (404) or another error — show a clean fallback
  if (err && !o) {
    return (
      <main className="wrap">
        <Card title="Order unavailable">
          <p className="muted">
            We couldn&apos;t load this order. It may not exist, or the backend
            endpoint <code>GET /orders/{id}</code> hasn&apos;t been added yet.
          </p>
          <p className="small muted">{err}</p>
          <Link to="/my-orders" className="b line">← Back to orders</Link>
        </Card>
      </main>
    );
  }

  if (!o) {
    return (
      <main className="wrap">
        <div className="page-loader"><div className="spinner" /></div>
      </main>
    );
  }

  return (
    <main className="wrap">
      <Link to="/my-orders" className="muted small">← Back to orders</Link>
      <Card title={`Order #${o.id.slice(0, 8).toUpperCase()}`} right={<Badge s={o.status} />}>
        <div className="line">
          <span>Deliver to</span>
          <b>{o.deliveryAddress}</b>
        </div>
        {o.items?.map((i) => (
          <div className="line" key={i.id}>
            <span>{i.quantity} × {i.product?.name}</span>
            <b>{money(i.price * i.quantity)}</b>
          </div>
        ))}
        <div className="line total">
          <span>Total (Cash on Delivery)</span>
          <b>{money(o.totalAmount)}</b>
        </div>
        <Btn variant="line" onClick={reload}>Refresh status</Btn>
      </Card>
    </main>
  );
}