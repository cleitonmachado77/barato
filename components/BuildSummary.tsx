"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { PartFigure } from "@/components/PartFigure";
import { PARTS } from "@/lib/parts";
import type { BuildPick, CompatNote, Listing, PartId } from "@/lib/types";

const STORE_LOGOS: Array<{ match: RegExp; name: string; logo: string; tone: string }> = [
  { match: /mercadolivre|mercado livre/i, name: "Mercado Livre", logo: "/stores/mercadolivre.png", tone: "mercadolivre" },
  { match: /amazon/i, name: "Amazon", logo: "/stores/amazon.svg", tone: "amazon" },
  { match: /shopee/i, name: "Shopee", logo: "/stores/shopee.svg", tone: "shopee" },
  { match: /kabum/i, name: "KaBuM", logo: "/stores/kabum.svg", tone: "kabum" },
  { match: /pichau/i, name: "Pichau", logo: "/stores/pichau.png", tone: "pichau" },
  { match: /terabyte/i, name: "Terabyte", logo: "/stores/terabyte.png", tone: "terabyte" },
];

function storeOf(listing: Listing) {
  if (listing.source === "facebook") return { name: "Marketplace", logo: "/sources/facebook.svg", tone: "marketplace" };
  if (listing.source === "olx") return { name: "OLX", logo: "/sources/olx.svg", tone: "olx" };
  const found = STORE_LOGOS.find((store) => store.match.test(`${listing.seller || ""} ${listing.url}`));
  return found || { name: listing.seller || "Loja online", logo: "", tone: "other" };
}

function money(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function PartPhoto({ part, listing }: { part: PartId; listing: Listing }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="summary-photo">
      {listing.image && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={listing.image} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <PartFigure part={part} alt="" size={72} />
      )}
    </div>
  );
}

function StoreBadge({ listing }: { listing: Listing }) {
  const store = storeOf(listing);
  return (
    <span className={`summary-store summary-store-${store.tone}`}>
      {store.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={store.logo} alt="" />
      ) : null}
      {store.name}
    </span>
  );
}

export function BuildSummary({
  picks,
  notes,
  total,
  onEdit,
}: {
  picks: Partial<Record<PartId, BuildPick>>;
  notes: CompatNote[];
  total: number;
  onEdit: (index: number) => void;
}) {
  const chosen = PARTS.map((part, index) => ({ part, index, pick: picks[part.id] })).filter(
    (item): item is { part: (typeof PARTS)[number]; index: number; pick: BuildPick } => Boolean(item.pick),
  );
  const skipped = PARTS.map((part, index) => ({ part, index })).filter((item) => !picks[item.part.id]);
  const warnings = notes.filter((note) => note.level !== "ok");

  const byStore = new Map<string, { listing: Listing; count: number; total: number }>();
  for (const { pick } of chosen) {
    const name = storeOf(pick.listing).name;
    const current = byStore.get(name) || { listing: pick.listing, count: 0, total: 0 };
    current.count += 1;
    current.total += pick.listing.price || 0;
    byStore.set(name, current);
  }
  const newCount = chosen.filter((item) => item.pick.listing.source === "new").length;
  const usedCount = chosen.length - newCount;

  return (
    <div className="summary">
      <header className="summary-hero">
        <span className="summary-hero-icon">
          <Icon name="check" />
        </span>
        <div>
          <span className="summary-eyebrow">PC pronto</span>
          <h1>Seu PC está montado</h1>
          <p>
            {chosen.length} {chosen.length === 1 ? "peça escolhida" : "peças escolhidas"} em {byStore.size}{" "}
            {byStore.size === 1 ? "loja" : "lojas"}. Abra cada link para finalizar a compra.
          </p>
        </div>
      </header>

      <div className="summary-layout">
        <ol className="summary-list">
          {chosen.map(({ part, index, pick }) => {
            const listing = pick.listing;
            const isNew = listing.source === "new";
            const store = storeOf(listing);
            return (
              <li className="summary-item" key={part.id}>
                <PartPhoto key={listing.id} part={part.id} listing={listing} />
                <div className="summary-info">
                  <span className="summary-part">{part.name}</span>
                  <h3 title={listing.title}>{listing.title}</h3>
                  <div className="summary-meta">
                    <StoreBadge listing={listing} />
                    <span className={`summary-cond ${isNew ? "is-new" : ""}`}>{isNew ? "Novo" : "Usado"}</span>
                    {!isNew && listing.city ? <span className="summary-city">{listing.city}</span> : null}
                  </div>
                </div>
                <div className="summary-buy">
                  <strong>{listing.price != null ? money(listing.price) : listing.priceLabel}</strong>
                  <div className="summary-actions">
                    <button type="button" className="summary-edit" onClick={() => onEdit(index)}>
                      Trocar
                    </button>
                    <a
                      className="btn btn-yellow btn-sm"
                      href={listing.url}
                      target="_blank"
                      rel={isNew ? "noreferrer sponsored" : "noreferrer"}
                      aria-label={`Abrir ${listing.title} em ${store.name}`}
                    >
                      {isNew ? "Ver na loja" : "Ver anúncio"}
                      <Icon name="external" />
                    </a>
                  </div>
                </div>
              </li>
            );
          })}
          {skipped.map(({ part, index }) => (
            <li className="summary-item is-skipped" key={part.id}>
              <div className="summary-info">
                <span className="summary-part">{part.name}</span>
                <p>Você pulou esta peça.</p>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => onEdit(index)}>
                Adicionar
              </button>
            </li>
          ))}
        </ol>

        <aside className="summary-side">
          <span className="summary-eyebrow">Total da montagem</span>
          <strong className="summary-total">{money(total)}</strong>
          <div className="summary-split">
            <div>
              <b>{newCount}</b>
              <span>{newCount === 1 ? "Nova" : "Novas"}</span>
            </div>
            <div>
              <b>{usedCount}</b>
              <span>{usedCount === 1 ? "Usada" : "Usadas"}</span>
            </div>
          </div>

          <h2>Por loja</h2>
          <ul className="summary-stores">
            {[...byStore.entries()].map(([name, group]) => (
              <li key={name}>
                <StoreBadge listing={group.listing} />
                <span>
                  {group.count} {group.count === 1 ? "item" : "itens"}
                </span>
                <b>{money(group.total)}</b>
              </li>
            ))}
          </ul>

          <h2>Compatibilidade</h2>
          {warnings.length ? (
            warnings.map((note) => (
              <p key={note.text} className={`note ${note.level}`}>
                {note.text}
              </p>
            ))
          ) : (
            <p className="summary-ok">
              <Icon name="check" /> Nenhum conflito encontrado entre as peças.
            </p>
          )}
          <p className="summary-foot">Preços consultados no momento da escolha e sem frete. A compra é feita direto na loja ou com o vendedor.</p>
        </aside>
      </div>
    </div>
  );
}
