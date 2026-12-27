"use client";

import { useState } from "react";
import { ArrowRight, Plus, TrainFront, Ship, ShieldCheck, Route, Wallet, MapPinned, LoaderCircle } from "lucide-react";

type Stop = { id: number; from: string; to: string };
type RouteOption = {
  id: string;
  duration: string | null;
  startTime: string | null;
  endTime: string | null;
  legCount: number;
  modes: string[];
  lines: string[];
  fares?: { standard: { products: { id: string; name: string; price: number; currency: string; travelClass: string }[]; error?: string }; halfFare: { products: { id: string; name: string; price: number; currency: string; travelClass: string }[]; error?: string } } | null;
};
type ItineraryResult = { from: string; to: string; options: RouteOption[] };

const initialStops: Stop[] = [
  { id: 1, from: "Zürich HB", to: "Lucerne" },
  { id: 2, from: "Lucerne", to: "Interlaken Ost" }
];

function formatTime(value: string | null) {
  if (!value) return "Time unavailable";
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich"
  }).format(new Date(value));
}

function formatDuration(value: string | null) {
  if (!value) return "Duration unavailable";
  const match = value.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return value;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  return [hours ? `${hours}h` : "", minutes ? `${minutes}m` : ""].filter(Boolean).join(" ") || "<1m";
}

