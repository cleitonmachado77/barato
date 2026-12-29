"use client";

import { useEffect, useRef } from "react";
import { ADSENSE_CLIENT } from "@/lib/ads";

declare global {
  interface Window {
    adsbygoogle?: Record<string, unknown>[];
  }
}

export function AdSlot({ slot }: { slot: string }) {
  const ref = useRef<HTMLModElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const push = () => {
      if (el.offsetWidth < 120 || el.dataset.pushed || el.getAttribute("data-adsbygoogle-status")) return;
      el.dataset.pushed = "1";
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        delete el.dataset.pushed;
      }
    };

    push();
    const observer = new ResizeObserver(push);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <aside className="ad-slot" aria-label="Publicidade">
      <p className="ad-label">Publicidade</p>
      <ins
        ref={ref}
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format="horizontal"
        data-full-width-responsive="true"
        suppressHydrationWarning
      />
    </aside>
  );
}
