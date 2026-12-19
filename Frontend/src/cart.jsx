import { createContext, useContext, useEffect, useMemo, useState } from "react";

const Ctx = createContext(null);
export const useCart = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCart must be used inside CartProvider");
  return v;
};

const KEY = "mk_cart";

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(raw) ? raw.filter((i) => i && i.productId && i.price) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {}
  }, [items]);

  const add = (p) => {
    if (items.length && items[0].merchantProfileId !== p.merchantProfileId) {
      return "Your cart has items from another store. Finish or clear it first.";
    }
    if (p.stock != null && p.stock <= 0) return "This product is out of stock.";

    setItems((c) => {
      const found = c.find((i) => i.productId === p.id);
      if (found) {
        const max = p.stock != null ? p.stock : 50;
        return c.map((i) =>
          i.productId === p.id ? { ...i, qty: Math.min(i.qty + 1, max) } : i
        );
      }
      return [
        ...c,
        {
          productId: p.id,
          merchantProfileId: p.merchantProfileId,
          storeName: p.merchantProfile?.storeName || "Store",
          name: p.name,
          price: p.price,
          image: p.imageUrl,
          stock: p.stock,
          qty: 1,
        },
      ];
    });
    return "";
  };

  const setQty = (id, qty) =>
    setItems((c) =>
      c
        .map((i) => (i.productId === id ? { ...i, qty: clamp(i.qty + qty, 0, i.stock ?? 50) } : i))
        .filter((i) => i.qty > 0)
    );

  const remove = (id) => setItems((c) => c.filter((i) => i.productId !== id));
  const clear = () => setItems([]);

  const count = useMemo(() => items.reduce((n, i) => n + i.qty, 0), [items]);
  const subtotal = useMemo(() => items.reduce((n, i) => n + i.qty * i.price, 0), [items]);
  const merchantProfileId = items[0]?.merchantProfileId || null;

  return (
    <Ctx.Provider
      value={{ items, add, setQty, remove, clear, count, subtotal, merchantProfileId }}
    >
      {children}
    </Ctx.Provider>
  );
}

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));