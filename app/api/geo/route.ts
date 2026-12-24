import { NextRequest, NextResponse } from "next/server";
import { nearestCity, placeFromInput, toPlace, UF_STATE } from "@/lib/cities";

export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "Coordenadas inválidas" }, { status: 400 });
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=pt-BR`;
    const res = await fetch(url, {
      headers: { "User-Agent": "BaratoHoje/1.0 (pc-builder local)" },
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as {
        address?: {
          city?: string;
          town?: string;
          municipality?: string;
          village?: string;
          state?: string;
          ISO3166_2_lvl4?: string;
        };
      };
      const city =
        data.address?.city ||
        data.address?.town ||
        data.address?.municipality ||
        data.address?.village;
      const iso = data.address?.ISO3166_2_lvl4 || "";
      const uf = iso.includes("-") ? iso.split("-")[1] : undefined;
      if (city) {
        return NextResponse.json(
          placeFromInput({
            city,
            uf,
            state: (uf && UF_STATE[uf]) || data.address?.state,
            lat,
            lng,
          }),
        );
      }
    }
  } catch {
    // fallback to nearest catalog city
  }

  return NextResponse.json(toPlace(nearestCity(lat, lng)));
}
