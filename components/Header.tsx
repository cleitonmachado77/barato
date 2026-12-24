"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";

export function Header() {
  const pathname = usePathname();
  const partsActive = pathname === "/pecas";
  const buildActive = pathname === "/";

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Logo />
        <nav className="nav-actions">
          <Link href="/pecas" className="btn btn-blue btn-sm" aria-current={partsActive ? "page" : undefined}>
            Buscar Peças
          </Link>
          <Link
            href="/"
            className="btn btn-yellow btn-sm"
            aria-current={buildActive ? "page" : undefined}
          >
            Montar PC
          </Link>
        </nav>
      </div>
    </header>
  );
}
