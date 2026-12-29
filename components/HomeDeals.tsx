import { checkedAtLabel } from "@/lib/checkedAt";
import { loadHomeDeals } from "@/lib/homeDeals";

export function HomeDealsFallback() {
  return (
    <div className="deal-grid" aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="deal-card deal-card-skel" />
      ))}
    </div>
  );
}

export async function HomeDeals() {
  const deals = await loadHomeDeals();

  if (!deals.length) {
    return (
      <p className="home-lead">
        As ofertas das lojas entram aqui assim que os preços novos estiverem disponíveis.
      </p>
    );
  }

  return (
    <>
      <p className="home-lead">
        Promoções encontradas nas lojas em {checkedAtLabel(deals[0].checkedAt)}. Preços sem frete e sujeitos a
        mudança.
      </p>
      <div className="deal-grid">
        {deals.map((deal) => (
          <a
            key={deal.id}
            className="deal-card"
            href={deal.url}
            target="_blank"
            rel={deal.affiliate ? "noreferrer sponsored" : "noreferrer"}
          >
            {deal.discountPct >= 5 ? <em className="deal-badge">-{deal.discountPct}%</em> : null}
            {deal.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={deal.image} alt="" referrerPolicy="no-referrer" />
            ) : (
              <span className="deal-photo-ph" />
            )}
            <small>
              {deal.partName} · {deal.storeName} · Novo
            </small>
            <b>{deal.title}</b>
            <span className="deal-price">{deal.priceLabel}</span>
            {deal.oldPriceLabel && deal.discountPct >= 5 ? (
              <span className="deal-saving">
                <s>{deal.oldPriceLabel}</s>
                {deal.savingsLabel ? <strong>Economize {deal.savingsLabel}</strong> : null}
              </span>
            ) : null}
            {deal.store === "kabum" && deal.discountPct >= 5 ? (
              <small>Oferta válida enquanto durarem os estoques.</small>
            ) : null}
            <span className="deal-cta">
              Ver oferta {deal.store === "mercadolivre" ? "no" : "na"} {deal.storeName}
            </span>
          </a>
        ))}
      </div>
    </>
  );
}
