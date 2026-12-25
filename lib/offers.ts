import { cacheGet, cacheSet } from "./cache";
import { extractProduct, fold, type ProductKey } from "./models";
import { PART_MAP } from "./parts";
import { matchesQuery } from "./queryMatch";
import { findStoreOffers } from "./storeSearch";
import { STORES, storeLink } from "./stores";
import type { NewOffer, OffersResponse, PartId, StoreId, StoreLink } from "./types";

export interface OfferListingInput {
  title: string;
  price?: number | null;
}

function money(value: number | null) {
  if (value == null || Number.isNaN(value) || value <= 0) return "Ver preço na loja";
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function collectProducts(part: PartId, query: string, listings: OfferListingInput[]) {
  const groups = new Map<string, ProductKey & { usedPrice: number | null; order: number }>();
  listings.forEach((listing, index) => {
    if (!matchesQuery(query, listing.title)) return;
    const product = extractProduct(part, listing.title);
    if (!product) return;
    const current = groups.get(product.key);
    const price = listing.price && listing.price > 0 ? listing.price : null;
    if (!current) {
      groups.set(product.key, { ...product, usedPrice: price, order: index });
      return;
    }
    if (price != null && (current.usedPrice == null || price < current.usedPrice)) current.usedPrice = price;
  });

  if (!groups.size) {
    const fromQuery = extractProduct(part, query);
    if (fromQuery) groups.set(fromQuery.key, { ...fromQuery, usedPrice: null, order: 0 });
  }

  return [...groups.values()].sort((a, b) => a.order - b.order).slice(0, 20);
}

async function mapPool<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>) {
  const out: R[] = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next++;
      out[index] = await worker(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return out;
}

async function offerFromProduct(
  part: PartId,
  product: ProductKey & { usedPrice: number | null },
): Promise<NewOffer> {
  const hits = await findStoreOffers(part, product.key, product.query);
  const stores: StoreLink[] = STORES.map((store) => {
    const hit = hits[store.id];
    const link = storeLink(store.id, product.query, hit?.url);
    return {
      ...link,
      price: hit?.price ?? null,
      priceLabel: hit ? money(hit.price) : undefined,
      title: hit?.title,
      image: hit?.image ?? null,
    };
  });

  const pricedRefs = [
    ...stores.map((store) => store.price).filter((price): price is number => price != null && price > 0),
    ...(product.usedPrice && product.usedPrice > 0 ? [product.usedPrice] : []),
  ].sort((a, b) => a - b);
  if (pricedRefs.length >= 2) {
    const median = pricedRefs[Math.floor(pricedRefs.length / 2)];
    for (const store of stores) {
      if (store.price == null) continue;
      if (store.price < median * 0.45 || store.price > median * 2.4) {
        store.price = null;
        store.priceLabel = undefined;
      }
    }
  }

  const priced = stores.filter((store) => store.price != null).sort((a, b) => (a.price || 0) - (b.price || 0));
  const cheapest = priced[0] || null;
  const image = cheapest?.image || stores.find((store) => store.image)?.image || null;

  return {
    id: `new-${part}-${fold(product.key).replace(/[^a-z0-9]+/g, "-")}`,
    title: product.label,
    query: product.query,
    price: cheapest?.price ?? null,
    priceLabel: cheapest ? `A partir de ${money(cheapest.price || null)}` : "Ver preço na loja",
    image,
    stores,
    usedPrice: product.usedPrice,
    usedPriceLabel: product.usedPrice ? money(product.usedPrice) : undefined,
    cheapestStore: (cheapest?.id as StoreId | undefined) || null,
  };
}

export async function buildOffers(
  part: PartId,
  query?: string,
  listings: OfferListingInput[] = [],
): Promise<OffersResponse> {
  const def = PART_MAP[part];
  const term = (query || def.query).trim();
  const products = collectProducts(part, term, listings);
  const cacheKey = JSON.stringify({
    v: 26,
    part,
    term,
    products: products.map((item) => [item.key, item.usedPrice]),
  });
  const cached = cacheGet<OffersResponse>(cacheKey);
  if (cached) return cached;

  const offers = await mapPool(products, 3, (product) => offerFromProduct(part, product));
  offers.sort((a, b) => {
    if (a.price == null && b.price == null) return 0;
    if (a.price == null) return 1;
    if (b.price == null) return -1;
    return a.price - b.price;
  });

  const response = { offers, query: term, part };
  cacheSet(cacheKey, response);
  return response;
}
