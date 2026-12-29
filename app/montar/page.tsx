"use client";

import { readApi } from "@/lib/readApi";
import { useEffect, useMemo, useRef, useState } from "react";
import { BuildSummary } from "@/components/BuildSummary";
import { Header } from "@/components/Header";
import { Icon } from "@/components/Icon";
import { offerToListing } from "@/components/NewOffers";
import { PartIcon } from "@/components/PartIcon";
import { SiteFooter } from "@/components/SiteFooter";
import { UnifiedResults } from "@/components/UnifiedResults";
import { BUILD_SEARCH_HINT, isBuildQueryValid } from "@/lib/buildSearch";
import { CITIES, fold, matchCities, resolveCity, toPlace } from "@/lib/cities";
import { locateErrorMessage, locatePlace } from "@/lib/locate";
import { PARTS } from "@/lib/parts";
import { compatibility, listingCompatibility, listingSpecs } from "@/lib/specs";
import type { BuildPick, City, Listing, NewOffer, OffersResponse, PartId, Place, SearchResponse, SortMode } from "@/lib/types";

const STORAGE = "pcpobre-build-v1";

type Saved = {
  place: Place;
  radiusKm: number;
  picks: Partial<Record<PartId, BuildPick>>;
  skipped?: PartId[];
  started?: boolean;
};

// Primeira etapa ainda pendente: tudo depois dela fica bloqueado.
function frontierOf(picks: Partial<Record<PartId, BuildPick>>, skipped: PartId[]) {
  const index = PARTS.findIndex((part) => !picks[part.id] && !(skipped.includes(part.id) && !part.required));
  return index === -1 ? PARTS.length : index;
}

