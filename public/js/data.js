// Single source of truth for the site, the cart and Pampe AI (browser and Worker).
// `referencial: true` means the price was NOT found on the brand's own channels.
// The owner must confirm every price, promo, phone number and branch before launch.

export const BUSINESS = {
  name: "Pollos Pampeño",
  slogan: "Rico hasta el codo",
  whatsapp: "59167792464", // shown on screen in the brand's burger promo video
  timezone: "America/La_Paz",
  deliveryFee: 5,
  tiktok: "https://www.tiktok.com/@pollo_el_pampe",
  instagram: "https://www.instagram.com/pollo_pampeno_/",
};

export const BRANCHES = [
  { id: "canaveral", city: "Santa Cruz", name: "Cañaveral", detail: "Sucursal Cañaveral" },
  { id: "plan3000", city: "Santa Cruz", name: "Plan 3000", detail: "Sucursal Plan 3000" },
  { id: "cocha", city: "Cochabamba", name: "Estadio", detail: "Av. Libertador Bolívar, frente al Estadio Félix Capriles" },
];

export const CATEGORIES = [
  { id: "pollo", label: "Pollo broaster" },
  { id: "promos", label: "Promos" },
  { id: "burgers", label: "Burgers" },
  { id: "extras", label: "Extras y bebidas" },
];

// days: 0 = domingo ... 6 = sábado. Omit for every day.
export const MENU = [
  { id: "economico", cat: "pollo", name: "Broaster Económico", price: 14, referencial: true, img: "presas",
    desc: "Una presa dorada con papas y arroz de yapa.", aliases: ["economico", "broaster", "económico", "pollito"] },
  { id: "plato", cat: "pollo", name: "Plato Pampeño", price: 25, referencial: true, img: "plato-pampeno",
    desc: "Cuarto de pollo crocante, papas fritas, arroz con verduras.", aliases: ["plato", "cuarto", "quarter"] },
  { id: "salchipollo", cat: "pollo", name: "Salchipollo", price: 22, referencial: true, img: "salchipollo",
    desc: "Presa broaster, salchicha, arroz y papas. Para el hambre grande.", aliases: ["salchipollo", "salchi"] },
  { id: "promo-cuartos", cat: "promos", name: "2 Cuartos x 40", price: 40, img: "dos-cuartos", days: [4, 5],
    desc: "Dos cuartos con sus salsas. En el local o para llevar.", aliases: ["2 cuartos", "dos cuartos", "2x40", "two quarters"] },
  { id: "promo-burger", cat: "promos", name: "Pampeño Burger a 15", price: 15, img: "hamburguesa", days: [5, 6],
    desc: "Precio de promo en la burger con huevo y queso.", aliases: ["promo burger", "burger promo", "promo hamburguesa"] },
  { id: "burger", cat: "burgers", name: "Pampeño Burger", price: 20, referencial: true, img: "hamburguesa-plancha",
    desc: "Carne a la plancha, huevo, queso y verduras frescas.", aliases: ["burger", "hamburguesa", "burguer"] },
  { id: "papas", cat: "extras", name: "Porción de papas", price: 8, referencial: true,
    desc: "Papas fritas recién salidas.", aliases: ["papas", "fries", "papa"] },
  { id: "arroz", cat: "extras", name: "Porción de arroz", price: 5, referencial: true,
    desc: "Arroz con zanahoria y cebollín.", aliases: ["arroz", "rice"] },
  { id: "soda", cat: "extras", name: "Gaseosa personal", price: 6, referencial: true,
    desc: "Bien fría.", aliases: ["gaseosa", "soda", "coca", "drink", "refresco"] },
  { id: "soda-familiar", cat: "extras", name: "Gaseosa 2 litros", price: 15, referencial: true,
    desc: "Para toda la mesa.", aliases: ["2 litros", "familiar"] },
];
