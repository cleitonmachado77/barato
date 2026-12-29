import type { Metadata } from "next";
import { BUILD_DESCRIPTION, BUILD_TITLE, SITE_NAME, shareMetadata } from "@/lib/site";

export const metadata: Metadata = {
  title: BUILD_TITLE,
  description: BUILD_DESCRIPTION,
  alternates: {
    canonical: "/montar-pc",
  },
  ...shareMetadata(`${BUILD_TITLE} | ${SITE_NAME}`, BUILD_DESCRIPTION, "/montar-pc"),
};

export default function BuildLayout({ children }: { children: React.ReactNode }) {
  return children;
}
