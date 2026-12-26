import { BUSINESS, BRANCHES, CATEGORIES, MENU } from "./data.js";
import {
  addItem, setQty, totals, missingDetails, whatsappUrl, emptyDetails, findItem, isAvailable, daysLabel, today,
  MODE_LABELS, PAY_LABELS,
} from "./order.js";
import { newState, reply } from "./pampe.js";

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

// ---------- state ----------
const KEY = "pampeno-order-v1";
let cart = {};
let details = emptyDetails();
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
  for (const [id, qty] of Object.entries(saved.cart || {})) cart = setQty(cart, id, qty).cart;
  details = { ...details, ...saved.details };
} catch { /* a broken or blocked storage just means an empty order */ }

function commit() {
  try { localStorage.setItem(KEY, JSON.stringify({ cart, details })); } catch { /* private mode */ }
  renderCart();
}

// ---------- menu ----------
let activeCat = "pollo";

function itemCard(item) {
  const available = isAvailable(item);
  return el("article", { className: `dish${item.img ? "" : " dish--plain"}${available ? "" : " dish--off"}` },
    item.img && el("img", { src: `assets/img/${item.img}.webp`, alt: item.name, loading: "lazy", width: 576, height: 600 }),
    el("div", { className: "dish__body" },
      el("h3", {}, item.name),
      el("p", {}, item.desc),
      !available && el("p", { className: "dish__when" }, `Disponible ${daysLabel(item)}`),
      el("div", { className: "dish__buy" },
        el("span", { className: "price" }, `${item.price} Bs`, item.referencial && el("sup", { title: "Precio referencial" }, "*")),
        el("button", { type: "button", className: "btn btn--red", disabled: !available, "aria-label": `Agregar ${item.name}`,
          onclick: (e) => addFromPage(item.id, e.currentTarget) }, "Agregar"),
      ),
    ),
  );
}

function renderMenu() {
  $("#tabs").replaceChildren(...CATEGORIES.map((c) =>
    el("button", { type: "button", className: "tab", "aria-pressed": String(c.id === activeCat),
      onclick: () => { activeCat = c.id; renderMenu(); $(`#tabs [aria-pressed="true"]`).focus(); } }, c.label)));
  $("#dishes").replaceChildren(...MENU.filter((m) => m.cat === activeCat).map(itemCard));
}

function addFromPage(id, button) {
  const res = addItem(cart, id, 1);
  if (!res.ok) return toast(res.error);
  cart = res.cart;
  commit();
  if (button) {
    button.textContent = "¡Agregado!";
    setTimeout(() => { button.textContent = "Agregar"; }, 1200);
  }
  toast(`${findItem(id).name} está en tu pedido`);
}

let toastTimer;
function toast(message) {
  const t = $("#toast");
  t.textContent = message;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}

// ---------- promos ----------
function renderPromos() {
  const day = today();
  const week = [1, 2, 3, 4, 5, 6, 0];
  const letters = ["D", "L", "M", "M", "J", "V", "S"];
  $("#promo-list").replaceChildren(...MENU.filter((m) => m.cat === "promos").map((m) => {
    const live = isAvailable(m, day);
    return el("article", { className: `promo${live ? " promo--live" : ""}` },
      el("img", { src: `assets/img/${m.img}.webp`, alt: m.name, loading: "lazy", width: 576, height: 520 }),
      el("div", { className: "promo__body" },
        el("h3", {}, m.name),
        el("p", {}, m.desc),
        el("ul", { className: "week", "aria-label": `Disponible ${daysLabel(m)}` },
          ...week.map((d) => el("li", { className: `${m.days.includes(d) ? "on" : ""}${d === day ? " now" : ""}`, "aria-hidden": "true" }, letters[d]))),
        live && el("p", { className: "promo__today" }, "Disponible hoy"),
        el("button", { type: "button", className: "btn btn--dark", disabled: !live, onclick: () => addFromPage(m.id) },
          live ? `Pedir por ${m.price} Bs` : `Vuelve el ${daysLabel(m)}`),
      ),
    );
  }));
}

// ---------- cart drawer ----------
const drawer = $("#cart");

function renderCart() {
  const t = totals(cart, details);
  $$("[data-count]").forEach((n) => { n.textContent = t.count; n.hidden = !t.count; });
  $(".dock [data-open-cart]").toggleAttribute("data-empty", !t.count);
  $("#dock-total").textContent = t.count ? `${t.total} Bs` : "";
  $("#cart-lines").replaceChildren(...(t.lines.length
    ? t.lines.map((l) => el("li", {},
      el("div", {}, el("strong", {}, l.item.name), el("span", {}, `${l.total} Bs`)),
      el("div", { className: "stepper" },
        el("button", { type: "button", "aria-label": `Quitar un ${l.item.name}`, onclick: () => changeQty(l.item.id, l.qty - 1) }, "−"),
        el("output", {}, String(l.qty)),
        el("button", { type: "button", "aria-label": `Agregar un ${l.item.name}`, onclick: () => changeQty(l.item.id, l.qty + 1) }, "+"),
      )))
    : [el("li", { className: "empty" }, "Tu pedido está vacío. Elegí algo crocante del menú.")]));
  $("#cart-delivery").hidden = !t.delivery;
  $("#cart-delivery span").textContent = `${t.delivery} Bs`;
  $("#cart-total").textContent = `${t.total} Bs`;
  $("#cart-note").hidden = !t.referencial;
  $("#checkout").hidden = !t.lines.length;
  $("#address-field").hidden = details.mode !== "delivery";
}

