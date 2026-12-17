import * as Schema from "effect/Schema";

export const Content = Schema.Struct({
  root: Schema.NonEmptyString,
  items: Schema.NonEmptyString,
  cases: Schema.NonEmptyArray(
    Schema.Struct({
      text: Schema.String,
      textScale: Schema.optional(Schema.Finite.pipe(Schema.check(Schema.isGreaterThan(0)))),
    }),
  ),
});

export type ContentOptions = typeof Content.Type;
