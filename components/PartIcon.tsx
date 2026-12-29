import type { PartId } from "@/lib/types";

const PATHS: Record<PartId | "pc", string> = {
  cpu: "M6 6h12v12H6V6Zm3 3h6v6H9V9ZM9 3v3m3-3v3m3-3v3M9 18v3m3-3v3m3-3v3M3 9h3m-3 3h3m-3 3h3m12-6h3m-3 3h3m-3 3h3",
  motherboard: "M4 3h16v18H4V3Zm3 3h5v5H7V6Zm8 0v6m2.5-6v6M7 14h10M7 17.5h6",
  ram: "M2.5 7h19v9h-19V7Zm3 3h2.5v3H5.5v-3Zm5.25 0h2.5v3h-2.5v-3ZM16 10h2.5v3H16v-3ZM5 16v2.5m3.5-2.5v2.5m7-2.5v2.5m3.5-2.5v2.5",
  gpu: "M2.5 5v14M2.5 7H21v10H2.5M9 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Zm7 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM7 17v2.5h7V17",
  storage: "M5 3h14v18H5V3Zm7 3.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0 4h.01M8 18h.01M11 18h5",
  psu: "M3 5h18v14H3V5Zm7 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0 4h.01M17 9v2m0 2.5v1.5",
  case: "M6.5 2.5h11v19h-11v-19ZM9 6h6m-6 3h6m-3 7.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z",
  cooler: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 7.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm0 0c-1-2.5 0-4.5 2.5-4.5m-1 6c2.5-1 4.5 0 4.5 2.5m-6-1c1 2.5 0 4.5-2.5 4.5m1-6c-2.5 1-4.5 0-4.5-2.5",
  pc: "M2.5 4.5h13v10h-13v-10ZM9 14.5V18m-3 0h6m6.5-13.5h3v13.5h-3V4.5Zm1.5 3h.01m0 3h.01",
};

export function PartIcon({ part }: { part: PartId | "pc" }) {
  return (
    <svg className="ico part-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[part]} />
    </svg>
  );
}
