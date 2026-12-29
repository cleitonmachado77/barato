import type { PartId } from "./types";

export interface PartDef {
  id: PartId;
  step: number;
  name: string;
  short: string;
  required: boolean;
  query: string;
  hints: string[];
  match: RegExp;
  reject: RegExp;
}

export const PARTS: PartDef[] = [
  {
    id: "cpu",
    step: 1,
    name: "Processador",
    short: "Processador",
    required: true,
    query: "processador ryzen",
    hints: ["Ryzen 5 5600", "i5 12400", "Ryzen 7 5700X", "processador intel"],
    match: /(processador|ryzen|core\s*i[3579]|intel\s*i[3579]|athlon|xeon)/i,
    reject: /(notebook|ultrabook|laptop|note\b|placa.?m[aã]e|kit\b|pc\b|computador|setup\s*gamer|desktop\s*(gamer|completo|montado)|cooler|fonte|\+\s*(rx|gtx|rtx)|gabinete)/i,
  },
  {
    id: "motherboard",
    step: 2,
    name: "Placa-mãe",
    short: "Placa-mãe",
    required: true,
    query: "placa mae",
    hints: ["B550", "A520", "B450", "H610", "B760"],
    match: /(placa.?m[aã]e|motherboard|b450|b550|a520|x570|b760|h610|b660|a620|b650|x670)/i,
    reject: /(notebook|ultrabook|laptop|note\b|placa\s*de\s*v[ií]deo|pc\s*gamer|computador|setup\s*gamer|desktop|suporte|bracket)/i,
  },
  {
    id: "ram",
    step: 3,
    name: "Memória RAM",
    short: "Memória",
    required: true,
    query: "memoria ram ddr4",
    hints: ["DDR4 16GB", "DDR4 8GB", "DDR5 16GB", "2x8GB"],
    match: /(mem[oó]ria|ddr[345]|dimm|ram\b)/i,
    reject: /(notebook|ultrabook|laptop|note\b|placa.?m[aã]e|ssd|hd\b|pc\s*gamer)/i,
  },
  {
    id: "gpu",
    step: 4,
    name: "Placa de vídeo",
    short: "Vídeo",
    required: false,
    query: "placa de video",
    hints: ["RTX 3060", "RX 6600", "GTX 1660", "RTX 4060"],
    match: /(placa\s*de\s*v[ií]deo|rtx|gtx|rx\s*\d|radeon|geforce|arc\s*[ab]\d)/i,
    reject: /(notebook|ultrabook|laptop|note\b|pc\s*gamer|computador|setup\s*gamer|desktop|placa.?m[aã]e|suporte|bracket|\briser\b|cabo\s*(extensor|riser)|backplate)/i,
  },
  {
    id: "storage",
    step: 5,
    name: "Armazenamento",
    short: "Disco",
    required: true,
    query: "ssd nvme",
    hints: ["SSD 480GB", "NVMe 1TB", "SSD 240GB", "HD 1TB"],
    match: /(ssd|nvme|hd\b|hdd|m\.2)/i,
    reject: /(notebook|ultrabook|laptop|note\b|pc\s*gamer|playstation|xbox|case\s*externo)/i,
  },
  {
    id: "psu",
    step: 6,
    name: "Fonte",
    short: "Fonte",
    required: true,
    query: "fonte atx",
    hints: ["fonte 550W", "fonte 650W", "80 plus", "fonte 500W"],
    match: /(fonte|psu|power\s*supply)/i,
    reject: /(notebook|ultrabook|laptop|carregador\s*celular|fonte\s*notebook|pc\s*gamer)/i,
  },
  {
    id: "case",
    step: 7,
    name: "Gabinete",
    short: "Gabinete",
    required: true,
    query: "gabinete gamer",
    hints: ["gabinete atx", "gabinete mATX", "gabinete aquario"],
    match: /(gabinete|case\s*(gamer|atx|matx)|tower)/i,
    reject: /(pc\s*gamer\s*completo|computador\s*completo|notebook|ultrabook|laptop)/i,
  },
  {
    id: "cooler",
    step: 8,
    name: "Cooler",
    short: "Cooler",
    required: false,
    query: "cooler processador",
    hints: ["air cooler", "water cooler 240", "cooler AMD", "cooler Intel"],
    match: /(cooler|watercooler|water\s*cooler|aircooler|dissipador)/i,
    reject: /(notebook|ultrabook|laptop|cooler\s*para\s*note|pc\s*gamer\s*completo)/i,
  },
];

export const PART_MAP = Object.fromEntries(PARTS.map((p) => [p.id, p])) as Record<
  PartId,
  PartDef
>;

export function isRelevant(part: PartId, title: string) {
  const def = PART_MAP[part];
  if (def.reject.test(title)) return false;
  return def.match.test(title);
}

export function guessPartFromQuery(query: string): PartId {
  const ranked = [...PARTS].sort((a, b) => b.query.length - a.query.length);
  for (const part of ranked) {
    if (part.reject.test(query)) continue;
    if (part.match.test(query)) return part.id;
  }
  return "cpu";
}
