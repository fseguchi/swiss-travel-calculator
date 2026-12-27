"use client";

import { useEffect, useRef, useState } from "react";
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
type Attraction = { id: string; name: string; area: string; zone: string; routeNote?: string };
const jungfrauAttractions: Attraction[] = [
  { id: "lauterbrunnen", name: "Lauterbrunnen village & valley", area: "Waterfalls, Staubbach Falls", zone: "Lauterbrunnen Valley" },
  { id: "trummelbach", name: "Trümmelbach Falls", area: "Glacier waterfalls", zone: "Lauterbrunnen Valley" },
  { id: "wengen", name: "Wengen", area: "Car-free mountain village", zone: "Lauterbrunnen Valley" },
  { id: "murren", name: "Mürren", area: "Mountain village", zone: "Lauterbrunnen Valley" },
  { id: "gimmelwald", name: "Gimmelwald", area: "Traditional alpine village", zone: "Lauterbrunnen Valley" },
  { id: "schilthorn", name: "Schilthorn – Piz Gloria", area: "Summit & Skyline Walk", zone: "Lauterbrunnen Valley" },
  { id: "birg", name: "Birg – Thrill Walk", area: "Mountain viewpoint & cliff walk", zone: "Lauterbrunnen Valley" },
  { id: "grindelwald", name: "Grindelwald village", area: "Village & viewpoints", zone: "Grindelwald" },
  { id: "grindelwald-first", name: "Grindelwald-First", area: "Cliff Walk, activities", zone: "Grindelwald" },
  { id: "bachalpsee", name: "Bachalpsee", area: "Mountain lake hike from First", zone: "Grindelwald" },
  { id: "pfingstegg", name: "Pfingstegg", area: "Cable car, toboggan & fly line", zone: "Grindelwald" },
  { id: "kleine-scheidegg", name: "Kleine Scheidegg", area: "Mountain pass & railway", zone: "Jungfrau high alpine" },
  { id: "jungfraujoch", name: "Jungfraujoch – Top of Europe", area: "High-alpine excursion", zone: "Jungfrau high alpine" },
  { id: "eigergletscher", name: "Eigergletscher", area: "Eiger views & hiking", zone: "Jungfrau high alpine" },
  { id: "wengernalp", name: "Wengernalp", area: "Mountain railway & hiking", zone: "Jungfrau high alpine" },
  { id: "interlaken-city", name: "Interlaken city", area: "Town centre, Höheweg, Höhematte and shopping streets", zone: "Interlaken", routeNote: "City visit only; no Harder Kulm funicular is included unless selected separately." },
  { id: "harder-kulm", name: "Harder Kulm", area: "Interlaken viewpoint", zone: "Interlaken", routeNote: "Plan the funicular up and down from Interlaken." },
  { id: "lake-brienz-cruise", name: "Lake Brienz – Round Trip Boat Cruise", area: "Round trip boat journey from Interlaken Ost", zone: "Lake Brienz", routeNote: "Plan a return boat itinerary; check the seasonal boat timetable." },
  { id: "iseltwald", name: "Iseltwald", area: "Lakeside village and harbour", zone: "Lake Brienz", routeNote: "Include the land transfer between Iseltwald and the nearest suitable bus or train connection; do not assume a boat stop is available at the required time." },
  { id: "giessbach", name: "Giessbach Falls", area: "Waterfalls and Grandhotel Giessbach", zone: "Lake Brienz", routeNote: "Plan boat access when operating, plus the Giessbach funicular if needed; verify seasonal services." },
  { id: "brienz", name: "Brienz", area: "Lakeside village", zone: "Lake Brienz", routeNote: "Include the land connection from Brienz to the next suitable train or bus station for the onward or return journey." },
  { id: "lake-thun-cruise", name: "Lake Thun – Round Trip Boat Cruise", area: "Round trip boat journey on Lake Thun", zone: "Lake Thun", routeNote: "Plan a round trip by boat when selected on its own; check seasonal boat schedules." },
  { id: "spiez", name: "Spiez", area: "Castle, bay and lakeside town", zone: "Lake Thun", routeNote: "Allow boat travel for the outbound leg when selected with the cruise; plan the return by train or bus, not by boat." },
  { id: "thun", name: "Thun", area: "Old town, castle and lakeside", zone: "Lake Thun", routeNote: "Allow boat travel for the outbound leg when selected with the cruise; plan the return by train or bus, not by boat." },
  { id: "niederhorn", name: "Niederhorn", area: "Mountain panorama and trails", zone: "Lake Thun", routeNote: "Include the cable car up and down, then the bus connection back to Interlaken." },
  { id: "schynige-platte", name: "Schynige Platte", area: "Historic railway and alpine garden", zone: "Schynige Platte", routeNote: "Plan the mountain railway up and down; check seasonal operation." },
  { id: "st-beatus", name: "St. Beatus Caves", area: "Caves and waterfalls", zone: "Lake Thun", routeNote: "Connect by bus or boat according to the selected route and operating timetable." },
  { id: "bern-city", name: "Bern city", area: "UNESCO-listed Old Town, arcades, medieval streets and the Aare River; river tubing is a popular summer activity", zone: "Bern", routeNote: "River tubing is seasonal and weather-dependent; check local operators, water conditions and safety guidance. City sightseeing can be planned independently." },
  { id: "oeschinensee", name: "Oeschinensee", area: "Alpine lake above Kandersteg", zone: "Kandersteg & Alpine Lakes", routeNote: "Plan the connection to Kandersteg and the seasonal cable car or hiking access; verify operating dates and walking times." },
  { id: "blausee", name: "Blausee", area: "Forest lake and nature park", zone: "Kandersteg & Alpine Lakes", routeNote: "Plan the bus or other land connection from Kandersteg; check seasonal services and park opening conditions." }
];
const suggestedDayGroups = [
  { name: "Lauterbrunnen Valley & Schilthorn", ids: ["lauterbrunnen","trummelbach","murren","gimmelwald","birg","schilthorn"], note: "A geographic cluster; the optimizer must check travel times, lift connections and opening schedules before assigning a full day." },
  { name: "Grindelwald & First", ids: ["grindelwald","grindelwald-first","bachalpsee","pfingstegg"], note: "First and Bachalpsee pair naturally; allow time for the hike and activities." },
  { name: "Jungfrau high alpine", ids: ["kleine-scheidegg","eigergletscher","jungfraujoch","wengernalp"], note: "Combine according to railway timetable, weather and time at Jungfraujoch." },
  { name: "Interlaken", ids: ["interlaken-city","harder-kulm"], note: "Choose the town visit on its own, or add Harder Kulm separately for the funicular viewpoint." },
  { name: "Lake Brienz", ids: ["lake-brienz-cruise","iseltwald","giessbach","brienz"], note: "Boat cruise plus selected lakeside stops. Iseltwald and Brienz require a verified onward/return bus or train connection when leaving the lake route." },
  { name: "Lake Thun", ids: ["lake-thun-cruise","spiez","thun","st-beatus","niederhorn"], note: "Spiez and Thun return by land transport, not boat. Niederhorn requires cable car up and down, then a bus connection to Interlaken." },
  { name: "Schynige Platte", ids: ["schynige-platte"], note: "Usually best treated as a dedicated mountain excursion; include the mountain railway return journey." },
  { name: "Bern", ids: ["bern-city"], note: "Explore Bern’s historic Old Town and, in suitable summer conditions, consider the popular Aare river tubing experience. Tubing is a separate seasonal activity, not a public-transport connection." },
  { name: "Kandersteg & Alpine Lakes", ids: ["oeschinensee","blausee"], note: "Oeschinensee and Blausee are both accessed via the Kandersteg area, so they can be considered together; the optimizer must still check transfer times, cable-car operation, bus schedules and opening dates." }
];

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


