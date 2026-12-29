import { cacheGet, cacheSet } from "./cache";
import { cityCoords, haversineKm } from "./cities";
import { municipalityCoords } from "./municipios";
import type { Listing, Place } from "./types";

const REEF = "https://api.reefapi.com";
const LOBSTR = "https://api.lobstr.io/v2";

function money(value: number | null) {
  if (value == null || Number.isNaN(value) || value <= 0) return "Consulte";
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function cleanPrice(value: number | null | undefined) {
  if (value == null || Number.isNaN(value) || value <= 0) return null;
  return value;
}

function withDistance(listing: Listing, place: Place): Listing {
  const coords = cityCoords(listing.city, listing.state) || municipalityCoords(listing.city, listing.state);
  if (!coords) return listing;
  return {
    ...listing,
    distanceKm: Math.round(haversineKm(place.lat, place.lng, coords.lat, coords.lng)),
  };
}

async function fetchJson(url: string, init: RequestInit, timeoutMs = 55000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal, cache: "no-store" });
    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

let lobstrPausedUntil = 0;

export async function searchFacebookLobstr(opts: {
  query: string;
  place: Place;
  radiusKm: number;
  maxPrice?: number;
}): Promise<Listing[]> {
  const key = process.env.LOBSTR_API_KEY;
  if (!key) throw new Error("LOBSTR_API_KEY ausente");
  if (Date.now() < lobstrPausedUntil) throw new Error("Lobstr indisponível");

  const body = {
    source: "facebook_marketplace",
    operation: "listings/search",
    options: {
      query: opts.query,
      location: opts.place.facebook,
      category: "electronics",
      radius_km: Math.min(Math.max(opts.radiusKm, 1), 200),
      sort: "creation_time_descend",
      locale: "pt",
      ...(opts.maxPrice ? { price_max: Math.round(opts.maxPrice) } : {}),
    },
    limit: 24,
  };

  let result = await fetchJson(`${LOBSTR}/run`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  }, 15000);

  if (!result.ok && ![401, 402, 403, 429].includes(result.status)) {
    const fallback = {
      ...body,
      options: { ...body.options, location: `${opts.place.city}, ${opts.place.state}` },
    };
    result = await fetchJson(`${LOBSTR}/run`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(fallback),
    }, 10000);
  }

  if ([401, 402, 403].includes(result.status)) lobstrPausedUntil = Date.now() + 10 * 60 * 1000;
  if (!result.ok) {
    const err = result.data as { error?: { message?: string } };
    throw new Error(err?.error?.message || `Lobstr ${result.status}`);
  }

  const payload = result.data as {
    results?: Array<{
      id: string;
      url: string;
      title: string | null;
      price?: { amount?: number | null; text?: string | null } | null;
      location?: { city?: string | null; state?: string | null } | null;
      photo?: { url?: string | null } | null;
      created_at?: string | null;
      is_sold?: boolean | null;
      is_pending?: boolean | null;
      seller?: { name?: string | null } | null;
      delivery_types?: string[];
    }>;
  };

  return (payload.results || [])
    .filter((item) => item.title && !item.is_sold && !item.is_pending)
    .map((item) => {
      const price = cleanPrice(item.price?.amount ?? null);
      return withDistance(
        {
          id: `fb-${item.id}`,
          source: "facebook" as const,
          title: item.title || "Anúncio",
          price,
          priceLabel: money(price),
          image: item.photo?.url || null,
          url: item.url,
          city: item.location?.city || null,
          state: item.location?.state || null,
          district: null,
          createdAt: item.created_at || null,
          distanceKm: null,
          condition: null,
          seller: item.seller?.name || null,
          delivery: Boolean(item.delivery_types?.some((d) => /ship/i.test(d))),
        },
        opts.place,
      );
    });
}

interface ReefOlxOffer {
  id: number | string;
  url: string;
  title: string;
  price_brl?: number | null;
  price_label?: string | null;
  images?: string[] | null;
  municipality?: string | null;
  state?: string | null;
  neighbourhood?: string | null;
  listed_at?: number | null;
  properties?: Array<{ name?: string; label?: string; value?: string }> | null;
  olx_delivery?: boolean;
}

export async function searchOlx(opts: {
  query: string;
  place: Place;
  maxPrice?: number;
}): Promise<Listing[]> {
  const key = process.env.REEFAPI_API_KEY;
  if (!key) throw new Error("REEFAPI_API_KEY ausente");

  const state = (opts.place.uf || opts.place.olxPath.replace(/^estado-/, "")).toLowerCase();
  const init: RequestInit = {
    method: "POST",
    headers: { "x-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: opts.query,
      country: "br",
      state,
      sort_by: "created_at:desc",
      ...(opts.maxPrice ? { price_to: Math.round(opts.maxPrice) } : {}),
    }),
  };

  // A OLX é consultada por estado: mudar o raio ou a cidade do mesmo
  // estado reaproveita a resposta.
  const cacheKey = `olx:${String(init.body).toLowerCase()}`;
  let offers = cacheGet<ReefOlxOffer[]>(cacheKey);
  if (!offers) {
    let result = await fetchJson(`${REEF}/olx/v1/search`, init, 12000);
    if (!result.ok && result.status >= 500) {
      await new Promise((r) => setTimeout(r, 400));
      result = await fetchJson(`${REEF}/olx/v1/search`, init, 8000);
    }
    const payload = result.data as { ok?: boolean; data?: { offers?: ReefOlxOffer[] }; error?: { message?: string } } | null;
    const found = payload?.data?.offers;
    if (!result.ok || !payload?.ok || !Array.isArray(found)) {
      throw new Error(payload?.error?.message || `ReefAPI OLX ${result.status}`);
    }
    offers = found;
    cacheSet(cacheKey, found);
  }

  return offers
    .filter((item) => item?.title && item.url)
    .map((item) => {
      const price = cleanPrice(item.price_brl ?? null);
      const condition = item.properties?.find((prop) => /condition/.test(prop.name || "") || prop.label === "Condição")?.value;
      return withDistance(
        {
          id: `olx-${item.id}`,
          source: "olx" as const,
          title: item.title,
          price,
          priceLabel: (price && item.price_label) || money(price),
          image: item.images?.[0] || null,
          url: item.url,
          city: item.municipality || null,
          state: item.state || null,
          district: item.neighbourhood || null,
          createdAt: item.listed_at ? new Date(item.listed_at * 1000).toISOString() : null,
          distanceKm: null,
          condition: condition || null,
          seller: null,
          delivery: Boolean(item.olx_delivery),
        },
        opts.place,
      );
    });
}

