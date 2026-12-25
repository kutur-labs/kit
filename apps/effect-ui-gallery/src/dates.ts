// What the date pages share: a fixed today, so the server and the browser draw the same month
// whenever each runs, and dates in words.
import { DateTime } from "effect";

export const today = DateTime.makeUnsafe("2026-11-08T00:00:00Z");

export const november = DateTime.makeUnsafe("2026-11-01T00:00:00Z");

export const day = (iso: string) => DateTime.makeUnsafe(`${iso}T00:00:00Z`);

const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * A date as `13 November 2026`. Spelled out here rather than by `Intl`, whose words may differ
 * between the server's ICU data and the browser's.
 */
export const long = (date: DateTime.Utc) => {
  const { day: number, month, year } = DateTime.toPartsUtc(date);

  return `${number} ${months[month - 1] ?? ""} ${year}`;
};

/** The nights between two dates. */
export const nights = (start: DateTime.Utc, end: DateTime.Utc) =>
  Math.round((DateTime.toEpochMillis(end) - DateTime.toEpochMillis(start)) / 86_400_000);

/** The Saturdays and Sundays a month's grid can show, its days of other months included. */
export const weekends = (month: DateTime.Utc) =>
  Array.from({ length: 48 }, (_, index) => DateTime.add(month, { days: index - 6 })).filter(
    (date) => [0, 6].includes(DateTime.getPartUtc(date, "weekDay")),
  );
