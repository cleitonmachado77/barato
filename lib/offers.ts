import { namesOtherPart } from "./buildSearch";
import { cacheGet, cacheSet } from "./cache";
import { filterFree, sameFreeProduct } from "./freeSearch";
import { extractProduct, fold, type ProductKey } from "./models";
import { PART_MAP } from "./parts";
import { matchesQuery } from "./queryMatch";
import { POPULAR_PRODUCTS } from "./popular";
import { recordPrice } from "./priceHistory";
import { correctQuery } from "./queryUnderstand";
import { discoverProducts, findStoreOffers, mercadoForPart, searchFreeStores, type StoreHit } from "./storeSearch";
import { SEARCH_STORES, storeLink } from "./stores";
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
  product: ProductKey & { usedPrice: number | null; seeds?: StoreHit[] },
  mercado: ReturnType<typeof mercadoForPart>,
): Promise<NewOffer> {
  const hits = await findStoreOffers(part, product.key, product.query, product.seeds || [], mercado);
  const stores: StoreLink[] = SEARCH_STORES.map((store) => {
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

  // Só preços de loja nova entram na mediana: misturar o usado (bem mais
  // barato) apagava loja nova legítima de produto antigo/descontinuado.
  // E só filtra com as 3 lojas precificadas; com 1-2 preços, mostra o que há.
  const pricedRefs = stores
    .map((store) => store.price)
    .filter((price): price is number => price != null && price > 0)
    .sort((a, b) => a - b);
  if (pricedRefs.length >= 3) {
    const median = pricedRefs[Math.floor(pricedRefs.length / 2)];
    for (const store of stores) {
      if (store.price == null) continue;
      // Teto folgado (4x): produto descontinuado tem loja nova cara de
      // verdade. O corte que importa é o de baixo (variante/acessório).
      if (store.price < median * 0.45 || store.price > median * 4) {
        store.price = null;
        store.priceLabel = undefined;
      }
    }
  }

  // Anúncio isolado do Mercado Livre muito acima da única outra loja.
  const ml = stores.find((store) => store.id === "mercadolivre");
  if (pricedRefs.length === 2 && ml?.price && ml.price > pricedRefs[0] * 3) {
    ml.price = null;
    ml.priceLabel = undefined;
  }

  for (const store of stores) {
    if (store.price != null) recordPrice(product.key, store.id, store.price);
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
  // Fase 2: sinônimo e correção de digitação antes de qualquer busca.
  const corrected = correctQuery((query || def.query).trim());
  const term = corrected.query || (query || def.query).trim();
  const generic = !extractProduct(part, term);
  type Candidate = ProductKey & { usedPrice: number | null; order: number; seeds?: StoreHit[] };
  const products: Candidate[] = collectProducts(part, term, listings).slice(0, generic ? 12 : 20);

  // Fase 1: busca genérica não depende mais só de anúncio usado — o
  // catálogo das lojas sugere os produtos. Busca exata (modelo) não
  // ganha vizinhos: continua focada no modelo pedido.
  const otherPart = namesOtherPart(part, term);
  const mercado = otherPart ? Promise.resolve(null) : mercadoForPart(part, term).catch(() => null);
  if (generic && !otherPart) {
    const discovered = await discoverProducts(part, term, mercado).catch(() => []);
    for (const item of discovered) {
      const existing = products.find((product) => product.key === item.key);
      if (existing) {
        existing.seeds = item.seeds;
        continue;
      }
      if (products.length >= 12) continue;
      products.push({ key: item.key, label: item.label, query: item.query, usedPrice: null, order: 100 + products.length, seeds: item.seeds });
    }
    // Fase 3: catálogo fraco? Os populares da categoria garantem cobertura.
    if (products.length < 4) {
      for (const popularQuery of POPULAR_PRODUCTS[part]) {
        if (products.length >= 8) break;
        const product = extractProduct(part, popularQuery);
        if (!product || products.some((item) => item.key === product.key)) continue;
        if (!matchesQuery(term, `${product.label} ${product.query}`)) continue;
        products.push({ ...product, usedPrice: null, order: 200 + products.length });
      }
    }
  }

  const cacheKey = JSON.stringify({
    v: 41,
    part,
    term,
    products: products.map((item) => [item.key, item.usedPrice]),
  });
  const cached = cacheGet<OffersResponse>(cacheKey);
  if (cached) return cached;

  // Produto sem preço em nenhuma loja não vira oferta: nada de card
  // mostrando só "Ver loja".
  const offers = (await mapPool(products, 6, (product) => offerFromProduct(part, product, mercado))).filter(
    (offer) => offer.price != null,
  );
  if (generic) {
    // Fase 4 (ranking): em busca genérica, quem está em mais lojas sobe;
    // desempate pelo menor preço.
    const coverage = (offer: NewOffer) => offer.stores.filter((store) => store.price != null).length;
    offers.sort((a, b) => coverage(b) - coverage(a) || (a.price || 0) - (b.price || 0));
  } else {
    offers.sort((a, b) => {
      if (a.price == null && b.price == null) return 0;
      if (a.price == null) return 1;
      if (b.price == null) return -1;
      return a.price - b.price;
    });
  }

  const response: OffersResponse = { offers, query: term, part, correctedQuery: corrected.changed ? term : undefined };
  const ml = await mercado;
  cacheSet(cacheKey, response, ml && !ml.ok ? 60 * 1000 : undefined);
  return response;
}

function shortTitle(title: string) {
  const clean = title.replace(/\s+/g, " ").trim();
  if (clean.length <= 90) return clean;
  const cut = clean.slice(0, 90);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 60)).replace(/[\s,;:|–-]+$/, "")}…`;
}

export async function buildFreeOffers(query: string): Promise<OffersResponse> {
  const term = query.trim().slice(0, 120);
  const hits = filterFree(term, await searchFreeStores(term));

  // Intercala as lojas para nenhuma dominar o começo da lista.
  const byStore = SEARCH_STORES.map((store) => hits.filter((hit) => hit.store === store.id));
  const ordered: StoreHit[] = [];
  const longest = Math.max(0, ...byStore.map((list) => list.length));
  for (let i = 0; i < longest; i++) {
    for (const list of byStore) if (list[i]) ordered.push(list[i]);
  }

  const groups: StoreHit[][] = [];
  for (const hit of ordered) {
    const group = groups.find((items) => {
      const lead = items[0];
      const ratio = hit.price / lead.price;
      return ratio > 0.45 && ratio < 2.2 && sameFreeProduct(lead.title, hit.title);
    });
    if (!group) {
      groups.push([hit]);
      continue;
    }
    const same = group.findIndex((item) => item.store === hit.store);
    if (same === -1) group.push(hit);
    else if (hit.price < group[same].price) group[same] = hit;
  }

  const ranked = groups
    .map((items, index) => ({ items, index }))
    .sort((a, b) => b.items.length - a.items.length || a.index - b.index)
    .slice(0, 18)
    .map(({ items }) => items);

  const offers: NewOffer[] = ranked.map((items, index) => {
    const stores = items
      .map((hit) => ({
        ...storeLink(hit.store, term, hit.url),
        price: hit.price,
        priceLabel: money(hit.price),
        title: hit.title,
        image: hit.image,
      }))
      .sort((a, b) => a.price - b.price);
    const cheapest = stores[0];
    const image = cheapest.image || stores.find((store) => store.image)?.image || null;
    return {
      id: `free-${index}-${fold(items[0].title).replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`,
      title: shortTitle(items[0].title),
      query: term,
      price: cheapest.price,
      priceLabel: stores.length > 1 ? `A partir de ${money(cheapest.price)}` : money(cheapest.price),
      image,
      stores,
      cheapestStore: cheapest.id,
    };
  });

  return { offers, query: term, part: null };
}
