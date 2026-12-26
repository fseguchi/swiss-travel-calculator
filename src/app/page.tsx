"use client";

import { useState } from "react";
import { ArrowRight, Plus, TrainFront, Ship, CableCar, ShieldCheck, Route, Wallet, MapPinned } from "lucide-react";

type Stop = { id: number; from: string; to: string };

const initialStops: Stop[] = [
  { id: 1, from: "Zürich HB", to: "Lucerne" },
  { id: 2, from: "Lucerne", to: "Interlaken Ost" }
];

export default function Home() {
  const [stops, setStops] = useState<Stop[]>(initialStops);
  const [travelDate, setTravelDate] = useState("");
  const [adults, setAdults] = useState("1");
  const [travelClass, setTravelClass] = useState("2nd class");
  const [planned, setPlanned] = useState(false);

  function updateStop(id: number, key: "from" | "to", value: string) {
    setStops((current) => current.map((stop) => stop.id === id ? { ...stop, [key]: value } : stop));
    setPlanned(false);
  }

  function addStop() {
    const last = stops[stops.length - 1];
    setStops((current) => [...current, { id: Date.now(), from: last?.to ?? "", to: "" }]);
    setPlanned(false);
  }

  function removeStop(id: number) {
    setStops((current) => current.filter((stop) => stop.id !== id));
    setPlanned(false);
  }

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
              <p>Add your destinations and start planning a smarter journey.</p>
            </div>
            <span className="live-tag">TRIP PLANNER PREVIEW</span>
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
            <button className="primary-btn" type="button" onClick={() => setPlanned(true)}>Compare my options <ArrowRight size={15} /></button>
          </div>

          <div className="trip-options">
            <div className="field">
              <label htmlFor="date">Travel date</label>
              <input id="date" type="date" value={travelDate} onChange={(event) => { setTravelDate(event.target.value); setPlanned(false); }} />
            </div>
            <div className="field">
              <label htmlFor="adults">Adults</label>
              <select id="adults" value={adults} onChange={(event) => { setAdults(event.target.value); setPlanned(false); }}>
                <option value="1">1 adult</option><option value="2">2 adults</option><option value="3">3 adults</option><option value="4">4 adults</option><option value="5">5 adults</option><option value="6">6 adults</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="travel-class">Travel class</label>
              <select id="travel-class" value={travelClass} onChange={(event) => { setTravelClass(event.target.value); setPlanned(false); }}>
                <option>2nd class</option><option>1st class</option>
              </select>
            </div>
          </div>
          {planned && (
            <p role="status" className="disclaimer">
              Your itinerary draft has {stops.length} route segment(s), {adults} adult traveller(s), {travelClass.toLowerCase()}{travelDate ? `, travelling on ${travelDate}` : ""}. Live fare comparison is the next integration step; no ticket prices have been calculated yet.
            </p>
          )}
          <p className="disclaimer">Planning preview. Live schedules, fare quotes and pass comparisons will be connected in a later development step.</p>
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
            <p>Bring together the relevant public transport connections for your journey.</p>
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