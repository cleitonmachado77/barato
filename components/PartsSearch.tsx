"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AdRails } from "@/components/AdRails";
import { Header } from "@/components/Header";
import { Icon } from "@/components/Icon";
import { NewOffers } from "@/components/NewOffers";
import { SiteFooter } from "@/components/SiteFooter";
import { SourceBadge } from "@/components/SourceBadge";
import { CITIES, findCity, fold, matchCities, resolveCity, toPlace } from "@/lib/cities";
import { locateErrorMessage, locatePlace } from "@/lib/locate";
import { PART_PAGE_BY_ID, PART_PAGES } from "@/lib/partPages";
import { guessPartFromQuery, PARTS } from "@/lib/parts";
import { listedLabel, sortListings } from "@/lib/sort";
import type { City, NewOffer, OffersResponse, PartId, Place, SearchResponse, SortMode } from "@/lib/types";

const STORAGE = "pcpobre-build-v1";

type Saved = {
  place?: Place;
  radiusKm?: number;
  picks?: unknown;
  started?: boolean;
};

function citySlug(name: string) {
  return fold(name).replace(/\s+/g, "-");
}

function cityFromParam(value: string | null) {
  if (!value) return null;
  const raw = value.replace(/-/g, " ");
  return resolveCity(raw) || findCity(raw) || null;
}

