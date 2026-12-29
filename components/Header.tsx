"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { PART_PAGES } from "@/lib/partPages";
import { PARTS } from "@/lib/parts";
import { Icon } from "./Icon";
import { Logo } from "./Logo";

function HeaderSearch() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get("q") || "";
  const [query, setQuery] = useState(urlQuery);

  useEffect(() => {
    const input = document.querySelector(".header-search input");
    if (input && document.activeElement === input) return;
    setQuery(urlQuery);
  }, [urlQuery]);

  function onSearch(event: FormEvent) {
    event.preventDefault();
    const q = query.trim();
    if (!q) {
      router.push("/pecas");
      return;
    }
    router.push(`/pecas?q=${encodeURIComponent(q)}`);
  }

  return (
    <form className="header-search" onSubmit={onSearch} role="search">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Ex.: RTX 4060, Ryzen 5 5600, SSD 1TB"
        aria-label="Buscar peças"
      />
      <button type="submit" aria-label="Buscar">
        <Icon name="search" />
      </button>
    </form>
  );
}

export function Header() {
  const pathname = usePathname();
  const [deptOpen, setDeptOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const buildActive = pathname === "/montar-pc" || pathname === "/montar";

  useEffect(() => {
    setDeptOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  return (
    <header className="site-header">
      <div className="utility">
        <div className="wrap utility-inner">
          <Link href="/contato">Fale com a gente</Link>
          <span>Comparador gratuito de peças de PC novas e usadas</span>
          <Link href="/privacidade">Privacidade</Link>
        </div>
      </div>

      <div className="topbar">
        <div className="wrap topbar-inner">
          <button
            className="icon-btn menu-btn"
            type="button"
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <Icon name={menuOpen ? "close" : "menu"} />
          </button>
          <Logo />
          <Suspense
            fallback={
              <form className="header-search" role="search">
                <input placeholder="Ex.: RTX 4060, Ryzen 5 5600, SSD 1TB" aria-label="Buscar peças" />
                <button type="submit" aria-label="Buscar">
                  <Icon name="search" />
                </button>
              </form>
            }
          >
            <HeaderSearch />
          </Suspense>
          <nav className="header-tools">
            <Link href="/montar-pc" className={`header-cart ${buildActive ? "is-on" : ""}`}>
              <Icon name="pc" />
              <span>
                <b>Montar meu PC</b>
                <small>e ver o total</small>
              </span>
            </Link>
          </nav>
        </div>
      </div>

      <div className="catbar">
        <div className="wrap catbar-inner">
          <div className="dept">
            <button
              className={`dept-btn ${deptOpen ? "is-open" : ""}`}
              type="button"
              aria-expanded={deptOpen}
              onClick={() => setDeptOpen((open) => !open)}
            >
              <Icon name="menu" />
              <span>
                <small>Acesse todos os</small>
                Componentes
              </span>
              <Icon name="chevron" />
            </button>
            {deptOpen ? (
              <div className="dept-panel">
                {PART_PAGES.map((page) => (
                  <Link key={page.slug} href={`/pecas/${page.slug}`}>
                    {PARTS.find((part) => part.id === page.id)?.name}
                  </Link>
                ))}
                <Link href="/pecas">Ver todas as peças</Link>
              </div>
            ) : null}
          </div>
          <nav className={`cat-links ${menuOpen ? "is-open" : ""}`}>
            <Link href="/pecas" className={pathname === "/pecas" ? "is-on" : ""}>
              Comparar preços
            </Link>
            <Link href="/pecas/placa-de-video" className={pathname === "/pecas/placa-de-video" ? "is-on" : ""}>
              Placas de vídeo
            </Link>
            <Link href="/pecas/processador" className={pathname === "/pecas/processador" ? "is-on" : ""}>
              Processadores
            </Link>
            <Link href="/pecas/memoria-ram" className={pathname === "/pecas/memoria-ram" ? "is-on" : ""}>
              Memória RAM
            </Link>
            <Link href="/pecas/armazenamento" className={pathname === "/pecas/armazenamento" ? "is-on" : ""}>
              Armazenamento
            </Link>
            <Link
              href="/#ofertas"
              onClick={(event) => {
                setMenuOpen(false);
                const deals = pathname === "/" ? document.getElementById("ofertas") : null;
                if (!deals) return;
                event.preventDefault();
                deals.scrollIntoView();
                window.history.replaceState(null, "", "/#ofertas");
              }}
            >
              Ofertas
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
