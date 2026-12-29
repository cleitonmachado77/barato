"use client";

import { useMemo, useState } from "react";
import { PartFigure } from "@/components/PartFigure";
import type { NewOffer, PartId, StoreId, StoreLink } from "@/lib/types";

const STORE_LOGO: Record<StoreId, string> = {
  kabum: "/stores/kabum.svg",
  pichau: "/stores/pichau.png",
  terabyte: "/stores/terabyte.png",
  amazon: "/stores/amazon.svg",
  mercadolivre: "/stores/mercadolivre.png",
  shopee: "/stores/shopee.svg",
};

const STORES: Array<{ id: StoreId; name: string }> = [
  { id: "kabum", name: "KaBuM" },
  { id: "mercadolivre", name: "Mercado Livre" },
  { id: "amazon", name: "Amazon" },
  { id: "shopee", name: "Shopee" },
];

type OfferSort = "price_asc" | "price_desc";

function money(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function offerPrice(offer: NewOffer, store: "all" | StoreId) {
  if (store === "all") return offer.price;
  return offer.stores.find((item) => item.id === store)?.price ?? null;
}

export function offerToListing(offer: NewOffer, chosen?: StoreLink) {
  const priced = [...offer.stores].filter((store) => store.price != null).sort((a, b) => (a.price || 0) - (b.price || 0));
  const primary = chosen || priced[0] || offer.stores[0];
  return {
    id: chosen ? `${offer.id}:${chosen.id}` : offer.id,
    source: "new" as const,
    title: offer.variant && primary?.title ? primary.title : offer.title,
    price: primary?.price ?? offer.price,
    priceLabel: primary?.priceLabel || offer.priceLabel,
    image: offer.image,
    url: primary?.url || "#",
    city: "Loja online",
    state: null,
    district: priced.map((store) => store.name).join(" · ") || offer.stores.map((store) => store.name).join(" · "),
    createdAt: null,
    distanceKm: null,
    condition: "Novo",
    seller: primary?.name || null,
    delivery: true,
  };
}

export function NewOffers({
  part,
  offers,
  loading,
  onChoose,
  fallbackPhoto = true,
}: {
  part: PartId;
  offers: NewOffer[];
  loading?: boolean;
  onChoose?: (offer: NewOffer) => void;
  fallbackPhoto?: boolean;
}) {
  const [store, setStore] = useState<"all" | StoreId>("all");
  const [sort, setSort] = useState<OfferSort>("price_asc");

  const visible = useMemo(() => {
    const list = offers.filter((offer) => (store === "all" ? true : offer.stores.some((item) => item.id === store)));
    return [...list].sort((a, b) => {
      const pa = offerPrice(a, store);
      const pb = offerPrice(b, store);
      if (pa == null && pb == null) return 0;
      if (pa == null) return 1;
      if (pb == null) return -1;
      return sort === "price_asc" ? pa - pb : pb - pa;
    });
  }, [offers, store, sort]);

  return (
    <aside className="offers-col">
      <div className="offers-head">
        <div className="col-label">Produtos novos e ofertas</div>
        <div className="offers-filters">
          <button type="button" className={`chip ${store === "all" ? "on" : ""}`} onClick={() => setStore("all")}>
            Todas
          </button>
          {STORES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`chip ${store === item.id ? "on" : ""}`}
              onClick={() => setStore(item.id)}
            >
              {item.name}
            </button>
          ))}
          <select value={sort} onChange={(e) => setSort(e.target.value as OfferSort)} aria-label="Ordenar ofertas novas">
            <option value="price_asc">Mais barato</option>
            <option value="price_desc">Mais caro</option>
          </select>
        </div>
      </div>
      {loading && <div className="loading">Comparando preços nas lojas...</div>}
      {!loading && visible.length === 0 && (
        <div className="empty">Nenhuma opção nova para os anúncios dessa busca.</div>
      )}
      <div className="offers">
        {visible.map((offer) => {
          const price = offerPrice(offer, store);
          const cheaper = price != null && offer.usedPrice != null && price < offer.usedPrice;
          const stores =
            store === "all"
              ? [...offer.stores].filter((item) => item.price != null).sort((a, b) => {
                  if (a.price == null && b.price == null) return 0;
                  if (a.price == null) return 1;
                  if (b.price == null) return -1;
                  return a.price - b.price;
                })
              : offer.stores.filter((item) => item.id === store);
          return (
            <article className="offer" key={offer.id}>
              {offer.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="offer-photo" src={offer.image} alt="" />
              ) : fallbackPhoto ? (
                <PartFigure part={part} alt={offer.title} size={104} />
              ) : (
                <div className="offer-photo ph" />
              )}
              <div>
                <h3>{offer.title}</h3>
                {offer.usedPriceLabel ? <div className="offer-used">Usado a partir de {offer.usedPriceLabel}</div> : null}
                <div className="price">{price != null ? (store === "all" ? `A partir de ${money(price)}` : money(price)) : "Ver preço na loja"}</div>
                {cheaper ? <div className="offer-save">Mais barato que o usado</div> : null}
                <div className="store-links">
                  {stores.map((item) => (
                    <a
                      key={item.id}
                      className={`store-logo store-logo-${item.id}`}
                      href={item.url}
                      target="_blank"
                      rel="noreferrer sponsored"
                      aria-label={item.priceLabel ? `${item.name} ${item.priceLabel}` : item.name}
                      title={item.priceLabel ? `${item.name} · ${item.priceLabel}` : item.name}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={STORE_LOGO[item.id]} alt="" />
                      {item.priceLabel ? <small>{item.priceLabel}</small> : null}
                    </a>
                  ))}
                </div>
              </div>
              {onChoose ? (
                <div className="listing-actions">
                  <button className="btn btn-yellow btn-sm" type="button" onClick={() => onChoose(offer)}>
                    Escolher nova
                  </button>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </aside>
  );
}
