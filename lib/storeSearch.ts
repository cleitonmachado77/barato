import { createHash } from "node:crypto";
import { after } from "next/server";
import { cacheGet, cacheSet } from "./cache";
import { extractProduct, fold, sameProduct } from "./models";
import { isStoreUrl, safeImage } from "./safeUrl";
import type { PartId, StoreId } from "./types";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export interface StoreHit {
  store: StoreId;
  title: string;
  price: number;
  url: string;
  image: string | null;
  thumb?: string | null;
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
      if (/^(matt_|utm_|msclkid|spm|xptdk|uls_trackid|gclid|fbclid|tag$|linkCode$|linkId$)/i.test(key)) url.searchParams.delete(key);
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

interface KabumItem {
  id: number;
  attributes?: {
    menu?: string;
    title?: string;
    price?: number;
    price_with_discount?: number;
    available?: boolean;
    is_openbox?: boolean;
    is_pre_order?: boolean;
    product_link?: string;
    photos?: { m?: string[]; g?: string[] };
    offer?: {
      starts_at?: number;
      ends_at?: number;
      quantity_available?: number;
      price?: number;
      price_with_discount?: number;
      is_logged_user_exclusive?: boolean;
    } | null;
  };
}

type KabumHit = StoreHit & { menu: string; oldPrice: number | null };

function kabumHit(item: KabumItem): KabumHit | null {
  const attr = item.attributes;
  if (!attr?.title || attr.is_openbox || attr.is_pre_order || attr.available === false) return null;
  const regular = moneyPrice(attr.price_with_discount) || moneyPrice(attr.price);
  if (!regular) return null;
  const offer = attr.offer;
  const now = Date.now() / 1000;
  const live =
    offer &&
    !offer.is_logged_user_exclusive &&
    offer.quantity_available !== 0 &&
    !(offer.starts_at && offer.starts_at > now) &&
    !(offer.ends_at && offer.ends_at < now);
  const promo = live ? moneyPrice(offer.price_with_discount) || moneyPrice(offer.price) : null;
  const discounted = promo != null && promo < regular;
  return {
    store: "kabum",
    title: decodeHtml(attr.title),
    price: discounted ? promo : regular,
    oldPrice: discounted ? regular : null,
    url: `https://www.kabum.com.br/produto/${item.id}/${attr.product_link || ""}`,
    image: attr.photos?.g?.[0] || attr.photos?.m?.[0] || null,
    menu: fold(attr.menu || ""),
  };
}

async function fetchKabum(url: string): Promise<{ ok: boolean; hits: KabumHit[] }> {
  const key = `kabum:${url}`;
  const cached = cacheGet<KabumHit[]>(key);
  if (cached) return { ok: true, hits: cached };
  const fetched = await fetchJson(url, 8000);
  if (!fetched.ok) return { ok: false, hits: [] };
  const data = fetched.data as { data?: KabumItem[] } | null;
  const hits = (data?.data || []).map(kabumHit).filter((hit): hit is KabumHit => Boolean(hit));
  if (hits.length) cacheSet(key, hits, 10 * 60 * 1000);
  return { ok: true, hits };
}

const KABUM_MENU: Record<PartId, RegExp> = {
  cpu: /processador/,
  motherboard: /placas?[\s-]*mae/,
  ram: /memoria/,
  gpu: /placa de video/,
  storage: /ssd|disco|hard disk|armazenamento/,
  psu: /fonte/,
  case: /gabinete/,
  cooler: /cooler|refrigera/,
};

async function searchKabum(query: string, part?: PartId): Promise<{ ok: boolean; hits: StoreHit[] }> {
  const result = await fetchKabum(
    "https://servicespub.prod.api.aws.grupokabum.com.br/catalog/v2/products?query=" +
      encodeURIComponent(query) +
      "&page_size=100&page_number=1",
  );
  const hits = result.hits
    .filter((hit) => !part || ((!hit.menu || KABUM_MENU[part].test(hit.menu)) && !/\s\+\s/.test(hit.title)))
    .map(({ menu: _menu, oldPrice: _old, ...hit }) => hit);
  return { ok: result.ok, hits };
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
  const html = await fetchText(
    "https://www.amazon.com.br/s?k=" + encodeURIComponent(query),
    false,
    8000,
    "",
    (text) => text.includes("s-search-result"),
  );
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

function parseBingShopping(html: string): StoreHit[] {
  const hits: StoreHit[] = [];
  for (const card of html.split('class="br-gOffCard').slice(1)) {
    const title = decodeHtml(card.match(/title="([^"]+)"/)?.[1] || "");
    const price = parseBrl(card.match(/class="br-price"[^>]*>([^<]+)/)?.[1] || "");
    const seller = decodeHtml(card.match(/class="br-offSlrTxt"[^>]*>([^<]+)/)?.[1] || "");
    const href = card.match(/href="(https:\/\/www\.bing\.com\/aclick[^"]+)"/)?.[1] || "";
    const dest = href ? decodeBingTarget(href) : null;
    const store = dest ? storeFromOffer(seller, dest) : null;
    if (!title || !price || !dest || !store || !isStoreUrl(store, dest)) continue;
    const thumb = card.match(/https:\/\/th\.bing\.com\/th[^"\s]+/)?.[0];
    hits.push({
      store,
      title,
      price,
      url: cleanUrl(dest),
      image: null,
      thumb: thumb ? thumb.replace(/&amp;/g, "&").replace(/w=180&h=180/, "w=400&h=400") : null,
    });
  }
  return hits;
}

async function searchBingShopping(query: string, needMercado = true): Promise<{ ok: boolean; hits: StoreHit[] }> {
  const url = "https://www.bing.com/shop?q=" + encodeURIComponent(query) + "&cc=BR&setlang=pt-BR&mkt=pt-BR";
  const html = await fetchText(url);
  const hits = html ? parseBingShopping(html) : [];
  let ok = Boolean(html && (html.includes("br-gOffCard") || html.includes("br-price")));
  if (!needMercado) return { ok, hits: hits.filter((hit) => hit.store !== "mercadolivre") };

  // Datacenter IPs often get a Bing page without shopping cards (notably no
  // Mercado Livre sellers). Retrying as a real Chrome browser usually
  // brings the cards back, so use it whenever a store is missing.
  const mergeImpersonated = async (cacheSalt: string) => {
    const impersonated = await fetchText(url, true, 20000, cacheSalt);
    if (!impersonated) return;
    ok = ok || impersonated.includes("br-gOffCard") || impersonated.includes("br-price");
    const extra = parseBingShopping(impersonated);
    const seen = new Set(hits.map((hit) => `${hit.store}:${hit.url}`));
    for (const hit of extra) {
      const key = `${hit.store}:${hit.url}`;
      if (seen.has(key)) continue;
      seen.add(key);
      hits.push(hit);
    }
  };
  if (!hits.some((hit) => hit.store === "mercadolivre")) await mergeImpersonated("");
  // O Bing às vezes entrega a página sem o vendedor Mercado Livre; uma
  // segunda passada com cache separado costuma trazer o card com preço.
  if (!hits.some((hit) => hit.store === "mercadolivre")) await mergeImpersonated("ml-retry");
  return { ok, hits };
}

interface ReefItem {
  title?: string;
  permalink?: string;
  price?: { current?: number | string; previous?: number | string | null; currency?: string };
  is_advertising?: boolean;
  picture?: string | null;
}

export type MercadoResult = { ok: boolean; hits: DealHit[] };

// Cada consulta à ReefAPI custa créditos: guarda por mais tempo, numa
// área própria para não ser descartada pelo cache geral.
const MERCADO_TTL = 2 * 60 * 60 * 1000;
const MERCADO_MAX = 300;
const MERCADO_WAIT = 10000;
const mercadoGlobal = globalThis as typeof globalThis & {
  __mercadoCache?: Map<string, { at: number; ttl: number; value: MercadoResult }>;
};
const mercadoCache: Map<string, { at: number; ttl: number; value: MercadoResult }> = (mercadoGlobal.__mercadoCache ??= new Map());
const mercadoInflight = new Map<string, Promise<MercadoResult>>();
let mercadoCalls: number[] = [];
let mercadoPausedUntil = 0;

function mercadoKey(query: string) {
  return fold(query).replace(/\s+/g, " ").trim().slice(0, 120);
}

function cachedMercado(key: string) {
  const entry = mercadoCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > entry.ttl) {
    mercadoCache.delete(key);
    return null;
  }
  return entry.value;
}

function storeMercado(key: string, value: MercadoResult, ttl: number) {
  mercadoCache.delete(key);
  mercadoCache.set(key, { at: Date.now(), ttl, value });
  for (const id of mercadoCache.keys()) {
    if (mercadoCache.size <= MERCADO_MAX) break;
    mercadoCache.delete(id);
  }
}

function mercadoHit(item: ReefItem): DealHit | null {
  if (!item || item.is_advertising || typeof item.title !== "string" || typeof item.permalink !== "string") return null;
  const title = item.title.replace(/\s+/g, " ").trim();
  const price = moneyPrice(item.price?.current);
  if (!title || !price || (item.price?.currency && item.price.currency !== "BRL")) return null;
  if (!isStoreUrl("mercadolivre", item.permalink)) return null;
  const url = new URL(cleanUrl(item.permalink));
  // Só anúncios do Brasil e links diretos de produto.
  if (!url.hostname.endsWith("mercadolivre.com.br") || url.hostname.startsWith("click")) return null;
  if (/(open\s*box|\busad[oa]s?\b|seminov|recondicionad|refurbish|defeito|sucata|retirada de pecas)/.test(fold(title))) return null;
  const previous = moneyPrice(item.price?.previous);
  return {
    store: "mercadolivre",
    title,
    price,
    oldPrice: previous && previous > price ? previous : null,
    url: url.toString(),
    image: safeImage(item.picture),
  };
}

async function fetchMercado(key: string, apiKey: string): Promise<MercadoResult> {
  const failed = { ok: false, hits: [] };
  try {
    const res = await fetch("https://api.reefapi.com/mercadolibre/v1/search", {
      method: "POST",
      headers: { "x-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ query: key, site_id: "MLB" }),
      signal: AbortSignal.timeout(45000),
      cache: "no-store",
    });
    if (res.status === 401 || res.status === 402 || res.status === 403) {
      mercadoPausedUntil = Date.now() + 15 * 60 * 1000;
      console.error("[mercado]", res.status);
      return failed;
    }
    const json = (await res.json().catch(() => null)) as { ok?: boolean; data?: { items?: ReefItem[] } } | null;
    const items = json?.data?.items;
    if (!res.ok || !json?.ok || !Array.isArray(items)) {
      console.error("[mercado]", res.status);
      storeMercado(key, failed, 60 * 1000);
      return failed;
    }
    const seen = new Set<string>();
    const hits: DealHit[] = [];
    for (const item of items) {
      const hit = mercadoHit(item);
      if (!hit || seen.has(hit.url)) continue;
      seen.add(hit.url);
      hits.push(hit);
    }
    const value = { ok: true, hits };
    storeMercado(key, value, MERCADO_TTL);
    return value;
  } catch (error) {
    console.error("[mercado]", error instanceof Error ? error.name : "erro");
    storeMercado(key, failed, 60 * 1000);
    return failed;
  }
}

// Busca no Mercado Livre pela ReefAPI. Devolve null quando a chave não
// está configurada, para o Bing continuar como fonte.
export async function searchMercadoLivre(query: string): Promise<MercadoResult | null> {
  const apiKey = process.env.REEFAPI_API_KEY;
  const key = mercadoKey(query);
  if (!apiKey || !key) return null;
  const cached = cachedMercado(key);
  if (cached) return cached;

  let job = mercadoInflight.get(key);
  if (!job) {
    const now = Date.now();
    mercadoCalls = mercadoCalls.filter((at) => now - at < 60 * 60 * 1000);
    const lastMinute = mercadoCalls.filter((at) => now - at < 60 * 1000).length;
    if (now < mercadoPausedUntil || lastMinute >= 20 || mercadoCalls.length >= 150) return { ok: false, hits: [] };
    mercadoCalls.push(now);
    job = fetchMercado(key, apiKey).finally(() => mercadoInflight.delete(key));
    mercadoInflight.set(key, job);
  }

  // Uma resposta lenta não segura a busca: ela termina em segundo plano
  // e fica no cache para a próxima visita.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), MERCADO_WAIT);
  });
  const result = await Promise.race([job, late]);
  clearTimeout(timer);
  if (result) return result;
  const pending = job;
  try {
    after(() => pending);
  } catch {
    // Fora de uma requisição, a promessa segue sozinha.
  }
  return { ok: false, hits: [] };
}

function mercadoKeyword(part: PartId, query: string) {
  const base = mercadoKey(query);
  const prefix: Record<PartId, [string, RegExp]> = {
    cpu: ["processador", /processador|\bcpu\b/],
    gpu: ["placa de video", /placa|\bgpu\b/],
    motherboard: ["placa mae", /placa|motherboard/],
    ram: ["memoria ram", /memoria|\bram\b/],
    storage: ["ssd", /\b(ssd|hd|hdd|armazenamento)\b/],
    psu: ["fonte", /fonte|\bpsu\b/],
    case: ["gabinete", /gabinete/],
    cooler: ["cooler", /cooler|dissipador/],
  };
  const [name, present] = prefix[part];
  return present.test(base) ? base : `${name} ${base}`;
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

interface ShopeeApiNode {
  itemId?: number | string;
  productName?: string;
  priceMin?: string | number;
  priceMax?: string | number;
  offerLink?: string;
  productLink?: string;
  imageUrl?: string;
  priceDiscountRate?: number;
  ratingStar?: string | number;
  sales?: number;
}

function shopeeApiEnabled() {
  return Boolean((process.env.SHOPEE_API_APP_ID || process.env.SHOPEE_AFFILIATE_ID) && process.env.SHOPEE_API_SECRET);
}

const shopeeInflight = new Map<string, Promise<ShopeeApiNode[] | null>>();
const SHOPEE_MAX_ACTIVE = 8;
let shopeeActive = 0;
const shopeeQueue: Array<() => void> = [];

async function withShopeeSlot<T>(job: () => Promise<T>) {
  if (shopeeActive >= SHOPEE_MAX_ACTIVE) await new Promise<void>((resolve) => shopeeQueue.push(resolve));
  else shopeeActive++;
  try {
    return await job();
  } finally {
    const next = shopeeQueue.shift();
    if (next) next();
    else shopeeActive--;
  }
}

async function shopeeApiCall(body: string, signal: AbortSignal): Promise<ShopeeApiNode[]> {
  const appId = process.env.SHOPEE_API_APP_ID || process.env.SHOPEE_AFFILIATE_ID;
  const secret = process.env.SHOPEE_API_SECRET;
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHash("sha256").update(`${appId}${timestamp}${body}${secret}`).digest("hex");
  const res = await fetch("https://open-api.affiliate.shopee.com.br/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${signature}`,
    },
    body,
    signal,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Shopee ${res.status}`);
  const data = (await res.json()) as { data?: { productOfferV2?: { nodes?: ShopeeApiNode[] } } } | null;
  const nodes = data?.data?.productOfferV2?.nodes;
  if (!Array.isArray(nodes)) throw new Error("Shopee sem resposta");
  return nodes
    .filter((node) => node && isStoreUrl("shopee", node.offerLink || node.productLink))
    .map((node) => ({ ...node, imageUrl: safeImage(node.imageUrl) || undefined }));
}

function shopeeApiSearch(keyword: string, page: number, extraFields = "", sortType = 1): Promise<ShopeeApiNode[] | null> {
  if (!shopeeApiEnabled()) return Promise.resolve(null);
  const clean = fold(keyword).replace(/\s+/g, " ").trim();
  const cacheKey = `shopee-api:${clean}:${page}:${sortType}:${extraFields}`;
  const cached = cacheGet<ShopeeApiNode[]>(cacheKey);
  if (cached) return Promise.resolve(cached);
  const pending = shopeeInflight.get(cacheKey);
  if (pending) return pending;

  if (shopeeQueue.length >= 80) return Promise.resolve(null);
  const escaped = JSON.stringify(clean.slice(0, 160));
  const bodyFor = (sort: number, limit: number) =>
    JSON.stringify({
      query:
        `{ productOfferV2(keyword: ${escaped}, sortType: ${sort}, page: ${page}, limit: ${limit}) ` +
        `{ nodes { itemId productName priceMin priceMax offerLink productLink imageUrl ${extraFields} } } }`,
    });

  const job = withShopeeSlot(async () => {
    // A API responde "10000 System Error" de forma aleatória e imediata.
    // Disparar variações juntas e aceitar a primeira que responder evita
    // esperar várias tentativas em fila.
    const sorts = [sortType, ...[1, 2, 3].filter((sort) => sort !== sortType)].slice(0, 3);
    const deadline = Date.now() + 9000;
    for (let round = 0; round < 3 && Date.now() < deadline; round++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), Math.max(1000, deadline - Date.now()));
      try {
        const nodes = await Promise.any(sorts.map((sort) => shopeeApiCall(bodyFor(sort, round === 1 ? 40 : 30), ctrl.signal)));
        cacheSet(cacheKey, nodes);
        return nodes;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 150));
      } finally {
        clearTimeout(timer);
        ctrl.abort();
      }
    }
    return null;
  }).finally(() => shopeeInflight.delete(cacheKey));
  shopeeInflight.set(cacheKey, job);
  return job;
}

function shopeeApiKeywords(part: PartId, query: string) {
  const base = query.trim();
  const prefixes: Partial<Record<PartId, string>> = {
    cpu: "processador",
    gpu: "placa de video",
    motherboard: "placa mae",
    ram: "memoria ram",
    storage: "ssd",
    psu: "fonte",
    case: "gabinete",
    cooler: "cooler",
  };
  const prefix = prefixes[part];
  const keywords: string[] = [];
  // A API rejeita buscas de uma palavra só (erro 10000), então consultas
  // curtas como "B550" ganham o nome do componente na frente.
  const folded = fold(base);
  if (prefix && !folded.includes(fold(prefix)) && !folded.startsWith(fold(prefix).split(" ")[0])) keywords.push(`${prefix} ${base}`);
  if (/\s/.test(base)) keywords.push(base);
  // A instabilidade da API varia conforme o termo; uma variação a mais
  // (marca na frente) aumenta a chance de alguma busca responder.
  if (part === "cpu" && /ryzen/i.test(base) && !/amd/i.test(base)) keywords.push(`amd ${base.toLowerCase()}`);
  if (part === "cpu" && /core\s*i[3579]/i.test(base)) keywords.push(`intel ${base.toLowerCase()}`);
  // Muitos anúncios omitem marca/termo genérico ("i7-7700K" sem "Core"):
  // uma variação só com o modelo acha o que a busca completa não acha.
  const short = fold(base)
    .replace(/\b(processador|core|intel|amd)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (short && /\s/.test(short) && short !== folded) keywords.splice(1, 0, short);
  return [...new Set(keywords.map((keyword) => fold(keyword).replace(/\s+/g, " ").trim()))];
}

// Hits crus da API da Shopee (sem amarrar a um produto): servem tanto
// para a busca de um modelo quanto para descobrir o catálogo da categoria.
async function fetchShopeeApiHits(
  part: PartId,
  keywords: string[],
  enough: (hits: StoreHit[]) => boolean = (hits) => hits.length >= 30,
): Promise<{ hits: StoreHit[]; responded: boolean; failed: boolean }> {
  const hits: StoreHit[] = [];
  const seen = new Set<string>();
  let responded = false;
  let failed = false;

  const first = keywords.slice(0, 2);
  const rounds: Array<[string, number][]> = [
    first.map((keyword) => [keyword, 1]),
    keywords.length > 2 ? keywords.slice(2, 4).map((keyword) => [keyword, 1]) : first.slice(0, 1).map((keyword) => [keyword, 2]),
  ];
  for (const round of rounds) {
    const results = await Promise.all(round.map(([keyword, page]) => shopeeApiSearch(keyword, page)));
    for (const nodes of results) {
      if (!nodes) {
        failed = true;
        continue;
      }
      responded = true;
      for (const node of nodes) {
        const title = (node.productName || "").trim();
        const price = moneyPrice(node.priceMin) || moneyPrice(node.priceMax);
        const url = node.offerLink || node.productLink;
        if (!title || !price || !url) continue;
        // A busca traz acessórios do produto (cabo, capa, adesivo...) com o
        // nome do componente no título só para aparecer na pesquisa.
        const foldedTitle = fold(title);
        if (
          part !== "case" &&
          /(cabo|hdmi|displayport|adaptador|conector|extensor|riser|capa|capinha|adesivo|pelicula|skin|estojo|bolsa|maleta|chaveiro|miniatura|caneca|camiseta)/.test(foldedTitle)
        )
          continue;
        if (part === "gpu" && /(suporte|apoio)/.test(foldedTitle)) continue;
        // Anúncio com várias capacidades (16GB/8GB/4GB) tem priceMin da
        // variante mais barata, não da capacidade procurada.
        if (part === "ram" || part === "storage") {
          const capacities = new Set(
            [...foldedTitle.replace(/\d\s*x\s*\d{1,2}\s*gb/g, "").matchAll(/(\d+(?:[.,]\d+)?)\s*(?:tb|gb)/g)].map((m) => m[1]),
          );
          if (capacities.size > 1) continue;
        }
        const dedupe = String(node.itemId || url);
        if (seen.has(dedupe)) continue;
        seen.add(dedupe);
        hits.push({ store: "shopee", title, price, url, image: node.imageUrl || null });
      }
    }
    if (enough(hits)) break;
  }

  return { hits, responded, failed };
}

async function searchShopeeApi(part: PartId, key: string, query: string): Promise<{ ok: boolean; hits: StoreHit[] } | null> {
  const keywords = shopeeApiKeywords(part, query);
  if (!keywords.length) return null;

  const raw = await fetchShopeeApiHits(part, keywords, (hits) => Boolean(pickMatch(part, key, hits)));
  const hits = raw.hits.filter((hit) => sameProduct(part, hit.title, key));
  if (!raw.responded) return null;
  return { ok: true, hits };
}

async function searchShopee(part: PartId, key: string, query: string): Promise<{ ok: boolean; hits: StoreHit[] }> {
  // Com a API oficial ligada, a raspagem fica de fora: ela leva dezenas
  // de segundos e raramente encontra o que a API não achou.
  if (shopeeApiEnabled()) return (await searchShopeeApi(part, key, query)) || { ok: false, hits: [] };
  return searchShopeeScrape(part, key, query);
}

async function searchShopeeScrape(part: PartId, key: string, query: string): Promise<{ ok: boolean; hits: StoreHit[] }> {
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

function keepAlive(job: Promise<unknown>) {
  try {
    after(() => job);
  } catch {
    // Fora de uma requisição, a promessa segue sozinha.
  }
}

const EARLY_MS = 2500;
const CATALOG_BUDGET = 9000;

// Espera as lojas só até um limite: o que atrasar continua em segundo
// plano e abastece o cache da próxima busca.
async function settleWithin<T>(
  jobs: Array<Promise<T>>,
  budgetMs: number,
  enough: (done: T[]) => boolean,
  onEarly?: (done: Array<T | undefined>) => void,
) {
  const done: Array<T | undefined> = jobs.map(() => undefined);
  const finished = new Set<number>();
  const all = Promise.all(
    jobs.map((job, index) =>
      job.then(
        (value) => {
          done[index] = value;
          finished.add(index);
        },
        () => {
          finished.add(index);
        },
      ),
    ),
  );
  const wait = (ms: number) =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms);
      void all.then(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  const ready = () => done.filter((value): value is T => value !== undefined);
  if (onEarly) {
    await wait(EARLY_MS);
    if (finished.size < jobs.length && enough(ready())) onEarly([...done]);
    await wait(budgetMs - EARLY_MS);
  } else {
    await wait(budgetMs);
  }
  if (finished.size < jobs.length && !enough(ready())) await wait(4000);
  if (finished.size < jobs.length) keepAlive(all);
  return { done, complete: finished.size === jobs.length };
}

const CATALOG_BROAD: Record<PartId, string> = {
  cpu: "processador",
  motherboard: "placa mae",
  ram: "memoria ram",
  gpu: "placa de video",
  storage: "ssd",
  psu: "fonte atx",
  case: "gabinete gamer",
  cooler: "cooler processador",
};

function catalogKeyword(part: PartId, query: string) {
  const base = mercadoKeyword(part, query);
  if (part === "cooler" && /^(cooler|coolers|air cooler)$/.test(base)) return "cooler processador";
  if (part === "psu" && base === "fonte") return "fonte atx";
  if (part === "case" && base === "gabinete") return "gabinete gamer";
  if (part === "storage" && /armazenamento/.test(base)) return base.replace(/armazenamento/, "ssd");
  return base;
}

function broadKeyword(part: PartId, query: string) {
  const text = fold(query);
  if (part === "cpu") return /intel|core|\bi[3579]\b/.test(text) ? "processador intel" : "processador ryzen";
  if (part === "gpu") return /\brx|radeon|amd/.test(text) ? "placa de video radeon" : /rtx|gtx|nvidia|geforce/.test(text) ? "placa de video geforce" : CATALOG_BROAD.gpu;
  if (part === "ram") return /ddr5/.test(text) ? "memoria ram ddr5" : "memoria ram ddr4";
  if (part === "storage") return /\bhdd?\b/.test(text) ? "hd interno" : "ssd nvme";
  if (part === "cooler" && /water/.test(text)) return "water cooler";
  return CATALOG_BROAD[part];
}

async function kabumCatalog(part: PartId, query: string, page = 1): Promise<StoreHit[]> {
  const result = await fetchKabum(
    "https://servicespub.prod.api.aws.grupokabum.com.br/catalog/v2/products?query=" +
      encodeURIComponent(query) +
      `&page_size=100&page_number=${page}`,
  );
  return result.hits
    .filter((hit) => {
      if (hit.menu && (!KABUM_MENU[part].test(hit.menu) || /(kit|combo|acessorio|notebook|extern)/.test(hit.menu))) return false;
      if (part === "cooler" && /\/fan/.test(hit.menu)) return false;
      return !/\s\+\s/.test(hit.title);
    })
    .map(({ menu: _menu, oldPrice: _old, ...hit }) => hit);
}

// Usa a primeira resposta da Shopee e dá só uma folga curta para a outra.
async function firstShopee(keywords: string[]) {
  const results: Array<ShopeeApiNode[] | null> = [];
  const jobs = keywords.map((keyword) => shopeeApiSearch(keyword, 1).then((nodes) => void results.push(nodes)));
  const all = Promise.all(jobs);
  await Promise.race([all, ...jobs.map((job) => job.then(() => (results.some((nodes) => nodes?.length) ? undefined : all)))]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([all, new Promise((resolve) => (timer = setTimeout(resolve, 500)))]);
  clearTimeout(timer);
  if (results.length < jobs.length) keepAlive(all);
  return [...results];
}

async function shopeeCatalog(part: PartId, keyword: string): Promise<StoreHit[]> {
  if (!shopeeApiEnabled()) return [];
  const words = /\s/.test(keyword) ? keyword : `${keyword} ${part === "cpu" ? "amd" : "pc"}`;
  const keywords = [words];
  const short = words.replace(/^(processador|placa de video|placa mae|memoria ram|fonte|gabinete|cooler)\s+/, "");
  if (short !== words && /\s/.test(short)) keywords.push(short);
  else keywords.push(`${words} novo`);
  const results = await firstShopee(keywords);
  const hits: StoreHit[] = [];
  const seen = new Set<string>();
  for (const nodes of results) {
    for (const node of nodes || []) {
      const title = (node.productName || "").trim();
      const price = moneyPrice(node.priceMin) || moneyPrice(node.priceMax);
      const max = moneyPrice(node.priceMax);
      const url = node.offerLink || node.productLink;
      if (!title || !price || !url) continue;
      if (max && max > price * 2) continue;
      const id = String(node.itemId || url);
      if (seen.has(id)) continue;
      seen.add(id);
      hits.push({ store: "shopee", title, price, url, image: node.imageUrl || null });
    }
  }
  return hits;
}

function cleanCatalog(hits: StoreHit[]) {
  const allowed = new Set<StoreId>(["kabum", "mercadolivre", "amazon", "shopee"]);
  const seen = new Set<string>();
  const out: StoreHit[] = [];
  for (const { thumb, ...hit } of hits) {
    if (!allowed.has(hit.store) || hit.price <= 0 || !isStoreUrl(hit.store, hit.url)) continue;
    const key = `${hit.store}:${hit.url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      ...hit,
      image: safeImage(hit.image) || safeImage(thumb),
      title: hit.title.replace(/^(an[uú]ncio patrocinado|patrocinado)\s*[-–:]\s*/i, "").replace(/\s+/g, " ").trim(),
    });
  }
  return out;
}

