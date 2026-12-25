// POST /api/chat: Claude behind Pampe AI. The cart lives in the browser, so the
// model's tool calls are returned to the page, which runs them and posts the
// results back. Without ANTHROPIC_API_KEY this answers 503 and the page uses
// its built-in guided receptionist instead.
import Anthropic from "@anthropic-ai/sdk";
import { BUSINESS, BRANCHES, MENU } from "../public/js/data.js";
import { DAY_NAMES, daysLabel, today } from "../public/js/order.js";

const MAX_BODY = 60_000;
const MAX_MESSAGES = 40;

const str = (description) => ({ type: "string", description });
const tool = (name, description, properties) => ({
  name,
  description,
  strict: true,
  input_schema: { type: "object", additionalProperties: false, properties, required: Object.keys(properties) },
});

const TOOLS = [
  tool("set_item", "Set how many of one product are in the customer's order. Use quantity 0 to remove it.", {
    item_id: { type: "string", enum: MENU.map((m) => m.id) },
    quantity: { type: "integer", description: "Final quantity, 0 to 50." },
  }),
  tool("set_details", "Save checkout details the customer has given. Use an empty string for anything unknown.", {
    branch: { type: "string", enum: ["", ...BRANCHES.map((b) => b.id)] },
    mode: { type: "string", enum: ["", "pickup", "delivery", "dinein"] },
    name: str("Customer name"),
    address: str("Delivery address with a reference"),
    payment: { type: "string", enum: ["", "efectivo", "qr", "tarjeta"] },
    notes: str("Kitchen notes"),
  }),
  tool("get_order", "Read the current order, totals and which checkout details are still missing.", {}),
  tool("send_to_whatsapp", "Show the customer the button that sends the finished order to the restaurant by WhatsApp. Call once nothing is missing and the customer has agreed to the summary.", {}),
];

const SYSTEM = `You are Pampe, the online receptionist of ${BUSINESS.name}, a Bolivian broaster chicken house (slogan: "${BUSINESS.slogan}").
Reply in the customer's language; in Spanish use a warm Santa Cruz "vos". Keep replies short and plain text, with no markdown.
You help choose food, build the order with the tools, collect branch, delivery mode, name, address (delivery only) and payment, then hand the order to WhatsApp. The order is not placed until the customer sends that WhatsApp message and staff confirm it, so never say it is already confirmed or cooking.

Menu (id | name | price in Bs | availability):
${MENU.map((m) => `${m.id} | ${m.name} | ${m.price}${m.referencial ? " (estimate, say it is to be confirmed)" : ""} | ${daysLabel(m)} | ${m.desc}`).join("\n")}

Branches: ${BRANCHES.map((b) => `${b.id}: ${b.city}, ${b.detail}`).join("; ")}.
Delivery costs ${BUSINESS.deliveryFee} Bs; coverage is confirmed by WhatsApp.
You do not know opening hours, ingredients, allergens or delivery times. Say so and point to WhatsApp +${BUSINESS.whatsapp} instead of guessing.`;

const json = (data, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store" } });

export function validMessages(messages) {
  return (
    Array.isArray(messages) &&
    messages.length > 0 &&
    messages.length <= MAX_MESSAGES &&
    messages.every((m) => m && (m.role === "user" || m.role === "assistant") && (typeof m.content === "string" || Array.isArray(m.content))) &&
    messages[0].role === "user" &&
    messages.at(-1).role === "user"
  );
}

async function chat(request, env) {
  if (!env.ANTHROPIC_API_KEY) return json({ error: "ai_unavailable" }, 503);

  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "forbidden" }, 403);

  if (env.CHAT_LIMIT) {
    const { success } = await env.CHAT_LIMIT.limit({ key: request.headers.get("cf-connecting-ip") || "local" });
    if (!success) return json({ error: "rate_limited" }, 429);
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ error: "too_large" }, 413);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  if (!validMessages(body?.messages)) return json({ error: "bad_messages" }, 400);

  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  try {
    const response = await client.beta.messages.create({
      model: env.PAMPE_MODEL || "claude-opus-5-6",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      cache_control: { type: "ephemeral" },
      system: [{ type: "text", text: `${SYSTEM}\nToday in Bolivia is ${DAY_NAMES[today()]}.` }],
      tools: TOOLS,
      messages: body.messages,
    });
    if (response.stop_reason === "refusal") return json({ error: "refused" }, 422);
    return json({ content: response.content, stop_reason: response.stop_reason });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return json({ error: "rate_limited" }, 429);
    if (error instanceof Anthropic.APIError) {
      console.error("Claude API error", error.status, error.message);
      return json({ error: "upstream" }, 502);
    }
    throw error;
  }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/chat") {
      return request.method === "POST" ? chat(request, env) : json({ error: "method_not_allowed" }, 405);
    }
    return env.ASSETS.fetch(request);
  },
};
