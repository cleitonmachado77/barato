export type PartId =
  | "cpu"
  | "motherboard"
  | "ram"
  | "gpu"
  | "storage"
  | "psu"
  | "case"
  | "cooler";

export type Source = "facebook" | "olx" | "new";

export type StoreId = "kabum" | "pichau" | "terabyte" | "amazon" | "mercadolivre" | "shopee";

export type SortMode = "distance" | "price_asc" | "price_desc" | "newest";

export interface City {
  name: string;
  uf: string;
  state: string;
  lat: number;
  lng: number;
  facebook: string;
  olxPath: string;
}

export interface Place {
  city: string;
  uf: string;
  state: string;
  lat: number;
  lng: number;
  facebook: string;
  olxPath: string;
  label: string;
}

export interface Listing {
  id: string;
  source: Source;
  title: string;
  price: number | null;
  priceLabel: string;
  image: string | null;
  url: string;
  city: string | null;
  state: string | null;
  district: string | null;
  createdAt: string | null;
  distanceKm: number | null;
  condition: string | null;
  seller: string | null;
  delivery: boolean;
}

export interface SearchResponse {
  listings: Listing[];
  query: string;
  place: Place;
  radiusKm: number;
  sources: {
    facebook: { ok: boolean; count: number; error?: string };
    olx: { ok: boolean; count: number; error?: string };
  };
  cached: boolean;
}

export interface StoreLink {
  id: StoreId;
  name: string;
  url: string;
  affiliate: boolean;
  price?: number | null;
  priceLabel?: string;
  title?: string;
  image?: string | null;
}

export interface NewOffer {
  id: string;
  title: string;
  query: string;
  price: number | null;
  priceLabel: string;
  image: string | null;
  stores: StoreLink[];
  usedPrice?: number | null;
  usedPriceLabel?: string;
  cheapestStore?: StoreId | null;
  modelKey?: string;
  variant?: boolean;
}

export interface OffersResponse {
  offers: NewOffer[];
  query: string;
  part: PartId | null;
  correctedQuery?: string;
  partial?: boolean;
}

export interface Specs {
  socket?: string;
  ramType?: string;
  watts?: number;
  tdp?: number;
  formFactor?: string;
  igpu?: boolean;
}

export interface BuildPick {
  part: PartId;
  listing: Listing;
  specs: Specs;
}

export interface CompatNote {
  level: "ok" | "warn" | "block";
  text: string;
}
