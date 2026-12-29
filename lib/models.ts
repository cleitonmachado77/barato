import { isRelevant } from "./parts";
import type { PartId } from "./types";

export function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export interface ProductKey {
  key: string;
  label: string;
  query: string;
}

const COMBO =
  /(^pc\b|\bpc\s|pc\s*gamer|computador|kit\s|notebook|placa.?m[aã]e\s*\+|(\+|mais)\s*(processador|placa|memoria|ssd|fonte)|combo)/i;

function ryzenSeries(model: string) {
  const digits = model.replace(/\D/g, "").slice(0, 4);
  if (digits.startsWith("99") || digits[1] === "9") return "9";
  if (digits[1] === "8" || digits[1] === "7") return "7";
  if (digits[1] === "6" || digits[1] === "5") return "5";
  return "3";
}

function cpuKey(title: string): ProductKey | null {
  const t = fold(title);
  const ryzen = t.match(/ryzen\s*([3-9])?\s*(\d{4}\s*(?:x3d|xt|gt|ge|x|g|f|t)?)/);
  if (ryzen) {
    const model = ryzen[2].replace(/\s+/g, "");
    const series = ryzen[1] || ryzenSeries(model);
    const label = `Ryzen ${series} ${model.toUpperCase()}`;
    return { key: `cpu:ryzen-${series}-${model}`, label, query: label };
  }
  const ultra = t.match(/core\s*ultra\s*([579])\s*(\d{3}[a-z]{0,2})/);
  if (ultra) {
    const label = `Core Ultra ${ultra[1]} ${ultra[2].toUpperCase()}`;
    return { key: `cpu:ultra-${ultra[1]}-${ultra[2]}`, label, query: label };
  }
  const intel = t.match(/(?:core\s*)?i([3579])[-\s]*(\d{4,5}[a-z]{0,3})/);
  if (intel) {
    const label = `Core i${intel[1]} ${intel[2].toUpperCase()}`;
    return { key: `cpu:i${intel[1]}-${intel[2]}`, label, query: label };
  }
  return null;
}

function gpuModel(raw: string) {
  // "RTX5060" e "RTX 5060" são o mesmo produto: normaliza o espaçamento.
  return raw
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(rtx|gtx|rx)\s*(\d)/, "$1 $2");
}

function gpuKey(title: string): ProductKey | null {
  const t = fold(title);
  const nvidia = t.match(/\b((?:rtx|gtx)\s*\d{3,4}\s*(?:ti)?\s*(?:super)?)/);
  if (nvidia) {
    const model = gpuModel(nvidia[1]);
    const label = model.toUpperCase().replace(/\s+/g, " ");
    return { key: `gpu:${model.replace(/\s+/g, "-")}`, label, query: label };
  }
  const amd = t.match(/\b(rx\s*\d{3,4}\s*(?:xtx|xt|gre)?)/);
  if (amd) {
    const model = gpuModel(amd[1]);
    const label = model.toUpperCase();
    return { key: `gpu:${model.replace(/\s+/g, "-")}`, label, query: label };
  }
  const arc = t.match(/\barc\s*([ab]\d{3})/);
  if (arc) {
    const label = `Arc ${arc[1].toUpperCase()}`;
    return { key: `gpu:arc-${arc[1]}`, label, query: label };
  }
  return null;
}

function motherboardKey(title: string): ProductKey | null {
  const t = fold(title);
  const chip = t.match(/\b((?:a320|b350|x370|b450|x470|a520|b550|x570|a620|b650|x670|b840|b850|x870|h310|b360|h370|z370|z390|h410|b460|h470|z490|h510|b560|h570|z590|h610|b660|h670|z690|b760|h770|z790|b860|z890)m?)\b/);
  if (!chip) return null;
  const label = chip[1].toUpperCase();
  return { key: `motherboard:${chip[1]}`, label: `Placa-mãe ${label}`, query: label };
}

function ramCapacity(t: string) {
  const kit = t.match(/(\d)\s*x\s*(\d{1,2})\s*gb/);
  if (kit) return Number(kit[1]) * Number(kit[2]);
  const single = t.match(/(\d{1,3})\s*gb/);
  return single ? Number(single[1]) : null;
}

function ramKey(title: string): ProductKey | null {
  const t = fold(title);
  const type = t.match(/\bddr([345])\b/);
  const gb = ramCapacity(t);
  if (!type || !gb) return null;
  const label = `DDR${type[1]} ${gb}GB`;
  return { key: `ram:ddr${type[1]}-${gb}`, label, query: `memoria ${label}` };
}

