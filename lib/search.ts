import { cacheGet, cacheSet } from "./cache";
import { isRelevant, PART_MAP } from "./parts";
import { matchesQuery } from "./queryMatch";
import { searchFacebookLobstr, searchFacebookPiloterr, searchOlx } from "./providers";
import { sortListings } from "./sort";
import type { Listing, PartId, Place, SearchResponse, SortMode } from "./types";

function dedupe(listings: Listing[]) {
  const seen = new Set<string>();
  return listings.filter((item) => {
    const key = `${item.source}:${item.url}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function searchParts(opts: {
  part: PartId;
  place: Place;
  radiusKm: number;
  query?: string;
  maxPrice?: number;
  sort?: SortMode;
  sources?: Array<"facebook" | "olx">;
}): Promise<SearchResponse> {
  const def = PART_MAP[opts.part];
  const query = (opts.query || def.query).trim();
  const sources = opts.sources?.length ? opts.sources : (["facebook", "olx"] as const);
  const cacheKey = JSON.stringify({
    v: 9,
    part: opts.part,
    query,
    city: opts.place.label,
    radius: opts.radiusKm,
    maxPrice: opts.maxPrice || null,
    sources,
  });

  const cached = cacheGet<SearchResponse>(cacheKey);
  if (cached) {
    return { ...cached, listings: sortListings(cached.listings, opts.sort || "newest"), cached: true };
  }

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
  const merged = dedupe([...facebook, ...olx]).filter((item) => {
    if (junk.test(item.title)) return false;
    if (!isRelevant(opts.part, item.title)) return false;
    if (!matchesQuery(query, item.title)) return false;
    if (opts.maxPrice && item.price != null && item.price > opts.maxPrice) return false;
    if (item.distanceKm != null) {
      const limit = item.delivery ? Math.max(opts.radiusKm * 2.5, opts.radiusKm + 50) : opts.radiusKm * 1.8;
      if (item.distanceKm > limit) return false;
    }
    return true;
  });

  const response: SearchResponse = {
    listings: sortListings(merged, opts.sort || "newest"),
    query,
    place: opts.place,
    radiusKm: opts.radiusKm,
    sources: {
      facebook: {
        ok: !wantFb || fbResult.status === "fulfilled",
        count: facebook.length,
        error: fbResult.status === "rejected" ? String(fbResult.reason?.message || fbResult.reason) : undefined,
      },
      olx: {
        ok: !wantOlx || olxResult.status === "fulfilled",
        count: olx.length,
        error: olxResult.status === "rejected" ? String(olxResult.reason?.message || olxResult.reason) : undefined,
      },
    },
    cached: false,
  };

  cacheSet(cacheKey, response);
  return response;
}
