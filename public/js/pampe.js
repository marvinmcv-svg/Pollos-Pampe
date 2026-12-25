// Pampe's built-in brain: a guided receptionist that works without any API key.
// It understands Spanish and common English, edits the same cart as the page,
// and walks the customer through to the WhatsApp order.
import { BUSINESS, BRANCHES, MENU } from "./data.js";
import {
  addItem, setQty, totals, missingDetails, whatsappUrl, isAvailable, daysLabel, today,
  MODE_LABELS, PAY_LABELS,
} from "./order.js";

export const norm = (s) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9ñ\s]/g, " ").replace(/\s+/g, " ").trim();

const NUMBERS = { un: 1, uno: 1, una: 1, one: 1, dos: 2, two: 2, tres: 3, three: 3, cuatro: 4, four: 4, cinco: 5, five: 5,
  seis: 6, six: 6, siete: 7, seven: 7, ocho: 8, eight: 8, nueve: 9, nine: 9, diez: 10, ten: 10 };

// Longest alias first, and each match is consumed, so "2 cuartos" wins over "cuarto".
const ALIASES = MENU.flatMap((item) => [item.name, ...item.aliases].map((a) => ({ id: item.id, a: norm(a) })))
  .sort((x, y) => y.a.length - x.a.length);

export function parseItems(text, day = today()) {
  let rest = ` ${norm(text)} `;
  const found = [];
  for (const { id, a } of ALIASES) {
    const re = new RegExp(`(?: (\\d{1,2}|${Object.keys(NUMBERS).join("|")}))?(?: (?:de|porciones de|porcion de))? ${a}(?:s|es)?(?= )`);
    const m = rest.match(re);
    if (!m) continue;
    const qty = m[1] ? (NUMBERS[m[1]] ?? Number(m[1])) : 1;
    // On promo days a plain "burger" means the cheaper promo burger.
    const realId = id === "burger" && isAvailable(MENU.find((i) => i.id === "promo-burger"), day) ? "promo-burger" : id;
    found.push({ id: realId, qty });
    rest = rest.replace(m[0], " |");
  }
  return found;
}

const has = (text, re) => re.test(` ${norm(text)} `);

const cartText = (state) => {
  const t = totals(state.cart, state.details);
  if (!t.lines.length) return "Tu pedido está vacío todavía.";
  const lines = t.lines.map((l) => `${l.qty} x ${l.item.name}: ${l.total} Bs`);
  if (t.delivery) lines.push(`Delivery: ${t.delivery} Bs`);
  lines.push(`Total: ${t.total} Bs${t.referencial ? " (se confirma por WhatsApp)" : ""}`);
  return lines.join("\n");
};

const QUESTIONS = {
  cart: { text: "¿Qué se te antoja? Escribime, por ejemplo, \"2 económicos y una gaseosa\".", chips: ["Ver menú", "Promos de hoy"] },
  branch: { text: "¿En qué sucursal?", chips: BRANCHES.map((b) => b.name) },
  mode: { text: "¿Delivery, para llevar o vas a comer en el local?", chips: Object.values(MODE_LABELS) },
  name: { text: "¿A nombre de quién va el pedido?", chips: [] },
  address: { text: "¿Cuál es la dirección de entrega? Sumá una referencia.", chips: [] },
  payment: { text: "¿Cómo vas a pagar?", chips: Object.values(PAY_LABELS) },
};

function nextStep(state, prefix = "") {
  const [first] = missingDetails(state.cart, state.details);
  if (first) {
    state.asking = first;
    const q = QUESTIONS[first];
    return { text: `${prefix}${q.text}`, chips: q.chips };
  }
  state.asking = "";
  return {
    text: `${prefix}Así queda tu pedido:\n${cartText(state)}\n\nTocá el botón y se abre WhatsApp con todo escrito. El pedido entra cuando lo envías y el local te confirma.`,
    link: { label: "Enviar pedido por WhatsApp", url: whatsappUrl(state.cart, state.details) },
    chips: ["Ver menú", "Vaciar pedido"],
  };
}

const menuText = () => {
  const list = MENU.filter((m) => isAvailable(m)).map((m) => `${m.name}: ${m.price} Bs${m.referencial ? "*" : ""}`);
  return `${list.join("\n")}\n* precio referencial`;
};

function readAnswer(state, raw) {
  const t = norm(raw);
  const d = state.details;
  switch (state.asking) {
    case "branch": {
      const b = BRANCHES.find((x) => t.includes(norm(x.name)) || (x.id === "cocha" && /cocha/.test(t)) || (x.id === "plan3000" && /3000/.test(t)));
      if (b) d.branch = b.id;
      return Boolean(b);
    }
    case "mode": {
      if (/delivery|domicilio|envio|enviar|deliver/.test(t)) d.mode = "delivery";
      else if (/llevar|recoger|recojo|pickup|pick up|take/.test(t)) d.mode = "pickup";
      else if (/local|mesa|aqui|comer|dine/.test(t)) d.mode = "dinein";
      else return false;
      return true;
    }
    case "payment": {
      if (/efectivo|cash/.test(t)) d.payment = "efectivo";
      else if (/\bqr\b|transfer/.test(t)) d.payment = "qr";
      else if (/tarjeta|card/.test(t)) d.payment = "tarjeta";
      else return false;
      return true;
    }
    case "name":
    case "address": {
      if (t.length < 2 || /\?/.test(raw)) return false;
      d[state.asking] = raw.trim().slice(0, 140);
      return true;
    }
    default:
      return false;
  }
}

