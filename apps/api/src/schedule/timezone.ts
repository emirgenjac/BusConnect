const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

export function isServiceDate(value: string) {
  return DATE.test(value);
}

export function serviceDateValue(serviceDate: string) {
  return new Date(`${serviceDate}T00:00:00.000Z`);
}

export function formatServiceDate(value: Date) {
  return value.toISOString().slice(0, 10);
}

export function parsePlanInstant(serviceDate: string, value: string) {
  const trimmed = value.trim();
  const time = TIME.exec(trimmed);
  if (time) {
    return sarajevoInstant(serviceDate, `${time[1]}:${time[2]}`);
  }
  const instant = new Date(trimmed);
  if (Number.isNaN(instant.getTime())) {
    return null;
  }
  return instant;
}

export function sarajevoInstant(serviceDate: string, hhmm: string) {
  const utcGuess = new Date(`${serviceDate}T${hhmm}:00Z`);
  const shown = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Sarajevo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(utcGuess);
  const asIfUtc = new Date(`${shown.replace(" ", "T")}Z`);
  return new Date(utcGuess.getTime() - (asIfUtc.getTime() - utcGuess.getTime()));
}
