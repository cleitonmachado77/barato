import type { Metadata } from "next";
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
    images: [{ url: "/logo-baratohoje.png", alt: SITE_NAME }],
  },
  twitter: {
    card: "summary",
    title: `${PECAS_TITLE} | ${SITE_NAME}`,
    description: PECAS_DESCRIPTION,
    images: ["/logo-baratohoje.png"],
  },
};

export default function PecasLayout({ children }: { children: React.ReactNode }) {
  return children;
}
