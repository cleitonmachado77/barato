import Link from "next/link";
import { connection } from "next/server";
import { PartFigure } from "@/components/PartFigure";
import { checkedAtLabel } from "@/lib/checkedAt";
import { loadHomeCompare, type CompareRow } from "@/lib/homeCompare";

const SOURCES: Record<CompareRow["id"], { logo: string; tone: string }> = {
  facebook: { logo: "/sources/facebook.svg", tone: "marketplace" },
  olx: { logo: "/sources/olx.svg", tone: "olx" },
  kabum: { logo: "/stores/kabum.svg", tone: "kabum" },
  mercadolivre: { logo: "/stores/mercadolivre.png", tone: "mercadolivre" },
  amazon: { logo: "/stores/amazon.svg", tone: "amazon" },
  shopee: { logo: "/stores/shopee.svg", tone: "shopee" },
  pichau: { logo: "/stores/pichau.png", tone: "pichau" },
  terabyte: { logo: "/stores/terabyte.png", tone: "terabyte" },
};

const USED = [
  { id: "facebook", name: "Marketplace" },
  { id: "olx", name: "OLX" },
] as const;
const NEW = [
  { id: "kabum", name: "KaBuM" },
  { id: "mercadolivre", name: "Mercado Livre" },
  { id: "amazon", name: "Amazon" },
  { id: "shopee", name: "Shopee" },
] as const;

function money(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function Logo({ id }: { id: CompareRow["id"] }) {
  const used = id === "facebook" || id === "olx";
  // eslint-disable-next-line @next/next/no-img-element
  const img = <img src={SOURCES[id].logo} alt="" />;
  return used ? <span className="price-row-logo">{img}</span> : img;
}

export function HeroCompareFallback() {
  return (
    <div className="hero-compare">
      <span className="hero-compare-label">Uma busca, 6 sites</span>
      <div className="hero-compare-head">
        <PartFigure part="pc" alt="" size={72} />
        <b>Veja onde a mesma peça sai mais barata</b>
      </div>
      {[
        { label: "Usadas perto de você", list: USED },
        { label: "Novas nas lojas", list: NEW },
      ].map((group) => (
        <div key={group.label} className="hero-compare-group">
          <small>{group.label}</small>
          <div className="store-links">
            {group.list.map((source) => (
              <span key={source.id} className={`store-logo store-logo-${SOURCES[source.id].tone}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={SOURCES[source.id].logo} alt={source.name} />
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export async function HeroCompare() {
  await connection();
  const compare = await loadHomeCompare();
  if (!compare) return <HeroCompareFallback />;

  const used = Math.min(...compare.rows.filter((row) => row.used).map((row) => row.price));
  const fresh = Math.min(...compare.rows.filter((row) => !row.used).map((row) => row.price));

  return (
    <div className="hero-compare">
      <span className="hero-compare-label">Exemplo real de comparação</span>
      <div className="hero-compare-product">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={compare.image || "/hero/gpu.jpg"} alt={compare.title} width={840} height={340} />
        <div className="hero-compare-title">
          <b>{compare.title}</b>
          {fresh !== used ? (
            <span>
              {fresh > used ? "Usada" : "Nova"} sai {money(Math.abs(fresh - used))} (
              {Math.round((Math.abs(fresh - used) / Math.max(fresh, used)) * 100)}%) mais barata
            </span>
          ) : null}
        </div>
      </div>
      {[true, false].map((isUsed) => (
        <div key={String(isUsed)} className="hero-compare-group">
          <small>{isUsed ? "Usada" : "Nova"}</small>
          <div className="price-rows">
            {compare.rows
              .filter((row) => row.used === isUsed)
              .map((row) => (
                <a
                  key={row.id}
                  className={`price-row price-row-store store-logo-${SOURCES[row.id].tone}`}
                  href={row.url}
                  target="_blank"
                  rel={row.affiliate ? "noreferrer sponsored" : "noreferrer"}
                >
                  <span className="price-row-source">
                    <Logo id={row.id} />
                    <span>{row.city ? `${row.name} · ${row.city}` : row.name}</span>
                  </span>
                  <b>{money(row.price)}</b>
                </a>
              ))}
          </div>
        </div>
      ))}
      <p className="hero-compare-foot">
        Preços consultados em {checkedAtLabel(compare.checkedAt)}, sem frete. Mesmo modelo, mas a marca e a
        conservação podem variar.{" "}
        <Link href={`/pecas?q=${encodeURIComponent(compare.query)}`}>Ver {compare.query} na minha cidade</Link>
      </p>
    </div>
  );
}
