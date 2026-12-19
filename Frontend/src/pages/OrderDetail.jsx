import { Link, useParams } from "react-router-dom";
import { api, money } from "../api.js";
import { Badge, Btn, Card, Msg, useLoad } from "../ui.jsx";

export default function OrderDetail() {
  const { id } = useParams();
  const { data: o, err, reload } = useLoad(() => api(`/orders/${id}`), [id], 8000);

  if (err && !o) {
    return (
      <main className="wrap">
        <Msg err={err} />
      </main>
    );
  }
  if (!o) {
    return (
      <main className="wrap">
        <p className="muted pad">Loading order…</p>
      </main>
    );
  }

  return (
    <main className="wrap">
      <Link to="/my-orders" className="muted small">
        ← Back to orders
      </Link>
      <Card
        title={`Order #${o.id.slice(0, 8).toUpperCase()}`}
        right={<Badge s={o.status} />}
      >
        <div className="line">
          <span>Deliver to</span>
          <b>{o.deliveryAddress}</b>
        </div>
        {o.items?.map((i) => (
          <div className="line" key={i.id}>
            <span>
              {i.quantity} × {i.product?.name}
            </span>
            <b>{money(i.price * i.quantity)}</b>
          </div>
        ))}
        <div className="line total">
          <span>Total (Cash on Delivery)</span>
          <b>{money(o.totalAmount)}</b>
        </div>
        <Btn variant="line" onClick={reload}>
          Refresh status
        </Btn>
      </Card>
    </main>
  );
}