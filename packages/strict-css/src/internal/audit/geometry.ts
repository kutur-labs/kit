import * as Schema from "effect/Schema";

import { Content } from "./content.ts";

const distance = Schema.Finite.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0)));

const selector = Schema.NonEmptyString;

const scope = {
  root: selector,
  items: Schema.optional(selector),
  tolerance: Schema.optional(distance),
  report: Schema.optional(Schema.Boolean),
  exclude: Schema.optional(Schema.Struct({ selector, because: Schema.NonEmptyString })),
};

const attribute = Schema.Literals([
  "aria-pressed",
  "aria-selected",
  "aria-checked",
  "aria-expanded",
]);

const outcome = Schema.Union([
  Schema.Struct({ "aria-pressed": Schema.Boolean }),
  Schema.Struct({ "aria-selected": Schema.Boolean }),
  Schema.Struct({ "aria-checked": Schema.Boolean }),
  Schema.Struct({ "aria-expanded": Schema.Boolean }),
]);

const group = {
  radius: Schema.optional(distance),
  name: Schema.optional(selector),
  containment: Schema.optional(Schema.Boolean),
  hitOwnership: Schema.optional(Schema.Boolean),
  distinct: Schema.optional(attribute),
  indicator: Schema.optional(selector),
  ...scope,
  items: selector,
  paint: Schema.optional(Schema.Literals(["bounds", "pixels"])),
  concentric: Schema.optional(Schema.Boolean),
  inset: Schema.optional(distance),
  allowOverlap: Schema.optional(Schema.Struct({ selector, because: Schema.NonEmptyString })),
};

const row = Schema.Struct({
  ...group,
  sizing: Schema.optional(Schema.Literal("uniform")),
  visualOrder: Schema.optional(Schema.Boolean),
  clearGap: Schema.optional(Schema.Boolean),
  axis: Schema.Literals(["row", "column"]),
  gap: Schema.optional(Schema.Union([distance, Schema.Literal("equal")])),
  align: Schema.optional(Schema.Literals(["start", "center", "end"])),
});

export const GroupContract = Schema.Struct({
  ...row.fields,
  concentric: Schema.optional(Schema.Never),
  corners: Schema.optional(Schema.Literal("concentric")),
  states: Schema.optional(Schema.Literals(["rest", "all"])),
  clickOutcome: Schema.optional(Schema.Literals(["toggle", "select"])),
  sequence: Schema.optional(
    Schema.NonEmptyArray(
      Schema.Union([
        Schema.Struct({
          click: selector,
          expect: Schema.optional(outcome),
          hover: Schema.optionalKey(Schema.Never),
        }),
        Schema.Struct({
          hover: selector,
          expect: Schema.optionalKey(Schema.Never),
          click: Schema.optionalKey(Schema.Never),
        }),
      ]),
    ),
  ),
});

const Group = Schema.Union([
  row,
  Schema.Struct({
    ...group,
    sizing: Schema.optional(Schema.Never),
    visualOrder: Schema.optional(Schema.Never),
    clearGap: Schema.optional(Schema.Never),
    axis: Schema.optional(Schema.Never),
    gap: Schema.optional(Schema.Never),
    align: Schema.optional(Schema.Never),
  }),
]);

export type GeometryOptions = typeof Group.Type;

const Watch = Schema.Struct(scope);

export type StabilityOptions = typeof Watch.Type;

const State = Schema.Literals(["rest", "hover", "focus", "press", "click", "hydrate"]);

export const Issue = Schema.Struct({
  _tag: Schema.Literals([
    "Containment",
    "HitOwnership",
    "StateDistinctness",
    "GroupConsistency",
    "VisualOrder",
    "PaintSeparation",
    "InteractionOutcome",
    "Concentric",
    "Overlap",
    "PaintOverlap",
    "Spacing",
    "Alignment",
    "Stability",
    "Hydration",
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
  | { readonly op: "content"; readonly options: typeof Content.Type }
  | { readonly op: "target"; readonly options: StabilityOptions; readonly selector: string }
  | {
      readonly op: "measure";
      readonly outcome?:
        | { readonly selector: string; readonly expect: typeof outcome.Type }
        | undefined;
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
    Schema.Struct({ op: Schema.Literal("content"), options: Content }),
    Schema.Struct({ op: Schema.Literal("target"), options: Watch, selector }),
    Schema.Struct({
      op: Schema.Literal("measure"),
      outcome: Schema.optional(Schema.Struct({ selector, expect: outcome })),
      options: Group,
      state: State,
    }),
    Schema.Struct({ op: Schema.Literal("start"), options: Watch, state: State, id: Schema.String }),
    Schema.Struct({ op: Schema.Literals(["finish", "cancel"]), id: Schema.String }),
  ]),
);

export const Reply: Schema.Codec<
  {
    readonly issues: ReadonlyArray<GeometryFinding>;
    readonly targets: ReadonlyArray<string>;
    readonly content?: ReadonlyArray<string> | undefined;
    readonly screenshot?: string | undefined;
    readonly error: string | null;
  },
  string
> = Schema.fromJsonString(
  Schema.Struct({
    issues: Schema.Array(Issue),
    targets: Schema.Array(Schema.String),
    content: Schema.optional(Schema.Array(Schema.String)),
    screenshot: Schema.optional(Schema.String),
    error: Schema.NullOr(Schema.String),
  }),
);
