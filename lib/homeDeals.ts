import { cacheGet, cacheSet } from "./cache";
import { extractProduct, fold } from "./models";
import { isRelevant, PART_MAP } from "./parts";
import { storeLink } from "./stores";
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
  discountPct: number;
  image: string | null;
  store: StoreId;
  storeName: string;
  url: string;
  affiliate: boolean;
}

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const MIN_PRICE: Record<PartId, number> = {
  cpu: 120,
  motherboard: 150,
  ram: 60,
  gpu: 250,
  storage: 50,
  psu: 90,
  case: 70,
  cooler: 35,
};

const QUERIES: Array<{ part: PartId; query: string }> = [
  { part: "cpu", query: "processador ryzen 5 5600" },
  { part: "cpu", query: "processador core i5 12400" },
  { part: "gpu", query: "placa de video rtx 4060" },
  { part: "gpu", query: "placa de video rx 7600" },
  { part: "motherboard", query: "placa mae b550" },
  { part: "ram", query: "memoria ram ddr4 16gb" },
  { part: "storage", query: "ssd nvme 1tb" },
  { part: "psu", query: "fonte 650w 80 plus" },
  { part: "case", query: "gabinete gamer" },
  { part: "cooler", query: "water cooler 240" },
];

const STORE_NAME: Record<"kabum" | "terabyte", string> = {
  kabum: "KaBuM",
  terabyte: "Terabyte",
};

const QUERY_STOP = new Set([
  "processador",
  "placa",
  "mae",
  "video",
  "memoria",
  "fonte",
  "gabinete",
  "gamer",
  "plus",
  "water",
  "cooler",
]);

const COMPLETE_PC = /(^pc\b|\bpc\s+(gamer|para)|computador|notebook|ultrabook|laptop|setup\s*gamer)/i;

function queryTokens(query: string) {
  return fold(query)
    .split(/[^a-z0-9]+/)
    .filter((token) => token && !QUERY_STOP.has(token) && (token.length >= 3 || /\d{3,}/.test(token) || /^(rx|i[3579])$/.test(token)));
}

function matchesDealQuery(query: string, title: string) {
  const tokens = queryTokens(query);
  if (!tokens.length) return true;
  const hay = fold(title);
  return tokens.every((token) => hay.includes(token));
}

function usableTitle(part: PartId, query: string, title: string) {
  if (COMPLETE_PC.test(title)) return false;
  if (!isRelevant(part, title)) return false;
  return matchesDealQuery(query, title);
}

