import type { PartId } from "./types";

// Fase 3 — rede de segurança do catálogo: modelos populares de cada
// categoria. Se a descoberta nas lojas voltar fraca para uma busca
// genérica, estes produtos garantem cobertura da categoria.
export const POPULAR_PRODUCTS: Record<PartId, string[]> = {
  cpu: ["Ryzen 5 5600", "Ryzen 7 5700X", "Ryzen 5 5500", "Core i5 12400F", "Core i3 12100F", "Ryzen 5 7600", "Core i5 13400F", "Ryzen 7 7800X3D"],
  gpu: ["RTX 4060", "RX 7600", "RTX 3060", "RX 6600", "RTX 4070", "RTX 5060", "RX 9060 XT", "GTX 1660 Super"],
  motherboard: ["B550", "A520", "B450", "H610", "B760", "B650", "A620", "B850"],
  ram: ["memoria DDR4 16GB", "memoria DDR4 8GB", "memoria DDR5 16GB", "memoria DDR4 32GB", "memoria DDR5 32GB"],
  storage: ["SSD NVMe 1TB", "SSD NVMe 500GB", "SSD 480GB", "SSD NVMe 2TB", "SSD 240GB", "HD 1TB"],
  psu: ["Fonte 550W 80 Plus", "Fonte 650W 80 Plus", "Fonte 500W 80 Plus", "Fonte 750W 80 Plus", "Fonte 450W 80 Plus"],
  case: ["gabinete ATX", "gabinete aquario", "gabinete mATX", "gabinete ITX"],
  cooler: ["Water cooler 240", "Water cooler 360", "air cooler AM4", "air cooler AM5", "cooler LGA1700"],
};