export interface PartCatalog {
  hits: StoreHit[];
  extra: StoreHit[];
  complete: boolean;
}

// Uma única rodada em paralelo nas quatro lojas abastece todos os
// produtos da busca.
export async function searchPartCatalog(part: PartId, query: string, onEarly?: (catalog: PartCatalog) => void): Promise<PartCatalog> {
  const keyword = catalogKeyword(part, query);
  const cacheKey = `catalog-v1:${part}:${keyword}`;
  const cached = cacheGet<PartCatalog>(cacheKey);
  if (cached) return cached;

  const broad = broadKeyword(part, query);
  const empty = () => [] as StoreHit[];
  const mercado: Promise<StoreHit[]> = process.env.REEFAPI_API_KEY
    ? searchMercadoLivre(keyword).then((result) => (result?.hits || []).map(({ oldPrice: _old, ...hit }) => hit))
    : searchBingShopping(keyword).then((result) => result.hits.filter((hit) => hit.store !== "kabum"));

  const jobs: Array<Promise<StoreHit[]>> = [
    kabumCatalog(part, keyword).catch(empty),
    searchAmazon(keyword).then((result) => result.hits, empty),
    shopeeCatalog(part, keyword).catch(empty),
    mercado.catch(empty),
    (broad === keyword ? kabumCatalog(part, keyword, 2) : kabumCatalog(part, broad)).catch(empty),
  ];
  const build = (done: Array<StoreHit[] | undefined>, complete: boolean): PartCatalog => {
    const [kabum = [], amazon = [], shopee = [], ml = [], extra = []] = done;
    return {
      hits: cleanCatalog([...kabum, ...ml, ...amazon, ...shopee]),
      extra: cleanCatalog(extra),
      complete: complete && ml.length > 0 && amazon.length > 0 && (!shopeeApiEnabled() || shopee.length > 0),
    };
  };
  const { done, complete } = await settleWithin(
    jobs,
    CATALOG_BUDGET,
    (ready) => ready.flat().length >= 60,
    onEarly && ((partial) => onEarly(build(partial, false))),
  );
  const catalog = build(done, complete);
  if (catalog.hits.length || catalog.extra.length) {
    cacheSet(cacheKey, catalog, catalog.complete ? 20 * 60 * 1000 : 45 * 1000);
  }
  return catalog;
}

