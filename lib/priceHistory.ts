import type { StoreId } from "./types";

// Fase 3 (fundação) — registra todo preço observado por produto/loja.
// Hoje alimenta a base para o futuro histórico de preços do produto
// (gráfico e alerta); a leitura fica disponível via getPriceHistory.
export interface PricePoint {
  at: number;
  price: number;
}

const history = new Map<string, PricePoint[]>();
const MAX_POINTS = 200;
const MAX_KEYS = 2000;

export function recordPrice(productKey: string, store: StoreId, price: number) {
  if (!Number.isFinite(price) || price <= 0) return;
  const key = `${productKey}:${store}`;
  const points = history.get(key) || [];
  const last = points[points.length - 1];
  if (last && last.price === price && Date.now() - last.at < 60 * 60 * 1000) return;
  points.push({ at: Date.now(), price });
  while (points.length > MAX_POINTS) points.shift();
  if (!history.has(key) && history.size >= MAX_KEYS) history.delete(history.keys().next().value as string);
  history.set(key, points);
}

export function getPriceHistory(productKey: string, store: StoreId): PricePoint[] {
  return history.get(`${productKey}:${store}`) || [];
}

export function lowestSeen(productKey: string, store: StoreId): number | null {
  const points = getPriceHistory(productKey, store);
  if (!points.length) return null;
  return Math.min(...points.map((point) => point.price));
}
