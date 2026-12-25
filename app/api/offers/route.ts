import { NextRequest, NextResponse } from "next/server";
import { buildOffers, type OfferListingInput } from "@/lib/offers";
import { PART_MAP } from "@/lib/parts";
import type { PartId } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const part = body.part as PartId;
    if (!part || !PART_MAP[part]) {
      return NextResponse.json({ error: "Peça inválida" }, { status: 400 });
    }
    const listings = Array.isArray(body.listings)
      ? (body.listings as OfferListingInput[])
          .filter((item) => item && typeof item.title === "string")
          .slice(0, 40)
          .map((item) => ({ title: item.title, price: item.price ?? null }))
      : [];
    return NextResponse.json(await buildOffers(part, body.query, listings));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha ao montar ofertas";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
