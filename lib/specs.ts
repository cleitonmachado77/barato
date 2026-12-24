import type { BuildPick, CompatNote, Listing, PartId, Specs } from "./types";

function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const CHIPSET_SOCKET: Array<[RegExp, string]> = [
  [/(a320|b350|x370|b450|x470|a520|b550|x570)(?![0-9])/, "AM4"],
  [/(a620|b650|x670|b840|b850|x870)(?![0-9])/, "AM5"],
  [/(h310|b360|b365|h370|z370|z390)(?![0-9])/, "LGA1151"],
  [/(h410|b460|h470|z490|h510|b560|h570|z590)(?![0-9])/, "LGA1200"],
  [/(h610|b660|h670|z690|b760|h770|z790)(?![0-9])/, "LGA1700"],
  [/(b860|z890)(?![0-9])/, "LGA1851"],
];

function explicitSocket(t: string) {
  if (/\bam5\b/.test(t)) return "AM5";
  if (/\bam4\b/.test(t)) return "AM4";
  if (/lga\s*1851/.test(t)) return "LGA1851";
  if (/lga\s*1700/.test(t)) return "LGA1700";
  if (/lga\s*1200/.test(t)) return "LGA1200";
  if (/lga\s*1151/.test(t)) return "LGA1151";
  return undefined;
}

function cpuSocket(t: string) {
  if (/ryzen\s*[79]\s*[789]\d{3}/.test(t) || /ryzen\s*5\s*[78]\d{3}/.test(t)) return "AM5";
  if (/ryzen\s*[3579]\s*[1-5]\d{3}/.test(t) || /athlon/.test(t)) return "AM4";
  if (/core\s*ultra/.test(t)) return "LGA1851";
  if (/i[3579][-\s]?1[234]\d{3}/.test(t)) return "LGA1700";
  if (/i[3579][-\s]?1[01]\d{3}/.test(t)) return "LGA1200";
  if (/i[3579][-\s]?[6789]\d{3}/.test(t)) return "LGA1151";
  return undefined;
}

function socketFromTitle(part: PartId, t: string) {
  const named = explicitSocket(t);
  if (named) return named;
  if (part === "motherboard" || part === "cooler") {
    const chip = CHIPSET_SOCKET.find(([re]) => re.test(t));
    if (chip) return chip[1];
  }
  return cpuSocket(t);
}

function ramFromSocket(socket?: string) {
  if (socket === "AM5" || socket === "LGA1851") return "DDR5";
  if (socket === "AM4" || socket === "LGA1200" || socket === "LGA1151") return "DDR4";
  return undefined;
}

