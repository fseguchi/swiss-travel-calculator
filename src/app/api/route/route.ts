import { NextRequest, NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OJP_ENDPOINT = "https://api.opentransportdata.swiss/ojp20";
const SIRI_NS = "http://www.siri.org.uk/siri";
const OJP_NS = "http://www.vdv.de/ojp";
const parser = new XMLParser({
  ignoreAttributes: false,
  removeNSPrefix: true,
  parseTagValue: false,
  trimValues: true,
  isArray: (name) => ["PlaceResult", "TripResult", "Leg", "FareProduct", "TripFareResult"].includes(name)
});

type SegmentInput = { from: string; to: string };
type PlaceMatch = { ref: string; name: string; probability: number };

function escapeXml(value: string) {
  return value.replace(/[<>&"']/g, (character) => ({
    "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;"
  })[character] ?? character);
}

function textValue(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "#text" in value) {
    const text = (value as { "#text"?: unknown })["#text"];
    return typeof text === "string" ? text : undefined;
  }
  return undefined;
}

function findFirst(value: unknown, key: string): unknown {
  if (!value || typeof value !== "object") return undefined;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findFirst(item, key);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  const record = value as Record<string, unknown>;
  if (key in record) return record[key];
  for (const child of Object.values(record)) {
    const found = findFirst(child, key);
    if (found !== undefined) return found;
  }
  return undefined;
}

function collectText(value: unknown, key: string, output: string[] = []): string[] {
  if (!value || typeof value !== "object") return output;
  if (Array.isArray(value)) {
    for (const item of value) collectText(item, key, output);
    return output;
  }
  const record = value as Record<string, unknown>;
  if (key in record) {
    const found = textValue(record[key]);
    if (found) output.push(found);
  }
  for (const child of Object.values(record)) collectText(child, key, output);
  return output;
}

async function postOjp(xml: string, token: string) {
  const response = await fetch(OJP_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/xml; charset=utf-8",
      Accept: "application/xml"
    },
    body: xml,
    signal: AbortSignal.timeout(20000),
    cache: "no-store"
  });

  const body = await response.text();
  if (!response.ok) {
    throw new Error(`OJP returned HTTP ${response.status}: ${body.slice(0, 500)}`);
  }
  const parsed = parser.parse(body);
  const error = findFirst(parsed, "ErrorCondition");
  if (error) {
    const message = collectText(error, "Text").join(" ") || "The OJP service reported an error.";
    throw new Error(message);
  }
  return { parsed, raw: body };
}

