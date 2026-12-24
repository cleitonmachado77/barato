import { cityCoords, haversineKm } from "./cities";
import { municipalityCoords } from "./municipios";
import type { Listing, Place } from "./types";

const PILOTERR = "https://api.piloterr.com";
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

export async function searchFacebookLobstr(opts: {
  query: string;
  place: Place;
  radiusKm: number;
  maxPrice?: number;
}): Promise<Listing[]> {
  const key = process.env.LOBSTR_API_KEY;
  if (!key) throw new Error("LOBSTR_API_KEY ausente");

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
  });

  if (!result.ok) {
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
    });
  }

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

export async function searchFacebookPiloterr(opts: {
  query: string;
  place: Place;
  radiusKm: number;
  maxPrice?: number;
}): Promise<Listing[]> {
  const key = process.env.PILOTERR_API_KEY;
  if (!key) throw new Error("PILOTERR_API_KEY ausente");

  const params = new URLSearchParams({
    query: opts.query,
    location: opts.place.facebook.split(",")[0].toLowerCase().replace(/\s+/g, ""),
    radius: String(Math.min(opts.radiusKm, 500)),
    sort: "newest",
    lang: "pt",
    soft_fail: "true",
  });
  if (opts.maxPrice) params.set("max_price", String(Math.round(opts.maxPrice)));

  const result = await fetchJson(`${PILOTERR}/v2/facebook/marketplace/search?${params}`, {
    headers: { "x-api-key": key },
  });

  if (!result.ok) throw new Error(`Piloterr Facebook ${result.status}`);
  const payload = result.data as {
    error?: string;
    results?: Array<{
      id: string;
      url: string;
      title: string;
      price?: number | null;
      price_display?: string | null;
      image?: string | null;
      city?: string | null;
      state?: string | null;
      created_at?: string | null;
      is_sold?: boolean;
      is_pending?: boolean;
    }>;
  };
  if (payload.error) throw new Error(payload.error);

  return (payload.results || [])
    .filter((item) => item.title && !item.is_sold && !item.is_pending)
    .map((item) =>
      withDistance(
        {
          id: `fb-${item.id}`,
          source: "facebook" as const,
          title: item.title,
          price: cleanPrice(item.price ?? null),
          priceLabel: money(cleanPrice(item.price ?? null)),
          image: item.image || null,
          url: item.url,
          city: item.city || null,
          state: item.state || null,
          district: null,
          createdAt: item.created_at || null,
          distanceKm: null,
          condition: null,
          seller: null,
          delivery: false,
        },
        opts.place,
      ),
    );
}

export async function searchOlx(opts: {
  query: string;
  place: Place;
  maxPrice?: number;
}): Promise<Listing[]> {
  const key = process.env.PILOTERR_API_KEY;
  if (!key) throw new Error("PILOTERR_API_KEY ausente");

  const olxUrl = `https://www.olx.com.br/${opts.place.olxPath}?q=${encodeURIComponent(opts.query)}`;
  const params = new URLSearchParams({
    query: olxUrl,
    region: "br",
    sort: "newest",
    soft_fail: "true",
  });
  if (opts.maxPrice) params.set("max_price", String(Math.round(opts.maxPrice)));

  let result = await fetchJson(`${PILOTERR}/v2/olx/search?${params}`, {
    headers: { "x-api-key": key },
  });
  if (!result.ok) {
    await new Promise((r) => setTimeout(r, 800));
    result = await fetchJson(`${PILOTERR}/v2/olx/search?${params}`, {
      headers: { "x-api-key": key },
    });
  }
  if (!result.ok) throw new Error(`Piloterr OLX ${result.status}`);

  const payload = result.data as {
    error?: string;
    results?: Array<{
      id: number | string;
      url: string;
      title: string;
      price?: number | null;
      price_display?: string | null;
      image?: string | null;
      location?: { city?: string | null; region?: string | null; district?: string | null } | null;
      created_at?: string | null;
      condition?: string | null;
      delivery_enabled?: boolean;
      free_shipping?: boolean;
    }>;
  };
  if (payload.error) throw new Error(payload.error);

  return (payload.results || [])
    .filter((item) => item.title)
    .map((item) =>
      withDistance(
        {
          id: `olx-${item.id}`,
          source: "olx" as const,
          title: item.title,
          price: cleanPrice(item.price ?? null),
          priceLabel: item.price_display || money(cleanPrice(item.price ?? null)),
          image: item.image || null,
          url: item.url,
          city: item.location?.city || null,
          state: item.location?.region || null,
          district: item.location?.district || null,
          createdAt: item.created_at || null,
          distanceKm: null,
          condition: item.condition || null,
          seller: null,
          delivery: Boolean(item.delivery_enabled || item.free_shipping),
        },
        opts.place,
      ),
    );
}

export async function readBalances() {
  const lobstrKey = process.env.LOBSTR_API_KEY;
  const piloterrKey = process.env.PILOTERR_API_KEY;
  const [lobstr, piloterr] = await Promise.all([
    lobstrKey
      ? fetchJson(`${LOBSTR}/balance`, { headers: { Authorization: `Bearer ${lobstrKey}` } }, 15000)
      : Promise.resolve({ ok: false, status: 0, data: null }),
    piloterrKey
      ? fetchJson(`${PILOTERR}/v2/usage`, { headers: { "x-api-key": piloterrKey } }, 15000)
      : Promise.resolve({ ok: false, status: 0, data: null }),
  ]);

  const lobstrData = lobstr.data as { credits?: number } | null;
  const piloterrData = piloterr.data as { remaining?: number } | null;
  return {
    lobstr: lobstr.ok ? lobstrData?.credits ?? null : null,
    piloterr: piloterr.ok ? piloterrData?.remaining ?? null : null,
  };
}
