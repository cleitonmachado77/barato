import type { Place } from "./types";

function readPosition(options: PositionOptions) {
  return new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

export function locateErrorMessage(error: unknown) {
  if (error && typeof error === "object" && "code" in error) {
    const code = Number((error as GeolocationPositionError).code);
    if (code === 1) return "Permissão de localização negada. Escolhe a cidade na mão.";
    if (code === 2) return "Não achei o sinal do GPS agora. Escolhe a cidade na mão.";
    if (code === 3) return "O GPS demorou demais. Tenta de novo ou escolhe a cidade.";
  }
  if (error instanceof Error && error.message) return error.message;
  return "Não rolou ler sua cidade agora.";
}

export async function locatePlace(): Promise<Place> {
  if (!navigator.geolocation) {
    throw new Error("Seu navegador não libera localização.");
  }

  let position: GeolocationPosition;
  try {
    position = await readPosition({
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 30000,
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && Number((error as GeolocationPositionError).code) === 1) {
      throw error;
    }
    position = await readPosition({
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 120000,
    });
  }

  const res = await fetch(`/api/geo?lat=${position.coords.latitude}&lng=${position.coords.longitude}`);
  const json = ((await res.json().catch(() => null)) || {}) as Place & { error?: string };
  if (!res.ok || !json.city) {
    throw new Error(json.error || "Não rolou ler sua cidade agora.");
  }
  return json;
}
