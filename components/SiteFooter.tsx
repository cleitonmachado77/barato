import Link from "next/link";
import { PART_PAGES } from "@/lib/partPages";
import { PARTS } from "@/lib/parts";
import { CONTACT_EMAIL } from "@/lib/site";
import { Logo } from "./Logo";

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="wrap footer-grid">
        <div>
          <Logo compact />
          <p>
            O BaratoHoje lista anúncios de peças usadas perto de você e mostra o preço das mesmas
            peças nas lojas. A compra é feita direto com o vendedor.
          </p>
        </div>
        <div>
          <h2>Departamentos</h2>
          {PART_PAGES.map((page) => (
            <Link key={page.slug} href={`/pecas/${page.slug}`}>
              {PARTS.find((part) => part.id === page.id)?.name}
            </Link>
          ))}
        </div>
        <div>
          <h2>Atalhos</h2>
          <Link href="/montar-pc">Monte seu PC</Link>
          <Link href="/pecas">Buscar peças</Link>
          <Link href="/contato">Contato</Link>
          <Link href="/privacidade">Privacidade</Link>
        </div>
        <div>
          <h2>Atendimento</h2>
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          <p>Resposta em horário comercial. Anúncios de terceiros: confira a procedência.</p>
        </div>
      </div>
      <div className="wrap footer-legal">
        Links de loja nova podem gerar comissão, sem custo extra. Fotos das peças: Wikimedia Commons.
      </div>
    </footer>
  );
}
