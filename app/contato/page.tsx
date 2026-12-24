import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { SiteFooter } from "@/components/SiteFooter";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contato",
  description: "Fale com o responsável pelo BaratoHoje por e-mail.",
  alternates: {
    canonical: "/contato",
  },
  openGraph: {
    title: "Contato | BaratoHoje",
    description: "Fale com o responsável pelo BaratoHoje por e-mail.",
    url: "/contato",
  },
  twitter: {
    card: "summary_large_image",
    title: "Contato | BaratoHoje",
    description: "Fale com o responsável pelo BaratoHoje por e-mail.",
  },
};

export default function ContactPage() {
  return (
    <div className="shell">
      <Header />
      <main className="wrap legal-page">
        <p className="panel-kicker">Contato // 01</p>
        <h1>Contato</h1>
        <p>
          Para dúvidas sobre o site, anúncios, privacidade ou parcerias, escreva para o e-mail
          abaixo. A resposta sai em horário comercial.
        </p>
        <p>
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </p>
        <p>
          O BaratoHoje não intermedia a compra. Negocie direto com o vendedor do anúncio ou com a
          loja.
        </p>
        <p>
          <Link href="/">Voltar ao início</Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
