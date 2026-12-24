import type { Listing, SortMode } from "./types";

export function listedAt(value: string | null) {
  if (!value) return 0;
  const time = Date.parse(value);
  return Number.isNaN(time) ? 0 : time;
}

export function listedLabel(value: string | null) {
  const time = listedAt(value);
  if (!time) return null;
  const days = Math.floor((Date.now() - time) / 86400000);
  if (days <= 0) return "hoje";
  if (days === 1) return "ontem";
  if (days < 30) return `há ${days} dias`;
  return new Date(time).toLocaleDateString("pt-BR");
}

function recencyBand(value: string | null) {
  const time = listedAt(value);
  if (!time) return 9999;
  return Math.max(0, Math.floor((Date.now() - time) / 86400000));
}

function distanceOf(listing: Listing) {
  return listing.distanceKm ?? 9999;
}

export function sortListings(listings: Listing[], sort: SortMode) {
  const copy = [...listings];
  copy.sort((a, b) => {
    if (sort === "price_asc") return (a.price ?? 9e9) - (b.price ?? 9e9);
    if (sort === "price_desc") return (b.price ?? -1) - (a.price ?? -1);
    if (sort === "distance") {
      const gap = distanceOf(a) - distanceOf(b);
      if (gap !== 0) return gap;
      return listedAt(b.createdAt) - listedAt(a.createdAt);
    }
    const newer = recencyBand(a.createdAt) - recencyBand(b.createdAt);
    if (newer !== 0) return newer;
    const closer = distanceOf(a) - distanceOf(b);
    if (closer !== 0) return closer;
    return listedAt(b.createdAt) - listedAt(a.createdAt);
  });
  return copy;
}
