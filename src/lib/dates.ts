export const TZ = "Africa/Johannesburg";

export function dayKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, dateStyle: "short" }).format(date);
}

export function dayLabel(date: Date) {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

export function shortDate(date: Date) {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function timeLabel(date: Date) {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
