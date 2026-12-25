"use client";

import { PartFigure } from "@/components/PartFigure";
import { offerToListing } from "@/components/NewOffers";
import { cheapestBySource, sortUnified, unifyResults, type UnifiedCard } from "@/lib/unifyResults";
import { listingCompatibility } from "@/lib/specs";
import type { BuildPick, Listing, NewOffer, PartId, SortMode, StoreId, StoreLink } from "@/lib/types";

const STORE_LOGO: Record<StoreId, string> = {
  kabum: "/stores/kabum.svg",
  pichau: "/stores/pichau.png",
  terabyte: "/stores/terabyte.png",
  amazon: "/stores/amazon.svg",
  mercadolivre: "/stores/mercadolivre.png",
  shopee: "/stores/shopee.svg",
};

function money(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function storeRows(offer: NewOffer | null): StoreLink[] {
  if (!offer) return [];
  return [...offer.stores].sort((a, b) => {
    if (a.price == null && b.price == null) return 0;
    if (a.price == null) return 1;
    if (b.price == null) return -1;
    return a.price - b.price;
  });
}

function CardPhoto({ card, part }: { card: UnifiedCard; part: PartId }) {
  return (
    <div className="unified-photo-wrap">
      {card.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="unified-photo"
          src={card.image}
          alt=""
          referrerPolicy="no-referrer"
          onError={(event) => {
            event.currentTarget.style.display = "none";
            const fallback = event.currentTarget.nextElementSibling as HTMLElement | null;
            if (fallback) fallback.style.display = "grid";
          }}
        />
      ) : null}
      <div className="unified-photo unified-photo-fallback" style={{ display: card.image ? "none" : "grid" }}>
        <PartFigure part={part} alt={card.title} size={160} />
      </div>
    </div>
  );
}

export function UnifiedResults({
  part,
  listings,
  offers,
  loading,
  offersLoading,
  sort,
  source,
  picks = {},
  confirmId = "",
  placeLabel,
  onChoose,
  selectable = true,
}: {
  part: PartId;
  listings: Listing[];
  offers: NewOffer[];
  loading?: boolean;
  offersLoading?: boolean;
  sort: SortMode;
  source: "all" | "facebook" | "olx";
  picks?: Partial<Record<PartId, BuildPick>>;
  confirmId?: string;
  placeLabel: string;
  onChoose?: (listing: Listing) => void;
  selectable?: boolean;
}) {
  const cards = sortUnified(
    unifyResults(part, listings, offers).filter((card) => {
      if (source === "all") return true;
      return card.listings.some((item) => item.source === source) || Boolean(card.offer);
    }),
    sort,
  );

  return (
    <div className="unified-board">
      {loading && <div className="loading">Buscando em {placeLabel}...</div>}
      {!loading && offersLoading && <div className="loading">Comparando preços nas lojas...</div>}
      {!loading && !offersLoading && cards.length === 0 && (
        <div className="empty">Nada nesse filtro. Tenta outro termo ou aumenta o raio.</div>
      )}
      <div className="unified-grid">
        {cards.map((card) => {
          const marketplace = cheapestBySource(card.listings, "facebook");
          const olx = cheapestBySource(card.listings, "olx");
          const usedRows = [marketplace, olx].filter((item): item is Listing => Boolean(item));
          const stores = storeRows(card.offer);
          const newListing = card.offer ? offerToListing(card.offer) : null;
          const issues = selectable
            ? [
                ...usedRows.flatMap((listing) => listingCompatibility(part, listing, picks)),
                ...(newListing ? listingCompatibility(part, newListing, picks) : []),
              ].filter((note, index, list) => list.findIndex((item) => item.text === note.text) === index)
            : [];
          const blocked = issues.some((note) => note.level === "block");

          return (
            <article className={`unified-card ${blocked ? "bad" : ""}`} key={card.id}>
              <CardPhoto card={card} part={part} />
              <h3>{card.title}</h3>
              <div className="price-rows">
                {usedRows.map((listing) => {
                  const count = card.listings.filter((item) => item.source === listing.source).length;
                  const marketplace = listing.source === "facebook";
                  if (!selectable) {
                    return (
                      <a
                        className={`price-row price-row-store price-row-used ${marketplace ? "store-logo-marketplace" : "store-logo-olx"}`}
                        key={listing.id}
                        href={listing.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <div className="price-row-source">
                          <span className="price-row-logo">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={marketplace ? "/sources/facebook.svg" : "/sources/olx.svg"} alt="" />
                          </span>
                          <span>
                            {marketplace ? "Marketplace" : "OLX"}
                            {count > 1 ? ` · ${count}` : ""}
                          </span>
                        </div>
                        <b>{listing.priceLabel}</b>
                        <span className="price-row-go">Abrir</span>
                      </a>
                    );
                  }
                  return (
                    <div
                      className={`price-row price-row-store price-row-used ${marketplace ? "store-logo-marketplace" : "store-logo-olx"}`}
                      key={listing.id}
                    >
                      <div className="price-row-source">
                        <span className="price-row-logo">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={marketplace ? "/sources/facebook.svg" : "/sources/olx.svg"} alt="" />
                        </span>
                        <span>
                          {marketplace ? "Marketplace" : "OLX"}
                          {count > 1 ? ` · ${count}` : ""}
                        </span>
                      </div>
                      <b>{listing.priceLabel}</b>
                      <div className="price-row-used-go">
                        <button className="price-row-go" type="button" onClick={() => onChoose?.(listing)}>
                          {confirmId === listing.id ? "Confirmar" : "Escolher"}
                        </button>
                        <a className="price-row-go" href={listing.url} target="_blank" rel="noreferrer">
                          Abrir
                        </a>
                      </div>
                    </div>
                  );
                })}
                {stores.map((store) => (
                  <a
                    className={`price-row price-row-store store-logo-${store.id}`}
                    key={store.id}
                    href={store.url}
                    target="_blank"
                    rel="noreferrer sponsored"
                  >
                    <div className="price-row-source">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={STORE_LOGO[store.id]} alt="" />
                      <span>{store.name}</span>
                    </div>
                    <b>{store.price != null ? money(store.price) : "Ver loja"}</b>
                    <span className="price-row-go">Abrir</span>
                  </a>
                ))}
              </div>
              {issues
                .filter((note) => note.level === "block")
                .map((note) => (
                  <p key={note.text} className={`compat ${note.level}`}>
                    {note.text}
                  </p>
                ))}
              {selectable && (usedRows.some((listing) => confirmId === listing.id) || (newListing && confirmId === newListing.id)) ? (
                <p className="compat block">Esse anúncio parece incompatível. Clica de novo só se o vendedor confirmar.</p>
              ) : null}
              {selectable && card.offer ? (
                <button
                  className="btn btn-yellow btn-sm unified-choose-new"
                  type="button"
                  onClick={() => onChoose?.(offerToListing(card.offer!))}
                >
                  {newListing && confirmId === newListing.id ? "Confirmar nova" : "Escolher a mais barata nova"}
                </button>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}
