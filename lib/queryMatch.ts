import { fold } from "./fold";

const STOP = new Set([
  "de",
  "da",
  "do",
  "das",
  "dos",
  "para",
  "com",
  "sem",
  "e",
  "ou",
  "o",
  "a",
  "os",
  "as",
  "um",
  "uma",
  "the",
  "usado",
  "usada",
  "usados",
  "usadas",
  "processador",
  "processadores",
  "cpu",
  "placa",
  "mae",
  "motherboard",
  "memoria",
  "memorias",
  "ram",
  "video",
  "grafica",
  "fonte",
  "gabinete",
  "cooler",
  "peca",
  "pecas",
  "pc",
  "gamer",
  "core",
]);

function normalize(value: string) {
  return fold(value)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function queryTokens(query: string) {
  return normalize(query)
    .split(/\s+/)
    .filter((token) => token && !STOP.has(token));
}

function hasToken(title: string, token: string) {
  const spaced = ` ${normalize(title)} `;
  const compact = spaced.replace(/\s+/g, "");

  if (token === "intel") {
    return /\b(intel|xeon|pentium|celeron|core ultra)\b/.test(spaced) || /\bi[3579](?:\s|-)?\d{3,5}/.test(spaced);
  }
  if (token === "amd") {
    return /\b(amd|ryzen|athlon|threadripper|radeon|rx)\b/.test(spaced) || /\brx\d{3,4}/.test(spaced);
  }
  if (token === "nvidia" || token === "geforce") {
    return /\b(nvidia|geforce|rtx|gtx)\b/.test(spaced) || /\b(rtx|gtx)\d{3,4}/.test(spaced);
  }
  if (token === "radeon") {
    return /\b(radeon|rx)\b/.test(spaced) || /\brx\d{3,4}/.test(spaced);
  }
  if (token.length <= 2) {
    return spaced.includes(` ${token} `);
  }
  if (spaced.includes(` ${token} `) || spaced.includes(token)) return true;
  return compact.includes(token);
}

export function matchesQuery(query: string, title: string) {
  const tokens = queryTokens(query);
  if (!tokens.length) return true;
  return tokens.every((token) => hasToken(title, token));
}
