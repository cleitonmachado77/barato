import type { StoreId, StoreLink } from "./types";

export const STORES: Array<{ id: StoreId; name: string }> = [
  { id: "kabum", name: "KaBuM" },
  { id: "pichau", name: "Pichau" },
  { id: "terabyte", name: "Terabyte" },
  { id: "amazon", name: "Amazon" },
  { id: "mercadolivre", name: "Mercado Livre" },
];

function slug(query: string) {
  return query
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .toLowerCase();
}

function wrapKabum(dest: string) {
  const aff = process.env.AWIN_AFFILIATE_ID;
  const mid = process.env.KABUM_AWIN_MID || "17729";
  if (!aff) return { url: dest, affiliate: false };
  return {
    url: `https://www.awin1.com/cread.php?awinmid=${encodeURIComponent(mid)}&awinaffid=${encodeURIComponent(aff)}&ued=${encodeURIComponent(dest)}`,
    affiliate: true,
  };
}

function wrapPichau(dest: string) {
  const code = process.env.PICHAU_AFFILIATE_CODE;
  if (!code) return { url: dest, affiliate: false };
  const join = dest.includes("?") ? "&" : "?";
  return { url: `${dest}${join}ref=${encodeURIComponent(code)}`, affiliate: true };
}

function wrapTerabyte(dest: string) {
  const code = process.env.TERABYTE_PARTNER_CODE;
  if (!code) return { url: dest, affiliate: false };
  const join = dest.includes("?") ? "&" : "?";
  return { url: `${dest}${join}p=${encodeURIComponent(code)}`, affiliate: true };
}

function wrapAmazon(dest: string) {
  const tag = process.env.AMAZON_ASSOCIATE_TAG;
  if (!tag) return { url: dest, affiliate: false };
  const join = dest.includes("?") ? "&" : "?";
  return { url: `${dest}${join}tag=${encodeURIComponent(tag)}`, affiliate: true };
}

function wrapMercadoLivre(dest: string) {
  const matt = process.env.MERCADOLIVRE_AFFILIATE_MATT;
  if (!matt) return { url: dest, affiliate: false };
  const join = dest.includes("?") ? "&" : "?";
  return { url: `${dest}${join}matt_tool=${encodeURIComponent(matt)}`, affiliate: true };
}

export function storeDest(id: StoreId, query: string) {
  if (id === "kabum") return `https://www.kabum.com.br/busca/${encodeURIComponent(query)}`;
  if (id === "pichau") return `https://www.pichau.com.br/search?q=${encodeURIComponent(query)}`;
  if (id === "terabyte") return `https://www.terabyteshop.com.br/busca?str=${encodeURIComponent(query)}`;
  if (id === "amazon") return `https://www.amazon.com.br/s?k=${encodeURIComponent(query)}`;
  return `https://lista.mercadolivre.com.br/${slug(query)}`;
}

export function wrapStoreUrl(id: StoreId, dest: string) {
  if (id === "kabum") return wrapKabum(dest);
  if (id === "pichau") return wrapPichau(dest);
  if (id === "terabyte") return wrapTerabyte(dest);
  if (id === "amazon") return wrapAmazon(dest);
  return wrapMercadoLivre(dest);
}

export function storeLink(id: StoreId, query: string, dest?: string): StoreLink {
  const store = STORES.find((item) => item.id === id)!;
  const built = wrapStoreUrl(id, dest || storeDest(id, query));
  return { id, name: store.name, url: built.url, affiliate: built.affiliate };
}

export function storeLinks(query: string): StoreLink[] {
  return STORES.map((store) => storeLink(store.id, query));
}
