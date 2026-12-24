import { NextRequest, NextResponse } from "next/server";
import { placeFromInput } from "@/lib/cities";
import { PART_MAP } from "@/lib/parts";
import { searchParts } from "@/lib/search";
import type { PartId, SortMode } from "@/lib/types";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const part = body.part as PartId;
    if (!part || !PART_MAP[part]) {
      return NextResponse.json({ error: "Peça inválida" }, { status: 400 });
    }

    const place = placeFromInput({
      city: body.city,
      uf: body.uf,
      state: body.state,
      lat: body.lat,
      lng: body.lng,
    });

    const data = await searchParts({
      part,
      place,
      radiusKm: Number(body.radiusKm) || 40,
      query: body.query,
      maxPrice: body.maxPrice ? Number(body.maxPrice) : undefined,
      sort: (body.sort as SortMode) || "newest",
      sources: body.sources,
    });

    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha na busca";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
