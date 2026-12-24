import type { City, Place } from "./types";

export const CITIES: City[] = [
  { name: "São Paulo", uf: "SP", state: "São Paulo", lat: -23.5505, lng: -46.6333, facebook: "Sao Paulo, Brazil", olxPath: "estado-sp" },
  { name: "Guarulhos", uf: "SP", state: "São Paulo", lat: -23.4538, lng: -46.5333, facebook: "Guarulhos, Brazil", olxPath: "estado-sp" },
  { name: "Osasco", uf: "SP", state: "São Paulo", lat: -23.5325, lng: -46.7917, facebook: "Osasco, Brazil", olxPath: "estado-sp" },
  { name: "Barueri", uf: "SP", state: "São Paulo", lat: -23.5112, lng: -46.8766, facebook: "Barueri, Brazil", olxPath: "estado-sp" },
  { name: "São Bernardo do Campo", uf: "SP", state: "São Paulo", lat: -23.6914, lng: -46.5646, facebook: "Sao Bernardo do Campo, Brazil", olxPath: "estado-sp" },
  { name: "Santo André", uf: "SP", state: "São Paulo", lat: -23.6639, lng: -46.5383, facebook: "Santo Andre, Brazil", olxPath: "estado-sp" },
  { name: "Campinas", uf: "SP", state: "São Paulo", lat: -22.9056, lng: -47.0608, facebook: "Campinas, Brazil", olxPath: "estado-sp" },
  { name: "Santos", uf: "SP", state: "São Paulo", lat: -23.9608, lng: -46.3336, facebook: "Santos, Brazil", olxPath: "estado-sp" },
  { name: "São José dos Campos", uf: "SP", state: "São Paulo", lat: -23.1896, lng: -45.8841, facebook: "Sao Jose dos Campos, Brazil", olxPath: "estado-sp" },
  { name: "Ribeirão Preto", uf: "SP", state: "São Paulo", lat: -21.1775, lng: -47.8103, facebook: "Ribeirao Preto, Brazil", olxPath: "estado-sp" },
  { name: "Sorocaba", uf: "SP", state: "São Paulo", lat: -23.5015, lng: -47.4526, facebook: "Sorocaba, Brazil", olxPath: "estado-sp" },
  { name: "Rio de Janeiro", uf: "RJ", state: "Rio de Janeiro", lat: -22.9068, lng: -43.1729, facebook: "Rio de Janeiro, Brazil", olxPath: "estado-rj" },
  { name: "Niterói", uf: "RJ", state: "Rio de Janeiro", lat: -22.8832, lng: -43.1034, facebook: "Niteroi, Brazil", olxPath: "estado-rj" },
  { name: "Belo Horizonte", uf: "MG", state: "Minas Gerais", lat: -19.9167, lng: -43.9345, facebook: "Belo Horizonte, Brazil", olxPath: "estado-mg" },
  { name: "Uberlândia", uf: "MG", state: "Minas Gerais", lat: -18.9186, lng: -48.2772, facebook: "Uberlandia, Brazil", olxPath: "estado-mg" },
  { name: "Juiz de Fora", uf: "MG", state: "Minas Gerais", lat: -21.7642, lng: -43.3503, facebook: "Juiz de Fora, Brazil", olxPath: "estado-mg" },
  { name: "Curitiba", uf: "PR", state: "Paraná", lat: -25.4284, lng: -49.2733, facebook: "Curitiba, Brazil", olxPath: "estado-pr" },
  { name: "Londrina", uf: "PR", state: "Paraná", lat: -23.3045, lng: -51.1696, facebook: "Londrina, Brazil", olxPath: "estado-pr" },
  { name: "Maringá", uf: "PR", state: "Paraná", lat: -23.4205, lng: -51.9333, facebook: "Maringa, Brazil", olxPath: "estado-pr" },
  { name: "Porto Alegre", uf: "RS", state: "Rio Grande do Sul", lat: -30.0346, lng: -51.2177, facebook: "Porto Alegre, Brazil", olxPath: "estado-rs" },
  { name: "Caxias do Sul", uf: "RS", state: "Rio Grande do Sul", lat: -29.1678, lng: -51.1794, facebook: "Caxias do Sul, Brazil", olxPath: "estado-rs" },
  { name: "Florianópolis", uf: "SC", state: "Santa Catarina", lat: -27.5954, lng: -48.548, facebook: "Florianopolis, Brazil", olxPath: "estado-sc" },
  { name: "Joinville", uf: "SC", state: "Santa Catarina", lat: -26.3045, lng: -48.8487, facebook: "Joinville, Brazil", olxPath: "estado-sc" },
  { name: "Brasília", uf: "DF", state: "Distrito Federal", lat: -15.7939, lng: -47.8828, facebook: "Brasilia, Brazil", olxPath: "distrito-federal-e-regiao" },
  { name: "Goiânia", uf: "GO", state: "Goiás", lat: -16.6869, lng: -49.2648, facebook: "Goiania, Brazil", olxPath: "estado-go" },
  { name: "Salvador", uf: "BA", state: "Bahia", lat: -12.9777, lng: -38.5016, facebook: "Salvador, Brazil", olxPath: "estado-ba" },
  { name: "Fortaleza", uf: "CE", state: "Ceará", lat: -3.7172, lng: -38.5433, facebook: "Fortaleza, Brazil", olxPath: "estado-ce" },
  { name: "Recife", uf: "PE", state: "Pernambuco", lat: -8.0476, lng: -34.877, facebook: "Recife, Brazil", olxPath: "estado-pe" },
  { name: "Natal", uf: "RN", state: "Rio Grande do Norte", lat: -5.7945, lng: -35.211, facebook: "Natal, Brazil", olxPath: "estado-rn" },
  { name: "João Pessoa", uf: "PB", state: "Paraíba", lat: -7.1195, lng: -34.845, facebook: "Joao Pessoa, Brazil", olxPath: "estado-pb" },
  { name: "Maceió", uf: "AL", state: "Alagoas", lat: -9.6498, lng: -35.7089, facebook: "Maceio, Brazil", olxPath: "estado-al" },
  { name: "Aracaju", uf: "SE", state: "Sergipe", lat: -10.9472, lng: -37.0731, facebook: "Aracaju, Brazil", olxPath: "estado-se" },
  { name: "Teresina", uf: "PI", state: "Piauí", lat: -5.0892, lng: -42.8019, facebook: "Teresina, Brazil", olxPath: "estado-pi" },
  { name: "São Luís", uf: "MA", state: "Maranhão", lat: -2.5307, lng: -44.3068, facebook: "Sao Luis, Brazil", olxPath: "estado-ma" },
  { name: "Belém", uf: "PA", state: "Pará", lat: -1.4558, lng: -48.4902, facebook: "Belem, Brazil", olxPath: "estado-pa" },
  { name: "Manaus", uf: "AM", state: "Amazonas", lat: -3.119, lng: -60.0217, facebook: "Manaus, Brazil", olxPath: "estado-am" },
  { name: "Porto Velho", uf: "RO", state: "Rondônia", lat: -8.7612, lng: -63.9004, facebook: "Porto Velho, Brazil", olxPath: "estado-ro" },
  { name: "Rio Branco", uf: "AC", state: "Acre", lat: -9.9754, lng: -67.8249, facebook: "Rio Branco, Brazil", olxPath: "estado-ac" },
  { name: "Boa Vista", uf: "RR", state: "Roraima", lat: 2.8235, lng: -60.6758, facebook: "Boa Vista, Brazil", olxPath: "estado-rr" },
  { name: "Macapá", uf: "AP", state: "Amapá", lat: 0.0356, lng: -51.0705, facebook: "Macapa, Brazil", olxPath: "estado-ap" },
  { name: "Palmas", uf: "TO", state: "Tocantins", lat: -10.2491, lng: -48.3243, facebook: "Palmas, Brazil", olxPath: "estado-to" },
  { name: "Cuiabá", uf: "MT", state: "Mato Grosso", lat: -15.601, lng: -56.0974, facebook: "Cuiaba, Brazil", olxPath: "estado-mt" },
  { name: "Campo Grande", uf: "MS", state: "Mato Grosso do Sul", lat: -20.4697, lng: -54.6201, facebook: "Campo Grande, Brazil", olxPath: "estado-ms" },
  { name: "Vitória", uf: "ES", state: "Espírito Santo", lat: -20.3155, lng: -40.3128, facebook: "Vitoria, Brazil", olxPath: "estado-es" },
  { name: "Vila Velha", uf: "ES", state: "Espírito Santo", lat: -20.3297, lng: -40.2925, facebook: "Vila Velha, Brazil", olxPath: "estado-es" },
];

