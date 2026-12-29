"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { PartFigure } from "@/components/PartFigure";
import { SearchProgress } from "@/components/SearchProgress";
import { offerToListing } from "@/components/NewOffers";
import { cardBestPrice, cheapestBySource, sortUnified, unifyResults, type UnifiedCard } from "@/lib/unifyResults";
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

// Fase 4 — facetas derivadas dos próprios resultados (marca e faixa de
// preço), sem precisar de cadastro prévio de atributos.
const BRAND_PATTERNS: Array<[string, RegExp]> = [
  ["AMD", /ryzen|radeon|\brx\s|amd/i],
  ["Intel", /intel|core\s*i|core ultra|\barc\s/i],
  ["NVIDIA", /nvidia|geforce|\brtx\b|\bgtx\b/i],
  ["Samsung", /samsung/i],
  ["Kingston", /kingston/i],
  ["Corsair", /corsair/i],
  ["WD", /western|\bwd\b/i],
  ["Seagate", /seagate/i],
  ["ASUS", /asus/i],
  ["MSI", /msi/i],
  ["Gigabyte", /gigabyte/i],
  ["XPG", /xpg/i],
  ["ADATA", /adata/i],
];

function brandOf(title: string) {
  return BRAND_PATTERNS.find(([, pattern]) => pattern.test(title))?.[0] || null;
}

const PRICE_BANDS: Array<{ id: string; label: string; test: (price: number) => boolean }> = [
  { id: "all", label: "Qualquer preço", test: () => true },
  { id: "ate500", label: "Até R$ 500", test: (price) => price <= 500 },
  { id: "500a1200", label: "R$ 500 a R$ 1.200", test: (price) => price > 500 && price <= 1200 },
  { id: "1200a2500", label: "R$ 1.200 a R$ 2.500", test: (price) => price > 1200 && price <= 2500 },
  { id: "acima2500", label: "Acima de R$ 2.500", test: (price) => price > 2500 },
];

function storeRows(offer: NewOffer | null): StoreLink[] {
  if (!offer) return [];
  // Loja sem preço não aparece: nada de linha só com "Ver loja".
  return [...offer.stores]
    .filter((store) => store.price != null)
    .sort((a, b) => {
    if (a.price == null && b.price == null) return 0;
    if (a.price == null) return 1;
    if (b.price == null) return -1;
    return a.price - b.price;
  });
}

function CardPhoto({ card, part }: { card: UnifiedCard; part: PartId | null }) {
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
        {part ? (
          <PartFigure part={part} alt={card.title} size={160} />
        ) : (
          <span className="unified-photo-empty">
            <Icon name="search" />
            Sem foto
          </span>
        )}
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
  only,
}: {
  part: PartId | null;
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
  only?: "used" | "new";
}) {
  const cards = sortUnified(
    unifyResults(part, listings, offers).filter((card) => {
      if (source === "all") return true;
      return card.listings.some((item) => item.source === source) || Boolean(card.offer);
    }),
    sort,
    true,
  );

  const [brand, setBrand] = useState("all");
  const [band, setBand] = useState("all");
  const signature = cards.map((card) => card.id).join("|");
  useEffect(() => {
    setBrand("all");
    setBand("all");
  }, [signature]);

  const brands = [...new Set(cards.map((card) => brandOf(card.title)).filter((item): item is string => Boolean(item)))];
  const bandTest = PRICE_BANDS.find((item) => item.id === band) || PRICE_BANDS[0];
  const visibleCards = cards.filter((card) => {
    if (brand !== "all" && brandOf(card.title) !== brand) return false;
    if (band !== "all") {
      const price = cardBestPrice(card);
      if (price == null || !bandTest.test(price)) return false;
    }
    return true;
  });

  const busy = Boolean((loading || offersLoading) && !offers.length);

  return (
    <div className="unified-board">
      {busy && <SearchProgress placeLabel={placeLabel} listingsDone={!loading} offersDone={!offersLoading} only={only} />}
      {!busy && cards.length === 0 && (
        <div className="empty">Nada nesse filtro. Tenta outro termo ou aumenta o raio.</div>
      )}
      {!busy && cards.length > 1 && (
        <div className="facet-bar">
          {brands.length >= 2 && (
            <div className="chips">
              <button type="button" className={`chip ${brand === "all" ? "on" : ""}`} onClick={() => setBrand("all")}>
                Todas as marcas
              </button>
              {brands.map((item) => (
                <button
                  type="button"
                  key={item}
                  className={`chip ${brand === item ? "on" : ""}`}
                  onClick={() => setBrand(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          )}
          <label className="field facet-price">
            <span>Faixa de preço</span>
            <select value={band} onChange={(event) => setBand(event.target.value)} aria-label="Faixa de preço">
              {PRICE_BANDS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {!busy && cards.length > 0 && visibleCards.length === 0 && (
        <div className="empty">Nada nessa marca/faixa. Limpa os filtros para ver tudo.</div>
      )}
      {!busy && (
      <div className="unified-grid">
        {visibleCards.map((card) => {
          const marketplace = cheapestBySource(card.listings, "facebook");
          const olx = cheapestBySource(card.listings, "olx");
          const usedRows = [marketplace, olx].filter((item): item is Listing => Boolean(item));
          const stores = storeRows(card.offer);
          const newListing = card.offer ? offerToListing(card.offer) : null;
          const storeListings = selectable && card.offer ? stores.map((store) => offerToListing(card.offer!, store)) : [];
          const issues = selectable && part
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
                {stores.map((store, index) => {
                  const listing = storeListings[index];
                  if (listing) {
                    return (
                      <div className={`price-row price-row-store store-logo-${store.id}`} key={store.id}>
                        <div className="price-row-source">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={STORE_LOGO[store.id]} alt="" />
                          <span>{store.name}</span>
                        </div>
                        <b>{money(store.price ?? 0)}</b>
                        <div className="price-row-used-go">
                          <button
                            className="price-row-go"
                            type="button"
                            aria-label={`${confirmId === listing.id ? "Confirmar" : "Escolher"} ${card.title} em ${store.name}`}
                            onClick={() => onChoose?.(listing)}
                          >
                            {confirmId === listing.id ? "Confirmar" : "Escolher"}
                          </button>
                          <a className="price-row-go" href={store.url} target="_blank" rel="noreferrer sponsored">
                            Abrir
                          </a>
                        </div>
                      </div>
                    );
                  }
                  return (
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
                  );
                })}
              </div>
              {issues
                .filter((note) => note.level === "block")
                .map((note) => (
                  <p key={note.text} className={`compat ${note.level}`}>
                    {note.text}
                  </p>
                ))}
              {selectable && [...usedRows, ...storeListings].some((listing) => confirmId === listing.id) ? (
                <p className="compat block">Esse anúncio parece incompatível. Clica de novo só se o vendedor confirmar.</p>
              ) : null}
            </article>
          );
        })}
      </div>
      )}
    </div>
  );
}