export default function Home() {
  const [stops, setStops] = useState<Stop[]>(initialStops);
  const [travelDate, setTravelDate] = useState("");
  const [adults, setAdults] = useState("1");
  const [travelClass, setTravelClass] = useState("2nd class");
  const [tripDays, setTripDays] = useState("");
  const [results, setResults] = useState<ItineraryResult[] | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function updateStop(id: number, key: "from" | "to", value: string) {
    setStops((current) => current.map((stop) => stop.id === id ? { ...stop, [key]: value } : stop));
    setResults(null);
    setError("");
  }

  function addStop() {
    const last = stops[stops.length - 1];
    setStops((current) => [...current, { id: Date.now(), from: last?.to ?? "", to: "" }]);
    setResults(null);
  }

  function removeStop(id: number) {
    setStops((current) => current.filter((stop) => stop.id !== id));
    setResults(null);
  }

  async function compareRoutes() {
    setError("");
    setResults(null);
    if (!travelDate) {
      setError("Please choose a future travel date first.");
      return;
    }
    if (!stops.length || stops.some((stop) => !stop.from.trim() || !stop.to.trim())) {
      setError("Please complete every origin and destination.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: travelDate,
          segments: stops.map(({ from, to }) => ({ from, to })),
          travelClass,
          tripDays: tripDays ? Number(tripDays) : null
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not retrieve routes.");
      setResults(data.itineraries as ItineraryResult[]);
      setNotice(data.notice || "");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong while searching routes.");
    } finally {
      setLoading(false);
    }
  }

  const passPrices = {
    second: { standard: [254, 309, 399, 439, 499], flex: [289, 349, 424, 459, 519] },
    first: { standard: [405, 492, 634, 697, 787], flex: [461, 555, 674, 729, 819] }
  };
  const passDurations = [3, 4, 6, 8, 15];
  const selectedDays = Number(tripDays);
  const passIndex = passDurations.findIndex((days) => days >= selectedDays);
  const fareTotals = results?.reduce((totals, itinerary) => {
    const standard = itinerary.options.flatMap((option) => option.fares?.standard.products ?? []).map((fare) => fare.price).filter(Number.isFinite);
    const half = itinerary.options.flatMap((option) => option.fares?.halfFare.products ?? []).map((fare) => fare.price).filter(Number.isFinite);
    if (standard.length) totals.standard += Math.min(...standard);
    else totals.standardAvailable = false;
    if (half.length) totals.halfFare += Math.min(...half);
    else totals.halfFareAvailable = false;
    return totals;
  }, { standard: 0, halfFare: 0, standardAvailable: true, halfFareAvailable: true });
  const classPrices = travelClass === "1st class" ? passPrices.first : passPrices.second;
  const adultCount = Number(adults);
  const passComparison = tripDays && fareTotals ? {
    standardTickets: fareTotals.standardAvailable ? fareTotals.standard * adultCount : null,
    halfFareWithCard: fareTotals.halfFareAvailable ? (fareTotals.halfFare + 150) * adultCount : null,
    travelPass: passIndex >= 0 ? classPrices.standard[passIndex] * adultCount : null,
    flexPass: passIndex >= 0 ? classPrices.flex[passIndex] * adultCount : null,
    coveredDays: passIndex >= 0 ? passDurations[passIndex] : null
  } : null;

  const today = new Date().toISOString().slice(0, 10);

  return (
    <main className="site-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Swiss Travel Calculator home">
          <span className="brand-mark">+</span>
          <span>swiss travel calculator</span>
        </a>
        <nav className="nav" aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#features">Why Swiss Travel Calculator</a>
          <a className="nav-cta" href="#planner">Plan your trip <ArrowRight size={14} /></a>
        </nav>
      </header>

      <section className="hero">
        <div className="hero-grid">
          <div>
            <div className="eyebrow">Your smarter Swiss journey starts here</div>
            <h1>See Switzerland.<br /><span>Spend smarter.</span></h1>
            <p className="hero-copy">
              One itinerary. Every transport option. Find the smartest way to explore Switzerland
              by comparing tickets, travel passes and mountain transport in one place.
            </p>
            <div className="hero-points">
              <span><b className="tick">✓</b> Compare travel options</span>
              <span><b className="tick">✓</b> Plan multi-stop routes</span>
              <span><b className="tick">✓</b> Keep costs clear</span>
            </div>
          </div>
          <div className="visual-card" aria-label="Illustration of the Swiss Alps">
            <div className="mountain-art">
              <div className="sun" />
              <div className="peak one" />
              <div className="peak two" />
              <div className="peak three" />
              <div className="snow" />
              <div className="train-line" />
            </div>
            <div className="floating-note">
              <small>THE SWISS WAY TO TRAVEL</small>
              <strong>More views. Less guesswork.</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="planner-wrap" id="planner">
        <div className="planner">
          <div className="planner-head">
            <div>
              <h2>Build your Swiss itinerary</h2>
              <p>Add your destinations and search real public transport connections.</p>
            </div>
            <span className="live-tag">OJP 2.0 ROUTE SEARCH</span>
          </div>

          <div className="route-list">
            {stops.map((stop, index) => (
              <div className="route-row" key={stop.id}>
                <div className="field">
                  <label htmlFor={`from-${stop.id}`}>{index === 0 ? "Starting point" : `Stop ${index + 1} · From`}</label>
                  <input id={`from-${stop.id}`} value={stop.from} onChange={(event) => updateStop(stop.id, "from", event.target.value)} placeholder="e.g. Zürich HB" />
                </div>
                <div className="field">
                  <label htmlFor={`to-${stop.id}`}>Destination</label>
                  <input id={`to-${stop.id}`} value={stop.to} onChange={(event) => updateStop(stop.id, "to", event.target.value)} placeholder="e.g. Zermatt" />
                </div>
                <button className="remove-stop" type="button" onClick={() => removeStop(stop.id)} aria-label="Remove route" title="Remove route">×</button>
              </div>
            ))}
          </div>

          <div className="planner-actions">
            <button className="add-stop" type="button" onClick={addStop}><Plus size={14} /> Add another route</button>
            <button className="primary-btn" type="button" onClick={compareRoutes} disabled={loading}>
              {loading ? <><LoaderCircle className="spin" size={15} /> Searching Swiss connections…</> : <>Find my connections <ArrowRight size={15} /></>}
            </button>
          </div>

          <div className="trip-options">
            <div className="field">
              <label htmlFor="date">Travel date</label>
              <input id="date" type="date" min={today} value={travelDate} onChange={(event) => { setTravelDate(event.target.value); setResults(null); setError(""); }} />
            </div>
            <div className="field">
              <label htmlFor="adults">Adults</label>
              <select id="adults" value={adults} onChange={(event) => setAdults(event.target.value)}>
                <option value="1">1 adult</option><option value="2">2 adults</option><option value="3">3 adults</option><option value="4">4 adults</option><option value="5">5 adults</option><option value="6">6 adults</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="travel-class">Travel class</label>
              <select id="travel-class" value={travelClass} onChange={(event) => setTravelClass(event.target.value)}>
                <option>2nd class</option><option>1st class</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="trip-days">Trip duration <span className="optional-label">(optional)</span></label>
              <select id="trip-days" value={tripDays} onChange={(event) => { setTripDays(event.target.value); setResults(null); }}>
                <option value="">Select days</option>
                {Array.from({ length: 30 }, (_, index) => index + 1).map((days) => (
                  <option key={days} value={days}>{days} {days === 1 ? "day" : "days"}</option>
                ))}
              </select>
            </div>
          </div>

          {error && <p role="alert" className="api-error">{error}</p>}
          {results && (
            <div className="results-panel" aria-live="polite">
              <div className="results-title">
                <div><span className="eyebrow">Live timetable response</span><h3>Your Swiss connections</h3></div>
                <span className="live-tag">{tripDays ? `${tripDays} day trip` : "OJP 2.0"}</span>
              </div>
              {results.map((itinerary, index) => (
                <div className="itinerary-result" key={`${itinerary.from}-${itinerary.to}-${index}`}>
                  <div className="itinerary-route"><strong>{itinerary.from}</strong><span>→</span><strong>{itinerary.to}</strong></div>
                  {!itinerary.options.length ? <p className="disclaimer">No connections were returned for this segment. Try another station name or date.</p> : (
                    <div className="option-list">
                      {itinerary.options.map((option, optionIndex) => (
                        <div className="option-row" key={option.id}>
                          <span className="option-number">{optionIndex + 1}</span>
                          <div className="option-main">
                            <strong>{formatTime(option.startTime)} <span>→</span> {formatTime(option.endTime)}</strong>
                            <small>{formatDuration(option.duration)} · {option.legCount} travel section(s){option.modes.length ? ` · ${option.modes.join(", ")}` : ""}</small>
                            {option.fares && <div className="fare-options">
                              <span>Standard: {option.fares.standard.products.length ? option.fares.standard.products.map((fare) => `${fare.currency} ${(fare.price * Number(adults)).toFixed(2)}`).join(" · ") : "No quote available"}</span>
                              <span>Half Fare: {option.fares.halfFare.products.length ? option.fares.halfFare.products.map((fare) => `${fare.currency} ${(fare.price * Number(adults)).toFixed(2)}`).join(" · ") : "No quote available"}</span>
                              {!option.fares.standard.products.length && option.fares.standard.error && <small className="fare-diagnostic">Standard: {option.fares.standard.error}</small>}
                              {!option.fares.halfFare.products.length && option.fares.halfFare.error && <small className="fare-diagnostic">Half Fare: {option.fares.halfFare.error}</small>}
                            </div>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {passComparison && (
                <section className="pass-comparison">
                  <div className="pass-comparison-heading">
                    <div><span className="eyebrow">Your trip cost overview</span><h3>Tickets vs. travel passes</h3></div>
                    <span className="live-tag">{tripDays} travel days · {adults} adult(s)</span>
                  </div>
                  <p className="pass-intro">Estimated comparison for the route segments above, using the cheapest returned connection on each segment.</p>
                  <div className="pass-grid">
                    <article className="pass-card">
                      <span className="pass-type">Individual tickets</span>
                      <strong>{passComparison.standardTickets !== null ? `CHF ${passComparison.standardTickets.toFixed(2)}` : "Price unavailable"}</strong>
                      <small>Standard fares for the listed journeys</small>
                    </article>
                    <article className="pass-card">
                      <span className="pass-type">Half Fare Card + tickets</span>
                      <strong>{passComparison.halfFareWithCard !== null ? `CHF ${passComparison.halfFareWithCard.toFixed(2)}` : "Price unavailable"}</strong>
                      <small>Includes CHF 150 Half Fare Card per adult</small>
                    </article>
                    <article className="pass-card">
                      <span className="pass-type">Swiss Travel Pass</span>
                      <strong>{passComparison.travelPass !== null ? `CHF ${passComparison.travelPass.toFixed(2)}` : "Not available for this duration"}</strong>
                      <small>{passComparison.coveredDays ? `${passComparison.coveredDays} consecutive days · unlimited covered transport` : "Available for 3, 4, 6, 8 or 15 days"}</small>
                    </article>
                    <article className="pass-card">
                      <span className="pass-type">Swiss Travel Pass Flex</span>
                      <strong>{passComparison.flexPass !== null ? `CHF ${passComparison.flexPass.toFixed(2)}` : "Not available for this duration"}</strong>
                      <small>{passComparison.coveredDays ? `${passComparison.coveredDays} selectable days within one month` : "Available for 3, 4, 6, 8 or 15 days"}</small>
                    </article>
                  </div>
                  <p className="disclaimer">Indicative adult pass prices in CHF; pass prices are multiplied by the number of adults. Individual-ticket totals include only the route segments searched, not additional journeys during the stay. The Half Fare Card estimate assumes CHF 150 per adult and does not include any other trips. Pass validity and coverage vary by service; confirm before purchase.</p>
                </section>
              )}
              <p className="disclaimer">{notice} Prices are indicative fare-service quotes for the selected class. Adult totals are estimated by multiplying the returned single-adult fare.</p>
            </div>
          )}
          <p className="disclaimer">Timetable data is requested from OpenTransportData Switzerland. Live availability depends on the provider&apos;s data and service status.</p>
        </div>
      </section>

      <section className="section" id="features">
        <div className="section-heading">
          <div>
            <div className="eyebrow">One clear view of your journey</div>
            <h2>Every way to get there.<br />One smarter comparison.</h2>
          </div>
          <p>From city connections to unforgettable mountain journeys, bring your Swiss transport choices together before you travel.</p>
        </div>
        <div className="feature-grid">
          <article className="feature">
            <div className="feature-icon"><TrainFront size={20} /></div>
            <h3>Rail &amp; bus connections</h3>
            <p>Plan journeys across Switzerland’s public transport network and compare the options for each leg.</p>
          </article>
          <article className="feature">
            <div className="feature-icon"><Ship size={20} /></div>
            <h3>Lakes &amp; mountain transport</h3>
            <p>Bring boats, cable cars and mountain railways into the bigger picture of your trip.</p>
          </article>
          <article className="feature">
            <div className="feature-icon"><Wallet size={20} /></div>
            <h3>Tickets &amp; travel passes</h3>
            <p>Compare point-to-point tickets and eligible travel products with a clearer view of total cost.</p>
          </article>
        </div>
        <p className="disclaimer">Fare availability and coverage vary by route and product. Final prices and conditions must always be confirmed with the relevant transport provider.</p>
      </section>

      <section className="section" id="how-it-works" style={{ paddingTop: 0 }}>
        <div className="feature-grid">
          <article className="feature">
            <div className="feature-icon"><MapPinned size={20} /></div>
            <h3>01. Add your destinations</h3>
            <p>Build a multi-stop itinerary with the places you want to discover.</p>
          </article>
          <article className="feature">
            <div className="feature-icon"><Route size={20} /></div>
            <h3>02. Explore your routes</h3>
            <p>Bring together the relevant public transport connections for each journey.</p>
          </article>
          <article className="feature">
            <div className="feature-icon"><ShieldCheck size={20} /></div>
            <h3>03. Compare with confidence</h3>
            <p>Review ticket and pass scenarios with transparent assumptions and source information.</p>
          </article>
        </div>
      </section>

      <footer className="footer">
        <a className="brand" href="#"><span className="brand-mark">+</span><span>swiss travel calculator</span></a>
        <span>Made for curious travellers. Built for Switzerland.</span>
        <span>© {new Date().getFullYear()} Swiss Travel Calculator</span>
      </footer>
    </main>
  );
}
