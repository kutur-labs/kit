import * as Schema from "effect/Schema";

import { AuditedPage } from "./protocol.ts";

const Box = Schema.Struct({
  x: Schema.Finite,
  y: Schema.Finite,
  width: Schema.Finite,
  height: Schema.Finite,
});

const Source: Schema.Struct<{
  readonly at: Schema.NullOr<Schema.String>;
  readonly from: typeof Box;
  readonly to: typeof Box;
}> = Schema.Struct({ at: Schema.NullOr(Schema.String), from: Box, to: Box });

const Shift: Schema.Struct<{
  readonly time: Schema.Finite;
  readonly score: Schema.Finite;
  readonly hadRecentInput: Schema.Boolean;
  readonly sources: Schema.$Array<typeof Source>;
}> = Schema.Struct({
  time: Schema.Finite,
  score: Schema.Finite,
  hadRecentInput: Schema.Boolean,
  sources: Schema.Array(Source),
});

/** A document's current overflow and its buffered layout shifts. */
export const Layout: Schema.Struct<{
  readonly page: typeof AuditedPage;
  readonly overflowX: Schema.Finite;
  readonly stability: Schema.NullOr<
    Schema.Struct<{
      readonly cls: Schema.Finite;
      readonly shifts: Schema.$Array<typeof Shift>;
    }>
  >;
}> = Schema.Struct({
  page: AuditedPage,
  overflowX: Schema.Finite,
  stability: Schema.NullOr(Schema.Struct({ cls: Schema.Finite, shifts: Schema.Array(Shift) })),
});

export interface Layout extends Schema.Schema.Type<typeof Layout> {}

export const layoutRequest = JSON.stringify("layout");

export const LayoutJson: Schema.fromJsonString<typeof Layout> = Schema.fromJsonString(Layout);

// https://web.dev/articles/cls#what_is_a_session_window
export const sessionScore = (
  shifts: ReadonlyArray<Pick<typeof Shift.Type, "time" | "score" | "hadRecentInput">>,
) => {
  let first = 0;
  let previous = 0;
  let sum = 0;
  let largest = 0;

  for (const { time, score, hadRecentInput } of shifts) {
    if (hadRecentInput) continue;

    if (sum === 0 || time - previous >= 1000 || time - first >= 5000) {
      first = time;
      sum = 0;
    }

    sum += score;
    previous = time;
    largest = Math.max(largest, sum);
  }

  return largest;
};
