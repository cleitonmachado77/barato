import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Privacidade",
  description: "Como o BaratoHoje usa cookies, Analytics e anúncios do Google AdSense.",
  alternates: {
    canonical: "/privacidade",
  },
  openGraph: {
    title: "Privacidade | BaratoHoje",
    description: "Como o BaratoHoje usa cookies, Analytics e anúncios do Google AdSense.",
    url: "/privacidade",
  },
  twitter: {
    card: "summary_large_image",
    title: "Privacidade | BaratoHoje",
    description: "Como o BaratoHoje usa cookies, Analytics e anúncios do Google AdSense.",
  },
};

export default function PrivacyPage() {
  return (
    <div className="shell">
      <Header />
      <main className="wrap legal-page">
        <p className="panel-kicker">Institucional</p>
        <h1>Privacidade</h1>
        <p>
          O BaratoHoje ajuda a encontrar peças de computador perto de você. Esta página explica quais
          dados o site usa e por quê.
        </p>
        <h2>O que fica no seu aparelho</h2>
        <p>
          A montagem do PC, a cidade e o raio de busca ficam salvos no navegador, em armazenamento
          local. Esses dados não são enviados para uma conta, porque o site não pede login.
        </p>
        <h2>Buscas de anúncios e lojas</h2>
        <p>
          Para listar peças usadas e ofertas novas, o site consulta serviços de busca. A cidade
          informada é usada só para essa pesquisa.
        </p>
        <h2>Google Analytics</h2>
        <p>
          Usamos o Google Analytics para entender quais páginas são visitadas. O Google pode usar
          cookies para medir audiência. Você pode bloquear cookies nas configurações do navegador.
        </p>
        <h2>Google AdSense</h2>
        <p>
          O site reserva espaços laterais e uma faixa discreta para anúncios do Google AdSense. O
          Google e seus parceiros podem usar cookies para mostrar anúncios, inclusive com base em
          visitas anteriores a este ou a outros sites. Os anúncios ficam fora dos botões e da área
          principal de escolha das peças.
        </p>
        <p>
          Você pode gerenciar anúncios personalizados em{" "}
          <a href="https://adssettings.google.com/" target="_blank" rel="noreferrer">
            Configurações de anúncios do Google
          </a>
          .
        </p>
        <h2>Links de lojas</h2>
        <p>
          Alguns links de lojas novas podem gerar comissão para o BaratoHoje, sem custo extra para
          você.
        </p>
        <p>
          Para falar com o responsável pelo site, use a página de{" "}
          <Link href="/contato">contato</Link>.
        </p>
        <p>
          <Link href="/">Voltar ao início</Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