function storageKey(title: string): ProductKey | null {
  const t = fold(title);
  const cap = t.match(/(\d+(?:[.,]\d+)?)\s*(tb|gb)/);
  if (!cap) return null;
  // 1024GB/1000GB e 1TB são o mesmo produto.
  const gbValue = cap[2] === "gb" ? Number(cap[1].replace(",", ".")) : null;
  const size =
    gbValue === 1024 || gbValue === 1000
      ? "1TB"
      : gbValue === 2048 || gbValue === 2000
        ? "2TB"
        : `${cap[1].replace(",", ".")}${cap[2]}`.toUpperCase();
  if (/nvme|m\.2/.test(t)) {
    const label = `SSD NVMe ${size}`;
    return { key: `storage:nvme-${size.toLowerCase()}`, label, query: label };
  }
  if (/\bssd\b/.test(t)) {
    const label = `SSD ${size}`;
    return { key: `storage:ssd-${size.toLowerCase()}`, label, query: label };
  }
  if (/\b(hd|hdd)\b/.test(t)) {
    const label = `HD ${size}`;
    return { key: `storage:hd-${size.toLowerCase()}`, label, query: label };
  }
  return null;
}

function psuKey(title: string): ProductKey | null {
  const t = fold(title);
  const watts = t.match(/(\d{3,4})\s*w/);
  if (!watts) return null;
  const plus = /80\s*plus|80plus/.test(t) ? " 80 Plus" : "";
  const label = `Fonte ${watts[1]}W${plus}`;
  return { key: `psu:${watts[1]}${plus ? "-80plus" : ""}`, label, query: label };
}

function caseKey(title: string): ProductKey | null {
  const t = fold(title);
  if (/aquario/.test(t)) {
    return { key: "case:aquario", label: "Gabinete aquário", query: "gabinete aquario" };
  }
  if (/mini[-\s]?itx|\bitx\b/.test(t)) return { key: "case:itx", label: "Gabinete ITX", query: "gabinete itx" };
  if (/micro[-\s]?atx|m-?atx|matx/.test(t)) return { key: "case:matx", label: "Gabinete mATX", query: "gabinete matx" };
  if (/\batx\b/.test(t)) return { key: "case:atx", label: "Gabinete ATX", query: "gabinete atx" };
  if (/gabinete|gamer/.test(t)) return { key: "case:gamer", label: "Gabinete gamer", query: "gabinete gamer" };
  return null;
}

function coolerKey(title: string): ProductKey | null {
  const t = fold(title);
  const water = t.match(/water\s*cooler\s*(\d{3})|(\d{3})\s*mm/);
  if (/water/.test(t) && water) {
    const size = water[1] || water[2];
    const label = `Water cooler ${size}`;
    return { key: `cooler:water-${size}`, label, query: label };
  }
  if (/am5/.test(t)) return { key: "cooler:am5", label: "Air cooler AM5", query: "air cooler AM5" };
  if (/am4/.test(t)) return { key: "cooler:am4", label: "Air cooler AM4", query: "air cooler AM4" };
  if (/lga\s*1700|1700/.test(t)) return { key: "cooler:lga1700", label: "Cooler LGA1700", query: "cooler LGA1700" };
  if (/air\s*cooler|cooler/.test(t)) return { key: "cooler:air", label: "Air cooler", query: "air cooler" };
  return null;
}

export function extractProduct(part: PartId, title: string): ProductKey | null {
  if (COMBO.test(title) && part !== "case") return null;
  if (part === "cpu") return cpuKey(title);
  if (part === "gpu") return gpuKey(title);
  if (part === "motherboard") return motherboardKey(title);
  if (part === "ram") return ramKey(title);
  if (part === "storage") return storageKey(title);
  if (part === "psu") return psuKey(title);
  if (part === "case") return caseKey(title);
  if (part === "cooler") return coolerKey(title);
  return null;
}

function looksLikePart(part: PartId, title: string) {
  const t = fold(title);
  if (part === "cpu") return /(processador|ryzen|core\s*i[3579]|core\s*ultra|athlon|xeon)/.test(t);
  if (part === "motherboard") return /(placa.?mae|motherboard)/.test(t);
  if (part === "ram") return /(memoria|ddr[345]|dimm)/.test(t);
  if (part === "gpu") return /(placa\s*de\s*video|rtx|gtx|rx\s*\d|radeon|geforce|arc\s*[ab]\d)/.test(t);
  if (part === "storage") return /(ssd|nvme|hd\b|hdd|m\.2)/.test(t);
  if (part === "psu") return /(fonte|psu|power\s*supply)/.test(t);
  if (part === "case") return /(gabinete|tower)/.test(t);
  if (part === "cooler") return /(cooler|watercooler|dissipador)/.test(t);
  return true;
}

export function sameProduct(part: PartId, title: string, key: string) {
  if (COMBO.test(title)) return false;
  if (/(open\s*box|usad[oa]s?|seminov[oa]s?|recondicionad[oa]s?)/i.test(title)) return false;
  if (!looksLikePart(part, title)) return false;
  if (!isRelevant(part, title)) return false;
  return extractProduct(part, title)?.key === key;
}

// Para descoberta em catálogo: resolve o título para o produto canônico
// ou devolve null (usado, combo, acessório ou fora da categoria).
export function catalogProduct(part: PartId, title: string): ProductKey | null {
  if (COMBO.test(title) && part !== "case") return null;
  if (/(open\s*box|usad[oa]s?|seminov[oa]s?|recondicionad[oa]s?)/i.test(title)) return null;
  if (!looksLikePart(part, title)) return null;
  if (!isRelevant(part, title)) return null;
  return extractProduct(part, title);
}
