import { NextResponse, type NextRequest } from "next/server";
import {
  apiError,
  cleanCoord,
  cleanPart,
  cleanPrice,
  cleanQuery,
  cleanRadius,
  cleanSort,
  cleanSources,
  cleanText,
  guardRequest,
  readJsonBody,
  tooMany,
} from "@/lib/apiGuard";
import { placeFromInput } from "@/lib/cities";
import { SearchBusyError, searchParts } from "@/lib/search";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const blocked = guardRequest(req, "listings");
  if (blocked) return blocked;
  try {
    const body = await readJsonBody(req);
    if (body instanceof NextResponse) return body;

    const free = body.free === true;
    const part = free ? null : cleanPart(body.part);
    const query = cleanQuery(body.query);
    if (free && !query) return apiError("Digite o que você procura", 400);
    if (!free && !part) return apiError("Peça inválida", 400);

    const lat = cleanCoord(body.lat, 90);
    const lng = cleanCoord(body.lng, 180);
    const place = placeFromInput({
      city: cleanText(body.city, 80),
      uf: cleanText(body.uf, 40),
      state: cleanText(body.state, 40),
      lat: lat != null && lng != null ? lat : undefined,
      lng: lat != null && lng != null ? lng : undefined,
    });

    const data = await searchParts({
      part,
      place,
      radiusKm: cleanRadius(body.radiusKm),
      query: query || undefined,
      maxPrice: cleanPrice(body.maxPrice),
      sort: cleanSort(body.sort),
      sources: cleanSources(body.sources),
    });

    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof SearchBusyError) return tooMany();
    console.error("[listings]", error);
    return apiError("Não foi possível concluir a busca. Tente de novo.", 500);
  }
}
