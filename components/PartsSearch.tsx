"use client";

import { fetchOffersStream, OffersError, readApi } from "@/lib/readApi";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AdSlot } from "@/components/AdSlot";
import { Icon } from "@/components/Icon";
import { UnifiedResults } from "@/components/UnifiedResults";
import { ADSENSE_SLOT_FAIXA } from "@/lib/ads";
import { isBuildQueryValid } from "@/lib/buildSearch";
import { CITIES, findCity, fold, matchCities, resolveCity, toPlace } from "@/lib/cities";
import { isOutsideBuild, searchTarget } from "@/lib/freeSearch";
import { locateErrorMessage, locatePlace } from "@/lib/locate";
import { PART_PAGE_BY_ID, PART_PAGES } from "@/lib/partPages";
import { PARTS } from "@/lib/parts";
import type { City, NewOffer, OffersResponse, PartId, Place, SearchResponse, SortMode } from "@/lib/types";

const STORAGE = "pcpobre-build-v1";

type Saved = {
  place?: Place;
  radiusKm?: number;
  picks?: unknown;
  started?: boolean;
};

type Condition = "todas" | "usadas" | "novas";

const CONDITIONS: Array<{ id: Condition; label: string }> = [
  { id: "todas", label: "Novas e usadas" },
  { id: "usadas", label: "Só usadas" },
  { id: "novas", label: "Só novas" },
];

const SUGGESTIONS = ["RTX 4060", "Ryzen 5 5600", "SSD NVMe 1TB", "Memória DDR4 16GB"];

