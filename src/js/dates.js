// Dates are plain "YYYY-MM-DD" strings, in Lagos time, so they compare as text.
const DAY = 86_400_000;
const parse = (date) => new Date(`${date}T12:00:00Z`);

export function isDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(parse(value).getTime()) && parse(value).toISOString().startsWith(value);
}

export function today(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(now);
}

export function addDays(date, days) {
  return new Date(parse(date).getTime() + days * DAY).toISOString().slice(0, 10);
}

export function daysBetween(from, to) {
  return Math.round((parse(to) - parse(from)) / DAY);
}

export function weekday(date) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long" }).format(parse(date));
}

export function readable(date) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(parse(date));
}

export function overlaps(a, b) {
  return a.from <= b.to && b.from <= a.to;
}
