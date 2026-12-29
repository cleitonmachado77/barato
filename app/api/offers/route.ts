import { NextResponse, type NextRequest } from "next/server";
import { apiError, cleanPart, cleanPrice, cleanQuery, cleanText, guardRequest, readJsonBody } from "@/lib/apiGuard";
import { buildFreeOffers, buildOffers } from "@/lib/offers";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const blocked = guardRequest(req, "offers");
  if (blocked) return blocked;
  try {
    const body = await readJsonBody(req);
    if (body instanceof NextResponse) return body;

    const query = cleanQuery(body.query);
    if (body.free === true) {
      if (!query) return apiError("Digite o que você procura", 400);
      return NextResponse.json(await buildFreeOffers(query));
    }
    const part = cleanPart(body.part);
    if (!part) return apiError("Peça inválida", 400);
    const listings = Array.isArray(body.listings)
      ? body.listings
          .slice(0, 40)
          .map((item: unknown) => {
            const entry = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
            return { title: cleanText(entry.title, 200), price: cleanPrice(entry.price) ?? null };
          })
          .filter((item) => item.title)
      : [];
    return NextResponse.json(await buildOffers(part, query || undefined, listings));
  } catch (error) {
    console.error("[offers]", error);
    return apiError("Não foi possível carregar as ofertas. Tente de novo.", 500);
  }
}
