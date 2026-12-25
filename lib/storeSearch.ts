import { cacheGet, cacheSet } from "./cache";
import { extractProduct, fold, sameProduct } from "./models";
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

const inflight = new Map<string, Promise<string | null>>();

function decodeHtml(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)));
}

function parseBrl(raw: string) {
  const text = raw.replace(/\u00a0/g, " ");
  const match = text.match(/(\d{1,3}(?:\.\d{3})+|\d+),(\d{2})/);
  if (!match) return null;
  const value = Number(`${match[1].replace(/\./g, "")}.${match[2]}`);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

function moneyPrice(value: unknown) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

async function fetchText(
  url: string,
  impersonate = false,
  timeoutMs = 16000,
  cacheSalt = "",
  shouldCache?: (text: string) => boolean,
) {
  const key = `${impersonate ? "chrome" : "plain"}:${cacheSalt}:${url}`;
  const cached = cacheGet<string>(key);
  if (cached) return cached;
  const pending = inflight.get(key);
  if (pending) return pending;

  const job = (async () => {
    try {
      if (impersonate) {
        const impers = await import("impers");
        const res = await impers.get(url, {
          impersonate: "chrome",
          timeout: Math.ceil(timeoutMs / 1000),
          headers: { "Accept-Language": "pt-BR,pt;q=0.9", Accept: "text/html,application/xhtml+xml" },
        });
        if (res.status < 200 || res.status >= 400) return null;
        const text = res.text || "";
        if (text.length > 400 && (!shouldCache || shouldCache(text))) cacheSet(key, text);
        return text || null;
      }

      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          headers: { "User-Agent": UA, Accept: "text/html,application/json", "Accept-Language": "pt-BR" },
          signal: ctrl.signal,
          cache: "no-store",
        });
        if (!res.ok) return null;
        const text = await res.text();
        if (text.length > 400 && (!shouldCache || shouldCache(text))) cacheSet(key, text);
        return text;
      } finally {
        clearTimeout(timer);
      }
    } catch {
      return null;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, job);
  return job;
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

function cleanUrl(raw: string) {
  try {
    const url = new URL(raw);
    for (const key of [...url.searchParams.keys()]) {
      if (/^(matt_|utm_|msclkid|spm|xptdk|uls_trackid|gclid|fbclid)/i.test(key)) url.searchParams.delete(key);
    }
    url.hash = "";
    return url.toString();
  } catch {
    return raw;
  }
}

function slugTitle(url: string) {
  try {
    const path = decodeURIComponent(new URL(url).pathname);
    const slug = path.split("/").filter(Boolean).pop() || "";
    return slug.replace(/-i\.\d+\.\d+$/i, "").replace(/[-_]+/g, " ");
  } catch {
    return url;
  }
}

async function searchKabum(query: string): Promise<{ ok: boolean; hits: StoreHit[] }> {
  const hits: StoreHit[] = [];
  let ok = true;
  for (let page = 1; page <= 4; page++) {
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
  for (let page = 1; page <= 3; page++) {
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

async function searchAmazon(query: string): Promise<{ ok: boolean; hits: StoreHit[] }> {
  const html = await fetchText("https://www.amazon.com.br/s?k=" + encodeURIComponent(query));
  if (!html) return { ok: false, hits: [] };
  const hits: StoreHit[] = [];
  for (const block of html.split('data-component-type="s-search-result"').slice(1)) {
    const asin = block.match(/data-asin="([A-Z0-9]{10})"/)?.[1];
    const title = decodeHtml(block.match(/<h2[^>]*aria-label="([^"]+)"/)?.[1] || block.match(/<h2[\s\S]*?<span>([^<]+)<\/span>/)?.[1] || "");
    const priceBlock = block.match(/data-cy="price-recipe"[\s\S]*?class="a-price(?![^"]*a-text-price)[\s\S]*?class="a-offscreen">([^<]+)/);
    const price = parseBrl(priceBlock?.[1] || "");
    if (!asin || !title || !price) continue;
    const image = block.match(/https:\/\/m\.media-amazon\.com\/images\/I\/[^"\s]+/)?.[0] || null;
    hits.push({
      store: "amazon",
      title,
      price,
      url: `https://www.amazon.com.br/dp/${asin}`,
      image,
    });
  }
  return { ok: hits.length > 0 || html.includes("s-search-result"), hits };
}

function decodeBingTarget(href: string) {
  const clean = href.replace(/&amp;/g, "&");
  const shopping = clean.match(/[?&]u=([^&]+)/);
  if (shopping && !clean.includes("u=a1")) {
    try {
      const once = Buffer.from(shopping[1], "base64").toString("utf8");
      const decoded = decodeURIComponent(once);
      if (/^https?:/i.test(decoded)) return decoded;
      if (/^https?:/i.test(once)) return once;
    } catch {
      /* keep looking */
    }
  }
  const organic = clean.match(/[?&]u=a1([^&]+)/);
  if (organic) {
    const raw = organic[1].replace(/-/g, "+").replace(/_/g, "/");
    const pad = raw + "=".repeat((4 - (raw.length % 4)) % 4);
    try {
      const decoded = Buffer.from(pad, "base64").toString("utf8");
      if (/^https?:/i.test(decoded)) return decoded;
    } catch {
      return null;
    }
  }
  return /^https?:/i.test(clean) ? clean : null;
}

function storeFromOffer(seller: string, dest: string): StoreId | null {
  const text = `${seller} ${dest}`.toLowerCase();
  if (text.includes("mercadolivre") || text.includes("mercado livre")) return "mercadolivre";
  if (text.includes("amazon.")) return "amazon";
  if (text.includes("kabum")) return "kabum";
  if (text.includes("pichau")) return "pichau";
  if (text.includes("terabyte")) return "terabyte";
  if (text.includes("shopee")) return "shopee";
  return null;
}

async function searchBingShopping(query: string): Promise<{ ok: boolean; hits: StoreHit[] }> {
  const html = await fetchText("https://www.bing.com/shop?q=" + encodeURIComponent(query) + "&cc=BR&setlang=pt-BR&mkt=pt-BR");
  if (!html) return { ok: false, hits: [] };
  const hits: StoreHit[] = [];
  for (const card of html.split('class="br-gOffCard').slice(1)) {
    const title = decodeHtml(card.match(/title="([^"]+)"/)?.[1] || "");
    const price = parseBrl(card.match(/class="br-price"[^>]*>([^<]+)/)?.[1] || "");
    const seller = decodeHtml(card.match(/class="br-offSlrTxt"[^>]*>([^<]+)/)?.[1] || "");
    const href = card.match(/href="(https:\/\/www\.bing\.com\/aclick[^"]+)"/)?.[1] || "";
    const dest = href ? decodeBingTarget(href) : null;
    const store = dest ? storeFromOffer(seller, dest) : null;
    if (!title || !price || !dest || !store) continue;
    hits.push({ store, title, price, url: cleanUrl(dest), image: null });
  }
  return { ok: html.includes("br-gOffCard") || html.includes("br-price"), hits };
}

async function pichauSitemap() {
  const cached = cacheGet<string[]>("pichau-sitemap-v1");
  if (cached) return cached;
  const xml = await fetchText("https://www.pichau.com.br/media/sitemap.xml", false, 20000);
  if (!xml) return [];
  const urls = [...xml.matchAll(/<loc>(https:\/\/www\.pichau\.com\.br\/[^<]+)<\/loc>/g)].map((match) => match[1]);
  if (urls.length) cacheSet("pichau-sitemap-v1", urls);
  return urls;
}

function parsePichauProduct(html: string, url: string): StoreHit | null {
  const plain = html.replace(/\\"/g, '"');
  if (/OUT_OF_STOCK|schema\.org\/OutOfStock/i.test(plain) && !/IN_STOCK|schema\.org\/InStock/i.test(plain)) return null;
  const title = decodeHtml(
    plain.match(/"@type":"Product","name":"([^"]+)"/)?.[1] ||
      html.match(/<title>([^<]+)/)?.[1]?.replace(/\s*\|\s*Pichau\s*$/i, "") ||
      "",
  );
  const avista = moneyPrice(plain.match(/"avista":([0-9.]+)/)?.[1]);
  const listed = moneyPrice(plain.match(/"price"\s*:\s*"([0-9.]+)"/)?.[1]);
  const price = avista || listed;
  if (!title || !price) return null;
  const image = plain.match(/"image"\s*:\s*"(https:\/\/media\.pichau\.com\.br\/[^"]+)"/)?.[1] || null;
  return { store: "pichau", title, price, url, image };
}

async function searchPichau(part: PartId, key: string): Promise<{ ok: boolean; hits: StoreHit[] }> {
  const urls = await pichauSitemap();
  if (!urls.length) return { ok: false, hits: [] };
  const candidates = urls
    .filter((url) => sameProduct(part, slugTitle(url), key))
    .sort((a, b) => Number(/oem/i.test(a)) - Number(/oem/i.test(b)) || a.length - b.length)
    .slice(0, 4);
  const hits: StoreHit[] = [];
  for (const url of candidates) {
    const html = await fetchText(url, true, 20000);
    if (!html) continue;
    const hit = parsePichauProduct(html, url);
    if (hit && sameProduct(part, hit.title, key)) hits.push(hit);
  }
  return { ok: true, hits };
}

function shopeeProductPrice(html: string) {
  const listed =
    moneyPrice(html.match(/"@type"\s*:\s*"Offer"[\s\S]{0,240}?"price"\s*:\s*"?(?:R\$\s*)?([0-9]+(?:[.,][0-9]{2})?)/i)?.[1]?.replace(",", ".")) ||
    moneyPrice(html.match(/itemprop="price"\s+content="([0-9.]+)"/i)?.[1]) ||
    moneyPrice(html.match(/property="product:price:amount"\s+content="([0-9.]+)"/i)?.[1]);
  if (listed && listed >= 20) return listed;

  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  for (const match of text.matchAll(/R\$\s*[\d.]+,\d{2}/g)) {
    const index = match.index || 0;
    const context = text.slice(Math.max(0, index - 36), index + match[0].length + 36).toLowerCase();
    if (/frete|v[aá]lido|cupom|cashback|parcel/.test(context)) continue;
    const price = parseBrl(match[0]);
    if (price != null && price >= 20) return price;
  }
  return null;
}

function parseShopeeProduct(html: string, url: string): StoreHit | null {
  const title = decodeHtml(
    (html.match(/property="og:title" content="([^"]+)"/)?.[1] || html.match(/<title[^>]*>([^<]+)/)?.[1] || "").replace(
      /\s*\|\s*Shopee Brasil\s*$/i,
      "",
    ),
  );
  const price = shopeeProductPrice(html);
  if (!title || !price) return null;
  const image = html.match(/property="og:image" content="([^"]+)"/)?.[1] || null;
  return { store: "shopee", title, price, url: cleanUrl(url), image };
}

const HARDWARE_CATEGORY: Partial<Record<PartId, string>> = {
  cpu: "processadores",
  gpu: "placas-de-video",
  motherboard: "placas-mae",
  ram: "memoria-ram",
  storage: "armazenamento",
};

interface HardwareItem {
  url?: string;
  title?: string;
  source?: string;
  priceCash?: number | null;
  status?: string | null;
  stockStatus?: string | null;
  imageUrl?: string | null;
}

const catalogInflight = new Map<string, Promise<HardwareItem[]>>();

async function hardwareCatalog(part: PartId) {
  const category = HARDWARE_CATEGORY[part];
  if (!category) return [];
  const cacheKey = `hardware-catalog-v1:${category}`;
  const cached = cacheGet<HardwareItem[]>(cacheKey);
  if (cached) return cached;
  const pending = catalogInflight.get(cacheKey);
  if (pending) return pending;
  const job = (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    let text = "";
    try {
      const res = await fetch(`https://hardwareprecos.com.br/api/products?category=${category}`, {
        headers: { "User-Agent": UA, Accept: "application/json", "Accept-Language": "pt-BR" },
        signal: ctrl.signal,
        cache: "no-store",
      });
      if (res.ok) text = await res.text();
    } catch {
      text = "";
    } finally {
      clearTimeout(timer);
    }
    if (!text) return [];
    try {
      const data = JSON.parse(text) as HardwareItem[];
      if (Array.isArray(data) && data.length) cacheSet(cacheKey, data);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    } finally {
      catalogInflight.delete(cacheKey);
    }
  })();
  catalogInflight.set(cacheKey, job);
  return job;
}

function sacudoUrl(part: PartId, query: string) {
  const slug = fold(query)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const section =
    part === "cpu"
      ? "processador"
      : part === "gpu"
        ? "placa-de-video"
        : part === "motherboard"
          ? "placa-mae"
          : part === "ram"
            ? "memoria"
            : part === "storage"
              ? "ssd"
              : part === "psu"
                ? "fonte"
                : null;
  if (!slug || !section) return null;
  return `https://precos.sacudo.net/${section}/${slug}`;
}

async function sacudoPage(part: PartId, query: string) {
  const url = sacudoUrl(part, query);
  if (!url) return "";
  return (await fetchText(url, false, 12000)) || "";
}

function sacudoLinks(html: string) {
  const kabum: string[] = [];
  const shopee: string[] = [];
  const terabyte: string[] = [];
  for (const match of html.matchAll(/href="(\/r\/[^"]+)"/g)) {
    const path = decodeURIComponent(match[1]);
    const shopeeId = path.match(/\/shopee\/(\d+)\.(\d+)/i);
    if (shopeeId) shopee.push(`https://shopee.com.br/product/${shopeeId[1]}/${shopeeId[2]}`);
    const kabumId = path.match(/\/kabum\/(\d+)/i);
    if (kabumId) kabum.push(kabumId[1]);
    const tera = path.match(/\/terabyteshop\/(\d+)\/([^/?#]+)/i);
    if (tera) terabyte.push(`https://www.terabyteshop.com.br/produto/${tera[1]}/${tera[2]}`);
  }
  return {
    kabum: [...new Set(kabum)],
    shopee: [...new Set(shopee)],
    terabyte: [...new Set(terabyte)],
  };
}

function isShopeeProduct(url: string) {
  return /shopee\.com\.br/i.test(url) && (/-i\.\d+\.\d+/i.test(url) || /\/product\/\d+\/\d+/i.test(url));
}

async function shopeeProductUrls(query: string) {
  const terms = [...new Set([`site:shopee.com.br ${query}`, `processador ${query}`, query, `shopee ${query}`])];
  const urls = new Set<string>();
  let sawHtml = false;
  for (const term of terms) {
    const found = await bingResultUrls(term);
    if (found.length) sawHtml = true;
    for (const dest of found) {
      if (!isShopeeProduct(dest) || /\/(?:list|search|shop)\b/i.test(dest)) continue;
      urls.add(dest.split("?")[0]);
    }
    if (urls.size >= 6) break;
  }
  return { ok: sawHtml, urls: [...urls] };
}

function shopeePageReady(html: string) {
  return Boolean(parseShopeeProduct(html, "https://shopee.com.br/"));
}

async function fetchShopeePage(url: string) {
  const variants = [url];
  if (url.includes("://shopee.com.br")) variants.push(url.replace("://shopee.com.br", "://www.shopee.com.br"));
  for (const candidate of variants) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const html = await fetchText(candidate, true, 18000, `shopee-pdp-${attempt}`, shopeePageReady);
      if (html && shopeePageReady(html)) return html;
    }
  }
  return null;
}

async function searchShopee(part: PartId, key: string, query: string): Promise<{ ok: boolean; hits: StoreHit[] }> {
  const [discovered, sacudoHtml] = await Promise.all([shopeeProductUrls(query), sacudoPage(part, query)]);
  const sacudo = sacudoLinks(sacudoHtml);
  const discoveredRanked = [...discovered.urls].sort((a, b) => {
    const aMatch = sameProduct(part, slugTitle(a), key) ? 0 : 1;
    const bMatch = sameProduct(part, slugTitle(b), key) ? 0 : 1;
    return aMatch - bMatch;
  });
  const urls = [...new Set([...sacudo.shopee, ...discoveredRanked])]
    .filter((url) => sacudo.shopee.includes(url) || sameProduct(part, slugTitle(url), key) || /\/product\/\d+\/\d+/i.test(url))
    .slice(0, 6);
  if (!urls.length) return { ok: discovered.ok || Boolean(sacudoHtml), hits: [] };
  const hits: StoreHit[] = [];
  let fetched = false;
  for (let index = 0; index < urls.length; index += 3) {
    const batch = urls.slice(index, index + 3);
    const pages = await Promise.all(batch.map(async (url) => ({ url, html: await fetchShopeePage(url) })));
    for (const page of pages) {
      if (!page.html) continue;
      fetched = true;
      const hit = parseShopeeProduct(page.html, page.url);
      if (hit && sameProduct(part, hit.title, key)) hits.push(hit);
    }
  }
  return { ok: fetched || discovered.ok || Boolean(sacudoHtml), hits };
}

const MIN_STORE_PRICE: Record<PartId, number> = {
  cpu: 120,
  motherboard: 150,
  ram: 60,
  gpu: 250,
  storage: 50,
  psu: 90,
  case: 70,
  cooler: 35,
};

function pickMatch(part: PartId, key: string, hits: StoreHit[]) {
  const matched = hits
    .filter((hit) => sameProduct(part, hit.title, key) && hit.price >= MIN_STORE_PRICE[part])
    .sort((a, b) => a.price - b.price);
  return matched[0] || null;
}

async function bingResultUrls(query: string) {
  const html = await fetchText(
    "https://www.bing.com/search?q=" + encodeURIComponent(query) + "&cc=BR&setlang=pt-BR&count=20",
  );
  if (!html) return [];
  const urls = new Set<string>();
  for (const match of html.matchAll(/href="(https:\/\/www\.bing\.com\/ck\/a[^"]+)"/g)) {
    const dest = decodeBingTarget(match[1]);
    if (dest && /^https?:/i.test(dest)) urls.add(dest.split("?")[0]);
  }
  return [...urls];
}

