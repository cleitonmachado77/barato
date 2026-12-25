import { extractProduct, fold } from "./models";
import type { Listing, NewOffer, PartId, SortMode } from "./types";

export interface UnifiedCard {
  id: string;
  title: string;
  image: string | null;
  listings: Listing[];
  offer: NewOffer | null;
}

function listingKey(part: PartId, listing: Listing) {
  return extractProduct(part, listing.title)?.key || listing.id;
}

function offerKey(part: PartId, offer: NewOffer) {
  return extractProduct(part, offer.title)?.key || extractProduct(part, offer.query)?.key || offer.id;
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

export function unifyResults(part: PartId, listings: Listing[], offers: NewOffer[]): UnifiedCard[] {
  const cards = new Map<string, UnifiedCard>();

  for (const listing of listings) {
    const key = listingKey(part, listing);
    const product = extractProduct(part, listing.title);
    const current = cards.get(key);
    if (!current) {
      cards.set(key, {
        id: key,
        title: product?.label || listing.title,
        image: listing.image,
        listings: [listing],
        offer: null,
      });
      continue;
    }
    current.listings.push(listing);
    if (!current.image && listing.image) current.image = listing.image;
  }

  for (const offer of offers) {
    const key = offerKey(part, offer);
    const current = cards.get(key);
    if (!current) {
      cards.set(key, {
        id: key,
        title: offer.title,
        image: offer.image,
        listings: [],
        offer,
      });
      continue;
    }
    current.offer = offer;
    current.title = offer.title || current.title;
    if (offer.image) current.image = offer.image;
  }

  return [...cards.values()];
}

export function sortUnified(cards: UnifiedCard[], sort: SortMode) {
  const copy = [...cards];
  copy.sort((a, b) => {
    if (sort === "price_asc") return (cardBestPrice(a) ?? 9e9) - (cardBestPrice(b) ?? 9e9);
    if (sort === "price_desc") return (cardBestPrice(b) ?? -1) - (cardBestPrice(a) ?? -1);
    if (sort === "distance") {
      const da = Math.min(...a.listings.map((item) => item.distanceKm ?? 9999), 9999);
      const db = Math.min(...b.listings.map((item) => item.distanceKm ?? 9999), 9999);
      if (da !== db) return da - db;
    }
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
