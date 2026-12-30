// Date helpers. AR-08: the School's local date is authoritative and computed
// server-side; these client helpers only *display* and pre-fill — the RPC
// re-derives and compares.

/** ISO date (YYYY-MM-DD) of `instant` in `timeZone`. */
export function isoDateInTimeZone(instant: Date, timeZone: string): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(instant); // en-CA gives YYYY-MM-DD
}

/** Today's ISO date in the School's timezone. */
export function schoolToday(timeZone: string): string {
  return isoDateInTimeZone(new Date(), timeZone);
}

/** Add `days` to an ISO date string, returning an ISO date string. */
export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Human label like "Mon, Dec 9 2026" for an ISO date (UTC-stable). */
export function humanDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Short label like "Dec 9" for an ISO date (UTC-stable). */
export function shortDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** "Member since Dec 2026" for a membership timestamp (#78). Supabase
 *  timestamptz is a FULL ISO timestamp — parse it as-is. Appending
 *  T00:00:00Z to it (the date-only convention above) yields an invalid
 *  timestamp and rendered "Member since Invalid Date". Date-only strings
 *  still work; unparseable input degrades to a dash, never "Invalid Date". */
export function formatMemberSince(iso: string): string {
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return "Member since —";
  return `Member since ${instant.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })}`;
}
