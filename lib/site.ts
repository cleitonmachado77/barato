import type { Metadata } from "next";

export const SITE_URL = "https://www.baratohoje.com.br";
export const SITE_NAME = "BaratoHoje";

export const HOME_TITLE = "BaratoHoje | Comparador de preços de peças para PC";
export const HOME_DESCRIPTION =
  "Compare preços de peças para PC novas e usadas nas principais lojas e anúncios da sua região. Monte seu computador gastando menos.";

export const PECAS_TITLE = "Buscar peças para PC novas e usadas";
export const PECAS_DESCRIPTION =
  "Encontre processadores, placas de vídeo e outras peças para PC e compare preços de lojas e anúncios da sua região.";

export const BUILD_TITLE = "Monte seu PC com os melhores preços";
export const BUILD_DESCRIPTION =
  "Escolha cada peça do seu computador, confira a compatibilidade e compare preços de produtos novos e usados.";

export const OG_IMAGE = {
  url: "/og-baratohoje.jpg",
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: "BaratoHoje, comparador de preços de peças para PC",
};

export function shareMetadata(title: string, description: string, url: string): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url,
      siteName: SITE_NAME,
      title,
      description,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE],
    },
  };
}