export function parseSpecs(part: PartId, title: string): Specs {
  const t = fold(title);
  const specs: Specs = {};

  if (part === "cpu" || part === "motherboard" || part === "cooler") {
    const socket = socketFromTitle(part, t);
    if (socket) specs.socket = socket;
  }

  if (part === "motherboard" || part === "ram") {
    if (/\bddr5\b/.test(t)) specs.ramType = "DDR5";
    else if (/\bddr4\b/.test(t)) specs.ramType = "DDR4";
    else if (/\bddr3\b/.test(t)) specs.ramType = "DDR3";
    else if (part === "motherboard") specs.ramType = ramFromSocket(specs.socket);
  }

  if (part === "ram" && /(sodimm|notebook|note\b)/.test(t)) specs.formFactor = "SODIMM";

  if (part === "cpu") {
    const intelNoIgpu = /i[3579][-\s]?\d{4,5}f\b/.test(t);
    const amdIgpu = /ryzen.{0,16}\d{3,4}g/.test(t);
    specs.igpu = amdIgpu || (!intelNoIgpu && /intel|core\s*i/.test(t) && !/\d{4,5}f\b/.test(t));
    if (/ryzen/.test(t) && !amdIgpu) specs.igpu = false;
    if (/ryzen\s*9|i[79][-\s]?1[234]\d{3}/.test(t)) specs.tdp = 125;
    else if (/ryzen\s*7|i[57]/.test(t)) specs.tdp = 105;
    else specs.tdp = 65;
  }

  if (part === "psu") {
    const w = t.match(/(\d{3,4})\s*w/);
    if (w) specs.watts = Number(w[1]);
  }

  if (part === "gpu") {
    const table: [RegExp, number][] = [
      [/4090/, 450],
      [/4080/, 320],
      [/4070/, 200],
      [/4060/, 115],
      [/3090/, 350],
      [/3080/, 320],
      [/3070/, 220],
      [/3060/, 170],
      [/3050/, 130],
      [/2080/, 215],
      [/2070/, 175],
      [/2060/, 160],
      [/1660/, 120],
      [/1650/, 75],
      [/1080/, 180],
      [/1070/, 150],
      [/1060/, 120],
      [/rx\s*7900/, 315],
      [/rx\s*7800/, 263],
      [/rx\s*7700/, 245],
      [/rx\s*7600/, 165],
      [/rx\s*6800/, 250],
      [/rx\s*6700/, 230],
      [/rx\s*6600/, 132],
      [/rx\s*6500/, 107],
      [/rx\s*580/, 185],
      [/rx\s*570/, 150],
    ];
    const hit = table.find(([re]) => re.test(t));
    if (hit) specs.tdp = hit[1];
  }

  if (part === "motherboard" || part === "case") {
    if (/mini[-\s]?itx|\bitx\b/.test(t)) specs.formFactor = "ITX";
    else if (/micro[-\s]?atx|m-?atx|matx/.test(t)) specs.formFactor = "mATX";
    else if (/\batx\b/.test(t)) specs.formFactor = "ATX";
  }

  if (part === "storage") {
    if (/nvme|m\.2/.test(t)) specs.formFactor = "NVMe";
    else if (/\bssd\b/.test(t)) specs.formFactor = "SATA";
    else if (/\b(hd|hdd)\b/.test(t)) specs.formFactor = "HDD";
  }

  if (part === "cooler") {
    const sockets = ["AM4", "AM5", "LGA1151", "LGA1200", "LGA1700", "LGA1851"].filter((socket) =>
      t.includes(socket.toLowerCase()),
    );
    if (/intel/.test(t) && !/amd|ryzen|am4|am5/.test(t)) specs.formFactor = "INTEL";
    if (/amd|ryzen/.test(t) && !/intel|lga/.test(t)) specs.formFactor = "AMD";
    if (sockets.length) specs.socket = sockets.join(",");
  }

  return specs;
}

function buildSpecs(picks: Partial<Record<PartId, BuildPick>>, part: PartId, listing?: Listing) {
  const next = { ...picks };
  if (listing) next[part] = { part, listing, specs: parseSpecs(part, listing.title) };
  return next;
}

