import { NextRequest, NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";

export const runtime = "nodejs";

const OJP_ENDPOINT = "https://api.opentransportdata.swiss/ojp20";
const SIRI_NS = "http://www.siri.org.uk/siri";
const OJP_NS = "http://www.vdv.de/ojp";
const parser = new XMLParser({
  ignoreAttributes: false,
  removeNSPrefix: true,
  parseTagValue: false,
  trimValues: true,
  isArray: (name) => ["PlaceResult", "TripResult", "Leg"].includes(name)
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
  return parsed;
}

function buildLocationRequest(name: string, timestamp: string, messageId: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<OJP xmlns="${OJP_NS}" xmlns:siri="${SIRI_NS}" version="2.0">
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
  const parsed = await postOjp(buildLocationRequest(name, timestamp, `LIR-${suffix}`), token);
  const matches = getPlaceMatches(parsed);
  if (!matches.length) throw new Error(`No Swiss public-transport stop was found for “${name}”. Try a nearby station name.`);
  return matches[0];
}

function buildTripRequest(origin: PlaceMatch, destination: PlaceMatch, departure: string, timestamp: string, messageId: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<OJP xmlns="${OJP_NS}" xmlns:siri="${SIRI_NS}" version="2.0">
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

export async function POST(request: NextRequest) {
  const token = process.env.OJP_V2_API_KEY;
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
    const itineraries = [];

    for (let index = 0; index < segments.length; index += 1) {
      const segment = segments[index];
      const origin = await resolveStop(segment.from.trim(), token, timestamp, `from-${index}`);
      const destination = await resolveStop(segment.to.trim(), token, timestamp, `to-${index}`);
      const parsed = await postOjp(
        buildTripRequest(origin, destination, departure, timestamp, `TR-${index + 1}`),
        token
      );
      const options = getTripSummaries(parsed);
      itineraries.push({
        from: origin.name,
        to: destination.name,
        options
      });
    }

    return NextResponse.json({
      source: "OpenTransportData Switzerland — OJP 2.0",
      requestedDate: date,
      itineraries,
      notice: "Timetable options are returned by OJP. Fare prices and pass comparisons are not included yet."
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to retrieve Swiss transport routes.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