export function minStorePrice(part: PartId) {
  return MIN_STORE_PRICE[part];
}

async function fetchShopeeFreeHits(query: string): Promise<StoreHit[]> {
  const base = fold(query).trim();
  // A API rejeita buscas de uma palavra só, então termos curtos ganham
  // um complemento neutro.
  const keywords = /\s/.test(base) ? [base, `${base} novo`] : [`${base} novo`, `${base} original`];
  const results = await firstShopee(keywords);
  const hits: StoreHit[] = [];
  const seen = new Set<string>();
  for (const nodes of results) {
    for (const node of nodes || []) {
      const title = (node.productName || "").trim();
      const price = moneyPrice(node.priceMin) || moneyPrice(node.priceMax);
      const max = moneyPrice(node.priceMax);
      const url = node.offerLink || node.productLink;
      if (!title || !price || !url) continue;
      // Variações muito diferentes no mesmo anúncio: o menor preço engana.
      if (max && max > price * 3) continue;
      const id = String(node.itemId || url);
      if (seen.has(id)) continue;
      seen.add(id);
      hits.push({ store: "shopee", title, price, url, image: node.imageUrl || null });
    }
  }
  return hits;
}

// Busca livre: resultados crus das três lojas para qualquer termo.
export async function searchFreeStores(query: string, onEarly?: (hits: StoreHit[]) => void): Promise<StoreHit[]> {
  const cacheKey = `free-v5:${fold(query)}`;
  const cached = cacheGet<StoreHit[]>(cacheKey);
  if (cached) return cached;

  const mercado = searchMercadoLivre(query).then(
    (result) => result && { ok: result.ok, hits: result.hits.map(({ oldPrice: _old, ...hit }) => hit) },
  );
  const none = { ok: false, hits: [] as StoreHit[] };
  const marketplaces = process.env.REEFAPI_API_KEY
    ? mercado.then((result) => result || none)
    : searchBingShopping(query);
  const build = (done: Array<StoreHit[] | undefined>) => {
    const [kabum = [], amazon = [], bing = [], shopee = [], kabumMore = []] = done;
    return cleanCatalog([...kabum, ...kabumMore, ...amazon, ...bing.filter((hit) => hit.store !== "kabum"), ...shopee]).filter(
      (hit) => !/(open\s*box|usad[oa]s?|seminov[oa]s?|recondicionad[oa]s?)/i.test(hit.title),
    );
  };
  const settled = await settleWithin<StoreHit[]>(
    [
      searchKabum(query).then((result) => result.hits),
      searchAmazon(query).then((result) => result.hits),
      marketplaces.then((result) => result.hits),
      fetchShopeeFreeHits(query),
      fetchKabum(
        "https://servicespub.prod.api.aws.grupokabum.com.br/catalog/v2/products?query=" +
          encodeURIComponent(query) +
          "&page_size=100&page_number=2",
      ).then((result) => result.hits.map(({ menu: _menu, oldPrice: _old, ...hit }) => hit)),
    ],
    CATALOG_BUDGET,
    (ready) => ready.flat().length >= 60,
    onEarly && ((partial) => onEarly(build(partial))),
  );
  const allowed = new Set<StoreId>(["kabum", "mercadolivre", "amazon", "shopee"]);
  const hits = build(settled.done);

  const complete = [...allowed].every((store) => hits.some((hit) => hit.store === store));
  if (hits.length) cacheSet(cacheKey, hits, complete ? 20 * 60 * 1000 : 45 * 1000);
  return hits;
}

