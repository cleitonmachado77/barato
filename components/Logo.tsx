import Link from "next/link";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="logo" aria-label="BaratoHoje, página inicial">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo-baratohoje.png"
        alt="BaratoHoje"
        className={compact ? "logo-img compact" : "logo-img"}
      />
    </Link>
  );
}