function conditionFromParam(value: string | null): Condition {
  return value === "usadas" || value === "novas" ? value : "todas";
}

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
  const urlRadius = Number(searchParams.get("raio"));

  function initialQuery(params: { get(name: string): string | null }) {
    const q = (params.get("q") || "").trim();
    if (q) return q;
    if (categoryNav) return startPart.query;
    return PARTS.find((item) => item.id === params.get("peca"))?.query || "";
  }

  // Na página de categoria, um termo ambíguo ("650W") continua na categoria.
  function targetFor(value: string): PartId | null {
    const found = searchTarget(value).part;
    if (found || !categoryNav) return found;
    if (value === startPart.query) return startPart.id;
    if (!isOutsideBuild(value) && isBuildQueryValid(startPart.id, value)) return startPart.id;
    return null;
  }

  const [place, setPlace] = useState<Place>(urlCity ? toPlace(urlCity) : toPlace(CITIES[0]));
  const [cityDraft, setCityDraft] = useState(urlCity?.name || CITIES[0].name);
  const [cityOpen, setCityOpen] = useState(false);
  const [cityHi, setCityHi] = useState(0);
  const [cityError, setCityError] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [radiusKm, setRadiusKm] = useState([10, 20, 40, 65, 100, 150].includes(urlRadius) ? urlRadius : 40);
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState(() => initialQuery(searchParams));
  const [active, setActive] = useState(() => ({ query: initialQuery(searchParams), run: 0 }));
  const [resultPart, setResultPart] = useState<PartId | null>(categoryNav ? startPart.id : null);
  const [locEdit, setLocEdit] = useState(false);
  const [sort, setSort] = useState<SortMode>("newest");
  const [condition, setCondition] = useState<Condition>(() => conditionFromParam(searchParams.get("tipo")));
  const [maxPrice, setMaxPrice] = useState("");
  const [loading, setLoading] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [offers, setOffers] = useState<NewOffer[]>([]);
  const [offersLoading, setOffersLoading] = useState(false);
  const [correctedQuery, setCorrectedQuery] = useState("");
  const cityDraftRef = useRef(cityDraft);
  const cityInputRef = useRef<HTMLInputElement>(null);
  const writtenUrl = useRef<string | null>(null);
  const searchId = useRef(0);
  cityDraftRef.current = cityDraft;

  const visibleListings = data?.listings || [];
  const cityMatches = useMemo(() => matchCities(cityDraft), [cityDraft]);

  function urlParams(nextPlace: Place, nextQuery: string, nextRadius: number) {
    const params = new URLSearchParams();
    params.set("cidade", citySlug(nextPlace.city));
    if (nextQuery) params.set("q", nextQuery);
    if (nextRadius !== 40) params.set("raio", String(nextRadius));
    if (condition !== "todas") params.set("tipo", condition);
    return params.toString();
  }

  function writeUrl(nextPlace: Place, nextQuery: string, nextRadius: number) {
    const stamp = urlParams(nextPlace, nextQuery, nextRadius);
    const path = categoryNav ? `/pecas/${PART_PAGE_BY_ID[startPart.id].slug}` : "/pecas";
    writtenUrl.current = stamp;
    router.replace(`${path}?${stamp}`, { scroll: false });
  }

  useEffect(() => {
    const stamp = searchParams.toString();
    const nextCity = cityFromParam(searchParams.get("cidade"));
    const nextQuery = initialQuery(searchParams);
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
    setCondition(conditionFromParam(searchParams.get("tipo")));

    if (nextCity) {
      setPlace(toPlace(nextCity));
      setCityDraft(nextCity.name);
    }
    setQuery(nextQuery);
    setActive((current) => (current.query === nextQuery ? current : { query: nextQuery, run: current.run + 1 }));
    if ([10, 20, 40, 65, 100, 150].includes(nextRadius)) setRadiusKm(nextRadius);
    if (nextCity || nextQuery || categoryNav) setReady(true);
    setHydrated(true);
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

  async function search(nextQuery: string) {
    const id = ++searchId.current;
    const stale = () => id !== searchId.current;
    const part = targetFor(nextQuery);
    const target = part ? { part } : { free: true };
    setResultPart(part);
    setLoading(true);
    setOffersLoading(true);
    setOffers([]);
    setData(null);
    setError("");
    setCorrectedQuery("");
    const fetchOffers = async (body: object, free = false) => {
      try {
        return await fetchOffersStream(body, (partial) => {
          if (stale()) return;
          if (free) setResultPart(null);
          setOffers(partial.offers);
          setCorrectedQuery(partial.correctedQuery || "");
        });
      } catch (err) {
        if (err instanceof OffersError && err.status === 429 && !stale()) setError(err.message);
        return null;
      }
    };
    // Lojas e anúncios usados são buscados ao mesmo tempo.
    const offersJob = (async () => {
      try {
        let response: OffersResponse | null = await fetchOffers({ ...target, query: nextQuery });
        if (stale()) return;
        // Peça conhecida sem oferta no catálogo: tenta a busca livre.
        if (part && !response?.offers?.length) {
          const fallback = await fetchOffers({ free: true, query: nextQuery }, true);
          if (stale()) return;
          if (fallback?.offers?.length) {
            response = fallback;
            setResultPart(null);
          }
        }
        setOffers(response?.offers || []);
        setCorrectedQuery(response?.correctedQuery || "");
      } finally {
        if (!stale()) setOffersLoading(false);
      }
    })();

    try {
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...target,
          city: place.city,
          uf: place.uf,
          state: place.state,
          lat: place.lat,
          lng: place.lng,
          radiusKm,
          query: nextQuery,
          maxPrice: maxPrice ? Number(maxPrice) : undefined,
          sort,
          sources: ["facebook", "olx"],
        }),
      });
      const json = await readApi(res);
      if (stale()) return;
      if (!res.ok) throw new Error(json.error || "Busca falhou");
      setData(json as SearchResponse);
    } catch (err) {
      if (stale()) return;
      setError(err instanceof Error ? err.message : "Busca falhou");
      setData(null);
    } finally {
      if (!stale()) setLoading(false);
    }
    await offersJob;
  }

  useEffect(() => {
    if (!hydrated || !ready) return;
    writeUrl(place, active.query, radiusKm);
    if (!active.query) {
      searchId.current++;
      setLoading(false);
      setOffersLoading(false);
      setData(null);
      setOffers([]);
      setError("");
      return;
    }
    void search(active.query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, ready, active, place.label, radiusKm]);

  function changeCondition(next: Condition) {
    setCondition(next);
    if (!ready) return;
    const params = new URLSearchParams(urlParams(place, active.query, radiusKm));
    if (next === "todas") params.delete("tipo");
    else params.set("tipo", next);
    const stamp = params.toString();
    const path = categoryNav ? `/pecas/${PART_PAGE_BY_ID[startPart.id].slug}` : "/pecas";
    writtenUrl.current = stamp;
    router.replace(`${path}?${stamp}`, { scroll: false });
  }

  function submitSearch(value = query) {
    const next = value.trim();
    setQuery(next);
    if (!next) {
      setError("Digite o que você procura.");
      return;
    }
    if (categoryNav && targetFor(next) !== startPart.id) {
      router.push(`/pecas?${urlParams(place, next, radiusKm)}`);
      return;
    }
    setError("");
    setActive((current) => ({ query: next, run: current.run + 1 }));
    if (!ready) startSearch();
  }

  function startSearch() {
    const found = applyCity(cityDraft, true);
    if (!found) {
      setCityError("Escolhe uma cidade da lista pra buscar as peças.");
      setCityOpen(true);
      return;
    }
    const typed = query.trim();
    if (typed && typed !== active.query && (!categoryNav || targetFor(typed) === startPart.id)) {
      setActive((current) => (current.query === typed ? current : { query: typed, run: current.run + 1 }));
    }
    setReady(true);
    setLocEdit(false);
  }

  return (
        <div className="wrap parts-page">
          <header className="page-intro">
            <div className="parts-title">
              <h1>
                {categoryNav || condition === "todas"
                  ? heading
                  : condition === "usadas"
                    ? "Peças usadas perto de você"
                    : "Compare preços das lojas"}
              </h1>
              {categoryNav && (
                <a className="guide-jump" href="#guia">
                  Guia de compra
                </a>
              )}
            </div>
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
            <form
              className="filters"
              onSubmit={(e) => {
                e.preventDefault();
                submitSearch();
              }}
            >
              <label className="field">
                <span>Busca</span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Busque qualquer peça ou periférico"
                  maxLength={120}
                />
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
                Comparar
              </button>
            </form>

            <div className="chips condition-chips" role="group" aria-label="Tipo de peça">
              {CONDITIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={condition === item.id}
                  className={`chip ${condition === item.id ? "on" : ""}`}
                  onClick={() => changeCondition(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {!active.query && !error && (
              <div className="empty">
                <div className="panel-kicker">Busca</div>
                <p>Digite o modelo da peça ou comece por uma destas:</p>
                <div className="chips suggest-chips">
                  {SUGGESTIONS.map((item) => (
                    <button key={item} type="button" className="chip" onClick={() => submitSearch(item)}>
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {error && ready && <div className="empty">{error}</div>}
            {ready && (loading || data || offers.length > 0 || offersLoading) && (
              <>
                <p className="muted results-meta">
                  {correctedQuery && correctedQuery !== active.query ? `Busca interpretada como "${correctedQuery}" · ` : ""}
                  {condition === "usadas"
                    ? loading
                      ? "Buscando..."
                      : `${visibleListings.length} usadas`
                    : condition === "novas"
                      ? offersLoading
                        ? offers.length
                          ? "Carregando mais lojas..."
                          : "Buscando..."
                        : `${offers.length} novas`
                      : loading || offersLoading
                        ? offers.length
                          ? "Carregando mais lojas..."
                          : "Buscando..."
                        : `${visibleListings.length} usadas · ${offers.length} novas no mesmo quadro`}
                  {condition !== "novas" && data && !data.sources.facebook.ok ? " · Marketplace falhou" : ""}
                  {condition !== "novas" && data && !data.sources.olx.ok ? " · OLX falhou" : ""}
                </p>
                <UnifiedResults
                  part={resultPart}
                  listings={condition === "novas" ? [] : visibleListings}
                  offers={condition === "usadas" ? [] : offers}
                  loading={condition !== "novas" && loading}
                  offersLoading={condition !== "usadas" && offersLoading}
                  sort={sort}
                  source="all"
                  placeLabel={place.label}
                  selectable={false}
                  only={condition === "usadas" ? "used" : condition === "novas" ? "new" : undefined}
                />
              </>
            )}
          </section>
          {ready && (visibleListings.length > 0 || offers.length > 0) && (
            <AdSlot key={categoryNav ? startPart.id : "pecas"} slot={ADSENSE_SLOT_FAIXA} />
          )}
        </div>
  );
}
