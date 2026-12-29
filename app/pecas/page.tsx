import type { Metadata } from "next";
import { Suspense } from "react";
import { Header } from "@/components/Header";
import { PartsSearch } from "@/components/PartsSearch";
import { SiteFooter } from "@/components/SiteFooter";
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
    <div className="shell">
      <Header />
      <Suspense
        fallback={
          <div className="wrap parts-page parts-fallback">
            <header className="page-intro">
              <h1>Buscar Peças</h1>
            </header>
          </div>
        }
      >
        <PartsSearch
          heading="Buscar Peças"
          intro="Pesquise pelo modelo. Cada peça aparece com a foto e os preços do Marketplace, da OLX e das lojas no mesmo quadro."
        />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
