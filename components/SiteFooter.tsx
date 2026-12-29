import Link from "next/link";
import { PART_PAGES } from "@/lib/partPages";
import { PARTS } from "@/lib/parts";
import { Logo } from "./Logo";

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="wrap footer-grid">
        <div>
          <Logo compact />
          <p>
            O BaratoHoje compara preços de peças de PC novas e usadas. A compra é feita direto na loja
            ou com o vendedor.
          </p>
        </div>
        <div>
          <h2>Componentes</h2>
          {PART_PAGES.map((page) => (
            <Link key={page.slug} href={`/pecas/${page.slug}`}>
              {PARTS.find((part) => part.id === page.id)?.name}
            </Link>
          ))}
        </div>
        <div>
          <h2>Atalhos</h2>
          <Link href="/montar-pc">Montar meu PC</Link>
          <Link href="/pecas">Comparar preços</Link>
          <Link href="/#ofertas">Ofertas</Link>
          <Link href="/contato">Contato</Link>
          <Link href="/privacidade">Privacidade</Link>
        </div>
        <div>
          <h2>Transparência</h2>
          <p>Os anúncios são de terceiros. Confira a peça e o vendedor antes de comprar.</p>
          <p>Alguns links de lojas são de afiliado e podem gerar comissão, sem custo extra para você.</p>
          <p>Como participante do Programa de Associados da Amazon, sou remunerado pelas compras qualificadas efetuadas.</p>
        </div>
      </div>
    </footer>
  );
}