async function kabumProduct(id: string): Promise<(StoreHit & { available: boolean }) | null> {
  const fetched = await fetchJson("https://servicespub.prod.api.aws.grupokabum.com.br/catalog/v2/products/" + id);
  if (!fetched.ok || !fetched.data || typeof fetched.data !== "object") return null;
  const item = fetched.data as {
    id?: number;
    attributes?: {
      title?: string;
      price?: number;
      price_with_discount?: number;
      available?: boolean;
      is_openbox?: boolean;
      product_link?: string;
      photos?: { m?: string[]; g?: string[] };
    };
  };
  const attr = item.attributes;
  if (!attr?.title || attr.is_openbox) return null;
  const price = moneyPrice(attr.price_with_discount) || moneyPrice(attr.price);
  if (!price) return null;
  return {
    store: "kabum",
    title: attr.title,
    price,
    url: `https://www.kabum.com.br/produto/${item.id || id}/${attr.product_link || ""}`,
    image: attr.photos?.m?.[0] || attr.photos?.g?.[0] || null,
    available: attr.available !== false,
  };
}

async function kabumHitsFromIds(part: PartId, key: string, ids: string[]) {
  const hits: Array<StoreHit & { available: boolean }> = [];
  const unique = [...new Set(ids)].slice(0, 8);
  for (let index = 0; index < unique.length; index += 4) {
    const batch = unique.slice(index, index + 4);
    const found = await Promise.all(batch.map((id) => kabumProduct(id)));
    for (const hit of found) {
      if (hit && sameProduct(part, hit.title, key)) hits.push(hit);
    }
  }
  const available = hits.filter((hit) => hit.available);
  return (available.length ? available : hits).map(({ available: _available, ...hit }) => hit);
}