export function PartsSearch({
  initialPart = "cpu",
  heading,
  intro,
  categoryNav = false,
}: {
  initialPart?: PartId;
  heading: string;
  intro: string;
  categoryNav?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const startPart = PARTS.find((item) => item.id === initialPart) || PARTS[0];
  const urlCity = cityFromParam(searchParams.get("cidade"));
  const urlQuery = searchParams.get("q");
  const urlPartId =
    (searchParams.get("peca") as PartId | null) ||
    (urlQuery ? guessPartFromQuery(urlQuery) : initialPart);
  const urlPart = PARTS.find((item) => item.id === urlPartId) || startPart;
  const urlRadius = Number(searchParams.get("raio"));

  const [place, setPlace] = useState<Place>(urlCity ? toPlace(urlCity) : toPlace(CITIES[0]));
  const [cityDraft, setCityDraft] = useState(urlCity?.name || CITIES[0].name);
  const [cityOpen, setCityOpen] = useState(false);
  const [cityHi, setCityHi] = useState(0);
  const [cityError, setCityError] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [radiusKm, setRadiusKm] = useState([10, 20, 40, 65, 100, 150].includes(urlRadius) ? urlRadius : 40);
  const [ready, setReady] = useState(false);
  const [partId, setPartId] = useState<PartId>(urlPart.id);
  const [query, setQuery] = useState(urlQuery || urlPart.query);
  const [locEdit, setLocEdit] = useState(false);
  const [sort, setSort] = useState<SortMode>("newest");
  const [maxPrice, setMaxPrice] = useState("");
  const [source, setSource] = useState<"all" | "facebook" | "olx">("all");
  const [board, setBoard] = useState<"used" | "new">("used");
  const [loading, setLoading] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [offers, setOffers] = useState<NewOffer[]>([]);
  const [offersLoading, setOffersLoading] = useState(false);
  const cityDraftRef = useRef(cityDraft);
  const cityInputRef = useRef<HTMLInputElement>(null);
  const writtenUrl = useRef<string | null>(null);
  const queryRef = useRef(query);
  const partIdRef = useRef(partId);
  const readyRef = useRef(ready);
  cityDraftRef.current = cityDraft;
  queryRef.current = query;
  partIdRef.current = partId;
  readyRef.current = ready;

  const part = PARTS.find((item) => item.id === partId) || PARTS[0];
  const orderedListings = sortListings(data?.listings || [], sort);
  const cityMatches = useMemo(() => matchCities(cityDraft), [cityDraft]);

  function writeUrl(nextPlace: Place, nextPart: PartId, nextQuery: string, nextRadius: number) {
    const params = new URLSearchParams();
    params.set("cidade", citySlug(nextPlace.city));
    if (!categoryNav) params.set("peca", nextPart);
    params.set("q", nextQuery);
    if (nextRadius !== 40) params.set("raio", String(nextRadius));
    const path = categoryNav ? `/pecas/${PART_PAGE_BY_ID[nextPart].slug}` : "/pecas";
    writtenUrl.current = params.toString();
    router.replace(`${path}?${params.toString()}`, { scroll: false });
  }

  useEffect(() => {
    const stamp = searchParams.toString();
    const nextCity = cityFromParam(searchParams.get("cidade"));
    const nextQueryParam = searchParams.get("q");
    const nextPartId =
      (searchParams.get("peca") as PartId | null) ||
      (nextQueryParam ? guessPartFromQuery(nextQueryParam) : initialPart);
    const nextPart = PARTS.find((item) => item.id === nextPartId) || startPart;
    const nextRadius = Number(searchParams.get("raio"));

    if (!hydrated) {
      try {
        const raw = localStorage.getItem(STORAGE);
        if (raw) {
          const saved = JSON.parse(raw) as Saved;
          if (!nextCity && saved.place) {
            setPlace(saved.place);
            setCityDraft(saved.place.city);
          }
          if (!searchParams.get("raio") && saved.radiusKm) setRadiusKm(saved.radiusKm);
        }
      } catch {
        /* ignore */
      }
    }

    if (hydrated && writtenUrl.current === stamp) return;

    if (nextCity) {
      setPlace(toPlace(nextCity));
      setCityDraft(nextCity.name);
    }
    const nextQuery = nextQueryParam || nextPart.query;
    const queryChanged = nextQuery !== queryRef.current;
    const partChanged = nextPart.id !== partIdRef.current;
    setPartId(nextPart.id);
    setQuery(nextQuery);
    if ([10, 20, 40, 65, 100, 150].includes(nextRadius)) setRadiusKm(nextRadius);
    if (nextCity || nextQueryParam || searchParams.get("peca") || categoryNav) {
      setReady(Boolean(nextCity) || categoryNav || Boolean(nextQueryParam));
    }
    setHydrated(true);
    if (hydrated && readyRef.current && queryChanged && !partChanged) {
      void search(nextQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const raw = localStorage.getItem(STORAGE);
      const saved = raw ? (JSON.parse(raw) as Saved) : {};
      localStorage.setItem(STORAGE, JSON.stringify({ ...saved, place, radiusKm }));
    } catch {
      /* ignore */
    }
  }, [hydrated, place, radiusKm]);

  async function locate() {
    setGeoLoading(true);
    setError("");
    try {
      const json = await locatePlace();
      setPlace(json);
      setCityDraft(json.city);
      setCityOpen(false);
      setCityError("");
    } catch (error) {
      setError(locateErrorMessage(error));
    } finally {
      setGeoLoading(false);
    }
  }

  function pickCity(city: City) {
    setPlace(toPlace(city));
    setCityDraft(city.name);
    setCityOpen(false);
    setCityError("");
  }

  function applyCity(raw = cityDraft, loose = false) {
    const found = resolveCity(raw);
    if (found && (loose || fold(raw) === fold(found.name) || fold(raw).length >= 3)) {
      pickCity(found);
      return found;
    }
    return null;
  }

  async function search(nextQuery = query) {
    setLoading(true);
    setOffersLoading(true);
    setOffers([]);
    setData(null);
    setError("");
    let listings: SearchResponse["listings"] = [];
    try {
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          part: part.id,
          city: place.city,
          uf: place.uf,
          state: place.state,
          lat: place.lat,
          lng: place.lng,
          radiusKm,
          query: nextQuery,
          maxPrice: maxPrice ? Number(maxPrice) : undefined,
          sort,
          sources: source === "all" ? ["facebook", "olx"] : [source],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Busca falhou");
      const data = json as SearchResponse;
      listings = data.listings || [];
      setData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Busca falhou");
      setData(null);
    } finally {
      setLoading(false);
    }
    try {
      const res = await fetch("/api/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          part: part.id,
          query: nextQuery,
          listings: listings.map((item) => ({ title: item.title, price: item.price })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Ofertas falharam");
      setOffers((json as OffersResponse).offers || []);
    } catch {
      setOffers([]);
    } finally {
      setOffersLoading(false);
    }
  }

  useEffect(() => {
    if (!hydrated || !ready) return;
    writeUrl(place, part.id, query, radiusKm);
    void search(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, ready, part.id, place.label, radiusKm, source]);

  function choosePart(id: PartId) {
    const next = PARTS.find((item) => item.id === id) || PARTS[0];
    setPartId(next.id);
    setQuery(next.query);
    setData(null);
    setOffers([]);
    if (categoryNav) {
      const params = new URLSearchParams();
      params.set("cidade", citySlug(place.city));
      params.set("q", next.query);
      if (radiusKm !== 40) params.set("raio", String(radiusKm));
      router.push(`/pecas/${PART_PAGE_BY_ID[next.id].slug}?${params.toString()}`);
    }
  }

  function startSearch() {
    const found = applyCity(cityDraft, true);
    if (!found) {
      setCityError("Escolhe uma cidade da lista pra buscar as peças.");
      setCityOpen(true);
      return;
    }
    setReady(true);
    setLocEdit(false);
  }

  return (
    <AdRails>
      <div className="shell">
        <Header />
        <div className="wrap parts-page">
          <header className="page-intro">
            <h1>{heading}</h1>
            <p>{intro}</p>
            <nav className="part-links" aria-label="Peças">
              {PART_PAGES.map((item) => (
                <Link key={item.slug} href={`/pecas/${item.slug}`}>
                  {PARTS.find((partItem) => partItem.id === item.id)?.name}
                </Link>
              ))}
            </nav>
          </header>
          <div className={`loc-panel ${ready && !locEdit ? "is-compact" : ""}`}>
            {ready && !locEdit ? (
              <div className="loc-compact">
                <p>
                  <Icon name="pin" />
                  {place.label} · {radiusKm} km
                </p>
                <button className="btn btn-sm" type="button" onClick={() => setLocEdit(true)}>
                  Alterar
                </button>
              </div>
            ) : (
            <>
            <div className="panel-kicker">Localização</div>
            <div className="loc-box">
              <div className="city-field field">
                <span>Cidade</span>
                <input
                  ref={cityInputRef}
                  value={cityDraft}
                  disabled={!hydrated}
                  autoComplete="off"
                  spellCheck={false}
                  role="combobox"
                  aria-expanded={cityOpen}
                  aria-controls="city-suggest-parts"
                  aria-autocomplete="list"
                  placeholder="Sua cidade"
                  onFocus={() => {
                    setCityOpen(true);
                    setCityHi(0);
                  }}
                  onChange={(e) => {
                    setCityDraft(e.target.value);
                    setCityOpen(true);
                    setCityHi(0);
                    setCityError("");
                  }}
                  onBlur={() => {
                    window.setTimeout(() => {
                      if (document.activeElement === cityInputRef.current) return;
                      setCityOpen(false);
                      applyCity(cityDraftRef.current);
                    }, 120);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setCityOpen(true);
                      setCityHi((i) => Math.min(i + 1, Math.max(cityMatches.length - 1, 0)));
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setCityHi((i) => Math.max(i - 1, 0));
                    } else if (e.key === "Enter") {
                      e.preventDefault();
                      const chosen = cityMatches[cityHi] || resolveCity(cityDraft);
                      if (chosen) pickCity(chosen);
                    } else if (e.key === "Escape") {
                      setCityOpen(false);
                    }
                  }}
                />
                {cityOpen && hydrated && (
                  <ul id="city-suggest-parts" className="city-suggest" role="listbox">
                    {cityMatches.length === 0 && <li className="city-empty">Nenhuma cidade com esse nome.</li>}
                    {cityMatches.map((city, index) => (
                      <li key={city.name + city.uf}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={index === cityHi}
                          className={index === cityHi ? "on" : ""}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => pickCity(city)}
                        >
                          {city.name}
                          <span>{city.uf}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <label className="field">
                <span>Raio</span>
                <select value={radiusKm} aria-label="Raio" onChange={(e) => setRadiusKm(Number(e.target.value))}>
                  {[10, 20, 40, 65, 100, 150].map((n) => (
                    <option key={n} value={n}>
                      {n} km
                    </option>
                  ))}
                </select>
              </label>
              <button className="btn btn-sm" onClick={locate} disabled={geoLoading}>
                <Icon name="gps" />
                {geoLoading ? "Lendo GPS..." : "Usar GPS"}
              </button>
              <button className="btn btn-yellow btn-sm" onMouseDown={(e) => e.preventDefault()} onClick={startSearch}>
                <Icon name="search" />
                Buscar peças
              </button>
            </div>
            {cityError && <p className="city-error">{cityError}</p>}
            {error && !ready && <p className="city-error">{error}</p>}
            </>
            )}
          </div>

          <section className="stage parts-stage">
            <div className="stage-head">
              <div>
                <div className="panel-kicker">Departamento</div>
                <h2>{part.name}</h2>
              </div>
            </div>

            <div className="chips">
              {PARTS.map((item) => (
                <button
                  key={item.id}
                  className={`chip ${part.id === item.id ? "on" : ""}`}
                  onClick={() => choosePart(item.id)}
                >
                  {item.name}
                </button>
              ))}
            </div>

            <div className="chips">
              {part.hints.map((hint) => (
                <button
                  key={hint}
                  className={`chip ${query === hint ? "on" : ""}`}
                  onClick={() => {
                    setQuery(hint);
                    if (ready) {
                      writeUrl(place, part.id, hint, radiusKm);
                      void search(hint);
                    }
                  }}
                >
                  {hint}
                </button>
              ))}
              <button className={`chip ${source === "all" ? "on" : ""}`} onClick={() => setSource("all")}>
                Tudo
              </button>
              <button className={`chip ${source === "facebook" ? "on" : ""}`} onClick={() => setSource("facebook")}>
                Marketplace
              </button>
              <button className={`chip ${source === "olx" ? "on" : ""}`} onClick={() => setSource("olx")}>
                OLX
              </button>
            </div>

            <form
              className="filters"
              onSubmit={(e) => {
                e.preventDefault();
                if (!ready) {
                  startSearch();
                  return;
                }
                writeUrl(place, part.id, query, radiusKm);
                void search();
              }}
            >
              <label className="field">
                <span>Busca</span>
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar peça" />
              </label>
              <label className="field">
                <span>Preço máx.</span>
                <input
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Preço máx."
                  inputMode="numeric"
                />
              </label>
              <label className="field">
                <span>Ordem</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as SortMode)}>
                  <option value="newest">Mais novo e perto</option>
                  <option value="distance">Mais perto</option>
                  <option value="price_asc">Mais barato</option>
                  <option value="price_desc">Mais caro</option>
                </select>
              </label>
              <button className="btn btn-blue btn-sm" type="submit">
                <Icon name="search" />
                Buscar
              </button>
            </form>

            {!ready && (
              <div className="empty">
                <div className="panel-kicker">Busca</div>
                <p>Escolhe a cidade e busca.</p>
              </div>
            )}
            {error && ready && <div className="empty">{error}</div>}
            {ready && (loading || data || offers.length > 0 || offersLoading) && (
              <>
                <p className="muted results-meta">
                  {loading ? "Buscando..." : `${orderedListings.length} usadas · ${offers.length} novas`}
                  {data && !data.sources.facebook.ok ? " · Marketplace falhou" : ""}
                  {data && !data.sources.olx.ok ? " · OLX falhou" : ""}
                </p>
                <div className="board-tabs" role="tablist" aria-label="Tipo de anúncio">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={board === "used"}
                    className={`board-tab ${board === "used" ? "on" : ""}`}
                    onClick={() => setBoard("used")}
                  >
                    Usadas {loading ? "" : orderedListings.length}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={board === "new"}
                    className={`board-tab ${board === "new" ? "on" : ""}`}
                    onClick={() => setBoard("new")}
                  >
                    Novas {offersLoading ? "" : offers.length}
                  </button>
                </div>
                <div className={`results-board show-${board}`}>
                  <div className="listings">
                    <div className="col-label">Peças usadas perto de você</div>
                    {loading && <div className="loading">Buscando em {place.label}...</div>}
                    {!loading && orderedListings.length === 0 && (
                      <div className="empty">Nada nesse filtro. Tenta outro termo ou aumenta o raio.</div>
                    )}
                    {!loading &&
                      orderedListings.map((listing) => (
                        <article className="listing" key={listing.id}>
                          {listing.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={listing.image}
                              alt=""
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                                const fallback = e.currentTarget.nextElementSibling as HTMLElement | null;
                                if (fallback) fallback.style.display = "block";
                              }}
                            />
                          ) : null}
                          <div className="ph" style={{ display: listing.image ? "none" : "block" }} />
                          <div>
                            <h3>{listing.title}</h3>
                            <div className="meta">
                              <SourceBadge source={listing.source} />
                              <span className="meta-place">
                                {listing.city || "cidade ?"}
                                {listing.state ? `/${listing.state}` : ""}
                                {listing.district ? ` · ${listing.district}` : ""}
                              </span>
                              {listing.distanceKm != null && <span>~{listing.distanceKm} km</span>}
                              {listedLabel(listing.createdAt) && <span>{listedLabel(listing.createdAt)}</span>}
                              {listing.delivery && <span>entrega</span>}
                            </div>
                            <div className="price">{listing.priceLabel}</div>
                          </div>
                          <div className="listing-actions">
                            <a className="btn btn-sm" href={listing.url} target="_blank" rel="noreferrer">
                              Ver anúncio
                            </a>
                          </div>
                        </article>
                      ))}
                  </div>
                  <NewOffers part={part.id} offers={offers} loading={offersLoading} fallbackPhoto={false} />
                </div>
              </>
            )}
          </section>
        </div>
        <SiteFooter />
      </div>
    </AdRails>
  );
}
