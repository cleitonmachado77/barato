import { cacheGet, cacheSet } from "./cache";
import { extractProduct, sameProduct } from "./models";
import type { PartId, StoreId } from "./types";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export interface StoreHit {
  store: StoreId;
  title: string;
  price: number;
  url: string;
  image: string | null;
}

async function fetchJson(url: string, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json", "Accept-Language": "pt-BR" },
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) return { ok: false as const, data: null };
    return { ok: true as const, data: (await res.json()) as unknown };
  } catch {
    return { ok: false as const, data: null };
  } finally {
    clearTimeout(timer);
  }
}

function moneyPrice(value: unknown) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

async function searchKabum(query: string): Promise<{ ok: boolean; hits: StoreHit[] }> {
  const hits: StoreHit[] = [];
  let ok = true;
  for (let page = 1; page <= 2; page++) {
    const fetched = await fetchJson(
      "https://servicespub.prod.api.aws.grupokabum.com.br/catalog/v2/products?query=" +
        encodeURIComponent(query) +
        `&page_size=20&page_number=${page}`,
    );
    if (!fetched.ok) {
      ok = false;
      break;
    }
    const data = fetched.data as {
      data?: Array<{
        id: number;
        attributes?: {
          title?: string;
          price?: number;
          price_with_discount?: number;
          available?: boolean;
          is_openbox?: boolean;
          product_link?: string;
          photos?: { m?: string[]; g?: string[] };
        };
      }>;
      meta?: { total_pages_count?: number };
    } | null;
    if (!data?.data?.length) break;
    for (const item of data.data) {
      const attr = item.attributes;
      if (!attr?.title || attr.is_openbox || attr.available === false) continue;
      const price = moneyPrice(attr.price_with_discount) || moneyPrice(attr.price);
      if (!price) continue;
      hits.push({
        store: "kabum",
        title: attr.title,
        price,
        url: `https://www.kabum.com.br/produto/${item.id}/${attr.product_link || ""}`,
        image: attr.photos?.m?.[0] || attr.photos?.g?.[0] || null,
      });
    }
    if (page >= (data.meta?.total_pages_count || 1)) break;
  }
  return { ok, hits };
}

async function searchTerabyte(query: string): Promise<{ ok: boolean; hits: StoreHit[] }> {
  const hits: StoreHit[] = [];
  let ok = true;
  for (let page = 1; page <= 2; page++) {
    const fetched = await fetchJson(
      "https://search-api.terabyteshop.com.br/api/search/?q=" +
        encodeURIComponent(query) +
        `&limit=50&page=${page}`,
    );
    if (!fetched.ok) {
      ok = false;
      break;
    }
    const data = fetched.data as {
      products?: Array<{
        nome?: string;
        preco?: number;
        slug?: string;
        imagem?: string;
        estoque?: number;
        externalId?: string;
        id?: number;
      }>;
      totalPages?: number;
    } | null;
    if (!data?.products?.length) break;
    for (const item of data.products) {
      if (!item.nome || item.estoque === 0) continue;
      const price = moneyPrice(item.preco);
      if (!price) continue;
      const id = item.externalId || item.id;
      hits.push({
        store: "terabyte",
        title: item.nome,
        price,
        url: id && item.slug ? `https://www.terabyteshop.com.br/produto/${id}/${item.slug}` : `https://www.terabyteshop.com.br/busca?str=${encodeURIComponent(query)}`,
        image: item.imagem || null,
      });
    }
    if (page >= (data.totalPages || 1)) break;
  }
  return { ok, hits };
}

function pickMatch(part: PartId, key: string, hits: StoreHit[]) {
  const matched = hits
    .filter((hit) => sameProduct(part, hit.title, key))
    .sort((a, b) => a.price - b.price);
  return matched[0] || null;
}

export async function findStoreOffers(part: PartId, key: string, query: string) {
  const cacheKey = JSON.stringify({ v: 6, part, key, query });
  const cached = cacheGet<Partial<Record<StoreId, StoreHit>>>(cacheKey);
  if (cached) return cached;

  const token = query.split(/\s+/).slice(-1)[0] || query;
  const queries = [...new Set([query, token, token.replace(/\s+/g, "")].filter(Boolean))];
  const found: Partial<Record<StoreId, StoreHit>> = {};
  let complete = true;

  for (const term of queries) {
    const [kabum, terabyte] = await Promise.all([searchKabum(term), searchTerabyte(term)]);
    if (!kabum.ok || !terabyte.ok) complete = false;
    if (!found.kabum) found.kabum = pickMatch(part, key, kabum.hits) || undefined;
    if (!found.terabyte) found.terabyte = pickMatch(part, key, terabyte.hits) || undefined;
    if (found.kabum && found.terabyte) break;
  }

  if (complete) cacheSet(cacheKey, found);
  return found;
}

export function queryFromTitle(part: PartId, title: string) {
  return extractProduct(part, title)?.query || title;
}