async function searchKabumPages(part: PartId, key: string, query: string): Promise<StoreHit[]> {
  const ids = new Set<string>();
  const [catalog, sacudoHtml] = await Promise.all([hardwareCatalog(part), sacudoPage(part, query)]);
  for (const item of catalog) {
    if (!item.title || !sameProduct(part, item.title, key)) continue;
    const id = item.url?.match(/kabum\.com\.br\/produto\/(\d+)/i)?.[1];
    if (id) ids.add(id);
  }
  for (const id of sacudoLinks(sacudoHtml).kabum) ids.add(id);
  if (ids.size < 2) {
    const queries = [...new Set([query, `kabum ${query}`, `kabum.com.br/produto ${query}`])];
    for (const term of queries) {
      for (const url of await bingResultUrls(term)) {
        const id = url.match(/kabum\.com\.br\/produto\/(\d+)/i)?.[1];
        if (id) ids.add(id);
      }
      if (ids.size >= 4) break;
    }
  }
  return kabumHitsFromIds(part, key, [...ids]);
}

async function searchHardwarePages(part: PartId, key: string): Promise<StoreHit[]> {
  const catalog = await hardwareCatalog(part);
  const hits: StoreHit[] = [];
  const kabumIds: string[] = [];
  for (const item of catalog) {
    if (!item.title || !item.url || !sameProduct(part, item.title, key)) continue;
    const source = (item.source || "").toLowerCase();
    if (source === "kabum") {
      const id = item.url.match(/kabum\.com\.br\/produto\/(\d+)/i)?.[1];
      if (id) kabumIds.push(id);
      continue;
    }
    const price = moneyPrice(item.priceCash);
    if (!price) continue;
    if (source === "amazon" && /amazon\.com\.br/i.test(item.url)) {
      hits.push({ store: "amazon", title: item.title, price, url: cleanUrl(item.url), image: item.imageUrl || null });
    }
  }
  hits.push(...(await kabumHitsFromIds(part, key, kabumIds)));

  const pichauUrls = catalog
    .filter((item) => item.url && item.title && /pichau\.com\.br/i.test(item.url) && sameProduct(part, item.title, key))
    .map((item) => item.url as string)
    .slice(0, 3);
  for (const url of pichauUrls) {
    const html = await fetchText(url, true, 20000);
    if (!html) continue;
    const hit = parsePichauProduct(html, url);
    if (hit && sameProduct(part, hit.title, key)) hits.push(hit);
  }

  const terabyteUrls = catalog
    .filter((item) => item.url && item.title && /terabyteshop\.com\.br/i.test(item.url) && sameProduct(part, item.title, key))
    .map((item) => item.url as string)
    .slice(0, 2);
  for (const url of terabyteUrls) {
    const html = await fetchText(url, true, 20000);
    if (!html) continue;
    const hit = parseTerabyteProduct(html, url);
    if (hit && sameProduct(part, hit.title, key)) hits.push(hit);
  }
  return hits;
}