function money(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function BuildPage() {
  const [place, setPlace] = useState<Place>(toPlace(CITIES[0]));
  const [cityDraft, setCityDraft] = useState(CITIES[0].name);
  const [cityOpen, setCityOpen] = useState(false);
  const [cityHi, setCityHi] = useState(0);
  const [cityError, setCityError] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [radiusKm, setRadiusKm] = useState(40);
  const [ready, setReady] = useState(false);
  const [locEdit, setLocEdit] = useState(false);
  const [step, setStep] = useState(0);
  const [query, setQuery] = useState(PARTS[0].query);
  const [sort, setSort] = useState<SortMode>("newest");
  const [maxPrice, setMaxPrice] = useState("");
  const [loading, setLoading] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [offers, setOffers] = useState<NewOffer[]>([]);
  const [offersLoading, setOffersLoading] = useState(false);
  const [picks, setPicks] = useState<Partial<Record<PartId, BuildPick>>>({});
  const [skipped, setSkipped] = useState<PartId[]>([]);
  const [blockedQuery, setBlockedQuery] = useState(false);
  const [confirmId, setConfirmId] = useState("");
  const searchId = useRef(0);
  const cityDraftRef = useRef(cityDraft);
  const cityInputRef = useRef<HTMLInputElement>(null);
  cityDraftRef.current = cityDraft;

  const part = PARTS[Math.min(step, PARTS.length - 1)];
  const visibleListings = data?.listings || [];
  const cityMatches = useMemo(() => matchCities(cityDraft), [cityDraft]);
  const compatibleOffers = useMemo(
    () =>
      offers.filter(
        (offer) => !listingCompatibility(part.id, offerToListing(offer), picks).some((note) => note.level === "block"),
      ),
    [offers, part.id, picks],
  );
  const notes = useMemo(() => compatibility(picks), [picks]);
  const total = useMemo(
    () => Object.values(picks).reduce((sum, pick) => sum + (pick?.listing.price || 0), 0),
    [picks],
  );
  const frontier = frontierOf(picks, skipped);
  const buildDone = frontier === PARTS.length;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      const saved = (raw ? JSON.parse(raw) : null) as Saved | null;
      if (!saved) {
        setHydrated(true);
        return;
      }
      if (saved.place) {
        setPlace(saved.place);
        setCityDraft(saved.place.city);
      }
      if (saved.radiusKm) setRadiusKm(saved.radiusKm);
      const savedSkipped = Array.isArray(saved.skipped)
        ? saved.skipped
        : PARTS.filter((part, index) => !part.required && !saved.picks?.[part.id] && PARTS.slice(index + 1).some((next) => saved.picks?.[next.id])).map((part) => part.id);
      setSkipped(savedSkipped);
      if (saved.picks) {
        const refreshed = Object.fromEntries(
          Object.entries(saved.picks).map(([id, pick]) => [
            id,
            pick ? { ...pick, specs: listingSpecs(id as PartId, pick.listing) } : pick,
          ]),
        ) as Partial<Record<PartId, BuildPick>>;
        setPicks(refreshed);
        setStep(frontierOf(refreshed, savedSkipped));
      }
      if (saved.started) setReady(true);
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE, JSON.stringify({ place, radiusKm, picks, skipped, started: ready }));
  }, [hydrated, place, radiusKm, picks, skipped, ready]);

  function queryFor(nextPart = part) {
    if (nextPart.id === "motherboard" && picks.cpu?.specs.socket) {
      return `placa mae ${picks.cpu.specs.socket}`;
    }
    if (nextPart.id === "ram") {
      const ram = picks.motherboard?.specs.ramType || (picks.cpu?.specs.socket === "AM5" ? "DDR5" : "");
      return ram ? `memoria ram ${ram}` : nextPart.query;
    }
    if (nextPart.id === "cooler" && picks.cpu?.specs.socket) {
      return `cooler ${picks.cpu.specs.socket}`;
    }
    return nextPart.query;
  }

  useEffect(() => {
    if (step >= PARTS.length) return;
    setQuery(queryFor(part));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part.id, picks.cpu?.listing.id ?? "", picks.motherboard?.listing.id ?? ""]);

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
    const id = ++searchId.current;
    setOffers([]);
    setData(null);
    setError("");
    if (!isBuildQueryValid(part.id, nextQuery)) {
      setBlockedQuery(true);
      setLoading(false);
      setOffersLoading(false);
      return;
    }
    setBlockedQuery(false);
    setLoading(true);
    setOffersLoading(true);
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
          sources: ["facebook", "olx"],
        }),
      });
      const json = await readApi(res);
      if (id !== searchId.current) return;
      if (!res.ok) throw new Error(json.error || "Busca falhou");
      const data = json as SearchResponse;
      listings = data.listings || [];
      setData(data);
    } catch (err) {
      if (id !== searchId.current) return;
      setError(err instanceof Error ? err.message : "Busca falhou");
      setData(null);
    } finally {
      if (id === searchId.current) setLoading(false);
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
      const json = await readApi(res);
      if (id !== searchId.current) return;
      if (res.status === 429) setError(json.error || "Muitas buscas em pouco tempo.");
      if (!res.ok) throw new Error(json.error || "Ofertas falharam");
      setOffers((json as OffersResponse).offers || []);
    } catch {
      if (id === searchId.current) setOffers([]);
    } finally {
      if (id === searchId.current) setOffersLoading(false);
    }
  }

  useEffect(() => {
    if (!ready || step >= PARTS.length) {
      searchId.current += 1;
      if (ready) window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const initial = queryFor(part);
    setQuery(initial);
    void search(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, step, place.label, radiusKm]);

  function choose(listing: Listing) {
    const issues = listingCompatibility(part.id, listing, picks);
    if (issues.some((note) => note.level === "block") && confirmId !== listing.id) {
      setConfirmId(listing.id);
      return;
    }
    setConfirmId("");
    const nextPicks = {
      ...picks,
      [part.id]: { part: part.id, listing, specs: listingSpecs(part.id, listing) },
    };
    const nextSkipped = skipped.filter((id) => id !== part.id);
    setPicks(nextPicks);
    setSkipped(nextSkipped);
    setStep(frontierOf(nextPicks, nextSkipped));
  }

  function skip() {
    const nextPicks = { ...picks };
    delete nextPicks[part.id];
    const nextSkipped = [...new Set([...skipped, part.id])];
    setPicks(nextPicks);
    setSkipped(nextSkipped);
    setStep(frontierOf(nextPicks, nextSkipped));
  }

  function removePick(id: PartId) {
    setPicks((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setConfirmId("");
    const index = PARTS.findIndex((item) => item.id === id);
    if (index >= 0) setStep(index);
  }

  if (!hydrated) {
    return (
      <div className="shell">
        <Header />
        <div className="wrap">
          <div className="loading">Carregando montagem...</div>
        </div>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="shell">
      <Header />
      <div className="wrap">
        {!ready ? (
          <header className="page-intro">
            <h1>Monte seu PC peça por peça</h1>
            <p>
              Escolha a cidade e o raio. O BaratoHoje lista anúncios do Marketplace e da OLX na
              região e mostra o preço das mesmas peças nas lojas.
            </p>
          </header>
        ) : null}
        <div className={`loc-panel ${ready ? "is-build" : ""} ${ready && !locEdit ? "is-compact" : ""}`}>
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
                aria-controls="city-suggest"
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
                <ul id="city-suggest" className="city-suggest" role="listbox">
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
              <select value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))}>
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
            <button
              className="btn btn-yellow btn-sm"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const found = applyCity(cityDraft, true);
                if (!found) {
                  setCityError("Escolhe uma cidade da lista pra buscar as peças.");
                  setCityOpen(true);
                  return;
                }
                setReady(true);
                setLocEdit(false);
              }}
            >
              <Icon name="bolt" />
              {ready ? "Atualizar" : "Montar PC"}
            </button>
          </div>
          {cityError && <p className="city-error">{cityError}</p>}
          </>
          )}
          {ready ? (
            <>
              <div className="time-steps">
                {PARTS.map((item, index) => {
                  const pick = picks[item.id];
                  const locked = index > frontier;
                  return (
                    <div
                      key={item.id}
                      className={`time-item ${index === step ? "active" : ""} ${pick && !locked ? "done" : ""} ${locked ? "locked" : ""}`}
                      title={locked ? `Escolha ${PARTS[frontier]?.name} para liberar` : undefined}
                    >
                      <button
                        type="button"
                        className="time-go"
                        disabled={locked}
                        aria-label={locked ? `${item.name} bloqueado` : undefined}
                        onClick={() => setStep(index)}
                      >
                        <PartIcon part={item.id} />
                        <b>
                          {locked ? <Icon name="lock" /> : null}
                          {item.name}
                        </b>
                        {pick ? (
                          <small title={pick.listing.title}>
                            {pick.listing.source === "new" ? pick.listing.title : pick.listing.priceLabel}
                          </small>
                        ) : skipped.includes(item.id) ? (
                          <small>Pulado</small>
                        ) : null}
                      </button>
                      {pick && !locked ? (
                        <button
                          type="button"
                          className="time-remove"
                          aria-label={`Remover ${item.name}`}
                          onClick={() => removePick(item.id)}
                        >
                          ×
                        </button>
                      ) : null}
                    </div>
                  );
                })}
                <div
                  className={`time-item ${step === PARTS.length ? "active" : ""} ${buildDone ? "" : "locked"}`}
                  title={buildDone ? undefined : "Escolha as peças anteriores para ver o resumo"}
                >
                  <button
                    type="button"
                    className="time-go"
                    disabled={!buildDone}
                    aria-label={buildDone ? undefined : "PC pronto bloqueado"}
                    onClick={() => setStep(PARTS.length)}
                  >
                    <PartIcon part="pc" />
                    <b>
                      {buildDone ? null : <Icon name="lock" />}
                      PC pronto
                    </b>
                    <small>Resumo</small>
                  </button>
                </div>
              </div>
              <div className="time-build">
                <div className="time-build-info">
                  <strong>{money(total)}</strong>
                  {notes
                    .filter((note) => note.level !== "ok")
                    .slice(0, 2)
                    .map((note) => (
                      <p key={note.text} className={`note ${note.level}`}>
                        {note.text}
                      </p>
                    ))}
                </div>
                <div className="time-build-actions">
                  <button
                    className="btn btn-blue btn-sm"
                    type="button"
                    disabled={!buildDone}
                    title={buildDone ? undefined : "Escolha todas as peças para ver a build"}
                    onClick={() => setStep(PARTS.length)}
                  >
                    {buildDone ? null : <Icon name="lock" />}
                    Ver build
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    type="button"
                    onClick={() => {
                      setPicks({});
                      setSkipped([]);
                      if (step === 0) {
                        setQuery(PARTS[0].query);
                        void search(PARTS[0].query);
                      }
                      setStep(0);
                    }}
                  >
                    <Icon name="refresh" />
                    Recomeçar
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </div>

        {!ready ? (
          <div className="empty">
            <div className="panel-kicker">Montagem</div>
            <p>
              Escolhe a cidade e clica em <b>Montar PC</b>.
            </p>
          </div>
        ) : (
          <div className="builder">
            <section className="stage">
              {step < PARTS.length ? (
                <>
                  <div className="stage-head">
                    <div>
                      <div className="panel-kicker">Peça {String(part.step).padStart(2, "0")}</div>
                      <h1>{part.name}</h1>
                      {part.id === "motherboard" && picks.cpu?.specs.socket && (
                        <p className="compat-need">Precisa ser {picks.cpu.specs.socket}.</p>
                      )}
                      {part.id === "ram" && (picks.motherboard?.specs.ramType || picks.cpu?.specs.socket) && (
                        <p className="compat-need">
                          Precisa ser {picks.motherboard?.specs.ramType || (picks.cpu?.specs.socket === "AM5" || picks.cpu?.specs.socket === "LGA1851" ? "DDR5" : picks.cpu?.specs.socket === "LGA1700" ? "DDR4 ou DDR5" : "DDR4")}.
                        </p>
                      )}
                      {part.id === "cooler" && picks.cpu?.specs.socket && (
                        <p className="compat-need">Precisa servir no soquete {picks.cpu.specs.socket}.</p>
                      )}
                      {part.id === "case" && picks.motherboard?.specs.formFactor && (
                        <p className="compat-need">Precisa caber placa {picks.motherboard.specs.formFactor}.</p>
                      )}
                    </div>
                    {!part.required && (
                      <button className="btn btn-sm" onClick={skip}>
                        Pular
                      </button>
                    )}
                  </div>

                  <form
                    className="filters"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void search();
                    }}
                  >
                    <label className="field">
                      <span>Buscar {part.name.toLowerCase()}</span>
                      <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={`Ex.: ${part.hints[0]}`}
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
                      Buscar
                    </button>
                  </form>

                  {error && <div className="empty">{error}</div>}
                  {blockedQuery && (
                    <div className="empty build-blocked" role="status">
                      <b>Nenhum resultado para essa busca</b>
                      <p>{BUILD_SEARCH_HINT[part.id]}</p>
                    </div>
                  )}
                  {(loading || data || compatibleOffers.length > 0 || offersLoading) && (
                    <>
                      <p className="muted results-meta">
                        {loading || offersLoading ? "Buscando..." : `${visibleListings.length} usadas · ${compatibleOffers.length} novas no mesmo quadro`}
                        {data && !data.sources.facebook.ok ? " · Marketplace falhou" : ""}
                        {data && !data.sources.olx.ok ? " · OLX falhou" : ""}
                      </p>
                      <UnifiedResults
                        part={part.id}
                        listings={visibleListings}
                        offers={compatibleOffers}
                        loading={loading}
                        offersLoading={offersLoading}
                        sort={sort}
                        source="all"
                        picks={picks}
                        confirmId={confirmId}
                        placeLabel={place.label}
                        onChoose={choose}
                      />
                    </>
                  )}
                </>
              ) : (
                <BuildSummary picks={picks} notes={notes} total={total} onEdit={setStep} />
              )}
            </section>
          </div>
        )}
      </div>
      <SiteFooter />
    </div>
  );
}
