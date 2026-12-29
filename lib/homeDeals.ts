import { cacheGet, cacheSet } from "./cache";
import { catalogProduct, fold } from "./models";
import { PART_MAP } from "./parts";
import { isStoreUrl, safeImage } from "./safeUrl";
import { kabumDeals, searchDeals, type DealHit } from "./storeSearch";
import { SEARCH_STORES, storeLink } from "./stores";
import type { PartId, StoreId } from "./types";

export interface HomeDeal {
  id: string;
  part: PartId;
  partName: string;
  title: string;
  price: number;
  priceLabel: string;
  oldPrice: number | null;
  oldPriceLabel: string | null;
  savingsLabel: string | null;
  checkedAt: number;
  discountPct: number;
  image: string | null;
  store: StoreId;
  storeName: string;
  url: string;
  affiliate: boolean;
}

const MIN_PRICE: Record<PartId, number> = {
  cpu: 250,
  motherboard: 250,
  ram: 100,
  gpu: 600,
  storage: 120,
  psu: 150,
  case: 120,
  cooler: 60,
};

const MIN_DISCOUNT = 5;
const MAX_DISCOUNT: Partial<Record<StoreId, number>> = { amazon: 60, shopee: 50, kabum: 60 };

const DEAL_QUERIES: Array<{ part: PartId; query: string }> = [
  { part: "cpu", query: "processador amd ryzen" },
  { part: "cpu", query: "processador intel core i5" },
  { part: "gpu", query: "placa de video rtx" },
  { part: "motherboard", query: "placa mae b550" },
  { part: "ram", query: "memoria ram ddr4 16gb" },
  { part: "storage", query: "ssd nvme 1tb" },
  { part: "psu", query: "fonte atx 650w" },
  { part: "case", query: "gabinete gamer" },
  { part: "cooler", query: "water cooler 240mm" },
];

const EXCLUDED_TITLE =
  /(tarjeta|fuente|gabinete para pc gamer con|open\s*box|\busad[oa]s?\b|seminov|recondicionad|notebook|laptop|so-?dimm|servidor|\becc\b|kit\s*upgrade|\bcombo\b|ventoinha|extern[oa]|portatil|vigilancia|skyhawk|\bnas\b|ironwolf|\bdvr\b|^(adaptador|cabo|suporte|case|capa)|case para|gaveta|enclosure|testador|pasta termica|adesivo)/;
const WORKSTATION = /\b(ai top|nvidia quadro|quadro rtx|rtx pro|rtx a\d{3,4}|radeon pro|threadripper|xeon|epyc|workstation)\b/;

type RawDeal = {
  key: string;
  part: PartId;
  title: string;
  price: number;
  oldPrice: number | null;
  discountPct: number;
  image: string;
  store: StoreId;
  url: string;
};

