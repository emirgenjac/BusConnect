export type OsmandInput = {
  id?: string;
  lat?: string;
  lon?: string;
  timestamp?: string;
  speed?: string;
  bearing?: string;
  accuracy?: string;
};

const KNOTS_TO_MPS = 0.514444;

export function parseOsmandTimestamp(raw: string | undefined, now: Date) {
  if (!raw) {
    return now;
  }
  const numeric = Number(raw);
  if (Number.isFinite(numeric)) {
    const millis = numeric > 1e12 ? numeric : numeric * 1000;
    return new Date(millis);
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed;
}

export function knotsToMps(raw: string | undefined) {
  if (raw === undefined || raw === "") {
    return null;
  }
  const knots = Number(raw);
  if (!Number.isFinite(knots)) {
    return null;
  }
  return knots * KNOTS_TO_MPS;
}

export function optionalNumber(raw: string | undefined) {
  if (raw === undefined || raw === "") {
    return null;
  }
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}
