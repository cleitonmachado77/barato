import { fold } from "./models";
import { correctQuery } from "./queryUnderstand";
import type { PartId } from "./types";

// Termos que identificam cada componente na montagem. A busca de uma aba
// só roda quando o texto digitado é daquele componente.
const ACCEPT: Record<PartId, RegExp> = {
  cpu: /\b(processador(es)?|cpu|ryzen|r[3579]|intel|amd|core|i[3579]|i[3579]\s*\d{3,5}[a-z]{0,3}|xeon|athlon|pentium|celeron|threadripper|ultra|epyc|am[45]|lga\s*\d{3,4}|\d{4,5}(x3d|xt|gt|ge|x|g|f|k|kf|ks|t)?)\b/,
  motherboard: /\b(placas?\s*mae|motherboard|mobo|chipset|[abxhz]\d{3}m?|am[45]|lga\s*\d{3,4}|soquete|socket|asus|msi|gigabyte|asrock|biostar|tuf|rog|aorus|prime|b450m|b550m)\b/,
  ram: /\b(memorias?|ram|ddr[345]?|dimm|udimm|\d{1,3}\s*gb|\d\s*x\s*\d{1,2}\s*gb|\d{4}\s*mhz|kingston|fury|hyperx|corsair|vengeance|xpg|adata|crucial|gskill|g\s*skill|teamgroup|t\s*force|patriot|rise\s*mode)\b/,
  gpu: /\b(placas?\s*de\s*video|video|grafica|gpu|vga|rtx\s*\d*|gtx\s*\d*|gt\s*\d{3,4}|rx\s*\d*|geforce|radeon|nvidia|amd|arc|quadro|pcyes|galax|zotac|sapphire|powercolor|xfx|palit|inno3d|gainward|asrock|asus|msi|gigabyte)\b/,
  storage: /\b(ssd|nvme|m\s*2|hd|hdd|disco|armazenamento|sata|pcie|\d+(?:\s*\d+)?\s*(gb|tb)|kingston|samsung|wd|western|seagate|crucial|sandisk|xpg|adata|lexar|netac|toshiba|barracuda)\b/,
  psu: /\b(fontes?|psu|power\s*supply|\d{3,4}\s*w(atts?)?|80\s*plus|bronze|gold|silver|platinum|modular|atx|sfx|corsair|xpg|msi|cooler\s*master|seasonic|evga|thermaltake|gamemax|duex|redragon|pichau|knup|cougar|deepcool|montech|super\s*flower|gigabyte|asus|mancer)\b/,
  case: /\b(gabinetes?|case|tower|aquario|atx|matx|m\s*atx|itx|mini\s*itx|micro\s*atx|mid|full|rgb|redragon|montech|lian\s*li|nzxt|corsair|cooler\s*master|pichau|mancer|rise\s*mode|kalkan|aigo|deepcool|thermaltake|cougar|hyte|fractal|phanteks|xpg|msi|gamdias|aerocool)\b/,
  cooler: /\b(cooler|coolers|water\s*cooler|watercooler|air\s*cooler|aircooler|water|aio|dissipador|radiador|fan|ventoinha|am[45]|lga\s*\d{3,4}|\d{3}\s*mm|deepcool|thermalright|noctua|cooler\s*master|corsair|nzxt|arctic|scythe|be\s*quiet|rise\s*mode|gamdias|lian\s*li|msi|asus|xpg|id\s*cooling|montech|redragon)\b/,
};

// Nomes explícitos de cada componente. Se o texto citar outro componente,
// a busca é recusada mesmo que também traga um termo válido da aba.
const EXPLICIT: Record<PartId, RegExp> = {
  cpu: /\b(processador(es)?|cpu|ryzen|core\s*i[3579]|i[3579]|i[3579]\s*\d{3,5}[a-z]{0,3}|xeon|athlon|pentium|celeron|threadripper)\b/,
  motherboard: /\b(placas?\s*mae|motherboard|mobo|[abxhz]\d{3}m?)\b/,
  ram: /\b(memorias?|ram|ddr[345]|dimm)\b/,
  gpu: /\b(placas?\s*de\s*video|placa\s*grafica|gpu|vga|rtx\s*\d*|gtx\s*\d*|rx\s*\d{3,4}|geforce|radeon|nvidia)\b/,
  storage: /\b(ssd|nvme|hd|hdd|armazenamento|m\s*2)\b/,
  psu: /\b(fontes?|psu|power\s*supply)\b/,
  case: /\b(gabinetes?|aquario)\b/,
  cooler: /\b(cooler|coolers|water\s*cooler|watercooler|air\s*cooler|aircooler|dissipador)\b/,
};

// Combinações legítimas dentro da mesma aba.
const ALLOWED_MIX: Partial<Record<PartId, PartId[]>> = {
  cooler: ["cpu"],
  motherboard: ["ram"],
  gpu: ["ram"],
};

function normalize(value: string) {
  return fold(value)
    .replace(/cooler\s*master/g, "coolermaster")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function namesOtherPart(part: PartId, raw: string) {
  const text = normalize(raw);
  if (EXPLICIT[part].test(text)) return false;
  const allowed = ALLOWED_MIX[part] || [];
  return (Object.keys(EXPLICIT) as PartId[]).some(
    (other) => other !== part && !allowed.includes(other) && EXPLICIT[other].test(text),
  );
}

export function isBuildQueryValid(part: PartId, raw: string) {
  if (!raw.trim()) return false;
  const text = normalize(correctQuery(raw).query);
  const branded = text.replace(/coolermaster/g, "cooler master");
  if (!ACCEPT[part].test(branded)) return false;

  const allowed = ALLOWED_MIX[part] || [];
  for (const other of Object.keys(EXPLICIT) as PartId[]) {
    if (other === part || allowed.includes(other)) continue;
    if (EXPLICIT[other].test(text)) return false;
  }
  // "cooler processador" só vale na aba de cooler quando o cooler é citado.
  if (part === "cooler" && EXPLICIT.cpu.test(text) && !EXPLICIT.cooler.test(text)) return false;
  if ((part === "motherboard" || part === "gpu") && EXPLICIT.ram.test(text) && !EXPLICIT[part].test(text)) return false;
  return true;
}

export const BUILD_SEARCH_HINT: Record<PartId, string> = {
  cpu: "Digite o nome de um processador, como Ryzen 5 5600 ou Core i5.",
  motherboard: "Digite o nome de uma placa-mãe, como B550 ou placa-mãe AM4.",
  ram: "Digite o nome de uma memória RAM, como DDR4 16GB.",
  gpu: "Digite o nome de uma placa de vídeo, como RTX 4060 ou RX 7600.",
  storage: "Digite o nome de um armazenamento, como SSD NVMe 1TB.",
  psu: "Digite o nome de uma fonte, como fonte 650W.",
  case: "Digite o nome de um gabinete, como gabinete ATX.",
  cooler: "Digite o nome de um cooler, como water cooler 240.",
};
