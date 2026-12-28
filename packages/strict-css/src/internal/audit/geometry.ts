import * as Schema from "effect/Schema";

import { Content } from "./content.ts";

const distance = Schema.Finite.pipe(Schema.check(Schema.isGreaterThanOrEqualTo(0)));

const selector = Schema.NonEmptyString;

const exception = Schema.Struct({ selector, because: Schema.NonEmptyString });

const scope = {
  scrollAxis: Schema.optional(Schema.Literals(["x", "y"])),
  scroll: Schema.optional(Schema.Boolean),
  preserve: Schema.optional(Schema.NonEmptyArray(selector)),
  transientOverlap: Schema.optional(Schema.Boolean),
  allowOverlap: Schema.optional(exception),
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

const ratio = Schema.Finite.pipe(Schema.check(Schema.isBetween({ minimum: 1, maximum: 21 })));

const kind = Schema.Literals(["text", "icon", "screen-reader"]);

const label = Schema.Union([kind, Schema.Struct({ kind, text: Schema.NonEmptyString })]);

export type Label = typeof label.Type;

const fraction = Schema.Finite.pipe(
  Schema.check(Schema.isGreaterThan(0), Schema.isLessThanOrEqualTo(1)),
);

const optical = Schema.Struct({
  tolerance: Schema.optional(distance),
  minWidthRatio: Schema.optional(fraction),
  minHeightRatio: Schema.optional(fraction),
  items: Schema.optional(selector),
});

const group = {
  keycaps: Schema.optional(Schema.Boolean),
  optical: Schema.optional(optical),
  labels: Schema.optional(Schema.Union([kind, Schema.NonEmptyArray(label)])),
  count: Schema.optional(Schema.Int.pipe(Schema.check(Schema.isGreaterThan(0)))),
  panels: Schema.optional(Schema.Union([Schema.Literal(true), selector])),
  panelContrast: Schema.optional(ratio),
  panelText: Schema.optional(Schema.NonEmptyArray(Schema.String)),
  labelContrast: Schema.optional(ratio),
  hoverContrast: Schema.optional(ratio),
  radius: Schema.optional(distance),
  name: Schema.optional(selector),
  containment: Schema.optional(Schema.Boolean),
  hitOwnership: Schema.optional(Schema.Boolean),
  distinct: Schema.optional(attribute),
  indicator: Schema.optional(selector),
  ...scope,
  items: selector,
  paint: Schema.optional(Schema.Literals(["bounds", "pixels"])),
  inset: Schema.optional(distance),
  selection: Schema.optional(Schema.Literals(["single", "optional", "multiple"])),
  focusObscured: Schema.optional(Schema.Boolean),
  textCollision: Schema.optional(Schema.Boolean),
  baseline: Schema.optional(Schema.Boolean),
  selectionContrast: Schema.optional(ratio),
};

const axis = {
  sizing: Schema.optional(Schema.Literal("uniform")),
  visualOrder: Schema.optional(Schema.Boolean),
  clearGap: Schema.optional(Schema.Boolean),
  axis: Schema.Literals(["row", "column"]),
  gap: Schema.optional(Schema.Union([distance, Schema.Literal("equal")])),
  align: Schema.optional(Schema.Literals(["start", "center", "end"])),
};

const interaction = {
  concentric: Schema.optional(Schema.Never),
  corners: Schema.optional(Schema.Literal("concentric")),
  states: Schema.optional(Schema.Literals(["rest", "all"])),
  pointer: Schema.optional(Schema.Literals(["mouse", "touch"])),
  keyboard: Schema.optional(Schema.Literals(["automatic", "manual", "toggle"])),
  disabledFocus: Schema.optional(Schema.Literals(["skip", "include"])),
  clickOutcome: Schema.optional(Schema.Literals(["toggle", "select", "press"])),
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
};

// Name the shared fields once in the declarations for group, row and free layout.
type AxisFields = typeof group & typeof axis;

export const GroupContract: Schema.Struct<AxisFields & typeof interaction> = Schema.Struct({
  ...group,
  ...axis,
  ...interaction,
});

const concentric = Schema.optional(Schema.Boolean);

const row: Schema.Struct<AxisFields & { readonly concentric: typeof concentric }> = Schema.Struct({
  ...group,
  ...axis,
  concentric,
});

const noAxis = {
  sizing: Schema.optional(Schema.Never),
  visualOrder: Schema.optional(Schema.Never),
  clearGap: Schema.optional(Schema.Never),
  axis: Schema.optional(Schema.Never),
  gap: Schema.optional(Schema.Never),
  align: Schema.optional(Schema.Never),
};

const free: Schema.Struct<
  typeof group & typeof noAxis & { readonly concentric: typeof concentric }
> = Schema.Struct({
  ...group,
  ...noAxis,
  concentric,
});

const Group: Schema.Union<readonly [typeof row, typeof free]> = Schema.Union([row, free]);

export type GeometryOptions = typeof Group.Type;

const Watch: Schema.Struct<typeof scope> = Schema.Struct(scope);

export type StabilityOptions = typeof Watch.Type;

const State = Schema.Literals(["rest", "hover", "focus", "press", "click", "hydrate", "keyboard"]);

export const Issue = Schema.Struct({
  _tag: Schema.Literals([
    "SelectionIntegrity",
    "PanelRelationship",
    "PanelContrast",
    "LabelContrast",
    "LabelVisibility",
    "Membership",
    "IndicatorVisibility",
    "KeyboardNavigation",
    "ScrollStability",
    "SurroundingStability",
    "FocusObscured",
    "TextCollision",
    "TransientOverlap",
    "BaselineAlignment",
    "StateContrast",
    "ContainerResize",
    "Containment",
    "HitOwnership",
    "StateDistinctness",
    "Keycap",
    "OpticalCenter",
    "ContentDensity",
    "UncoveredControls",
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
    "PopupVisibility",
  ]),
  at: Schema.String,
  property: Schema.String,
  expected: Schema.Finite,
  actual: Schema.Finite,
  state: State,
});

export type GeometryFinding = typeof Issue.Type;

export const prefix = "geometry:";

const keys = Schema.Struct({
  rtl: Schema.Boolean,
  members: Schema.Array(
    Schema.Struct({
      selector,
      disabled: Schema.Boolean,
      unavailable: Schema.Boolean,
      focused: Schema.Boolean,
      tabIndex: Schema.Int,
      selected: Schema.Boolean,
    }),
  ),
});

const keyboard = Schema.Struct({ op: Schema.Literal("keys"), options: Watch, attribute });

const resize = Schema.Struct({
  op: Schema.Literal("resize"),
  id: selector,
  root: selector,
  width: Schema.Finite.pipe(Schema.check(Schema.isGreaterThan(0))),
});

const restore = Schema.Struct({ op: Schema.Literal("restore"), id: selector });

const discovery = Schema.Struct({
  op: Schema.Literal("controls"),
  root: selector,
  declared: Schema.Array(
    Schema.Struct({ root: selector, items: selector, exclude: Schema.optional(exception) }),
  ),
});

const candidate = Schema.Struct({
  kind: Schema.Literals(["row", "keycaps", "group"]),
  root: selector,
  members: Schema.NonEmptyArray(selector),
});

const Popup = Schema.Struct({
  trigger: selector,
  popup: selector,
  key: Schema.optional(Schema.NonEmptyString),
  canScrollOut: Schema.optional(Schema.Boolean),
});

export type PopupOptions = typeof Popup.Type;

const popup = Schema.Struct({
  op: Schema.Literal("popup"),
  id: selector,
  step: Schema.Union([
    Schema.Struct({ to: Schema.Literal("start"), options: Popup }),
    Schema.Struct({ to: Schema.Literal("place"), away: Schema.Boolean }),
    Schema.Struct({
      to: Schema.Literal("read"),
      key: Schema.NonEmptyString,
      isClosing: Schema.Boolean,
      away: Schema.Boolean,
    }),
    Schema.Struct({ to: Schema.Literal("leave") }),
    Schema.Struct({ to: Schema.Literal("finish"), isClosing: Schema.Boolean }),
  ]),
});

const focus = Schema.Struct({
  op: Schema.Literal("focus"),
  id: selector,
  to: Schema.Literals(["start", "finish", "cancel"]),
});

/** How a finding on where the focus is starts its property, which its message gives without numbers. */
export const focusLost = "the focus is on";

export type PopupStep = (typeof popup.Type)["step"];

export type FocusStep = (typeof focus.Type)["to"];

export type ControlGroup = typeof candidate.Type;

type Request =
  | typeof discovery.Type
  | {
      readonly op: "keys";
      readonly options: StabilityOptions;
      readonly attribute: typeof attribute.Type;
    }
  | typeof resize.Type
  | typeof restore.Type
  | typeof popup.Type
  | typeof focus.Type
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
      readonly contrast?: { readonly target: string; readonly minimum: number } | undefined;
      readonly options: StabilityOptions;
      readonly id: string;
      readonly state: GeometryFinding["state"];
    }
  | { readonly op: "finish" | "cancel"; readonly id: string };

