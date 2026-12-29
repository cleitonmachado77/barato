import { NextResponse, type NextRequest } from "next/server";
import { PART_MAP } from "./parts";
import type { PartId, SortMode } from "./types";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10000;
const MAX_BODY = 64 * 1024;

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const LIMITS = {
  listings: [
    { max: 20, window: MINUTE },
    { max: 150, window: HOUR },
  ],
  offers: [
    { max: 30, window: MINUTE },
    { max: 220, window: HOUR },
  ],
  geo: [
    { max: 15, window: MINUTE },
    { max: 100, window: HOUR },
  ],
};

export function takeToken(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (bucket && bucket.resetAt > now) {
    if (bucket.count >= max) return false;
    bucket.count += 1;
    return true;
  }
  if (buckets.size >= MAX_BUCKETS) {
    for (const [id, item] of buckets) if (item.resetAt <= now) buckets.delete(id);
    if (buckets.size >= MAX_BUCKETS) buckets.delete(buckets.keys().next().value as string);
  }
  buckets.set(key, { count: 1, resetAt: now + windowMs });
  return true;
}

function clientIp(req: NextRequest) {
  const real = req.headers.get("x-real-ip");
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0];
  return (real || forwarded || "unknown").trim().slice(0, 64);
}

function sameOrigin(req: NextRequest) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function apiError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export function tooMany() {
  return NextResponse.json(
    { error: "Muitas buscas em pouco tempo. Aguarde um minuto e tente de novo." },
    { status: 429, headers: { "Retry-After": "60" } },
  );
}

export function guardRequest(req: NextRequest, route: keyof typeof LIMITS) {
  if (!sameOrigin(req)) return apiError("Origem não permitida", 403);
  const ip = clientIp(req);
  for (const limit of LIMITS[route]) {
    if (!takeToken(`${route}:${limit.window}:${ip}`, limit.max, limit.window)) return tooMany();
  }
  return null;
}

export async function readJsonBody(req: NextRequest): Promise<Record<string, unknown> | NextResponse> {
  if (!(req.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
    return apiError("Requisição inválida", 415);
  }
  if (Number(req.headers.get("content-length") || 0) > MAX_BODY) return apiError("Requisição muito grande", 413);
  const text = await req.text();
  if (text.length > MAX_BODY) return apiError("Requisição muito grande", 413);
  try {
    const body = JSON.parse(text) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) return apiError("Requisição inválida", 400);
    return body as Record<string, unknown>;
  } catch {
    return apiError("Requisição inválida", 400);
  }
}

export function cleanText(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value
    .slice(0, max * 2)
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

export function cleanQuery(value: unknown) {
  return cleanText(value, 120);
}

export function cleanPart(value: unknown): PartId | null {
  return typeof value === "string" && Object.hasOwn(PART_MAP, value) ? (value as PartId) : null;
}

export function cleanPrice(value: unknown) {
  const n = typeof value === "number" || typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) && n > 0 && n <= 1_000_000 ? Math.round(n * 100) / 100 : undefined;
}

export function cleanCoord(value: unknown, limit: number) {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit ? value : undefined;
}

const RADII = [10, 20, 40, 65, 100, 150];
export function cleanRadius(value: unknown) {
  const n = Number(value);
  return RADII.includes(n) ? n : 40;
}

const SORTS: SortMode[] = ["distance", "price_asc", "price_desc", "newest"];
export function cleanSort(value: unknown): SortMode {
  return SORTS.find((sort) => sort === value) || "newest";
}

export function cleanSources(value: unknown): Array<"facebook" | "olx"> {
  const all = ["facebook", "olx"] as const;
  if (!Array.isArray(value)) return [...all];
  const picked = all.filter((source) => value.includes(source));
  return picked.length ? picked : [...all];
}
