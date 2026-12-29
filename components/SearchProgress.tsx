"use client";

import { useEffect, useState } from "react";

const STORE_STEPS = [
  { id: "kabum", name: "KaBuM", logo: "/stores/kabum.svg" },
  { id: "mercadolivre", name: "Mercado Livre", logo: "/stores/mercadolivre.png" },
  { id: "amazon", name: "Amazon", logo: "/stores/amazon.svg" },
  { id: "shopee", name: "Shopee", logo: "/stores/shopee.svg" },
] as const;

type StepState = "done" | "active" | "pending";

export function SearchProgress({
  placeLabel,
  listingsDone,
  offersDone = false,
  only,
}: {
  placeLabel: string;
  listingsDone: boolean;
  offersDone?: boolean;
  only?: "used" | "new";
}) {
  const [progress, setProgress] = useState(6);

  // A barra anda até perto do fim e só "completa" quando os resultados
  // substituem esta tela, ao final de todas as buscas.
  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((value) => {
        const cap = !only && (listingsDone || offersDone) ? 94 : 80;
        if (value >= cap) return value;
        return Math.min(cap, value + (cap - value) * 0.05 + 0.3);
      });
    }, 140);
    return () => clearInterval(timer);
  }, [listingsDone, offersDone, only]);

  const steps: Array<{ id: string; name: string; logo: string | null; state: StepState }> = [
    ...(only === "new"
      ? []
      : [
          {
            id: "usados",
            name: `Anúncios usados perto de ${placeLabel}`,
            logo: null,
            state: (listingsDone ? "done" : "active") as StepState,
          },
        ]),
    // As lojas são consultadas ao mesmo tempo.
    ...(only === "used" ? [] : STORE_STEPS).map((store) => ({
      id: store.id,
      name: store.name,
      logo: store.logo as string | null,
      state: (offersDone ? "done" : "active") as StepState,
    })),
  ];

  return (
    <div className="search-progress" role="status" aria-live="polite">
      <div className="search-progress-title">Buscando preços…</div>
      <p className="search-progress-sub">
        {only === "used"
          ? "Os resultados aparecem assim que os anúncios forem encontrados."
          : "Os resultados aparecem assim que as primeiras lojas responderem."}
      </p>
      <div className="search-progress-track" aria-hidden="true">
        <span className="search-progress-fill" style={{ width: `${Math.round(progress)}%` }} />
      </div>
      <div className="search-progress-percent">{Math.round(progress)}%</div>
      <ul className="search-progress-steps">
        {steps.map((step) => (
          <li key={step.id} className={`search-step is-${step.state}`}>
            <span className="search-step-icon">
              {step.state === "done" ? (
                "✓"
              ) : step.state === "active" ? (
                <span className="search-spinner" aria-hidden="true" />
              ) : (
                "•"
              )}
            </span>
            {step.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={step.logo} alt="" />
            ) : null}
            <span className="search-step-name">{step.name}</span>
            <span className="search-step-status">
              {step.state === "done" ? "Concluído" : step.state === "active" ? "Buscando…" : "Na fila"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
