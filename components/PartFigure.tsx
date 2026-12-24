import type { PartId } from "@/lib/types";

const SRC: Record<PartId | "pc", string> = {
  cpu: "/parts/cpu.svg",
  motherboard: "/parts/motherboard.svg",
  ram: "/parts/ram.svg",
  gpu: "/parts/gpu.svg",
  storage: "/parts/storage.svg",
  psu: "/parts/psu.svg",
  case: "/parts/case.svg",
  cooler: "/parts/cooler.svg",
  pc: "/parts/pc.svg",
};

export function PartFigure({
  part,
  alt,
  size = 88,
}: {
  part: PartId | "pc";
  alt: string;
  size?: number;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="part-figure" src={SRC[part]} alt={alt} width={size} height={size} />
  );
}
