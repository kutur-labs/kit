import * as Schema from "effect/Schema";

const distance = Schema.Finite.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0)));

const selector = Schema.NonEmptyString;

const scope = {
  root: selector,
  items: Schema.optional(selector),
  tolerance: Schema.optional(distance),
  exclude: Schema.optional(Schema.Struct({ selector, because: Schema.NonEmptyString })),
};

const group = {
  ...scope,
  items: selector,
  concentric: Schema.optional(Schema.Boolean),
  inset: Schema.optional(distance),
  allowOverlap: Schema.optional(Schema.Struct({ selector, because: Schema.NonEmptyString })),
};

const row = Schema.Struct({
  ...group,
  axis: Schema.Literals(["row", "column"]),
  gap: Schema.optional(Schema.Union([distance, Schema.Literal("equal")])),
  align: Schema.optional(Schema.Literals(["start", "center", "end"])),
});

const Group = Schema.Union([
  row,
  Schema.Struct({
    ...group,
    axis: Schema.optional(Schema.Never),
    gap: Schema.optional(Schema.Never),
    align: Schema.optional(Schema.Never),
  }),
]);

export type GeometryOptions = typeof Group.Type;

const Watch = Schema.Struct(scope);

export type StabilityOptions = typeof Watch.Type;

const State = Schema.Literals(["rest", "hover", "focus", "press"]);

export const Issue = Schema.Struct({
  _tag: Schema.Literals([
    "Concentric",
    "Overlap",
    "PaintOverlap",
    "Spacing",
    "Alignment",
    "Stability",
    "StateGeometry",
  ]),
  at: Schema.String,
  property: Schema.String,
  expected: Schema.Finite,
  actual: Schema.Finite,
  state: State,
});

export type GeometryFinding = typeof Issue.Type;

export const prefix = "geometry:";

type Request =
  | {
      readonly op: "measure";
      readonly options: GeometryOptions;
      readonly state: GeometryFinding["state"];
    }
  | {
      readonly op: "start";
      readonly options: StabilityOptions;
      readonly id: string;
      readonly state: GeometryFinding["state"];
    }
  | { readonly op: "finish" | "cancel"; readonly id: string };

export const Command: Schema.Codec<Request, string> = Schema.fromJsonString(
  Schema.Union([
    Schema.Struct({ op: Schema.Literal("measure"), options: Group, state: State }),
    Schema.Struct({ op: Schema.Literal("start"), options: Watch, state: State, id: Schema.String }),
    Schema.Struct({ op: Schema.Literals(["finish", "cancel"]), id: Schema.String }),
  ]),
);

export const Reply: Schema.Codec<
  {
    readonly issues: ReadonlyArray<GeometryFinding>;
    readonly targets: ReadonlyArray<string>;
    readonly error: string | null;
  },
  string
> = Schema.fromJsonString(
  Schema.Struct({
    issues: Schema.Array(Issue),
    targets: Schema.Array(Schema.String),
    error: Schema.NullOr(Schema.String),
  }),
);
