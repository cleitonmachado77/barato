import { fold, UF_STATE } from "./cities";
import rows from "./municipios.json";

const STATE_UF = Object.fromEntries(
  Object.entries(UF_STATE).map(([uf, state]) => [fold(state), uf]),
);

const byName = new Map<string, Array<{ uf: string; lat: number; lng: number }>>();

for (const row of rows as Array<[string, string, number, number]>) {
  const key = fold(row[0]);
  const list = byName.get(key) || [];
  list.push({ uf: row[1], lat: row[2], lng: row[3] });
  byName.set(key, list);
}

function ufOf(state?: string | null) {
  if (!state) return null;
  const raw = state.trim();
  if (raw.length === 2) return raw.toUpperCase();
  return STATE_UF[fold(raw)] || null;
}

export function municipalityCoords(name?: string | null, state?: string | null) {
  if (!name) return null;
  const matches = byName.get(fold(name));
  if (!matches?.length) return null;
  const uf = ufOf(state);
  const match = (uf && matches.find((item) => item.uf === uf)) || (matches.length === 1 ? matches[0] : null);
  return match ? { lat: match.lat, lng: match.lng } : null;
}
