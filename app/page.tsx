"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AdRails } from "@/components/AdRails";
import { Header } from "@/components/Header";
import { Icon } from "@/components/Icon";
import { NewOffers, offerToListing } from "@/components/NewOffers";
import { PartFigure } from "@/components/PartFigure";
import { SourceBadge } from "@/components/SourceBadge";
import { CITIES, fold, matchCities, resolveCity, toPlace } from "@/lib/cities";
import { PARTS } from "@/lib/parts";
import { compatibility, listingCompatibility, listingSpecs } from "@/lib/specs";
import { listedLabel, sortListings } from "@/lib/sort";
import type { BuildPick, City, Listing, NewOffer, OffersResponse, PartId, Place, SearchResponse, SortMode } from "@/lib/types";

const STORAGE = "pcpobre-build-v1";

type Saved = {
  place: Place;
  radiusKm: number;
  picks: Partial<Record<PartId, BuildPick>>;
  started?: boolean;
};

function money(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function HomePage() {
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
  const [source, setSource] = useState<"all" | "facebook" | "olx">("all");
  const [board, setBoard] = useState<"used" | "new">("used");
  const [loading, setLoading] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [offers, setOffers] = useState<NewOffer[]>([]);
  const [offersLoading, setOffersLoading] = useState(false);
  const [picks, setPicks] = useState<Partial<Record<PartId, BuildPick>>>({});
  const [confirmId, setConfirmId] = useState("");
  const cityDraftRef = useRef(cityDraft);
  const cityInputRef = useRef<HTMLInputElement>(null);
  cityDraftRef.current = cityDraft;

  const part = PARTS[Math.min(step, PARTS.length - 1)];
  const visibleListings = data?.listings || [];
  const orderedListings = sortListings(visibleListings, sort);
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
  const requiredDone = PARTS.filter((p) => p.required).every((p) => picks[p.id]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (!raw) return;
      const saved = JSON.parse(raw) as Saved;
      if (saved.place) {
        setPlace(saved.place);
        setCityDraft(saved.place.city);
      }
      if (saved.radiusKm) setRadiusKm(saved.radiusKm);
      if (saved.picks) {
        const refreshed = Object.fromEntries(
          Object.entries(saved.picks).map(([id, pick]) => [
            id,
            pick ? { ...pick, specs: listingSpecs(id as PartId, pick.listing) } : pick,
          ]),
        ) as Partial<Record<PartId, BuildPick>>;
        setPicks(refreshed);
      }
      if (saved.started) setReady(true);
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE, JSON.stringify({ place, radiusKm, picks, started: ready }));
  }, [hydrated, place, radiusKm, picks, ready]);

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
    if (!navigator.geolocation) {
      setError("Seu navegador não libera localização.");
      setGeoLoading(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(`/api/geo?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`);
          const json = (await res.json()) as Place;
          setPlace(json);
          setCityDraft(json.city);
          setCityOpen(false);
          setCityError("");
        } catch {
          setError("Não rolou ler sua cidade agora.");
        } finally {
          setGeoLoading(false);
        }
      },
      () => {
        setError("Permissão de localização negada. Escolhe a cidade na mão.");
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 12000 },
    );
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
    if (!ready || step >= PARTS.length) return;
    void search(queryFor(part));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, step, place.label, radiusKm, source]);

  function choose(listing: Listing) {
    const issues = listingCompatibility(part.id, listing, picks);
    if (issues.some((note) => note.level === "block") && confirmId !== listing.id) {
      setConfirmId(listing.id);
      return;
    }
    setConfirmId("");
    setPicks((prev) => ({
      ...prev,
      [part.id]: { part: part.id, listing, specs: listingSpecs(part.id, listing) },
    }));
    if (step < PARTS.length - 1) setStep(step + 1);
    else setStep(PARTS.length);
  }

  function skip() {
    if (step < PARTS.length - 1) setStep(step + 1);
    else setStep(PARTS.length);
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

  return (
    <AdRails>
    <div className="shell">
      <Header />
      <div className="wrap">
        {!ready ? (
          <header className="page-intro">
            <h1>Peças de computador usadas perto de você</h1>
            <p>
              Escolha a cidade e o raio. O BaratoHoje lista anúncios do Marketplace e da OLX na
              região e mostra o preço das mesmas peças nas lojas.
            </p>
          </header>
        ) : null}
        <div className={`loc-panel ${ready && !locEdit ? "is-compact" : ""}`}>
          {ready && !locEdit ? (
            <div className="loc-compact">
              <div>
                <div className="panel-kicker">Local // 01</div>
                <p>
                  <Icon name="pin" />
                  {place.label} · {radiusKm} km
                </p>
              </div>
              <button className="btn btn-sm" type="button" onClick={() => setLocEdit(true)}>
                Alterar
              </button>
            </div>
          ) : (
          <>
          <div className="panel-kicker">Local // 01</div>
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
        </div>

        {!ready ? (
          <div className="empty">
            <div className="panel-kicker">Montagem // standby</div>
            <PartFigure part="cpu" alt="Processador" size={92} />
            <p>
              Escolhe a cidade e clica em <b>Montar PC</b>.
            </p>
          </div>
        ) : (
          <div className="builder">
            <aside className="timeline">
              <div className="time-steps">
                {PARTS.map((item, index) => {
                  const pick = picks[item.id];
                  return (
                    <div
                      key={item.id}
                      className={`time-item ${index === step ? "active" : ""} ${pick ? "done" : ""}`}
                    >
                      <button type="button" className="time-go" onClick={() => setStep(index)}>
                        <span className="time-ico">
                          <PartFigure part={item.id} alt={item.name} size={72} />
                        </span>
                        <span>
                          <b>{item.name}</b>
                          <small title={pick?.listing.title}>
                            {pick
                              ? pick.listing.source === "new"
                                ? pick.listing.title
                                : pick.listing.priceLabel
                              : "—"}
                          </small>
                        </span>
                      </button>
                      {pick ? (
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
                <div className={`time-item ${step === PARTS.length ? "active" : ""}`}>
                  <button type="button" className="time-go" onClick={() => setStep(PARTS.length)}>
                    <span className="time-ico">
                      <PartFigure part="pc" alt="PC pronto" size={72} />
                    </span>
                    <span>
                      <b>PC pronto</b>
                      <small>resumo</small>
                    </span>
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
                  <button className="btn btn-blue btn-sm" type="button" onClick={() => setStep(PARTS.length)}>
                    Ver build
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    type="button"
                    onClick={() => {
                      setPicks({});
                      setStep(0);
                    }}
                  >
                    <Icon name="refresh" />
                    Recomeçar
                  </button>
                </div>
              </div>
            </aside>

            <section className="stage">
              {step < PARTS.length ? (
                <>
                  <div className="stage-head">
                    <div>
                      <div className="panel-kicker">Peça // {String(part.step).padStart(2, "0")}</div>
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

                  <div className="chips">
                    {part.hints.map((hint) => (
                      <button
                        key={hint}
                        className={`chip ${query === hint ? "on" : ""}`}
                        onClick={() => {
                          setQuery(hint);
                          void search(hint);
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

                  {error && <div className="empty">{error}</div>}
                  {(loading || data || compatibleOffers.length > 0 || offersLoading) && (
                    <>
                      <p className="muted results-meta">
                        {loading ? "Buscando..." : `${orderedListings.length} usadas · ${compatibleOffers.length} novas`}
                        {data && !data.sources.facebook.ok ? " · Marketplace falhou" : ""}
                        {data && !data.sources.olx.ok ? " · OLX falhou" : ""}
                      </p>
                      <div className="board-tabs" role="tablist" aria-label="Tipo de anúncio">
                        <button type="button" role="tab" aria-selected={board === "used"} className={`board-tab ${board === "used" ? "on" : ""}`} onClick={() => setBoard("used")}>
                          Usadas {loading ? "" : orderedListings.length}
                        </button>
                        <button type="button" role="tab" aria-selected={board === "new"} className={`board-tab ${board === "new" ? "on" : ""}`} onClick={() => setBoard("new")}>
                          Novas {offersLoading ? "" : compatibleOffers.length}
                        </button>
                      </div>
                      <div className={`results-board show-${board}`}>
                      <div className="listings">
                        <div className="col-label">Usadas // perto</div>
                        {loading && <div className="loading">Buscando em {place.label}...</div>}
                        {!loading && orderedListings.length === 0 && (
                          <div className="empty">Nada nesse filtro. Tenta outro termo ou aumenta o raio.</div>
                        )}
                        {!loading && orderedListings.map((listing) => {
                          const issues = listingCompatibility(part.id, listing, picks).filter((note) => note.level === "block");
                          const blocked = issues.length > 0;
                          return (
                          <article className={`listing ${blocked ? "bad" : ""}`} key={listing.id}>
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
                                <span>
                                  {listing.city || "cidade ?"}
                                  {listing.state ? `/${listing.state}` : ""}
                                  {listing.district ? ` · ${listing.district}` : ""}
                                </span>
                                {listing.distanceKm != null && <span>~{listing.distanceKm} km</span>}
                                {listedLabel(listing.createdAt) && <span>{listedLabel(listing.createdAt)}</span>}
                                {listing.delivery && <span>entrega</span>}
                              </div>
                              <div className="price">{listing.priceLabel}</div>
                              {issues.map((note) => (
                                <p key={note.text} className={`compat ${note.level}`}>{note.text}</p>
                              ))}
                              {confirmId === listing.id && (
                                <p className="compat block">Esse anúncio parece incompatível. Clica de novo só se o vendedor confirmar.</p>
                              )}
                            </div>
                            <div className="listing-actions">
                              <button className="btn btn-blue btn-sm" onClick={() => choose(listing)}>
                                {confirmId === listing.id ? "Escolher mesmo assim" : "Escolher"}
                              </button>
                              <a className="btn btn-sm" href={listing.url} target="_blank" rel="noreferrer">
                                Ver anúncio
                              </a>
                            </div>
                          </article>
                          );
                        })}
                      </div>
                      <NewOffers
                        part={part.id}
                        offers={compatibleOffers}
                        loading={offersLoading}
                        onChoose={(offer) => choose(offerToListing(offer))}
                      />
                      </div>
                    </>
                  )}
                </>
              ) : (
                <>
                  <div className="panel-kicker">Build // resumo</div>
                  <h1>Sua build</h1>
                  {notes.filter((note) => note.level !== "ok").map((note) => (
                    <p key={note.text} className={`note ${note.level}`}>{note.text}</p>
                  ))}
                  <div className="final-grid">
                    {PARTS.map((item) => {
                      const pick = picks[item.id];
                      return (
                        <article className="card final-card" key={item.id}>
                          <PartFigure part={item.id} alt={item.name} size={72} />
                          <div>
                          <div className="step-num">{item.name}</div>
                          {pick ? (
                            <>
                              <h3>{pick.listing.title}</h3>
                              <p className="price">{pick.listing.priceLabel}</p>
                              <p className="muted">
                                {pick.listing.city} · {pick.listing.source === "facebook" ? "Marketplace" : pick.listing.source === "new" ? "Loja nova" : "OLX"}
                              </p>
                              <a
                                className="btn btn-sm"
                                href={pick.listing.url}
                                target="_blank"
                                rel={pick.listing.source === "new" ? "noreferrer sponsored" : "noreferrer"}
                              >
                                {pick.listing.source === "new" ? "Abrir loja" : "Abrir anúncio"}
                              </a>
                            </>
                          ) : (
                            <p className="muted">{item.required ? "Faltou essa peça." : "Você pulou."}</p>
                          )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </div>
      <footer className="footer">
        <div className="wrap muted">BARATOHOJE // ANÚNCIOS DE TERCEIROS. CONFIRA A PROCEDÊNCIA. LINKS DE LOJA NOVA PODEM GERAR COMISSÃO, SEM CUSTO EXTRA. FOTOS DAS PEÇAS: WIKIMEDIA COMMONS. <a href="/privacidade">PRIVACIDADE</a></div>
      </footer>
    </div>
    </AdRails>
  );
}
