"use client";

import { useEffect, useRef } from "react";
import { ADSENSE_CLIENT } from "@/lib/ads";

type AdSlotProps = {
  slot: string;
  format?: "auto" | "vertical" | "horizontal";
  className?: string;
};

declare global {
  interface Window {
    adsbygoogle?: Record<string, unknown>[];
  }
}

export function AdSlot({ slot, format = "auto", className }: AdSlotProps) {
  const ref = useRef<HTMLModElement>(null);
  const pushed = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const tryPush = () => {
      if (pushed.current) return;
      if (el.offsetWidth < 120 || el.offsetHeight < 50) return;
      if (el.getAttribute("data-adsbygoogle-status")) {
        pushed.current = true;
        return;
      }
      pushed.current = true;
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        pushed.current = false;
      }
    };

    tryPush();
    const observer = new ResizeObserver(tryPush);
    observer.observe(el);
    const timer = window.setInterval(() => {
      if (pushed.current) {
        window.clearInterval(timer);
        return;
      }
      tryPush();
    }, 500);
    const stop = window.setTimeout(() => window.clearInterval(timer), 8000);

    return () => {
      observer.disconnect();
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, []);

  return (
    <ins
      ref={ref}
      className={`adsbygoogle ${className || ""}`.trim()}
      style={{ display: "block" }}
      data-ad-client={ADSENSE_CLIENT}
      data-ad-slot={slot}
      data-ad-format={format}
      data-full-width-responsive="true"
    />
  );
}
