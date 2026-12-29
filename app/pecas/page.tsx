import type { Metadata } from "next";
import { Suspense } from "react";
import { Header } from "@/components/Header";
import { PartsSearch } from "@/components/PartsSearch";
import { SiteFooter } from "@/components/SiteFooter";
import { PECAS_DESCRIPTION, PECAS_TITLE, SITE_NAME, shareMetadata } from "@/lib/site";

export const metadata: Metadata = {
  title: PECAS_TITLE,
  description: PECAS_DESCRIPTION,
  alternates: {
    canonical: "/pecas",
  },
  ...shareMetadata(`${PECAS_TITLE} | ${SITE_NAME}`, PECAS_DESCRIPTION, "/pecas"),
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
