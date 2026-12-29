import { displayTitle, modelOf, sameVariant, variantKey } from "./catalog";
import { sameFreeProduct } from "./freeSearch";
import { fold } from "./models";
import type { Listing, NewOffer, PartId, SortMode } from "./types";

export interface UnifiedCard {
  id: string;
  title: string;
  image: string | null;
  listings: Listing[];
  offer: NewOffer | null;
}

function cheapest(listings: Listing[]) {
  return [...listings].sort((a, b) => (a.price ?? 9e9) - (b.price ?? 9e9))[0] || null;
}

export function cardBestPrice(card: UnifiedCard) {
  const used = cheapest(card.listings)?.price;
  const fresh = card.offer?.price;
  if (used == null) return fresh ?? null;
  if (fresh == null) return used;
  return Math.min(used, fresh);
}

export function unifyResults(part: PartId | null, listings: Listing[], offers: NewOffer[]): UnifiedCard[] {
  if (!part) {
    const fresh: UnifiedCard[] = offers.map((offer) => ({ id: offer.id, title: offer.title, image: offer.image, listings: [], offer }));
    const used: UnifiedCard[] = [];
    for (const listing of listings) {
      const match = [...fresh, ...used].find((card) => {
        const price = cardBestPrice(card);
        if (price && listing.price && (listing.price / price < 0.35 || listing.price / price > 2.5)) return false;
        return fold(card.title) === fold(listing.title) || sameFreeProduct(card.offer?.stores[0]?.title || card.title, listing.title);
      });
      if (match) {
        match.listings.push(listing);
        if (!match.image && listing.image) match.image = listing.image;
        continue;
      }
      used.push({ id: listing.id, title: listing.title, image: listing.image, listings: [listing], offer: null });
    }
    const mixed: UnifiedCard[] = [];
    for (let i = 0; i < Math.max(fresh.length, used.length); i++) {
      if (fresh[i]) mixed.push(fresh[i]);
      if (used[i]) mixed.push(used[i]);
    }
    return mixed;
  }
  const fresh: UnifiedCard[] = offers.map((offer) => ({ id: offer.id, title: offer.title, image: offer.image, listings: [], offer }));
  const byModel = new Map<string, UnifiedCard>();
  for (const card of fresh) if (card.offer?.modelKey) byModel.set(card.offer.modelKey, card);
  const variants = fresh
    .filter((card) => card.offer?.variant)
    .map((card) => ({ card, key: variantKey(part, card.offer!.stores[0]?.title || card.title) }));

  const used: UnifiedCard[] = [];
  const usedByModel = new Map<string, UnifiedCard>();
  const attach = (card: UnifiedCard, listing: Listing) => {
    card.listings.push(listing);
    if (!card.image && listing.image) card.image = listing.image;
  };

  for (const listing of listings) {
    const model = modelOf(part, listing.title);
    const key = variantKey(part, listing.title);
    const variant = variants.find(({ card, key: other }) => {
      const price = card.offer?.price;
      if (price && listing.price && (listing.price / price < 0.35 || listing.price / price > 2)) return false;
      return sameVariant(other, key);
    });
    if (variant) {
      attach(variant.card, listing);
      continue;
    }
    const canonical = model ? byModel.get(model.key) || usedByModel.get(model.key) : undefined;
    if (canonical) {
      attach(canonical, listing);
      continue;
    }
    const card: UnifiedCard = {
      id: model?.key || listing.id,
      title: model?.label || displayTitle(listing.title),
      image: listing.image,
      listings: [listing],
      offer: null,
    };
    if (model) usedByModel.set(model.key, card);
    used.push(card);
  }

  // Um anúncio usado a cada dois produtos novos, mantendo a ordem da busca.
  const mixed: UnifiedCard[] = [];
  let u = 0;
  fresh.forEach((card, index) => {
    if (index % 2 === 0 && u < 12 && used[u]) mixed.push(used[u++]);
    mixed.push(card);
  });
  return [...mixed, ...used.slice(u)];
}

export function sortUnified(cards: UnifiedCard[], sort: SortMode, keepOrder = false) {
  const copy = [...cards];
  copy.sort((a, b) => {
    if (sort === "price_asc") return (cardBestPrice(a) ?? 9e9) - (cardBestPrice(b) ?? 9e9);
    if (sort === "price_desc") return (cardBestPrice(b) ?? -1) - (cardBestPrice(a) ?? -1);
    if (sort === "distance") {
      const da = Math.min(...a.listings.map((item) => item.distanceKm ?? 9999), 9999);
      const db = Math.min(...b.listings.map((item) => item.distanceKm ?? 9999), 9999);
      if (da !== db) return da - db;
    }
    if (keepOrder) return 0;
    const usedA = a.listings.length ? 0 : 1;
    const usedB = b.listings.length ? 0 : 1;
    if (usedA !== usedB) return usedA - usedB;
    return fold(a.title).localeCompare(fold(b.title), "pt-BR");
  });
  return copy;
}

export function cheapestBySource(listings: Listing[], source: Listing["source"]) {
  return cheapest(listings.filter((item) => item.source === source));
}
