import { fold } from "./fold";
import rows from "./municipios.json";
import type { City } from "./types";

const STATES: Record<string, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};

const STATE_UF = Object.fromEntries(Object.entries(STATES).map(([uf, state]) => [fold(state), uf]));

function olxPathFor(uf: string) {
  return uf === "DF" ? "distrito-federal-e-regiao" : `estado-${uf.toLowerCase()}`;
}

function toCity(name: string, uf: string, lat: number, lng: number): City {
  return {
    name,
    uf,
    state: STATES[uf] || uf,
    lat,
    lng,
    facebook: `${name}, Brazil`,
    olxPath: olxPathFor(uf),
  };
}

const MUNICIPALITIES: City[] = (rows as Array<[string, string, number, number]>).map((row) =>
  toCity(row[0], row[1], row[2], row[3]),
);

const byName = new Map<string, City[]>();

for (const city of MUNICIPALITIES) {
  const key = fold(city.name);
  const list = byName.get(key) || [];
  list.push(city);
  byName.set(key, list);
}

function ufOf(state?: string | null) {
  if (!state) return null;
  const raw = state.trim();
  if (raw.length === 2) return raw.toUpperCase();
  return STATE_UF[fold(raw)] || null;
}

export function parseCityQuery(query: string) {
  const cleaned = fold(query).replace(/,/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) return { name: "", uf: null as string | null };
  const parts = cleaned.split(" ");
  const last = parts[parts.length - 1];
  if (parts.length >= 2 && last.length === 2 && STATES[last.toUpperCase()]) {
    return { name: parts.slice(0, -1).join(" "), uf: last.toUpperCase() };
  }
  return { name: cleaned, uf: null as string | null };
}

export function findMunicipality(name?: string | null, state?: string | null) {
  if (!name) return null;
  const matches = byName.get(fold(name));
  if (!matches?.length) return null;
  const uf = ufOf(state);
  if (uf) return matches.find((item) => item.uf === uf) || null;
  return matches.length === 1 ? matches[0] : null;
}

export function municipalityCoords(name?: string | null, state?: string | null) {
  const match = findMunicipality(name, state);
  return match ? { lat: match.lat, lng: match.lng } : null;
}

export function searchMunicipalities(query: string, limit = 12): City[] {
  const { name, uf } = parseCityQuery(query);
  if (!name) return [];
  const starts: City[] = [];
  const contains: City[] = [];
  for (const city of MUNICIPALITIES) {
    if (uf && city.uf !== uf) continue;
    const folded = fold(city.name);
    if (folded.startsWith(name)) starts.push(city);
    else if (folded.includes(name)) contains.push(city);
  }
  const rank = (a: City, b: City) => a.name.length - b.name.length || a.name.localeCompare(b.name, "pt-BR");
  return [...starts.sort(rank), ...contains.sort(rank)].slice(0, limit);
}

export function resolveMunicipality(query: string): City | null {
  const { name, uf } = parseCityQuery(query);
  if (!name) return null;
  const exact = (byName.get(name) || []).filter((city) => !uf || city.uf === uf);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null;
  const prefix = searchMunicipalities(uf ? `${name} ${uf}` : name, 8).filter((city) =>
    fold(city.name).startsWith(name),
  );
  return prefix.length === 1 ? prefix[0] : null;
}

function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const toRad = (n: number) => (n * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

export function nearestMunicipality(lat: number, lng: number): City {
  let best = MUNICIPALITIES[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const city of MUNICIPALITIES) {
    const dist = distanceKm(lat, lng, city.lat, city.lng);
    if (dist < bestDist) {
      best = city;
      bestDist = dist;
    }
  }
  return best;
}
