import { Suspense } from "react";
import Link from "next/link";
import { Header } from "@/components/Header";
import { HomeDeals, HomeDealsFallback } from "@/components/HomeDeals";
import { SiteFooter } from "@/components/SiteFooter";
import { PART_PAGES } from "@/lib/partPages";
import { PARTS } from "@/lib/parts";

const TILES = [
  {
    href: "/pecas",
    tone: "blue",
    kicker: "Usadas",
    title: "Perto de você",
    text: "Marketplace e OLX na sua cidade",
  },
  {
    href: "/pecas/placa-de-video",
    tone: "navy",
    kicker: "Lojas",
    title: "Preço novo",
    text: "Compare KaBuM, Amazon, Mercado Livre e Shopee",
  },
  {
    href: "/pecas/processador",
    tone: "gray",
    kicker: "Catálogo",
    title: "Por componente",
    text: "Processador, placa-mãe, RAM e mais",
  },
  {
    href: "/montar-pc",
    tone: "yellow",
    kicker: "Config",
    title: "Monte seu PC",
    text: "Escolha peça por peça e veja o total",
  },
] as const;

export default function HomePage() {
  return (
    <div className="shell">
      <Header />
      <main className="home">
        <section className="hero-banner">
          <div className="wrap hero-banner-inner">
            <div>
              <p className="kicker">Ofertas</p>
              <h1>Monte seu PC com peças novas e usadas pelo melhor preço</h1>
              <p>
                Compare preços de processadores, placas de vídeo, placas-mãe e SSDs. O BaratoHoje
                reúne ofertas de peças usadas e novas para você economizar.
              </p>
              <div className="hero-actions">
                <Link className="btn btn-yellow" href="/montar-pc">
                  Monte seu PC
                </Link>
                <Link className="btn btn-blue" href="/pecas">
                  Buscar peças
                </Link>
              </div>
            </div>
            <div className="hero-collage" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/hero/gpu.jpg" alt="" width={840} height={340} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/hero/cpu.jpg" alt="" width={450} height={320} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/hero/case.jpg?v=2" alt="" width={450} height={320} />
            </div>
          </div>
        </section>

        <section className="wrap home-block">
          <h2>Componentes</h2>
          <div className="dept-grid">
            {PART_PAGES.map((page) => {
              const part = PARTS.find((item) => item.id === page.id);
              return (
                <Link key={page.slug} href={`/pecas/${page.slug}`} className="dept-card">
                  <b>{part?.name}</b>
                  <small>Ver anúncios</small>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="wrap home-block">
          <h2>O que você procura hoje?</h2>
          <div className="promo-grid">
            {TILES.map((tile) => (
              <Link key={tile.href} href={tile.href} className={`promo-tile promo-${tile.tone}`}>
                <small>{tile.kicker}</small>
                <b>{tile.title}</b>
                <span>{tile.text}</span>
                <em>Confira</em>
              </Link>
            ))}
          </div>
        </section>

        <section className="wrap home-block">
          <h2>Pode ser do seu interesse</h2>
          <Suspense fallback={<HomeDealsFallback />}>
            <HomeDeals />
          </Suspense>
        </section>

        <section className="trust-strip">
          <div className="wrap trust-grid">
            <article>
              <b>Usadas perto</b>
              <p>Anúncios do Marketplace e da OLX no raio da sua cidade.</p>
            </article>
            <article>
              <b>Preço das lojas</b>
              <p>A mesma peça nova, com o valor de cada loja ao lado.</p>
            </article>
            <article>
              <b>Sem cadastro</b>
              <p>Monte o PC e guarde a busca no próprio navegador.</p>
            </article>
            <article>
              <b>Você negocia</b>
              <p>O site não intermedia a compra. Fale direto com o vendedor.</p>
            </article>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
