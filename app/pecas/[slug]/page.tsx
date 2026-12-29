import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Header } from "@/components/Header";
import { PartGuide } from "@/components/PartGuide";
import { PartsSearch } from "@/components/PartsSearch";
import { SiteFooter } from "@/components/SiteFooter";
import { PART_PAGES, partFromSlug } from "@/lib/partPages";
import { SITE_NAME } from "@/lib/site";

type Props = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return PART_PAGES.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = partFromSlug(slug);
  if (!page) return {};

  return {
    title: page.title,
    description: page.description,
    alternates: {
      canonical: `/pecas/${page.slug}`,
    },
    openGraph: {
      title: `${page.title} | ${SITE_NAME}`,
      description: page.description,
      url: `/pecas/${page.slug}`,
      siteName: SITE_NAME,
      locale: "pt_BR",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${page.title} | ${SITE_NAME}`,
      description: page.description,
    },
  };
}

export default async function PartCategoryPage({ params }: Props) {
  const { slug } = await params;
  const page = partFromSlug(slug);
  if (!page) notFound();

  return (
    <div className="shell">
      <Header />
      <main>
        <Suspense
          fallback={
            <div className="wrap parts-page parts-fallback">
              <header className="page-intro">
                <h1>{page.heading}</h1>
                <p>{page.intro}</p>
              </header>
            </div>
          }
        >
          <PartsSearch initialPart={page.id} heading={page.heading} intro={page.intro} categoryNav />
        </Suspense>
        <PartGuide part={page.id} />
      </main>
      <SiteFooter />
    </div>
  );
}
