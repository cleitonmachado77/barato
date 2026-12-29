import { modelCodes } from "./freeSearch";
import { extractProduct, fold, type ProductKey } from "./models";
import { isRelevant } from "./parts";
import { matchesQuery, queryTokens } from "./queryMatch";
import { parseSpecs } from "./specs";
import type { PartId } from "./types";

function words(value: string) {
  return fold(value)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const USED = /(open\s*box|\busad[oa]s?\b|seminov|recondicionad|refurbish|defeito|sucata|vitrine)/;
const BUNDLE = /(^pc\b|\bpc gamer\b|computador|\bcombo\b|\bkit\s+(upgrade|placa|processador|ryzen|intel)|\bnotebook\b|\blaptop\b)/;

// Decide se o título é de fato a peça procurada, sem exigir um modelo
// conhecido do catálogo.
export function isPartListing(part: PartId, title: string) {
  const t = fold(title);
  const w = words(title);
  if (USED.test(t) || BUNDLE.test(w)) return false;
  if (/\b(tarjeta|grafica para|juegos|memoria ram para laptop)\b/.test(w)) return false;
  if (/\s\+\s/.test(t)) return false;

  if (part === "case") {
    if (!/\b(gabinete|tower)\b/.test(w)) return false;
    if (/^(filtro|suporte|pe|pes|parafuso|ventoinha|fan|cooler|kit|painel|lateral|tampa|cabo|botao|fita|led|placa|fonte|vidro|acrilico)\b/.test(w)) return false;
    if (/(para gabinete|de gabinete|p gabinete|filtro de poeira|pe para|suporte para|organizador|rack|servidor)/.test(w)) return false;
    if (/\b(ryzen|core i[3579]|rtx|gtx|ddr[345])\b/.test(w)) return false;
    return true;
  }

  if (part === "cooler") {
    const body = w.replace(/cooler ?master/g, "coolermaster");
    if (!/(cooler|dissipador|watercooler|aircooler)/.test(body)) return false;
    if (/^(processador|placa|gabinete|fonte|suporte|base|presilha|parafuso|pasta|bloco|cabo|controladora|adaptador|backplate|kit de (suporte|fixacao|montagem))\b/.test(body)) return false;
    if (/(suporte (de |para )?(water )?cooler|kit suporte|fixacao|presilha|backplate|pasta termica|thermal|celular|smartphone|roteador|tablet|ssd|nvme|m 2|memoria|radiador (bykski|de cobre)|bomba|reservatorio|bloco)/.test(body)) return false;
    if (/(para gabinete|p gabinete|de gabinete|cooler fan|fan cooler|kit (de )?(cooler|fan|ventoinha)|ventoinhas? \d|case fan)/.test(body) && !/(processador|cpu|water|air cooler|heat ?pipe|torre|tower)/.test(body)) return false;
    if (/\b(ryzen|core i[3579])\s*\d/.test(body) && /(com cooler|c cooler|box)/.test(body)) return false;
    return true;
  }

  if (!isRelevant(part, title)) return false;
  if (/^(cabo|adaptador|suporte|case|capa|adesivo|dissipador|cooler|ventoinha|fan|pasta|extensor|riser|gaveta|dock|testador|conector|espelho|backplate)\b/.test(w)) return false;
  if (/(adaptador|extensor|riser|capinha|adesivo|pelicula|chaveiro|miniatura|camiseta|caneca)/.test(w)) return false;
  if (part !== "psu" && /\bcabos?\b/.test(w)) return false;

  if (part === "cpu") {
    if (!/(processador|ryzen|core i[3579]|core ultra|athlon|xeon|pentium|celeron)/.test(w)) return false;
    return !/(placa mae|placa de video|memoria ram)/.test(w);
  }
  if (part === "gpu") {
    if (!/(placa de video|placa grafica|rtx|gtx|\brx\s?\d|radeon|geforce|\barc [ab]\d|\bgt\s?\d{3,4})/.test(w)) return false;
    return !/(suporte|apoio|cooler para|ventoinha para|fan para|mineracao|mineradora)/.test(w);
  }
  if (part === "motherboard") {
    if (!/(placa mae|motherboard)/.test(w)) return false;
    return !/(espelho|io shield|bateria|cmos|processador (amd|intel)|ryzen \d|core i[3579])/.test(w);
  }
  if (part === "ram") {
    if (!/(memoria|ddr[345]|dimm)/.test(w)) return false;
    if (/(sodimm|so dimm|servidor|server|\becc\b|rdimm|lrdimm|registered|dissipador para|cartao|micro ?sd|pen ?drive|celular)/.test(w)) return false;
    return capacityCount(t) <= 1;
  }
  if (part === "storage") {
    if (!/(ssd|nvme|\bhdd?\b|m 2)/.test(w)) return false;
    if (/(externo|externa|portatil|case|gaveta|caddy|enclosure|dissipador|heatsink para|cartao|pen ?drive|usb)/.test(w)) return false;
    return capacityCount(t) <= 1;
  }
  if (part === "psu") {
    if (!/(fonte|psu|power supply)/.test(w)) return false;
    if (/(carregador|celular|roteador|led|cftv|camera|12v|bancada|alimentacao para|impressora|monitor|xbox|playstation|chaveada|colmeia|gabinete)/.test(w)) return false;
    return /\d{3,4}\s?w/.test(w);
  }
  return true;
}

function capacityCount(t: string) {
  return new Set([...t.replace(/\d\s*x\s*\d{1,2}\s*gb/g, "").matchAll(/(\d+(?:[.,]\d+)?)\s*(?:tb|gb)/g)].map((m) => m[1])).size;
}

export function cleanPartTitle(part: PartId, title: string) {
  if (part === "cpu") return title.replace(/[\s,(\-–]*\b(sem|s\/)\s*cooler\b\)?/gi, "").trim();
  return title;
}

// Modelo canônico quando ele descreve bem o produto.
export function modelOf(part: PartId, title: string): ProductKey | null {
  if (part === "case" || part === "cooler") return null;
  const product = extractProduct(part, title);
  if (product) return product;
  // "para PC" ou "kit" em memórias não deveria esconder o modelo.
  return extractProduct(part, title.replace(/\b(pc|kit|computador)\b/gi, " "));
}

const IGNORED = new Set([
  "armazenamento", "coolers", "gabinetes", "fontes", "ssds", "placas", "disco", "rigido", "novo", "nova",
  "barato", "barata", "soquete", "socket", "chipset", "case", "interno", "gaming", "computador", "desktop",
  "melhor", "bom", "boa", "custo", "beneficio", "power", "supply", "psu", "mobo",
]);

const SOCKET = /^(am[45]|lga\d{3,4})$/;

function tokenMatches(part: PartId, token: string, title: string, w: string) {
  if (SOCKET.test(token) && (part === "motherboard" || part === "cooler" || part === "cpu")) {
    const socket = parseSpecs(part, title).socket?.toLowerCase();
    if (part === "cooler") {
      if (!socket) {
        const form = parseSpecs(part, title).formFactor;
        if (form === "INTEL") return token.startsWith("lga");
        if (form === "AMD") return token.startsWith("am");
        return true;
      }
      return socket.split(",").includes(token);
    }
    if (socket) return socket === token;
  }
  if (part === "cooler") {
    if (token === "air" || token === "aircooler") return !/(water|aio|liquid)/.test(w);
    if (token === "water" || token === "watercooler" || token === "aio") return /(water|aio|liquid)/.test(w);
    if (token === "dissipador") return true;
    if (token === "amd") return !(/intel|lga/.test(w) && !/amd|am[45]|ryzen/.test(w));
    if (token === "intel") return !(/amd|am[45]|ryzen/.test(w) && !/intel|lga/.test(w));
  }
  if (part === "case" || part === "motherboard") {
    if (token === "matx") return /(m ?atx|micro ?atx)/.test(w);
    if (token === "itx") return /itx/.test(w);
    if (token === "aquario") return /(aquario|aquarium|panoramic)/.test(w);
    if (token === "preto" || token === "preta") return /(pret[oa]|black)/.test(w);
    if (token === "branco" || token === "branca") return /(branc[oa]|white)/.test(w);
  }
  if (part === "psu" && token === "atx") return !/\bsfx\b/.test(w);
  if (part === "storage") {
    if (token === "ssd") return /(ssd|nvme|m 2)/.test(w);
    if (token === "nvme") return /(nvme|m 2|pcie)/.test(w);
    if (token === "hd" || token === "hdd") return /\bhdd?\b/.test(w);
  }
  if (part === "ram" && (token === "dimm" || token === "udimm")) return true;
  return matchesQuery(token, title);
}

export function partTokens(query: string) {
  const normalized = words(query)
    .replace(/\blga (\d{3,4})\b/g, "lga$1")
    .replace(/\b(micro|m) atx\b/g, "matx")
    .replace(/\b(\d+) (gb|tb|w|mm)\b/g, "$1$2");
  return queryTokens(normalized).filter((token) => !IGNORED.has(token));
}

function sameModel(part: PartId, wanted: ProductKey, found: ProductKey | null) {
  if (!found) return false;
  if (wanted.key === found.key) return true;
  if (part === "psu") return wanted.key.replace("-80plus", "") === found.key.replace("-80plus", "");
  if (part === "storage" && wanted.key.startsWith("storage:ssd-")) {
    return wanted.key.replace("ssd-", "nvme-") === found.key;
  }
  if (part === "motherboard") return wanted.key.replace(/m$/, "") === found.key.replace(/m$/, "");
  return false;
}

export function matchesPartQuery(part: PartId, query: string, title: string) {
  const w = words(title);
  const wanted = modelOf(part, query);
  if (wanted) {
    if (!sameModel(part, wanted, modelOf(part, title))) return false;
    // Termos extras além do modelo (marca, linha) também precisam bater.
    const modelWords = new Set(partTokens(`${wanted.label} ${wanted.query}`));
    const extra = partTokens(query).filter(
      (token) => !modelWords.has(token) && !/^\d/.test(token) && !["amd", "intel", "nvidia", "geforce", "radeon", "ryzen", "ssd", "nvme", "atx", "80", "plus"].includes(token) && !/^i[3579]/.test(token),
    );
    return extra.every((token) => tokenMatches(part, token, title, w));
  }
  return partTokens(query).every((token) => tokenMatches(part, token, title, w));
}

export function partQueryScore(part: PartId, query: string, title: string) {
  const tokens = partTokens(query);
  if (!tokens.length) return 1;
  const w = words(title);
  return tokens.filter((token) => tokenMatches(part, token, title, w)).length / tokens.length;
}

const BRANDS = [
  "asus", "msi", "gigabyte", "asrock", "zotac", "galax", "palit", "inno3d", "gainward", "sapphire", "powercolor",
  "xfx", "pcyes", "pny", "colorful", "maxsun", "biostar", "afox", "husky", "aitek", "mancer", "pichau", "duex",
  "kingston", "corsair", "xpg", "adata", "crucial", "teamgroup", "patriot", "lexar", "netac", "hiksemi", "macrovip",
  "samsung", "seagate", "sandisk", "kingspec", "toshiba", "rise mode", "redragon", "montech", "lian li", "nzxt",
  "cooler master", "deepcool", "gamerstorm", "kalkan", "aigo", "thermaltake", "cougar", "hyte", "fractal",
  "phanteks", "gamdias", "aerocool", "jonsbo", "hayom", "k mex", "kmex", "brazil pc", "c3tech", "vinik", "fortrek",
  "thermalright", "noctua", "arctic", "scythe", "id cooling", "pccooler", "up gamer", "upgamer", "tryx", "mach1",
  "seasonic", "evga", "gamemax", "knup", "super flower", "squad", "one power", "xilence", "antec", "silverstone",
  "g skill", "gskill", "western digital", "wd", "multilaser", "revenger", "t dagger", "tdagger", "liketec",
  "round5", "kbm", "mymax", "hoopson", "bluecase", "evolut", "nexxus", "darkflash", "1stplayer", "zalman",
  "be quiet", "acegeek", "jungle leopard", "valkyrie", "thermalright", "brx", "clanm", "alltek", "superframe", "nfortec",
];

export function brandOfTitle(title: string) {
  const w = ` ${words(title)} `;
  let best: string | null = null;
  let at = Infinity;
  for (const brand of BRANDS) {
    const index = w.indexOf(` ${brand} `);
    if (index >= 0 && index < at) {
      at = index;
      best = brand;
    }
  }
  if (best === "gamerstorm") return "deepcool";
  if (best === "wd") return "western digital";
  if (best === "gskill") return "g skill";
  if (best === "kmex") return "k mex";
  if (best === "upgamer") return "up gamer";
  if (best === "tdagger") return "t dagger";
  return best;
}

const GENERIC_CODE = /^(am[2345]|fm[12]|lga\d+|gddr\d+x?|ddr\d|rtx\d+|gtx\d+|rx\d+|[abxhz]\d{3}m?|pcie\d|wifi\d+e?|usb\d|m2|\d+x|x\d+|cl\d+|gen\d|atx\d|80plus|rgb\d|argb\d|\d+gb|\d+tb|\d+w|\d+mm|\d+mhz|\d+mt|pcie\d+|\d+bit|\d+bits|\d+pin|\d+pins|\d+p|\d+fans?|\d+cores?|\d+threads?)$/;

const FILLER = new Set(
  (
    "gabinete gamer gaming cooler air water processador cpu placa mae video memoria ram fonte ssd nvme hd hdd " +
    "para com sem de da do e em the for and preto preta branco branca black white rgb argb led fan fans ventoinha ventoinhas " +
    "atx matx micro mini itx mid full tower vidro temperado lateral frontal usb mm gb tb ddr4 ddr5 gddr6 gddr7 " +
    "amd intel nvidia geforce radeon rtx gtx rx lga am4 am5 pc computador desktop novo nova original " +
    "plus 80 bronze gold silver modular semi full pfc ativo bivolt certificacao certificado " +
    "pcie m2 sata leitura gravacao mhz mt cl watts w heat pipes heatpipe tubos calor " +
    "oc dual triple fan bits bit hdmi displayport dp dlss ray tracing wifi bluetooth " +
    "modelo cor preto/branco incluso inclusa inclusos silencioso alta performance desempenho"
  ).split(" "),
);

export interface VariantKey {
  brand: string | null;
  codes: Set<string>;
  words: Set<string>;
  model: string | null;
  color: string | null;
  size: string | null;
}

export function variantKey(part: PartId, title: string): VariantKey {
  const w = words(title);
  const brand = brandOfTitle(title);
  const brandWords = new Set((brand || "").split(" "));
  const codes = new Set([...modelCodes(title)].filter((code) => !GENERIC_CODE.test(code) && code.length >= 4));
  const list = w.split(" ").filter((token) => token.length > 2 && !FILLER.has(token) && !brandWords.has(token) && !/^\d/.test(token) && !GENERIC_CODE.test(token));
  const color = /\b(branc[oa]|white)\b/.test(w) ? "white" : /\b(pret[oa]|black)\b/.test(w) ? "black" : /\b(rosa|pink)\b/.test(w) ? "pink" : null;
  const size = part === "cooler" ? w.match(/\b(120|240|280|360|420)\s?mm\b/)?.[1] || null : null;
  return { brand, codes, words: new Set(list), model: modelOf(part, title)?.key || null, color, size };
}

export function sameVariant(a: VariantKey, b: VariantKey) {
  if (a.model !== b.model) return false;
  if (a.brand && b.brand && a.brand !== b.brand) return false;
  if (a.color && b.color && a.color !== b.color) return false;
  if (a.size && b.size && a.size !== b.size) return false;
  for (const code of a.codes) if (b.codes.has(code)) return true;
  if (!a.brand || !b.brand) return false;
  const shared = [...a.words].filter((word) => b.words.has(word));
  if (!shared.length) return false;
  const smaller = Math.min(a.words.size, b.words.size);
  if (shared.length >= 2 && shared.length / smaller >= 0.6) return true;
  return shared.length === 1 && smaller === 1 && shared[0].length >= 5;
}

export function displayTitle(title: string, max = 78) {
  let clean = title
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\d{8,}\s*[-–]\s*/, "");
  // Remove o código de estoque que costuma vir no fim do título.
  clean = clean.replace(/\s[-–|]\s*([A-Z0-9][A-Z0-9\-/.]{5,})$/i, (match, code: string) => (/\d/.test(code) && /[a-z]/i.test(code) ? "" : match));
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 25)).replace(/[\s,;:|/–-]+$/, "")}…`;
}