export const Command: Schema.Codec<Request, string> = Schema.fromJsonString(
  Schema.Union([
    discovery,
    keyboard,
    resize,
    restore,
    popup,
    focus,
    Schema.Struct({ op: Schema.Literal("content"), options: Content }),
    Schema.Struct({ op: Schema.Literal("target"), options: Watch, selector }),
    Schema.Struct({
      op: Schema.Literal("measure"),
      outcome: Schema.optional(Schema.Struct({ selector, expect: outcome })),
      options: Group,
      state: State,
    }),
    Schema.Struct({
      op: Schema.Literal("start"),
      contrast: Schema.optional(Schema.Struct({ target: selector, minimum: ratio })),
      options: Watch,
      state: State,
      id: Schema.String,
    }),
    Schema.Struct({ op: Schema.Literals(["finish", "cancel"]), id: Schema.String }),
  ]),
);

const measurement = Schema.Struct({
  target: selector,
  state: State,
  check: Schema.Literals([
    "geometry",
    "optical",
    "keycap",
    "paint",
    "label",
    "labelContrast",
    "iconPaint",
    "panel",
    "panelText",
    "panelContrast",
    "selectionContrast",
    "hoverContrast",
  ]),
  status: Schema.Literals(["checked", "skipped", "unmeasurable"]),
  reason: Schema.optional(Schema.NonEmptyString),
});

export type Measurement = typeof measurement.Type;

export const Reply: Schema.Codec<
  {
    readonly issues: ReadonlyArray<GeometryFinding>;
    readonly targets: ReadonlyArray<string>;
    readonly controls?: ReadonlyArray<ControlGroup> | undefined;
    readonly measurements?: ReadonlyArray<Measurement> | undefined;
    readonly keys?: typeof keys.Type | undefined;
    readonly content?: ReadonlyArray<string> | undefined;
    readonly screenshot?: string | undefined;
    readonly unsupportedPalette?: string | undefined;
    readonly error: string | null;
  },
  string
> = Schema.fromJsonString(
  Schema.Struct({
    issues: Schema.Array(Issue),
    targets: Schema.Array(Schema.String),
    controls: Schema.optional(Schema.Array(candidate)),
    measurements: Schema.optional(Schema.Array(measurement)),
    keys: Schema.optional(keys),
    content: Schema.optional(Schema.Array(Schema.String)),
    screenshot: Schema.optional(Schema.String),
    unsupportedPalette: Schema.optional(Schema.String),
    error: Schema.NullOr(Schema.String),
  }),
);
