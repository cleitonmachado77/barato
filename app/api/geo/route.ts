import { NextRequest, NextResponse } from "next/server";
import { guardRequest } from "@/lib/apiGuard";
import { findCity, haversineKm, nearestCity, toPlace } from "@/lib/cities";

export async function GET(req: NextRequest) {
  const blocked = guardRequest(req, "geo");
  if (blocked) return blocked;
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: "Coordenadas inválidas" }, { status: 400 });
  }

  const nearest = nearestCity(lat, lng);
  let chosen = nearest;

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=pt-BR&zoom=10&addressdetails=1`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(url, {
      headers: { "User-Agent": "BaratoHoje/1.0 (https://www.baratohoje.com.br)" },
      cache: "no-store",
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as {
        address?: {
          city?: string;
          town?: string;
          municipality?: string;
          village?: string;
          county?: string;
          state?: string;
          ISO3166_2_lvl4?: string;
        };
      };
      const city =
        data.address?.city ||
        data.address?.town ||
        data.address?.municipality ||
        data.address?.village ||
        data.address?.county;
      const iso = data.address?.ISO3166_2_lvl4 || "";
      const uf = iso.includes("-") ? iso.split("-")[1] : data.address?.state;
      const matched = city ? findCity(city, uf) : undefined;
      if (matched && haversineKm(lat, lng, matched.lat, matched.lng) <= 80) {
        chosen = matched;
      }
    }
  } catch {
    // nearest municipality is enough when reverse geocoding fails
  }

  return NextResponse.json({
    ...toPlace(chosen),
    lat,
    lng,
  });
}
