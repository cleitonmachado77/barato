import { cacheGet, cacheSet } from "./cache";
import { fold } from "./fold";
import { filterFree } from "./freeSearch";
import { isRelevant, PART_MAP } from "./parts";
import { correctQuery } from "./queryUnderstand";
import { matchesQuery } from "./queryMatch";
import { searchFacebookLobstr, searchFacebookPiloterr, searchOlx } from "./providers";
import { isSourceUrl, safeImage } from "./safeUrl";
import { sortListings } from "./sort";
import type { Listing, PartId, Place, SearchResponse, SortMode } from "./types";

function dedupe(listings: Listing[]) {
  const seen = new Set<string>();
  return listings
    .filter((item) => {
      if (item.source !== "facebook" && item.source !== "olx") return false;
      if (!isSourceUrl(item.source, item.url)) return false;
      const key = `${item.source}:${item.url}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((item) => ({ ...item, image: safeImage(item.image) }));
}

interface SearchOptions {
  part: PartId | null;
  place: Place;
  radiusKm: number;
  query?: string;
  maxPrice?: number;
  sort?: SortMode;
  sources?: Array<"facebook" | "olx">;
}

export class SearchBusyError extends Error {}

// Teto de buscas pagas por instância, para proteger os créditos dos provedores.
const PAID_PER_MINUTE = 40;
let paidWindow = 0;
let paidCount = 0;
const inflight = new Map<string, Promise<SearchResponse>>();

function takePaidSlot() {
  const now = Date.now();
  if (now - paidWindow >= 60 * 1000) {
    paidWindow = now;
    paidCount = 0;
  }
  if (paidCount >= PAID_PER_MINUTE) return false;
  paidCount += 1;
  return true;
}

function sourceError(source: string, result: PromiseSettledResult<Listing[]>) {
  if (result.status !== "rejected") return undefined;
  console.error(`[listings:${source}]`, result.reason);
  return "Fonte indisponível";
}

export async function searchParts(opts: SearchOptions): Promise<SearchResponse> {
  const part = opts.part;
  const query = part ? correctQuery((opts.query || PART_MAP[part].query).trim()).query : (opts.query || "").trim();
  const sources = opts.sources?.length ? opts.sources : (["facebook", "olx"] as const);
  const cacheKey = JSON.stringify({
    v: 13,
    part: opts.part,
    query: fold(query),
    city: opts.place.label,
    radius: opts.radiusKm,
    maxPrice: opts.maxPrice || null,
    sources,
  });

  const cached = cacheGet<SearchResponse>(cacheKey);
  if (cached) {
    return { ...cached, listings: sortListings(cached.listings, opts.sort || "newest"), cached: true };
  }
  const pending = inflight.get(cacheKey);
  if (pending) {
    const shared = await pending;
    return { ...shared, listings: sortListings(shared.listings, opts.sort || "newest") };
  }
  if (!takePaidSlot()) throw new SearchBusyError();

  const job = runSearch(opts, query, sources, cacheKey).finally(() => inflight.delete(cacheKey));
  inflight.set(cacheKey, job);
  return job;
}

async function runSearch(
  opts: SearchOptions,
  query: string,
  sources: ReadonlyArray<"facebook" | "olx">,
  cacheKey: string,
): Promise<SearchResponse> {
  const part = opts.part;

  const wantFb = sources.includes("facebook");
  const wantOlx = sources.includes("olx");

  const [fbResult, olxResult] = await Promise.allSettled([
    wantFb
      ? searchFacebookLobstr({
          query,
          place: opts.place,
          radiusKm: opts.radiusKm,
          maxPrice: opts.maxPrice,
        }).catch(async (err) => {
          try {
            return await searchFacebookPiloterr({
              query,
              place: opts.place,
              radiusKm: opts.radiusKm,
              maxPrice: opts.maxPrice,
            });
          } catch {
            throw err;
          }
        })
      : Promise.resolve([] as Listing[]),
    wantOlx
      ? searchOlx({ query, place: opts.place, maxPrice: opts.maxPrice })
      : Promise.resolve([] as Listing[]),
  ]);

  const facebook = fbResult.status === "fulfilled" ? fbResult.value : [];
  const olx = olxResult.status === "fulfilled" ? olxResult.value : [];

  const junk = /(sucata|compramos|compro\b|coletamos|não funciona|nao funciona|não liga|nao liga|para retirada|retirada de pe[cç]as|para conserto|com defeito)/i;
  const candidates = dedupe([...facebook, ...olx]).filter((item) => {
    if (junk.test(item.title)) return false;
    if (part) {
      if (!isRelevant(part, item.title)) return false;
      if (!matchesQuery(query, item.title)) return false;
    }
    if (opts.maxPrice && item.price != null && item.price > opts.maxPrice) return false;
    if (item.distanceKm != null) {
      const limit = item.delivery ? Math.max(opts.radiusKm * 2.5, opts.radiusKm + 50) : opts.radiusKm * 1.8;
      if (item.distanceKm > limit) return false;
    }
    return true;
  });
  let merged = candidates;
  if (!part) {
    const seen = new Set<string>();
    merged = sortListings(filterFree(query, candidates), "newest")
      .filter((item) => {
        const key = `${item.source}:${fold(item.title).trim()}:${item.price}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 12);
  }

  const response: SearchResponse = {
    listings: sortListings(merged, opts.sort || "newest"),
    query,
    place: opts.place,
    radiusKm: opts.radiusKm,
    sources: {
      facebook: {
        ok: !wantFb || fbResult.status === "fulfilled",
        count: facebook.length,
        error: sourceError("facebook", fbResult),
      },
      olx: {
        ok: !wantOlx || olxResult.status === "fulfilled",
        count: olx.length,
        error: sourceError("olx", olxResult),
      },
    },
    cached: false,
  };

  cacheSet(cacheKey, response);
  return response;
}