async function terabyteSitemap() {
  const cached = cacheGet<string[]>("terabyte-sitemap-v1");
  if (cached) return cached;
  const xml = await fetchText("https://www.terabyteshop.com.br/produtos/sitemap.xml", true, 30000);
  if (!xml) return [];
  const urls = [...xml.matchAll(/<loc>(https:\/\/www\.terabyteshop\.com\.br\/produto\/[^<]+)<\/loc>/g)].map((match) => match[1]);
  if (urls.length) cacheSet("terabyte-sitemap-v1", urls);
  return urls;
}

function parseTerabyteProduct(html: string, url: string): StoreHit | null {
  const plain = html.replace(/\\"/g, '"');
  const title = decodeHtml(
    plain.match(/"@type"\s*:\s*"Product"[\s\S]{0,500}?"name"\s*:\s*"([^"]+)"/)?.[1] ||
      html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]?.replace(/<[^>]+>/g, " ") ||
      "",
  )
    .replace(/\s*\|\s*Terabyte\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  const price =
    moneyPrice(plain.match(/"price"\s*:\s*"([0-9.]+)"/)?.[1]) ||
    moneyPrice(plain.match(/"price"\s*:\s*([0-9.]+)/)?.[1]);
  if (!title || !price) return null;
  const image = plain.match(/"image"\s*:\s*"(https:\/\/img\.terabyteshop\.com\.br\/[^"]+)"/)?.[1] || null;
  return { store: "terabyte", title, price, url, image };
}

