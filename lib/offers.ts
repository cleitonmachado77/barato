import { namesOtherPart } from "./buildSearch";
import { cacheGet, cacheSet } from "./cache";
import {
  cleanPartTitle,
  displayTitle,
  isPartListing,
  matchesPartQuery,
  modelOf,
  partQueryScore,
  sameVariant,
  variantKey,
  type VariantKey,
} from "./catalog";
import { filterFree, freeMatchScore, freeTokens, sameFreeProduct } from "./freeSearch";
import { fold, type ProductKey } from "./models";
import { PART_MAP } from "./parts";
import { recordPrice } from "./priceHistory";
import { correctQuery } from "./queryUnderstand";
import { minStorePrice, searchFreeStores, searchPartCatalog, type PartCatalog, type StoreHit } from "./storeSearch";
import { SEARCH_STORES, storeLink } from "./stores";
import type { NewOffer, OffersResponse, PartId, StoreId, StoreLink } from "./types";

export interface OfferListingInput {
  title: string;
  price?: number | null;
}

const MIN_RESULTS = 20;
const MAX_RESULTS = 30;

function money(value: number | null) {
  if (value == null || Number.isNaN(value) || value <= 0) return "Ver preço na loja";
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function slug(value: string) {
  return fold(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function toStores(hits: StoreHit[], query: string): StoreLink[] {
  return hits
    .map((hit) => ({
      ...storeLink(hit.store, query, hit.url),
      price: hit.price,
      priceLabel: money(hit.price),
      title: hit.title,
      image: hit.image,
    }))
    .sort((a, b) => a.price - b.price);
}

function makeOffer(id: string, title: string, query: string, hits: StoreHit[], extra: Partial<NewOffer> = {}): NewOffer {
  const stores = toStores(hits, query);
  const cheapest = stores[0];
  const price = cheapest.price || 0;
  return {
    id,
    title,
    query,
    price,
    priceLabel: stores.length > 1 ? `A partir de ${money(price)}` : money(price),
    image: cheapest.image || stores.find((store) => store.image)?.image || null,
    stores,
    cheapestStore: cheapest.id as StoreId,
    ...extra,
  };
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function cheapestPerStore(hits: StoreHit[]) {
  const best = new Map<StoreId, StoreHit>();
  for (const hit of hits) {
    const current = best.get(hit.store);
    if (!current || hit.price < current.price) best.set(hit.store, hit);
  }
  return [...best.values()];
}

interface Item {
  hit: StoreHit;
  model: ProductKey | null;
  rank: number;
}

interface Group {
  key: VariantKey;
  name: string;
  lead: Item;
  hits: StoreHit[];
}

function interleave<T extends { store: StoreId }>(items: T[]) {
  const byStore = SEARCH_STORES.map((store) => items.filter((item) => item.store === store.id));
  const ordered: T[] = [];
  const longest = Math.max(0, ...byStore.map((list) => list.length));
  for (let i = 0; i < longest; i++) for (const list of byStore) if (list[i]) ordered.push(list[i]);
  return ordered;
}

function prepare(part: PartId, hits: StoreHit[]): Item[] {
  const floor = minStorePrice(part);
  const items: Item[] = [];
  interleave(hits).forEach((raw, rank) => {
    const hit = { ...raw, title: cleanPartTitle(part, raw.title) };
    if (hit.price < floor || !isPartListing(part, hit.title)) return;
    const model = modelOf(part, hit.title);
    // Processador e placa de vídeo sem modelo reconhecido costumam ser ruído.
    if ((part === "cpu" || part === "gpu") && !model && !/\b(xeon|athlon|pentium|celeron|gt\s?\d{3,4}|threadripper)\b/i.test(hit.title)) return;
    items.push({ hit, model, rank });
  });

  // Descarta preços fora da curva dentro do mesmo modelo.
  const byModel = new Map<string, number[]>();
  for (const item of items) {
    if (!item.model) continue;
    byModel.set(item.model.key, [...(byModel.get(item.model.key) || []), item.hit.price]);
  }
  const medians = new Map([...byModel].filter(([, prices]) => prices.length >= 3).map(([key, prices]) => [key, median(prices)]));
  return items.filter((item) => {
    const mid = item.model ? medians.get(item.model.key) : undefined;
    return !mid || (item.hit.price >= mid * 0.5 && item.hit.price <= mid * 2.5);
  });
}

function groupVariants(part: PartId, items: Item[]) {
  const groups: Group[] = [];
  for (const item of items) {
    const key = variantKey(part, item.hit.title);
    const name = slug(displayTitle(item.hit.title));
    const group = groups.find((candidate) => {
      if (candidate.name === name) return true;
      const ratio = item.hit.price / candidate.lead.hit.price;
      return ratio > 0.6 && ratio < 1.65 && sameVariant(candidate.key, key);
    });
    if (!group) {
      groups.push({ key, name, lead: item, hits: [item.hit] });
      continue;
    }
    const same = group.hits.findIndex((hit) => hit.store === item.hit.store);
    if (same === -1) group.hits.push(item.hit);
    else if (item.hit.price < group.hits[same].price) group.hits[same] = item.hit;
  }
  return groups;
}

// Alterna modelos e marcas para a lista não repetir o mesmo tipo de produto.
function diversify(groups: Group[]) {
  const buckets = new Map<string, Group[]>();
  for (const group of groups) {
    const id = group.key.model || group.key.brand || group.lead.hit.store;
    buckets.set(id, [...(buckets.get(id) || []), group]);
  }
  const lists = [...buckets.values()];
  const spread: Group[] = [];
  for (let i = 0; spread.length < groups.length; i++) for (const list of lists) if (list[i]) spread.push(list[i]);
  const byStore = SEARCH_STORES.map((store) => spread.filter((group) => group.lead.hit.store === store.id));
  const out: Group[] = [];
  for (let i = 0; out.length < spread.length; i++) for (const list of byStore) if (list[i]) out.push(list[i]);
  return out;
}

function modelOffers(part: PartId, items: Item[]) {
  const byModel = new Map<string, Item[]>();
  for (const item of items) {
    if (!item.model) continue;
    byModel.set(item.model.key, [...(byModel.get(item.model.key) || []), item]);
  }
  return [...byModel.values()]
    .map((list) => {
      const model = list[0].model!;
      let hits = cheapestPerStore(list.map((item) => item.hit));
      if (hits.length >= 3) {
        const mid = median(hits.map((hit) => hit.price));
        hits = hits.filter((hit) => hit.price >= mid * 0.45 && hit.price <= mid * 2.2);
      }
      const ml = hits.find((hit) => hit.store === "mercadolivre");
      if (hits.length === 2 && ml && ml.price > Math.min(...hits.map((hit) => hit.price)) * 3) hits = hits.filter((hit) => hit !== ml);
      return { model, hits, count: list.length, rank: list[0].rank };
    })
    .sort((a, b) => b.hits.length - a.hits.length || b.count - a.count || a.rank - b.rank)
    .map(({ model, hits }) => ({
      hits,
      offer: makeOffer(`new-${part}-${slug(model.key)}`, model.label, model.query, hits, { modelKey: model.key }),
    }));
}

function variantOffer(part: PartId, group: Group, index: number) {
  const cheapest = [...group.hits].sort((a, b) => a.price - b.price)[0];
  const query = group.lead.model?.query || displayTitle(cheapest.title, 60).replace(/…$/, "");
  return makeOffer(`new-${part}-v${index}-${slug(cheapest.title).slice(0, 40)}`, displayTitle(cheapest.title), query, group.hits, {
    variant: true,
  });
}

function assemble(part: PartId, term: string, items: Item[], limit: number) {
  const offers: NewOffer[] = [];
  const used = new Set<string>();
  const take = (hits: StoreHit[]) => hits.forEach((hit) => used.add(hit.url));

  const models = modelOffers(part, items);
  const exact = Boolean(modelOf(part, term));
  // Processadores são iguais em qualquer loja; nas outras peças o modelo
  // abre a lista e as versões de cada marca completam.
  const head =
    part === "cpu"
      ? models.slice(0, limit)
      : exact
        ? models.slice(0, 1)
        : models.filter((entry, index) => index < 10 && (entry.hits.length > 1 || index < 4));
  for (const entry of head) {
    offers.push(entry.offer);
    take(entry.hits);
  }

  const rest = items.filter((item) => !used.has(item.hit.url) && (part !== "cpu" || !item.model));
  const groups = groupVariants(part, rest);
  const multi = groups.filter((group) => group.hits.length > 1).sort((a, b) => b.hits.length - a.hits.length || a.lead.rank - b.lead.rank);
  const single = diversify(groups.filter((group) => group.hits.length === 1));
  const titles = new Set(offers.map((offer) => slug(offer.title)));
  for (const group of [...multi, ...single]) {
    if (offers.length >= limit) break;
    const offer = variantOffer(part, group, offers.length);
    const title = slug(offer.title);
    if (titles.has(title)) continue;
    titles.add(title);
    offers.push(offer);
  }
  return offers;
}

function relatedItems(part: PartId, term: string, matched: Item[], pool: Item[]) {
  const seen = new Set(matched.map((item) => item.hit.url));
  const anchor = matched.length ? median(matched.map((item) => item.hit.price)) : 0;
  return pool
    .filter((item) => !seen.has(item.hit.url))
    .map((item) => {
      const score = partQueryScore(part, term, item.hit.title);
      const distance = anchor ? Math.abs(Math.log(item.hit.price / anchor)) : 0;
      return { item, score, distance };
    })
    .sort((a, b) => b.score - b.distance * 0.6 - (a.score - a.distance * 0.6))
    .map(({ item }) => item);
}

function offersFromCatalog(part: PartId, term: string, catalog: PartCatalog) {
  const main = prepare(part, catalog.hits);
  const known = new Set(main.map((item) => item.hit.url));
  const extra = prepare(part, catalog.extra).filter((item) => !known.has(item.hit.url));
  const pool = [...main, ...extra];
  const matched = pool.filter((item) => matchesPartQuery(part, term, item.hit.title));

  const offers = assemble(part, term, matched, MAX_RESULTS);
  if (offers.length < MIN_RESULTS) {
    const related = relatedItems(part, term, matched, pool);
    const shown = new Set(offers.map((offer) => offer.modelKey).filter(Boolean));
    const fill = assemble(
      part,
      PART_MAP[part].query,
      related.filter((item) => !item.model || !shown.has(item.model.key)),
      MIN_RESULTS + 4 - offers.length,
    );
    // Mantém os mais próximos da busca na frente.
    const order = new Map(related.map((item, index) => [item.hit.title, index]));
    fill.sort((a, b) => (order.get(a.stores[0].title || "") ?? 0) - (order.get(b.stores[0].title || "") ?? 0));
    for (const offer of fill) offers.push({ ...offer, id: `related-${offer.id}` });
  }
  if (offers.length < MIN_RESULTS) {
    const shownUrls = new Set(offers.flatMap((offer) => offer.stores.map((store) => store.url)));
    for (const item of [...matched, ...pool]) {
      if (offers.length >= MIN_RESULTS) break;
      const url = storeLink(item.hit.store, term, item.hit.url).url;
      if (shownUrls.has(url)) continue;
      shownUrls.add(url);
      offers.push(variantOffer(part, { key: variantKey(part, item.hit.title), name: "", lead: item, hits: [item.hit] }, offers.length));
    }
  }
  return offers;
}

const offersInflight = new Map<string, Promise<OffersResponse>>();

export async function buildOffers(
  part: PartId,
  query?: string,
  _listings: OfferListingInput[] = [],
  onEarly?: (response: OffersResponse) => void,
): Promise<OffersResponse> {
  const def = PART_MAP[part];
  // Fase 2: sinônimo e correção de digitação antes de qualquer busca.
  const corrected = correctQuery((query || def.query).trim());
  const term = corrected.query || (query || def.query).trim();
  if (namesOtherPart(part, term)) return { offers: [], query: term, part };

  const cacheKey = `offers-v43:${part}:${fold(term)}`;
  const cached = cacheGet<OffersResponse>(cacheKey);
  if (cached) return cached;
  const pending = offersInflight.get(cacheKey);
  if (pending) return pending;

  const correctedQuery = corrected.changed ? term : undefined;
  const job = (async () => {
    const catalog = await searchPartCatalog(
      part,
      term,
      onEarly &&
        ((partial) => {
          const early = offersFromCatalog(part, term, partial);
          if (early.length >= MIN_RESULTS) onEarly({ offers: early, query: term, part, correctedQuery, partial: true });
        }),
    );
    const offers = offersFromCatalog(part, term, catalog);

    for (const offer of offers) {
      if (!offer.modelKey) continue;
      for (const store of offer.stores) if (store.price != null) recordPrice(offer.modelKey, store.id, store.price);
    }

    const response: OffersResponse = { offers, query: term, part, correctedQuery };
    if (offers.length) cacheSet(cacheKey, response, catalog.complete ? 20 * 60 * 1000 : 45 * 1000);
    return response;
  })().finally(() => offersInflight.delete(cacheKey));
  offersInflight.set(cacheKey, job);
  return job;
}

export async function buildFreeOffers(query: string, onEarly?: (response: OffersResponse) => void): Promise<OffersResponse> {
  const term = query.trim().slice(0, 120);
  const all = await searchFreeStores(
    term,
    onEarly &&
      ((partial) => {
        const early = freeOffersFrom(term, partial);
        if (early.length >= MIN_RESULTS) onEarly({ offers: early, query: term, part: null, partial: true });
      }),
  );
  return { offers: freeOffersFrom(term, all), query: term, part: null };
}

function freeOffersFrom(term: string, all: StoreHit[]): NewOffer[] {
  const exact = filterFree(term, all, MIN_RESULTS);
  const tokens = freeTokens(term);
  const chosen = new Set(exact);
  const loose =
    exact.length < MIN_RESULTS * 2 && tokens.length > 1
      ? all
          .filter((hit) => !chosen.has(hit) && freeMatchScore(tokens[0], hit.title) === 1)
          .map((hit) => ({ hit, score: freeMatchScore(term, hit.title) }))
          .sort((a, b) => b.score - a.score)
          .map(({ hit }) => hit)
      : [];
  const hits = exact;

  // Intercala as lojas para nenhuma dominar o começo da lista.
  const ordered = interleave(hits);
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
    .slice(0, MAX_RESULTS)
    .map(({ items }) => items);
  for (const hit of loose) {
    if (ranked.length >= MIN_RESULTS + 4) break;
    if (ranked.some((items) => sameFreeProduct(items[0].title, hit.title))) continue;
    ranked.push([hit]);
  }

  return ranked.map((items, index) =>
    makeOffer(`free-${index}-${slug(items[0].title).slice(0, 40)}`, displayTitle(items[0].title, 90), term, items),
  );
}
