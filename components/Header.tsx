"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { PART_PAGES } from "@/lib/partPages";
import { guessPartFromQuery, PARTS } from "@/lib/parts";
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
    const peca = guessPartFromQuery(q);
    router.push(`/pecas?q=${encodeURIComponent(q)}&peca=${peca}`);
  }

  return (
    <form className="header-search" onSubmit={onSearch} role="search">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="O que você está procurando? Digite aqui..."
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
  const partsActive = pathname === "/pecas" || pathname.startsWith("/pecas/");
  const buildActive = pathname === "/montar-pc" || pathname === "/montar";
  const homeActive = pathname === "/";

  useEffect(() => {
    setDeptOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  return (
    <header className="site-header">
      <div className="utility">
        <div className="wrap utility-inner">
          <Link href="/contato">Atendimento ao cliente</Link>
          <span>Peças usadas perto de você · compare com o preço das lojas</span>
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
                <input placeholder="O que você está procurando? Digite aqui..." aria-label="Buscar peças" />
                <button type="submit" aria-label="Buscar">
                  <Icon name="search" />
                </button>
              </form>
            }
          >
            <HeaderSearch />
          </Suspense>
          <nav className="header-tools">
            <Link href="/contato" className="header-tool">
              <Icon name="user" />
              <span>Contato</span>
            </Link>
            <Link href="/pecas" className={`header-tool ${partsActive ? "is-on" : ""}`}>
              <Icon name="search" />
              <span>Buscar peças</span>
            </Link>
            <Link href="/montar-pc" className={`header-cart ${buildActive ? "is-on" : ""}`}>
              <Icon name="cart" />
              <span>
                <b>Monte seu PC</b>
                <small>peça por peça</small>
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
                <small>Acesse todas as</small>
                Departamentos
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
            <Link href="/montar-pc" className={buildActive ? "is-on" : ""}>
              Monte seu PC
            </Link>
            <Link href="/pecas" className={partsActive ? "is-on" : ""}>
              Buscar peças
            </Link>
            <Link href="/pecas/placa-de-video">Placas de vídeo</Link>
            <Link href="/pecas/processador">Processadores</Link>
            <Link href="/" className={homeActive ? "is-on" : ""}>
              Ofertas
            </Link>
            <Link href="/contato">Contato</Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