async function searchTerabytePages(part: PartId, key: string): Promise<{ ok: boolean; hits: StoreHit[] }> {
  const urls = await terabyteSitemap();
  if (!urls.length) return { ok: false, hits: [] };
  const candidates = urls
    .filter((url) => sameProduct(part, slugTitle(url), key))
    .sort((a, b) => Number(/oem|open-box/i.test(a)) - Number(/oem|open-box/i.test(b)) || a.length - b.length)
    .slice(0, 3);
  const hits: StoreHit[] = [];
  for (const url of candidates) {
    const html = await fetchText(url, true, 20000);
    if (!html) continue;
    const hit = parseTerabyteProduct(html, url);
    if (hit && sameProduct(part, hit.title, key)) hits.push(hit);
  }
  return { ok: true, hits };
}

function remember(found: Partial<Record<StoreId, StoreHit>>, hit: StoreHit | null) {
  if (!hit) return;
  const current = found[hit.store];
  if (!current || hit.price < current.price) found[hit.store] = hit;
}

export async function findStoreOffers(part: PartId, key: string, query: string) {
  const cacheKey = JSON.stringify({ v: 21, part, key, query });
  const cached = cacheGet<Partial<Record<StoreId, StoreHit>>>(cacheKey);
  if (cached) return cached;

  const token = query.split(/\s+/).slice(-1)[0] || query;
  const queries = [...new Set([query, `processador ${query}`, token, token.replace(/\s+/g, "")].filter(Boolean))];
  const found: Partial<Record<StoreId, StoreHit>> = {};
  let complete = true;

  const [amazon, bing, pichau, shopee] = await Promise.all([
    searchAmazon(query),
    searchBingShopping(query),
    searchPichau(part, key),
    searchShopee(part, key, query),
  ]);
  if (!amazon.ok || !bing.ok || !pichau.ok || !shopee.ok) complete = false;

  remember(found, pickMatch(part, key, amazon.hits));
  remember(found, pickMatch(part, key, pichau.hits));
  remember(found, pickMatch(part, key, shopee.hits));
  for (const store of ["mercadolivre", "amazon", "kabum", "pichau", "terabyte", "shopee"] as StoreId[]) {
    if (found[store]) continue;
    remember(
      found,
      pickMatch(
        part,
        key,
        bing.hits.filter((hit) => hit.store === store),
      ),
    );
  }

  for (const term of queries) {
    const [kabum, terabyte] = await Promise.all([searchKabum(term), searchTerabyte(term)]);
    if (!kabum.ok || !terabyte.ok) complete = false;
    if (!found.kabum) remember(found, pickMatch(part, key, kabum.hits));
    if (!found.terabyte) remember(found, pickMatch(part, key, terabyte.hits));
    if (found.kabum && found.terabyte) break;
  }

  if (!found.kabum) remember(found, pickMatch(part, key, await searchKabumPages(part, key, query)));
  if (!found.terabyte) {
    const pages = await searchTerabytePages(part, key);
    if (!pages.ok) complete = false;
    remember(found, pickMatch(part, key, pages.hits));
  }
  if (!found.terabyte) {
    const sacudo = sacudoLinks(await sacudoPage(part, query));
    for (const url of sacudo.terabyte.slice(0, 2)) {
      const html = await fetchText(url, true, 20000);
      if (!html) continue;
      const hit = parseTerabyteProduct(html, url);
      if (hit && sameProduct(part, hit.title, key)) remember(found, hit);
    }
  }
  if (!found.kabum || !found.pichau || !found.terabyte || !found.amazon) {
    const hardware = await searchHardwarePages(part, key);
    for (const store of ["kabum", "pichau", "terabyte", "amazon"] as StoreId[]) {
      if (found[store]) continue;
      remember(
        found,
        pickMatch(
          part,
          key,
          hardware.filter((hit) => hit.store === store),
        ),
      );
    }
  }

  if (complete) cacheSet(cacheKey, found);
  return found;
}

export function queryFromTitle(part: PartId, title: string) {
  return extractProduct(part, title)?.query || title;
}