function changeQty(id, qty) {
  cart = setQty(cart, id, qty).cart;
  commit();
}

function setupCheckout() {
  const form = $("#checkout");
  const fill = (name, pairs) => form.elements[name].append(...pairs.map(([v, label]) => el("option", { value: v }, label)));
  fill("branch", BRANCHES.map((b) => [b.id, `${b.city}: ${b.name}`]));
  fill("mode", Object.entries(MODE_LABELS));
  fill("payment", Object.entries(PAY_LABELS));
  form.addEventListener("input", (e) => {
    details = { ...details, [e.target.name]: e.target.value };
    $("#form-error").textContent = "";
    commit();
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const missing = missingDetails(cart, details);
    if (missing.length) {
      const labels = { cart: "un producto", branch: "la sucursal", mode: "la entrega", name: "tu nombre", address: "la dirección", payment: "el pago" };
      $("#form-error").textContent = `Falta ${missing.map((m) => labels[m]).join(", ")}.`;
      form.elements[missing.find((m) => m !== "cart")]?.focus();
      return;
    }
    openExternal(whatsappUrl(cart, details));
  });
}

function syncForm() {
  const form = $("#checkout");
  for (const [k, v] of Object.entries(details)) if (form.elements[k]) form.elements[k].value = v;
}

function openExternal(url) {
  const win = window.open(url, "_blank", "noopener");
  if (!win && win !== null) location.href = url;
}

$$("[data-open-cart]").forEach((b) => b.addEventListener("click", () => { syncForm(); renderCart(); drawer.showModal(); }));
$("#cart-close").addEventListener("click", () => drawer.close());
drawer.addEventListener("click", (e) => { if (e.target === drawer) drawer.close(); });

// ---------- hero: how hungry are you ----------
const LEVELS = [
  { label: "Poquita", items: { economico: 1 } },
  { label: "Harta", items: { plato: 1 } },
  { label: "Hasta el codo", items: { plato: 2, "soda-familiar": 1 }, name: "Para compartir (o no)",
    desc: "Dos Platos Pampeño y una gaseosa familiar." },
];
let level = 1;

