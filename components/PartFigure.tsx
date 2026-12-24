import type { PartId } from "@/lib/types";

const SRC: Record<PartId | "pc", string> = {
  cpu: "/parts/cpu.jpg",
  motherboard: "/parts/motherboard.jpg",
  ram: "/parts/ram.jpg",
  gpu: "/parts/gpu.jpg",
  storage: "/parts/storage.jpg",
  psu: "/parts/psu.jpg",
  case: "/parts/case.jpg",
  cooler: "/parts/cooler.jpg",
  pc: "/parts/pc.jpg",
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
