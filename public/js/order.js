// Pure order logic. No DOM, no storage, so it can be tested in Node and reused.
import { BUSINESS, BRANCHES, MENU } from "./data.js";

export const MAX_QTY = 50;
export const DAY_NAMES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

export function today(date = new Date()) {
  const short = new Intl.DateTimeFormat("en-US", { timeZone: BUSINESS.timezone, weekday: "short" }).format(date);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(short);
}

export const findItem = (id) => MENU.find((m) => m.id === id);
export const isAvailable = (item, day = today()) => !item.days || item.days.includes(day);
export const daysLabel = (item) => (item.days ? item.days.map((d) => DAY_NAMES[d]).join(" y ") : "todos los días");

export const emptyDetails = () => ({ branch: "", mode: "", name: "", address: "", payment: "", notes: "" });

export function setQty(cart, id, qty, day = today()) {
  const item = findItem(id);
  if (!item) return { ok: false, error: `No existe el producto "${id}".`, cart };
  const n = Math.trunc(Number(qty));
  if (!Number.isFinite(n) || n < 0 || n > MAX_QTY) return { ok: false, error: `Cantidad inválida (0 a ${MAX_QTY}).`, cart };
  if (n > 0 && !isAvailable(item, day)) return { ok: false, error: `${item.name} solo está disponible ${daysLabel(item)}.`, cart };
  const next = { ...cart };
  if (n === 0) delete next[id];
  else next[id] = n;
  return { ok: true, cart: next };
}

export function addItem(cart, id, qty = 1, day = today()) {
  return setQty(cart, id, (cart[id] || 0) + Math.trunc(Number(qty)), day);
}

export function totals(cart, details = {}, day = today()) {
  const lines = Object.entries(cart)
    .map(([id, qty]) => ({ item: findItem(id), qty }))
    .filter((l) => l.item && l.qty > 0 && isAvailable(l.item, day))
    .map((l) => ({ ...l, total: l.item.price * l.qty }));
  const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
  const delivery = details.mode === "delivery" && lines.length ? BUSINESS.deliveryFee : 0;
  return {
    lines,
    count: lines.reduce((sum, l) => sum + l.qty, 0),
    subtotal,
    delivery,
    total: subtotal + delivery,
    referencial: lines.some((l) => l.item.referencial),
  };
}

export function missingDetails(cart, details, day = today()) {
  const missing = [];
  if (!totals(cart, details, day).lines.length) missing.push("cart");
  if (!BRANCHES.some((b) => b.id === details.branch)) missing.push("branch");
  if (!["pickup", "delivery", "dinein"].includes(details.mode)) missing.push("mode");
  if (!details.name?.trim()) missing.push("name");
  if (details.mode === "delivery" && !details.address?.trim()) missing.push("address");
  if (!["efectivo", "qr", "tarjeta"].includes(details.payment)) missing.push("payment");
  return missing;
}

export const MODE_LABELS = { pickup: "Para llevar", delivery: "Delivery", dinein: "Comer en el local" };
export const PAY_LABELS = { efectivo: "Efectivo", qr: "QR", tarjeta: "Tarjeta" };

export function whatsappUrl(cart, details, day = today()) {
  const t = totals(cart, details, day);
  const branch = BRANCHES.find((b) => b.id === details.branch);
  const text = [
    `¡Hola ${BUSINESS.name}! Quiero hacer un pedido:`,
    ...t.lines.map((l) => `• ${l.qty} x ${l.item.name}: ${l.total} Bs`),
    t.delivery ? `• Delivery: ${t.delivery} Bs` : "",
    `Total: ${t.total} Bs${t.referencial ? " (a confirmar)" : ""}`,
    "",
    `Sucursal: ${branch ? `${branch.city}, ${branch.name}` : "-"}`,
    `Entrega: ${MODE_LABELS[details.mode] || "-"}`,
    `Nombre: ${details.name}`,
    details.mode === "delivery" ? `Dirección: ${details.address}` : "",
    `Pago: ${PAY_LABELS[details.payment] || "-"}`,
    details.notes ? `Notas: ${details.notes}` : "",
  ].join("\n").replace(/\n{2,}/g, "\n\n").trim();
  return `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(text)}`;
}
