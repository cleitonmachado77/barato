import type { OffersResponse } from "./types";

export const TOO_MANY = "Muitas buscas em pouco tempo. Aguarde um minuto e tente de novo.";

export async function readApi(res: Response) {
  const json = await res.json().catch(() => null);
  if (res.status === 429) return { error: TOO_MANY };
  if (json && typeof json === "object") return json;
  if (res.ok) throw new Error("Resposta inválida do servidor. Tente de novo.");
  return { error: "Não foi possível concluir a busca. Tente de novo." };
}

export class OffersError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

// Lê as ofertas em etapas: a prévia chega antes e o resultado completo no fim.
export async function fetchOffersStream(body: object, onPartial: (response: OffersResponse) => void): Promise<OffersResponse> {
  const res = await fetch("/api/offers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, stream: true }),
  });
  if (!res.ok || !res.body || !(res.headers.get("content-type") || "").includes("ndjson")) {
    const json = await readApi(res);
    if (!res.ok) throw new OffersError(json.error || "Ofertas falharam", res.status);
    return json as OffersResponse;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let last: OffersResponse | null = null;
  const handle = (line: string) => {
    if (!line.trim()) return;
    const value = JSON.parse(line) as OffersResponse & { error?: string };
    if (value.error) {
      if (last) return;
      throw new OffersError(value.error, 500);
    }
    last = value;
    if (value.partial) onPartial(value);
  };
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    lines.forEach(handle);
    if (done) break;
  }
  handle(buffer);
  if (!last) throw new OffersError("Ofertas falharam", 500);
  return last;
}