export function compatibility(picks: Partial<Record<PartId, BuildPick>>): CompatNote[] {
  const notes: CompatNote[] = [];
  const cpu = picks.cpu?.specs;
  const mobo = picks.motherboard?.specs;
  const ram = picks.ram?.specs;
  const gpu = picks.gpu?.specs;
  const psu = picks.psu?.specs;
  const pcCase = picks.case?.specs;
  const cooler = picks.cooler?.specs;
  const ramTitle = picks.ram ? fold(picks.ram.listing.title) : "";
  const coolerTitle = picks.cooler ? fold(picks.cooler.listing.title) : "";

  if (cpu?.socket && mobo?.socket) {
    if (cpu.socket === mobo.socket) notes.push({ level: "ok", text: `Soquete ${cpu.socket} bate entre processador e placa-mãe.` });
    else notes.push({ level: "block", text: `Processador é ${cpu.socket} e a placa-mãe parece ${mobo.socket}.` });
  } else if (picks.cpu && picks.motherboard) {
    notes.push({ level: "warn", text: "Não deu para confirmar o soquete da placa-mãe ou do processador pelo título." });
  }

  const expectedRam = mobo?.ramType || ramFromSocket(cpu?.socket);
  if (expectedRam && ram?.ramType) {
    if (expectedRam === ram.ramType) notes.push({ level: "ok", text: `Memória ${ram.ramType} combina com a build.` });
    else notes.push({ level: "block", text: `A build pede ${expectedRam}, e a memória anunciada é ${ram.ramType}.` });
  } else if (picks.ram && expectedRam && !ram?.ramType) {
    notes.push({ level: "warn", text: `Não deu para confirmar se a memória é ${expectedRam} pelo título.` });
  }
  if (ram?.formFactor === "SODIMM" || /(sodimm|notebook)/.test(ramTitle)) {
    notes.push({ level: "block", text: "Essa memória parece de notebook. PC de mesa usa DIMM." });
  }

  if (mobo?.formFactor && pcCase?.formFactor) {
    const rank = { ITX: 1, mATX: 2, ATX: 3 } as const;
    const moboRank = rank[mobo.formFactor as keyof typeof rank];
    const caseRank = rank[pcCase.formFactor as keyof typeof rank];
    if (moboRank && caseRank && moboRank > caseRank) {
      notes.push({ level: "block", text: `Placa ${mobo.formFactor} não cabe no gabinete ${pcCase.formFactor}.` });
    } else if (moboRank && caseRank) {
      notes.push({ level: "ok", text: `Formato ${mobo.formFactor} cabe no gabinete.` });
    }
  } else if (picks.motherboard && picks.case) {
    notes.push({ level: "warn", text: "Não deu para confirmar se a placa-mãe cabe no gabinete pelo título." });
  }

  const need = (cpu?.tdp || 65) + (gpu?.tdp || 0) + 100;
  if (psu?.watts) {
    if (psu.watts + 20 < need) notes.push({ level: "warn", text: `Fonte de ${psu.watts}W pode ficar justa. Estimativa da build: ~${need}W.` });
    else notes.push({ level: "ok", text: `Fonte de ${psu.watts}W cobre a estimativa de ~${need}W.` });
  } else if (picks.psu && picks.gpu) {
    notes.push({ level: "warn", text: "Não deu para ler a potência da fonte pelo título." });
  }

  if (picks.cooler && cpu?.socket) {
    const coolerSockets = cooler?.socket?.split(",") || [];
    const amdCpu = cpu.socket.startsWith("AM");
    if (coolerSockets.length && !coolerSockets.includes(cpu.socket)) {
      notes.push({ level: "block", text: `O cooler anuncia ${coolerSockets.join(", ")} e o processador é ${cpu.socket}.` });
    } else if (cooler?.formFactor === "INTEL" && amdCpu) {
      notes.push({ level: "block", text: "Esse cooler parece só Intel, e o processador é AMD." });
    } else if (cooler?.formFactor === "AMD" && !amdCpu) {
      notes.push({ level: "block", text: "Esse cooler parece só AMD, e o processador é Intel." });
    } else if (!coolerSockets.length && !/am4|am5|intel|amd|lga|universal/.test(coolerTitle)) {
      notes.push({ level: "warn", text: `Não deu para confirmar se o cooler serve no soquete ${cpu.socket}.` });
    } else {
      notes.push({ level: "ok", text: `Cooler combina com o soquete ${cpu.socket}.` });
    }
  }

  if (picks.storage && mobo?.socket && picks.storage.specs.formFactor === "NVMe" && /a320|h310/.test(fold(picks.motherboard?.listing.title || ""))) {
    notes.push({ level: "warn", text: "Confirme se essa placa-mãe tem slot M.2 para o SSD NVMe." });
  }

  if (picks.cpu && cpu && cpu.igpu === false && !picks.gpu) {
    notes.push({ level: "warn", text: "Esse processador parece não ter vídeo integrado. Sem placa de vídeo o PC não dá imagem." });
  }

  if (!notes.length) {
    notes.push({ level: "ok", text: "Compatibilidade conferida pelo título do anúncio. Sempre confirme com o vendedor." });
  }
  return notes;
}

export function listingCompatibility(
  part: PartId,
  listing: Listing,
  picks: Partial<Record<PartId, BuildPick>>,
): CompatNote[] {
  const before = new Set(compatibility(picks).map((note) => note.text));
  const notes = compatibility(buildSpecs(picks, part, listing)).filter(
    (note) => note.level !== "ok" && !before.has(note.text),
  );
  const specs = parseSpecs(part, listing.title);
  if (part === "ram" && specs.formFactor === "SODIMM" && !notes.some((note) => note.text.includes("notebook"))) {
    notes.push({ level: "block", text: "Essa memória parece de notebook. PC de mesa usa DIMM." });
  }
  return notes;
}

export function listingSpecs(part: PartId, listing: Listing): Specs {
  return parseSpecs(part, listing.title);
}
