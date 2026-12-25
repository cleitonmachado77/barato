import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "Monte seu PC com peças usadas",
  description:
    "Monte o PC peça por peça com anúncios do Marketplace e da OLX na sua cidade. Compare com o preço das lojas.",
  alternates: {
    canonical: "/montar-pc",
  },
  openGraph: {
    title: `Monte seu PC com peças usadas | ${SITE_NAME}`,
    description:
      "Monte o PC peça por peça com anúncios do Marketplace e da OLX na sua cidade. Compare com o preço das lojas.",
    url: "/montar-pc",
    siteName: SITE_NAME,
    locale: "pt_BR",
    type: "website",
  },
};

export default function BuildLayout({ children }: { children: React.ReactNode }) {
  return children;
}