export const UF_STATE: Record<string, string> = Object.fromEntries(
  CITIES.map((c) => [c.uf, c.state]),
);

export function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const toRad = (n: number) => (n * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

export function nearestCity(lat: number, lng: number): City {
  return CITIES.reduce((best, city) =>
    haversineKm(lat, lng, city.lat, city.lng) < haversineKm(lat, lng, best.lat, best.lng)
      ? city
      : best,
  );
}

export function findCity(name: string, uf?: string): City | undefined {
  const n = fold(name);
  return CITIES.find((c) => fold(c.name) === n && (!uf || c.uf === uf.toUpperCase()));
}

export function matchCities(query: string): City[] {
  const q = fold(query);
  if (!q) return CITIES;
  const starts = CITIES.filter((city) => fold(city.name).startsWith(q));
  const contains = CITIES.filter(
    (city) => !fold(city.name).startsWith(q) && (fold(city.name).includes(q) || fold(city.uf) === q),
  );
  return [...starts, ...contains];
}

export function resolveCity(query: string): City | null {
  const q = fold(query);
  if (!q) return null;
  const exact = CITIES.find((city) => fold(city.name) === q);
  if (exact) return exact;
  const prefix = CITIES.filter((city) => fold(city.name).startsWith(q));
  return prefix.length === 1 ? prefix[0] : null;
}

export function cityCoords(name?: string | null, uf?: string | null) {
  if (!name) return null;
  const n = fold(name);
  const match =
    CITIES.find((c) => fold(c.name) === n && (!uf || c.uf === uf.toUpperCase() || fold(c.state) === fold(uf))) ||
    CITIES.find((c) => fold(c.name) === n);
  return match ? { lat: match.lat, lng: match.lng } : null;
}

export function toPlace(city: City): Place {
  return {
    city: city.name,
    uf: city.uf,
    state: city.state,
    lat: city.lat,
    lng: city.lng,
    facebook: city.facebook,
    olxPath: city.olxPath,
    label: `${city.name}, ${city.uf}`,
  };
}

export function placeFromInput(input: {
  city?: string;
  uf?: string;
  state?: string;
  lat?: number;
  lng?: number;
}): Place {
  if (input.city) {
    const known = findCity(input.city, input.uf);
    if (known) return toPlace(known);
  }
  if (typeof input.lat === "number" && typeof input.lng === "number") {
    const near = nearestCity(input.lat, input.lng);
    const dist = haversineKm(input.lat, input.lng, near.lat, near.lng);
    if (dist <= 80 && (!input.city || fold(input.city) === fold(near.name))) {
      return {
        ...toPlace(near),
        lat: input.lat,
        lng: input.lng,
        facebook: input.city ? `${input.city}, Brazil` : near.facebook,
        label: input.city ? `${input.city}, ${input.uf || near.uf}` : `${near.name}, ${near.uf}`,
        city: input.city || near.name,
        uf: input.uf || near.uf,
        state: input.state || near.state,
      };
    }
    return {
      city: input.city || near.name,
      uf: input.uf || near.uf,
      state: input.state || near.state,
      lat: input.lat,
      lng: input.lng,
      facebook: `${input.city || near.name}, Brazil`,
      olxPath: near.olxPath,
      label: `${input.city || near.name}, ${input.uf || near.uf}`,
    };
  }
  return toPlace(CITIES[0]);
}
