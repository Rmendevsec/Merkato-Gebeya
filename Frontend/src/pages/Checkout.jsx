import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, money } from "../api.js";
import { useCart } from "../cart.jsx";
import { Btn, Card, Field, Msg } from "../ui.jsx";

const DELIVERY_FEE = 50;

export default function Checkout() {
  const nav = useNavigate();
  const cart = useCart();
  const [address, setAddress] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const place = async () => {
    if (address.trim().length < 5) {
      return setErr("Please enter a complete delivery address.");
    }
    if (!cart.items.length) {
      return setErr("Your cart is empty.");
    }
    setBusy(true);
    setErr("");
    try {
      const res = await api("/orders", {
        method: "POST",
        body: {
          merchantProfileId: cart.merchantProfileId,
          deliveryAddress: address.trim(),
          items: cart.items.map((i) => ({
            productId: i.productId,
            quantity: i.qty,
          })),
        },
      });
      cart.clear();
      nav(`/orders/${res.order.id}`);
    } catch (e) {
      setErr(e.message || "Order failed");
    } finally {
      setBusy(false);
    }
  };

  if (!cart.items.length) {
    return (
      <main className="wrap">
        <h1>Checkout</h1>
        <p className="muted pad">
          Your cart is empty. <a href="/shop" className="link">Continue shopping →</a>
        </p>
      </main>
    );
  }

  return (
    <main className="wrap two">
      <Card title="Delivery details">
        <Field
          label="Delivery address or landmark"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="e.g. Bole, near Edna Mall, blue gate"
        />
        <p className="muted small">
          The driver will navigate to this address. Include landmarks and any
          notes that will help them find you.
        </p>
      </Card>

      <Card title="Order summary">
        {cart.items.map((i) => (
          <div className="line" key={i.productId}>
            <span>
              {i.qty} × {i.name}
            </span>
            <b>{money(i.qty * i.price)}</b>
          </div>
        ))}
        <div className="line">
          <span>Delivery</span>
          <b>{money(DELIVERY_FEE)}</b>
        </div>
        <div className="line total">
          <span>Pay on delivery</span>
          <b>{money(cart.subtotal + DELIVERY_FEE)}</b>
        </div>
        <Msg err={err} />
        <Btn busy={busy} onClick={place}>
          Place order (cash on delivery)
        </Btn>
      </Card>
    </main>
  );
}