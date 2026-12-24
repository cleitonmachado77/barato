"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";

export function Header() {
  const pathname = usePathname();
  const partsActive = pathname === "/pecas" || pathname.startsWith("/pecas/");
  const buildActive = pathname === "/";

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand">
          <Logo />
        </div>
        <nav className="nav-actions">
          <Link
            href="/pecas"
            className={`btn btn-sm ${partsActive ? "btn-blue" : "btn-ghost"}`}
            aria-current={partsActive ? "page" : undefined}
          >
            Buscar peças
          </Link>
          <Link
            href="/"
            className={`btn btn-sm ${buildActive ? "btn-yellow" : "btn-ghost"}`}
            aria-current={buildActive ? "page" : undefined}
          >
            Montar PC
          </Link>
        </nav>
      </div>
    </header>
  );
}
