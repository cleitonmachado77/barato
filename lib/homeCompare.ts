import { unstable_cache } from "next/cache";
import { modelOf } from "./catalog";
import { CITIES, toPlace } from "./cities";
import { fold } from "./fold";
import { buildOffers } from "./offers";
import { searchParts } from "./search";
import type { StoreId } from "./types";
import { cheapestBySource } from "./unifyResults";

export interface CompareRow {
  id: StoreId | "facebook" | "olx";
  name: string;
  used: boolean;
  price: number;
  url: string;
  affiliate: boolean;
  city?: string;
}

export interface HomeCompare {
  title: string;
  query: string;
  image: string | null;
  checkedAt: number;
  rows: CompareRow[];
}

const QUERY = "RTX 4060";
const MODEL = "gpu:rtx-4060";
const NOISE = /\b(kit|combo|computador|notebook|troco|caixa vazia)\b/;

const SEALED = /\blacrad[oa]\b/;

function isModel(title: string) {
  return !NOISE.test(fold(title)) && modelOf("gpu", title)?.key === MODEL;
}

async function fetchCompare(): Promise<HomeCompare> {
  const place = toPlace(CITIES[0]);
  const [listings, offers] = await Promise.all([
    searchParts({ part: "gpu", place, radiusKm: 40, query: QUERY, sources: ["facebook", "olx"] }),
    buildOffers("gpu", QUERY),
  ]);

  const offer = offers.offers.find((item) => item.modelKey === MODEL);
  const stores = (offer?.stores || [])
    .filter((store) => store.price != null && store.price > 0 && isModel(store.title || offer!.title))
    .sort((a, b) => a.price! - b.price!);
  if (!offer || !stores.length) throw new Error("Sem ofertas para a comparação");
  const fresh = stores[0].price!;
  // Ignora anúncios com preço fora da realidade para o modelo.
  const sane = listings.listings.filter(
    (item) => item.price != null && item.price >= fresh * 0.45 && item.price <= fresh * 1.3 && isModel(item.title) && !SEALED.test(fold(item.title)),
  );
  const used = (["facebook", "olx"] as const).flatMap((source) => {
    const listing = cheapestBySource(sane, source);
    return listing ? [{ source, listing }] : [];
  });
  if (!used.length) throw new Error("Sem anúncios usados para a comparação");

  const rows: CompareRow[] = [
    ...used.map(({ source, listing }) => ({
      id: source,
      name: source === "facebook" ? "Marketplace" : "OLX",
      used: true,
      price: listing.price!,
      url: listing.url,
      affiliate: false,
      city: [listing.city, listing.state].filter(Boolean).join(", ") || undefined,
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
  return {
    title: "GeForce RTX 4060",
    image: "/hero/gpu.jpg",
    rows,
    query: QUERY,
    checkedAt: Date.now(),
  };
}

const REFRESH_S = 4 * 60 * 60;
const MAX_AGE_MS = 8 * 60 * 60 * 1000;

// Compartilhado entre instâncias para não gastar créditos de busca a cada visita.
const cachedCompare = unstable_cache(fetchCompare, ["home-compare-v3"], { revalidate: REFRESH_S });

let inflight: Promise<HomeCompare | null> | null = null;
let failedAt = 0;

export function loadHomeCompare(): Promise<HomeCompare | null> {
  if (Date.now() - failedAt < 10 * 60 * 1000) return Promise.resolve(null);
  if (inflight) return inflight;
  inflight = cachedCompare()
    .then((compare) => (Date.now() - compare.checkedAt > MAX_AGE_MS ? null : compare))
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