function renderHunger() {
  const deal = LEVELS[level];
  const items = Object.entries(deal.items).map(([id, qty]) => ({ item: findItem(id), qty }));
  $("#plate").dataset.level = level;
  $("#deal-name").textContent = deal.name || items[0].item.name;
  $("#deal-desc").textContent = deal.desc || items[0].item.desc;
  $("#deal-price").textContent = items.reduce((sum, l) => sum + l.item.price * l.qty, 0);
  $$("#levels button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === level)));
}

$("#levels").append(...LEVELS.map((l, i) =>
  el("button", { type: "button", onclick: () => { level = i; renderHunger(); } }, l.label)));
$("#deal-add").addEventListener("click", () => {
  for (const [id, qty] of Object.entries(LEVELS[level].items)) {
    const res = addItem(cart, id, qty);
    if (!res.ok) return toast(res.error);
    cart = res.cart;
  }
  commit();
  syncForm();
  drawer.showModal();
});
renderHunger();

// ---------- Pampe AI ----------
const panel = $("#pampe");
const log = $("#chat-log");
const input = $("#chat-input");
let useAI = true; // switched off for the session if the server has no AI
let aiHistory = [];
const guided = newState(cart, details);
let opener = null;
let busy = false;

function bubble(who, text, extra = {}) {
  const node = el("div", { className: `msg msg--${who}` }, el("p", {}, text));
  if (extra.link) node.append(el("a", { className: "btn btn--green", href: extra.link.url, target: "_blank", rel: "noopener" }, extra.link.label));
  log.append(node);
  if (extra.chips) setChips(extra.chips);
  log.scrollTop = log.scrollHeight;
  return node;
}

function setChips(chips) {
  $("#chips").replaceChildren(...chips.map((c) => el("button", { type: "button", onclick: () => send(c) }, c)));
}

function openPampe(e) {
  opener = e?.currentTarget || null;
  panel.hidden = false;
  document.body.classList.add("chatting");
  if (!log.childElementCount) {
    bubble("bot", "¡Hola! Soy Pampe, tu recepcionista. Decime qué querés comer y armo tu pedido.",
      { chips: ["Ver menú", "Promos de hoy", "Sucursales"] });
  }
  input.focus();
}

function closePampe() {
  panel.hidden = true;
  document.body.classList.remove("chatting");
  opener?.focus();
}

// Runs one tool call from the model against the real cart.
function runTool(name, args, links) {
  if (name === "set_item") {
    const res = setQty(cart, args.item_id, args.quantity);
    if (!res.ok) return { error: res.error };
    cart = res.cart;
  } else if (name === "set_details") {
    for (const [k, v] of Object.entries(args)) if (v && k in details) details[k] = String(v).slice(0, 140);
  } else if (name === "send_to_whatsapp") {
    const missing = missingDetails(cart, details);
    if (missing.length) return { error: "missing_details", missing };
    links.push({ label: "Enviar pedido por WhatsApp", url: whatsappUrl(cart, details) });
  } else if (name !== "get_order") {
    return { error: "unknown_tool" };
  }
  commit();
  const t = totals(cart, details);
  return {
    items: t.lines.map((l) => ({ id: l.item.id, quantity: l.qty, total: l.total })),
    delivery: t.delivery, total: t.total, details, missing: missingDetails(cart, details),
    button_shown: links.length > 0,
  };
}

// Returns false when the AI is unavailable so the guided receptionist can answer.
async function askAI(text) {
  // Start a fresh history, never a trimmed one, when it gets long.
  if (aiHistory.length > 30) aiHistory = [];
  const orderNote = `[Current order: ${JSON.stringify({ cart, details })}]`;
  const messages = [...aiHistory, { role: "user", content: `${orderNote}\n${text}` }];
  const links = [];
  for (let step = 0; step < 6; step++) {
    const res = await fetch("api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages }) });
    if (!res.ok) {
      if (res.status === 503 || res.status === 404 || res.status === 405) useAI = false;
      return false;
    }
    const { content, stop_reason } = await res.json();
    messages.push({ role: "assistant", content });
    const said = content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
    if (stop_reason !== "tool_use") {
      aiHistory = messages;
      bubble("bot", said || "Listo.", { link: links[0], chips: [] });
      return true;
    }
    if (said) bubble("bot", said);
    messages.push({
      role: "user",
      content: content.filter((b) => b.type === "tool_use").map((b) => {
        const out = runTool(b.name, b.input, links);
        return { type: "tool_result", tool_use_id: b.id, content: JSON.stringify(out), is_error: Boolean(out.error) };
      }),
    });
  }
  return false;
}

function askGuided(text) {
  guided.cart = cart;
  guided.details = details;
  const answer = reply(guided, text);
  cart = guided.cart;
  details = guided.details;
  commit();
  bubble("bot", answer.text, { link: answer.link, chips: answer.chips || [] });
}

async function send(text) {
  const clean = text.trim().slice(0, 500);
  if (!clean || busy) return;
  busy = true;
  input.value = "";
  setChips([]);
  bubble("me", clean);
  const typing = bubble("bot", "Pampe está escribiendo…");
  typing.classList.add("typing");
  let handled = false;
  try {
    if (useAI) handled = await askAI(clean);
  } catch { /* offline: the guided receptionist still works */ }
  typing.remove();
  if (!handled) askGuided(clean);
  busy = false;
}

$$("[data-open-pampe]").forEach((b) => b.addEventListener("click", openPampe));
$("#pampe-close").addEventListener("click", closePampe);
$("#chat-form").addEventListener("submit", (e) => { e.preventDefault(); send(input.value); });
addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden && !drawer.open) closePampe(); });

// ---------- misc ----------
// On phones the floating buttons stay out of the way while the hero is on screen.
new IntersectionObserver(([hero]) => document.body.classList.toggle("at-hero", hero.intersectionRatio > .35), { threshold: [0, .35, 1] }).observe($("#inicio"));
$("#branch-list").replaceChildren(...BRANCHES.map((b) =>
  el("li", {},
    el("h3", {}, b.name), el("p", {}, `${b.city}. ${b.detail}.`),
    el("div", { className: "row" },
      el("a", { className: "btn btn--dark", target: "_blank", rel: "noopener",
        href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Pollos Pampeño ${b.name} ${b.city} Bolivia`)}` }, "Cómo llegar"),
      el("button", { type: "button", className: "btn btn--ghost", onclick: () => { details.branch = b.id; commit(); toast(`Pedís en ${b.name}`); location.hash = "menu"; } }, "Pedir aquí"),
    ))));

$$("a[data-whatsapp]").forEach((a) => { a.href = `https://wa.me/${BUSINESS.whatsapp}`; });

const video = $("#reel");
const toggle = $("#reel-toggle");
const setPlaying = (play) => {
  if (play) video.play().catch(() => {});
  else video.pause();
};
video.addEventListener("play", () => { toggle.textContent = "Pausar video"; });
video.addEventListener("pause", () => { toggle.textContent = "Ver video"; });
toggle.addEventListener("click", () => setPlaying(video.paused));
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(true);

renderMenu();
renderPromos();
setupCheckout();
renderCart();
