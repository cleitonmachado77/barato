import type { Metadata } from "next";
import { Suspense } from "react";
import { PartsSearch } from "@/components/PartsSearch";
import { PECAS_DESCRIPTION, PECAS_TITLE, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: PECAS_TITLE,
  description: PECAS_DESCRIPTION,
  alternates: {
    canonical: "/pecas",
  },
  openGraph: {
    title: `${PECAS_TITLE} | ${SITE_NAME}`,
    description: PECAS_DESCRIPTION,
    url: "/pecas",
    siteName: SITE_NAME,
    locale: "pt_BR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${PECAS_TITLE} | ${SITE_NAME}`,
    description: PECAS_DESCRIPTION,
  },
};

export default function PartsPage() {
  return (
    <Suspense fallback={<div className="shell" />}>
      <PartsSearch
        heading="Buscar peças de computador"
        intro="Pesquise pelo modelo. Os anúncios usados vêm da sua cidade; as ofertas novas aparecem com o preço de cada loja."
      />
    </Suspense>
  );
}