function buildLocationRequest(name: string, timestamp: string, messageId: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<OJP xmlns="${OJP_NS}" xmlns:siri="${SIRI_NS}" xmlns:ojp="${OJP_NS}" version="2.0">
  <OJPRequest>
    <siri:ServiceRequest>
      <siri:RequestTimestamp>${timestamp}</siri:RequestTimestamp>
      <siri:RequestorRef>swiss-travel-calculator_test</siri:RequestorRef>
      <OJPLocationInformationRequest>
        <siri:RequestTimestamp>${timestamp}</siri:RequestTimestamp>
        <siri:MessageIdentifier>${messageId}</siri:MessageIdentifier>
        <InitialInput><Name>${escapeXml(name)}</Name></InitialInput>
        <Restrictions><Type>stop</Type><NumberOfResults>5</NumberOfResults></Restrictions>
      </OJPLocationInformationRequest>
    </siri:ServiceRequest>
  </OJPRequest>
</OJP>`;
}

function getPlaceMatches(parsed: unknown): PlaceMatch[] {
  const raw = findFirst(parsed, "PlaceResult");
  const results = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return results.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const place = (entry as Record<string, unknown>).Place as Record<string, unknown> | undefined;
    if (!place) return [];
    const stopPlace = place.StopPlace as Record<string, unknown> | undefined;
    const stopPoint = place.StopPoint as Record<string, unknown> | undefined;
    const ref = textValue(stopPlace?.StopPlaceRef) ?? textValue(stopPoint?.StopPointRef);
    const nameObject = place.Name as Record<string, unknown> | undefined;
    const name = textValue(nameObject?.Text) ?? textValue((stopPlace?.StopPlaceName as Record<string, unknown> | undefined)?.Text) ?? "Swiss stop";
    const probability = Number(textValue((entry as Record<string, unknown>).Probability) ?? 0);
    return ref ? [{ ref, name, probability }] : [];
  }).sort((a, b) => b.probability - a.probability);
}

async function resolveStop(name: string, token: string, timestamp: string, suffix: string) {
  const response = await postOjp(buildLocationRequest(name, timestamp, `LIR-${suffix}`), token);
  const matches = getPlaceMatches(response.parsed);
  if (!matches.length) throw new Error(`No Swiss public-transport stop was found for “${name}”. Try a nearby station name.`);
  return matches[0];
}

function buildTripRequest(origin: PlaceMatch, destination: PlaceMatch, departure: string, timestamp: string, messageId: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<OJP xmlns="${OJP_NS}" xmlns:siri="${SIRI_NS}" xmlns:ojp="${OJP_NS}" version="2.0">
  <OJPRequest>
    <siri:ServiceRequest>
      <siri:RequestTimestamp>${timestamp}</siri:RequestTimestamp>
      <siri:RequestorRef>swiss-travel-calculator_test</siri:RequestorRef>
      <OJPTripRequest>
        <siri:RequestTimestamp>${timestamp}</siri:RequestTimestamp>
        <siri:MessageIdentifier>${messageId}</siri:MessageIdentifier>
        <Origin>
          <PlaceRef><StopPlaceRef>${escapeXml(origin.ref)}</StopPlaceRef><Name><Text>${escapeXml(origin.name)}</Text></Name></PlaceRef>
          <DepArrTime>${departure}</DepArrTime>
        </Origin>
        <Destination>
          <PlaceRef><StopPlaceRef>${escapeXml(destination.ref)}</StopPlaceRef><Name><Text>${escapeXml(destination.name)}</Text></Name></PlaceRef>
        </Destination>
        <Params>
          <NumberOfResults>3</NumberOfResults>
          <IncludeIntermediateStops>true</IncludeIntermediateStops>
          <UseRealtimeData>explanatory</UseRealtimeData>
        </Params>
      </OJPTripRequest>
    </siri:ServiceRequest>
  </OJPRequest>
</OJP>`;
}

function getTripSummaries(parsed: unknown) {
  const raw = findFirst(parsed, "TripResult");
  const results = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return results.flatMap((entry, index) => {
    if (!entry || typeof entry !== "object") return [];
    const trip = (entry as Record<string, unknown>).Trip as Record<string, unknown> | undefined;
    if (!trip) return [];
    const get = (key: string) => textValue(trip[key]);
    const id = get("Id") ?? String(index + 1);
    const duration = get("Duration");
    const startTime = get("StartTime");
    const endTime = get("EndTime");
    const legsRaw = trip.Leg;
    const legs = Array.isArray(legsRaw) ? legsRaw : legsRaw ? [legsRaw] : [];
    const modes = legs.flatMap((leg) => collectText(leg, "PtMode"));
    const lines = legs.flatMap((leg) => collectText(leg, "PublishedLineName"));
    return [{
      id,
      duration: duration ?? null,
      startTime: startTime ?? null,
      endTime: endTime ?? null,
      legCount: legs.length,
      modes: [...new Set(modes)],
      lines: [...new Set(lines)]
    }];
  });
}


type FareProduct = { name: string; price: number; currency: string; travelClass: string; id: string };

function extractTrips(xml: string): string[] {
  const matches = xml.match(/<(?:[\w.-]+:)?Trip\b[\s\S]*?<\/(?:[\w.-]+:)?Trip>/g);
  return matches ?? [];
}

