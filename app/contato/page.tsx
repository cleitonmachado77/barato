import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Contato",
  description: "Saiba com quem falar sobre anúncios e compras encontradas no BaratoHoje.",
  alternates: {
    canonical: "/contato",
  },
  openGraph: {
    title: "Contato | BaratoHoje",
    description: "Saiba com quem falar sobre anúncios e compras encontradas no BaratoHoje.",
    url: "/contato",
  },
  twitter: {
    card: "summary_large_image",
    title: "Contato | BaratoHoje",
    description: "Saiba com quem falar sobre anúncios e compras encontradas no BaratoHoje.",
  },
};

export default function ContactPage() {
  return (
    <div className="shell">
      <Header />
      <main className="wrap legal-page">
        <p className="panel-kicker">Atendimento</p>
        <h1>Contato</h1>
        <p>
          O BaratoHoje não intermedia a compra. Para dúvidas sobre um produto, preço, entrega ou
          pagamento, fale direto com o vendedor do anúncio ou com a loja.
        </p>
        <p>
          Para saber como o site usa dados, veja a página de <Link href="/privacidade">privacidade</Link>.
        </p>
        <p>
          <Link href="/">Voltar ao início</Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