function LocationAutocomplete({ id, label, placeholder, value, onChange }: { id: string; label: string; placeholder: string; value: string; onChange: (value: string) => void }) {
  const [suggestions, setSuggestions] = useState<{ id: string; name: string }[]>([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const selectedValue = useRef<string | null>(null);

  useEffect(() => {
    if (selectedValue.current === value) {
      setSuggestions([]);
      setOpen(false);
      setSearching(false);
      return;
    }
    selectedValue.current = null;
    if (value.trim().length < 2) { setSuggestions([]); setOpen(false); return; }
    let active = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch("/api/locations?q=" + encodeURIComponent(value.trim()));
        const data = await response.json();
        if (active) { setSuggestions(data.suggestions ?? []); setOpen(true); }
      } catch {
        if (active) setSuggestions([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [value]);

  return <div className="field location-autocomplete">
    <label htmlFor={id}>{label}</label>
    <div className="location-input-wrap">
      <input id={id} autoComplete="off" value={value} onFocus={() => suggestions.length > 0 && setOpen(true)} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-autocomplete="list" aria-expanded={open} />
      {searching && <span className="location-searching">Searching…</span>}
      {open && suggestions.length > 0 && <ul className="location-suggestions" role="listbox">
        {suggestions.map((item) => <li key={item.id}><button type="button" role="option" onClick={() => { selectedValue.current = item.name; setSuggestions([]); setOpen(false); onChange(item.name); }}>{item.name}</button></li>)}
      </ul>}
      {open && !searching && value.trim().length >= 2 && suggestions.length === 0 && <div className="location-no-results">No matching Swiss stop found.</div>}
    </div>
  </div>;
}

export default function Home() {
  const [stops, setStops] = useState<Stop[]>(initialStops);
  const [travelDate, setTravelDate] = useState("");
  const [adults, setAdults] = useState("1");
  const [travelClass, setTravelClass] = useState("2nd class");
  const [tripDays, setTripDays] = useState("");
  const [arrivalPoint, setArrivalPoint] = useState("");
  const [accommodation, setAccommodation] = useState("");
  const [departurePoint, setDeparturePoint] = useState("");
  const [selectedAttractions, setSelectedAttractions] = useState<string[]>([]);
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
      setError("Please choose your arrival date first.");
      return;
    }
    if (!arrivalPoint.trim() || !accommodation.trim() || !departurePoint.trim()) {
      setError("Please enter your arrival point, accommodation location and departure point.");
      return;
    }
    if (!selectedAttractions.length) {
      setError("Please select at least one attraction.");
      return;
    }
    if (!tripDays) {
      setError("Please select how many days you have for your Jungfrau trip.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: travelDate,
          segments: [],
          travelClass,
          tripDays: Number(tripDays),
          arrivalPoint: arrivalPoint.trim(),
          accommodation: accommodation.trim(),
          departurePoint: departurePoint.trim(),
          attractions: selectedAttractions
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

  const jungfrauPassPrices: Record<number, { full: number; reduced: number }> = {
    3: { full: 220, reduced: 170 },
    4: { full: 255, reduced: 195 },
    5: { full: 280, reduced: 210 },
    6: { full: 305, reduced: 225 },
    7: { full: 330, reduced: 240 },
    8: { full: 355, reduced: 255 }
  };
  const jungfrauPassPrice = jungfrauPassPrices[selectedDays];
  const travelMonth = travelDate ? Number(travelDate.slice(5, 7)) : 0;
  const summerJungfrauPass = travelDate >= "2027-05-01" && travelDate <= "2027-11-28";
  const winterJungfrauPass = travelDate >= "2026-12-01" && travelDate <= "2027-04-30";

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


          <div className="stay-details">
            <div className="stay-details-heading">
              <div><span className="eyebrow">01 · Your travel transfers</span><h3>Arrival, accommodation &amp; departure</h3></div>
              <span className="optional-label">All three locations are required</span>
            </div>
            <p>Tell us where you arrive in Switzerland, where you will stay, and where you leave from. We include both transfer journeys when comparing passes.</p>
            <div className="stay-details-grid">
              <LocationAutocomplete id="arrival-point" label="Arrival point" placeholder="Start typing a Swiss station or airport" value={arrivalPoint} onChange={(value) => { setArrivalPoint(value); setResults(null); }} />
              <LocationAutocomplete id="accommodation" label="Accommodation location" placeholder="Start typing a town, station or stop" value={accommodation} onChange={(value) => { setAccommodation(value); setResults(null); }} />
              <LocationAutocomplete id="departure-point" label="Departure point" placeholder="Start typing a Swiss station or airport" value={departurePoint} onChange={(value) => { setDeparturePoint(value); setResults(null); }} />
            </div>
          </div>
          <section className="attraction-picker">
            <div className="stay-details-heading">
              <div><span className="eyebrow">02 · Your must-see places</span><h3>Which attractions do you want to visit?</h3></div>
              <span className="live-tag">{selectedAttractions.length} selected</span>
            </div>
            <p>Select every attraction on your wish list. We will use these choices to build the daily route and compare the passes that cover each journey.</p>
            <div className="attraction-shortcuts">
              {suggestedDayGroups.map((group) => (
                <div className="attraction-group" key={group.name}>
                  <div className="attraction-group-heading"><strong>{group.name}</strong><small>{group.note}</small></div>
                  <div className="attraction-grid">
                    {jungfrauAttractions.filter((attraction) => group.ids.includes(attraction.id)).map((attraction) => (
                      <label className={"attraction-choice " + (selectedAttractions.includes(attraction.id) ? "selected" : "")} key={attraction.id}>
                        <input type="checkbox" checked={selectedAttractions.includes(attraction.id)} onChange={(event) => {
                          setSelectedAttractions((current) => event.target.checked ? [...current, attraction.id] : current.filter((id) => id !== attraction.id));
                          setResults(null);
                        }} />
                        <span className="attraction-check" aria-hidden="true">{selectedAttractions.includes(attraction.id) ? "✓" : ""}</span>
                        <span className="attraction-copy"><strong>{attraction.name}</strong><small>{attraction.area}</small>{attraction.routeNote && <small className="attraction-route-note">{attraction.routeNote}</small>}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
          <div className="trip-options trip-options-final">
            <div className="field"><label htmlFor="adults">03 · Travellers</label><select id="adults" value={adults} onChange={(event) => setAdults(event.target.value)}><option value="1">1 adult</option><option value="2">2 adults</option><option value="3">3 adults</option><option value="4">4 adults</option><option value="5">5 adults</option><option value="6">6 adults</option></select></div>
            <div className="field"><label htmlFor="trip-days">04 · Number of days</label><select id="trip-days" value={tripDays} onChange={(event) => { setTripDays(event.target.value); setResults(null); }}><option value="">Select days</option>{Array.from({ length: 30 }, (_, index) => index + 1).map((days) => <option key={days} value={days}>{days} {days === 1 ? "day" : "days"}</option>)}</select></div>
            <div className="field"><label htmlFor="travel-class">05 · Travel class</label><select id="travel-class" value={travelClass} onChange={(event) => setTravelClass(event.target.value)}><option>2nd class</option><option>1st class</option></select></div>
            <div className="field"><label htmlFor="date">Arrival date</label><input id="date" type="date" min={today} value={travelDate} onChange={(event) => { setTravelDate(event.target.value); setResults(null); setError(""); }} /></div>
          </div>
          <div className="planner-actions"><button className="primary-btn" type="button" onClick={() => {
            setError("");
            if (!travelDate || !arrivalPoint.trim() || !accommodation.trim() || !departurePoint.trim() || !selectedAttractions.length || !tripDays) {
              setError("Complete your arrival point, accommodation, departure point, at least one attraction, travel date and number of days.");
              return;
            }
            setError("Your trip preferences are captured. The attraction-by-attraction route optimizer and full pass comparison are the next calculation module; the current timetable search does not yet calculate this complete itinerary.");
          }}>Find my best pass <ArrowRight size={15} /></button></div>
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
                  <section className="regional-passes">
                    <div className="pass-comparison-heading">
                      <div><span className="eyebrow">Jungfrau Region focus</span><h3>Regional passes &amp; mountain tickets</h3></div>
                      <span className="live-tag">Local + wider-region options</span>
                    </div>
                    <div className="regional-pass-grid">
                      <article className="regional-pass-card featured">
                        <span className="pass-type">Best fit for Jungfrau sightseeing</span>
                        <h4>Jungfrau Travel Pass</h4>
                        <strong>{jungfrauPassPrice ? `CHF ${(jungfrauPassPrice.full * adultCount).toFixed(2)}` : "3–8 days"}</strong>
                        <small>{jungfrauPassPrice ? `Adult full fare · ${selectedDays} consecutive days · reduced eligible total CHF ${(jungfrauPassPrice.reduced * adultCount).toFixed(2)}` : "Unlimited regional transport for 3–8 consecutive days"}</small>
                        <p>Trains, boats, buses and selected mountain railways in the Jungfrau Region. Jungfraujoch requires a separate connecting ticket at a special fare.</p>
                        <a href="https://www.jungfrau.ch/en-gb/jungfrau-travel-pass/" target="_blank" rel="noreferrer">Official prices &amp; validity ↗</a>
                      </article>
                      <article className="regional-pass-card">
                        <span className="pass-type">Wider regional coverage</span>
                        <h4>Berner Oberland Pass</h4>
                        <strong>3, 4, 6, 8 or 10 days</strong>
                        <small>Regional unlimited travel; fare depends on class and eligibility.</small>
                        <p>Covers a much wider area around the Bernese Oberland, including Interlaken and Jungfrau access routes. Jungfraujoch and some mountain sections require discounted connecting tickets.</p>
                        <a href="https://www.berneseoberlandpass.ch/en/prices-tickets" target="_blank" rel="noreferrer">Official prices &amp; validity ↗</a>
                      </article>
                      <article className="regional-pass-card">
                        <span className="pass-type">Nationwide pass</span>
                        <h4>Swiss Travel Pass / Flex</h4>
                        <strong>3, 4, 6, 8 or 15 days</strong>
                        <small>Consecutive days (Travel Pass) or selected days in one month (Flex).</small>
                        <p>Valid on covered public transport to the region, with discounts on many mountain excursions. It is not unlimited free travel on every Jungfrau mountain railway.</p>
                        <a href="https://www.switzerlandtravelcentre.com/en-ch/train-tickets/rail-passes/swiss-travel-pass" target="_blank" rel="noreferrer">Official product details ↗</a>
                      </article>
                      <article className="regional-pass-card">
                        <span className="pass-type">Discount card</span>
                        <h4>Swiss Half Fare Card</h4>
                        <strong>CHF 150 / month</strong>
                        <small>Discount on eligible rail, bus, boat and mountain transport.</small>
                        <p>Does not provide unlimited rides. It can qualify you for reduced Jungfrau Travel Pass pricing and discounted individual tickets.</p>
                        <a href="https://www.switzerlandtravelcentre.com/en-ch/train-tickets/rail-passes/swiss-half-fare-card" target="_blank" rel="noreferrer">Official product details ↗</a>
                      </article>
                      <article className="regional-pass-card">
                        <span className="pass-type">{summerJungfrauPass ? "Available for selected dates" : "Seasonal · summer"}</span>
                        <h4>Unlimited Jungfrau Summer Pass</h4>
                        <strong>CHF 549 / season</strong>
                        <small>01 May – 28 November 2027 · reduced CHF 449.</small>
                        <p>Unlimited journeys in its validity area, including Jungfraujoch. A seasonal product rather than a short-stay pass.</p>
                        <a href="https://www.jungfrau.ch/en-gb/unlimited-jungfrau-summer-pass/" target="_blank" rel="noreferrer">Official season &amp; details ↗</a>
                      </article>
                      <article className="regional-pass-card">
                        <span className="pass-type">{winterJungfrauPass ? "Available for selected dates" : "Seasonal · winter"}</span>
                        <h4>Unlimited Jungfrau Winter Pass</h4>
                        <strong>CHF 449 / season</strong>
                        <small>01 December 2026 – 30 April 2027 · reduced CHF 399.</small>
                        <p>Unlimited regional journeys for winter hiking and sledging, including Jungfraujoch. Not a ski pass.</p>
                        <a href="https://www.jungfrau.ch/en-gb/jungfrau-ski-region/unlimited-jungfrau-winter-pass/" target="_blank" rel="noreferrer">Official season &amp; details ↗</a>
                      </article>
                      <article className="regional-pass-card activity">
                        <span className="pass-type">Activity-specific · winter</span>
                        <h4>Jungfrau Ski Region ski pass</h4>
                        <strong>1–15 days</strong>
                        <small>For skiing and snowboarding in the Jungfrau ski areas.</small>
                        <p>Separate from sightseeing passes. Jungfraujoch “Top Ticket” may be an extra-cost add-on.</p>
                        <a href="https://www.jungfrau.ch/en-gb/tickets/" target="_blank" rel="noreferrer">Official tickets &amp; details ↗</a>
                      </article>
                      <article className="regional-pass-card activity">
                        <span className="pass-type">Activity-specific · winter</span>
                        <h4>Winter Hiking &amp; Sledging Pass</h4>
                        <strong>1–7 days</strong>
                        <small>For designated winter hiking routes and sledging runs.</small>
                        <p>Not a general public-transport pass and not a ski pass. Check which lifts and routes are operating.</p>
                        <a href="https://www.jungfrau.ch/en-gb/tickets/compare-passes/" target="_blank" rel="noreferrer">Official pass comparison ↗</a>
                      </article>
                    </div>
                    <p className="disclaimer">Jungfrau Travel Pass prices shown are official adult prices for 13 Dec 2026–11 Nov 2027; reduced prices require an eligible card (for example Swiss Half Fare Card or Swiss Travel Pass). Seasonal pass prices and validity are date-specific. Berner Oberland Pass prices may change by calendar year. Confirm exact route coverage, operating dates and connecting-ticket supplements with the operator before purchase.</p>
                  </section>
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
