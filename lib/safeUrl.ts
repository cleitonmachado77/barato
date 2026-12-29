import type { StoreId } from "./types";

const STORE_HOSTS: Record<StoreId, string[]> = {
  kabum: ["kabum.com.br"],
  pichau: ["pichau.com.br"],
  terabyte: ["terabyteshop.com.br"],
  amazon: ["amazon.com.br"],
  mercadolivre: ["mercadolivre.com.br", "mercadolibre.com", "mercadolibre.com.br"],
  shopee: ["shopee.com.br"],
};

const SOURCE_HOSTS = {
  facebook: ["facebook.com"],
  olx: ["olx.com.br"],
};

function parseHttps(raw: unknown) {
  if (typeof raw !== "string" || !raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    return url;
  } catch {
    return null;
  }
}

function hostAllowed(url: URL, hosts: string[]) {
  const host = url.hostname.toLowerCase();
  return hosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

export function isStoreUrl(store: StoreId, raw: unknown) {
  const url = parseHttps(raw);
  return Boolean(url && hostAllowed(url, STORE_HOSTS[store] || []));
}

export function isSourceUrl(source: "facebook" | "olx", raw: unknown) {
  const url = parseHttps(raw);
  return Boolean(url && hostAllowed(url, SOURCE_HOSTS[source]));
}

export function safeImage(raw: unknown) {
  return parseHttps(raw) ? (raw as string) : null;
}
