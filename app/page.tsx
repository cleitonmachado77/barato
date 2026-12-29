import { Suspense } from "react";
import Link from "next/link";
import { Header } from "@/components/Header";
import { HeroCompare, HeroCompareFallback } from "@/components/HeroCompare";
import { HomeDeals, HomeDealsFallback } from "@/components/HomeDeals";
import { Icon } from "@/components/Icon";
import { SiteFooter } from "@/components/SiteFooter";
import { PART_PAGES } from "@/lib/partPages";
import { PARTS } from "@/lib/parts";

const TILES = [
  {
    href: "/pecas?tipo=usadas",
    tone: "blue",
    title: "Quero uma peça usada",
    text: "Veja anúncios do Marketplace e da OLX perto de você.",
    cta: "Ver usadas perto de mim",
  },
  {
    href: "/pecas?tipo=novas",
    tone: "navy",
    title: "Quero comparar lojas",
    text: "Veja onde a peça nova está mais barata.",
    cta: "Comparar preços das lojas",
  },
  {
    href: "#componentes",
    tone: "gray",
    title: "Quero fazer um upgrade",
    text: "Escolha o componente e compare os preços.",
    cta: "Escolher a peça",
  },
  {
    href: "/montar-pc",
    tone: "yellow",
    title: "Quero montar um PC",
    text: "Escolha as peças, confira a compatibilidade e veja o total.",
    cta: "Montar meu PC",
  },
] as const;

const TRUST = [
  { title: "Usadas na sua região", text: "Escolha sua cidade e até onde vale a pena ir buscar a peça." },
  { title: "Usado e novo lado a lado", text: "Veja na hora se a peça usada compensa." },
  { title: "Grátis e sem cadastro", text: "Comece agora. Sua montagem fica salva neste navegador." },
  { title: "Compra direto na origem", text: "Você finaliza na loja ou combina com o vendedor." },
];

const SAFETY = [
  "Peça para ver a peça funcionando antes de pagar.",
  "Confira se o modelo é exatamente o do anúncio.",
  "Evite pagar adiantado para quem você não conhece.",
  "Marque o encontro em um local público e movimentado.",
];

const FAQ = [
  {
    q: "O BaratoHoje é gratuito?",
    a: "Sim. Você busca, compara e monta seu PC sem pagar nada e sem criar conta.",
  },
  {
    q: "Onde eu faço a compra?",
    a: "Direto na loja ou com o vendedor do anúncio. O BaratoHoje compara os preços e leva você até a oferta.",
  },
  {
    q: "Como o site se mantém?",
    a: "Alguns links de lojas são de afiliado. Se você comprar por eles, podemos receber uma comissão, sem custo extra para você.",
  },
  {
    q: "O montador confere a compatibilidade?",
    a: "Ele avisa quando encontra conflito de soquete, tipo de memória, formato e outros pontos. Como a checagem usa o título do anúncio, confirme os detalhes com o vendedor antes de comprar.",
  },
  {
    q: "Os preços incluem frete?",
    a: "Não. Os preços são os encontrados no momento da consulta e podem mudar. Confira o valor final e o frete na loja ou no anúncio.",
  },
];

export default function HomePage() {
  return (
    <div className="shell">
      <Header />
      <main className="home">
        <section className="hero-banner">
          <div className="wrap hero-banner-inner">
            <div>
              <span className="kicker">Comparador de peças de PC</span>
              <h1>Descubra se vale mais comprar sua peça de PC nova ou usada</h1>
              <p>
                Veja lado a lado os preços do Marketplace, da OLX, da KaBuM, da Amazon, do Mercado Livre e da
                Shopee.
              </p>
              <div className="hero-actions">
                <Link className="btn btn-yellow" href="/pecas">
                  Comparar preços agora
                </Link>
                <Link className="btn btn-ghost hero-secondary" href="/montar-pc">
                  Montar meu PC e ver o total
                </Link>
              </div>
              <p className="hero-note">
                <Icon name="check" /> Grátis e sem cadastro
              </p>
            </div>
            <Suspense fallback={<HeroCompareFallback />}>
              <HeroCompare />
            </Suspense>
          </div>
        </section>

        <section className="trust-strip" aria-label="Vantagens do BaratoHoje">
          <div className="wrap trust-grid">
            {TRUST.map((item) => (
              <article key={item.title}>
                <b>{item.title}</b>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="wrap home-block">
          <h2>O que você quer fazer hoje?</h2>
          <div className="promo-grid">
            {TILES.map((tile) => {
              const Tile = tile.href.startsWith("#") ? "a" : Link;
              return (
                <Tile key={tile.href} href={tile.href} className={`promo-tile promo-${tile.tone}`}>
                  <b>{tile.title}</b>
                  <span>{tile.text}</span>
                  <em>{tile.cta} →</em>
                </Tile>
              );
            })}
          </div>
        </section>

        <section className="wrap home-block" id="componentes">
          <h2>Qual peça você quer comparar?</h2>
          <div className="dept-grid">
            {PART_PAGES.map((page) => {
              const part = PARTS.find((item) => item.id === page.id);
              return (
                <Link key={page.slug} href={`/pecas/${page.slug}`} className="dept-card">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="dept-photo" src={`/categories/${page.id}.webp`} alt="" width={480} height={360} loading="lazy" />
                  <span className="dept-text">
                    <b>{part?.name}</b>
                    <small>Comparar preços</small>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="wrap home-block" id="ofertas">
          <h2>Ofertas de peças novas nas lojas</h2>
          <Suspense fallback={<HomeDealsFallback />}>
            <HomeDeals />
          </Suspense>
        </section>

        <section className="wrap home-block">
          <div className="home-info">
            <article className="home-info-card">
              <h2>Confira a compatibilidade das peças</h2>
              <p>
                Você escolhe uma peça por vez e acompanha o total. O montador avisa sobre os conflitos que
                encontrar. Antes de comprar, confirme o modelo com o vendedor.
              </p>
              <Link className="btn btn-yellow" href="/montar-pc">
                Montar meu PC e ver o total
              </Link>
            </article>
            <article className="home-info-card">
              <h2>Como comprar peça usada com segurança</h2>
              <ul>
                {SAFETY.map((tip) => (
                  <li key={tip}>
                    <Icon name="check" /> {tip}
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </section>

        <section className="wrap home-block home-faq">
          <h2>Dúvidas frequentes</h2>
          {FAQ.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
          <div className="home-final">
            <p>Anúncios usados podem sair do ar e os preços das lojas mudam. Compare antes de decidir.</p>
            <Link className="btn btn-yellow" href="/pecas">
              Comparar preços agora
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
