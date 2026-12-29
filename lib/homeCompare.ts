import { unstable_cache } from "next/cache";
import { CITIES, toPlace } from "./cities";
import { buildOffers } from "./offers";
import { searchParts } from "./search";
import type { StoreId } from "./types";
import { cheapestBySource, unifyResults } from "./unifyResults";

export interface CompareRow {
  id: StoreId | "facebook" | "olx";
  name: string;
  used: boolean;
  price: number;
  url: string;
  affiliate: boolean;
}

export interface HomeCompare {
  title: string;
  query: string;
  image: string | null;
  place: string;
  checkedAt: number;
  rows: CompareRow[];
}

const QUERY = "Ryzen 5 5600";

async function fetchCompare(): Promise<HomeCompare> {
  const place = toPlace(CITIES[0]);
  const [listings, offers] = await Promise.all([
    searchParts({ part: "cpu", place, radiusKm: 40, query: QUERY, sources: ["facebook", "olx"] }),
    buildOffers("cpu", QUERY),
  ]);

  const candidates = unifyResults("cpu", listings.listings, offers.offers).flatMap((card) => {
    const stores = (card.offer?.stores || [])
      .filter((store) => store.price != null && store.price > 0)
      .sort((a, b) => a.price! - b.price!);
    if (!stores.length) return [];
    const fresh = stores[0].price!;
    // Ignora anúncios com preço fora da realidade para o modelo.
    const sane = card.listings.filter((item) => item.price != null && item.price >= fresh * 0.45 && item.price <= fresh * 1.3);
    const used = (["facebook", "olx"] as const).flatMap((source) => {
      const listing = cheapestBySource(sane, source);
      return listing ? [{ source, listing }] : [];
    });
    if (!used.length) return [];
    const rows: CompareRow[] = [
      ...used.map(({ source, listing }) => ({
        id: source,
        name: source === "facebook" ? "Marketplace" : "OLX",
        used: true,
        price: listing.price!,
        url: listing.url,
        affiliate: false,
      })),
      ...stores.slice(0, 3).map((store) => ({
        id: store.id,
        name: store.name,
        used: false,
        price: store.price!,
        url: store.url,
        affiliate: store.affiliate,
      })),
    ];
    return [{ title: card.title, image: card.offer?.image || card.image, rows }];
  });

  const best = candidates.sort((a, b) => b.rows.length - a.rows.length)[0];
  if (!best) throw new Error("Sem comparação disponível");
  return { ...best, query: QUERY, place: place.label, checkedAt: Date.now() };
}

// Compartilhado entre instâncias para não gastar créditos de busca a cada visita.
const cachedCompare = unstable_cache(fetchCompare, ["home-compare-v1"], { revalidate: 12 * 60 * 60 });

let inflight: Promise<HomeCompare | null> | null = null;
let failedAt = 0;

export function loadHomeCompare(): Promise<HomeCompare | null> {
  if (Date.now() - failedAt < 10 * 60 * 1000) return Promise.resolve(null);
  if (inflight) return inflight;
  inflight = cachedCompare()
    .catch((error) => {
      console.error("[home-compare]", error);
      failedAt = Date.now();
      return null;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}
