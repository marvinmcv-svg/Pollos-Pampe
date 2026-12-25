# Pollos Pampeño

Website for Pollos Pampeño with online ordering and **Pampe AI**, a virtual receptionist. Static files in `public/`, plus a small Cloudflare Worker for the AI chat.

## Run it

```bash
npm install
npm run dev
npm test
```

## Deploy (Cloudflare Workers)

```bash
npx wrangler deploy
```

## How ordering works

The visitor builds an order on the page or by chatting with Pampe, then taps **Enviar por WhatsApp**. WhatsApp opens with the order written out. Nothing is placed until the customer sends it and the branch confirms. There is no database and no online payment.

## Pampe AI

- Without an API key, a built-in guided receptionist handles menu, promos, order, branches and checkout.
- With a key, chat goes to Claude, which can edit the real cart:

```bash
npx wrangler secret put ANTHROPIC_API_KEY
```

The default model is `claude-opus-5-6` (override with the `PAMPE_MODEL` variable). It needs 30-day data retention on the API account and every message is billed. Server-side refusal fallbacks are enabled. Chat is rate limited to 20 requests per minute per visitor. The AI path has not been tested against the live API.

## Confirm before going live

Edit `public/js/data.js` for all of these.

- [ ] **WhatsApp number.** The site uses 67792464 (shown in a brand video). A third-party listing shows 62699266.
- [ ] **Prices.** Items with `*` are unconfirmed, including the 14 Bs Económico (also in the hero sticker in `index.html`). A July 2026 Friendship Day video showed pollito 10 Bs, pierna y contra 10 Bs, pecho y ala 12 Bs.
- [ ] **Promos.** 2 cuartos x 40 (Thu, Fri) and Burger 15 (Fri, Sat) come from past videos and may have ended.
- [ ] **Delivery fee** (5 Bs is a placeholder).
- [ ] **Branches, addresses and opening hours.** The takeaway bag lists older addresses than the recent videos.
- [ ] **Photo consent.** Photos show staff and customers.
- [ ] **Better photos.** All food images are frames from TikTok videos. Real photos would be the biggest visual upgrade.

## Credits

Logo, photos and video: Pollos Pampeño ([@pollo_el_pampe](https://www.tiktok.com/@pollo_el_pampe)). Fonts: Lilita One and Figtree (SIL OFL). Design process: the [cook](https://github.com/Leonxlnx/cook) skill, logged in `cook/`.
