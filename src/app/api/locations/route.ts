import { NextRequest, NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const parser = new XMLParser({ ignoreAttributes: false, removeNSPrefix: true, parseTagValue: false, trimValues: true });
const OJP_NS = "http://www.vdv.de/ojp";
const SIRI_NS = "http://www.siri.org.uk/siri";

function valueOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "#text" in value) return String((value as Record<string, unknown>)["#text"]);
  return "";
}
function findFirst(value: unknown, key: string): unknown {
  if (!value || typeof value !== "object") return undefined;
  if (Array.isArray(value)) {
    for (const item of value) { const found = findFirst(item, key); if (found !== undefined) return found; }
    return undefined;
  }
  const record = value as Record<string, unknown>;
  if (key in record) return record[key];
  for (const child of Object.values(record)) { const found = findFirst(child, key); if (found !== undefined) return found; }
  return undefined;
}
function escapeXml(value: string) {
  return value.replace(/[<>&"']/g, (character) => {
    const replacements: Record<string, string> = { "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" };
    return replacements[character] ?? character;
  });
}

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get("q") ?? "").trim();
  if (query.length < 2 || query.length > 100) return NextResponse.json({ suggestions: [] });
  const token = process.env.OJP_V2_API_KEY;
  if (!token) return NextResponse.json({ error: "Location search is unavailable." }, { status: 503 });
  const timestamp = new Date().toISOString();
  const xml = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<OJP xmlns="' + OJP_NS + '" xmlns:siri="' + SIRI_NS + '" xmlns:ojp="' + OJP_NS + '" version="2.0">' +
    '<OJPRequest><siri:ServiceRequest><siri:RequestTimestamp>' + timestamp + '</siri:RequestTimestamp>' +
    '<siri:RequestorRef>swiss-travel-calculator</siri:RequestorRef><OJPLocationInformationRequest>' +
    '<siri:RequestTimestamp>' + timestamp + '</siri:RequestTimestamp><siri:MessageIdentifier>LOC-AUTOCOMPLETE</siri:MessageIdentifier>' +
    '<InitialInput><Name>' + escapeXml(query) + '</Name></InitialInput><Restrictions><Type>stop</Type><NumberOfResults>8</NumberOfResults></Restrictions>' +
    '</OJPLocationInformationRequest></siri:ServiceRequest></OJPRequest></OJP>';
  try {
    const response = await fetch("https://api.opentransportdata.swiss/ojp20", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/xml; charset=utf-8", Accept: "application/xml" },
      body: xml, signal: AbortSignal.timeout(10000), cache: "no-store"
    });
    if (!response.ok) return NextResponse.json({ error: "Swiss transport location search failed." }, { status: 502 });
    const parsed = parser.parse(await response.text());
    const raw = findFirst(parsed, "PlaceResult");
    const entries = Array.isArray(raw) ? raw : raw ? [raw] : [];
    const suggestions = entries.flatMap((entry) => {
      if (!entry || typeof entry !== "object") return [];
      const place = (entry as Record<string, unknown>).Place as Record<string, unknown> | undefined;
      if (!place) return [];
      const stopPlace = place.StopPlace as Record<string, unknown> | undefined;
      const stopPoint = place.StopPoint as Record<string, unknown> | undefined;
      const id = valueOf(stopPlace?.StopPlaceRef) || valueOf(stopPoint?.StopPointRef);
      const name = valueOf((place.Name as Record<string, unknown> | undefined)?.Text) ||
        valueOf((stopPlace?.StopPlaceName as Record<string, unknown> | undefined)?.Text);
      const probability = Number(valueOf((entry as Record<string, unknown>).Probability) || 0);
      return id && name ? [{ id, name, probability }] : [];
    }).sort((a, b) => b.probability - a.probability);
    return NextResponse.json({ suggestions });
  } catch {
    return NextResponse.json({ error: "Could not search Swiss stations. Please try again." }, { status: 502 });
  }
}
