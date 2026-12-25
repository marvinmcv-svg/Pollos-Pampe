import test from "node:test";
import assert from "node:assert/strict";
import { setQty, addItem, totals, missingDetails, whatsappUrl, today, emptyDetails } from "../public/js/order.js";
import { parseItems, newState, reply } from "../public/js/pampe.js";

const THU = 4, MON = 1;

test("today uses Bolivian time, not UTC", () => {
  assert.equal(today(new Date("2026-12-25T02:00:00Z")), THU); // still Thursday 22:00 in La Paz
});

test("promos can only be added on their days", () => {
  assert.equal(setQty({}, "promo-cuartos", 1, THU).ok, true);
  const res = setQty({}, "promo-cuartos", 1, MON);
  assert.equal(res.ok, false);
  assert.match(res.error, /jueves y viernes/);
});

test("quantities are bounded and unknown ids rejected", () => {
  assert.equal(setQty({}, "economico", 51).ok, false);
  assert.equal(setQty({}, "economico", -1).ok, false);
  assert.equal(setQty({}, "nope", 1).ok, false);
  assert.deepEqual(addItem({ economico: 1 }, "economico", -1).cart, {});
});

test("totals add the delivery fee and drop expired promos", () => {
  const cart = { economico: 2, "promo-cuartos": 1 };
  assert.equal(totals(cart, { mode: "delivery" }, THU).total, 73);
  assert.equal(totals(cart, { mode: "pickup" }, MON).total, 28);
});

test("delivery requires an address and the message carries the order", () => {
  const details = { ...emptyDetails(), branch: "plan3000", mode: "delivery", name: "Ana", payment: "qr" };
  assert.deepEqual(missingDetails({ economico: 1 }, details), ["address"]);
  const url = whatsappUrl({ economico: 2 }, { ...details, address: "Calle 1 & 2" });
  const text = new URL(url).searchParams.get("text");
  assert.match(text, /2 x Broaster Económico: 28 Bs/);
  assert.match(text, /Total: 33 Bs/);
  assert.match(text, /Calle 1 & 2/);
});

test("Pampe reads quantities in Spanish and English", () => {
  assert.deepEqual(parseItems("quiero dos económicos y 3 gaseosas", MON), [{ id: "economico", qty: 2 }, { id: "soda", qty: 3 }]);
  assert.deepEqual(parseItems("2 cuartos please", THU), [{ id: "promo-cuartos", qty: 1 }]);
  assert.deepEqual(parseItems("two burgers", MON), [{ id: "burger", qty: 2 }]);
});

test("Pampe takes an order all the way to WhatsApp", () => {
  const state = newState({}, emptyDetails());
  reply(state, "quiero 2 economicos");
  assert.match(reply(state, "terminar pedido").text, /sucursal/i);
  reply(state, "Plan 3000");
  reply(state, "Delivery");
  reply(state, "Marta");
  reply(state, "Av. Siempre Viva 12, portón rojo");
  const done = reply(state, "QR");
  assert.equal(state.details.name, "Marta");
  assert.match(done.link.url, /^https:\/\/wa\.me\/591/);
});

test("a command is not saved as the customer's name", () => {
  const state = newState({ economico: 1 }, { ...emptyDetails(), branch: "cocha", mode: "pickup" });
  reply(state, "terminar");
  reply(state, "ver menu");
  assert.equal(state.details.name, "");
});