function money(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function toRawDeal(part: PartId, hit: DealHit): RawDeal | null {
  const title = hit.title.replace(/\s+/g, " ").trim();
  const text = fold(title);
  if (!hit.image || !safeImage(hit.image) || !isStoreUrl(hit.store, hit.url) || hit.price < MIN_PRICE[part]) return null;
  if (EXCLUDED_TITLE.test(text) || WORKSTATION.test(text)) return null;
  const product = catalogProduct(part, title);
  if (!product) return null;

  let discountPct = 0;
  if (hit.oldPrice) {
    discountPct = Math.round((1 - hit.price / hit.oldPrice) * 100);
    if (discountPct < MIN_DISCOUNT || discountPct > (MAX_DISCOUNT[hit.store] || 60)) return null;
  } else if (hit.store !== "mercadolivre") {
    return null;
  }

  const key =
    part === "case" || part === "cooler" ? `${part}:${text.replace(/[^a-z0-9]+/g, " ").trim().slice(0, 40)}` : product.key;
  return {
    key,
    part,
    title,
    price: hit.price,
    oldPrice: hit.oldPrice,
    discountPct,
    image: hit.image,
    store: hit.store,
    url: hit.url,
  };
}

const PART_ORDER: PartId[] = ["gpu", "cpu", "storage", "ram", "motherboard", "psu", "cooler", "case"];

function byDiscount(a: RawDeal, b: RawDeal) {
  if (a.discountPct || b.discountPct) return b.discountPct - a.discountPct || a.price - b.price;
  return PART_ORDER.indexOf(a.part) - PART_ORDER.indexOf(b.part);
}

function pickDeals(raw: RawDeal[], limit = 12) {
  // Descarta preços muito fora da faixa do mesmo produto.
  const prices = new Map<string, number[]>();
  for (const deal of raw) prices.set(deal.key, [...(prices.get(deal.key) || []), deal.price]);
  const sane = raw.filter((deal) => {
    const list = [...(prices.get(deal.key) || [])].sort((a, b) => a - b);
    if (list.length < 3) return true;
    const median = list[Math.floor(list.length / 2)];
    return deal.price >= median * 0.55 && deal.price <= median * 1.8;
  });

  const queues = SEARCH_STORES.map((store) => sane.filter((deal) => deal.store === store.id).sort(byDiscount)).sort(
    (a, b) => (b[0]?.discountPct || 0) - (a[0]?.discountPct || 0),
  );
  const picked: RawDeal[] = [];
  const keys = new Set<string>();
  const perPart = new Map<PartId, number>();

  const perStore = queues.map(() => 0);
  while (picked.length < limit) {
    const order = queues.map((_, index) => index).sort((a, b) => perStore[a] - perStore[b]);
    let chosen: { index: number; deal: RawDeal } | null = null;
    for (const index of order) {
      for (const maxPerPart of [1, 2, 3]) {
        const deal = queues[index].find((item) => !keys.has(item.key) && (perPart.get(item.part) || 0) < maxPerPart);
        if (deal) {
          chosen = { index, deal };
          break;
        }
      }
      if (chosen) break;
    }
    if (!chosen) break;
    picked.push(chosen.deal);
    keys.add(chosen.deal.key);
    perPart.set(chosen.deal.part, (perPart.get(chosen.deal.part) || 0) + 1);
    perStore[chosen.index] += 1;
  }
  // As peças mais procuradas abrem a vitrine.
  return picked.sort(
    (a, b) =>
      Number(!a.discountPct) - Number(!b.discountPct) || PART_ORDER.indexOf(a.part) - PART_ORDER.indexOf(b.part),
  );
}

function toHomeDeal(deal: RawDeal, checkedAt: number): HomeDeal {
  const link = storeLink(deal.store, deal.title, deal.url);
  return {
    id: `${deal.store}-${fold(deal.title).replace(/[^a-z0-9]+/g, "-").slice(0, 60)}`,
    part: deal.part,
    partName: PART_MAP[deal.part].name,
    title: deal.title,
    price: deal.price,
    priceLabel: money(deal.price),
    oldPrice: deal.oldPrice,
    oldPriceLabel: deal.oldPrice ? money(deal.oldPrice) : null,
    savingsLabel: deal.oldPrice && deal.oldPrice > deal.price ? money(deal.oldPrice - deal.price) : null,
    checkedAt,
    discountPct: deal.discountPct,
    image: deal.image,
    store: deal.store,
    storeName: link.name,
    url: link.url,
    affiliate: link.affiliate,
  };
}

const CACHE_KEY = "home-deals-v9";
let inflight: Promise<HomeDeal[]> | null = null;
let lastGood: HomeDeal[] = [];

export async function loadHomeDeals(): Promise<HomeDeal[]> {
  const cached = cacheGet<HomeDeal[]>(CACHE_KEY);
  if (cached) return cached;
  if (inflight) return lastGood.length ? lastGood : inflight;

  inflight = (async () => {
    const batches = await Promise.all([
      kabumDeals().then((hits) =>
        hits.map((hit) => toRawDeal(hit.part, hit)).filter((deal): deal is RawDeal => Boolean(deal)),
      ),
      ...DEAL_QUERIES.map(async ({ part, query }) =>
        (await searchDeals(query)).map((hit) => toRawDeal(part, hit)).filter((deal): deal is RawDeal => Boolean(deal)),
      ),
    ]);
    const checkedAt = Date.now();
    const deals = pickDeals(batches.flat()).map((deal) => toHomeDeal(deal, checkedAt));
    const complete = SEARCH_STORES.every((store) => deals.some((deal) => deal.store === store.id));
    if (deals.length) {
      cacheSet(CACHE_KEY, deals, complete ? 60 * 60 * 1000 : 5 * 60 * 1000);
      lastGood = deals;
    }
    return deals.length ? deals : lastGood;
  })().finally(() => {
    inflight = null;
  });
  return lastGood.length ? lastGood : inflight;
}
