import { NextResponse, type NextRequest } from "next/server";
import { apiError, cleanPart, cleanPrice, cleanQuery, cleanText, guardRequest, readJsonBody } from "@/lib/apiGuard";
import { buildFreeOffers, buildOffers } from "@/lib/offers";
import type { OffersResponse } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const FAILED = "Não foi possível carregar as ofertas. Tente de novo.";

// Envia uma prévia assim que as primeiras lojas respondem e depois o
// resultado completo, na mesma requisição.
function streamOffers(run: (onEarly: (response: OffersResponse) => void) => Promise<OffersResponse>) {
  const encoder = new TextEncoder();
  let open = true;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (value: unknown) => {
        if (open) controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
      };
      try {
        send(await run(send));
      } catch (error) {
        console.error("[offers]", error);
        send({ error: FAILED });
      } finally {
        if (open) controller.close();
        open = false;
      }
    },
    cancel() {
      open = false;
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform" },
  });
}

export async function POST(req: NextRequest) {
  const blocked = guardRequest(req, "offers");
  if (blocked) return blocked;
  try {
    const body = await readJsonBody(req);
    if (body instanceof NextResponse) return body;

    const query = cleanQuery(body.query);
    const streaming = body.stream === true;
    if (body.free === true) {
      if (!query) return apiError("Digite o que você procura", 400);
      if (streaming) return streamOffers((onEarly) => buildFreeOffers(query, onEarly));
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
    if (streaming) return streamOffers((onEarly) => buildOffers(part, query || undefined, listings, onEarly));
    return NextResponse.json(await buildOffers(part, query || undefined, listings));
  } catch (error) {
    console.error("[offers]", error);
    return apiError(FAILED, 500);
  }
}
