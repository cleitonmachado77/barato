import { fold } from "./models";
import { correctQuery } from "./queryUnderstand";
import type { PartId } from "./types";

function normalize(value: string) {
  return fold(value)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Itens fora das peças padrão da montagem: vão direto para a busca livre,
// mesmo que o texto também cite um componente ("suporte placa de video").
const OUTSIDE =
  /\b(monitor(es)?|teclados?|mouses?|mousepad|mouse pad|headsets?|fones?|headphones?|earbuds?|microfones?|webcams?|cameras?|caixas? de som|caixinhas?|speakers?|notebooks?|laptops?|ultrabooks?|netbooks?|tablets?|celulares?|smartphones?|impressoras?|roteador(es)?|modems?|repetidor(es)?|switch|nobreaks?|estabilizador(es)?|filtro de linha|cabos?|adaptador(es)?|conversor(es)?|hubs?|suportes?|riser|extensor(es)?|pasta|thermal pad|thermalpad|ventoinhas?|fans?|pen ?drives?|cartao|micro ?sd|sd ?card|leitor|gravador|dvd|blu ?ray|placa de (rede|som|captura|audio|wifi|wi fi)|controle|joystick|gamepad|volante|cadeiras?|mesas?|kit|combo|pc gamer|computador(es)?|desktop|all in one|mini pc|carregador(es)?|bateria|pilha|projetor(es)?|tv|televisao|console|playstation|ps[345]|xbox|nintendo|full hd|fhd|qhd|uhd|hd ?mi|hdmi|displayport|dvi|ethernet|rj45|capa|capinha|pelicula|adesivo|mochila|bolsa|case (para )?(ssd|hd|hdd|nvme)|gaveta|dock|docking|externo|externa|portatil|sodimm|so dimm|raspberry|arduino|testador|multimetro|parafusos?|fita led|controladora|antena)\b/;

const DETECT: Array<[PartId, RegExp]> = [
  ["cooler", /\b(coolers?|water ?coolers?|air ?coolers?|dissipador(es)?|aio)\b/],
  ["gpu", /\b(placas? de video|placa grafica|gpu|vga|rtx\s*\d*|gtx\s*\d*|rx\s*\d{3,4}|geforce|radeon|nvidia|arc\s*[ab]\d{3})\b/],
  ["motherboard", /\b(placas? mae|motherboards?|mobo|[abxhz]\d{3}m?)\b/],
  ["storage", /\b(ssds?|nvme|hd|hdd|armazenamento|m 2|disco rigido)\b/],
  ["psu", /\b(fontes?|psu|power supply|80 ?plus)\b/],
  ["case", /\b(gabinetes?|aquario)\b/],
  ["ram", /\b(memorias?|ram|ddr[345]|dimm|udimm|\d ?x ?\d{1,2} ?gb)\b/],
  ["cpu", /\b(processador(es)?|cpus?|ryzen|core i[3579]|i[3579]|i[3579]\s*\d{3,5}[a-z]{0,3}|core ultra|xeon|athlon|pentium|celeron|threadripper)\b|^(intel|amd)$/],
];

export interface SearchTarget {
  part: PartId | null;
  query: string;
  changed: boolean;
}

function detect(text: string): PartId | null {
  const clean = text.replace(/cooler ?master/g, "coolermaster");
  for (const [part, pattern] of DETECT) {
    if (pattern.test(clean)) return part;
  }
  return null;
}

export function isOutsideBuild(raw: string) {
  return OUTSIDE.test(normalize(raw));
}

// Decide se a busca usa o catálogo de uma peça conhecida ou a busca livre.
export function searchTarget(raw: string): SearchTarget {
  const original = raw.trim().replace(/\s+/g, " ");
  const text = normalize(original);
  if (!text) return { part: null, query: "", changed: false };
  if (OUTSIDE.test(text)) return { part: null, query: original, changed: false };

  const direct = detect(text);
  const corrected = correctQuery(original);
  const fixed = detect(normalize(corrected.query));
  if (direct) return { part: direct, query: corrected.query || original, changed: corrected.changed };
  if (fixed && corrected.changed) return { part: fixed, query: corrected.query, changed: true };
  return { part: null, query: original, changed: false };
}

const FREE_STOP = new Set([
  "de", "da", "do", "das", "dos", "para", "pra", "com", "sem", "e", "ou", "o", "a", "os", "as",
  "um", "uma", "em", "no", "na", "the", "usado", "usada", "usados", "usadas", "novo", "nova",
  "barato", "barata", "peca", "pecas",
]);

const FREE_ALIASES: Record<string, string[]> = {
  headset: ["headset", "fone", "headphone"],
  fone: ["fone", "headset", "headphone", "earphone", "earbud"],
  headphone: ["headphone", "headset", "fone"],
  notebook: ["notebook", "laptop", "ultrabook"],
  laptop: ["laptop", "notebook", "ultrabook"],
  ventoinha: ["ventoinha", "fan", "cooler"],
  fan: ["fan", "ventoinha", "cooler"],
  webcam: ["webcam", "web cam", "camera"],
  pendrive: ["pendrive", "pen drive", "flash drive"],
  nobreak: ["nobreak", "no break", "ups"],
  mousepad: ["mousepad", "mouse pad"],
  roteador: ["roteador", "router"],
  wifi: ["wifi", "wi fi", "wireless"],
  semfio: ["sem fio", "wireless", "bluetooth"],
  gamer: ["gamer", "gaming"],
  gaming: ["gaming", "gamer"],
  pc: ["pc", "computador", "desktop", "notebook", "gamer"],
  computador: ["computador", "pc", "desktop", "notebook"],
  teclado: ["teclado", "keyboard"],
  mouse: ["mouse"],
  monitor: ["monitor", "display"],
  controle: ["controle", "joystick", "gamepad", "controller"],
  joystick: ["joystick", "controle", "gamepad"],
  gamepad: ["gamepad", "controle", "joystick"],
  tv: ["tv", "televisao", "televisor"],
  televisao: ["televisao", "tv", "televisor"],
  celular: ["celular", "smartphone"],
  smartphone: ["smartphone", "celular"],
  cabo: ["cabo", "cable"],
  adaptador: ["adaptador", "adapter", "conversor"],
  suporte: ["suporte", "base", "apoio"],
  microfone: ["microfone", "mic", "microphone"],
  impressora: ["impressora", "printer", "multifuncional"],
};

function stem(token: string) {
  if (/\d/.test(token) || token.length <= 3) return token;
  if (token.endsWith("ores")) return token.slice(0, -2);
  if (token.endsWith("s") && !token.endsWith("ss")) return token.slice(0, -1);
  return token;
}

export function freeTokens(query: string) {
  const text = normalize(query)
    .replace(/\bpen drive\b/g, "pendrive")
    .replace(/\bwi fi\b/g, "wifi")
    .replace(/\bno break\b/g, "nobreak")
    .replace(/\bmouse pad\b/g, "mousepad")
    .replace(/\bsem fio\b/g, "semfio");
  return text
    .split(" ")
    .filter((token) => token && !FREE_STOP.has(token))
    .map(stem);
}

function hasFreeToken(text: string, token: string) {
  const spaced = ` ${text} `;
  const compact = text.replace(/ /g, "");
  const options = FREE_ALIASES[token] || [token];
  return options.some((option) => {
    if (option.length <= 2) return spaced.includes(` ${option} `);
    if (spaced.includes(` ${option}`)) return true;
    return option.length >= 4 && compact.includes(option.replace(/ /g, ""));
  });
}

export function freeMatchScore(query: string, title: string) {
  const tokens = freeTokens(query);
  if (!tokens.length) return 1;
  const text = normalize(title);
  return tokens.filter((token) => hasFreeToken(text, token)).length / tokens.length;
}

export function matchesFreeQuery(query: string, title: string) {
  return freeMatchScore(query, title) === 1;
}

// Mantém só o que bate com a busca inteira; se sobrar pouco numa busca
// longa, aceita títulos que tenham o termo principal e quase todo o resto.
export function filterFree<T extends { title: string }>(query: string, items: T[], minimum = 6) {
  const exact = items.filter((item) => matchesFreeQuery(query, item.title));
  const tokens = freeTokens(query);
  if (exact.length >= minimum || tokens.length < 3) return exact;
  const required = tokens.filter((token, index) => index === 0 || /\d/.test(token));
  return items.filter((item) => {
    const text = normalize(item.title);
    return required.every((token) => hasFreeToken(text, token)) && freeMatchScore(query, item.title) >= (tokens.length - 1) / tokens.length;
  });
}

const UNIT = /^\d+(gb|tb|mb|hz|khz|mhz|ghz|w|v|a|mah|mm|cm|m|pol|dpi|rpm|fps|p|k|g|x|ms|mp|lm|db|bits?|un|pcs|in)$/;

export function modelCodes(title: string) {
  const text = normalize(title);
  return new Set(
    text
      .split(" ")
      .filter((token) => token.length >= 3 && /[a-z]/.test(token) && /\d/.test(token) && !UNIT.test(token))
      .filter((token) => !/^(usb\d|ddr\d|hdmi\d|wifi\d|bt\d|pcie\d|gen\d|v\d|i[3579]|\d+em\d+|\d+in\d+|mp\d)$/.test(token)),
  );
}

export function sameFreeProduct(a: string, b: string) {
  const codesA = modelCodes(a);
  const codesB = modelCodes(b);
  if (codesA.size && codesB.size) {
    const shared = [...codesA].filter((code) => codesB.has(code));
    if (!shared.length) return false;
    // Capacidade diferente é outro produto.
    const caps = (value: string) => new Set([...normalize(value).matchAll(/\b(\d+)\s*(gb|tb|hz|w)\b/g)].map((m) => m[1] + m[2]));
    const capA = caps(a);
    const capB = caps(b);
    if (capA.size && capB.size && ![...capA].some((cap) => capB.has(cap))) return false;
    return true;
  }
  const wordsA = new Set(freeTokens(a).filter((word) => word.length > 2));
  const wordsB = new Set(freeTokens(b).filter((word) => word.length > 2));
  if (wordsA.size < 3 || wordsB.size < 3) return false;
  const shared = [...wordsA].filter((word) => wordsB.has(word)).length;
  return shared / new Set([...wordsA, ...wordsB]).size >= 0.7;
}