function money(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function discountPct(price: number, oldPrice: number | null) {
  if (oldPrice == null || oldPrice <= price) return 0;
  return Math.round((1 - price / oldPrice) * 100);
}

async function fetchJson(url: string) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json", "Accept-Language": "pt-BR" },
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as unknown;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

type RawDeal = {
  part: PartId;
  title: string;
  price: number;
  oldPrice: number | null;
  discountPct: number;
  image: string | null;
  store: "kabum" | "terabyte";
  url: string;
};

async function kabumDeals(part: PartId, query: string): Promise<RawDeal[]> {
  const data = (await fetchJson(
    "https://servicespub.prod.api.aws.grupokabum.com.br/catalog/v2/products?query=" +
      encodeURIComponent(query) +
      "&page_size=20&page_number=1",
  )) as {
    data?: Array<{
      id: number;
      attributes?: {
        title?: string;
        price?: number;
        price_with_discount?: number;
        old_price?: number;
        discount_percentage?: number;
        available?: boolean;
        is_openbox?: boolean;
        product_link?: string;
        photos?: { m?: string[]; g?: string[] };
      };
    }>;
  } | null;

  const deals: RawDeal[] = [];
  for (const item of data?.data || []) {
    const attr = item.attributes;
    if (!attr?.title || attr.is_openbox || attr.available === false) continue;
    if (!usableTitle(part, query, attr.title)) continue;
    const price = Number(attr.price_with_discount || attr.price);
    if (!Number.isFinite(price) || price < MIN_PRICE[part]) continue;
    const listed = Number(attr.old_price) > price ? Number(attr.old_price) : Number(attr.price);
    const oldPrice = Number.isFinite(listed) && listed > price ? listed : null;
    const pct = Math.max(Number(attr.discount_percentage) || 0, discountPct(price, oldPrice));
    deals.push({
      part,
      title: attr.title,
      price,
      oldPrice,
      discountPct: pct,
      image: attr.photos?.g?.[0] || attr.photos?.m?.[0] || null,
      store: "kabum",
      url: `https://www.kabum.com.br/produto/${item.id}/${attr.product_link || ""}`,
    });
  }
  return deals;
}

async function terabyteDeals(part: PartId, query: string): Promise<RawDeal[]> {
  const data = (await fetchJson(
    "https://search-api.terabyteshop.com.br/api/search/?q=" + encodeURIComponent(query) + "&limit=20&page=1",
  )) as {
    products?: Array<{
      nome?: string;
      preco?: number;
      precoAntigo?: number;
      precoDe?: number;
      slug?: string;
      imagem?: string;
      estoque?: number;
      externalId?: string;
      id?: number;
      isPromo?: number;
      promoDiscount?: string;
    }>;
  } | null;

  const deals: RawDeal[] = [];
  for (const item of data?.products || []) {
    if (!item.nome || item.estoque === 0) continue;
    if (!usableTitle(part, query, item.nome)) continue;
    const price = Number(item.preco);
    if (!Number.isFinite(price) || price < MIN_PRICE[part]) continue;
    const listed = Number(item.precoAntigo);
    const oldPrice = Number.isFinite(listed) && listed > price * 1.03 ? listed : null;
    const pct = discountPct(price, oldPrice);
    const id = item.externalId || item.id;
    deals.push({
      part,
      title: item.nome,
      price,
      oldPrice,
      discountPct: pct,
      image: item.imagem || null,
      store: "terabyte",
      url:
        id && item.slug
          ? `https://www.terabyteshop.com.br/produto/${id}/${item.slug}`
          : `https://www.terabyteshop.com.br/busca?str=${encodeURIComponent(query)}`,
    });
  }
  return deals;
}

function productKey(deal: RawDeal) {
  const extracted = extractProduct(deal.part, deal.title);
  return extracted?.key || `${deal.part}:${fold(deal.title).slice(0, 48)}`;
}

function pickDeals(raw: RawDeal[], limit = 12) {
  const best = new Map<string, RawDeal>();
  for (const deal of raw) {
    const key = productKey(deal);
    const current = best.get(key);
    if (!current) {
      best.set(key, deal);
      continue;
    }
    const betterPromo = deal.discountPct > current.discountPct;
    const cheaper = deal.discountPct === current.discountPct && deal.price < current.price;
    if (betterPromo || cheaper) best.set(key, deal);
  }

  const ranked = [...best.values()].sort((a, b) => {
    const promoA = a.discountPct >= 5 ? 1 : 0;
    const promoB = b.discountPct >= 5 ? 1 : 0;
    if (promoA !== promoB) return promoB - promoA;
    if (a.discountPct !== b.discountPct) return b.discountPct - a.discountPct;
    return a.price - b.price;
  });

  const picked: RawDeal[] = [];
  const perPart = new Map<PartId, number>();
  const perStore = new Map<RawDeal["store"], number>();
  const take = (deal: RawDeal, maxPerPart: number, maxPerStore: number) => {
    if (picked.length >= limit) return;
    const partCount = perPart.get(deal.part) || 0;
    const storeCount = perStore.get(deal.store) || 0;
    if (partCount >= maxPerPart || storeCount >= maxPerStore) return;
    if (picked.includes(deal)) return;
    picked.push(deal);
    perPart.set(deal.part, partCount + 1);
    perStore.set(deal.store, storeCount + 1);
  };

  for (const deal of ranked) take(deal, 2, 7);
  for (const deal of ranked) take(deal, 2, 12);
  for (const deal of ranked) take(deal, 3, 12);
  return picked;
}

function toHomeDeal(deal: RawDeal): HomeDeal {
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
    discountPct: deal.discountPct,
    image: deal.image,
    store: deal.store,
    storeName: STORE_NAME[deal.store],
    url: link.url,
    affiliate: link.affiliate,
  };
}

export async function loadHomeDeals(): Promise<HomeDeal[]> {
  const cached = cacheGet<HomeDeal[]>("home-deals-v2");
  if (cached) return cached;

  const batches = await Promise.all(
    QUERIES.flatMap(({ part, query }) => [kabumDeals(part, query), terabyteDeals(part, query)]),
  );
  const deals = pickDeals(batches.flat()).map(toHomeDeal);
  if (deals.length) cacheSet("home-deals-v2", deals);
  return deals;
}
