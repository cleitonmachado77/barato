"use client";

import { useEffect, useState } from "react";
import { AdSlot } from "@/components/AdSlot";
import { ADSENSE_SLOT_FAIXA, ADSENSE_SLOT_LATERAL, ADSENSE_SLOT_LATERAL_ESQ } from "@/lib/ads";

export function AdRails({ children }: { children: React.ReactNode }) {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const update = () => setWidth(window.innerWidth);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const showLeft = width >= 1760;
  const showRight = width >= 1280;
  const showBanner = width > 0 && width < 1280;

  return (
    <div className="ad-page">
      {showLeft ? (
        <aside className="ad-rail ad-rail-left" aria-label="Publicidade">
          <p className="ad-label">Publicidade</p>
          <AdSlot slot={ADSENSE_SLOT_LATERAL_ESQ} format="vertical" />
        </aside>
      ) : null}
      <div className="ad-main">{children}</div>
      {showRight ? (
        <aside className="ad-rail ad-rail-right" aria-label="Publicidade">
          <p className="ad-label">Publicidade</p>
          <AdSlot slot={ADSENSE_SLOT_LATERAL} format="vertical" />
        </aside>
      ) : null}
      {showBanner ? (
        <div className="ad-banner" aria-label="Publicidade">
          <p className="ad-label">Publicidade</p>
          <AdSlot slot={ADSENSE_SLOT_FAIXA} format="horizontal" />
        </div>
      ) : null}
    </div>
  );
}