function getFareProducts(xml: string): FareProduct[] {
  const parsed = parser.parse(xml);
  const raw = findFirst(parsed, "FareProduct");
  const products = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return products.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const record = entry as Record<string, unknown>;
    const price = Number(textValue(record.Price));
    if (!Number.isFinite(price)) return [];
    return [{
      id: textValue(record.FareProductId) ?? "fare",
      name: textValue(record.FareProductName) ?? "Public transport fare",
      price,
      currency: textValue(record.Currency) ?? "CHF",
      travelClass: textValue(record.TravelClass) ?? "unknown"
    }];
  });
}

function buildFareRequest(tripXml: string, timestamp: string, travelClass: string, halfFare: boolean) {
  // extractTrips() detaches Trip from its original OJP response; restore the OJP
  // namespace explicitly so unprefixed descendants do not inherit the SIRI namespace.
  // The Trip is extracted from a larger OJP document, so namespace
  // declarations inherited from the original root are no longer in scope.
  // Normalize element prefixes inside this detached fragment and bind it
  // to the OJP namespace explicitly.
  // Preserve SIRI-qualified elements such as StopPointRef inside Trip.
  // The trip is detached from its original response, so declare both namespaces
  // directly on Trip instead of rewriting SIRI elements into the OJP namespace.
  const namespacedTrip = tripXml.replace(
    /^<Trip\b/,
    `<Trip xmlns="${OJP_NS}" xmlns:siri="${SIRI_NS}"`
  );
  const traveller = halfFare
    ? `<ojp:Traveller><ojp:Age>25</ojp:Age><ojp:EntitlementProducts><ojp:EntitlementProduct><ojp:FareAuthorityRef>NOVA</ojp:FareAuthorityRef><ojp:EntitlementProductRef>HTA</ojp:EntitlementProductRef><ojp:EntitlementProductName>HTA</ojp:EntitlementProductName></ojp:EntitlementProduct></ojp:EntitlementProducts></ojp:Traveller>`
    : `<ojp:Traveller><ojp:PassengerCategory>Adult</ojp:PassengerCategory><ojp:EntitlementProducts/></ojp:Traveller>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<OJP xmlns="${OJP_NS}" xmlns:siri="${SIRI_NS}" xmlns:ojp="${OJP_NS}" version="2.0">
  <OJPRequest>
    <siri:ServiceRequest>
      <siri:RequestTimestamp>${timestamp}</siri:RequestTimestamp>
      <siri:RequestorRef>OJP2NOVA</siri:RequestorRef>
      <OJPFareRequest>
        <siri:RequestTimestamp>${timestamp}</siri:RequestTimestamp>
        <TripFareRequest>${namespacedTrip}</TripFareRequest>
        <Params>
          <FareAuthorityFilter>ch:1:NOVA</FareAuthorityFilter>
          <PassengerCategory>Adult</PassengerCategory>
          <FareClass>${travelClass === "1st class" ? "firstClass" : "secondClass "}</FareClass>
          ${traveller}
        </Params>
      </OJPFareRequest>
    </siri:ServiceRequest>
  </OJPRequest>
</OJP>`;
}

async function requestFare(tripXml: string, timestamp: string, travelClass: string, halfFare: boolean, token: string): Promise<{ products: FareProduct[]; error?: string }> {
  try {
    const response = await fetch("https://api.opentransportdata.swiss/ojpfare", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/xml; charset=utf-8",
        Accept: "application/xml"
      },
      body: buildFareRequest(tripXml, timestamp, travelClass, halfFare),
      signal: AbortSignal.timeout(20000),
      cache: "no-store"
    });
    const body = await response.text();
  if (!response.ok) {
    const detail = body.replace(/<[^>]*>/g, " ").replace(/\\s+/g, " ").trim().slice(0, 220);
    return { products: [], error: `HTTP ${response.status}${detail ? `: ${detail}` : ""}` };
  }
  let parsed: unknown;
  try {
    parsed = parser.parse(body);
  } catch {
    return { products: [], error: "Fare service returned XML that could not be parsed." };
  }
  const error = findFirst(parsed, "ErrorCondition");
  if (error) return { products: [], error: collectText(error, "Text").join(" ") || "Fare service reported an error." };
  const products = getFareProducts(body);
  if (products.length) return { products };
  const fareResult = findFirst(parsed, "FareResult");
  const tripFareResult = findFirst(parsed, "TripFareResult");
  const responseKeys = parsed && typeof parsed === "object" ? Object.keys(parsed as Record<string, unknown>).join(", ") : "empty response";
  return {
    products: [],
    error: fareResult || tripFareResult
      ? "Fare response contained a result but no readable FareProduct price."
      : `No fare result was returned by the service (response: ${responseKeys || "empty"}).`
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown fare-service network error.";
    return { products: [], error: `Fare request failed: ${message.slice(0, 180)}` };
  }
}