export interface DealHit extends StoreHit {
  oldPrice: number | null;
}

async function amazonDeals(query: string): Promise<DealHit[]> {
  const html = await fetchText("https://www.amazon.com.br/s?k=" + encodeURIComponent(query));
  if (!html) return [];
  const hits: DealHit[] = [];
  for (const block of html.split('data-component-type="s-search-result"').slice(1)) {
    const asin = block.match(/data-asin="([A-Z0-9]{10})"/)?.[1];
    const title = decodeHtml(block.match(/<h2[^>]*aria-label="([^"]+)"/)?.[1] || block.match(/<h2[\s\S]*?<span>([^<]+)<\/span>/)?.[1] || "")
      .replace(/^(an[uú]ncio patrocinado|patrocinado)\s*[-–:]\s*/i, "");
    const start = block.indexOf('data-cy="price-recipe"');
    if (!asin || !title || start < 0) continue;
    const end = block.indexOf("data-cy=", start + 10);
    const recipe = block.slice(start, end > start ? end : start + 3000);
    const price = parseBrl(recipe.match(/class="a-price(?![^"]*a-text-price)[^"]*"[^>]*>\s*<span class="a-offscreen">([^<]+)/)?.[1] || "");
    const strike = parseBrl(recipe.match(/data-a-strike="true"[^>]*>\s*<span class="a-offscreen">([^<]+)/)?.[1] || "");
    if (!price || !strike || strike <= price) continue;

    // O preço riscado da Amazon costuma ser só o valor sem o desconto do
    // Pix. Compara com o total parcelado para medir a promoção de verdade.
    const installments = recipe.match(/(\d+)x de\s*<\/span>\s*<span class="a-price a-text-price"[^>]*>\s*<span class="a-offscreen">([^<]+)/);
    const installment = installments ? parseBrl(installments[2]) : null;
    let basis = price;
    if (installments && installment && /sem juros/i.test(recipe)) basis = Math.max(price, Number(installments[1]) * installment);
    else if (/pix/i.test(recipe)) continue;
    if (basis >= strike) continue;

    const image = block.match(/https:\/\/m\.media-amazon\.com\/images\/I\/[^"\s]+/)?.[0] || null;
    hits.push({
      store: "amazon",
      title,
      price,
      oldPrice: Math.round(price * (strike / basis) * 100) / 100,
      url: `https://www.amazon.com.br/dp/${asin}`,
      image,
    });
  }
  return hits;
}

async function shopeeDeals(query: string): Promise<DealHit[]> {
  const nodes = await shopeeApiSearch(query, 1, "priceDiscountRate ratingStar sales", 2);
  const hits: DealHit[] = [];
  for (const node of nodes || []) {
    const title = (node.productName || "").trim();
    const price = moneyPrice(node.priceMin);
    const max = moneyPrice(node.priceMax) || price;
    const rate = Number(node.priceDiscountRate) || 0;
    const url = node.offerLink || node.productLink;
    if (!title || !price || !max || !url || rate <= 0 || rate >= 100) continue;
    if (max > price * 1.3) continue;
    if ((Number(node.ratingStar) || 0) < 4.5 || (Number(node.sales) || 0) < 5) continue;
    hits.push({
      store: "shopee",
      title,
      price,
      oldPrice: Math.round((price / (1 - rate / 100)) * 100) / 100,
      url,
      image: node.imageUrl || null,
    });
  }
  return hits;
}

async function mercadoLivreDeals(query: string): Promise<DealHit[]> {
  // A home não gasta créditos: reaproveita o que já foi buscado.
  const saved = cachedMercado(mercadoKey(query));
  if (saved?.ok) return saved.hits.filter((hit) => hit.oldPrice).map((hit) => ({ ...hit }));
  const { hits } = await searchBingShopping(query);
  return hits
    .filter((hit) => hit.store === "mercadolivre")
    .map(({ thumb, ...hit }) => ({ ...hit, image: thumb || null, oldPrice: null }));
}

export async function kabumDeals(): Promise<Array<DealHit & { part: PartId }>> {
  const offers = encodeURIComponent(Buffer.from(JSON.stringify({ has_offer: ["true"] })).toString("base64"));
  const pages = await Promise.all(
    [
      ["hardware", 1],
      ["hardware", 2],
      ["hardware", 3],
      ["perifericos/gabinetes", 1],
    ].map(([category, page]) =>
      fetchKabum(
        `https://servicespub.prod.api.aws.grupokabum.com.br/catalog/v2/products-by-category/${category}?page_size=100&page_number=${page}&facet_filters=${offers}`,
      ).catch(() => ({ ok: false, hits: [] as KabumHit[] })),
    ),
  );
  const deals: Array<DealHit & { part: PartId }> = [];
  for (const { menu, ...hit } of pages.flatMap((page) => page.hits)) {
    if (!hit.oldPrice || /\s\+\s/.test(hit.title)) continue;
    if (/(acessorio|extern|portatil|notebook|kit|combo)/.test(menu)) continue;
    const part = (["cooler", "gpu", "motherboard", "cpu", "storage", "psu", "case", "ram"] as PartId[]).find((id) =>
      KABUM_MENU[id].test(menu),
    );
    if (part) deals.push({ ...hit, part });
  }
  return deals;
}

export async function searchDeals(query: string): Promise<DealHit[]> {
  const batches = await Promise.all([amazonDeals(query), shopeeDeals(query), mercadoLivreDeals(query)].map((job) => job.catch(() => [])));
  return batches.flat();
}

export function queryFromTitle(part: PartId, title: string) {
  return extractProduct(part, title)?.query || title;
}