export const newState = (cart, details) => ({ cart, details, asking: "" });

export function reply(state, raw) {
  const text = raw.trim();

  if (has(text, / (vaciar|borrar todo|cancelar pedido|clear) /)) {
    state.cart = {};
    state.asking = "";
    return { text: "Listo, vacié tu pedido.", chips: ["Ver menú", "Promos de hoy"] };
  }
  if (has(text, / (humano|persona|asesor|human|someone) /)) {
    return { text: "Claro. Te paso con el equipo por WhatsApp.", link: { label: "Abrir WhatsApp", url: `https://wa.me/${BUSINESS.whatsapp}` } };
  }
  if (has(text, / (alergia|alergico|gluten|allergy|allergic) /)) {
    return { text: "No tengo la lista de ingredientes ni alérgenos, así que no quiero adivinar. Confirmalo con el local antes de pedir.",
      link: { label: "Preguntar por WhatsApp", url: `https://wa.me/${BUSINESS.whatsapp}` } };
  }

  const items = parseItems(text);
  const removing = has(text, / (quita|quitar|sacar|saca|sin el|remove|delete) /);
  if (items.length && !has(text, / (cuanto|precio|cuesta|price|how much) /) && !["name", "address"].includes(state.asking)) {
    const notes = [];
    for (const { id, qty } of items) {
      const res = removing ? setQty(state.cart, id, 0) : addItem(state.cart, id, qty);
      state.cart = res.cart;
      const item = MENU.find((m) => m.id === id);
      notes.push(res.ok ? (removing ? `Quité ${item.name}.` : `Agregué ${qty} x ${item.name}.`) : res.error);
    }
    const t = totals(state.cart, state.details);
    return { text: `${notes.join("\n")}\nVas en ${t.subtotal} Bs.`, chips: ["Terminar pedido", "Ver mi pedido", "Ver menú"] };
  }

  if (items.length && has(text, / (cuanto|precio|cuesta|price|how much) /)) {
    const lines = items.map(({ id }) => {
      const m = MENU.find((x) => x.id === id);
      return `${m.name}: ${m.price} Bs${m.referencial ? " (referencial)" : ""}, ${daysLabel(m)}.`;
    });
    return { text: lines.join("\n"), chips: ["Terminar pedido", "Ver menú"] };
  }

  if (has(text, / (promo|promos|oferta|ofertas|deal|deals|descuento) /)) {
    const promos = MENU.filter((m) => m.cat === "promos");
    const lines = promos.map((m) => `${m.name}: ${m.price} Bs, ${daysLabel(m)}${isAvailable(m) ? " (¡hoy!)" : ""}.`);
    return { text: lines.join("\n"), chips: promos.filter((m) => isAvailable(m)).map((m) => m.name).concat("Ver menú") };
  }
  if (has(text, / (menu|carta|que tienen|que hay|what do you have) /)) {
    state.asking = "";
    return { text: menuText(), chips: ["2 económicos", "1 plato pampeño", "Promos de hoy"] };
  }
  if (has(text, / (mi pedido|carrito|cart|my order|cuanto llevo) /)) {
    return { text: cartText(state), chips: ["Terminar pedido", "Vaciar pedido"] };
  }
  if (has(text, / (terminar|confirmar|pagar|finalizar|checkout|listo|eso es todo|that s all|done) /)) {
    return nextStep(state);
  }

  // Checked after commands so "ver menu" is never saved as a name or address.
  if (state.asking && readAnswer(state, text)) return nextStep(state, "Anotado. ");

  if (has(text, / (donde|direccion|sucursal|sucursales|ubicacion|where|location|address) /)) {
    return { text: BRANCHES.map((b) => `${b.city}: ${b.detail}`).join("\n"), chips: ["Ver menú", "Terminar pedido"] };
  }
  if (has(text, / (horario|hora|abren|cierran|open|hours) /)) {
    return { text: "No tengo los horarios confirmados. Preguntá por WhatsApp y te responden.",
      link: { label: "Preguntar por WhatsApp", url: `https://wa.me/${BUSINESS.whatsapp}` } };
  }
  if (has(text, / (delivery|envio|domicilio) /)) {
    return { text: `Sí, hacemos delivery. El envío cuesta ${BUSINESS.deliveryFee} Bs y la cobertura se confirma por WhatsApp.`, chips: ["Ver menú", "Terminar pedido"] };
  }
  if (has(text, / (hola|buenas|buen dia|hello|hi|hey) /)) {
    return { text: "¡Hola, mi broder! Soy Pampe. Te ayudo a elegir y armar tu pedido.", chips: ["Ver menú", "Promos de hoy", "Sucursales"] };
  }
  if (has(text, / (gracias|thanks|thank you) /)) return { text: "¡A vos! Buen provecho.", chips: ["Ver mi pedido"] };

  if (state.asking) return { text: `No te entendí. ${QUESTIONS[state.asking].text}`, chips: QUESTIONS[state.asking].chips };
  return { text: "Todavía no sé responder eso. Puedo mostrarte el menú, armar tu pedido o pasarte con el equipo.",
    chips: ["Ver menú", "Terminar pedido", "Hablar con una persona"] };
}