async function priceTrips(tripXmls: string[], timestamp: string, travelClass: string, token: string) {
  return Promise.all(tripXmls.map(async (tripXml) => {
    const [standard, halfFare] = await Promise.all([
      requestFare(tripXml, timestamp, travelClass, false, token),
      requestFare(tripXml, timestamp, travelClass, true, token)
    ]);
    return { standard, halfFare };
  }));
}
export async function POST(request: NextRequest) {
  const token = process.env.OJP_V2_API_KEY;
  const fareToken = process.env.OJP_FARE_API_KEY;
  if (!token) {
    return NextResponse.json({ error: "OJP_V2_API_KEY is not configured on the server." }, { status: 503 });
  }

  try {
    const body = await request.json();
    const segments = body?.segments as SegmentInput[] | undefined;
    const date = typeof body?.date === "string" ? body.date : "";

    if (!Array.isArray(segments) || segments.length < 1 || segments.length > 6) {
      return NextResponse.json({ error: "Provide between 1 and 6 route segments." }, { status: 400 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "Choose a valid travel date." }, { status: 400 });
    }
    const dateAtUtcEight = new Date(`${date}T08:00:00.000Z`);
    if (Number.isNaN(dateAtUtcEight.getTime()) || dateAtUtcEight.getTime() <= Date.now()) {
      return NextResponse.json({ error: "Choose a future travel date." }, { status: 400 });
    }
    for (const segment of segments) {
      if (!segment || typeof segment.from !== "string" || typeof segment.to !== "string" ||
          segment.from.trim().length < 2 || segment.to.trim().length < 2 ||
          segment.from.length > 120 || segment.to.length > 120) {
        return NextResponse.json({ error: "Each route needs a valid origin and destination (2–120 characters)." }, { status: 400 });
      }
    }

    const timestamp = new Date().toISOString();
    const departure = dateAtUtcEight.toISOString().replace(/\.\d{3}Z$/, "Z");
    const itineraries = await Promise.all(segments.map(async (segment, index) => {
      const [origin, destination] = await Promise.all([
        resolveStop(segment.from.trim(), token, timestamp, `from-${index}`),
        resolveStop(segment.to.trim(), token, timestamp, `to-${index}`)
      ]);
      const tripResponse = await postOjp(
        buildTripRequest(origin, destination, departure, timestamp, `TR-${index + 1}`),
        token
      );
      const summaries = getTripSummaries(tripResponse.parsed);
      const trips = extractTrips(tripResponse.raw);
      const fares = fareToken && trips.length
        ? await priceTrips(trips, timestamp, typeof body?.travelClass === "string" ? body.travelClass : "2nd class", fareToken)
        : [];
      return {
        from: origin.name,
        to: destination.name,
        options: summaries.map((option, optionIndex) => ({
          ...option,
          fares: fares[optionIndex] ?? null
        }))
      };
    }));

    return NextResponse.json({
      source: "OpenTransportData Switzerland — OJP 2.0",
      requestedDate: date,
      itineraries,
      notice: fareToken
        ? "Fare quotes are indicative and may be unavailable for some routes or products. Confirm final prices with the transport provider."
        : "Timetable options are live. Add OJP_FARE_API_KEY in Vercel to enable fare quotes."
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to retrieve Swiss transport routes.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
