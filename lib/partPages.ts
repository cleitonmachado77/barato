import type { PartId } from "@/lib/types";
import { PART_MAP, PARTS } from "@/lib/parts";

export type PartPage = {
  slug: string;
  id: PartId;
  title: string;
  description: string;
  heading: string;
  intro: string;
};

export const PART_PAGES: PartPage[] = [
  {
    slug: "processador",
    id: "cpu",
    title: "Processador usado perto de você",
    description:
      "Encontre processador Ryzen ou Intel usado na sua cidade. Compare o anúncio do Marketplace e da OLX com o preço nas lojas.",
    heading: "Processador usado perto de você",
    intro:
      "Busque Ryzen, Core i5 ou outro modelo na sua região. O BaratoHoje lista anúncios usados e mostra quanto a mesma peça custa nova.",
  },
  {
    slug: "placa-mae",
    id: "motherboard",
    title: "Placa-mãe usada perto de você",
    description:
      "Ache placa-mãe B550, B450, H610 e outros modelos usados perto de você. Veja também o preço nas lojas.",
    heading: "Placa-mãe usada perto de você",
    intro:
      "Filtre pelo chipset ou pelo modelo. Os anúncios usados vêm da sua cidade; as ofertas novas aparecem com o preço de cada loja.",
  },
  {
    slug: "memoria-ram",
    id: "ram",
    title: "Memória RAM usada perto de você",
    description:
      "Busque memória RAM DDR4 ou DDR5 usada na sua região e compare com o preço das lojas.",
    heading: "Memória RAM usada perto de você",
    intro:
      "Procure pela capacidade e pelo tipo, como DDR4 16GB. A busca mostra anúncios próximos e o valor da peça nova.",
  },
  {
    slug: "placa-de-video",
    id: "gpu",
    title: "Placa de vídeo usada perto de você",
    description:
      "Encontre placa de vídeo usada, como RTX 3060 ou RX 6600, perto de você. Compare com o preço nas lojas.",
    heading: "Placa de vídeo usada perto de você",
    intro:
      "Busque pelo modelo da placa. O site lista anúncios do Marketplace e da OLX na região e o preço da mesma placa nas lojas.",
  },
  {
    slug: "armazenamento",
    id: "storage",
    title: "SSD e HD usados perto de você",
    description:
      "Ache SSD NVMe, SSD SATA ou HD usado na sua cidade e compare com o preço nas lojas.",
    heading: "SSD e HD usados perto de você",
    intro:
      "Pesquise pela capacidade, como SSD 480GB ou NVMe 1TB. Os anúncios usados aparecem junto com as ofertas novas.",
  },
  {
    slug: "fonte",
    id: "psu",
    title: "Fonte ATX usada perto de você",
    description:
      "Busque fonte ATX usada, 550W, 650W ou 80 Plus, perto de você e veja o preço nas lojas.",
    heading: "Fonte usada perto de você",
    intro:
      "Informe a potência ou o selo 80 Plus. A busca traz fontes anunciadas na região e o valor nas lojas.",
  },
  {
    slug: "gabinete",
    id: "case",
    title: "Gabinete usado perto de você",
    description:
      "Encontre gabinete gamer, ATX ou mATX usado na sua cidade. Compare com o preço das lojas.",
    heading: "Gabinete usado perto de você",
    intro:
      "Busque pelo tamanho ou pelo modelo. Os anúncios usados vêm da sua região; as lojas mostram o preço do gabinete novo.",
  },
  {
    slug: "cooler",
    id: "cooler",
    title: "Cooler usado perto de você",
    description:
      "Ache air cooler ou water cooler usado perto de você e compare com o preço nas lojas.",
    heading: "Cooler usado perto de você",
    intro:
      "Pesquise air cooler, water cooler 240 mm ou o modelo do processador. A lista mistura anúncios próximos e ofertas novas.",
  },
];

export const PART_PAGE_BY_SLUG = Object.fromEntries(PART_PAGES.map((page) => [page.slug, page])) as Record<
  string,
  PartPage
>;

export const PART_PAGE_BY_ID = Object.fromEntries(PART_PAGES.map((page) => [page.id, page])) as Record<
  PartId,
  PartPage
>;

export function partFromSlug(slug: string) {
  return PART_PAGE_BY_SLUG[slug] || null;
}

export function defaultQueryForPart(id: PartId) {
  return PART_MAP[id]?.query || PARTS[0].query;
}
