import { fold } from "./models";

// Fase 2 — entendimento da consulta: sinônimos que o usuário realmente
// digita e correção de digitação contra um vocabulário conhecido do
// domínio (marcas, linhas e termos de hardware).

const SYNONYMS: Record<string, string> = {
  vga: "placa de video",
  gpu: "placa de video",
  "placa grafica": "placa de video",
  "placa-de-video": "placa de video",
  processadores: "processador",
  cpus: "processador",
  memoria: "memoria ram",
  memorias: "memoria ram",
  mobo: "placa mae",
  "placa-mae": "placa mae",
  fonte: "fonte",
  psu: "fonte",
  gabinete: "gabinete",
  cooler: "cooler",
};

export function expandSynonyms(query: string): string {
  const folded = fold(query).trim();
  const direct = SYNONYMS[folded];
  if (direct) return direct;
  return folded
    .split(/\s+/)
    .map((token) => SYNONYMS[token] || token)
    .join(" ");
}

const VOCAB = [
  "ryzen", "radeon", "geforce", "nvidia", "intel", "amd", "nvme", "ssd",
  "ddr4", "ddr5", "ddr3", "processador", "memoria", "placa", "video",
  "fonte", "gabinete", "cooler", "motherboard", "core", "athlon", "xeon",
  "threadripper", "samsung", "kingston", "corsair", "seagate", "western",
  "asus", "msi", "gigabyte", "asrock", "hyperx", "adata", "xpg",
  "rtx", "gtx", "arc", "i3", "i5", "i7", "i9",
];

// Palavras válidas do domínio que não devem ser "corrigidas".
const KNOWN = new Set([
  "black", "white", "aorus", "prime", "gamer", "gaming", "ultra", "plus", "bronze", "gold",
  "silver", "modular", "water", "tower", "case", "disco", "aquario", "soquete", "socket",
  "chipset", "crucial", "patriot", "lexar", "netac", "toshiba", "sandisk", "palit", "galax",
  "zotac", "sapphire", "evga", "cougar", "deepcool", "arctic", "noctua", "montech", "redragon",
  "pichau", "mancer", "kalkan", "aigo", "fractal", "hyte", "fury", "vengeance", "tuf", "rog",
  "master", "sata", "pcie", "rgb", "argb", "atx", "matx", "itx", "mini", "micro", "full",
  "preto", "branco", "barato", "barata", "novo", "nova", "usado", "usada", "para", "com",
  "sem", "kit", "box", "oem", "turbo", "max", "pro", "lite", "edition", "dual", "fan",
  "ventoinha", "radiador", "dissipador", "armazenamento", "grafica", "watts", "ghz", "mhz",
  "super", "ti", "xt", "xtx", "gre", "xeon", "pentium", "celeron", "epyc", "quadro",
  "biostar", "pcyes", "xfx", "inno3d", "gainward", "powercolor", "seasonic", "thermaltake",
  "gamemax", "duex", "knup", "nzxt", "lian", "rise", "mode", "teamgroup", "gskill", "skill",
  "force", "barracuda", "thermalright", "scythe", "quiet", "phanteks", "gamdias", "aerocool",
  "cooling", "flower", "watercooler", "aircooler", "air", "aio", "dimm", "udimm", "placas",
  "fontes", "gabinetes", "coolers", "memorias", "processadores", "computer", "computador",
  "vidro", "torre", "msata", "viper", "t-force", "memory", "preta", "branca", "verde",
  "azul", "cinza", "rosa", "lateral", "frontal", "silencioso", "silenciosa", "bivolt",
  "interno", "externo", "portatil", "desktop", "liquido", "agua", "duplo", "simples",
  "custo", "melhor", "rapido", "rapida", "alta", "baixa", "media", "grande", "pequeno",
  "compacto", "founders", "ventus", "eagle", "windforce", "strix", "pulse", "nitro",
  "hellhound", "mech", "challenger", "phantom", "steel", "legend", "taichi", "tomahawk",
  "mortar", "bazooka", "elite", "extreme", "hero", "formula", "carbon", "edge", "unify",
  "godlike", "wifi", "bluetooth", "usb", "hdmi", "displayport", "dvi", "purple", "evo",
  "qvo", "beast", "renegade", "impact", "lpx", "dominator", "trident", "ripjaws", "flare",
  "spectrix", "lancer", "gammix", "team", "vulcan", "delta", "xtreem", "blackout",
  "signature", "predator", "valueram", "micron", "hynix", "ballistix", "shadow", "asgard",
  "gloway", "kllisre", "juhor", "diamond", "venom", "husky", "macrovip", "hiksemi",
  "hikvision", "thor", "ares", "swordfish", "falcon", "blade", "ironwolf", "firecuda",
  "skyhawk", "exos", "canvio", "hitachi", "hgst", "spinpoint", "maxtor", "lacie",
  "verbatim", "multilaser", "cruzer", "datatraveler", "series", "optane", "solidigm",
  "kioxia", "exceria", "burst", "silicon", "power", "cardea", "zero", "spatium", "acer",
  "kingspec", "fanxiang", "orico", "transcend", "plextor", "liteon", "phison", "realtek",
  "motion", "pasta", "termica", "suporte", "cabo", "adaptador", "ventilador", "ventoinhas",
  "beneficio", "automatica", "certificada", "semi", "red", "blue", "green", "gold",
  "notebook", "intel", "amd", "ryzen", "core", "video", "placa", "mae", "fonte", "cooler",
]);

function editDistance(a: string, b: string) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return dp[a.length][b.length];
}

export function correctQuery(query: string): { query: string; changed: boolean } {
  const expanded = expandSynonyms(query);
  const tokens = expanded.split(/\s+/).filter(Boolean);
  let changed = expanded !== fold(query).trim();
  const fixed = tokens.map((token) => {
    if (VOCAB.includes(token) || KNOWN.has(token)) return token;
    if (/\d/.test(token) || token.length < 4) return token; // modelo/número não mexe
    const maxDist = token.length >= 5 ? 2 : 1;
    const scored = VOCAB.filter((word) => Math.abs(word.length - token.length) <= maxDist)
      .map((word) => ({ word, dist: editDistance(token, word) }))
      .filter((item) => item.dist <= maxDist && (item.dist === 1 || item.word[0] === token[0]))
      .sort((a, b) => a.dist - b.dist);
    const best = scored[0];
    if (best && (!scored[1] || scored[1].dist > best.dist)) {
      changed = true;
      return best.word;
    }
    return token;
  });
  const deduped = fixed.filter((token, index) => token !== fixed[index - 1]);
  return { query: deduped.join(" "), changed };
}
