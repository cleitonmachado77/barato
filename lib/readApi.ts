export const TOO_MANY = "Muitas buscas em pouco tempo. Aguarde um minuto e tente de novo.";

export async function readApi(res: Response) {
  const json = await res.json().catch(() => null);
  if (res.status === 429) return { error: TOO_MANY };
  if (json && typeof json === "object") return json;
  if (res.ok) throw new Error("Resposta inválida do servidor. Tente de novo.");
  return { error: "Não foi possível concluir a busca. Tente de novo." };
}
